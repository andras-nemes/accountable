from fastapi import APIRouter

from accountable.repo import contacts as repo
from accountable.repo import deletes, timeline
from accountable.routers.deps import Db, Listing, Me, Today
from accountable.schemas import ContactIn, ContactPatch

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("")
def list_contacts(db: Db, params: Listing, status: str | None = None):
    return repo.list_contacts(db, params, status=status or None)


@router.post("", status_code=201)
def create_contact(db: Db, data: ContactIn, me: Me):
    return repo.create_contact(db, data, me.id)


@router.get("/{contact_id}")
def get_contact(db: Db, contact_id: int, today: Today):
    return repo.get_contact(db, contact_id, today)


@router.patch("/{contact_id}")
def update_contact(db: Db, contact_id: int, patch: ContactPatch, me: Me):
    return repo.update_contact(db, contact_id, patch, me.id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(db: Db, contact_id: int, me: Me):
    deletes.delete_contact(db, contact_id, me.id)


@router.get("/{contact_id}/delete-impact")
def delete_impact(db: Db, contact_id: int):
    return deletes.contact_impact(db, contact_id)


@router.get("/{contact_id}/timeline")
def contact_timeline(db: Db, contact_id: int):
    return timeline.contact_timeline(db, contact_id)
