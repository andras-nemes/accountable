# Tests

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

`npm test` runs all three suites. Every behaviour in the spec, `docs/spec.md` and its area files, is covered by at least one of them. Unit test coverage under 80%, for the backend or the frontend, fails `npm test`.

- **Backend unit and API tests (pytest, `backend/tests/`):**
  - The field checks.
  - The delete rules.
  - The stage rules: probability, close date, customer status, moving back, and the stage-change record.
  - Late and overdue.
  - Positions.
  - Each dashboard figure against data built for the test.
  - Search, sort and paging.
- **Frontend unit tests (Vitest, `frontend/src/**/*.test.ts(x)`):**
  - Money and date formatting in more than one locale.
  - Form checks.
  - The figures shown on the pipeline when a card moves.
  - The mode toggle, and reading, applying and remembering the mode.
  - The contrast of every text colour on its surface, in light mode and in dark mode, read from `tokens.css`.
  - No colour anywhere in the frontend outside `tokens.css`.
- **End-to-end tests (Playwright with the installed Chrome, `e2e/`):**
  - A walkthrough of every section and action, saving a screenshot of each screen to `docs/walkthrough/`.
  - Changes still there after a refresh and after a restart.
  - Keyboard-only use, including moving a deal between stages.
  - The mode toggle: it switches every section to dark mode and back, and the choice is still there after a reload.
  - An automated contrast and accessibility check (axe) on each screen, in light mode and in dark mode.
  - Every section fitting a 1280px screen with the large data, in both modes, and long names, websites and emails wrapping so every column, button and date stays in view.
  - Every screen loading with the brand fonts with no internet connection.
  - The response times in `architecture.md` with the large data.
  - No errors in the browser's console.

The field rules live in two places, `backend/accountable/schemas.py` and `frontend/src/lib/validation.ts`, and shared cases in `testdata/` keep them in step.

Passing tests is necessary but not enough. Before a change is called done, someone uses Accountable end to end in Chrome, checks each screen it touches by eye against the spec and the brand, with no errors in the console, and the product owner signs it off.
