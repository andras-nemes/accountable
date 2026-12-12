# Tests

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

`npm test` runs all three suites. Every behaviour in the spec, `docs/spec.md` and its area files, is covered by at least one of them. Unit test coverage under 80%, for the backend or the frontend, fails `npm test`. Every unit test runs in under a second on this computer, since CI runs on a much slower machine.

No test touches Supabase or the network, with or without the settings in `.env`: they use their own SQLite databases and sign in locally as the made-up teammates. CI needs no secrets.

- **Backend unit and API tests (pytest, `backend/tests/`):**
  - The field checks.
  - The delete rules.
  - The stage rules: probability, close date, customer status, moving back, and the stage-change record.
  - Late and overdue.
  - Positions.
  - Each dashboard figure against data built for the test.
  - Search, sort and paging, with Unicode case-insensitive substring matching, including accented letters, Greek sigma and linked names.
  - Every API route but the two open ones refusing a request with no token, an expired one, one with a bad signature and one from another Supabase project, and the open ones showing no data.
  - The person taken from the token and never from the request, and the users table kept up to date with their name.
  - Who added and last changed each kind of record, including a move on the pipeline, marking a follow-up done, and a contact made a customer by a won deal.
  - Local sign-in refused, and `npm start`'s settings check failing with the missing settings named, when the app runs against Supabase.
  - Migrations and first-start seeding, including search backfill, retry after a failed first seed, and keeping an empty legacy database empty.
- **Frontend unit tests (Vitest, `frontend/src/**/*.test.ts(x)`):**
  - Money and date formatting in more than one locale.
  - Form checks.
  - The figures shown on the pipeline when a card moves.
  - A person's name and initials, from a display name and from an email, with one part and with several.
  - The theme: reading, applying and remembering Light, Dark and System, System following the device's setting as it changes, and a choice saved by the old toggle carried over.
  - The user menu and the sign-in screen, including the wrong-password and ended-session messages and retryable session renewal.
  - The contrast of every text colour on its surface, in light mode and in dark mode, read from `tokens.css`.
  - No colour anywhere in the frontend outside `tokens.css`.
- **End-to-end tests (Playwright with the installed Chrome, `e2e/`):**
  - A walkthrough of every section and action, with a screenshot of each screen. `npm run screenshots` saves them to `docs/walkthrough/` (and the dashboard and pipeline in both modes to `docs/changes/dark-mode/`) for the product owner; any other run saves them to the git-ignored `test-results/`, so a test run never changes files in git.
  - Changes still there after a refresh and after a restart.
  - Keyboard-only use, including moving a deal between stages.
  - Signed out, every address showing the sign-in screen. Signing in locally going to the page that was asked for, and signing out going back to the sign-in screen.
  - Signing out clearing the signed-in view in a second tab of the same browser session.
  - The menu's theme: it switches every section to dark mode and back, the choice is still there after a reload, and System follows the device's setting, light and dark.
  - "Added by" on each record page and on activities in timelines and recent activity.
  - The header search on every page, finding an organization, a contact and a deal by part of a name, in any case.
  - An automated contrast and accessibility check (axe) on each screen, the sign-in screen and the open user menu included, in light mode and in dark mode.
  - Every section, record detail page and both sign-in forms fitting a 1280px screen in both modes, including the large data, long record titles, websites and emails.
  - Every screen loading with the brand fonts with no internet connection.
  - The response times in `architecture.md` with the large data.
  - No errors in the browser's console.

The field rules live in two places, `backend/accountable/schemas.py` and `frontend/src/lib/validation.ts`, and shared cases in `testdata/` keep them in step.

Passing tests is necessary but not enough. Before a change is called done, someone uses Accountable end to end in Chrome, checks each screen it touches by eye against the spec and the brand, with no errors in the console, and the product owner signs it off.

The tests never sign in with Supabase, so a person checks that by hand: `npm start` on this computer, signing in with a real Supabase user, using each section, and signing out. After a change to the database, they also check the live tables through Supabase's read-only MCP server.
