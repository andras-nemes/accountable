"""Shared parameters for the endpoints."""

from datetime import date
from typing import Annotated, Literal

from fastapi import Depends, Query
from sqlalchemy import Engine

from accountable.auth import Person, current_person
from accountable.db import get_engine
from accountable.listing import DEFAULT_PAGE_SIZE, ListParams
from accountable.schemas import FieldErrors


def engine() -> Engine:
    return get_engine()


def today(today: Annotated[date | None, Query(description="The browser's local date")] = None) -> date:
    """The browser sends its local date, so the backend never guesses a time zone. A request
    that needs it and leaves it out is refused."""
    if today is None:
        raise FieldErrors({"today": "Send today's date as YYYY-MM-DD"})
    return today


def list_params(
    q: str = "",
    sort: str | None = None,
    order: Literal["asc", "desc"] | None = None,
    page: int = 1,
    page_size: int = DEFAULT_PAGE_SIZE,
) -> ListParams:
    return ListParams(q=q, sort=sort, order=order, page=page, page_size=page_size)


Db = Annotated[Engine, Depends(engine)]
Today = Annotated[date, Depends(today)]
Listing = Annotated[ListParams, Depends(list_params)]
Me = Annotated[Person, Depends(current_person)]
