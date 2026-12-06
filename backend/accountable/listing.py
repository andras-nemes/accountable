"""Shared search, sort and paging for the tables, done in SQL.

Each table gives the columns its search looks in and a fixed list of columns it can be
sorted by. Anything else is refused.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

from sqlalchemy import ColumnElement, Connection, Select, func, or_, select

from accountable.schemas import FieldErrors

DEFAULT_PAGE_SIZE = 25
MAX_PAGE_SIZE = 100


@dataclass(frozen=True)
class ListParams:
    q: str = ""
    sort: str | None = None
    order: Literal["asc", "desc"] | None = None
    page: int = 1
    page_size: int = DEFAULT_PAGE_SIZE


@dataclass(frozen=True)
class Sortable:
    """A column a table can be sorted by. Text is sorted without regard to case."""

    expression: ColumnElement
    text: bool = False


def _escape_like(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def search_clause(columns: Sequence[ColumnElement], q: str) -> ColumnElement | None:
    q = q.strip()
    if not q:
        return None
    pattern = f"%{_escape_like(q.lower())}%"
    return or_(*[func.lower(column).like(pattern, escape="\\") for column in columns])


def order_clause(sortables: dict[str, Sortable], sort: str, order: str) -> list[ColumnElement]:
    if sort not in sortables:
        raise FieldErrors({"sort": "You can't sort by that column"}, "You can't sort by that column")
    if order not in ("asc", "desc"):
        raise FieldErrors({"order": "Sort ascending or descending"}, "Sort ascending or descending")
    sortable = sortables[sort]
    expression = func.lower(sortable.expression) if sortable.text else sortable.expression
    ordered = expression.asc() if order == "asc" else expression.desc()
    # Empty values always go last, whichever way the column is sorted.
    return [sortable.expression.is_(None).asc(), ordered]


def run_list(
    conn: Connection,
    query: Select,
    *,
    params: ListParams,
    search: Sequence[ColumnElement],
    sortables: dict[str, Sortable],
    default_sort: tuple[str, str],
    tiebreak: ColumnElement,
) -> tuple[list[dict], int]:
    """Applies search, sort and paging to `query`. Returns the page's rows and the total count."""
    if params.page < 1:
        raise FieldErrors({"page": "Enter a page number from 1"})
    if not 1 <= params.page_size <= MAX_PAGE_SIZE:
        raise FieldErrors({"page_size": f"Enter a page size from 1 to {MAX_PAGE_SIZE}"})

    where = search_clause(search, params.q)
    if where is not None:
        query = query.where(where)

    total = conn.execute(select(func.count()).select_from(query.order_by(None).subquery())).scalar_one()

    sort = params.sort or default_sort[0]
    order = params.order or (default_sort[1] if sort == default_sort[0] else "asc")
    query = query.order_by(*order_clause(sortables, sort, order), tiebreak.asc())
    query = query.limit(params.page_size).offset((params.page - 1) * params.page_size)
    rows = [dict(row) for row in conn.execute(query).mappings()]
    return rows, total


def text(column: ColumnElement) -> Sortable:
    return Sortable(column, text=True)


def plain(column: ColumnElement) -> Sortable:
    return Sortable(column)
