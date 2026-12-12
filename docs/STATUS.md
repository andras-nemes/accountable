# Status

The MVP in `docs/changes/mvp/plan.md` is built, phases 0 to 9. Every test in the plan's Proof section passes. It's waiting for the product owner to review the walkthrough and sign it off.

**Sign-in, search and a user menu** (branch `multi-user`, December 12, 2026) is built to `docs/changes/multi-user/plan.md`, phases 1 to 3, and every automated test in its Proof section passes. Signing in against Supabase with `npm start` hasn't been checked by hand yet. See "Sign-in, search and the user menu" below.

## Where things stand (handover, December 5, 2026)

Read this first when picking the work up in a new session.

**The code.**
- The MVP (`accountable-mvp`) is merged into `main`. Each change since is on its own branch, named after its folder in `docs/changes/`.

**The state.**
- The MVP is complete. It has had a review against `docs/REVIEW.md` and two more bug hunts; every finding is fixed and listed under "Review findings" below.
- `npm test` passes. The test counts and coverage are under "Tests" below.
- `npm run check` passes: formatting, lint, complexity, types, secrets and every test. See "Checks" below.

**Waiting on people, not code.**
1. The product owner signs off the walkthrough screenshots in `docs/walkthrough/` (success criterion 10).
2. Someone uses it end to end in Chrome by hand and checks each screen against mockup 3 and the brand.
3. Someone runs `npm run dev` and `npm test` on a Mac or Linux. So far they've only run on Windows.

**Where the important code is.**

| Area | Files |
|---|---|
| Stage rules: probability, close date, customer, the stage-change record | `backend/accountable/stages.py`, `backend/accountable/repo/deals.py` |
| The pipeline board, and which 50 Won or Lost deals it shows | `backend/accountable/repo/pipeline.py` |
| Dashboard figures, one function each | `backend/accountable/repo/dashboard.py` |
| Field rules, in two copies kept in step by `testdata/` | `backend/accountable/schemas.py`, `frontend/src/lib/validation.ts` |
| Optimistic pipeline moves, and putting the card back on failure | `frontend/src/features/pipeline/useMoveDeal.ts`, `Board.tsx` |
| Tables: search, sort, paging | `frontend/src/components/DataTable.tsx`, `backend/accountable/listing.py` |
| End-to-end test servers, one set per worker, signed in | `e2e/fixtures.ts`, `e2e/globalSetup.ts`, `playwright.config.ts` |
| Sign-in: the token check, local sign-in, the settings check | `backend/accountable/auth.py`, `backend/accountable/config.py`, `frontend/src/auth/` |
| Migrations, and who added and last changed each record | `backend/accountable/migrations/`, `backend/accountable/db.py`, `backend/accountable/repo/common.py` |

**Decided during the build.** Those decisions (`today` required, close dates for deals created as Won or Lost, blank probabilities, which Won and Lost cards show, "Not found" addresses) are now in `docs/spec.md`.

**The docs (December 6, 2026).** `docs/spec.md` now describes the whole product as it stands and is the authority. The MVP's intent and plan moved to `docs/changes/mvp/`. Each future change gets its own `docs/changes/<branch name>/` with an `intent.md` and a `plan.md`; see `AGENTS.md`.

**The spec, split by area (December 12, 2026).** `docs/spec.md` is now a short summary of the whole product with an index, and the detail lives in one file per area in `docs/specs/`: records and rules, tables and pages, pipeline, dashboard, sample data, look and feel, architecture, and tests. Only where it lives changed, not what it says. An agent reads the summary, then only the area files its change touches. `AGENTS.md`, `docs/REVIEW.md` and the reviewer and ui-check subagents point at the area files.

**Pitfalls.**
- **Windows and `uv run`.** Stopping `uv run` doesn't stop the Python it started. The end-to-end tests therefore start `.venv`'s Python directly and stop servers with `taskkill /T`. Python processes listening on ports 8800–8900 or 9300–9420 are left-over test backends and are safe to stop.
- **More than one `vite preview` per project** needs `--bypass-lock`. The test fixtures pass it.
- **Screenshots for the product owner** come only from `npm run screenshots`, into `docs/walkthrough/` and `docs/changes/dark-mode/`. `npm test` and `npm run check` save theirs to the git-ignored `test-results/screenshots/`, so they never leave changed PNGs in git. Run `npm run screenshots`, and commit the result, when a change alters how a screen looks.
- **The speed tests are skipped by Playwright when any other end-to-end test fails**, because they run after the rest. A failing run doesn't say anything about speed.
- **Vitest runs with `isolate: false`**, so a test must not leave global state behind. Tests of plain functions start with `// @vitest-environment node` on a line of its own; any text after it on that line breaks the directive.
- **Git on Windows warns "LF will be replaced by CRLF".** That's its line-ending setting at work and harmless.
- **Migrations (Alembic) make and change the tables**, on the local file and on Supabase. A schema change is a new file in `backend/accountable/migrations/versions/`, written out in full, and `test_migrations.py` checks the migrations still match `db.py`'s `metadata`. On SQLite, `migrate()` turns foreign keys off while it copies a table.
- **Pages draw after the sign-in check.** The app first asks how to sign in and who's signed in, so an end-to-end test must wait for something on the page (the main menu, a card) before pressing Tab or reading it.
- **Table pages have two search boxes**, the header's "Search organizations, contacts and deals" and the table's own, such as "Search organizations". Name a search box exactly (`exact: true`) in a test.
- **`npm run format` formats the frontend only.** The end-to-end tests aren't Prettier-formatted, so don't run Prettier on `e2e/`: it rewraps files that didn't change.
- **Stopping the app from a tool on Windows** leaves its uvicorn and vite running: stop what's still listening on 5173 and 8000 afterwards. `AGENTS.md` says so too.
- **Leave `README.md` alone.** It's the course's guide.
- **Two TypeScripts.** The frontend type-checks with TypeScript 7, which has no JavaScript API, so typescript-eslint can't use it. The repo root has TypeScript 6.0 just for ESLint: it reads the same language. When typescript-eslint supports 7, drop the root one.
- **ESLint 10 and jsx-a11y.** jsx-a11y 6.10 says it wants ESLint 9 or older but uses nothing ESLint 10 removed, so `package.json` has an `overrides` entry for its peer range. Remove it when jsx-a11y supports 10.
- **The dashboard's speed test can fail on a busy laptop.** Here it measures 400–460 ms against its 500 ms target, and over 500 ms when other programs are busy (518 and 569 ms on December 6, 2026). GitHub's runner measured about 210 ms while CI still ran the end-to-end tests; it no longer does, so a local run is now the only measure. Decided: leave the test and the target as they are, and run the speed tests again on their own (`npx playwright test e2e/performance.spec.ts --project speed --no-deps`) before treating a local failure as a slower app.
- **The Stop hook adds about 50 seconds to the end of a turn that changed files.** A turn that changed none ends at once. Delete `.git/claude-check-on-stop` to make it check again anyway.
- **The end-to-end tests use the production build**, where the stylesheet loads in `<head>`. Under `npm run dev` it loads with the app's script, so anything that must happen before the page draws (such as dark mode) needs checking with `npm run dev` too.
- **Line endings.** `.gitattributes` keeps text files LF on every OS, so Prettier and ruff agree with git. Run `npm run format` if a file comes out with CRLF.

**Known, left as it is.**
- The deal value field accepts digits only, so "12,500" and "$12,500" are refused. That follows the spec's whole-dollar rule. Accepting them would mean reading numbers in the browser's own format, where `12.500` means twelve thousand five hundred in German.

**If there's time for more test speed.**
- The table tests in `test_listing.py` build the same records for each of about 40 cases. Sharing them per module would save about 2 seconds.
- Each end-to-end reseed starts a new Python process, about 0.6 seconds each and about 30 per run, spread across the workers.

## Install

You need, once:

- **Node.js 24 or later** (26 is the current LTS), from nodejs.org.
- **uv**, the Python tool, from docs.astral.sh/uv. It installs Python 3.12 for you.
- **Google Chrome**, for the end-to-end tests. Accountable itself works in Chrome and Edge.
- **gitleaks**, for `npm run check`'s secrets check: `winget install Gitleaks.Gitleaks` on Windows, `brew install gitleaks` on a Mac, or a download from github.com/gitleaks/gitleaks/releases on Linux.

Then, in this folder:

```
npm install
uv sync
```

`npm install` also installs the git pre-commit hook (lefthook). It refuses every commit while gitleaks isn't installed, and says how to install it.

`uv sync` downloads Python 3.12 the first time, so it needs the internet once. After that, nothing does.

## Run

```
npm run dev
```

This starts the backend and the frontend and prints the address to open, usually http://127.0.0.1:5173/. Press Ctrl+C to stop. If a port is busy it picks the next free one. It signs in locally: the sign-in screen lists three made-up teammates and needs no password. It never touches Supabase, even with the settings in `.env`.

The first start creates `data/accountable.db` and fills it with the sample data. Every change is kept there between runs. The local sign-in key is `data/accountable.db.auth-key`, beside it (git-ignored), so you stay signed in across restarts.

```
npm start
```

This builds the frontend and runs the app the way Render does, at http://127.0.0.1:8000/ or the next free port: one server for the built frontend and the API, signed in with Supabase, its data in Supabase's Postgres. It reads `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from `.env` and refuses to start without them. Its migrations change the real database, and a new database gets the sample data.

## Other commands

| Command | What it does |
|---|---|
| `npm test` | Runs every test: pytest, then Vitest, then Playwright in Chrome, all three even if one fails. Prints a PASS/FAIL summary and fails if any test failed. Needs nothing else running, and never touches your data. |
| `npm run check` | Every check, then every test: Prettier, ruff format, ESLint, ruff check (with a complexity limit of 15 in both), tsc, ty, gitleaks, then `npm test`. Runs them all even if one fails, prints a PASS/FAIL summary and fails if any failed. Run it before calling work done. |
| `npm run check:quick` | The same without the end-to-end tests: about a minute. |
| `npm run format` | Fixes the formatting: Prettier for the frontend, ruff format and ruff's import order for the backend. |
| `npm start` | Builds the app and runs it the way Render does, against Supabase. See "Run". |
| `npm run seed` | Resets the local data file to the sample data, dated from today. It refuses to run with `DATABASE_URL` set, so it never resets Supabase. |
| `npm run seed -- --large` | Loads the performance data instead: about 5,000 contacts, 2,000 deals and 20,000 activities. |
| `npm run seed -- --today 2026-12-05` | Dates the sample data from another day. |
| `npm run screenshots` | Takes the product owner's screenshots again, into `docs/walkthrough/` and `docs/changes/dark-mode/`. Only when a change alters how a screen looks. |
| `npm run test:backend`, `test:frontend`, `test:e2e` | One kind of test only. |
| `E2E_WORKERS=2 npm run test:e2e` | The end-to-end tests with a set number of workers. |

Stop `npm run dev` before `npm run seed`, or refresh the browser afterwards.

## What's done

- **Phase 0, skeleton and commands.** npm workspace with `frontend/`, the uv project for `backend/`, `npm run dev` (Node script, free-port fallback, works on Windows), `npm test`, brand tokens and Fontsource fonts.
- **Phase 1, database and rules.** Five tables in SQLAlchemy Core with foreign keys and indexes; field rules in `schemas.py`; stage rules in `stages.py`; positions with gaps in `positions.py`; delete rules in `repo/deletes.py`.
- **Phase 2, API.** Every endpoint in the spec, plus `GET /api/options/{kind}` for the pickers in forms. Errors come back as `{message, fields}`.
- **Phase 3, sample data.** `seed/sample.py` (12 organizations, 40 contacts, 37 deals, about 100 activities, dated from today) and `seed/large.py`. A new database is seeded on startup.
- **Phase 4, shell and shared UI.** Mockup 3's icon rail with full section names, skip link, Cerulean focus ring, the API client and the "Can't reach Accountable" state, `DataTable`, dialogs, the delete question.
- **Phase 5, tables, record pages and activities.** All three tables with search, sort, paging and Add/Edit/Delete; the contact status filter; the three record pages; timelines; logging, editing and deleting activities; follow-ups.
- **Phase 6, pipeline.** dnd-kit board with drops kept exactly where they land, optimistic moves that undo on failure, the Move to stage menu, keyboard drag, quick add in each column, late cards, Won and Lost limited to 50.
- **Phase 7, dashboard.** Midnight pipeline panel, revenue line chart, deals-won bar chart, open pipeline by stage, funnel, follow-ups with tabs and checkboxes, recent activity. Every chart has a name and a table of its figures.
- **Phase 8, accessibility, speed and the look.** axe finds no WCAG 2.1 AA problems on any screen, dialog or menu; everything works from the keyboard; the speed targets are met with the large data; the app works offline with its fonts.
- **Compared with mockup 3** using Playwright screenshots, in `docs/mockup-comparison/` (the mockup, and the app before and after). Fixed: the header search on the dashboard ("Search organizations, contacts and deals") and pipeline ("Find a deal"), the best-month callout and flat fill on the revenue chart, equal-height lower dashboard panels with compact follow-ups, full-height pipeline columns with "Add deal" under the cards, and the card menu button shown only on hover or focus.
- **Phase 9, docs and walkthrough.** This file, the Commands section in `AGENTS.md`, and the walkthrough screenshots in `docs/walkthrough/`.
- **Review and two bug hunts**, with every finding fixed. See "Review findings" below.
- **Faster tests (December 5, 2026).** `npm test` went from about 4¼ minutes to about 2¼. It has grown since; see "How long the tests take".
- **Checks (December 6, 2026).** `npm run check`, `npm run check:quick` and `npm run format`, and unit test coverage of at least 80% in `npm test`. See "Checks".
- **Dark mode (December 6, 2026, branch `dark-mode`).** Built to `docs/changes/dark-mode/plan.md`, phases 0 to 5, and every test in its Proof section passes. See "Dark mode" below.
- **Sign-in, search and a user menu (December 12, 2026, branch `multi-user`).** Built to `docs/changes/multi-user/plan.md`, phases 1 to 3. See "Sign-in, search and the user menu" below.

## Dark mode

- **How it works.** Every colour is a token in `frontend/src/styles/tokens.css`. Light mode is `:root`; dark mode is `:root[data-mode='dark']`, which gives the same tokens their dark values. Since `multi-user`, `frontend/src/lib/theme.ts` reads, applies and saves the theme, Light, Dark or System (local storage key `accountable.mode`, as before), and the choice is in the user menu; the rail's toggle and `lib/mode.ts` are gone. A few lines in `frontend/index.html` apply a stored dark theme, or System on a dark device, before anything draws.
- **Light mode is unchanged.** Before any dark colour existed, every colour moved into a token, and the walkthrough screenshots came out pixel for pixel the same, apart from the clock times they show. Only the toggle is new.
- **What guards it.** `styles/colours.test.ts` fails on any colour written outside `tokens.css`. `styles/tokens.test.ts` checks every text colour on its surface, in both modes, at 4.5:1. `e2e/accessibility.spec.ts` runs axe on every screen, dialog and menu in both modes. `e2e/theme.spec.ts` (was `mode.spec.ts`) tests the menu's themes, the reload, the no-flash script (with the app's JavaScript blocked) and the charts, dialogs, menus and toasts.
- **Decided in the build**, now in `docs/spec.md` too. Each stage has its own token for text on its bar (`--stage-<stage>-on-bar`), so Lost's is white in dark mode (Midnight on its `#5F7A83` would be 2.6:1). A toast is Sea Mist with Midnight text in dark mode, and an error toast keeps its white text on Raspberry in both modes. Raised surfaces (dialogs, menus, a dragged card) get a faint Sea Mist ring in dark mode instead of a shadow, which doesn't show on black. Pipeline columns are a shade lighter than the page, so the black cards stand out.
- **Tests.** `npm run check` passes. Dark mode added 177 frontend unit tests (most of them one contrast pair each) and 17 end-to-end tests; the counts are under "Tests".
- **Review (December 6, 2026)**, against `docs/REVIEW.md`. Two Important findings, both fixed:
  1. Under `npm run dev`, the stylesheet loads with the app's script, so a stored dark mode could show a blank white page first. `index.html` now draws the dark page colour itself, and `lib/mode.test.ts` checks it matches the token. Checked against the development server with the app's script blocked: the page is dark.
  2. The dark-mode looks decided in the build (toasts, raised surfaces, columns, the chart's line and label) were only in this file. They're now in `docs/spec.md`.
- **Harness improved (`docs/IMPROVE.md`).** Decisions kept in STATUS.md but not in the spec happened in the MVP too, so `AGENTS.md` and `docs/REVIEW.md` now say they belong in the spec. The development build's late stylesheet is a new pitfall below.
- **The screenshots** for the product owner are in `docs/changes/dark-mode/`: the dashboard and the pipeline in each mode. `npm run screenshots` takes them again, with the walkthrough.

## Sign-in, search and the user menu

- **How it works.**
  - **Backend.** `backend/accountable/auth.py` checks the token on protected API routes before request-body validation. Supabase tokens are checked against the project's cached public signing-key list, with their audience and issuer. Local tokens are signed with the key beside the database file.
  - **Startup.** `config.py` decides local or Supabase from `ACCOUNTABLE_AUTH`, which only `scripts/dev.mjs` (through `scripts/localEnv.mjs`), `npm run seed`, the backend tests and the end-to-end fixtures set. Local sign-in refuses to start with `DATABASE_URL` set. Against Supabase, the app refuses to start without the three settings or without signing keys.
  - **Who added it.** `created_by` and `updated_by` on organizations, contacts, deals and activities, set in `repo/` from the person in the token. Names are joined from the `users` table, which `auth.remember` keeps up to date.
  - **Migrations.** Alembic migrations run at startup and when seeding. `0001` creates the original tables, `0002` adds people and enables Postgres row-level security, and `0003` backfills folded search values and adds the token issue time for Supabase profiles.
  - **Frontend.** `frontend/src/auth/`: `session.ts` (Supabase or local), `AuthProvider.tsx`, `RequireSignIn.tsx`, `SignInPage.tsx`. The API client sends the token and ends the session on a 401. `components/UserMenu.tsx` and `lib/theme.ts` are the menu and the theme. The header search and the menu are in `PageHeader`, so every page has them.
- **New dependencies**, each with its case in the plan: `psycopg[binary]`, `alembic`, `PyJWT[crypto]` and `@supabase/supabase-js`. The Supabase client is loaded only when signing in with Supabase, in a chunk of its own, so `npm run dev` and the tests never load it.
- **Decided in the build:**
  - **Migrations on SQLite.** Changing a table on SQLite means copying it, so `migrate()` turns foreign keys off while it runs. Dropping the old copy with them on would empty the columns that point at it.
  - **`npm start` listens on 127.0.0.1** only, so it isn't open to the local network. Render's own start command in `render.yaml` listens on 0.0.0.0, as Render needs.
  - **The large data's test counts the rows as built** (`test_seed.py`) rather than writing all 27,000. With the migrations it took 1.2 seconds, over the intent's one second. The end-to-end speed tests still load it into a real database.
  - **The organization page's "Added" details row** is gone: "Added by … on …" under the details says it on every record page now.
  - **The initials button is named by hidden text** ("Account: Priya Shah"), not `aria-label`. axe flags a visible "PS" that the label doesn't contain.
  - **The sign-in screen keeps room for its message** even when there is none, so the form doesn't jump. This is in the spec too.
- **Not yet checked by hand.** The tests never sign in with Supabase. Still to do:
  1. `npm start`, signing in with your Supabase user. This first start runs the migrations on Supabase's empty database and loads the sample data.
  2. Using each section, the theme and Sign out.
  3. Checking the tables, the sample rows, your row in `users` and row-level security through the read-only Supabase MCP server.
  4. Confirming that Supabase's "Display name" shows as your name. The backend reads `display_name`, then `full_name`, then `name` from the user's metadata.
- **Known points for the product owner:**
  - **"Can't reach Accountable" says "Start it with npm run dev"**, which doesn't fit the web. That wording came from the MVP.
  - **`GET /api/options/{kind}`**, for the pickers in forms, is still not in the spec's API list. That was already so before this change.
- **Fixed after ui-check (Test stage, December 12, 2026).** ui-check checked every page signed in, in both modes, and found nothing broken. Three of its findings came from this change, and are fixed:
  1. **Two search boxes on the pipeline.** The pipeline's own "Find a deal" box is gone, as the product owner chose, so the header search is the only one there. The spec never described it.
  2. **The header search moved from page to page.** It now ends the header, beside the initials button, after the page's buttons, and the header's controls line up with its top. On every page, record pages included, it's in the same place: `search.spec.ts` checks that.
  3. **Its placeholder was cut off.** It keeps its 320px now, and a long title wraps instead.

  Two of its findings were there before this change, and are left for a change of their own:
  - **A 15px sideways scroll** on pages tall enough to scroll, with a classic scroll bar. The body's `min-width: 1280px` (from the MVP) is wider than the 1265px the scroll bar leaves.
  - **The funnel's Won bar** cuts off the last digit of "$280,000".
- **Review against `docs/REVIEW.md` (Deploy, December 12, 2026)**, by the reviewer subagent. Six Important findings, all dealt with:
  1. A kept local session refused on the first request showed the password form, not the teammates, because the sign-in settings weren't kept yet. They're kept as soon as they load (`AuthProvider.test.tsx` checks it).
  2. `/docs`, `/redoc` and `/openapi.json` answered without a token. They're off, and `test_auth.py` checks they aren't served.
  3. When Supabase's signing keys couldn't be fetched, every request got a 401, which would have signed the whole team out. It's a 503 now, which the browser shows as "can't reach".
  4. The spec said a person removed from Supabase is refused on the next request. Their token keeps working until it expires (an hour by default). The accounts spec also explains how revoking a signing key affects old tokens.
  5. Render's region was set but not committed: `render.yaml` says `frankfurt`, the nearest Render region to the Supabase project in eu-west-1 (Ireland), committed with these fixes.
  6. `npm start` listening on 127.0.0.1 only was in this file but not the spec. It's in `architecture.md` now.

  Also from the review: local sign-in now refuses to start on Render (which sets `RENDER`), so it can't run there even with `ACCOUNTABLE_AUTH` set by mistake.
- **Independent review fixes.** The rules for signing-key revocation, session renewal and sign-out, newer identity claims, attribution when a link is removed, concurrent stage changes, first-seed retry, Unicode search, and long headings are now in the spec. The tests cover these paths locally with test credentials and a stubbed key endpoint. The live Supabase and Render checks above are still pending. [Independent review](INDEPENDENT_REVIEW.md)
- **Unit test speed.** The intent asks for every unit test to run in under a second on this computer.
  - **Backend:** every test does, the slowest at about 0.65 seconds, which includes making the template database.
  - **Frontend:** the slowest page tests take about 0.75 seconds alone. In a full parallel run they take 0.83 to 1.01 seconds, depending on what else the computer is doing. The tests that type now do so without a pause between keys (`userEvent.setup({ delay: null })`), which brought one down from 1.15 seconds.

## Harness improved after `multi-user` (`docs/IMPROVE.md`, December 12, 2026)

What went wrong on this change, and what changed so it doesn't again:
- **A decision written only in STATUS.md**, not the spec: the third review in a row to find one (dark mode, the harness review of December 12, and `multi-user`'s finding 6), though `AGENTS.md` already asked for both. `AGENTS.md` now says to write it in the spec first, then note it here.
- **A spec absolute nothing enforced**: "only these routes are open" while FastAPI served `/docs`, and "refused on the next request" for a removed person. The MVP had the same with "the backend never guesses today". `docs/REVIEW.md` has a new pass, "The spec's absolutes hold", and the reviewer subagent makes it.
- **Test runs left changed screenshots in git**: every `npm run check` rewrote the PNGs, and they were put back by hand five times in one session. A tool fixes it: screenshots go into `docs/` only from the new `npm run screenshots` (`screenshotPath` in `e2e/fixtures.ts`), and into the git-ignored `test-results/` otherwise.
- **Servers left running after stopping the app on Windows**: four times in one session. A rule in `AGENTS.md`, since a forced stop can't be caught by the scripts themselves.
- **Subagents running an old version of their instructions** after their file was edited mid-session: twice. A note in `AGENTS.md`.
- Seen once, kept as pitfalls above: pages drawing after the sign-in check, the two search boxes on table pages, and Prettier on `e2e/`.

## Tests

- **Backend (pytest), 235 tests** in `backend/tests/`, one file per area as the plan lists. Supabase authentication tests use a test key set, and a guard fails any test that tries to reach another computer.
- **Frontend (Vitest), 423 tests** beside the code they test. The page tests render each page with a fake API (`mockFetch` in `src/test/render.tsx`, sample records in `src/test/records.ts`). Currency examples default to US formatting, and the formatter tests still cover explicit locales.
- **Coverage:** `npm test` fails if unit test coverage is under 80%: pytest-cov for the backend (statements and branches together), and Vitest's V8 coverage for the frontend (statements, branches, functions and lines, each). `src/main.tsx`, which only mounts the app, is left out.
- **End to end (Playwright with Chrome), 98 tests** in `e2e/`, grouped by success criterion. Every one also fails on a browser console error. Each page is signed in as Priya Shah unless the test says otherwise (`signedInAs` in `e2e/fixtures.ts`), and the servers never get the Supabase settings.
  - The frontend is built once for the run (`e2e/globalSetup.ts`).
  - Spec files then run in parallel. Each Playwright worker starts its own backend, `vite preview` and database (`data/e2e/worker-N.db`) on its own ports (`e2e/fixtures.ts`). Tests inside a file run in order.
  - The speed tests (`performance.spec.ts`) run last and alone, so other tests don't slow what they measure. If an earlier test fails, Playwright skips them.
  - The number of workers is half the CPU cores plus one, at most 6, unless `E2E_WORKERS` says otherwise.
- `testdata/` holds the stage probabilities and field-rule cases that both the backend and frontend tests read, so the two copies of the rules can't drift apart.

## Checks

`npm run check` runs these, in this order, and fails if any fails. `check:quick` is the same without the end-to-end tests.

| Check | Tool | Settings |
|---|---|---|
| Frontend formatting | Prettier | `.prettierrc.json`: no semicolons, single quotes, 120 columns |
| Backend formatting | ruff format | `pyproject.toml`: 120 columns, LF |
| Frontend lint | ESLint | `eslint.config.js`: the recommended JavaScript, typescript-eslint, React Hooks and jsx-a11y rules, `complexity` at most 15 |
| Backend lint | ruff check | ruff's default rules, plus C901 at most 15 |
| Frontend types | tsc (TypeScript 7) | `frontend/tsconfig.json` |
| Backend types | ty | `backend/` |
| Secrets | gitleaks | `.gitleaks.toml`: every commit on every branch, and the working folder. Only the git-ignored `.env` and the installed packages (`node_modules/`, `.venv/`) are allowed |
| Tests | `npm test` | Unit test coverage at least 80% |

What the checks changed when they came in:

- **Refactors, no change in behaviour.** Long functions were split to get under the complexity limit: the API client, the three record forms' starting values, and the delete question's wording. The stage rules gained `enter_stage` for a new deal, and a stage change now carries the id of the contact who becomes a customer. A new `insert_row` returns a new row's id as an `int`.
- **Types.** The edit models' fields are typed as optional (`OptionalStage` and the like), with the same rules, and a required field left out still gets its own message ("Enter a name") from a validator on the base model, instead of a `None` default on a non-optional type.
- **React rules.** The table's search uses `useEffectEvent`, the dialogs remember the focus in a layout effect, and the follow-up box follows its saved value without an effect.
- **Accessibility rules.** The header search listens for keys on the box and the result links, not on a `div`. The quick add form catches Escape on an inner `role="presentation"` element, as jsx-a11y suggests. The pipeline card's handle states `role="button"` and `tabIndex={0}`, which dnd-kit already gave it.
- **TRY004** ("raise TypeError for a wrong type"): a TypeError in a Pydantic validator would answer 500, so the three wrong-type checks in `schemas.py` raise Pydantic's own `PydanticCustomError`. The rule stays on, as the product owner chose.

## Hooks

| Hook | What it does | Where |
|---|---|---|
| Git pre-commit | Formats the staged files (Prettier, ruff format and import order) and adds the fixes to the commit, then ESLint and ruff check, tsc and ty, and gitleaks on the staged changes, in that order, stopping at the first failure. No tests. About 15 seconds. | `lefthook.yml`, installed by `npm install` |
| Claude Code, turn ends (Stop) | Runs `npm run check:quick`, about 50 seconds. On a failure it stops the turn from ending and sends the failed steps' output back to Claude. When Claude is already carrying on because of it (`stop_hook_active`), it lets the turn end, so it can't loop. It skips the checks when no file has changed since they last ran, so a turn that only answers a question or runs git ends at once (about 0.3 seconds): it compares git's tree hash of the files, worked out with a copy of the index, against the last one, kept in `.git/claude-check-on-stop`. | `.claude/hooks/check-on-stop.mjs`, in `.claude/settings.json` |
| Claude Code, before a tool (PreToolUse) | Refuses Edit, Write, MultiEdit and NotebookEdit on any file named `.env`, and any Bash or PowerShell command that names `.env`, even to read it, because a shell command can't be reliably told apart as a read or a write. `.env.example` is allowed. | `.claude/hooks/protect-env.mjs`, in `.claude/settings.json` |
| Claude Code, reviewer subagent's shell (PreToolUse) | Lets the reviewer's Bash run only commands that read: `git diff`, `log`, `show`, `status`, `grep`, `blame` and other read-only git commands, `git branch` only to list, and `grep`, `rg`, `ls`, `cat`, `head`, `tail`, `wc`, `find` and a few more. Refuses any other command, a redirect to a file (except `/dev/null`), a command substitution, a heredoc, and the options that write or run something (`find -exec`/`-delete`, `git diff --output`, `git -c`, `rg --pre`, `sort -o`). Claude Code can't limit a subagent's Bash to some commands through its tool list, hence the hook. Agent-file hooks only run once the folder is trusted. | `.claude/hooks/reviewer-read-only.mjs`, in `.claude/agents/reviewer.md` |

**CI** (`.github/workflows/ci.yml`) runs on every push to any branch, as one job named `check`, with no secrets:

1. gitleaks 8.30.1, downloaded and checked against its SHA-256, scans every commit on every branch and the working folder before anything else is installed, so a leaked secret fails the run straight away.
2. Node 26 and uv (the latest, from `astral-sh/setup-uv@v10.4.2`; it has no major-version tags such as `v10`), then `npm ci` and `uv sync --locked`.
3. `npm run check:quick`: every check but the end-to-end tests. Since December 12, 2026 CI leaves them out, because they took most of each run's 15 minutes. They run only on your computer, in `npm run check`, so run it before each merge. With them went the step that uploaded the Playwright report when a run failed, and the HTML report `playwright.config.ts` wrote only in CI.

How the hooks were tested (December 6, 2026):

- **Pre-commit:** misformatted staged TypeScript and Python came out formatted, with imports sorted, in the index. A real `git commit` with an ESLint error stopped at ESLint, and one with a fake GitHub token stopped at gitleaks; neither made a commit. With gitleaks off the PATH, the hook prints how to install it and fails.
- **Stop:** run with a sample Stop input. With a lint error and a misformatted Python file it exited 2 with the three failed steps and their errors. With a clean tree it exited 0. With `stop_hook_active: true` it exited 0 at once, in about 0.1 seconds.
- **.env:** 16 sample tool calls, 10 blocked and 6 allowed as expected. Live in a Claude Code session, a Write and a shell command to a `.env` in a scratch folder were both refused.
- **Reviewer's shell** (December 12, 2026): 29 sample commands. The 11 that read were allowed, including quoted `|`, `;` and `>` in a grep pattern, `2>/dev/null`, `2>&1` and `git branch --list`. The 18 that write or run something were refused, among them `rm`, `>`, `>>`, `&>`, `git checkout`, `git branch -D`, `$(...)` bare and in quotes, backticks, `find -delete`, `git diff --output`, `git -c`, `sort -o`, `| tee`, `npm`, a heredoc and `sed -i`. Not yet tried live in a session.

## Subagents

Project subagents in `.claude/agents/`. Claude Code loads them when a session starts, so a new or changed one needs a restart.

| Subagent | What it does | Model | Tools |
|---|---|---|---|
| reviewer | Reviews a branch's changes since `main`, or a commit, against `docs/REVIEW.md`, one pass per section, and reports Important findings, then at most five nits, then what each pass checked. It never changes anything. | Sonnet, a different model from the Opus session that builds | Read, Grep, Glob and Bash, with Bash limited to reads by its hook (see Hooks) |
| ui-check | Opens each page of the running app with the Playwright MCP server at 1280 by 800, in light and dark mode, takes a screenshot into `.playwright-mcp/` (git-ignored), and checks it against the brand skill and `docs/spec.md`. Reports what's broken, off-brand or doesn't match the spec. It doesn't start the app, change code or change the app's data. | Sonnet | Read, Grep, Glob and the Playwright browser tools; no Bash, Edit or Write |

## How long the tests take

Sped up on December 5, 2026. On this laptop (8 cores), `npm test` went from about 4 minutes 15 seconds to about 2¼ minutes (133 and 136 seconds in the last two runs):

| Suite | Before | After | What changed |
|---|---|---|---|
| Backend (pytest) | 13 s | 8–11 s | Each test copies an empty database made once per run, instead of creating the tables again. |
| Frontend (Vitest) | 17 s | 7–13 s | Each worker reuses one jsdom page for its files (`isolate: false`), and tests of plain functions run in Node with no page (`@vitest-environment node`). |
| End to end (Playwright) | 222 s | 117–133 s | Spec files run in parallel, each worker with its own servers and database. The keyboard tests check the focus in one trip to the browser per key press, not three. Searches wait for the search's answer, not a fixed 400 ms. |

Since then dark mode, the layout tests and sign-in have grown the end-to-end tests (the count is under "Tests"). On December 12, 2026 they took 256 seconds in `npm run check`, so `npm test` takes about 5 minutes.

Also fixed on the way:
- Stopping a test backend that was started with `uv run` left its Python server running on Windows. The tests now start the virtualenv's Python directly and stop the whole process tree.
- Tests that clicked or counted table rows could act on the loading row. They now wait for a record's row.

## Measured speed, with the large data

Against the production build the end-to-end tests use:

| Action | Measured | Target |
|---|---|---|
| A table page, a sort or a search | 70–170 ms | 300 ms |
| The dashboard | 400–460 ms | 500 ms |
| The pipeline, with 526 cards | 570–640 ms | 1 second |

The API itself answers in 10–35 ms. The speed tests ask for the dashboard and the pipeline once before timing them, because each test worker's backend has only just started.

`npm run dev` serves the development build, which is slower: on this laptop the first visit to the dashboard took about 550 ms and the pipeline 500–600 ms with the large data. Later visits are quicker. With the normal sample data everything is instant.

## Where the build differs from the plan or the mockup

- **A "⋯" button on each card** opens Move to stage. It shows when the card is hovered or has the focus, so the board looks like the mockup. Enter on a card opens the deal, as the spec says, so the menu needed its own button. The menu key also opens it.
- **Follow-ups on the dashboard** have a checkbox beside each one (the spec asks for it; the mockup leaves it out).
- **Rail labels** say "Organizations", not "Orgs", as the spec decided.
- **The end-to-end tests run a production build** (`vite build` then `vite preview`), not the development server. It's what the speed targets are measured on, and it type-checks the frontend on every `npm test`.
- **The end-to-end tests run in parallel**, with servers per worker started by `e2e/fixtures.ts`. The plan had one pair of servers started by `playwright.config.ts`.
- **Form pickers** load their lists from `GET /api/options/{kind}`, an endpoint the spec's list doesn't name.
- **httpx2** replaces httpx for FastAPI's TestClient, which now asks for it.
- The query hooks are in one file, `frontend/src/api/queries.ts`, rather than one file per resource.

## Review findings

### Round 1: review against `docs/REVIEW.md` (December 5, 2026)

All four findings are fixed, with tests.

**Important**

1. **A deal added with "Add deal" in the Won or Lost column got no close date.** The quick-add form sends `close_date: null`, and `create_deal` kept that null instead of applying the rule that Won or Lost sets the close date to today. The deal then never counted in revenue won, deals won or the win rate. Breaks spec rule 2 and criterion 4.
   - **Fixed:** a deal created in Won or Lost with no close date gets today's. An edit that moves a deal to Won or Lost with the close date left empty gets today's too. A date given is always kept, and can still be changed afterwards. Tests: `test_quick_add_in_won_gets_todays_close_date`, `test_an_edit_to_won_with_no_close_date_gets_today`.
2. **A deal dragged into Won or Lost below the 50 cards shown vanished from the board.** The board picked the 50 closed cards by position, assuming position meant "closed most recently", but a drag keeps the card where it's dropped. Dropped after the 50th card, the deal landed in the hidden "more" count. Breaks decision 3. Only shows with more than 50 deals in the column, as with the large data.
   - **Fixed:** `repo/pipeline.py` now picks the 50 by when each deal last changed stage, then shows them in position order. A deal just closed is always on the board, and it stays where it was dropped. Tests: `test_a_deal_dropped_below_the_50_shown_stays_on_the_board`, and `test_won_and_lost_show_50_with_full_totals` now checks it's the 50 closed most recently.

**Minor**

3. **Probability could be left blank.** The spec marks it required, but the form and the API accepted a blank, and a blank on an edit quietly reset it to the stage's usual value.
   - **Fixed:** a blank or null probability is refused with "Enter a probability", in the form and the API. Left out altogether, as the quick-add form does, a new deal still takes its stage's usual probability. New cases in `testdata/validation_cases.json` keep the backend and frontend in step.
4. **The backend guessed "today".** When a request left `today` out, the backend used the server's date, though the spec says it never guesses. The header search called `/api/deals` without it.
   - **Fixed:** the endpoints that need `today` refuse a request without it (422, "Send today's date as YYYY-MM-DD"), and the header search sends it. Test: `test_today_is_required_where_it_matters`.

### Round 2: bug hunt (December 5, 2026)

Mostly in the frontend. The backend held up: about 25 bad or unusual requests (bad ids, dates, values, websites, sorts, page sizes, malformed bodies) all came back with a clear field error and the right status. All three findings are fixed.

1. **Deleting the last row on the last page of a table left an empty page.** The page number stayed put while the total shrank, so the table said "No deals yet. Add a deal…" with "Page 3 of 2" and "Showing 51–50 of 50". **Fixed:** `DataTable` goes back to the last page there is. Tests in `DataTable.test.tsx`; the new one fails without the fix.
2. **A record address that isn't a number, such as `/deals/abc`, showed "Something went wrong: Enter a whole number"** and logged an error in the console, because the page asked the API for `/api/deals/NaN`. **Fixed:** the record pages check the id first and show "Not found", as for a deleted record, without asking the backend. Checked in `records.spec.ts`.
3. **The organization page's "Added" date was the UTC date**, a day out in the evening west of UTC or the early morning east of it. The spec says times are shown in the browser's local time. **Fixed:** it's the local date.

### Round 3: bug hunt (December 5, 2026)

Aimed at timing and state: optimistic pipeline moves while the board is refetching, repeated month labels in the charts, deletes and caching, and the parallel test setup. All three findings are fixed.

1. **The Contacts header counted in broken English.** With the status filter on, it added an "s" to the label, so it said "5 qualifieds", and "1 leads" for a single lead. **Fixed:** "12 leads", "1 lead", "5 qualified", "1 customer". Test: `pages/ContactsPage.test.ts`.
2. **A test worker whose frontend failed to start left its backend running.** **Fixed:** the worker's servers are stopped in a `finally`, so they stop however the worker ends.
3. **A failing persistence test left its restarted backend running.** **Fixed:** every backend those tests start is stopped after each test, pass or fail.

Checked and fine: a card dropped while the board is refetching keeps its new place, because TanStack Query (5.108) restores the cache before the moved board is written, not after it. The deals-won chart's repeated one-letter month labels don't mix up its bars or tooltips.

### Round 4: testing round after dark mode (December 6, 2026)

`npm run check` passed before any change. Then a hunt for what the tests didn't cover, on a scratch database with the large data, at 1280px (the narrowest screen the spec supports) and 1440px, in both modes. All three findings are layout bugs from before dark mode, in both modes, and all are fixed in `global.css`:

1. **The pipeline's column figures ran out of their columns** with the large data's totals: at 1280px "exp. $1,167,650" ran into the next column and "closed" stuck out of Won and Lost. **Fixed:** the expected revenue moves under the total when the two don't fit side by side.
2. **A long website, email or name widened a table past its panel**, which hid its last columns and the row's Edit and Delete buttons. A real website such as `northernhighlandsrenewableenergycooperative.co.uk` has nowhere to break. **Fixed:** table text breaks inside a long word, and figures stay on one line. A long card name now wraps too, instead of being cut mid-word.
3. **A follow-up with a long address in it pushed its date out of the panel** on the dashboard, and cut off its links. The recent activity list had the same layout. **Fixed:** the text column can shrink and long words break.

Tests: `e2e/layout.spec.ts`, which fails without the fixes. With the sample data, every walkthrough and dark-mode screenshot is pixel for pixel the same as before, apart from the clock times they show, so the agreed look is unchanged.

Harness improved after this round (`docs/IMPROVE.md`):
- **Layout that breaks with big or long content** has now happened twice: the MVP fixed hidden text that stretched the page (the note in `global.css`), and this round found three more. A tool catches it now, `e2e/layout.spec.ts` in `npm test`, and `docs/REVIEW.md`'s Bugs pass says a new screen goes in it.
- **Stale figures in this file** happened twice too: the dark mode review found old test counts in the handover, and this round the same counts needed changing in two places. `AGENTS.md` now says each figure goes in one place; the copies here are gone, and the test times are brought up to date.

Checked and fine: hover states in dark mode keep 11:1 or better (rows, buttons, the rail, the toggle, "Add deal"); the dashboard fits 1280px with the large data's totals; the record pages wrap long names and emails.

## Next

1. `multi-user`: run `npm start` and sign in with your Supabase user, then the other checks by hand listed under "Sign-in, search and the user menu". Then the Test and Deploy stages: the reviewer, Render (its region in `render.yaml`, nearest the Supabase project), and the merge.
2. Dark mode (merged): the product owner looks at the four screenshots in `docs/changes/dark-mode/` and judges the dark colours. A change of colour goes in `tokens.css` (and, for the dark page colour, `index.html` too, which a test checks).
3. The product owner reviews the screenshots in `docs/walkthrough/` and signs off (criterion 10).
4. Someone uses it end to end in Chrome by hand and checks each screen against the mockup and the brand.
5. Mac and Linux: the scripts use no shell syntax of their own, but they've only been run on Windows so far.
