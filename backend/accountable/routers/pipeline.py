from fastapi import APIRouter

from accountable.repo import pipeline as repo
from accountable.routers.deps import Db, Today

router = APIRouter(tags=["pipeline"])


@router.get("/pipeline")
def get_pipeline(db: Db, today: Today):
    return repo.board(db, today)
