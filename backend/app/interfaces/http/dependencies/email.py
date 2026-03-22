from fastapi import Depends

from app.application.ports import DocumentContentExtractor
from app.application.use_cases import (
    DeleteEmailRequestHistoryItemUseCase,
    ListEmailRequestsHistoryUseCase,
    QueueEmailRequestUseCase,
)
from app.infrastructure.container import AppContainer
from app.interfaces.http.dependencies.shared import get_container


def get_queue_email_request_use_case(
    container: AppContainer = Depends(get_container),
) -> QueueEmailRequestUseCase:
    return container.build_queue_email_request_use_case()


def get_list_email_requests_history_use_case(
    container: AppContainer = Depends(get_container),
) -> ListEmailRequestsHistoryUseCase:
    return container.build_list_email_requests_history_use_case()


def get_delete_email_request_history_item_use_case(
    container: AppContainer = Depends(get_container),
) -> DeleteEmailRequestHistoryItemUseCase:
    return container.build_delete_email_request_history_item_use_case()


def get_document_content_extractor(
    container: AppContainer = Depends(get_container),
) -> DocumentContentExtractor:
    return container.document_content_extractor
