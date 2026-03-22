from app.interfaces.http.controllers.email.email_requests_controller import router as email_requests_router
from app.interfaces.http.controllers.email.email_stream_controller import router as email_stream_router

__all__ = ["email_requests_router", "email_stream_router"]
