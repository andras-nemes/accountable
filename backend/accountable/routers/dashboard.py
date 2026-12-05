from fastapi import APIRouter

from accountable.repo import dashboard as repo
from accountable.routers.deps import Db, Today

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(db: Db, today: Today):
    return repo.dashboard(db, today)
