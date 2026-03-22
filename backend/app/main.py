from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.infrastructure import AppContainer, get_settings
from app.interfaces.http import (
    email_requests_router,
    email_stream_router,
    health_router,
    register_http_exception_handlers,
)


def create_application() -> FastAPI:
    settings = get_settings()
    container = AppContainer(settings)
    openapi_url = f"{settings.api_prefix}/openapi.json"
    docs_url = f"{settings.api_prefix}/docs"
    redoc_url = f"{settings.api_prefix}/redoc"

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.container = container
        await container.initialize()
        yield
        await container.shutdown()

    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description=(
            "Backend service for the email productivity analyzer application, "
            "providing HTTP APIs for email ingestion, broker integration, "
            "service health endpoints, and the supporting application infrastructure."
        ),
        openapi_url=openapi_url,
        docs_url=docs_url,
        redoc_url=redoc_url,
        openapi_tags=[
            {
                "name": "health",
                "description": "Service availability and runtime status.",
            },
            {
                "name": "email-requests",
                "description": "Endpoints for submitting raw email content or uploaded documents.",
            },
        ],
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_origin_regex=settings.cors_origin_regex,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_http_exception_handlers(app)
    app.include_router(health_router)
    app.include_router(email_requests_router, prefix=settings.api_prefix)
    app.include_router(email_stream_router, prefix=settings.api_prefix)
    return app


app = create_application()
