from starlette import status

from app.interfaces.http.exceptions.base import HttpApplicationException


class EmailRequestInvalidHttpException(HttpApplicationException):
    def __init__(self, *, detail: str) -> None:
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=detail,
        )


class EmailDocumentNotSupportedHttpException(HttpApplicationException):
    def __init__(self, *, detail: str) -> None:
        super().__init__(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=detail,
        )


class EmailRequestPublishFailedHttpException(HttpApplicationException):
    def __init__(self, *, detail: str) -> None:
        super().__init__(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=detail,
        )


class EmailRequestPersistenceFailedHttpException(HttpApplicationException):
    def __init__(self, *, detail: str) -> None:
        super().__init__(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=detail,
        )
