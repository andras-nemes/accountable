# Intent: layout fixes

## Problem

A round of testing after dark mode found layouts that break with big or long content, which no test covered:

- With the large data, the pipeline's column totals run out of their columns on a 1280px screen.
- A long website, email or name widens a table past its panel, which hides its last columns and the row's Edit and Delete buttons.
- A follow-up with a long web address in it pushes its date out of the dashboard panel.

The spec supports screens 1280px wide and up, and up to about 5,000 contacts and 2,000 deals.

## Proposed outcome

Every section fits a 1280px screen with the large data and with long names, websites and emails, in light mode and in dark mode.

## Constraints

- With the sample data, every screen looks exactly as it does today, in both modes.
- Figures (amounts, counts, dates) stay on one line.
- A test fails if any of these breaks again.

## Not in this change

- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test covers the three cases, and fails without the fix.
3. The walkthrough and dark mode screenshots are unchanged, apart from the clock times they show.
