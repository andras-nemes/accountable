"""The signed-in person, for the user menu."""

from fastapi import APIRouter

from accountable.routers.deps import Me

router = APIRouter(tags=["me"])


@router.get("/me")
def get_me(me: Me) -> dict:
    return {"id": me.id, "email": me.email, "name": me.name}
