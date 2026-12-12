from fastapi import APIRouter

from accountable.repo import activities as repo
from accountable.repo import deletes
from accountable.routers.deps import Db, Listing, Me
from accountable.schemas import ActivityIn, ActivityPatch

router = APIRouter(prefix="/activities", tags=["activities"])


@router.get("")
def list_activities(db: Db, params: Listing, contact_id: int | None = None, deal_id: int | None = None):
    return repo.list_activities(db, params, contact_id=contact_id, deal_id=deal_id)


@router.post("", status_code=201)
def create_activity(db: Db, data: ActivityIn, me: Me):
    return repo.create_activity(db, data, me.id)


@router.get("/{activity_id}")
def get_activity(db: Db, activity_id: int):
    return repo.get_activity(db, activity_id)


@router.patch("/{activity_id}")
def update_activity(db: Db, activity_id: int, patch: ActivityPatch, me: Me):
    return repo.update_activity(db, activity_id, patch, me.id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(db: Db, activity_id: int):
    deletes.delete_activity(db, activity_id)
