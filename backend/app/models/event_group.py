from pydantic import BaseModel, Field

from app.models.event import Event


class EventGroup(BaseModel):
    group_id: str
    group_title: str
    source: str
    category: str
    city: str
    venue: str
    photos: list[str] = Field(default_factory=list)
    occurrences: list[Event]
    occurrence_count: int
    has_more_occurrences: bool = False


class EventGroupListResponse(BaseModel):
    groups: list[EventGroup]
    page: int
    size: int
    total_pages: int | None = None
    total_elements: int | None = None
    has_next: bool
    warnings: list[str] = Field(default_factory=list)
