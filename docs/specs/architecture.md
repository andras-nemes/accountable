# Architecture, data and API

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

## Architecture

- **Frontend:** React and TypeScript with Vite, in `frontend/`. It talks to the backend's JSON API for the data, and to Supabase Auth only to sign in, renew the session and sign out. In development, Vite passes `/api` requests on to the backend.
- **Backend:** FastAPI on Python 3.12, in `backend/accountable/`. It keeps the data with SQLAlchemy Core, with no raw SQL, and the same code runs on SQLite and on Postgres.
- **Sign-in:** Supabase Auth, with an email and password. The backend checks the session token on every API request and takes the person from it (see `accounts.md`).

## Where it runs

| | Database | Sign-in | Started by |
|---|---|---|---|
| **Development** | The SQLite file in `data/`, which git ignores (`ACCOUNTABLE_DB`, default `data/accountable.db`) | Local, as a made-up teammate | `npm run dev`, which starts the backend and the frontend and prints the address to open. It never touches Supabase, with or without the settings in `.env` |
| **The tests** | Databases of their own, in SQLite | Local, as a made-up teammate | `npm test`. They never touch Supabase or the network, with or without the settings in `.env`, and CI needs no secrets |
| **Like Render, on this computer** | Postgres on Supabase | Supabase | `npm start`, which builds the frontend, runs the migrations, and starts one server for the built frontend and the API. It listens on this computer only (127.0.0.1), not the local network, and prints the address to open. Render listens on every address, as it needs |
| **The web** | Postgres on Supabase | Supabase | Render, the same way as `npm start` |

- **On Render:** one web service on the free plan, described by `render.yaml` in the repo. FastAPI serves the built frontend and the API from one address, the service's onrender.com address. The migrations run each time it starts. It deploys each time CI passes on `main`.
- **Render's free plan** sleeps after 15 minutes without a visit, and the first visit after that takes about a minute while it wakes.
- **Render's region** is the one nearest the Supabase project, since every query crosses between the two.

## Settings

- Three settings: `DATABASE_URL` (Supabase's session pooler, port 5432), `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
- On this computer they live in `.env`, which git ignores and only its owner edits. On Render they're entered in Render's dashboard and never written in `render.yaml` or anywhere else in git.
- `npm start` and Render refuse to start without all three, with a message naming the missing ones and no values. They also refuse to start when the Supabase project's signing keys can't be read, so a Supabase outage at the moment Render starts the service keeps it from starting until the next try.
- The browser gets the Supabase address and the publishable key from the backend's open settings route. The publishable key is public by design: with sign-ups off and row-level security on every table, it can't read or change any data.
- **Colours:** every colour is a token in one place, `frontend/src/styles/tokens.css`. Dark mode gives the same tokens their dark values under one selector on the page's root element, and the components and charts use only the tokens, with no colours of their own. The one exception is `index.html`, which repeats the dark page colour so the page is dark before the stylesheet loads; a test keeps it the same as the token. Light and dark mode need no extra library.

## Libraries

Popular, well-supported libraries are used rather than our own code. Their versions are in `package.json` and `pyproject.toml`.

| Need | Library |
|---|---|
| Routing | React Router |
| Fetching data and caching it | TanStack Query |
| Tables | TanStack Table, with sorting and paging done by the backend |
| Charts | Recharts |
| Drag and drop, with keyboard support | dnd-kit |
| Forms and checks | React Hook Form with Zod |
| Menus and dialogs that work with the keyboard | Radix UI |
| Fonts | Fontsource |
| Backend checks | Pydantic |

## Database

| Table | Holds |
|---|---|
| users | Each person's id, email and name. For Supabase users it also stores the issue time of the newest token seen, so an older browser session cannot restore outdated identity details |
| organizations | The organization fields |
| contacts | The contact fields, with an index on name and email and a foreign key to organizations, set to empty when the organization is deleted |
| deals | The deal fields, including position, with indexes on stage and position. Its foreign keys to organizations and contacts are set to empty when either is deleted |
| activities | The activity fields, with an optional contact and an optional deal, and a check that at least one is set. Indexes on follow-up date and done |
| stage_changes | The deal, the stage it came from, the stage it went to, and when |

Organizations, contacts, deals and activities each also have who added them and who last changed them, as references to users. Removing someone from Supabase doesn't remove them from users, so their name stays on their records.

Deletes follow the delete rules in `records.md`, inside one transaction. Positions are numbers with gaps between them, so a card can be dropped between two others without renumbering the column.

- **Migrations** make and change the tables, on SQLite and Postgres alike. They're kept in git and run each time the app starts, with `npm start`, on Render and with `npm run dev`. Changes to Supabase's database go only through them, never by hand or through the MCP server, which is read-only.
- **A new database gets the sample data** when the app first starts, Supabase's included. The initial seed commits teammate identities and records together. If it fails after the migrations, the next startup retries it. A migrated local database counts as already initialized, even if it had no records. `npm run seed` resets only the local file.
- **Row-level security** is on for every table, in a migration, with no policies, so Supabase's Data API serves none of them to anyone holding the publishable key. The backend connects as the database's owner, which row-level security doesn't limit. A table a later change adds needs it turned on too.
- **Search** stores Unicode case-folded copies of searchable fields and folds the query the same way. SQLite and Postgres match against those copies. Migrations backfill existing records and saves keep the copies current.

## API

All under `/api`, in JSON. List endpoints take `q`, `sort`, `order`, `page` and `page_size`, and return the rows with the total count.

Every endpoint needs the person's session token, as `Authorization: Bearer <token>`. Without a valid one it gets a 401 with "Sign in to continue". Only two are open to anyone: `GET /health`, for `npm run dev` and Render to see the app is up, and `GET /settings`, which gives the browser how to sign in (Supabase, with its address and publishable key, or local, with the made-up teammates). Neither shows any data. The API's own description (`/docs`, `/redoc`, `/openapi.json`) isn't served. Locally, with `npm run dev` and in the tests, a third is open: `POST /local-sign-in`, which takes a made-up teammate's id and gives back their token. It doesn't exist when the app runs against Supabase.

Each organization, contact, deal and activity in a response includes who added it and who last changed it, by name, with the times. No request can set them: the backend takes the person from the token.

Every endpoint whose answer depends on the date requires `today` (`YYYY-MM-DD`), and a request without it gets a 422. They are: the deals list, one organization, one contact or one deal, creating, editing or moving a deal, the pipeline and the dashboard.

| Endpoints | Purpose |
|---|---|
| `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | Organizations. GET on one includes its contacts and deals |
| `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | Contacts. The list also takes `status` |
| `GET /contacts/{id}/timeline` | The contact's activities and stage changes, including their deals' |
| `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | Deals. PATCH with a new stage applies the stage rules |
| `GET /deals/{id}/timeline` | The deal's activities and stage changes |
| `POST /deals/{id}/move` | Stage and position, for the pipeline |
| `GET /pipeline` | All open deals and the latest closed ones, by column, with each column's totals |
| `GET/POST /activities`, `PATCH/DELETE /activities/{id}` | Activities |
| `GET /dashboard` | Every dashboard figure in one response |
| `GET /me` | The signed-in person: their id, email and name, for the user menu |
| `GET /{kind}/{id}/delete-impact` | The counts for the delete question |

Errors come back as `{message, fields}`: a clear message and, for problems with fields, the field each one belongs to.

## Performance

With the large data (about 5,000 contacts, 2,000 deals and 20,000 activities), on a normal laptop:

| Action | Target |
|---|---|
| A table page, search or sort | Back in under 300 ms |
| The dashboard | Back in under 500 ms |
| The pipeline | Loads in under 1 second |
| A drag | Looks instant, because the board updates before the save finishes |

These targets are for `npm run dev` with the large data, where the tests measure them. Checking the token on each request must not take them over. The live app on Render's free plan and Supabase isn't held to them: every query crosses the network, and a sleeping service takes about a minute to wake.
