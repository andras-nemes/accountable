"""Positions of cards in a pipeline column.

Positions are whole numbers with gaps between them, so a card can usually be put between
two others without touching the rest of the column. When there's no gap left, the column
is renumbered, keeping its order.
"""

from collections.abc import Sequence

GAP = 1024

Column = Sequence[tuple[int, int]]  # (deal id, position), in position order


def position_above(first: int | None) -> int:
    """A position above the card at `first`, the top card of a column, or 0 for an empty column."""
    return 0 if first is None else first - GAP


def between(above: int | None, below: int | None) -> int | None:
    """A position between two others, or None when there's no gap left.

    `above` is None for the top of the column, `below` is None for the bottom.
    """
    if above is None:
        return position_above(below)
    if below is None:
        return above + GAP
    if below - above < 2:
        return None
    return (above + below) // 2


def renumber(ids: Sequence[int]) -> list[tuple[int, int]]:
    """Fresh, evenly spaced positions for a column, in the same order."""
    return [(deal_id, (i + 1) * GAP) for i, deal_id in enumerate(ids)]


def place(column: Column, after_id: int | None) -> tuple[int, list[tuple[int, int]]]:
    """Where a card goes when it's put just below `after_id` (None for the top).

    `column` is the column without the card being placed. Returns the card's new position
    and any other cards whose positions had to change (an empty list unless the column was
    renumbered).
    """
    ids = [deal_id for deal_id, _ in column]
    if after_id is not None and after_id not in ids:
        after_id = ids[-1] if ids else None  # the card above has gone: put it at the bottom
    index = 0 if after_id is None else ids.index(after_id) + 1
    above = column[index - 1][1] if index > 0 else None
    below = column[index][1] if index < len(column) else None
    position = between(above, below)
    if position is not None:
        return position, []
    # Only a card between two others can run out of room, and renumbering leaves a wide gap there
    renumbered = renumber(ids)
    return (renumbered[index - 1][1] + renumbered[index][1]) // 2, renumbered


def top(column: Column) -> int:
    """A position above every card in the column."""
    return position_above(column[0][1] if column else None)
