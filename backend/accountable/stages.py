"""The pipeline stages and what happens when a deal changes stage.

Everything here is a pure function, so the rules can be tested on their own.
"""

from dataclasses import dataclass
from datetime import date

STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES: tuple[str, ...] = ("won", "lost")

LABELS: dict[str, str] = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

USUAL_PROBABILITY: dict[str, int] = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

# The funnel's order: how far along the pipeline each stage is. Lost isn't a step.
FUNNEL_STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "negotiation", "won")
FUNNEL_INDEX: dict[str, int] = {stage: i for i, stage in enumerate(FUNNEL_STAGES)}


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """A deal is late when it's still open and its close date is before today."""
    return is_open(stage) and close_date is not None and close_date < today


@dataclass(frozen=True)
class StageChange:
    """The result of moving a deal from one stage to another."""

    from_stage: str | None
    to_stage: str
    probability: int
    close_date: date | None
    contact_becomes_customer: bool


def change_stage(
    *,
    from_stage: str | None,
    to_stage: str,
    close_date: date | None,
    has_contact: bool,
    today: date,
) -> StageChange | None:
    """Applies the stage rules. Returns None when the stage doesn't change.

    `from_stage` is None when the deal is being created.

    1. The probability becomes the new stage's usual value.
    2. Won or Lost sets the close date to today.
    3. Won with a main contact makes the contact a customer.
    4. Moving back out of Won or Lost keeps the close date (and the contact stays a customer).
    5. Every change is recorded (the caller stores the returned StageChange).
    """
    if to_stage not in STAGES:
        raise ValueError(f"Unknown stage: {to_stage}")
    if from_stage == to_stage:
        return None
    new_close_date = today if to_stage in CLOSED_STAGES else close_date
    return StageChange(
        from_stage=from_stage,
        to_stage=to_stage,
        probability=USUAL_PROBABILITY[to_stage],
        close_date=new_close_date,
        contact_becomes_customer=(to_stage == "won" and has_contact),
    )


def describe(from_stage: str | None, to_stage: str) -> str:
    """How a stage change reads in a timeline."""
    if from_stage is None:
        return f"Created in {LABELS[to_stage]}"
    return f"Moved from {LABELS[from_stage]} to {LABELS[to_stage]}"
