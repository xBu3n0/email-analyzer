from app.interfaces.http.exceptions.base import HttpApplicationException
from app.interfaces.http.exceptions.email import (
    EmailDocumentNotSupportedHttpException,
    EmailRequestInvalidHttpException,
    EmailRequestPersistenceFailedHttpException,
    EmailRequestPublishFailedHttpException,
)

__all__ = [
    "EmailDocumentNotSupportedHttpException",
    "EmailRequestInvalidHttpException",
    "EmailRequestPersistenceFailedHttpException",
    "EmailRequestPublishFailedHttpException",
    "HttpApplicationException",
]
