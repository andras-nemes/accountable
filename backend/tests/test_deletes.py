"""The delete rules and the counts for the delete question."""

import pytest
from sqlalchemy.exc import IntegrityError

from accountable.db import activities, contacts, deals, organizations, stage_changes
from accountable.repo import deletes
from accountable.schemas import NotFound

from . import factory as f


@pytest.fixture
def world(engine):
    """An organization with 2 contacts and 2 deals, activities on each, one on both a contact and a deal."""
    o = f.org(engine)
    c1 = f.contact(engine, "Dana Okafor", organization_id=o)
    c2 = f.contact(engine, "Lena Ortiz", organization_id=o)
    d1 = f.deal(
        engine,
        "Warehouse scanners",
        organization_id=o,
        contact_id=c1,
        stage="proposal",
        history=[("new", f.T0), ("qualified", f.T0), ("proposal", f.T0)],
    )
    d2 = f.deal(engine, "Fleet tracking", organization_id=o, contact_id=c2)
    a_contact = f.activity(engine, contact_id=c1)
    a_deal = f.activity(engine, deal_id=d1)
    a_both = f.activity(engine, contact_id=c1, deal_id=d2)
    a_other = f.activity(engine, contact_id=c2)
    return {
        "o": o,
        "c1": c1,
        "c2": c2,
        "d1": d1,
        "d2": d2,
        "a_contact": a_contact,
        "a_deal": a_deal,
        "a_both": a_both,
        "a_other": a_other,
    }


def test_deleting_an_organization_keeps_its_contacts_and_deals(engine, world):
    assert deletes.organization_impact(engine, world["o"]) == {"name": "Kestrel Logistics", "contacts": 2, "deals": 2}
    deletes.delete_organization(engine, world["o"], "local-tom")
    assert f.row(engine, organizations, world["o"]) is None
    for c in ("c1", "c2"):
        assert f.row(engine, contacts, world[c])["organization_id"] is None
    for d in ("d1", "d2"):
        assert f.row(engine, deals, world[d])["organization_id"] is None
    assert len(f.ids(engine, activities)) == 4


def test_deleting_a_contact_deletes_their_activities_and_keeps_their_deals(engine, world):
    assert deletes.contact_impact(engine, world["c1"]) == {"name": "Dana Okafor", "activities": 2, "deals": 1}
    deletes.delete_contact(engine, world["c1"], "local-tom")
    assert f.row(engine, contacts, world["c1"]) is None
    assert f.row(engine, deals, world["d1"])["contact_id"] is None
    remaining = set(f.ids(engine, activities))
    assert remaining == {world["a_deal"], world["a_other"]}


def test_deleting_a_deal_deletes_its_activities_and_stage_history(engine, world):
    assert deletes.deal_impact(engine, world["d1"]) == {
        "name": "Warehouse scanners",
        "activities": 1,
        "stage_changes": 3,
    }
    deletes.delete_deal(engine, world["d1"])
    assert f.row(engine, deals, world["d1"]) is None
    assert f.ids(engine, stage_changes, stage_changes.c.deal_id == world["d1"]) == []
    assert world["a_deal"] not in f.ids(engine, activities)
    assert f.row(engine, contacts, world["c1"]) is not None


def test_an_activity_on_a_contact_and_a_deal_goes_when_either_goes(engine, world):
    deletes.delete_deal(engine, world["d2"])
    assert world["a_both"] not in f.ids(engine, activities)

    other = f.activity(engine, contact_id=world["c2"], deal_id=world["d1"])
    deletes.delete_contact(engine, world["c2"], "local-tom")
    assert other not in f.ids(engine, activities)


def test_deleting_an_activity(engine, world):
    deletes.delete_activity(engine, world["a_contact"])
    assert world["a_contact"] not in f.ids(engine, activities)


def test_missing_records(engine):
    for fn in (deletes.delete_deal, deletes.contact_impact):
        with pytest.raises(NotFound):
            fn(engine, 999)
    for fn in (deletes.delete_organization, deletes.delete_contact):
        with pytest.raises(NotFound):
            fn(engine, 999, "local-tom")


def test_the_database_enforces_the_links(engine, world):
    # Foreign keys are on: an activity can't point at a deal that doesn't exist,
    # and it must have a contact or a deal.
    with pytest.raises(IntegrityError):
        f.activity(engine, deal_id=999)
    with pytest.raises(IntegrityError):
        f.activity(engine)
