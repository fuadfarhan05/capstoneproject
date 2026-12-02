import re
from urllib.parse import quote

import httpx

from app.core.config import settings

TICKETMASTER_SEARCH_URL = (
    "https://app.ticketmaster.com/discovery/v2/events.json"
)

TICKETMASTER_EVENT_URL = (
    "https://app.ticketmaster.com/discovery/v2/events/{event_id}.json"
)

TICKETMASTER_CATEGORY_MAP = {
    "music": "music",
    "sports": "sports",
    "arts & theatre": "arts & theatre",
    "film": "film",
    "miscellaneous": "miscellaneous",
}


class TicketmasterConfigurationError(RuntimeError):
    """Raised when Ticketmaster configuration is missing."""


class TicketmasterRequestError(RuntimeError):
    """Raised when a Ticketmaster HTTP request fails."""


class TicketmasterNotFoundError(TicketmasterRequestError):
    """Raised when Ticketmaster does not contain the requested event."""


class TicketmasterTimeoutError(TicketmasterRequestError):
    """Raised when Ticketmaster does not respond before the timeout."""


# Maps Ticketmaster segment names into Triply's shared category values.
def _normalize_ticketmaster_category(category: object) -> str:
    if not category:
        return "unknown"

    normalized = str(category).strip().lower()
    return TICKETMASTER_CATEGORY_MAP.get(normalized, "miscellaneous")


# Produces comparable team names without punctuation or repeated whitespace.
def _normalize_attraction_name(value: object) -> str:
    return " ".join(
        re.sub(r"[^a-z0-9]+", " ", str(value or "").lower()).split()
    )


# Finds the home-team name expressed by common North American matchup titles.
def _extract_home_team_name(title: str) -> str | None:
    versus_match = re.match(
        r"^\s*(.+?)\s+(?:vs\.?|v\.?)\s+(.+?)\s*$",
        title,
        flags=re.IGNORECASE,
    )
    if versus_match:
        return versus_match.group(1).strip()

    at_match = re.match(
        r"^\s*(.+?)\s+at\s+(.+?)\s*$",
        title,
        flags=re.IGNORECASE,
    )
    if at_match:
        return at_match.group(2).strip()

    return None


# Resolves a sports matchup to a Ticketmaster attraction only when names agree.
def _resolve_ticketmaster_series(
    title: str,
    category: str,
    attractions: list[dict],
) -> tuple[str | None, str | None]:
    if category != "sports":
        return None, None

    home_team = _extract_home_team_name(title)
    normalized_home_team = _normalize_attraction_name(home_team)
    if not normalized_home_team:
        return None, None

    for attraction in attractions:
        attraction_id = attraction.get("id")
        attraction_name = attraction.get("name")
        if (
            attraction_id
            and attraction_name
            and _normalize_attraction_name(attraction_name)
            == normalized_home_team
        ):
            return str(attraction_id), str(attraction_name)

    return None, None


# Builds Ticketmaster query parameters from our API's search filters.
def build_ticketmaster_search_params(
    city: str | None = None,
    category: str | None = None,
    query: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    page: int | None = None,
    size: int | None = None,
    sort: str | None = None,
) -> dict:
    api_key = settings.ticketmaster_api_key

    if api_key is None or not api_key.strip():
        raise TicketmasterConfigurationError(
            "TICKETMASTER_API_KEY is not configured"
        )

    params = {"apikey": api_key.strip()}

    if city:
        params["city"] = city

    if category:
        params["classificationName"] = category

    if query:
        params["keyword"] = query

    if start_date:
        params["startDateTime"] = f"{start_date}T00:00:00Z"

    if end_date:
        params["endDateTime"] = f"{end_date}T23:59:59Z"

    if page is not None:
        params["page"] = page

    if size is not None:
        params["size"] = size

    if sort == "date":
        params["sort"] = "date,asc"

    return params


# Converts one Ticketmaster event into the event format used by our application.
def normalize_ticketmaster_event(
    ticketmaster_event: dict,
    city: str,
) -> dict:
    embedded = ticketmaster_event.get("_embedded") or {}
    venues = embedded.get("venues") or []
    venue = venues[0] if venues else {}

    venue_city_data = venue.get("city") or {}
    venue_city = venue_city_data.get("name") or city

    venue_address = venue.get("address") or {}
    address_line = venue_address.get("line1")

    state_data = venue.get("state") or {}
    state_code = state_data.get("stateCode")
    postal_code = venue.get("postalCode")

    address = None

    if address_line:
        state_and_postal = " ".join(
            part
            for part in [state_code, postal_code]
            if part
        )

        address_parts = [
            address_line,
            venue_city,
            state_and_postal,
        ]

        address = ", ".join(
            part
            for part in address_parts
            if part
        )

    dates = ticketmaster_event.get("dates") or {}
    start = dates.get("start") or {}

    classifications = (
        ticketmaster_event.get("classifications") or []
    )
    classification = (
        classifications[0] if classifications else {}
    )
    segment = classification.get("segment") or {}
    category = _normalize_ticketmaster_category(segment.get("name"))
    attractions = embedded.get("attractions") or []
    series_id, series_name = _resolve_ticketmaster_series(
        str(ticketmaster_event.get("name") or ""),
        category,
        attractions,
    )

    price_ranges = ticketmaster_event.get("priceRanges") or []
    pricing = "unknown"

    if price_ranges:
        price_range = price_ranges[0]
        minimum = price_range.get("min")
        maximum = price_range.get("max")
        currency = price_range.get("currency")

        if minimum is not None and maximum is not None:
            pricing = (
                f"{minimum:.2f} - {maximum:.2f} {currency}"
            ).strip()

    images = ticketmaster_event.get("images") or []
    photos = [
        image["url"]
        for image in images
        if image.get("url")
    ]

    normalized_event = {
        "id": ticketmaster_event.get("id", ""),
        "title": ticketmaster_event.get("name", ""),
        "description": (
            ticketmaster_event.get("info")
            or ticketmaster_event.get("pleaseNote")
            or ""
        ),
        "city": venue_city,
        "venue": venue.get("name", ""),
        "date": start.get("localDate", ""),
        "time": start.get("localTime"),
        "category": category,
        "address": address,
        "pricing": pricing,
        "ticket_link": ticketmaster_event.get("url"),
        "photos": photos,
        "source": "ticketmaster",
    }

    if series_id and series_name:
        normalized_event["series_id"] = series_id
        normalized_event["series_name"] = series_name

    return normalized_event


# Converts every event in a Ticketmaster response into our application format.
def normalize_ticketmaster_response(
    response_data: dict,
    city: str,
) -> list[dict]:
    embedded = response_data.get("_embedded") or {}
    events = embedded.get("events") or []

    return [
        normalize_ticketmaster_event(
            ticketmaster_event,
            city=city,
        )
        for ticketmaster_event in events
    ]


# Requests one Ticketmaster page with optional provider-side date sorting.
def get_ticketmaster_events(
    city: str | None = None,
    category: str | None = None,
    query: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    page: int | None = None,
    size: int | None = None,
    sort: str | None = None,
) -> dict:
    params = build_ticketmaster_search_params(
        city=city,
        category=category,
        query=query,
        start_date=start_date,
        end_date=end_date,
        page=page,
        size=size,
        sort=sort,
    )

    try:
        response = httpx.get(
            TICKETMASTER_SEARCH_URL,
            params=params,
            timeout=10,
        )
        response.raise_for_status()
    except httpx.TimeoutException as exc:
        raise TicketmasterTimeoutError(
            "Ticketmaster request timed out"
        ) from exc
    except httpx.HTTPError as exc:
        raise TicketmasterRequestError(
            "Ticketmaster request failed"
        ) from exc


    response_data = response.json()
    events = normalize_ticketmaster_response(
        response_data,
        city=city or "",
    )

    page_data = response_data.get("page") or {}
    requested_page = page if page is not None else 0
    requested_size = size if size is not None else 20

    current_page = page_data.get("number", requested_page)
    page_size = page_data.get("size", requested_size)
    total_pages = page_data.get("totalPages")
    total_elements = page_data.get("totalElements")

    if total_pages is not None:
        has_next = current_page + 1 < total_pages
    else:
        has_next = len(events) == page_size

    return {
        "events": events,
        "page": current_page,
        "size": page_size,
        "total_pages": total_pages,
        "total_elements": total_elements,
        "has_next": has_next,
    }


# Fetches and normalizes one Ticketmaster event by its ID.
def get_ticketmaster_event(
    event_id: str,
) -> dict:
    params = build_ticketmaster_search_params()
    safe_event_id = quote(event_id, safe="")
    event_url = TICKETMASTER_EVENT_URL.format(
        event_id=safe_event_id,
    )

    try:
        response = httpx.get(
            event_url,
            params=params,
            timeout=10,
        )
        response.raise_for_status()
    except httpx.TimeoutException as exc:
        raise TicketmasterTimeoutError(
            "Ticketmaster request timed out"
        ) from exc
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise TicketmasterNotFoundError(
                "Ticketmaster event was not found"
            ) from exc

        raise TicketmasterRequestError(
            "Ticketmaster request failed"
        ) from exc
    except httpx.HTTPError as exc:
        raise TicketmasterRequestError(
            "Ticketmaster request failed"
        ) from exc

    return normalize_ticketmaster_event(
        response.json(),
        city="",
    )
