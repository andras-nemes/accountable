"""The field rules, using the cases shared with the frontend's form checks."""

from datetime import date, datetime

import pytest
from pydantic import ValidationError

from accountable.schemas import (
    ActivityIn,
    ContactIn,
    DealIn,
    OrganizationIn,
    OrganizationPatch,
    field_errors,
    normalize_website,
)

from .shared import load

MODELS = {"organization": OrganizationIn, "contact": ContactIn, "deal": DealIn, "activity": ActivityIn}
CASES = [
    pytest.param(kind, case, id=f"{kind}-{i}")
    for kind, cases in load("validation_cases.json").items()
    for i, case in enumerate(cases)
]


def validate(kind: str, data: dict):
    try:
        return MODELS[kind].model_validate(data), {}
    except ValidationError as exc:
        return None, field_errors(exc.errors())


@pytest.mark.parametrize("kind,case", CASES)
def test_shared_cases(kind, case):
    record, errors = validate(kind, case["data"])
    assert errors == case["errors"]
    for field, expected in case.get("expect", {}).items():
        assert getattr(record, field) == expected


def test_required_fields_for_every_kind():
    assert validate("organization", {})[1] == {"name": "Enter a name"}
    assert validate("contact", {})[1] == {"name": "Enter a name"}
    assert set(validate("deal", {})[1]) == {"name", "stage", "value"}
    assert set(validate("activity", {})[1]) == {"type", "description"}


def test_website_is_saved_with_https():
    assert normalize_website("example.com") == "https://example.com"
    assert OrganizationIn(name="A", website="example.com").website == "https://example.com"


def test_value_range_in_whole_dollars():
    assert DealIn(name="D", stage="new", value=0).value == 0
    assert DealIn(name="D", stage="new", value=100_000_000).value == 100_000_000
    for bad in (-1, 100_000_001, 99.5, True):
        assert "value" in validate("deal", {"name": "D", "stage": "new", "value": bad})[1]


def test_probability_range():
    for good in (0, 55, 100):
        assert DealIn(name="D", stage="new", value=1, probability=good).probability == good
    for bad in (-1, 101):
        assert "probability" in validate("deal", {"name": "D", "stage": "new", "value": 1, "probability": bad})[1]


def test_activity_needs_a_contact_or_a_deal():
    errors = validate("activity", {"type": "call", "description": "Hi"})[1]
    assert errors == {"contact_id": "Choose a contact or a deal"}


def test_activity_time_is_stored_in_utc():
    activity = ActivityIn(type="call", description="Hi", contact_id=1, occurred_at="2026-12-05T10:00:00+02:00")
    assert activity.occurred_at == datetime(2026, 12, 5, 8, 0)


def test_activity_defaults_to_now_and_not_done():
    activity = ActivityIn(type="note", description="Hi", deal_id=1, follow_up_date=date(2026, 12, 8))
    assert activity.done is False
    assert activity.occurred_at is not None


def test_patch_only_checks_given_fields():
    patch = OrganizationPatch.model_validate({"industry": "Retail"})
    assert patch.model_fields_set == {"industry"}
    with pytest.raises(ValidationError):
        OrganizationPatch.model_validate({"name": ""})
