from datetime import date

from fastapi import HTTPException

from app.core.event_config import SUPPORTED_EVENT_CITIES
from app.services.combined_event_service import (
    get_combined_events,
    get_multi_city_provider_events,
)
from app.providers.sample_provider import get_sample_events
from app.providers.eventbrite_provider import (
    EventbriteConfigurationError,
    EventbriteQuotaError,
    EventbriteRequestError,
    EventbriteTimeoutError,
    EventbriteValidationError,
    get_eventbrite_events,
)
from app.providers.ticketmaster_provider import (
    TicketmasterConfigurationError,
    TicketmasterNotFoundError,
    TicketmasterRequestError,
    TicketmasterTimeoutError,
    get_ticketmaster_event,
    get_ticketmaster_events,
)

# Backend logic: filtering, finding events, and listing supported cities.


def _matches_text(value: str, search_text: str) -> bool:
    return value.strip().lower() == search_text.strip().lower()


def _contains_text(value: str, search_text: str) -> bool:
    return search_text.strip().lower() in value.strip().lower()


def _parse_date(value: str, field_name: str) -> date:
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail=f"{field_name} must use YYYY-MM-DD format",
        )


def _build_local_event_page(
    events: list[dict],
    page: int,
    size: int,
) -> dict:  # Paginates local provider results and creates API metadata.
    total_elements = len(events)
    total_pages = (total_elements + size - 1) // size
    start = page * size
    end = start + size

    return {
        "events": events[start:end],
        "page": page,
        "size": size,
        "total_pages": total_pages,
        "total_elements": total_elements,
        "has_next": page + 1 < total_pages,
    }


# Orders dated events chronologically and places missing dates last.
def _sort_events_by_date(events: list[dict]) -> list[dict]:
    return sorted(
        events,
        key=lambda event: event.get("date") or "9999-12-31",
    )


# Filters, sorts, and returns one consistently paginated event page.
def filter_events(
    city: str | None = None,
    category: str | None = None,
    query: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    source: str = "sample",
    page: int = 0,
    size: int = 20,
    sort: str | None = None,
):
    if source not in {"sample", "eventbrite", "ticketmaster", "all"}:
        raise HTTPException(
            status_code=400,
            detail=(
                "source must be 'sample', 'eventbrite', 'ticketmaster', "
                "or 'all'"
            ),
        )

    if sort not in {None, "date"}:
        raise HTTPException(
            status_code=400,
            detail="sort must be 'date'",
        )

    parsed_start_date = (
        _parse_date(start_date, "start_date")
        if start_date
        else None
    )
    parsed_end_date = (
        _parse_date(end_date, "end_date")
        if end_date
        else None
    )

    if (
        parsed_start_date
        and parsed_end_date
        and parsed_start_date > parsed_end_date
    ):
        raise HTTPException(
            status_code=400,
            detail="start_date must be before or equal to end_date",
        )

    if source == "all":
        return get_combined_events(
            city=city,
            category=category,
            query=query,
            start_date=start_date,
            end_date=end_date,
            page=page,
            size=size,
            sort=sort,
        )

    if source == "ticketmaster":
        try:
            if city is None:
                return get_multi_city_provider_events(
                    "ticketmaster",
                    category=category,
                    query=query,
                    start_date=start_date,
                    end_date=end_date,
                    page=page,
                    size=size,
                    sort=sort,
                )

            return get_ticketmaster_events(
                city=city,
                category=category,
                query=query,
                start_date=start_date,
                end_date=end_date,
                page=page,
                size=size,
                sort=sort,
            )
        except TicketmasterConfigurationError as exc:
            raise HTTPException(
                status_code=503,
                detail="Ticketmaster is not configured",
            ) from exc
        except TicketmasterTimeoutError as exc:
            raise HTTPException(
                status_code=504,
                detail="Ticketmaster request timed out",
            ) from exc
        except TicketmasterRequestError as exc:
            raise HTTPException(
                status_code=502,
                detail="Ticketmaster request failed",
            ) from exc

    if source == "eventbrite":
        try:
            if city is None:
                return get_multi_city_provider_events(
                    "eventbrite",
                    category=category,
                    query=query,
                    start_date=start_date,
                    end_date=end_date,
                    page=page,
                    size=size,
                    sort=sort,
                )

            return get_eventbrite_events(
                city=city,
                category=category,
                query=query,
                start_date=start_date,
                end_date=end_date,
                page=page,
                size=size,
                sort=sort,
            )
        except EventbriteValidationError as exc:
            raise HTTPException(
                status_code=400,
                detail=str(exc),
            ) from exc
        except EventbriteConfigurationError as exc:
            raise HTTPException(
                status_code=503,
                detail="Eventbrite is not configured",
            ) from exc
        except EventbriteQuotaError as exc:
            raise HTTPException(
                status_code=503,
                detail="Eventbrite search quota is unavailable",
            ) from exc
        except EventbriteTimeoutError as exc:
            raise HTTPException(
                status_code=504,
                detail="Eventbrite request timed out",
            ) from exc
        except EventbriteRequestError as exc:
            raise HTTPException(
                status_code=502,
                detail="Eventbrite request failed",
            ) from exc

    filtered_events = get_sample_events()

    if city:
        filtered_events = [
            event for event in filtered_events
            if _matches_text(event["city"], city)
        ]

    if category:
        filtered_events = [
            event for event in filtered_events
            if _matches_text(event["category"], category)
        ]

    if query:
        filtered_events = [
            event for event in filtered_events
            if _contains_text(event["title"], query)
            or _contains_text(event["description"], query)
            or _contains_text(event["venue"], query)
        ]

    if parsed_start_date:
        filtered_events = [
            event for event in filtered_events
            if date.fromisoformat(event["date"]) >= parsed_start_date
        ]

    if parsed_end_date:
        filtered_events = [
            event for event in filtered_events
            if date.fromisoformat(event["date"]) <= parsed_end_date
        ]

    if sort == "date":
        filtered_events = _sort_events_by_date(filtered_events)

    return _build_local_event_page(
        filtered_events,
        page,
        size,
    )


# Retrieves one normalized event from the requested detail provider.
def get_event_by_id(
    event_id: str,
    source: str = "ticketmaster",
):
    if source not in {"sample", "ticketmaster"}:
        raise HTTPException(
            status_code=400,
            detail="source must be 'sample' or 'ticketmaster'",
        )

    if source == "ticketmaster":
        try:
            return get_ticketmaster_event(event_id)
        except TicketmasterNotFoundError:
            return None
        except TicketmasterConfigurationError as exc:
            raise HTTPException(
                status_code=503,
                detail="Ticketmaster is not configured",
            ) from exc
        except TicketmasterTimeoutError as exc:
            raise HTTPException(
                status_code=504,
                detail="Ticketmaster request timed out",
            ) from exc
        except TicketmasterRequestError as exc:
            raise HTTPException(
                status_code=502,
                detail="Ticketmaster request failed",
            ) from exc

    for event in get_sample_events():
        if str(event["id"]) == event_id:
            return event

    return None


# Lists the provider-compatible cities used by cityless live searches.
def get_cities():
    return list(SUPPORTED_EVENT_CITIES)
