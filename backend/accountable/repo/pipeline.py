"""The board by column: every open deal and the 50 most recently closed in Won and Lost.

Which 50 are shown goes by when each deal last changed stage, so a deal just closed is always
on the board wherever it was dropped. Those 50 are shown in position order, so a card stays
where it was dropped. Each column's totals count every deal in its stage.
"""

from datetime import date

from sqlalchemy import Engine, func, select

from accountable.db import deals, stage_changes
from accountable.repo.deals import base_query, shape
from accountable.stages import CLOSED_STAGES, LABELS, OPEN_STAGES, STAGES

CLOSED_LIMIT = 50


def board(engine: Engine, today: date) -> dict:
    with engine.connect() as conn:
        totals = {
            row.stage: row
            for row in conn.execute(
                select(
                    deals.c.stage,
                    func.count().label("count"),
                    func.coalesce(func.sum(deals.c.value), 0).label("value"),
                    func.coalesce(func.sum(deals.c.value * deals.c.probability), 0).label("weighted"),
                ).group_by(deals.c.stage)
            )
        }
        open_rows = (
            conn.execute(base_query().where(deals.c.stage.in_(OPEN_STAGES)).order_by(deals.c.position, deals.c.id))
            .mappings()
            .all()
        )
        # When each deal entered its current stage: its latest stage change.
        entered = (
            select(stage_changes.c.deal_id, func.max(stage_changes.c.changed_at).label("at"))
            .group_by(stage_changes.c.deal_id)
            .subquery()
        )
        closed_rows = []
        for stage in CLOSED_STAGES:
            latest = (
                select(deals.c.id)
                .select_from(deals.outerjoin(entered, entered.c.deal_id == deals.c.id))
                .where(deals.c.stage == stage)
                .order_by(entered.c.at.is_(None), entered.c.at.desc(), deals.c.id.desc())
                .limit(CLOSED_LIMIT)
            )
            closed_rows += (
                conn.execute(base_query().where(deals.c.id.in_(latest)).order_by(deals.c.position, deals.c.id))
                .mappings()
                .all()
            )

    cards: dict[str, list[dict]] = {stage: [] for stage in STAGES}
    for row in [*open_rows, *closed_rows]:
        cards[row["stage"]].append(shape(row, today))

    columns = []
    for stage in STAGES:
        total = totals.get(stage)
        count = total.count if total else 0
        columns.append(
            {
                "stage": stage,
                "label": LABELS[stage],
                "count": count,
                "value": int(total.value) if total else 0,
                "expected": (float(total.weighted) / 100) if total else 0,
                "deals": cards[stage],
                "more": max(0, count - len(cards[stage])),
            }
        )
    open_totals = [totals[stage] for stage in OPEN_STAGES if stage in totals]
    return {
        "today": today.isoformat(),
        "columns": columns,
        "open": {
            "count": sum(total.count for total in open_totals),
            "value": sum(int(total.value) for total in open_totals),
            "expected": sum(float(total.weighted) / 100 for total in open_totals),
            "late": sum(1 for stage in OPEN_STAGES for deal in cards[stage] if deal["late"]),
        },
    }
