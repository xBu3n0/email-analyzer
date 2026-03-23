from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status

from app.application.errors import (
    EmailRequestPersistenceError,
    InvalidEmailRequestError,
    MessagePublishError,
    UnsupportedDocumentTypeError,
)
from app.application.ports import DocumentContentExtractor
from app.application.use_cases import (
    DeleteEmailRequestHistoryItemUseCase,
    ListEmailRequestsHistoryUseCase,
    QueueEmailRequestCommand,
    QueueEmailRequestUseCase,
)
from app.domain import EMAIL_CATEGORY_VALUES, EmailSourceType
from app.domain.exceptions import InvalidDomainException
from app.domain.value_objects import EmailFilename, EmailText, normalize_email_text
from app.interfaces.http.dependencies import (
    get_document_content_extractor,
    get_delete_email_request_history_item_use_case,
    get_list_email_requests_history_use_case,
    get_queue_email_request_use_case,
)
from app.interfaces.http.exceptions import (
    EmailDocumentNotSupportedHttpException,
    EmailRequestInvalidHttpException,
    EmailRequestPersistenceFailedHttpException,
    EmailRequestPublishFailedHttpException,
)
from app.interfaces.http.schemas import (
    EmailRequestHistoryPageResponse,
    QueueEmailRequestResponse,
    QueueRawEmailRequest,
)

router = APIRouter(prefix="/email-requests", tags=["email-requests"])


@router.get(
    "/history",
    response_model=EmailRequestHistoryPageResponse,
    summary="List saved email requests",
    description="Returns paginated saved email requests together with the persisted analysis response fields.",
)
async def list_email_request_history(
    page: int = Query(1, ge=1, description="1-based result page."),
    page_size: int = Query(10, ge=1, le=50, description="Number of records per page."),
    classifications: list[str] = Query(
        default_factory=list,
        description="Optional global classification filters. Accepted values: productive, not_productive, unknown.",
    ),
    categories: list[str] = Query(
        default_factory=list,
        description="Optional category filters applied before pagination.",
    ),
    use_case: ListEmailRequestsHistoryUseCase = Depends(get_list_email_requests_history_use_case),
) -> EmailRequestHistoryPageResponse:
    history_page = await use_case.execute(
        page=page,
        page_size=page_size,
        classifications=tuple(_validate_history_classifications(classifications)),
        categories=tuple(_validate_history_categories(categories)),
    )
    return EmailRequestHistoryPageResponse.from_entity(history_page)


@router.delete(
    "/{request_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a saved email request",
    description="Deletes a saved email request and its persisted analysis response from the database.",
)
async def delete_email_request_history_item(
    request_id: str,
    use_case: DeleteEmailRequestHistoryItemUseCase = Depends(get_delete_email_request_history_item_use_case),
) -> Response:
    try:
        deleted = await use_case.execute(request_id=request_id)
    except EmailRequestPersistenceError as exc:
        raise EmailRequestPersistenceFailedHttpException(detail=str(exc)) from exc

    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Email request not found.",
        )

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "",
    response_model=QueueEmailRequestResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Queue a raw email",
    description="Accepts raw email text and publishes it to Kafka for downstream processing.",
)
async def queue_raw_email(
    payload: QueueRawEmailRequest,
    use_case: QueueEmailRequestUseCase = Depends(get_queue_email_request_use_case),
) -> QueueEmailRequestResponse:
    try:
        return await _queue_email_text(
            use_case,
            email=EmailText(normalize_email_text(payload.email)),
            persist_result=payload.persist_result,
        )
    except InvalidDomainException as exc:
        raise EmailRequestInvalidHttpException(detail=str(exc)) from exc


@router.post(
    "/upload",
    response_model=QueueEmailRequestResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Queue an uploaded email document",
    description="Accepts a .txt or .pdf file, extracts its text, and publishes it to Kafka.",
)
async def upload_email_document(
    file: UploadFile = File(...),
    persist_result: bool = Form(True),
    use_case: QueueEmailRequestUseCase = Depends(get_queue_email_request_use_case),
    document_content_extractor: DocumentContentExtractor = Depends(get_document_content_extractor),
) -> QueueEmailRequestResponse:
    try:
        document = await document_content_extractor.extract(
            filename=file.filename,
            content=await file.read(),
            content_type=file.content_type,
        )
    except InvalidEmailRequestError as exc:
        raise EmailRequestInvalidHttpException(detail=str(exc)) from exc
    except UnsupportedDocumentTypeError as exc:
        raise EmailDocumentNotSupportedHttpException(detail=str(exc)) from exc

    return await _queue_email_text(
        use_case,
        email=document.text,
        source_type=document.source_type,
        filename=document.filename,
        persist_result=persist_result,
    )


async def _queue_email_text(
    use_case: QueueEmailRequestUseCase,
    *,
    email: EmailText,
    source_type: EmailSourceType = EmailSourceType.RAW,
    filename: EmailFilename | None = None,
    persist_result: bool = True,
) -> QueueEmailRequestResponse:
    try:
        queued_email_request = await use_case.execute(
            QueueEmailRequestCommand(
                email=email,
                source_type=source_type,
                filename=filename,
                persist_result=persist_result,
            )
        )
    except InvalidEmailRequestError as exc:
        raise EmailRequestInvalidHttpException(detail=str(exc)) from exc
    except InvalidDomainException as exc:
        raise EmailRequestInvalidHttpException(detail=str(exc)) from exc
    except MessagePublishError as exc:
        raise EmailRequestPublishFailedHttpException(detail=str(exc)) from exc
    except EmailRequestPersistenceError as exc:
        raise EmailRequestPersistenceFailedHttpException(detail=str(exc)) from exc

    return QueueEmailRequestResponse.from_entity(queued_email_request)


def _validate_history_classifications(values: list[str]) -> list[str]:
    allowed_values = {"productive", "not_productive", "unknown"}
    invalid_values = sorted({value for value in values if value not in allowed_values})

    if invalid_values:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "Invalid history classification filters: "
                + ", ".join(invalid_values)
            ),
        )

    return values


def _validate_history_categories(values: list[str]) -> list[str]:
    invalid_values = sorted({value for value in values if value not in EMAIL_CATEGORY_VALUES})

    if invalid_values:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid history category filters: " + ", ".join(invalid_values),
        )

    return values
