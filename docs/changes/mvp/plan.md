# Plan: building the Accountable MVP

This plan builds the MVP described in `docs/changes/mvp/intent.md` and `docs/spec.md`, with the stack in `docs/TECH_STACK.md`. The repo has no app code yet, so almost every file is new.

**Settled before the build:**

- The open questions the spec raised are decided: the product owner accepted every suggested answer. They are now written into `docs/spec.md`.
- The look follows mockup 3, the icon rail, with the differences listed under "Chosen mockup" in the spec.

## Files that change

### Repo root

| File | What it does |
|---|---|
| `package.json` | npm workspace with `frontend/`. Scripts: `dev`, `test`, `test:backend`, `test:frontend`, `test:e2e` and `seed`. Dev dependencies: `concurrently` and `@playwright/test`. |
| `package-lock.json` | Locks the npm packages. |
| `pyproject.toml`, `uv.lock` | The backend's Python 3.12 project and its locked packages. Packages: FastAPI, uvicorn, SQLAlchemy, Pydantic, pytest and httpx. |
| `.python-version` | `3.12`, so uv installs and uses Python 3.12 on every machine. |
| `playwright.config.ts` | Uses the installed Chrome (`channel: 'chrome'`). Starts the backend and frontend on their own test ports with a test database, and seeds it before the run. |
| `scripts/dev.mjs` | Starts the backend and frontend together with `concurrently`, works out free ports, and prints the address to open. Works on Mac, Linux and Windows. |
| `scripts/seed.mjs` | Runs `uv run python -m accountable.seed` and passes `--large` and `--today` through. |
| `.gitignore` | Adds `data/` and `docs/walkthrough/*.webm`. |
| `AGENTS.md` | Adds a short Commands section for `npm run dev`, `npm test` and `npm run seed`. |
| `docs/STATUS.md` | How to install and run the app, and what's done. |
| `docs/walkthrough/` | Screenshots from the end-to-end walkthrough, for the product owner's sign-off. |

`README.md` is the course's guide and isn't touched.

### Backend: `backend/accountable/`

`pyproject.toml` packages this folder, so it's imported as `accountable`.

| File | What it does |
|---|---|
| `main.py` | Creates the FastAPI app and mounts the routers under `/api`. Turns errors into `{message, fields}` JSON. Creates and seeds a new database on startup. |
| `config.py` | The database path (`ACCOUNTABLE_DB`, default `data/accountable.db`) and the port (`ACCOUNTABLE_API_PORT`). |
| `db.py` | The engine, with SQLite's foreign keys and WAL turned on. The five tables and their indexes, in SQLAlchemy Core, and `create_all`. |
| `schemas.py` | Pydantic models for each record in and out, with the field rules from the spec: lengths, email, website, value range, probability 0–100, and contact or deal required on an activity. |
| `stages.py` | The stage order and usual probabilities. Pure functions that apply a stage change: probability, close date, customer status and the stage-change record. |
| `positions.py` | Positions with gaps: one between two cards, one at the top of a column, and renumbering a column when the gaps run out. |
| `listing.py` | Shared search, sort and paging for the tables. Sort columns come from a fixed list for each table. |
| `repo/organizations.py`, `repo/contacts.py`, `repo/deals.py`, `repo/activities.py` | Create, read, update and delete each kind of record, with counts and totals for the tables. |
| `repo/deletes.py` | The delete rules, run in one transaction, and the counts for the delete question. |
| `repo/timeline.py` | Contact and deal timelines, mixing activities and stage changes, newest first. |
| `repo/pipeline.py` | The board by column: every open deal and the 50 newest closed ones, with totals for each column and for the board. |
| `repo/dashboard.py` | Every dashboard figure for a given `today`: monthly won, open by stage, funnel, win rate, follow-ups and recent activity. |
| `routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py` | The endpoints listed in the spec. |
| `seed/__main__.py` | The command line: `--large` and `--today YYYY-MM-DD`. Empties the database and fills it again. |
| `seed/sample.py` | The hand-written sample data, with dates relative to `today` and a stage history that fits each deal. |
| `seed/large.py` | Generated performance data (5,000 contacts, 2,000 deals, 20,000 activities), from a fixed random seed. |

### Backend tests: `backend/tests/`

- `conftest.py`, with a fresh database for each test in a temporary folder.
- One test file for each area. Proof lists them.

### Frontend: `frontend/`

**Setup files:**

| File | What it does |
|---|---|
| `package.json` | Packages: React, React Router, TanStack Query, TanStack Table, Recharts, `@dnd-kit/core` and `@dnd-kit/sortable`, React Hook Form, Zod, Radix UI (Dialog, DropdownMenu, AlertDialog) and the Fontsource fonts. Dev packages: Vitest, Testing Library, jsdom and `@axe-core/playwright`. |
| `vite.config.ts` | Passes `/api` on to the backend's port from the environment. Holds the Vitest settings. |
| `tsconfig.json`, `index.html` | TypeScript settings and the page's entry point. |

**Under `src/`:**

| Folder or file | What it does |
|---|---|
| `main.tsx`, `App.tsx` | Providers, routes, and a skip link. |
| `styles/tokens.css`, `styles/global.css` | The brand colours, text shades, tints, radii, spacing, fonts and focus ring. |
| `api/client.ts`, `api/types.ts` | The fetch wrapper, which turns errors into messages, and the response types. |
| `api/*.ts` | TanStack Query hooks for each resource, with cache updates after saves. |
| `lib/format.ts` | Money in US dollars in the browser's format, and dates and times with `Intl`. |
| `lib/today.ts` | The browser's local date as `YYYY-MM-DD`. |
| `lib/stages.ts` | Stage colours, labels and usual probabilities, matching the backend. |
| `lib/validation.ts` | Zod schemas for the four forms, using the same rules as `schemas.py`. |
| `components/` | Shared pieces: |
| | `AppShell` (mockup 3's icon rail and page header) and `DataTable` (search, sort, paging, row actions) |
| | `RecordDialog`, `ConfirmDelete` and `FormField` (label, field and error together) |
| | `StageBadge`, `LateLabel`, `Timeline`, `ActivityForm` and `FollowUpCheckbox` |
| | `EmptyState`, `ErrorState`, `Skeleton`, and `ChartFrame` (a chart with a hidden table of its figures) |
| `pages/` | The screens: |
| | `DashboardPage` |
| | `OrganizationsPage` and `OrganizationPage` |
| | `ContactsPage` and `ContactPage` |
| | `DealsPage` and `DealPage` |
| | `PipelinePage` |
| `features/pipeline/` | `Board`, `Column`, `DealCard`, `MoveToStageMenu`, `QuickAddDeal`, and `useMoveDeal` (the optimistic move and undoing it). |
| `features/dashboard/` | `HeadlineFigures`, `RevenueChart`, `WonChart`, `StageBreakdown`, `Funnel`, `FollowUps` and `RecentActivity`. |
| `*.test.ts(x)` | Unit tests, kept beside the code they test. |

### End-to-end tests: `e2e/`

- `fixtures.ts`, which reseeds the database before each test file and fixes the browser clock to the seed's `today`.
- One spec file for each area. Proof lists them.

## Order of work

Each phase ends with `npm test` passing. That's a natural point for the product owner to commit. Nothing in a phase relies on a later one.

### Phase 0: Skeleton and commands

1. Root `package.json` with the workspace, `pyproject.toml` with uv and Python 3.12, and the Vite React TypeScript app in `frontend/`.
2. FastAPI with `GET /api/health`.
3. `npm run dev` starts both, and the frontend shows a placeholder page that calls the health check through the Vite proxy.
4. `npm test` runs pytest, Vitest and Playwright in turn, and stops at the first failure. One test of each kind.
5. Brand tokens and fonts from Fontsource. No request leaves the machine.
6. Check `npm run dev` and `npm test` on Windows. Mac and Linux need the same scripts and no shell syntax of their own.

### Phase 1: Database and rules

1. The tables in `db.py`, with indexes and foreign keys. Deleting an organization or contact sets the links to empty.
2. The checks in `schemas.py`.
3. `stages.py`: probability, close date, customer status, moving back out of Won or Lost, and the stage-change record, all as pure functions.
4. `positions.py`.
5. The delete rules and delete counts in `repo/deletes.py`.
6. Unit tests for every rule as it's written.

### Phase 2: API

1. `listing.py`, then the routers for organizations, contacts, deals and activities, with search, sort, paging and the status filter.
2. Timelines.
3. `POST /deals/{id}/move` and `PATCH` with a stage change, both going through `stages.py`.
4. `GET /pipeline`.
5. `GET /dashboard`, with each figure in its own function so it can be tested alone.
6. `GET /{kind}/{id}/delete-impact`.
7. API tests with FastAPI's TestClient against a temporary database.

### Phase 3: Sample data

1. `seed/sample.py`, with the contents set out in the spec and dates relative to `today`.
2. The app creates and seeds a new database on startup.
3. `npm run seed` resets the data, and `npm run seed -- --large` loads the performance data.
4. Run the large data against the list, pipeline and dashboard endpoints now, so slow queries are found before the UI is built on them. Add indexes where needed.

### Phase 4: App shell and shared UI

1. `AppShell` following mockup 3: the white icon rail with full section names, and the page header. Add the routes, the skip link and the focus ring.
2. The API client, error handling, and the "Can't reach Accountable" state with Try again.
3. `format.ts` and `today.ts`.
4. The shared components: `DataTable`, `RecordDialog`, `ConfirmDelete`, `FormField`, `EmptyState`, `Skeleton` and `StageBadge`.

### Phase 5: Tables, record pages and activities

1. Organizations, Contacts (with the status filter) and Deals tables, with Add and Edit dialogs.
2. Form checks in the browser and messages from the backend.
3. The delete question with the counts from the backend.
4. The organization, contact and deal pages, with linked records.
5. `Timeline` and `ActivityForm`: log, edit and delete activities, and mark follow-ups done.
6. Changing a deal's stage in its form fills in the probability and close date, as the spec says.

### Phase 6: Pipeline

1. `Board` and `Column` with dnd-kit sortable: drag between columns and within a column, keeping the exact drop position.
2. `useMoveDeal`:
   - Update the board and its totals at once.
   - Send the move with `today`.
   - Put the card back and show the error if the save fails.
3. `MoveToStageMenu` from the keyboard, plus dnd-kit's keyboard sensor.
4. `QuickAddDeal` in each column.
5. Late cards, and the Won and Lost columns' limit of 50 with "and N more".

### Phase 7: Dashboard

1. Headline figures.
2. Revenue line chart and deals-won bar chart in Recharts, with the current month marked "so far".
3. Open pipeline by stage.
4. The funnel.
5. Follow-ups, marked done here.
6. Recent activity with links.
7. `ChartFrame` text alternatives for each chart.

### Phase 8: Accessibility, speed and the look

1. An axe check on every screen, and a full keyboard pass. Fix what they find.
2. Speed tests against the large data, and fixes.
3. Compare each screen with the chosen mockup using Playwright screenshots, and fix the differences.

### Phase 9: Docs and walkthrough

1. `docs/STATUS.md` explains how to install and run the app. `AGENTS.md` lists the commands.
2. A walkthrough in Chrome of every section and action, with screenshots saved in `docs/walkthrough/` and no console errors.
3. The product owner reviews the screenshots and signs off.

## Risks

| Risk | What could go wrong | How we handle it |
|---|---|---|
| **Mockup 3's dense pipeline** | The narrow Won and Lost columns and the compact cards leave little room. Long names wrap, and the quick-add form pushes cards down, so the board needs scrolling sooner. | Long names are cut to two lines, with the full name on the deal's page and in the card's accessible name. Each column scrolls on its own, and the board fits a 1280px-wide screen. Phase 8 checks this with the large data. |
| **Drag and drop** | This is the riskiest part. Moving cards between columns and within them, keeping the exact drop point, the optimistic update and undoing it, and keyboard moves all have to work together. Playwright drags of dnd-kit cards can be flaky. | Use dnd-kit's sortable preset rather than our own code. Test move and position rules in the backend and in `useMoveDeal` unit tests, so the end-to-end tests only check the wiring. In Playwright, drag with `mouse.move` in several steps and wait for the save before checking. Test the keyboard path separately, because it doesn't depend on the mouse. |
| **"Today" and time zones** | Late deals, overdue follow-ups and Won or Lost close dates depend on the date. A server that guesses the time zone, or tests run near midnight, give wrong answers. | The browser sends `today` with every request that needs it. Close and follow-up dates are saved without a time. The seed takes `--today`, and the end-to-end tests fix the browser clock to the same day. |
| **Dashboard figures** | The funnel, monthly figures and win rate are easy to get subtly wrong, and wrong figures look plausible. | Each figure is its own function, tested against a small data set with answers worked out by hand. One end-to-end test checks the screen against the API. |
| **Speed** | SQLite with 5,000 contacts and 2,000 deals is slow if counts and totals are worked out row by row, or if text search runs on every keystroke. | Paging, sorting and search are done in SQL, with indexes on the columns used. Counts and totals use grouped queries. Search waits briefly after typing. The large data is measured in Phase 3, before any UI depends on it. |
| **Commands across Mac, Linux and Windows** | Shell syntax, killing child processes on Windows, ports already in use, and Python 3.14 on this machine instead of 3.12. | Node scripts, not shell scripts, with `concurrently --kill-others`. Ports come from the environment with a free-port fallback. `.python-version` makes uv install 3.12, which needs the internet once during setup. |
| **The tests touching real data** | A test run wipes the user's database. | Tests always set `ACCOUNTABLE_DB` to a test file. The test setup refuses to run against `data/accountable.db`. |
| **Formatting in tests** | `Intl` output differs between Node and Chrome, for example in the space before `$` in German. | Tests compare with `Intl`'s own output, or replace special spaces first, rather than hard-coding strings. |
| **Working offline** | A font or other file loaded from the internet breaks the app with no connection, or makes it look wrong. | Fonts come from Fontsource and nothing comes from a CDN. An end-to-end test blocks every request outside localhost and checks the app still works and looks right. |
| **Rules copied in two places** | The usual probabilities and field rules live in both the backend and the frontend, and could drift apart. | The backend decides. The frontend copy only fills in forms. A test checks both copies against the same table. |
| **Charts and accessibility** | Recharts draws SVG that screen readers can't follow, and brand colours on white fail contrast for small text. | `ChartFrame` adds a name and a hidden table of figures to each chart. Small text uses the darker shades from the spec, and axe checks every screen. |
| **No migrations** | `create_all` doesn't change tables that already exist, so a schema change later needs the data reset or a migration. | Acceptable for the MVP, because `npm run seed` resets. Add Alembic when Supabase comes in. |
| **More than the intent asks for** | Features creep in that the intent didn't ask for. | Build only what the spec lists. Win rate and the few figures in mockup 3 (best month, average deal) are the only additions, agreed in decision 9 and the chosen mockup. |

## Proof

`npm test` runs every test below and fails if any fails. The end-to-end tests start their own servers on test ports with their own database, so nothing else needs to be running and the user's data is never touched.

### Backend unit and API tests (pytest, `backend/tests/`)

| File | What it checks |
|---|---|
| `test_schemas.py` | Required fields for all four kinds of record. Field lengths. Valid and invalid emails. Websites, including `example.com` saved as `https://example.com`. Value 0 to 100,000,000 in whole dollars. Probability 0–100. An activity with neither contact nor deal is refused. |
| `test_stages.py` | Each stage's usual probability. A hand-set probability kept on edit and replaced on a stage change. Won and Lost set the close date to `today`. Winning makes the main contact a customer. Winning with no main contact changes nothing else. Moving back out of Won or Lost keeps the close date and the customer status. Every change records a stage change. |
| `test_positions.py` | Placing a card between two others, at the top, and at the bottom. A column is renumbered when the gaps run out, and the order stays the same. |
| `test_deletes.py` | Deleting an organization keeps its contacts and deals, with no organization. Deleting a contact deletes their activities and keeps their deals, with no main contact. Deleting a deal deletes its activities and stage changes. An activity on both a contact and a deal goes when either goes. The delete counts are right. |
| `test_listing.py` | Search on each table's fields, case ignored. Sorting by each column, both ways. Paging, with totals. The contact status filter. A sort column not on the list is refused. |
| `test_api_records.py` | Create, read, update and delete for each kind of record through the API. Field errors come back as `{message, fields}`. Missing records return 404. |
| `test_timeline.py` | Newest first. An activity logged on a deal shows in its main contact's timeline. It moves with the deal when the main contact changes. Stage changes appear in both timelines. |
| `test_pipeline.py` | Columns hold the right deals in position order. Board and column totals and expected revenue. Won and Lost are limited to 50, with the right "more" count and full totals. Late deals are flagged for a given `today`. |
| `test_dashboard.py` | Against a hand-built data set: revenue and deals won by month over 12 months, the current month so far, open value and expected revenue by stage, every funnel step including lost and skipped stages, win rate, follow-ups overdue and due in 7 days, done ones left out, and the 10 newest entries in recent activity. |
| `test_seed.py` | The sample data has every stage, every status, late deals, overdue and upcoming follow-ups, won and lost deals in each of the last 12 months, and a stage history that fits each deal. Reseeding replaces everything. `--large` gives about the target sizes. |
| `test_safety.py` | The test setup refuses to use `data/accountable.db`. |

### Frontend unit tests (Vitest)

| File | What it checks |
|---|---|
| `lib/format.test.ts` | Money in US dollars in `en-US`, `de-DE` and `fr-FR`. Dates and times in more than one locale. Expected revenue rounded to the dollar. |
| `lib/today.test.ts` | The local date near midnight in a time zone ahead of UTC and one behind it. |
| `lib/validation.test.ts` | The same cases as `test_schemas.py`, so the two copies agree. |
| `lib/stages.test.ts` | The usual probabilities match the table the backend uses. |
| `features/pipeline/useMoveDeal.test.ts` | Board and column totals update at once on a move. The card goes back and the totals are restored when the save fails. The `today` sent is the local date. |
| `features/pipeline/MoveToStageMenu.test.tsx` | Opens with Enter, moves with the arrow keys, picks with Enter, closes with Escape, and marks the current stage. |
| `components/DataTable.test.tsx` | Typing searches after a pause. Clicking a heading sorts and shows the direction. Paging buttons, and the number of results. |
| `components/ConfirmDelete.test.tsx` | Shows the counts and the right wording for each kind of record. Cancel does nothing. |
| `components/FormField.test.tsx` and the record forms | Labels are linked to fields. Errors are shown and linked. The first error gets the focus. A form can't be saved with a required field empty. |
| `pages/DealPage.test.tsx` | Choosing a new stage in the form fills in its probability, and Won or Lost fills in today's date. Both can be changed before saving. |
| `features/dashboard/*.test.tsx` | Each panel shows the figures it's given. Each chart has an accessible name and a table of its figures. Empty data shows an empty state. |

### End-to-end tests (Playwright with installed Chrome, `e2e/`)

The tests are grouped by the success criteria in `docs/changes/mvp/intent.md`. Every test also fails if the browser's console logs an error.

| File | Criterion | What it checks |
|---|---|---|
| `start.spec.ts` | 1 | The app opens on the dashboard with sample data. Every section shows records. |
| `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` | 2 | For each table: add, find by search, sort by a column, edit and delete. Required fields block saving with a message. The delete question shows the right counts, and linked records are kept or deleted as the spec says. Every change is still there after a refresh. |
| `persistence.spec.ts` | 2 | Changes are still there after the servers restart. `npm run seed` brings back the sample data. |
| `records.spec.ts` | 3 | Contacts filtered by each status. The organization, contact and deal pages show their linked records, with working links. |
| `pipeline.spec.ts` | 4 | See below. |
| `activities.spec.ts` | 5 | See below. |
| `dashboard.spec.ts` | 6 and 7 | Each headline figure matches `GET /api/dashboard`. Winning a deal raises revenue won and this month's count. A new follow-up appears under Follow-ups, and marking it done removes it. A line chart, a bar chart and the pipeline visual are all there. |
| `keyboard.spec.ts` | 8 | Using only the keyboard: go to each section, add and edit a record in each table, delete one, log an activity, mark a follow-up done, move a deal to another stage with the menu and with dnd-kit's keyboard moves, and add a deal in a column. The focus is always visible, and dialogs return the focus when they close. |
| `accessibility.spec.ts` | 8 | axe finds no WCAG 2.1 AA problems on any screen, including open dialogs and the move menu. |
| `performance.spec.ts` | 9 | With `--large` data: a table page, search and sort each under 300 ms, the dashboard under 500 ms, and the pipeline loaded under 1 second. A drag shows the new totals before the save comes back. |
| `offline.spec.ts` | 1 and 7 | With every request outside localhost blocked, every screen loads with the brand fonts. |
| `walkthrough.spec.ts` | 10 | Goes through every section and action as a salesperson would, and saves a screenshot of each screen to `docs/walkthrough/` for the product owner to review. |

**`pipeline.spec.ts` (criterion 4):**

- Dragging a card to another column changes its stage and probability, and the Deals table shows both.
- Moving to Won or Lost sets the close date to today, and winning makes the main contact a customer.
- A card dropped higher or lower in its own column, or in the middle of another, stays there after a refresh.
- The board and column totals change as soon as the card is dropped.
- A deal added in a column starts at that stage.
- Late deals show their label.

**`activities.spec.ts` (criterion 5):**

- An activity and a follow-up logged on a contact and on a deal appear in its timeline, newest first.
- One logged on a deal also appears in its main contact's timeline.
- A stage change appears in both timelines and in recent activity.
- Activities can be edited and deleted.

### By hand

Tests are necessary but not enough. Before the MVP is called done, someone uses it end to end in Chrome, checks each screen by eye against the chosen mockup and the brand, and the product owner signs off the walkthrough screenshots (criterion 10).
