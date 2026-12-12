# Plan: sign-in, search and a user menu

How to build what `docs/changes/multi-user/intent.md` asks for, as `docs/spec.md` and its area files describe it, above all `docs/specs/accounts.md`. No code is written yet.

## Decisions the build follows

These settle details the spec leaves to the build, so they aren't decided again halfway through.

- **Which sign-in:** the backend reads `ACCOUNTABLE_AUTH`. `local` means local sign-in, and it's set only by `scripts/dev.mjs`, the backend's test setup and the end-to-end fixtures. Unset, the backend signs in with Supabase and refuses to start unless `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are all set. Local sign-in also refuses to start if `DATABASE_URL` is set, so it can only ever run on a SQLite file.
- **Which database:** `DATABASE_URL` set means Postgres through it, with a small pool (5) and `pool_pre_ping`, since Render's sleeping service leaves connections stale. Unset means the SQLite file at `ACCOUNTABLE_DB`, as today.
- **`.env` is read only by `npm start`**, with Node's built-in `process.loadEnvFile`. `npm run dev`, `npm run seed` and the tests take the three Supabase settings out of the environment they pass on, so a shell that has them set still never reaches Supabase.
- **Supabase tokens** are checked in the backend against the project's public signing keys (JWKS, at `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`). The backend caches the key list for five minutes and does not cache individual keys separately. The check covers the signature, expiry, issue time, the `authenticated` audience and the issuer `<SUPABASE_URL>/auth/v1`.
- **Local tokens** are signed with HS256 using a random key kept next to the SQLite file (`<db>.auth-key`, git-ignored with `data/`), so they survive a restart of `npm run dev` and each end-to-end worker has its own.
- **The person's name** comes from the token's `user_metadata`: `display_name`, then `full_name`, then `name`, else the part of the email before the @. The backend works it out (`auth.py`) and gives it to the browser through `GET /api/me`. Initials are worked out in the browser (`frontend/src/auth/names.ts`), from that name.
- **The users table** is updated atomically from newer Supabase tokens, ordered by issue time. Requests with the same or older token reuse the stored identity. Local teammate identities use a small in-process cache.
- **Who added and last changed:** `created_by` and `updated_by` on organizations, contacts, deals and activities: text ids that reference `users.id`, not null. Every write in `repo/` takes the person's id and sets them, including side effects: the contact a won deal makes a customer gets the winner's id as `updated_by`. Responses carry `created_by` and `updated_by` as `{id, name}` with the existing `created_at` and `updated_at`.
- **Made-up teammates** have fixed ids (`local-priya`, `local-tom`, `local-ana`), names and `example.com` emails, in `seed/teammates.py`. The seed adds them to users and shares the records between them. On Supabase they're names only.
- **Migrations use Alembic**, in `backend/accountable/migrations/`, run from code at startup (`alembic.command.upgrade`), with no `alembic.ini`. `0001_baseline` makes today's five tables with explicit operations. `0002_people` adds users, the four tables' `created_by` and `updated_by`, and, on Postgres only, turns on row-level security on every table. `metadata` in `db.py` stays the description the code uses, and a test checks the migrations and `metadata` agree.
- **A database made before migrations** (a local file with the tables but no `alembic_version`) is stamped at `0001` and then upgraded. `0002` fills its existing rows' `created_by` and `updated_by` with `local-priya` and adds her to users. Supabase's database is always new, so this only ever touches local files.
- **A new database gets the sample data.** The seed writes the teammates and records in one transaction. If a startup leaves the migrated database without users, the next startup retries the seed. Empty local databases from before migrations get teammate identities during the upgrade and keep their CRM records empty.
- **The built frontend** is served by FastAPI only when `ACCOUNTABLE_STATIC` points at `frontend/dist`, which `npm start` and Render set. Any path outside `/api` that isn't a file gets `index.html`, so the frontend's own addresses work after a refresh.
- **SQL that runs on both:** months on the dashboard use `extract(year)` and `extract(month)` in place of SQLite's `strftime`. Every sort says where empties go (`nulls_last`), since SQLite and Postgres put them at opposite ends. Every `sum` and `count` read back is turned into `int`, since Postgres gives `Decimal` for sums.
- **Search ignores case in the same way on both databases.** Migration `0003_search_and_identity` backfills folded copies of searchable fields and adds the issue time to users. Inserts and updates keep searchable copies current. The list query case-folds its input with the same Unicode function.
- **The theme** is stored under the existing local storage key `accountable.mode`, now `light`, `dark` or `system`, so a choice made with the old toggle carries over. With nothing stored, it's light.

## New dependencies

The intent allows a new dependency only where the plan makes the case. These four each replace code that would otherwise be hand-written and security-sensitive or fiddly:

| Dependency | Where | Why |
|---|---|---|
| `psycopg[binary]` | backend | SQLAlchemy needs a driver to talk to Postgres. It's the current standard driver for SQLAlchemy 2, with wheels for every OS, so nothing to compile |
| `alembic` | backend | The intent asks for migrations that run at startup. Alembic is SQLAlchemy's own migration tool, works with Core and with both databases, and records which migrations have run. Writing that by hand would mean our own version table, ordering and SQLite table rebuilds |
| `PyJWT[crypto]` | backend | Checking a Supabase token's signature against its public keys, with key caching (`PyJWKClient`), and signing the local tokens. Getting token checks right by hand is exactly the kind of security code not to write ourselves. The alternative, asking Supabase about every token over the network, would add a round trip to every request |
| `@supabase/supabase-js` | frontend | Signing in with a password, keeping the session in the browser, renewing it before it expires, and signing out. It's Supabase's own client. Loaded only when the app signs in with Supabase (a dynamic `import()`), so `npm run dev` and the tests never load it |

## Files that change

Grouped into seven parts. Each file belongs to exactly one part, so each part can be built by a different agent without two of them editing the same file. Where one part needs something from another, the contract is written here, and the part that uses it codes against that contract.

### Part 1: Database, migrations and sample data (backend)

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `psycopg[binary]`, `alembic` and `PyJWT[crypto]` (all three backend dependencies, including part 2's). Describe the project as a sales CRM for a small team |
| `backend/accountable/config.py` | `database_url()`, `auth_mode()` (`local` or `supabase`), `supabase_url()`, `supabase_publishable_key()`, `static_dir()`, and `check_settings()`, which raises with the names of the missing settings, never their values |
| `backend/accountable/db.py` | Engine from `DATABASE_URL` or the SQLite file. SQLite connections get the `lower()` replacement next to the existing pragmas. Add the `users` table and the four tables' `created_by` and `updated_by` to `metadata`. Replace `create_all` with `migrate(engine) -> bool` (True when the database was new), which also stamps a pre-migration file |
| `backend/accountable/migrations/env.py`, `migrations/versions/0001_baseline.py`, `migrations/versions/0002_people.py` | New: the migrations, as in the decisions above |
| `backend/accountable/listing.py` | `nulls_last` on every sort |
| `backend/accountable/seed/teammates.py` | New: the three made-up teammates, as a list other parts import (`TEAMMATES`, each with `id`, `name` and `email`) |
| `backend/accountable/seed/sample.py`, `seed/large.py`, `seed/__main__.py` | Add the teammates to users. Share `created_by` and `updated_by` between them, with some records last changed by another teammate. The seed runs the migrations rather than `create_all`. `__main__` refuses to run when `DATABASE_URL` is set, so `npm run seed` can never reset Supabase |
| `backend/tests/conftest.py` | `ACCOUNTABLE_AUTH=local` and the three Supabase settings removed for every test. The template database is made once per session by the migrations. A guard that fails any test that opens a network connection. `client` sends Priya's local token (from part 2's `auth.local_token(user_id)`), and a new `anonymous_client` sends none |
| `backend/tests/test_migrations.py` | New: see Proof |
| `backend/tests/test_seed.py`, `test_listing.py`, `test_safety.py` | Extended: see Proof |
| `backend/tests/test_postgres_sql.py` | New: compiles every query in `repo/` with SQLAlchemy's Postgres dialect, to catch SQLite-only SQL without a Postgres server |

### Part 2: Sign-in and the API (backend)

| File | Change |
|---|---|
| `backend/accountable/auth.py` | New. `Person` (id, email, name). `current_person`, the dependency that checks the token (Supabase or local, as in the decisions) and keeps users up to date. `name_from_claims(claims)`. `local_token(user_id)` (the contract part 1's tests use) |
| `backend/accountable/main.py` | Startup runs `check_settings()`, then `migrate()`, then the sample data when the database was new. Every router is included with `current_person` as a dependency. Open routes: `GET /api/health`, `GET /api/settings` and, locally only, `POST /api/local-sign-in`. A 401 comes back as "Sign in to continue". Serves the built frontend when `static_dir()` is set |
| `backend/accountable/routers/me.py` | New: `GET /api/me` |
| `backend/accountable/routers/deps.py` | `Me = Annotated[Person, Depends(current_person)]` for the routers that write |
| `backend/accountable/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py`, `options.py` | Every write passes the person's id to `repo/` |
| `backend/accountable/repo/common.py`, `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `timeline.py`, `deletes.py` | Set `created_by` and `updated_by` on every insert and update, side effects included. Join users for the names in each record and in timeline activities. Read sums and counts back as `int` |
| `backend/accountable/repo/dashboard.py` | Months with `extract` in place of `strftime`. Who added each activity in recent activity. Sums as `int` |
| `backend/accountable/stages.py` | The won-deal rule sets the contact's `updated_by` |
| `backend/accountable/schemas.py` | `PersonRef` (`id`, `name`). Each record's and activity's response model gets `created_by` and `updated_by` |
| `backend/tests/factory.py`, `shared.py` | Build records with a teammate as `created_by` |
| `backend/tests/test_auth.py`, `test_who.py`, `test_startup.py` | New: see Proof |
| `backend/tests/test_api_records.py`, `test_dashboard.py`, `test_timeline.py`, `test_stages.py`, `test_pipeline.py`, `test_deletes.py`, `test_health.py`, `test_positions.py` | Updated for the new signatures and fields, and extended where Proof says |

### Part 3: Running and deploying

| File | Change |
|---|---|
| `scripts/start.mjs` | New: reads `.env` with `process.loadEnvFile`, builds the frontend, then starts uvicorn on `0.0.0.0` and `PORT` (default 8000) with `ACCOUNTABLE_STATIC=frontend/dist`, and prints the address. The backend runs the migrations as it starts |
| `scripts/dev.mjs`, `scripts/seed.mjs` | Set `ACCOUNTABLE_AUTH=local` and take the three Supabase settings out of the environment they pass on |
| `package.json` | `"start": "node scripts/start.mjs"` |
| `render.yaml` | New: one web service on the free plan, Python runtime, `PYTHON_VERSION` 3.12 and `NODE_VERSION` 26, a build command that installs uv, runs `uv sync --locked`, `npm ci` and the frontend build, a start command of uvicorn with `ACCOUNTABLE_STATIC`, `healthCheckPath: /api/health`, `autoDeployTrigger: checksPass`, and the three Supabase settings with `sync: false`, so they're entered in Render. The region is the one nearest the Supabase project, filled in at Deploy |
| `.claude/agents/ui-check.md` | It signs in on the local sign-in screen as Priya Shah, and checks the sign-in screen and the open user menu too |
| `AGENTS.md`, `docs/TECH_STACK.md` | `npm start` among the commands. The stack now includes Supabase, Postgres and Render, and local sign-in for `npm run dev` |
| `docs/STATUS.md` | What was built, how to run it, and the test counts, at the end |

### Part 4: Signing in (frontend)

| File | Change |
|---|---|
| `frontend/package.json`, `package-lock.json` | Add `@supabase/supabase-js` |
| `frontend/src/auth/session.ts` | New: one interface over the two ways to sign in. `supabaseSession` (loaded with a dynamic `import()`) and `localSession` (calls `/api/local-sign-in`, keeps the token in local storage). Each gives `signIn`, `signOut`, `getToken` and `onChange` |
| `frontend/src/auth/AuthProvider.tsx` | New: reads `/api/settings`, picks the session, loads `/api/me` once signed in, and gives `useAuth()`: `status` (`checking`, `signedOut`, `signedIn`), `person`, `signIn`, `signOut` and `endedMessage`. Signing out clears the query cache |
| `frontend/src/auth/SignInPage.tsx`, `frontend/src/auth/signIn.css` | New: the sign-in screen and its styles, as `look-and-feel.md` describes, with the local "Sign in as" form when signing in locally. The styles use tokens only |
| `frontend/src/auth/names.ts` | New: `initials(name)` |
| `frontend/src/auth/RequireSignIn.tsx` | New: shows the background while checking, the sign-in screen when signed out (remembering the address asked for), and the app when signed in |
| `frontend/src/api/client.ts` | Sends `Authorization: Bearer <token>` from a token getter the provider sets. A 401 tells the provider the session has ended |
| `frontend/src/api/types.ts` | `PersonRef`, and `created_by` and `updated_by` on each record and activity |
| `frontend/src/App.tsx`, `frontend/src/main.tsx` | Wrap the routes in `AuthProvider` and `RequireSignIn` |
| `frontend/src/test/render.tsx`, `frontend/src/test/records.ts` | The test helper renders inside a signed-in provider as Priya Shah. Sample records carry `created_by` and `updated_by` |

### Part 5: Pages: who added it, and the search's move (frontend)

| File | Change |
|---|---|
| `frontend/src/components/AddedBy.tsx` | New: "Added by Priya Shah on 3 Dec 2026", and "Last changed by…" when it was changed since. Uses part 6's `.record-meta` class |
| `frontend/src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx`, `RecordLayout.tsx` | Show `AddedBy` under the details |
| `frontend/src/components/Timeline.tsx` | "by Priya Shah" on each activity |
| `frontend/src/features/dashboard/RecentActivity.tsx`, `fixture.ts` | "by Priya Shah" on each activity, and the fixture's activities carry `created_by` |
| `frontend/src/pages/DashboardPage.tsx` | No longer renders `GlobalSearch` itself: the header does (part 6) |
| `frontend/src/components/GlobalSearch.tsx` | Unchanged in behaviour. Only its import moves to the header |
| The pages' and components' tests that cover these (`*.test.tsx` beside them) | Updated and extended: see Proof |

### Part 6: The frame, the theme and the user menu (frontend)

| File | Change |
|---|---|
| `frontend/src/components/AppShell.tsx` | The rail loses the mode toggle. `PageHeader` always ends with `GlobalSearch`, the page's buttons, then `UserMenu`, on every page |
| `frontend/src/components/UserMenu.tsx`, `UserMenu.test.tsx` | New: the initials button and its Radix dropdown menu (already a dependency): name and email, a radio group of Light, Dark and System, and Sign out. Uses part 4's `useAuth()` and `initials()` |
| `frontend/src/components/ModeToggle.tsx`, `ModeToggle.test.tsx` | Deleted |
| `frontend/src/lib/mode.ts`, `mode.test.ts` | Become `lib/theme.ts` and `theme.test.ts`: `light`, `dark` or `system`, applying `system` from `matchMedia('(prefers-color-scheme: dark)')` and following its changes |
| `frontend/index.html` | The script that runs before the page draws also handles `system` |
| `frontend/src/styles/global.css`, `tokens.css` | The initials button, the user menu, the header's new layout, and `.record-meta` for part 5. New tokens only if a colour is needed that isn't one yet |
| `frontend/src/styles/colours.test.ts`, `tokens.test.ts` | Contrast pairs for any new token |

### Part 7: End-to-end tests

| File | Change |
|---|---|
| `e2e/fixtures.ts` | Starts each worker's backend with `ACCOUNTABLE_AUTH=local` and without the Supabase settings. The default `page` is signed in as Priya Shah: it calls `/api/local-sign-in` and puts the token in local storage before the first page loads. A `signedOutPage` fixture for the sign-in tests |
| `e2e/auth.spec.ts`, `e2e/who.spec.ts`, `e2e/theme.spec.ts` | New: see Proof. `theme.spec.ts` replaces `mode.spec.ts`, which is deleted |
| `e2e/search.spec.ts`, `walkthrough.spec.ts`, `accessibility.spec.ts`, `layout.spec.ts`, `persistence.spec.ts`, `offline.spec.ts`, `helpers.ts` | Extended: see Proof |
| `playwright.config.ts` | Only if the fixtures need it |

## Order of work

Three phases, in this order. Each ends with `npm run check:quick` passing, then `npm run check`, before the next starts. Within a phase, the parts can be built side by side.

### Phase 1: sign-in and the database

1. **Part 1:** the dependencies, `config.py`, the migrations, `migrate()`, the teammates and the seed, with `test_migrations.py`, `test_seed.py`, `test_safety.py` and `test_postgres_sql.py`. The engine for `DATABASE_URL`.
2. **Part 2:** `auth.py` and its tests first, then the open routes, `/api/me` and the dependency on every router, then `created_by` and `updated_by` through `repo/`, the routers and `schemas.py`, with `test_auth.py`, `test_who.py` and `test_startup.py`. The SQL that runs on both: `extract`, `nulls_last` and `int` sums. The existing backend tests are updated as each file changes.
3. **Part 4:** the session, the provider, the sign-in screen, `RequireSignIn` and the client's token. Sign-out works through `useAuth()`, with its button coming in phase 3.
4. **Part 5:** `AddedBy` on the record pages, and "by" on timeline and recent activity.
5. **Part 3:** `dev.mjs` and `seed.mjs` for local sign-in, then `start.mjs` and `npm start`.
6. **Part 7:** the signed-in fixtures, so every existing end-to-end test runs signed in, then `auth.spec.ts` and `who.spec.ts`.
7. **Check by hand:** `npm start` against Supabase. It runs the migrations on Supabase's empty database and loads the sample data. Sign in with your Supabase user and use each section. Check through the Supabase MCP server that the tables, the sample rows and row-level security are there.

### Phase 2: search

1. **Part 1:** the SQLite `lower()` replacement, with the accented cases in `test_listing.py`.
2. **Part 6:** `PageHeader` renders `GlobalSearch` on every page. **Part 5:** `DashboardPage` stops rendering it itself.
3. **Part 7:** `search.spec.ts` on every page, in any case, and `layout.spec.ts` with the busier header at 1280px.

### Phase 3: the user menu

1. **Part 6:** `theme.ts`, the pre-paint script in `index.html`, `UserMenu`, and the toggle taken out of the rail. Sign-out moves into the menu.
2. **Part 7:** `theme.spec.ts` in place of `mode.spec.ts`, the user menu in `accessibility.spec.ts` and `walkthrough.spec.ts`, and the sign-in screen's screenshot.
3. **Part 3:** `render.yaml`, `ui-check.md`, `AGENTS.md` and `docs/TECH_STACK.md`, then `docs/STATUS.md`.
4. `npm run check`, then the check by hand in `tests.md`: `npm start` signed in against Supabase, each section, the theme and signing out.

## Risks

| Risk | Why it matters | What the plan does about it |
|---|---|---|
| **Postgres runs SQL the tests never run** | The tests stay on SQLite, as the intent asks, so SQL that only SQLite accepts would pass every test and fail on Render. Known cases: `strftime` on the dashboard, empties sorting at opposite ends, `Decimal` sums, and Postgres's stricter `GROUP BY` | Portable SQL from the start (`extract`, `nulls_last`, `int`). `test_postgres_sql.py` compiles every `repo/` query for Postgres. Phase 1 ends with `npm start` against Supabase by hand, and the Test stage checks the live tables through the MCP server |
| **Local sign-in reaching the web** | It needs no password. If it ever ran on Render, anyone could sign in | It's on only with `ACCOUNTABLE_AUTH=local`, which only the dev script and the tests set. It also refuses to start with `DATABASE_URL` set, and `npm start` and Render refuse to start without the Supabase settings. `test_startup.py` checks all three |
| **The Supabase project's signing keys** | The token check uses the project's public keys (JWKS). A project still on the older shared JWT secret has none, and every sign-in would be refused | New projects use signing keys by default. At startup against Supabase, the backend fetches the keys once and refuses to start with a clear message if there are none: switch to signing keys in Supabase's JWT settings |
| **Where Supabase keeps the display name** | The dashboard's "Display name" lands in the user's metadata under a key the build has to read | `name_from_claims` reads `display_name`, `full_name` and `name` in turn. The check by hand in phase 1 confirms the name shows. Without one, the part of the email before the @ |
| **Speed** | Every request now checks a token, and on SQLite `lower()` becomes a Python function, which is slower than the built-in | The keys are cached, so a check is a signature check in memory. The users table is written only when a name or email changed. The existing speed tests with the large data guard the targets in `architecture.md` |
| **Unit tests under a second each** | The migrations, key fetching and a real Supabase would all be slow or need the network | The migrations run once per session for the template database, and each test gets a copy, as today. Supabase's keys are a fixed test key set in memory. The network guard in `conftest.py` fails any test that tries to connect anywhere. `test_migrations.py` runs each upgrade on its own small file |
| **Tests touching Supabase by accident** | Criterion 1 says `npm run check` never does, with or without `.env` | Only `npm start` reads `.env`. The test setups remove the three settings from their environment. A backend test and an end-to-end test both run with the settings set to dummy values and show nothing connects |
| **A local database from before this change** | `data/accountable.db` has the tables but no migration history, and no one recorded as adding its rows | `migrate()` stamps it at the baseline, and `0002` fills its rows with Priya Shah. `test_migrations.py` starts from a file made the old way |
| **Supabase's connection limits and stale connections** | The free plan's session pooler allows few connections, and Render's service sleeps | A pool of 5 with `pool_pre_ping`. One web service, so one pool |
| **Render needs Python and Node to build** | The frontend is built on Render before FastAPI serves it | `render.yaml` sets `PYTHON_VERSION` and `NODE_VERSION` and builds both. Deploy is the first real run: its build log is checked then |
| **Render's region** | It can't change once the service exists, and every query crosses between Render and Supabase | Filled in at Deploy from the Supabase project's region, which the product owner confirms |
| **The busier header at 1280px** | The dashboard's header now holds the title, the date, the search, two buttons and the initials | The title wraps while the search keeps its width. `layout.spec.ts` checks each section, the record pages and both sign-in forms at 1280px |
| **Staying signed in through the end-to-end tests** | `persistence.spec.ts` restarts the backend, which would end a session whose key lived only in memory | The local key is kept next to each worker's database file, so a restart keeps the session |

## Proof

What shows the change works, mapped to the intent's success criteria. Every test below is new or extended in this change. The existing tests keep passing, signed in.

### Backend unit and API tests (pytest)

| Test | Proves | Criterion |
|---|---|---|
| `test_auth.py`: every route but the open ones refuses a request with no token, an expired one, one signed with another key, one with the wrong audience and one from another project's issuer, each with a 401 and "Sign in to continue" | Signed out, every API route refuses | 2 |
| `test_auth.py`: `/api/health` and `/api/settings` answer signed out and show no data. `/api/local-sign-in` exists only locally | The only open routes | 2 |
| `test_auth.py`: a valid Supabase token (made with a test key set) and a valid local token both reach the data. The person comes from the token even when the request's body or query names someone else | The token is checked and the person taken from it | 2 |
| `test_auth.py`: `name_from_claims` with `display_name`, `full_name`, `name`, none of them, and an email. The users row is updated when the name changes, and not written otherwise | Names, and the users table | 3 |
| `test_who.py`: creating and editing each kind of record sets `created_by` and `updated_by`. A pipeline move within and between columns, marking a follow-up done, and a won deal's contact becoming a customer each set `updated_by` to the person who did it | Who added and last changed each record | 3 |
| `test_who.py`: each record, timeline activity and recent activity in the API carries `created_by` and `updated_by` with names. A request can't set them | Every record and activity shows who added it | 3 |
| `test_startup.py`: against Supabase, the app refuses to start with any of the three settings missing, naming them and showing no values. Local sign-in refuses to start with `DATABASE_URL` set. With no signing keys, the app refuses to start | Local sign-in can't reach the web | 1, 6 |
| `test_startup.py`: with the three settings set to dummy values and `ACCOUNTABLE_AUTH=local`, nothing connects anywhere | The tests never touch Supabase | 1 |
| `test_migrations.py`: a new SQLite database upgraded to the latest migration has the same tables, columns and indexes as `metadata`. A file made the old way is stamped and upgraded, and its rows get Priya Shah. The upgrade is reported as new only when the database was empty | Migrations | 6 |
| `test_postgres_sql.py`: every `repo/` query compiles for Postgres, with no `strftime`, and `0002`'s row-level security statements are made for Postgres and skipped for SQLite | The SQL runs on Postgres | 6 |
| `test_listing.py`: search finds "Acme Ltd" from "acme", "ACME" and "Acm", and "Émile" from "émile" and "ÉMILE", in each table | Search ignores case, accented letters included | 4 |
| `test_seed.py`: the sample data's records are shared between the three teammates, some changed by another. `python -m accountable.seed` refuses to run with `DATABASE_URL` set | Sample data, and the seed never touching Supabase | 1, 3 |
| `test_safety.py`: the network guard fails a test that opens a connection | The tests never touch the network | 1 |
| `test_dashboard.py`: the months by `extract` give the same figures as before | The dashboard on both databases | 2 |

### Frontend unit tests (Vitest)

| Test | Proves | Criterion |
|---|---|---|
| `auth/names.test.ts`: initials from "Priya Shah", `priya.shah`, `priya`, `ana-maria_costa` and a name with extra spaces | Initials | 3 |
| `auth/AuthProvider.test.tsx`: signed out shows the sign-in screen at any address. Signing in goes to the address asked for. A 401 shows "Your session has ended. Sign in again." and signing in goes back to the same page. Signing out clears the cache | Sign-in and sign-out | 2 |
| `auth/SignInPage.test.tsx`: a wrong password shows "That email and password don't match.", clears the password and keeps the email. The button says "Signing in…" while it signs in. The local form lists the three teammates | The sign-in screen | 2 |
| `api/client.test.ts` (new): every request carries the token, and a 401 reaches the provider | The token on every request | 2 |
| `lib/theme.test.ts`: reading, applying and remembering Light, Dark and System. System follows a change of `prefers-color-scheme`. A stored `light` or `dark` from the old toggle carries over, and nothing stored gives light | The theme is remembered, and System follows the device | 5 |
| `components/UserMenu.test.tsx`: the button's initials and name "Account: Priya Shah". The menu shows the name, email, the three themes with the current one ticked, and Sign out. Choosing a theme applies it and keeps the menu open | The user menu | 5 |
| `components/AddedBy.test.tsx` and the record pages' tests: "Added by" on each record page, and "Last changed by" only after a change. A new `Timeline.test.tsx` and `features/dashboard/Lists.test.tsx` show "by" on each activity | Who added it shows | 3 |
| `colours.test.ts` and `tokens.test.ts`: the contrast of any new colour pair, in both themes | Contrast | 5 |

### End-to-end tests (Playwright)

| Test | Proves | Criterion |
|---|---|---|
| `auth.spec.ts`: signed out, each section's address shows the sign-in screen. Signing in locally as Tom Ellis goes to the page asked for. Signing out from the menu shows the sign-in screen, and the back button doesn't show the data again | Signed out and signed in | 2 |
| Every existing spec, signed in as Priya Shah | Signed in, everything works as before | 2 |
| `who.spec.ts`: a new organization, contact, deal and activity each show "Added by Priya Shah". After Tom edits one, it shows "Last changed by Tom Ellis". Activities show "by" in timelines and recent activity | Every record and activity shows who added it | 3 |
| `search.spec.ts`: from each section and a record page, the header search finds an organization, a contact and a deal by part of a name, in lower and upper case | Search on every page, in any case | 4 |
| `theme.spec.ts`: choosing Dark in the menu switches every section and stays after a reload and after signing out and in. With System chosen, the page follows an emulated light and dark device setting. Nothing flashes light first in dark | The theme is remembered, and System follows the device | 5 |
| `accessibility.spec.ts`: axe on the sign-in screen, the local sign-in screen and each section with the user menu open, in both themes | Contrast and accessibility | 2, 5 |
| `layout.spec.ts`: every section, with the new header, fits 1280px with the large data in both themes | The layout | 2 |
| `walkthrough.spec.ts`: screenshots of the sign-in screen, a record page with "Added by", and the open user menu, added to `docs/walkthrough/` | The screens, for the product owner | 2, 3, 5 |
| `offline.spec.ts`: `npm run dev`'s app, signed in locally, loads every screen with no network | `npm run dev` stays offline | 1 |
| `persistence.spec.ts`: after the backend restarts, you're still signed in and the changes are there | Staying signed in | 2 |

### By hand

- `npm run check` passes, with `.env` present and with it renamed away (criterion 1).
- `npm start` on this computer, signed in as your Supabase user: each section works, records you add say "Added by" with your name, the theme menu works, and signing out shows the sign-in screen (criterion 6).
- Through the Supabase MCP server, read-only: the tables, the sample rows, your user in `users`, and row-level security on every table.
- Signing in with a wrong password on `npm start` shows the message, and the browser's network tab shows only the publishable key, never a secret.
