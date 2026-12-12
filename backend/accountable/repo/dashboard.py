"""Every dashboard figure for a given `today`. Each figure is its own function so it can be
tested alone.

- The months are the last 12, including the current one (decision 1).
- Revenue and deals won count deals in Won by the month of their close date.
- The funnel takes deals created in those 12 months. Each counts towards every stage up to
  the furthest it reached by its stage history, Lost aside. Won is the deals now won (decision 2).
- Win rate is won ÷ (won + lost) for deals closed in those months (decision 9).
- Follow-ups are every overdue one and every one due in the next 7 days, soonest first (decision 5).
"""

from datetime import date, datetime, timedelta

from sqlalchemy import Connection, Engine, and_, case, extract, func, select

from accountable.db import activities, deals, stage_changes
from accountable.repo import activities as activity_repo
from accountable.repo.timeline import activity_entry, merge_entries, stage_change_entry, stage_change_query
from accountable.stages import FUNNEL_INDEX, FUNNEL_STAGES, LABELS, OPEN_STAGES

RECENT_LIMIT = 10
FOLLOW_UP_DAYS = 7


def _add_months(day: date, months: int) -> date:
    index = day.year * 12 + day.month - 1 + months
    return date(index // 12, index % 12 + 1, 1)


def months(today: date) -> list[date]:
    """The first day of each of the last 12 months, oldest first, ending with this month."""
    return [_add_months(today, offset) for offset in range(-11, 1)]


def window(today: date) -> tuple[date, date]:
    """The first and last day of the 12-month window."""
    return months(today)[0], _add_months(today, 1) - timedelta(days=1)


def _closed_in_window(stage: str, today: date):
    start, end = window(today)
    return and_(deals.c.stage == stage, deals.c.close_date >= start, deals.c.close_date <= end)


def monthly_won(conn: Connection, today: date) -> list[dict]:
    # extract() runs on SQLite and Postgres alike, where strftime() is SQLite's own.
    year, month = extract("year", deals.c.close_date), extract("month", deals.c.close_date)
    rows = conn.execute(
        select(
            year.label("year"),
            month.label("month"),
            func.count().label("count"),
            func.sum(deals.c.value).label("value"),
        )
        .where(_closed_in_window("won", today))
        .group_by(year, month)
    ).all()
    found = {f"{int(row.year):04d}-{int(row.month):02d}": row for row in rows}
    result = []
    for first in months(today):
        key = first.strftime("%Y-%m")
        row = found.get(key)
        result.append(
            {
                "month": key,
                "value": int(row.value) if row else 0,
                "count": row.count if row else 0,
                "current": first.year == today.year and first.month == today.month,
            }
        )
    return result


def revenue_summary(month_rows: list[dict]) -> dict:
    best = max(month_rows, key=lambda m: m["value"], default=None)
    return {
        "total": sum(m["value"] for m in month_rows),
        "this_month": month_rows[-1]["value"] if month_rows else 0,
        "best_month": {"month": best["month"], "value": best["value"]} if best and best["value"] > 0 else None,
    }


def win_rate(conn: Connection, today: date) -> dict:
    won = conn.execute(select(func.count()).select_from(deals).where(_closed_in_window("won", today))).scalar_one()
    lost = conn.execute(select(func.count()).select_from(deals).where(_closed_in_window("lost", today))).scalar_one()
    return {"won": won, "lost": lost, "rate": (won / (won + lost)) if won + lost else None}


def open_by_stage(conn: Connection) -> list[dict]:
    rows = {
        row.stage: row
        for row in conn.execute(
            select(
                deals.c.stage,
                func.count().label("count"),
                func.sum(deals.c.value).label("value"),
                func.sum(deals.c.value * deals.c.probability).label("weighted"),
            )
            .where(deals.c.stage.in_(OPEN_STAGES))
            .group_by(deals.c.stage)
        )
    }
    return [
        {
            "stage": stage,
            "label": LABELS[stage],
            "count": rows[stage].count if stage in rows else 0,
            "value": int(rows[stage].value) if stage in rows else 0,
            "expected": float(rows[stage].weighted) / 100 if stage in rows else 0,
        }
        for stage in OPEN_STAGES
    ]


def late_count(conn: Connection, today: date) -> int:
    return conn.execute(
        select(func.count()).select_from(deals).where(deals.c.stage.in_(OPEN_STAGES), deals.c.close_date < today)
    ).scalar_one()


def funnel(conn: Connection, today: date) -> list[dict]:
    start, _ = window(today)
    step = case(
        {stage: index for stage, index in FUNNEL_INDEX.items() if stage != "won"},
        value=stage_changes.c.to_stage,
        else_=None,  # Lost and Won aren't counted from the history
    )
    reached = (
        select(
            deals.c.id,
            deals.c.value,
            case(
                (deals.c.stage == "won", FUNNEL_INDEX["won"]),
                else_=func.coalesce(func.max(step), 0),
            ).label("reach"),
        )
        .select_from(deals.outerjoin(stage_changes, stage_changes.c.deal_id == deals.c.id))
        .where(deals.c.created_at >= datetime.combine(start, datetime.min.time()))
        .group_by(deals.c.id)
        .subquery()
    )
    sums = conn.execute(
        select(
            *[
                func.coalesce(func.sum(case((reached.c.reach >= i, reached.c.value), else_=0)), 0)
                for i in range(len(FUNNEL_STAGES))
            ],
            *[func.coalesce(func.sum(case((reached.c.reach >= i, 1), else_=0)), 0) for i in range(len(FUNNEL_STAGES))],
        )
    ).one()
    n = len(FUNNEL_STAGES)
    values, counts = [int(v) for v in sums[:n]], [int(c) for c in sums[n:]]
    first = values[0]
    return [
        {
            "stage": stage,
            "label": LABELS[stage],
            "value": values[i],
            "count": counts[i],
            "share": (values[i] / first) if first else 0,
        }
        for i, stage in enumerate(FUNNEL_STAGES)
    ]


def follow_ups(conn: Connection, today: date) -> list[dict]:
    rows = conn.execute(
        activity_repo.base_query()
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= today + timedelta(days=FOLLOW_UP_DAYS),
        )
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
    ).mappings()
    result = []
    for row in rows:
        item = activity_repo.shape(row)
        due = row["follow_up_date"]
        item["due"] = "overdue" if due < today else "today" if due == today else "upcoming"
        result.append(item)
    return result


def recent_activity(conn: Connection, limit: int = RECENT_LIMIT) -> list[dict]:
    activity_rows = conn.execute(
        activity_repo.base_query().order_by(activities.c.occurred_at.desc(), activities.c.id.desc()).limit(limit)
    ).mappings()
    change_rows = conn.execute(
        stage_change_query().order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc()).limit(limit)
    ).mappings()
    entries = merge_entries([activity_entry(r) for r in activity_rows] + [stage_change_entry(r) for r in change_rows])
    return entries[:limit]


def dashboard(engine: Engine, today: date) -> dict:
    with engine.connect() as conn:
        month_rows = monthly_won(conn, today)
        revenue = revenue_summary(month_rows)
        rate = win_rate(conn, today)
        stages = open_by_stage(conn)
        follow_up_rows = follow_ups(conn, today)
        late = late_count(conn, today)
        funnel_rows = funnel(conn, today)
        recent = recent_activity(conn)

    won_count = sum(m["count"] for m in month_rows)
    return {
        "today": today.isoformat(),
        "headline": {
            "won_value": revenue["total"],
            "won_count": won_count,
            "open_value": sum(s["value"] for s in stages),
            "open_count": sum(s["count"] for s in stages),
            "late_count": late,
            "expected": sum(s["expected"] for s in stages),
            "follow_ups": len(follow_up_rows),
            "overdue": sum(1 for f in follow_up_rows if f["due"] == "overdue"),
            "due_today": sum(1 for f in follow_up_rows if f["due"] == "today"),
        },
        "months": month_rows,
        "revenue": revenue,
        "deals_won": {
            "count": won_count,
            "lost": rate["lost"],
            "win_rate": rate["rate"],
            "average": (revenue["total"] / won_count) if won_count else None,
        },
        "stages": stages,
        "funnel": funnel_rows,
        "follow_ups": follow_up_rows,
        "recent": recent,
    }
