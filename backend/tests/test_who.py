"""Who added each record and who last changed it: set from the token on every save, side effects
included, and shown by name everywhere a record or activity comes back."""

from .conftest import bearer

TODAY = "2026-12-05"
PRIYA = {"id": "local-priya", "name": "Priya Shah"}
TOM = {"id": "local-tom", "name": "Tom Ellis"}


def as_tom() -> dict:
    return bearer("local-tom")


def add_activity(client, **links):
    body = {"type": "note", "description": "Sent the quote", "occurred_at": "2026-12-04T10:00:00Z", **links}
    return client.post("/api/activities", json=body).json()


def test_each_kind_of_record_records_who_added_it(client):
    org = client.post("/api/organizations", json={"name": "Halden Foods"}).json()
    contact = client.post("/api/contacts", json={"name": "Lena Ortiz"}).json()
    deal = client.post(f"/api/deals?today={TODAY}", json={"name": "Cold store", "stage": "new", "value": 9000}).json()
    activity = add_activity(client, contact_id=contact["id"])
    for record in (org, contact, deal, activity):
        assert record["created_by"] == PRIYA
        assert record["updated_by"] == PRIYA


def test_an_edit_records_who_last_changed_it(client):
    org = client.post("/api/organizations", json={"name": "Halden Foods"}).json()
    contact = client.post("/api/contacts", json={"name": "Lena Ortiz"}).json()
    deal = client.post(f"/api/deals?today={TODAY}", json={"name": "Cold store", "stage": "new", "value": 9000}).json()
    activity = add_activity(client, contact_id=contact["id"])

    edits = [
        client.patch(f"/api/organizations/{org['id']}", json={"industry": "Food"}, headers=as_tom()),
        client.patch(f"/api/contacts/{contact['id']}", json={"phone": "555 0100"}, headers=as_tom()),
        client.patch(f"/api/deals/{deal['id']}?today={TODAY}", json={"value": 9500}, headers=as_tom()),
        client.patch(f"/api/activities/{activity['id']}", json={"description": "Quote sent"}, headers=as_tom()),
    ]
    for edited in (response.json() for response in edits):
        assert edited["created_by"] == PRIYA
        assert edited["updated_by"] == TOM


def test_a_pipeline_move_is_a_change_within_a_column_and_between_columns(client):
    new = lambda name: client.post(
        f"/api/deals?today={TODAY}", json={"name": name, "stage": "new", "value": 1000}
    ).json()
    first, second = new("First"), new("Second")

    within = client.post(
        f"/api/deals/{first['id']}/move?today={TODAY}",
        json={"stage": "new", "after_id": second["id"]},
        headers=as_tom(),
    ).json()
    assert within["updated_by"] == TOM

    between = client.post(
        f"/api/deals/{second['id']}/move?today={TODAY}", json={"stage": "proposal", "after_id": None}, headers=as_tom()
    ).json()
    assert between["stage"] == "proposal" and between["updated_by"] == TOM


def test_marking_a_follow_up_done_is_a_change(client):
    contact = client.post("/api/contacts", json={"name": "Lena Ortiz"}).json()
    activity = add_activity(client, contact_id=contact["id"], follow_up_date="2026-12-08")
    done = client.patch(f"/api/activities/{activity['id']}", json={"done": True}, headers=as_tom()).json()
    assert done["done"] is True and done["updated_by"] == TOM


def test_the_contact_a_won_deal_makes_a_customer_was_changed_by_the_winner(client):
    contact = client.post("/api/contacts", json={"name": "Lena Ortiz"}).json()
    deal = client.post(
        f"/api/deals?today={TODAY}",
        json={"name": "Cold store", "stage": "negotiation", "value": 9000, "contact_id": contact["id"]},
    ).json()
    client.post(
        f"/api/deals/{deal['id']}/move?today={TODAY}", json={"stage": "won", "after_id": None}, headers=as_tom()
    )

    won_contact = client.get(f"/api/contacts/{contact['id']}?today={TODAY}").json()
    assert won_contact["status"] == "customer"
    assert won_contact["created_by"] == PRIYA and won_contact["updated_by"] == TOM


def test_a_request_cant_say_who_added_or_changed_a_record(client):
    org = client.post(
        "/api/organizations?created_by=local-tom",
        json={"name": "Halden Foods", "created_by": "local-tom", "updated_by": "local-tom"},
    ).json()
    assert org["created_by"] == PRIYA and org["updated_by"] == PRIYA

    edited = client.patch(
        f"/api/organizations/{org['id']}", json={"industry": "Food", "updated_by": "local-tom"}
    ).json()
    assert edited["updated_by"] == PRIYA


def test_every_list_page_and_timeline_carries_the_names(client):
    org = client.post("/api/organizations", json={"name": "Halden Foods"}).json()
    contact = client.post("/api/contacts", json={"name": "Lena Ortiz", "organization_id": org["id"]}).json()
    deal = client.post(
        f"/api/deals?today={TODAY}",
        json={"name": "Cold store", "stage": "new", "value": 9000, "contact_id": contact["id"]},
    ).json()
    add_activity(client, deal_id=deal["id"])

    lists = [
        client.get("/api/organizations").json()["items"],
        client.get("/api/contacts").json()["items"],
        client.get(f"/api/deals?today={TODAY}").json()["items"],
        client.get("/api/activities").json()["items"],
    ]
    for items in lists:
        assert items and all(item["created_by"] == PRIYA for item in items)

    timelines = [
        client.get(f"/api/contacts/{contact['id']}/timeline").json(),
        client.get(f"/api/deals/{deal['id']}/timeline").json(),
    ]
    for entries in timelines:
        activities = [entry for entry in entries if entry["kind"] == "activity"]
        assert activities and all(entry["created_by"] == PRIYA for entry in activities)

    recent = client.get(f"/api/dashboard?today={TODAY}").json()["recent"]
    assert any(entry["kind"] == "activity" and entry["created_by"] == PRIYA for entry in recent)
    board = client.get(f"/api/pipeline?today={TODAY}").json()
    cards = [card for column in board["columns"] for card in column["deals"]]
    assert cards and all(card["created_by"] == PRIYA for card in cards)


def test_deleting_a_record_counts_as_a_change_to_the_records_that_lose_their_link(client):
    org = client.post("/api/organizations", json={"name": "Halden Foods"}).json()
    contact = client.post("/api/contacts", json={"name": "Lena Ortiz", "organization_id": org["id"]}).json()
    deal = client.post(
        f"/api/deals?today={TODAY}",
        json={
            "name": "Cold store",
            "stage": "new",
            "value": 9000,
            "organization_id": org["id"],
            "contact_id": contact["id"],
        },
    ).json()

    client.delete(f"/api/organizations/{org['id']}", headers=as_tom())
    for path in (f"/api/contacts/{contact['id']}?today={TODAY}", f"/api/deals/{deal['id']}?today={TODAY}"):
        record = client.get(path).json()
        assert record["organization"] is None and record["updated_by"] == TOM, path

    client.patch(f"/api/deals/{deal['id']}?today={TODAY}", json={"value": 9100})  # Priya, last
    client.delete(f"/api/contacts/{contact['id']}", headers=as_tom())
    record = client.get(f"/api/deals/{deal['id']}?today={TODAY}").json()
    assert record["contact"] is None and record["updated_by"] == TOM
