from unittest.mock import Mock

from app.services.event_group_service import get_event_groups


# Builds one normalized occurrence for focused grouping tests.
def _event(
    event_id: str,
    title: str,
    event_date: str,
    *,
    series_id: str | None = None,
    series_name: str | None = None,
    photo: str = "https://example.com/shared-logo.jpg",
    category: str = "sports",
    source: str = "ticketmaster",
    venue: str = "United Center",
    city: str = "Chicago",
) -> dict:
    event = {
        "id": event_id,
        "title": title,
        "description": "",
        "city": city,
        "venue": venue,
        "date": event_date,
        "time": "19:00:00",
        "category": category,
        "address": "1901 W Madison St, Chicago, IL",
        "pricing": "50.00 USD",
        "ticket_link": f"https://ticketmaster.com/{event_id}",
        "photos": [photo, "https://example.com/extra.jpg"],
        "source": source,
    }
    if series_id and series_name:
        event["series_id"] = series_id
        event["series_name"] = series_name
    return event


# Verifies different opponents for the same home team share one group.
def test_get_event_groups_combines_home_team_variations(monkeypatch):
    events = [
        _event(
            "bulls-celtics",
            "Chicago Bulls vs. Boston Celtics",
            "2026-12-08",
            series_id="bulls-id",
            series_name="Chicago Bulls",
        ),
        _event(
            "bulls-knicks",
            "Chicago Bulls vs. New York Knicks",
            "2026-12-01",
            series_id="bulls-id",
            series_name="Chicago Bulls",
        ),
        _event(
            "blackhawks-wings",
            "Chicago Blackhawks vs. Detroit Red Wings",
            "2026-12-05",
            series_id="blackhawks-id",
            series_name="Chicago Blackhawks",
        ),
    ]
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        lambda **kwargs: {"events": events, "has_next": False},
    )

    result = get_event_groups(source="all", sort="date")

    assert len(result["groups"]) == 2
    bulls_group = result["groups"][0]
    assert bulls_group["group_id"] == "ticketmaster:series:bulls-id"
    assert bulls_group["group_title"] == "Chicago Bulls Games"
    assert bulls_group["occurrence_count"] == 2
    assert [event["id"] for event in bulls_group["occurrences"]] == [
        "bulls-knicks",
        "bulls-celtics",
    ]


# Verifies shared artwork never groups events with different series identities.
def test_get_event_groups_does_not_group_by_photo(monkeypatch):
    events = [
        _event(
            "bulls-game",
            "Chicago Bulls vs. Miami Heat",
            "2026-12-10",
            series_id="bulls-id",
            series_name="Chicago Bulls",
        ),
        _event(
            "blackhawks-game",
            "Chicago Blackhawks vs. Nashville Predators",
            "2026-12-11",
            series_id="blackhawks-id",
            series_name="Chicago Blackhawks",
        ),
    ]
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        lambda **kwargs: {"events": events, "has_next": False},
    )

    result = get_event_groups(source="all")

    assert len(result["groups"]) == 2


# Verifies uncertain events remain independently actionable singleton groups.
def test_get_event_groups_keeps_events_without_series_separate(monkeypatch):
    events = [
        _event("package-1", "Basketball Package A", "2026-12-10"),
        _event("package-2", "Basketball Package B", "2026-12-11"),
    ]
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        lambda **kwargs: {"events": events, "has_next": False},
    )

    result = get_event_groups(source="all")

    assert [group["occurrence_count"] for group in result["groups"]] == [
        1,
        1,
    ]


# Verifies exact recurring concerts at one venue collapse across dates and times.
def test_get_event_groups_combines_recurring_concerts(monkeypatch):
    events = [
        _event(
            "oasis-1",
            "Oasis Live '27",
            "2027-08-20",
            category="music",
            venue="Allegiant Stadium",
            city="Las Vegas",
        ),
        _event(
            "oasis-2",
            "Oasis Live '27",
            "2027-08-21",
            category="music",
            venue="Allegiant Stadium",
            city="Las Vegas",
        ),
    ]
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        lambda **kwargs: {"events": events, "has_next": False},
    )

    result = get_event_groups(source="all", sort="date")

    assert len(result["groups"]) == 1
    assert result["groups"][0]["group_title"] == "Oasis Live '27"
    assert result["groups"][0]["occurrence_count"] == 2


# Verifies matching titles at different venues stay separate event groups.
def test_get_event_groups_keeps_different_venues_separate(monkeypatch):
    events = [
        _event(
            "oasis-vegas",
            "Oasis Live '27",
            "2027-08-20",
            category="music",
            venue="Allegiant Stadium",
            city="Las Vegas",
        ),
        _event(
            "oasis-boston",
            "Oasis Live '27",
            "2027-08-24",
            category="music",
            venue="Gillette Stadium",
            city="Foxborough",
        ),
    ]
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        lambda **kwargs: {"events": events, "has_next": False},
    )

    result = get_event_groups(source="all")

    assert len(result["groups"]) == 2


# Verifies recurring SerpApi listings follow the same provider-safe rule.
def test_get_event_groups_combines_recurring_eventbrite_events(monkeypatch):
    events = [
        _event(
            "run-1",
            "Fleet Feet Running Club",
            "2026-12-02",
            source="eventbrite",
            venue="Fleet Feet South Loop",
        ),
        _event(
            "run-2",
            "Fleet Feet Running Club",
            "2026-12-09",
            source="eventbrite",
            venue="Fleet Feet South Loop",
        ),
    ]
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        lambda **kwargs: {"events": events, "has_next": False},
    )

    result = get_event_groups(source="all")

    assert len(result["groups"]) == 1
    assert result["groups"][0]["occurrence_count"] == 2


# Verifies grouping refills provider pages before slicing distinct cards.
def test_get_event_groups_groups_before_pagination(monkeypatch):
    pages = {
        0: {
            "events": [
                _event(
                    "bulls-1",
                    "Chicago Bulls vs. Team One",
                    "2026-12-01",
                    series_id="bulls-id",
                    series_name="Chicago Bulls",
                ),
                _event(
                    "bulls-2",
                    "Chicago Bulls vs. Team Two",
                    "2026-12-02",
                    series_id="bulls-id",
                    series_name="Chicago Bulls",
                ),
                _event("single-1", "Single One", "2026-12-03"),
            ],
            "has_next": True,
        },
        1: {
            "events": [
                _event("single-2", "Single Two", "2026-12-04"),
                _event("single-3", "Single Three", "2026-12-05"),
            ],
            "has_next": False,
        },
    }
    mock_filter = Mock(side_effect=lambda **kwargs: pages[kwargs["page"]])
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        mock_filter,
    )

    result = get_event_groups(source="all", size=3, sort="date")

    assert len(result["groups"]) == 3
    assert [call.kwargs["page"] for call in mock_filter.call_args_list] == [
        0,
        1,
    ]
    assert result["has_next"] is True


# Verifies repeated provider occurrences are removed before series grouping.
def test_get_event_groups_removes_repeated_provider_ids(monkeypatch):
    repeated = _event(
        "bulls-1",
        "Chicago Bulls vs. Team One",
        "2026-12-01",
        series_id="bulls-id",
        series_name="Chicago Bulls",
    )
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        lambda **kwargs: {
            "events": [repeated, dict(repeated)],
            "has_next": False,
        },
    )

    result = get_event_groups(source="all")

    assert result["groups"][0]["occurrence_count"] == 1


# Verifies one series is assigned only to its earliest grouped page.
def test_get_event_groups_does_not_repeat_series_across_pages(monkeypatch):
    bulls_first = _event(
        "bulls-1",
        "Chicago Bulls vs. Team One",
        "2026-12-01",
        series_id="bulls-id",
        series_name="Chicago Bulls",
    )
    bulls_second = _event(
        "bulls-2",
        "Chicago Bulls vs. Team Two",
        "2026-12-02",
        series_id="bulls-id",
        series_name="Chicago Bulls",
    )
    pages = {
        0: {
            "events": [bulls_first]
            + [
                _event(f"first-{index}", f"First {index}", "2026-12-03")
                for index in range(19)
            ],
            "has_next": True,
        },
        1: {
            "events": [bulls_second]
            + [
                _event(f"second-{index}", f"Second {index}", "2026-12-04")
                for index in range(20)
            ],
            "has_next": True,
        },
        2: {
            "events": [_event("third-0", "Third 0", "2026-12-05")],
            "has_next": False,
        },
    }
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        lambda **kwargs: pages[kwargs["page"]],
    )

    first_page = get_event_groups(source="all", page=0, size=20)
    second_page = get_event_groups(source="all", page=1, size=20)
    first_ids = {group["group_id"] for group in first_page["groups"]}
    second_ids = {group["group_id"] for group in second_page["groups"]}

    assert "ticketmaster:series:bulls-id" in first_ids
    assert "ticketmaster:series:bulls-id" not in second_ids
    assert first_ids.isdisjoint(second_ids)


# Verifies deeper grouped pages fetch enough raw pages before slicing cards.
def test_get_event_groups_supports_deeper_pages(monkeypatch):
    def fake_filter_events(**kwargs):
        raw_page = kwargs["page"]
        return {
            "events": [
                _event(
                    f"page-{raw_page}-{index}",
                    f"Page {raw_page} Event {index}",
                    "2027-01-01",
                )
                for index in range(20)
            ],
            "has_next": raw_page < 6,
        }

    mock_filter = Mock(side_effect=fake_filter_events)
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        mock_filter,
    )

    result = get_event_groups(source="all", page=5, size=20)

    assert len(result["groups"]) == 20
    assert result["groups"][0]["occurrences"][0]["id"] == "page-5-0"
    assert [call.kwargs["page"] for call in mock_filter.call_args_list] == list(
        range(7)
    )


# Verifies a later warning is removed when Ticketmaster groups already loaded.
def test_get_event_groups_omit_stale_ticketmaster_warning(monkeypatch):
    pages = {
        0: {
            "events": [
                _event(
                    "ticketmaster-1",
                    "Ticketmaster Event",
                    "2027-01-01",
                )
            ],
            "has_next": True,
            "warnings": [],
        },
        1: {
            "events": [
                _event(
                    "eventbrite-1",
                    "Eventbrite Event One",
                    "2027-01-02",
                    source="eventbrite",
                ),
                _event(
                    "eventbrite-2",
                    "Eventbrite Event Two",
                    "2027-01-03",
                    source="eventbrite",
                ),
            ],
            "has_next": False,
            "warnings": [
                "Ticketmaster events are temporarily unavailable"
            ],
        },
    }
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        lambda **kwargs: pages[kwargs["page"]],
    )

    result = get_event_groups(source="all", size=2)

    assert {group["source"] for group in result["groups"]} == {
        "ticketmaster",
        "eventbrite",
    }
    assert result["warnings"] == []


# Verifies a real provider outage warning remains when no Ticketmaster data loads.
def test_get_event_groups_keep_ticketmaster_warning_without_results(monkeypatch):
    monkeypatch.setattr(
        "app.services.event_group_service.filter_events",
        lambda **kwargs: {
            "events": [
                _event(
                    "eventbrite-1",
                    "Eventbrite Event",
                    "2027-01-01",
                    source="eventbrite",
                )
            ],
            "has_next": False,
            "warnings": [
                "Ticketmaster events are temporarily unavailable"
            ],
        },
    )

    result = get_event_groups(source="all")

    assert result["warnings"] == [
        "Ticketmaster events are temporarily unavailable"
    ]
