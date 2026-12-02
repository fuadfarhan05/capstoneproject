from fastapi import APIRouter, HTTPException, Query
from app.services.event_service import filter_events, get_cities, get_event_by_id
from app.models.event import Event, EventListResponse
from app.models.event_group import EventGroupListResponse
from app.models.city import CityListResponse
from app.services.event_group_service import get_event_groups


router = APIRouter(tags=["events"])


# Returns one filtered, optionally sorted page with pagination metadata.
@router.get(
    "/events",
    response_model=EventListResponse,
    response_model_exclude_unset=True,
)
def list_events(
    city: str | None = None,
    category: str | None = None,
    query: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    source: str = "sample",
    page: int = Query(default=0, ge=0),
    size: int = Query(default=20, ge=1, le=200),
    sort: str | None = None,
):
    return filter_events(
        city=city,
        category=category,
        query=query,
        start_date=start_date,
        end_date=end_date,
        source=source,
        page=page,
        size=size,
        sort=sort,
    )


# Returns related event occurrences grouped into independently actionable cards.
@router.get(
    "/event-groups",
    response_model=EventGroupListResponse,
    response_model_exclude_unset=True,
)
def list_event_groups(
    city: str | None = None,
    category: str | None = None,
    query: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    source: str = "all",
    page: int = Query(default=0, ge=0),
    size: int = Query(default=20, ge=1, le=50),
    sort: str | None = None,
):
    return get_event_groups(
        city=city,
        category=category,
        query=query,
        start_date=start_date,
        end_date=end_date,
        source=source,
        page=page,
        size=size,
        sort=sort,
    )


@router.get("/cities", response_model=CityListResponse)
def list_cities():
    return {"cities": get_cities()}


# Returns one normalized Ticketmaster or sample event by string ID.
@router.get(
    "/events/{event_id}",
    response_model=Event,
    response_model_exclude_none=True,
)
def get_event(
    event_id: str,
    source: str = "ticketmaster",
):
    event = get_event_by_id(event_id, source=source)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    return event
