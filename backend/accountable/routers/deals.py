from fastapi import APIRouter

from accountable.repo import deals as repo
from accountable.repo import deletes, timeline
from accountable.routers.deps import Db, Listing, Me, Today
from accountable.schemas import DealIn, DealMove, DealPatch

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("")
def list_deals(db: Db, params: Listing, today: Today):
    return repo.list_deals(db, params, today)


@router.post("", status_code=201)
def create_deal(db: Db, data: DealIn, today: Today, me: Me):
    return repo.create_deal(db, data, today, me.id)


@router.get("/{deal_id}")
def get_deal(db: Db, deal_id: int, today: Today):
    return repo.get_deal(db, deal_id, today)


@router.patch("/{deal_id}")
def update_deal(db: Db, deal_id: int, patch: DealPatch, today: Today, me: Me):
    return repo.update_deal(db, deal_id, patch, today, me.id)


@router.post("/{deal_id}/move")
def move_deal(db: Db, deal_id: int, move: DealMove, today: Today, me: Me):
    return repo.move_deal(db, deal_id, move, today, me.id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(db: Db, deal_id: int):
    deletes.delete_deal(db, deal_id)


@router.get("/{deal_id}/delete-impact")
def delete_impact(db: Db, deal_id: int):
    return deletes.deal_impact(db, deal_id)


@router.get("/{deal_id}/timeline")
def deal_timeline(db: Db, deal_id: int):
    return timeline.deal_timeline(db, deal_id)
