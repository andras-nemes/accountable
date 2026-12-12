# Architecture, data and API

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

## Architecture

- **Frontend:** React and TypeScript with Vite, in `frontend/`. It talks to the backend's JSON API only. In development, Vite passes `/api` requests on to the backend.
- **Backend:** FastAPI on Python 3.12, in `backend/accountable/`. It keeps the data in SQLite with SQLAlchemy Core, with no raw SQL.
- **Data:** the database file lives in `data/`, which git ignores (`ACCOUNTABLE_DB`, default `data/accountable.db`). The tests use databases of their own.
- **One command:** `npm run dev` starts both, and prints the address to open.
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
| organizations | The organization fields |
| contacts | The contact fields, with an index on name and email and a foreign key to organizations, set to empty when the organization is deleted |
| deals | The deal fields, including position, with indexes on stage and position. Its foreign keys to organizations and contacts are set to empty when either is deleted |
| activities | The activity fields, with an optional contact and an optional deal, and a check that at least one is set. Indexes on follow-up date and done |
| stage_changes | The deal, the stage it came from, the stage it went to, and when |

Deletes follow the delete rules in `records.md`, inside one transaction. Positions are numbers with gaps between them, so a card can be dropped between two others without renumbering the column.

There are no migrations yet: tables are made with `create_all`, which doesn't change existing ones, so a schema change needs `npm run seed`.

## API

All under `/api`, in JSON. List endpoints take `q`, `sort`, `order`, `page` and `page_size`, and return the rows with the total count.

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
