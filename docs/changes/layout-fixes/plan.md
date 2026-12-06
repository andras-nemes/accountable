# Plan: layout fixes

How the change in `intent.md` gets built. CSS only, plus one end-to-end test file.

## Files that change

| File | Change |
|---|---|
| `frontend/src/styles/global.css` | The pipeline column's figures wrap, putting the expected revenue under the total when the two don't fit (`.ch .v`). Table cells break inside a long word, with figures (`.num`) kept on one line. Card names and their organization line break long words. The follow-up and recent activity lists let their text column shrink and break long words |
| `e2e/layout.spec.ts` (new) | Every section at 1280px with the large data, in both modes; then long-named records added through the API |
| `docs/spec.md` | The new test, under Tests |
| `docs/STATUS.md` | The round's findings, as "Round 4" under Review findings |

## Order of work

### Phase 1: find and fix

1. Probe each section at 1280px and 1440px, in both modes, with the large data on a scratch database, for figures wider than their box and pages that scroll sideways.
2. Add long-named records and probe the tables, record pages, cards and the dashboard's lists.
3. Fix each in `global.css`, and probe again.

### Phase 2: tests

1. `e2e/layout.spec.ts`. Run it without the fixes to see it fail, then with them.
2. `npm run check`.
3. Compare the walkthrough and dark mode screenshots with the committed ones, pixel by pixel.

## Risks

| Risk | What we do about it |
|---|---|
| **`overflow-wrap: anywhere` lets a table squeeze columns**, since a column's narrowest width becomes one letter | Figures keep `white-space: nowrap`. Text only breaks inside a word when the table can't fit otherwise, and the screenshots prove the sample data looks the same |
| **The light look changes** | The screenshot comparison, pixel by pixel |
| **The large data in one spec file leaks into others** on the same worker | Every spec file reseeds before it runs (checked) |

## Proof

### End-to-end tests (`e2e/layout.spec.ts`)

- Every section (dashboard, pipeline, organizations, contacts, deals) fits a 1280px screen with the large data, in light mode: no page scrolling sideways, and no figure wider than its box.
- The same in dark mode.
- With an organization, contact and deal with long names, websites and emails: each table stays inside its panel with the row's Delete button in view, the pipeline card's name doesn't overflow, and a follow-up due today with a long web address keeps its date inside the panel.

### Checked by eye

- The probe's screenshots at 1280px with the large data and the long names, before and after.
- The walkthrough and dark mode screenshots, compared with the committed ones.
