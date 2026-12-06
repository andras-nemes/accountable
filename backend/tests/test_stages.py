"""The stage rules, as pure functions."""

from datetime import date

from accountable.stages import STAGES, USUAL_PROBABILITY, change_stage, describe, enter_stage, is_late

from .shared import load

TODAY = date(2026, 12, 5)


CONTACT = 7


def move(from_stage, to_stage, close_date=None, contact_id=CONTACT):
    return change_stage(
        from_stage=from_stage, to_stage=to_stage, close_date=close_date, contact_id=contact_id, today=TODAY
    )


def test_usual_probabilities_match_the_shared_table():
    assert USUAL_PROBABILITY == load("stage_probabilities.json")
    assert list(USUAL_PROBABILITY) == list(STAGES)


def test_each_stage_sets_its_usual_probability():
    for stage, probability in USUAL_PROBABILITY.items():
        source = "new" if stage != "new" else "qualified"
        assert move(source, stage).probability == probability


def test_no_change_when_the_stage_stays_the_same():
    # An edit that keeps the stage keeps a hand-set probability: there is no stage change to apply.
    assert move("proposal", "proposal") is None


def test_won_and_lost_set_the_close_date_to_today():
    assert move("negotiation", "won", close_date=date(2027, 1, 31)).close_date == TODAY
    assert move("proposal", "lost", close_date=None).close_date == TODAY


def test_open_stages_keep_the_close_date():
    assert move("new", "qualified", close_date=date(2027, 2, 1)).close_date == date(2027, 2, 1)
    assert move("new", "qualified", close_date=None).close_date is None


def test_winning_makes_the_main_contact_a_customer():
    assert move("negotiation", "won").new_customer_id == CONTACT


def test_winning_with_no_main_contact_changes_nothing_else():
    change = move("negotiation", "won", contact_id=None)
    assert change.new_customer_id is None
    assert change.probability == 100
    assert change.close_date == TODAY


def test_losing_doesnt_touch_the_contact():
    assert move("negotiation", "lost").new_customer_id is None


def test_moving_back_out_of_won_or_lost_keeps_the_close_date():
    closed_on = date(2026, 11, 20)
    back = move("won", "negotiation", close_date=closed_on)
    assert back.close_date == closed_on
    assert back.probability == 75
    assert back.new_customer_id is None  # no change: they stay a customer
    assert move("lost", "proposal", close_date=closed_on).close_date == closed_on


def test_every_change_is_recorded():
    change = move("proposal", "negotiation")
    assert (change.from_stage, change.to_stage) == ("proposal", "negotiation")
    created = enter_stage(from_stage=None, to_stage="new", close_date=None, contact_id=None, today=TODAY)
    assert (created.from_stage, created.to_stage) == (None, "new")


def test_stage_change_wording():
    assert describe("proposal", "negotiation") == "Moved from Proposal to Negotiation"


def test_late_deals():
    assert is_late("proposal", date(2026, 12, 4), TODAY) is True
    assert is_late("proposal", TODAY, TODAY) is False
    assert is_late("proposal", None, TODAY) is False
    assert is_late("won", date(2026, 1, 1), TODAY) is False
    assert is_late("lost", date(2026, 1, 1), TODAY) is False
