"""Card positions in a pipeline column."""

from itertools import pairwise

from accountable.positions import GAP, between, place, renumber, top

COLUMN = [(1, 1000), (2, 2000), (3, 3000)]


def order_after(column, deal_id, position, renumbered):
    positions = dict(renumbered) if renumbered else dict(column)
    positions[deal_id] = position
    return [d for d, _ in sorted(positions.items(), key=lambda item: item[1])]


def test_between_two_cards():
    position, renumbered = place(COLUMN, after_id=1)
    assert 1000 < position < 2000
    assert renumbered == []
    assert order_after(COLUMN, 9, position, renumbered) == [1, 9, 2, 3]


def test_at_the_top():
    position, renumbered = place(COLUMN, after_id=None)
    assert position < 1000
    assert renumbered == []
    assert top(COLUMN) < 1000


def test_at_the_bottom():
    position, renumbered = place(COLUMN, after_id=3)
    assert position > 3000
    assert renumbered == []


def test_into_an_empty_column():
    assert place([], after_id=None) == (0, [])


def test_between():
    assert between(None, None) == 0
    assert between(None, 10) == 10 - GAP
    assert between(10, None) == 10 + GAP
    assert between(10, 20) == 15
    assert between(10, 11) is None


def test_renumbers_when_the_gaps_run_out():
    tight = [(1, 10), (2, 11), (3, 12)]
    position, renumbered = place(tight, after_id=1)
    assert renumbered == renumber([1, 2, 3])
    assert order_after(tight, 9, position, renumbered) == [1, 9, 2, 3]
    # Every gap is wide again.
    positions = sorted([p for _, p in renumbered] + [position])
    assert all(b - a >= 2 for a, b in pairwise(positions))


def test_many_drops_in_the_same_place_keep_the_order():
    column = [(1, 0), (2, GAP)]
    expected = [1, 2]
    for new_id in range(100, 140):
        position, renumbered = place(column, after_id=1)
        positions = dict(renumbered) if renumbered else dict(column)
        positions[new_id] = position
        column = sorted(positions.items(), key=lambda item: item[1])
        expected.insert(1, new_id)
        assert [d for d, _ in column] == expected
