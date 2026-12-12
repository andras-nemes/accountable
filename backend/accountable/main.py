"""The FastAPI app: the routers under /api, each behind the sign-in check, errors as
{message, fields}, the migrations and a new database's sample data on startup, and, under
`npm start` and on Render, the built frontend."""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel
from sqlalchemy import select
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException

from accountable import auth
from accountable.config import (
    SettingsError,
    auth_mode,
    check_settings,
    static_dir,
    supabase_publishable_key,
    supabase_url,
)
from accountable.db import get_engine, migrate, users
from accountable.routers import activities, contacts, dashboard, deals, me, options, organizations, pipeline
from accountable.schemas import FieldErrors, NotFound, field_errors

log = logging.getLogger("accountable")


def prepare_database() -> bool:
    """Runs the migrations, then loads the sample data if no one is in users yet: a new database,
    or one whose first load failed partway (it adds the teammates and the records in one
    transaction). Once anyone has used Accountable, it's never loaded again. Returns True if it was."""
    engine = get_engine()
    migrate(engine)
    with engine.connect() as conn:
        anyone = conn.execute(select(users.c.id).limit(1)).first() is not None
    if anyone:
        return False
    from accountable.seed.sample import load_sample

    load_sample(engine)
    return True


def check_startup() -> None:
    """Refuses to start with settings that can't work, or that could put local sign-in on the web."""
    check_settings()
    if auth_mode() == "supabase":
        try:
            auth.supabase_keys().check()
        except Exception as error:
            raise SettingsError(
                "Couldn't read the Supabase project's signing keys. Check SUPABASE_URL, and that the project "
                "uses signing keys (Supabase dashboard, Settings, JWT Keys)."
            ) from error


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        check_startup()
    except SettingsError as error:
        log.error("Accountable can't start: %s", error)
        raise
    prepare_database()
    yield


def problem(status: int, message: str, fields: dict | None = None, headers: dict | None = None) -> JSONResponse:
    return JSONResponse(status_code=status, content={"message": message, "fields": fields or {}}, headers=headers)


OPEN_PATHS = frozenset({"/api/health", "/api/settings", "/api/local-sign-in"})


async def sign_in_first(request: Request, call_next):
    """Checks the token on every /api request but the open ones before anything else, the body
    included, so a signed-out request always gets a 401, even with a body that isn't JSON."""
    path = request.url.path
    if path.startswith("/api/") and path not in OPEN_PATHS:
        try:
            request.state.person = await run_in_threadpool(auth.person_for_header, request.headers.get("authorization"))
        except HTTPException as refused:
            message = refused.detail if isinstance(refused.detail, str) else auth.SIGN_IN_MESSAGE
            return problem(refused.status_code, message, headers=dict(refused.headers or {}))
    return await call_next(request)


async def on_validation_error(_request: Request, exc: RequestValidationError):
    fields = field_errors(exc.errors())
    message = next(iter(fields.values())) if len(fields) == 1 else "Check the highlighted fields"
    return problem(422, message, fields)


async def on_field_errors(_request: Request, exc: FieldErrors):
    message = next(iter(exc.fields.values())) if len(exc.fields) == 1 else exc.message
    return problem(422, message, exc.fields)


async def on_not_found(_request: Request, exc: NotFound):
    return problem(404, exc.message)


async def on_http_error(_request: Request, exc: HTTPException):
    message = exc.detail if isinstance(exc.detail, str) else "Something went wrong"
    if exc.status_code == 404:
        message = "Not found"
    return problem(exc.status_code, message)


async def on_error(_request: Request, exc: Exception):
    log.exception("Unexpected error", exc_info=exc)
    return problem(500, "Something went wrong while saving. Try again.")


# ---------- The open routes: no sign-in needed, and no data in them ----------


def health() -> dict:
    return {"status": "ok"}


def settings() -> dict:
    """How the browser signs in. The publishable key is public by design."""
    if auth_mode() == "local":
        from accountable.seed.teammates import TEAMMATES

        return {"auth": "local", "teammates": [{"id": t["id"], "name": t["name"]} for t in TEAMMATES]}
    return {"auth": "supabase", "supabase_url": supabase_url(), "publishable_key": supabase_publishable_key()}


class LocalSignIn(BaseModel):
    user_id: str


def local_sign_in(body: LocalSignIn) -> dict:
    """A made-up teammate's token. The route only exists when signing in locally."""
    try:
        return {"token": auth.local_token(body.user_id)}
    except ValueError as error:
        raise FieldErrors({"user_id": "Choose a teammate"}) from error


# ---------- The built frontend, under `npm start` and on Render ----------


def frontend_route(dist: Path):
    """Serves the built files, and index.html for any other address outside /api, so the
    frontend's own addresses work after a refresh."""
    index = dist / "index.html"

    def frontend(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(status_code=404)
        file = (dist / path).resolve()
        if path and file.is_file() and file.is_relative_to(dist):
            return FileResponse(file)
        return FileResponse(index)

    return frontend


def create_app() -> FastAPI:
    """The app, for the settings in the environment: the local sign-in route only when signing in
    locally, and the built frontend only when `ACCOUNTABLE_STATIC` points at it."""
    # No /docs, /redoc or /openapi.json: only the open routes below answer without a token.
    app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.middleware("http")(sign_in_first)
    app.exception_handler(RequestValidationError)(on_validation_error)
    app.exception_handler(FieldErrors)(on_field_errors)
    app.exception_handler(NotFound)(on_not_found)
    app.exception_handler(HTTPException)(on_http_error)
    app.exception_handler(Exception)(on_error)

    app.add_api_route("/api/health", health, methods=["GET"])
    app.add_api_route("/api/settings", settings, methods=["GET"])
    if auth_mode() == "local":
        app.add_api_route("/api/local-sign-in", local_sign_in, methods=["POST"])

    for router in (organizations, contacts, deals, activities, pipeline, dashboard, options, me):
        app.include_router(router.router, prefix="/api", dependencies=[Depends(auth.current_person)])

    dist = static_dir()
    if dist is not None:
        app.add_api_route("/{path:path}", frontend_route(dist), methods=["GET"], include_in_schema=False)
    return app


app = create_app()
