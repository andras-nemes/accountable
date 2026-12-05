# Status

The MVP in `docs/plan.md` is built, phases 0 to 9. Every test in the plan's Proof section passes. It's waiting for the product owner to review the walkthrough and sign it off.

## Install

You need, once:

- **Node.js 24 or later** (26 is the current LTS), from nodejs.org.
- **uv**, the Python tool, from docs.astral.sh/uv. It installs Python 3.12 for you.
- **Google Chrome**, for the end-to-end tests. Accountable itself works in Chrome and Edge.

Then, in this folder:

```
npm install
uv sync
```

`uv sync` downloads Python 3.12 the first time, so it needs the internet once. After that, nothing does.

## Run

```
npm run dev
```

This starts the backend and the frontend and prints the address to open, usually http://127.0.0.1:5173/. Press Ctrl+C to stop. If a port is busy it picks the next free one.

The first start creates `data/accountable.db` and fills it with the sample data. Every change is kept there between runs.

## Other commands

| Command | What it does |
|---|---|
| `npm test` | Runs every test: pytest, then Vitest, then Playwright in Chrome, all three even if one fails. Prints a PASS/FAIL summary and fails if any test failed. Needs nothing else running, and never touches your data. |
| `npm run seed` | Resets your data to the sample data, dated from today. |
| `npm run seed -- --large` | Loads the performance data instead: about 5,000 contacts, 2,000 deals and 20,000 activities. |
| `npm run seed -- --today 2026-12-05` | Dates the sample data from another day. |
| `npm run test:backend`, `test:frontend`, `test:e2e` | One kind of test only. |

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

## Tests

- **Backend (pytest), 172 tests** in `backend/tests/`, one file per area as the plan lists.
- **Frontend (Vitest), 127 tests** beside the code they test.
- **End to end (Playwright with Chrome), 59 tests** in `e2e/`, grouped by success criterion. Every one also fails on a browser console error. The frontend is built once for the run (`e2e/globalSetup.ts`). Spec files then run in parallel: each Playwright worker starts its own backend, `vite preview` and database (`data/e2e/worker-N.db`) on its own ports (`e2e/fixtures.ts`). Tests inside a file run in order. The speed tests (`performance.spec.ts`) run last and alone, so other tests don't slow what they measure; if an earlier test fails, Playwright skips them. `E2E_WORKERS=2 npm run test:e2e` sets the number of workers, by default half the CPU cores plus one, at most 6.
- `testdata/` holds the stage probabilities and field-rule cases that both the backend and frontend tests read, so the two copies of the rules can't drift apart.

## Review findings, round 2 (December 5, 2026)

A second bug hunt, mostly in the frontend. The backend held up: about 25 bad or unusual requests (bad ids, dates, values, websites, sorts, page sizes, malformed bodies) all came back with a clear field error and the right status. All three findings are fixed.

1. **Deleting the last row on the last page of a table left an empty page.** The page number stayed put while the total shrank, so the table said "No deals yet. Add a deal…" with "Page 3 of 2" and "Showing 51–50 of 50". **Fixed:** `DataTable` goes back to the last page there is. Tests in `DataTable.test.tsx`; the new one fails without the fix.
2. **A record address that isn't a number, such as `/deals/abc`, showed "Something went wrong: Enter a whole number"** and logged an error in the console, because the page asked the API for `/api/deals/NaN`. **Fixed:** the record pages check the id first and show "Not found", as for a deleted record, without asking the backend. Checked in `records.spec.ts`.
3. **The organization page's "Added" date was the UTC date**, a day out in the evening west of UTC or the early morning east of it. The spec says times are shown in the browser's local time. **Fixed:** it's the local date.

## How long the tests take

Sped up on December 5, 2026. On this laptop (8 cores), `npm test` went from about 4 minutes 15 seconds to about 2 and a half minutes (152 and 158 seconds in two runs):

| Suite | Before | After | What changed |
|---|---|---|---|
| Backend (pytest) | 13 s | 10–11 s | Each test copies an empty database made once per run, instead of creating the tables again. |
| Frontend (Vitest) | 17 s | 10–13 s | Each worker reuses one jsdom page for its files (`isolate: false`), and tests of plain functions run in Node with no page (`@vitest-environment node`). |
| End to end (Playwright) | 222 s | 131–133 s | Spec files run in parallel, each worker with its own servers and database. The keyboard tests check the focus in one trip to the browser per key press, not three. Searches wait for the search's answer, not a fixed 400 ms. |

Also fixed on the way: stopping a test backend that was started with `uv run` left its Python server running on Windows. The tests now start the virtualenv's Python directly and stop the whole process tree. Tests that clicked or counted table rows could act on the loading row; they now wait for a record's row.

## Measured speed, with the large data

Against the production build the end-to-end tests use: a table page, a sort or a search 70–250 ms (target 300), the dashboard about 450 ms (target 500), the pipeline with 526 cards about 500 ms (target 1 second). The API itself answers in 10–35 ms.

`npm run dev` serves the development build, which is slower: on this laptop the first visit to the dashboard took about 550 ms and the pipeline 500–600 ms with the large data. Later visits are quicker. With the normal sample data everything is instant.

## Where the build differs from the plan or the mockup

- **A "⋯" button on each card** opens Move to stage. It shows when the card is hovered or has the focus, so the board looks like the mockup. Enter on a card opens the deal, as the spec says, so the menu needed its own button. The menu key also opens it.
- **Follow-ups on the dashboard** have a checkbox beside each one (the spec asks for it; the mockup leaves it out).
- **Rail labels** say "Organizations", not "Orgs", as the spec decided.
- **The end-to-end tests run a production build** (`vite build` then `vite preview`), not the development server. It's what the speed targets are measured on, and it type-checks the frontend on every `npm test`.
- **Form pickers** load their lists from `GET /api/options/{kind}`, an endpoint the spec's list doesn't name.
- **httpx2** replaces httpx for FastAPI's TestClient, which now asks for it.
- The query hooks are in one file, `frontend/src/api/queries.ts`, rather than one file per resource.

## Review findings (December 5, 2026)

A review against `docs/REVIEW.md` found these. All four are fixed, with tests, and `npm test` passes.

### Important

1. **A deal added with "Add deal" in the Won or Lost column got no close date.** The quick-add form sends `close_date: null`, and `create_deal` kept that null instead of applying the rule that Won or Lost sets the close date to today. The deal then never counted in revenue won, deals won or the win rate. Breaks spec rule 2 and criterion 4.
   - **Fixed:** a deal created in Won or Lost with no close date gets today's. An edit that moves a deal to Won or Lost with the close date left empty gets today's too. A date given is always kept, and can still be changed afterwards. Tests: `test_quick_add_in_won_gets_todays_close_date`, `test_an_edit_to_won_with_no_close_date_gets_today`.
2. **A deal dragged into Won or Lost below the 50 cards shown vanished from the board.** The board picked the 50 closed cards by position, assuming position meant "closed most recently", but a drag keeps the card where it's dropped. Dropped after the 50th card, the deal landed in the hidden "more" count. Breaks decision 3. Only shows with more than 50 deals in the column, as with the large data.
   - **Fixed:** `repo/pipeline.py` now picks the 50 by when each deal last changed stage, then shows them in position order. A deal just closed is always on the board, and it stays where it was dropped. Tests: `test_a_deal_dropped_below_the_50_shown_stays_on_the_board`, and `test_won_and_lost_show_50_with_full_totals` now checks it's the 50 closed most recently.

### Minor

3. **Probability could be left blank.** The spec marks it required, but the form and the API accepted a blank, and a blank on an edit quietly reset it to the stage's usual value.
   - **Fixed:** a blank or null probability is refused with "Enter a probability", in the form and the API. Left out altogether, as the quick-add form does, a new deal still takes its stage's usual probability. New cases in `testdata/validation_cases.json` keep the backend and frontend in step.
4. **The backend guessed "today".** When a request left `today` out, the backend used the server's date, though the spec says it never guesses. The header search called `/api/deals` without it.
   - **Fixed:** the endpoints that need `today` refuse a request without it (422, "Send today's date as YYYY-MM-DD"), and the header search sends it. Test: `test_today_is_required_where_it_matters`.

## Next

1. The product owner reviews the screenshots in `docs/walkthrough/` and signs off (criterion 10).
2. Someone uses it end to end in Chrome by hand and checks each screen against the mockup and the brand.
3. Mac and Linux: the scripts use no shell syntax of their own, but they've only been run on Windows so far.
