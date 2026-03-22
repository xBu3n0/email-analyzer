from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.interfaces.http.exceptions import HttpApplicationException


def register_http_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(HttpApplicationException)
    async def handle_http_application_exception(
        request: Request,
        exc: HttpApplicationException,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
        )
