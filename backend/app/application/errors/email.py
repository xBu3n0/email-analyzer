from app.application.errors.application_error import ApplicationError


class InvalidEmailRequestError(ApplicationError):
    """Raised when the email payload is invalid."""


class UnsupportedDocumentTypeError(ApplicationError):
    """Raised when the uploaded document type is not supported."""


class MessagePublishError(ApplicationError):
    """Raised when the email request cannot be published."""


class EmailRequestPersistenceError(ApplicationError):
    """Raised when the queued email request cannot be persisted."""
