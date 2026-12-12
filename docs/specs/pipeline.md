# Pipeline

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

- One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **Above the board:** the number of open deals, their total value, and their expected revenue (each deal's value × probability, added up).
- **On each column:** its stage name and colour, the number of deals, the total value, and the expected revenue. Won and Lost show only their total, which isn't counted in the open figures.
- **Which cards show:** open stages always show every deal. Won and Lost show the 50 deals that most recently changed stage into them, in their place in the column, then "and 312 more in Deals". The column's totals still count every deal in that stage.
- **On each card:** the deal's name, organization and main contact, its value, its probability, and its close date. A late card stands out with a Raspberry "Late" label and the date it was due.
- **Moving a card:** dragging it to another column changes its stage, following the stage rules in `records.md`. Dragging it within a column changes its place. A card can be dropped anywhere in a column, and it stays exactly where it was dropped, after a refresh too. A card moved with the keyboard menu, or added in a column, has no drop point, so it goes to the top of the column.
- **Updating:** the board's and the columns' figures change as soon as the card is dropped. If the save fails, the card goes back and a message says why.
- **Keyboard:** each card is focusable and has a "Move to stage" menu (Enter or the menu key). The menu lists the stages with their usual probability. With the drag library's keyboard support, Space picks a card up, the arrow keys move it and Space drops it.
- **Adding a deal:** each column has an "Add deal" button. It opens a short form for name and value, with an optional organization and contact, and the deal starts at that column's stage and probability.
- **Opening a deal:** a click on a card, or Enter on it, opens the deal's page.

## Layout

- A Midnight bar at the top with the open value, the expected revenue, and a strip showing each stage's share of the open value.
- Each column shows its count, value, expected revenue, and a thin bar for its share of the open value.
- Cards are compact and show the value first.
- Late cards are tinted Raspberry and say how late they are.
- The Won and Lost columns are narrower.
- "Add deal" opens a short form at the top of the column.
