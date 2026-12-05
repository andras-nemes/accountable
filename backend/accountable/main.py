"""The FastAPI app: the routers under /api, errors as {message, fields}, and a new database
created and filled with the sample data on startup."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from accountable.config import db_path
from accountable.db import create_all, get_engine
from accountable.routers import activities, contacts, dashboard, deals, options, organizations, pipeline
from accountable.schemas import FieldErrors, NotFound, field_errors

log = logging.getLogger("accountable")


def prepare_database() -> bool:
    """Creates the tables. A new database gets the sample data. Returns True if it was new."""
    path = db_path()
    is_new = not path.exists()
    engine = get_engine(path)
    create_all(engine)
    if is_new:
        from accountable.seed.sample import load_sample

        load_sample(engine)
    return is_new


@asynccontextmanager
async def lifespan(_app: FastAPI):
    prepare_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)


def problem(status: int, message: str, fields: dict | None = None) -> JSONResponse:
    return JSONResponse(status_code=status, content={"message": message, "fields": fields or {}})


@app.exception_handler(RequestValidationError)
async def on_validation_error(_request: Request, exc: RequestValidationError):
    fields = field_errors(list(exc.errors()))
    message = next(iter(fields.values())) if len(fields) == 1 else "Check the highlighted fields"
    return problem(422, message, fields)


@app.exception_handler(FieldErrors)
async def on_field_errors(_request: Request, exc: FieldErrors):
    message = next(iter(exc.fields.values())) if len(exc.fields) == 1 else exc.message
    return problem(422, message, exc.fields)


@app.exception_handler(NotFound)
async def on_not_found(_request: Request, exc: NotFound):
    return problem(404, exc.message)


@app.exception_handler(HTTPException)
async def on_http_error(_request: Request, exc: HTTPException):
    message = exc.detail if isinstance(exc.detail, str) else "Something went wrong"
    if exc.status_code == 404:
        message = "Not found"
    return problem(exc.status_code, message)


@app.exception_handler(Exception)
async def on_error(_request: Request, exc: Exception):
    log.exception("Unexpected error", exc_info=exc)
    return problem(500, "Something went wrong while saving. Try again.")


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


for router in (organizations, contacts, deals, activities, pipeline, dashboard, options):
    app.include_router(router.router, prefix="/api")
