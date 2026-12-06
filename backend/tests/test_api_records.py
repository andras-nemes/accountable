"""Create, read, update and delete for each kind of record, through the API."""

TODAY = "2026-12-05"


def test_organization_crud(client):
    created = client.post(
        "/api/organizations", json={"name": "Kestrel Logistics", "website": "kestrel.com", "industry": "Logistics"}
    )
    assert created.status_code == 201
    org = created.json()
    assert org["website"] == "https://kestrel.com"
    assert org["created_at"].endswith("Z")

    got = client.get(f"/api/organizations/{org['id']}?today={TODAY}").json()
    assert got["name"] == "Kestrel Logistics" and got["contacts"] == [] and got["deals"] == []

    updated = client.patch(f"/api/organizations/{org['id']}", json={"industry": "Freight"}).json()
    assert updated["industry"] == "Freight" and updated["name"] == "Kestrel Logistics"

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}?today={TODAY}").status_code == 404


def test_contact_crud(client):
    org = client.post("/api/organizations", json={"name": "Pepper & Pine"}).json()
    contact = client.post(
        "/api/contacts", json={"name": "Priya Shah", "email": "priya@pp.com", "organization_id": org["id"]}
    )
    assert contact.status_code == 201
    contact = contact.json()
    assert contact["status"] == "lead"
    assert contact["organization"] == {"id": org["id"], "name": "Pepper & Pine"}

    got = client.get(f"/api/contacts/{contact['id']}?today={TODAY}").json()
    assert got["deals"] == [] and got["email"] == "priya@pp.com"

    updated = client.patch(
        f"/api/contacts/{contact['id']}", json={"status": "qualified", "organization_id": None}
    ).json()
    assert updated["status"] == "qualified" and updated["organization"] is None

    org_page = client.get(f"/api/organizations/{org['id']}?today={TODAY}").json()
    assert org_page["contacts"] == []

    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}?today={TODAY}").status_code == 404


def test_deal_crud(client):
    contact = client.post("/api/contacts", json={"name": "Lena Ortiz"}).json()
    deal = client.post(
        f"/api/deals?today={TODAY}",
        json={"name": "Patient portal", "stage": "proposal", "value": 36000, "contact_id": contact["id"]},
    )
    assert deal.status_code == 201
    deal = deal.json()
    assert deal["probability"] == 50
    assert deal["contact"]["name"] == "Lena Ortiz"

    updated = client.patch(
        f"/api/deals/{deal['id']}?today={TODAY}", json={"probability": 60, "close_date": "2026-12-01"}
    ).json()
    assert updated["probability"] == 60
    assert updated["late"] is True  # still open, and the close date has passed

    got = client.get(f"/api/deals/{deal['id']}?today={TODAY}").json()
    assert got["stage"] == "proposal" and got["probability"] == 60

    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}?today={TODAY}").status_code == 404


def test_activity_crud(client):
    contact = client.post("/api/contacts", json={"name": "Dana Okafor"}).json()
    activity = client.post(
        "/api/activities",
        json={
            "type": "call",
            "description": "Talked through pricing",
            "occurred_at": "2026-12-05T09:15:00Z",
            "contact_id": contact["id"],
            "follow_up_date": "2026-12-08",
        },
    )
    assert activity.status_code == 201
    activity = activity.json()
    assert activity["occurred_at"] == "2026-12-05T09:15:00Z"
    assert activity["done"] is False and activity["contact"]["id"] == contact["id"]

    done = client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True

    cleared = client.patch(f"/api/activities/{activity['id']}", json={"follow_up_date": None}).json()
    assert cleared["follow_up_date"] is None and cleared["done"] is False

    unlinked = client.patch(f"/api/activities/{activity['id']}", json={"contact_id": None})
    assert unlinked.status_code == 422
    assert unlinked.json()["fields"] == {"contact_id": "Choose a contact or a deal"}

    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/activities/{activity['id']}").status_code == 404


def test_field_errors_come_back_as_message_and_fields(client):
    response = client.post(f"/api/deals?today={TODAY}", json={"name": "", "value": -5})
    assert response.status_code == 422
    body = response.json()
    assert body["fields"] == {
        "name": "Enter a name",
        "stage": "Choose a stage",
        "value": "Enter a whole number of dollars from 0 to 100,000,000",
    }
    assert body["message"]

    one = client.post("/api/contacts", json={"name": "Ana", "email": "nope"}).json()
    assert one == {"message": "Enter a valid email address", "fields": {"email": "Enter a valid email address"}}


def test_links_must_exist(client):
    response = client.post("/api/contacts", json={"name": "Ana", "organization_id": 999})
    assert response.status_code == 422
    assert response.json()["fields"] == {"organization_id": "Choose an organization from the list"}
    response = client.post("/api/activities", json={"type": "note", "description": "x", "deal_id": 999})
    assert response.json()["fields"] == {"deal_id": "Choose a deal from the list"}


def test_missing_records_return_404(client):
    for path in (
        f"/api/organizations/999?today={TODAY}",
        f"/api/contacts/999?today={TODAY}",
        f"/api/deals/999?today={TODAY}",
        "/api/activities/999",
        "/api/contacts/999/timeline",
        "/api/deals/999/delete-impact",
    ):
        response = client.get(path)
        assert response.status_code == 404, path
        assert response.json()["message"]
    assert client.patch(f"/api/deals/999?today={TODAY}", json={"name": "x"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404


def test_delete_impact_endpoints(client):
    org = client.post("/api/organizations", json={"name": "Orla Schools Trust"}).json()
    contact = client.post("/api/contacts", json={"name": "Owen Price", "organization_id": org["id"]}).json()
    deal = client.post(
        f"/api/deals?today={TODAY}",
        json={
            "name": "Training",
            "stage": "new",
            "value": 9800,
            "organization_id": org["id"],
            "contact_id": contact["id"],
        },
    ).json()
    client.post(
        "/api/activities",
        json={"type": "note", "description": "Hi", "contact_id": contact["id"], "deal_id": deal["id"]},
    )

    assert client.get(f"/api/organizations/{org['id']}/delete-impact").json() == {
        "name": "Orla Schools Trust",
        "contacts": 1,
        "deals": 1,
    }
    assert client.get(f"/api/contacts/{contact['id']}/delete-impact").json() == {
        "name": "Owen Price",
        "activities": 1,
        "deals": 1,
    }
    assert client.get(f"/api/deals/{deal['id']}/delete-impact").json() == {
        "name": "Training",
        "activities": 1,
        "stage_changes": 1,
    }


def test_options_lists(client):
    client.post("/api/organizations", json={"name": "b org"})
    client.post("/api/organizations", json={"name": "A org"})
    assert [o["name"] for o in client.get("/api/options/organizations").json()] == ["A org", "b org"]
    assert client.get("/api/options/nothing").status_code == 404


def test_today_is_required_where_it_matters(client):
    """The backend never guesses the date: a request that needs it and leaves it out is refused."""
    for path in ("/api/pipeline", "/api/dashboard", "/api/deals"):
        response = client.get(path)
        assert response.status_code == 422, path
        assert response.json()["fields"] == {"today": "Send today's date as YYYY-MM-DD"}
    assert client.post("/api/deals", json={"name": "A", "stage": "new", "value": 1}).status_code == 422


def test_probability_is_required_when_given(client):
    deal = client.post(f"/api/deals?today={TODAY}", json={"name": "A", "stage": "proposal", "value": 1}).json()
    assert deal["probability"] == 50  # left out: the stage's usual probability
    for blank in (None, ""):
        response = client.patch(f"/api/deals/{deal['id']}?today={TODAY}", json={"probability": blank})
        assert response.status_code == 422
        assert response.json()["fields"] == {"probability": "Enter a probability"}
        response = client.post(
            f"/api/deals?today={TODAY}", json={"name": "B", "stage": "new", "value": 1, "probability": blank}
        )
        assert response.json()["fields"] == {"probability": "Enter a probability"}
