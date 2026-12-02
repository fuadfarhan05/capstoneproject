from pydantic import BaseModel, Field


class Event(BaseModel):
    id: int | str
    title: str
    description: str
    city: str
    venue: str
    date: str
    category: str
    time: str | None = None
    address: str | None = None
    pricing: str | None = None
    ticket_link: str | None = None
    photos: list[str] = Field(default_factory=list) #photos should be a list of strings if not default to empty list
    source: str = "sample" #where is this event from, ticketmaster, eventbrite, sample data?
    series_id: str | None = None
    series_name: str | None = None


class EventListResponse(BaseModel): #named response model, this way the json response isn't too vague
    events: list[Event]
    page: int
    size: int
    total_pages: int | None = None
    total_elements: int | None = None
    has_next: bool
    warnings: list[str] | None = None
