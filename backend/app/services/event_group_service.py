import hashlib
import re
from typing import Any

from app.services.event_service import filter_events


RAW_EVENT_PAGE_SIZE = 20
MAX_GROUP_REFILL_PAGES = 5
MAX_OCCURRENCE_PREVIEWS = 5
PROVIDER_UNAVAILABLE_WARNINGS = {
    "Ticketmaster events are temporarily unavailable": "ticketmaster",
    "Eventbrite events are temporarily unavailable": "eventbrite",
}


# Creates a stable provider-qualified identity for one event occurrence.
def _event_key(event: dict) -> tuple[str, str]:
    return str(event.get("source") or ""), str(event.get("id") or "")


# Produces comparable recurring-event text without punctuation or extra spaces.
def _normalize_group_text(value: object) -> str:
    return " ".join(
        re.sub(r"[^a-z0-9]+", " ", str(value or "").lower()).split()
    )


# Creates a conservative recurring identity from exact title and place fields.
def _recurring_group_id(event: dict) -> str | None:
    title = _normalize_group_text(event.get("title"))
    venue = _normalize_group_text(event.get("venue"))
    city = _normalize_group_text(event.get("city"))
    if not title or not venue:
        return None

    identity = f"{title}|{venue}|{city}"
    return hashlib.sha256(identity.encode("utf-8")).hexdigest()[:16]


# Prefers provider series metadata and otherwise groups exact recurring events.
def _group_key(event: dict) -> str:
    source = str(event.get("source") or "unknown")
    series_id = event.get("series_id")
    if series_id:
        return f"{source}:series:{series_id}"

    recurring_group_id = _recurring_group_id(event)
    if recurring_group_id:
        return f"{source}:recurring:{recurring_group_id}"

    return f"{source}:event:{event.get('id')}"


# Orders occurrences chronologically with stable provider and ID tie breakers.
def _occurrence_sort_key(event: dict) -> tuple[str, str, str, str]:
    return (
        str(event.get("date") or "9999-12-31"),
        str(event.get("time") or "23:59:59"),
        str(event.get("source") or ""),
        str(event.get("id") or ""),
    )


# Produces a concise group label while preserving provider team names.
def _group_title(event: dict) -> str:
    series_name = str(event.get("series_name") or "").strip()
    if not series_name:
        return str(event.get("title") or "Event")
    if series_name.lower().endswith((" game", " games")):
        return series_name
    return f"{series_name} Games"


# Keeps occurrence actions complete while avoiding repeated image collections.
def _compact_occurrence(event: dict) -> dict:
    occurrence = dict(event)
    photos = occurrence.get("photos") or []
    occurrence["photos"] = photos[:1]
    return occurrence


# Converts accumulated events into uniformly renderable group response items.
def _build_groups(
    grouped_events: dict[str, list[dict]],
    sort: str | None,
) -> list[dict]:
    groups: list[dict[str, Any]] = []

    for group_id, events in grouped_events.items():
        occurrences = sorted(events, key=_occurrence_sort_key)
        representative = occurrences[0]
        groups.append(
            {
                "group_id": group_id,
                "group_title": _group_title(representative),
                "source": str(representative.get("source") or "unknown"),
                "category": str(representative.get("category") or "unknown"),
                "city": str(representative.get("city") or ""),
                "venue": str(representative.get("venue") or ""),
                "photos": (representative.get("photos") or [])[:1],
                "occurrences": [
                    _compact_occurrence(event)
                    for event in occurrences[:MAX_OCCURRENCE_PREVIEWS]
                ],
                "occurrence_count": len(occurrences),
                "has_more_occurrences": (
                    len(occurrences) > MAX_OCCURRENCE_PREVIEWS
                ),
            }
        )

    if sort == "date":
        groups.sort(key=lambda group: _occurrence_sort_key(group["occurrences"][0]))

    return groups


# Removes outage warnings when that provider supplied grouped occurrences.
def _filter_stale_provider_warnings(
    warnings: list[str],
    grouped_events: dict[str, list[dict]],
) -> list[str]:
    loaded_sources = {
        str(event.get("source") or "")
        for events in grouped_events.values()
        for event in events
    }
    return [
        warning
        for warning in warnings
        if PROVIDER_UNAVAILABLE_WARNINGS.get(warning) not in loaded_sources
    ]


# Groups related event occurrences before slicing a stable card page.
def get_event_groups(
    city: str | None = None,
    category: str | None = None,
    query: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    source: str = "sample",
    page: int = 0,
    size: int = 20,
    sort: str | None = None,
) -> dict:
    page_start = page * size
    page_end = page_start + size
    grouped_events: dict[str, list[dict]] = {}
    seen_events: set[tuple[str, str]] = set()
    warnings: list[str] = []
    provider_has_next = True
    raw_page = 0
    minimum_raw_pages = (page_end + RAW_EVENT_PAGE_SIZE - 1) // RAW_EVENT_PAGE_SIZE
    raw_page_limit = minimum_raw_pages + MAX_GROUP_REFILL_PAGES

    while (
        raw_page < raw_page_limit
        and provider_has_next
        and len(grouped_events) <= page_end
    ):
        result = filter_events(
            city=city,
            category=category,
            query=query,
            start_date=start_date,
            end_date=end_date,
            source=source,
            page=raw_page,
            size=RAW_EVENT_PAGE_SIZE,
            sort=sort,
        )

        for warning in result.get("warnings") or []:
            if warning not in warnings:
                warnings.append(warning)

        for event in result.get("events") or []:
            event_key = _event_key(event)
            if event_key in seen_events:
                continue
            seen_events.add(event_key)
            grouped_events.setdefault(_group_key(event), []).append(event)

        provider_has_next = bool(result.get("has_next"))
        raw_page += 1

    groups = _build_groups(grouped_events, sort)
    warnings = _filter_stale_provider_warnings(warnings, grouped_events)

    return {
        "groups": groups[page_start:page_end],
        "page": page,
        "size": size,
        "total_pages": None,
        "total_elements": None,
        "has_next": len(groups) > page_end or provider_has_next,
        "warnings": warnings,
    }
