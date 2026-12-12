This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data with SQLAlchemy Core and no raw SQL, in Supabase's Postgres on the web and in a local SQLite database file for development and the tests, and fills a new database with the sample data. Alembic migrations make and change the tables on both.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides the sign-in (email and password, checked in the backend with PyJWT) and the database (Postgres, through psycopg), and the app is deployed to Render as one web service, described by `render.yaml`. In the browser, `@supabase/supabase-js` signs in and keeps the session. For development and the tests, the app signs in locally as made-up teammates instead, so it needs neither Supabase nor the internet.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, signed in locally
- `npm start` builds the frontend and runs the app the way Render does, against Supabase
- `npm test` runs all the tests and fails if any test fails, or if unit test coverage is under 80%
- `npm run check` runs the formatters' checks, the linters, the type checkers, gitleaks and `npm test`; `npm run check:quick` leaves out the end-to-end tests
- `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
