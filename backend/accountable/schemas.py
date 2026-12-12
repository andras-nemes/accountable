"""Pydantic models for each record in and out, with the field rules from the spec.

Every rule gives a plain message, such as "Enter a name", which the API returns with the
field it belongs to. The frontend's `lib/validation.ts` repeats these rules and messages
so forms can check before saving; `testdata/validation_cases.json` keeps the two in step.
"""

import re
from collections.abc import Mapping, Sequence
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Annotated, Any, Literal, LiteralString
from urllib.parse import urlsplit

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    ValidationError,
    model_validator,
)
from pydantic_core import PydanticCustomError

from accountable.stages import STAGES

MAX_VALUE = 100_000_000
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
HOST_RE = re.compile(r"^(localhost|([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63})(:\d{1,5})?$", re.IGNORECASE)


class FieldErrors(Exception):
    """Problems with fields, returned as {message, fields}."""

    def __init__(self, fields: dict[str, str], message: str = "Check the highlighted fields"):
        super().__init__(message)
        self.message = message
        self.fields = fields


class NotFound(Exception):
    def __init__(self, message: str = "That record doesn't exist. It may have been deleted."):
        super().__init__(message)
        self.message = message


# ---------- Field rules ----------


def _wrong_type(message: LiteralString) -> PydanticCustomError:
    """A value of the wrong kind, such as true for a number. Pydantic shows it under the field,
    as it does a ValueError; a TypeError would fail the whole request instead."""
    return PydanticCustomError("wrong_type", message)


def _blank_to_none(value: Any) -> Any:
    if isinstance(value, str) and not value.strip():
        return None
    return value


def text_rule(*, required_message: str | None, max_length: int, strip: bool = True):
    """A text field: trimmed, empty treated as missing, with a length limit."""

    def check(value: Any) -> str | None:
        if value is not None and not isinstance(value, str):
            raise ValueError("Enter text")
        if isinstance(value, str) and strip:
            value = value.strip()
        value = _blank_to_none(value)
        if value is None:
            if required_message:
                raise ValueError(required_message)
            return None
        if len(value) > max_length:
            raise ValueError(f"Use {max_length:,} characters or fewer")
        return value

    return BeforeValidator(check)


def _email(value: Any) -> str | None:
    value = _blank_to_none(value.strip() if isinstance(value, str) else value)
    if value is None:
        return None
    if not isinstance(value, str) or len(value) > 320 or not EMAIL_RE.match(value):
        raise ValueError("Enter a valid email address")
    return value


def normalize_website(value: str) -> str:
    """`example.com` becomes `https://example.com`. Raises ValueError if it isn't a web address."""
    value = value.strip()
    if " " in value:
        raise ValueError("Enter a valid website address")
    if not re.match(r"^[a-z][a-z0-9+.-]*://", value, re.IGNORECASE):
        value = "https://" + value
    parts = urlsplit(value)
    if parts.scheme.lower() not in ("http", "https") or not HOST_RE.match(parts.netloc or ""):
        raise ValueError("Enter a valid website address")
    return value


def _website(value: Any) -> str | None:
    value = _blank_to_none(value)
    if value is None:
        return None
    if not isinstance(value, str) or len(value) > 2000:
        raise ValueError("Enter a valid website address")
    return normalize_website(value)


def _whole_number(value: Any, low: int, high: int, message: LiteralString, missing: str) -> int:
    value = _blank_to_none(value)
    if value is None:
        raise ValueError(missing)
    if isinstance(value, bool):
        raise _wrong_type(message)
    if isinstance(value, str):
        if not re.fullmatch(r"\d+", value.strip()):
            raise ValueError(message)
        value = int(value.strip())
    if isinstance(value, float):
        if not value.is_integer():
            raise ValueError(message)
        value = int(value)
    if not isinstance(value, int) or not low <= value <= high:
        raise ValueError(message)
    return value


VALUE_MESSAGE = "Enter a whole number of dollars from 0 to 100,000,000"
PROBABILITY_MESSAGE = "Enter a whole number from 0 to 100"


def _value(value: Any) -> int:
    return _whole_number(value, 0, MAX_VALUE, VALUE_MESSAGE, "Enter a value")


def _probability(value: Any) -> int:
    """Required when given. Left out of a new deal, it's the stage's usual probability."""
    return _whole_number(value, 0, 100, PROBABILITY_MESSAGE, "Enter a probability")


def choice_rule(options: tuple[str, ...], message: str, *, required: bool = True):
    def check(value: Any) -> str | None:
        value = _blank_to_none(value)
        if value is None and not required:
            return None
        if value not in options:
            raise ValueError(message)
        return value

    return BeforeValidator(check)


def _date(value: Any) -> date | None:
    value = _blank_to_none(value)
    if value is None:
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    if isinstance(value, str):
        try:
            return date.fromisoformat(value.strip())
        except ValueError:
            pass
    raise ValueError("Enter a valid date")


def _datetime(value: Any) -> datetime:
    value = _blank_to_none(value)
    if value is None:
        raise ValueError("Enter when it happened")
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value.strip())
        except ValueError:
            raise ValueError("Enter a valid date and time") from None
    if not isinstance(value, datetime):
        raise _wrong_type("Enter a valid date and time")
    if value.tzinfo is not None:
        value = value.astimezone(UTC).replace(tzinfo=None)
    return value


def _id(value: Any) -> int | None:
    value = _blank_to_none(value)
    if value is None:
        return None
    if isinstance(value, bool):
        raise _wrong_type("Choose from the list")
    try:
        number = int(value)
    except (TypeError, ValueError):
        raise ValueError("Choose from the list") from None
    if number <= 0 or (isinstance(value, float) and not value.is_integer()):
        raise ValueError("Choose from the list")
    return number


def _done(value: Any) -> bool:
    if value is None:
        return False
    if isinstance(value, bool):
        return value
    raise ValueError("Choose yes or no")


Name = Annotated[str, text_rule(required_message="Enter a name", max_length=200)]
OptionalName = Annotated[str | None, text_rule(required_message="Enter a name", max_length=200)]
Website = Annotated[str | None, BeforeValidator(_website)]
Industry = Annotated[str | None, text_rule(required_message=None, max_length=100)]
Notes = Annotated[str | None, text_rule(required_message=None, max_length=5000)]
Email = Annotated[str | None, BeforeValidator(_email)]
Phone = Annotated[str | None, text_rule(required_message=None, max_length=50)]
JobTitle = Annotated[str | None, text_rule(required_message=None, max_length=100)]
RecordId = Annotated[int | None, BeforeValidator(_id)]
_status_rule = choice_rule(("lead", "qualified", "customer"), "Choose a status")
ContactStatus = Annotated[Literal["lead", "qualified", "customer"], _status_rule]
_stage_rule = choice_rule(STAGES, "Choose a stage")
Stage = Annotated[str, _stage_rule]
Value = Annotated[int, BeforeValidator(_value)]
Probability = Annotated[int | None, BeforeValidator(_probability)]
OptionalDate = Annotated[date | None, BeforeValidator(_date)]
_type_rule = choice_rule(("note", "call", "email"), "Choose a type")
ActivityType = Annotated[Literal["note", "call", "email"], _type_rule]
_description_rule = text_rule(required_message="Enter a description", max_length=5000)
Description = Annotated[str, _description_rule]
OccurredAt = Annotated[datetime, BeforeValidator(_datetime)]
Done = Annotated[bool, BeforeValidator(_done)]

# The same rules for an edit, where a field left out stays None. A null sent on purpose is still refused.
OptionalContactStatus = Annotated[Literal["lead", "qualified", "customer"] | None, _status_rule]
OptionalStage = Annotated[str | None, _stage_rule]
OptionalValue = Annotated[int | None, BeforeValidator(_value)]
OptionalActivityType = Annotated[Literal["note", "call", "email"] | None, _type_rule]
OptionalDescription = Annotated[str | None, _description_rule]
OptionalOccurredAt = Annotated[datetime | None, BeforeValidator(_datetime)]
OptionalDone = Annotated[bool | None, BeforeValidator(_done)]


class _In(BaseModel):
    model_config = ConfigDict(extra="ignore")

    @model_validator(mode="before")
    @classmethod
    def _missing_as_none(cls, data: Any) -> Any:
        """A required field left out goes to its own rule as None, so it gets that rule's message,
        such as "Enter a name", instead of Pydantic's own."""
        if not isinstance(data, dict):
            return data
        missing = {name: None for name, field in cls.model_fields.items() if field.is_required() and name not in data}
        return {**missing, **data}


# ---------- Organizations ----------


class OrganizationIn(_In):
    name: Name
    website: Website = None
    industry: Industry = None
    notes: Notes = None


class OrganizationPatch(_In):
    name: OptionalName = None
    website: Website = None
    industry: Industry = None
    notes: Notes = None


# ---------- Contacts ----------


class ContactIn(_In):
    name: Name
    email: Email = None
    phone: Phone = None
    job_title: JobTitle = None
    organization_id: RecordId = None
    status: ContactStatus = "lead"


class ContactPatch(_In):
    name: OptionalName = None
    email: Email = None
    phone: Phone = None
    job_title: JobTitle = None
    organization_id: RecordId = None
    status: OptionalContactStatus = None


# ---------- Deals ----------


class DealIn(_In):
    name: Name
    organization_id: RecordId = None
    contact_id: RecordId = None
    stage: Stage
    value: Value
    probability: Probability = None  # the stage's usual probability when left out; null is refused
    close_date: OptionalDate = None  # left out or null in Won or Lost, it's today


class DealPatch(_In):
    name: OptionalName = None
    organization_id: RecordId = None
    contact_id: RecordId = None
    stage: OptionalStage = None
    value: OptionalValue = None
    probability: Probability = None
    close_date: OptionalDate = None


class DealMove(_In):
    stage: Stage
    after_id: RecordId = None  # the card just above where it was dropped; None for the top


# ---------- Activities ----------


def _check_contact_or_deal(contact_id: int | None, deal_id: int | None) -> None:
    if contact_id is None and deal_id is None:
        raise PydanticCustomError("contact_or_deal", "Choose a contact or a deal")


class ActivityIn(_In):
    type: ActivityType
    description: Description
    occurred_at: OccurredAt = Field(default_factory=lambda: datetime.now(UTC).replace(tzinfo=None))
    contact_id: RecordId = None
    deal_id: RecordId = None
    follow_up_date: OptionalDate = None
    done: Done = False

    @model_validator(mode="after")
    def _rules(self) -> "ActivityIn":
        _check_contact_or_deal(self.contact_id, self.deal_id)
        if self.follow_up_date is None:
            self.done = False
        return self


class ActivityPatch(_In):
    type: OptionalActivityType = None
    description: OptionalDescription = None
    occurred_at: OptionalOccurredAt = None
    contact_id: RecordId = None
    deal_id: RecordId = None
    follow_up_date: OptionalDate = None
    done: OptionalDone = None


# ---------- Out ----------


def iso_utc(value: datetime | None) -> str | None:
    """A stored UTC time as ISO 8601 with a Z, for the browser to show in local time."""
    if value is None:
        return None
    if value.tzinfo is not None:
        value = value.astimezone(UTC).replace(tzinfo=None)
    return value.isoformat() + "Z"


def to_json(row) -> dict:
    """A database row as a JSON-ready dict: times in UTC with a Z, dates as YYYY-MM-DD."""
    result = {}
    for key, value in dict(row).items():
        if isinstance(value, datetime):
            result[key] = iso_utc(value)
        elif isinstance(value, date):
            result[key] = value.isoformat()
        elif isinstance(value, Decimal):  # Postgres gives sums as Decimal
            result[key] = int(value) if value == value.to_integral_value() else float(value)
        else:
            result[key] = value
    return result


# ---------- Errors ----------

_FALLBACK_MESSAGES = {
    "missing": "This is required",
    "int_parsing": "Enter a whole number",
    "date_from_datetime_parsing": "Enter a valid date",
    "date_parsing": "Enter a valid date",
    "date_type": "Enter a valid date",
    "int_type": "Enter a whole number",
    "greater_than_equal": "Enter a larger number",
    "less_than_equal": "Enter a smaller number",
    "json_invalid": "The request couldn't be read",
}


def field_errors(errors: Sequence[Mapping[str, Any]]) -> dict[str, str]:
    """Turns Pydantic's errors into {field: message}, keeping the first message per field."""
    fields: dict[str, str] = {}
    for error in errors:
        loc = [part for part in error.get("loc", ()) if part not in ("body", "query", "path")]
        if error.get("type") == "contact_or_deal":
            field = "contact_id"
        else:
            field = ".".join(str(part) for part in loc) or "request"
        message = str(error.get("msg", ""))
        if message.startswith("Value error, "):
            message = message[len("Value error, ") :]
        elif error.get("type") in _FALLBACK_MESSAGES:
            message = _FALLBACK_MESSAGES[error["type"]]
        fields.setdefault(field, message)
    return fields


def validation_problem(exc: ValidationError) -> FieldErrors:
    return FieldErrors(field_errors(exc.errors()))
