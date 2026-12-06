"""The board, its totals, and moving cards."""

from datetime import date, timedelta

import pytest

from accountable.db import contacts, deals
from accountable.positions import GAP

from . import factory as f

TODAY = "2026-12-05"


def post(client, path, **body):
    response = client.post(f"/api/{path}?today={TODAY}", json=body)
    assert response.status_code in (200, 201), response.json()
    return response.json()


def board(client):
    response = client.get(f"/api/pipeline?today={TODAY}")
    assert response.status_code == 200
    return {c["stage"]: c for c in response.json()["columns"]}, response.json()["open"]


def names(column):
    return [d["name"] for d in column["deals"]]


def test_columns_hold_their_deals_in_position_order(client):
    post(client, "deals", name="A", stage="new", value=1000)
    post(client, "deals", name="B", stage="new", value=2000)  # new deals go to the top
    post(client, "deals", name="C", stage="proposal", value=3000)
    columns, _ = board(client)
    assert list(columns) == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert names(columns["new"]) == ["B", "A"]
    assert names(columns["proposal"]) == ["C"]
    assert columns["qualified"]["deals"] == []


def test_totals_and_expected_revenue(client):
    post(client, "deals", name="A", stage="new", value=1000)  # expected 100
    post(client, "deals", name="B", stage="proposal", value=3000, probability=33)  # expected 990
    post(client, "deals", name="C", stage="negotiation", value=4001)  # expected 3000.75
    post(client, "deals", name="D", stage="won", value=50000)
    post(client, "deals", name="E", stage="lost", value=7000)
    columns, open_ = board(client)
    assert (columns["new"]["count"], columns["new"]["value"], columns["new"]["expected"]) == (1, 1000, 100)
    assert columns["proposal"]["expected"] == pytest.approx(990)
    assert columns["negotiation"]["expected"] == pytest.approx(3000.75)
    assert columns["won"]["value"] == 50000
    assert columns["lost"]["value"] == 7000
    assert open_["count"] == 3
    assert open_["value"] == 8001  # Won and Lost aren't counted in the open figures
    assert open_["expected"] == pytest.approx(4090.75)


def test_won_and_lost_show_50_with_full_totals(client, engine):
    # Won 0 closed first and Won 52 last, but Won 0 sits at the top of the column.
    for i in range(53):
        f.deal(
            engine,
            f"Won {i}",
            stage="won",
            value=100,
            position=i * GAP,
            history=[("new", f.T0), ("won", f.T0 + timedelta(hours=i + 1))],
        )
    for i in range(2):
        f.deal(engine, f"Lost {i}", stage="lost", value=10, position=i)
    columns, _ = board(client)
    assert len(columns["won"]["deals"]) == 50
    assert columns["won"]["more"] == 3
    assert columns["won"]["count"] == 53 and columns["won"]["value"] == 5300
    # The 50 closed most recently, shown in their order in the column.
    assert names(columns["won"])[:2] == ["Won 3", "Won 4"]
    assert "Won 0" not in names(columns["won"])
    assert columns["lost"]["more"] == 0 and len(columns["lost"]["deals"]) == 2


def test_late_deals_are_flagged_for_the_given_day(client):
    post(client, "deals", name="Late", stage="proposal", value=1, close_date="2026-12-04")
    post(client, "deals", name="Due today", stage="proposal", value=1, close_date="2026-12-05")
    post(client, "deals", name="Closed", stage="lost", value=1, close_date="2026-01-01")
    columns, open_ = board(client)
    late = {d["name"]: d["late"] for c in columns.values() for d in c["deals"]}
    assert late == {"Late": True, "Due today": False, "Closed": False}
    assert open_["late"] == 1
    later = client.get("/api/pipeline?today=2026-12-10").json()
    assert later["open"]["late"] == 2


def test_moving_to_another_column_applies_the_stage_rules(client):
    contact = post(client, "contacts", name="Dana Okafor")
    deal = post(
        client,
        "deals",
        name="Scanners",
        stage="proposal",
        value=42000,
        probability=60,
        close_date="2027-01-31",
        contact_id=contact["id"],
    )
    moved = post(client, f"deals/{deal['id']}/move", stage="negotiation")
    assert moved["stage"] == "negotiation" and moved["probability"] == 75
    assert moved["close_date"] == "2027-01-31"

    won = post(client, f"deals/{deal['id']}/move", stage="won")
    assert won["probability"] == 100 and won["close_date"] == TODAY
    assert client.get(f"/api/contacts/{contact['id']}?today={TODAY}").json()["status"] == "customer"

    back = client.post(f"/api/deals/{deal['id']}/move?today=2026-12-09", json={"stage": "negotiation"}).json()
    assert back["close_date"] == TODAY  # kept
    assert back["probability"] == 75
    assert client.get(f"/api/contacts/{contact['id']}?today={TODAY}").json()["status"] == "customer"  # stays a customer


def test_moving_to_lost_sets_the_close_date_but_not_the_contact(client):
    contact = post(client, "contacts", name="Lena Ortiz")
    deal = post(client, "deals", name="Portal", stage="new", value=1, contact_id=contact["id"])
    lost = post(client, f"deals/{deal['id']}/move", stage="lost")
    assert lost["close_date"] == TODAY and lost["probability"] == 0
    assert client.get(f"/api/contacts/{contact['id']}?today={TODAY}").json()["status"] == "lead"


def test_a_card_stays_where_it_was_dropped(client):
    ids = {}
    for name in ("D", "C", "B", "A"):  # each goes to the top: A, B, C, D
        ids[name] = post(client, "deals", name=name, stage="new", value=1)["id"]
    x = post(client, "deals", name="X", stage="qualified", value=1)["id"]

    post(client, f"deals/{ids['D']}/move", stage="new", after_id=ids["A"])  # lower in its own column
    assert names(board(client)[0]["new"]) == ["A", "D", "B", "C"]
    post(client, f"deals/{ids['A']}/move", stage="new", after_id=ids["C"])  # to the bottom
    assert names(board(client)[0]["new"]) == ["D", "B", "C", "A"]
    post(client, f"deals/{x}/move", stage="new", after_id=ids["B"])  # into the middle of another column
    columns, _ = board(client)
    assert names(columns["new"]) == ["D", "B", "X", "C", "A"]
    assert names(columns["qualified"]) == []
    post(client, f"deals/{ids['C']}/move", stage="new")  # no drop point: the top
    assert names(board(client)[0]["new"]) == ["C", "D", "B", "X", "A"]


def test_moves_renumber_a_crowded_column(client, engine):
    a = f.deal(engine, "A", stage="new", position=10)
    b = f.deal(engine, "B", stage="new", position=11)
    c = f.deal(engine, "C", stage="qualified", position=0)
    post(client, f"deals/{c}/move", stage="new", after_id=a)
    assert names(board(client)[0]["new"]) == ["A", "C", "B"]
    assert f.row(engine, deals, b)["position"] > f.row(engine, deals, a)["position"] + 1


def test_a_stage_change_in_the_edit_form_follows_the_same_rules(client, engine):
    contact = post(client, "contacts", name="Dana Okafor")
    deal = post(client, "deals", name="Scanners", stage="negotiation", value=1, contact_id=contact["id"])
    # The form sends the stage only: the rules fill in the rest.
    edited = client.patch(f"/api/deals/{deal['id']}?today={TODAY}", json={"stage": "won"}).json()
    assert edited["probability"] == 100 and edited["close_date"] == TODAY
    assert f.row(engine, contacts, contact["id"])["status"] == "customer"
    timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert timeline[0]["description"] == "Moved from Negotiation to Won"
    # The form can change either before saving.
    edited = client.patch(
        f"/api/deals/{deal['id']}?today={TODAY}",
        json={"stage": "proposal", "probability": 40, "close_date": "2027-03-01"},
    ).json()
    assert (edited["probability"], edited["close_date"]) == (40, "2027-03-01")
    # A hand-set probability stays on an edit that doesn't change the stage.
    edited = client.patch(f"/api/deals/{deal['id']}?today={TODAY}", json={"name": "Scanners 2"}).json()
    assert edited["probability"] == 40


def test_creating_in_won_follows_the_rules(client, engine):
    contact = post(client, "contacts", name="Owen Price")
    deal = post(client, "deals", name="Training", stage="won", value=9800, contact_id=contact["id"])
    assert deal["close_date"] == TODAY and deal["probability"] == 100
    assert f.row(engine, contacts, contact["id"])["status"] == "customer"


def test_move_errors(client):
    deal = post(client, "deals", name="A", stage="new", value=1)
    assert client.post(f"/api/deals/{deal['id']}/move?today={TODAY}", json={"stage": "nowhere"}).status_code == 422
    assert (
        client.post(
            f"/api/deals/{deal['id']}/move?today={TODAY}", json={"stage": "new", "after_id": deal["id"]}
        ).status_code
        == 422
    )
    assert client.post(f"/api/deals/999/move?today={TODAY}", json={"stage": "new"}).status_code == 404


def test_today_comes_from_the_browser(client):
    deal = post(client, "deals", name="A", stage="new", value=1)
    tomorrow = (date(2026, 12, 5) + timedelta(days=1)).isoformat()
    moved = client.post(f"/api/deals/{deal['id']}/move?today={tomorrow}", json={"stage": "won"}).json()
    assert moved["close_date"] == tomorrow
    assert client.get("/api/pipeline?today=not-a-date").status_code == 422


def test_a_deal_dropped_below_the_50_shown_stays_on_the_board(client, engine):
    for i in range(60):
        f.deal(engine, f"Won {i}", stage="won", value=1, position=i * GAP)
    deal = post(client, "deals", name="Just won", stage="negotiation", value=5)
    last_shown = board(client)[0]["won"]["deals"][-1]["id"]
    post(client, f"deals/{deal['id']}/move", stage="won", after_id=last_shown)
    won = board(client)[0]["won"]
    assert names(won)[-1] == "Just won"  # where it was dropped, and still on the board
    assert len(won["deals"]) == 50 and won["more"] == 11


def test_quick_add_in_won_gets_todays_close_date(client):
    """The quick-add form sends close_date: null. In Won or Lost that becomes today."""
    won = post(client, "deals", name="Q", stage="won", value=100, close_date=None)
    lost = post(client, "deals", name="R", stage="lost", value=100, close_date=None)
    assert won["close_date"] == TODAY and lost["close_date"] == TODAY
    open_ = post(client, "deals", name="S", stage="new", value=100, close_date=None)
    assert open_["close_date"] is None
    dashboard = client.get(f"/api/dashboard?today={TODAY}").json()
    assert dashboard["headline"]["won_count"] == 1


def test_an_edit_to_won_with_no_close_date_gets_today(client):
    deal = post(client, "deals", name="A", stage="proposal", value=1)
    edited = client.patch(f"/api/deals/{deal['id']}?today={TODAY}", json={"stage": "won", "close_date": None}).json()
    assert edited["close_date"] == TODAY
    # Once closed, the date can still be cleared or changed by hand.
    edited = client.patch(f"/api/deals/{deal['id']}?today={TODAY}", json={"close_date": "2026-11-30"}).json()
    assert edited["close_date"] == "2026-11-30"
