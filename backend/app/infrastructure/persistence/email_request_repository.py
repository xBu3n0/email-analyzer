from sqlalchemy import func, or_, select
from sqlalchemy.exc import SQLAlchemyError

from app.application.errors import EmailRequestPersistenceError
from app.domain import (
    EmailCategory,
    EmailProcessor,
    EmailQueueMessage,
    QueueStatus,
    QueuedEmailRequest,
)
from app.infrastructure.persistence.models import EmailRequestRecordModel
from app.infrastructure.persistence.session import SqlAlchemySessionManager


class SqlAlchemyEmailRequestRepository:
    def __init__(self, *, session_manager: SqlAlchemySessionManager) -> None:
        self._session_manager = session_manager

    async def save(
        self,
        *,
        message: EmailQueueMessage,
        queued_request: QueuedEmailRequest,
    ) -> None:
        record = EmailRequestRecordModel(
            request_id=message.request_id.value,
            email_content=message.email.value,
            source_type=message.source_type,
            filename=message.filename.value if message.filename else None,
            character_count=message.character_count.value,
            topic=queued_request.topic.value,
            status=queued_request.status,
            received_at=message.received_at,
        )

        try:
            async with self._session_manager.session() as session:
                session.add(record)
        except SQLAlchemyError as exc:
            raise EmailRequestPersistenceError(
                "Failed to persist the queued email request."
            ) from exc

    async def get_by_request_id(self, request_id: str) -> EmailRequestRecordModel | None:
        try:
            async with self._session_manager.session() as session:
                statement = select(EmailRequestRecordModel).where(
                    EmailRequestRecordModel.request_id == request_id
                )
                return await session.scalar(statement)
        except SQLAlchemyError as exc:
            raise EmailRequestPersistenceError(
                "Failed to load the queued email request."
            ) from exc

    async def list_history(
        self,
        *,
        page: int,
        page_size: int,
        classifications: tuple[str, ...] = (),
        categories: tuple[str, ...] = (),
    ) -> tuple[list[EmailRequestRecordModel], int]:
        offset = (page - 1) * page_size
        filters = _build_history_filters(
            classifications=classifications,
            categories=categories,
        )

        try:
            async with self._session_manager.session() as session:
                items_statement = (
                    select(EmailRequestRecordModel)
                    .where(*filters)
                    .order_by(
                        EmailRequestRecordModel.created_at.desc(),
                        EmailRequestRecordModel.request_id.desc(),
                    )
                    .offset(offset)
                    .limit(page_size)
                )
                total_statement = (
                    select(func.count())
                    .select_from(EmailRequestRecordModel)
                    .where(*filters)
                )

                items = list(await session.scalars(items_statement))
                total_items = await session.scalar(total_statement)
                return items, int(total_items or 0)
        except SQLAlchemyError as exc:
            raise EmailRequestPersistenceError(
                "Failed to load the email request history."
            ) from exc

    async def get_history_summary(self) -> tuple[dict[str, int], dict[str, int]]:
        prediction = _history_prediction_expression()

        try:
            async with self._session_manager.session() as session:
                productive_count = await session.scalar(
                    select(func.count())
                    .select_from(EmailRequestRecordModel)
                    .where(prediction.is_(True))
                )
                not_productive_count = await session.scalar(
                    select(func.count())
                    .select_from(EmailRequestRecordModel)
                    .where(prediction.is_(False))
                )
                unknown_count = await session.scalar(
                    select(func.count())
                    .select_from(EmailRequestRecordModel)
                    .where(prediction.is_(None))
                )
                category_rows = await session.execute(
                    select(
                        EmailRequestRecordModel.category,
                        func.count(),
                    )
                    .where(EmailRequestRecordModel.category.is_not(None))
                    .group_by(EmailRequestRecordModel.category)
                )
                category_counts = {
                    str(category): int(count)
                    for category, count in category_rows.all()
                    if category is not None
                }

                return (
                    {
                        "productive": int(productive_count or 0),
                        "not_productive": int(not_productive_count or 0),
                        "unknown": int(unknown_count or 0),
                    },
                    category_counts,
                )
        except SQLAlchemyError as exc:
            raise EmailRequestPersistenceError(
                "Failed to load the email request history summary."
            ) from exc

    async def delete_by_request_id(self, request_id: str) -> bool:
        try:
            async with self._session_manager.session() as session:
                statement = select(EmailRequestRecordModel).where(
                    EmailRequestRecordModel.request_id == request_id
                )
                record = await session.scalar(statement)

                if record is None:
                    return False

                await session.delete(record)
                return True
        except SQLAlchemyError as exc:
            raise EmailRequestPersistenceError(
                "Failed to delete the email request history item."
            ) from exc

    async def apply_processing_result(
        self,
        *,
        request_id: str,
        processor: EmailProcessor,
        prediction: bool,
        content: str | None = None,
        category: EmailCategory | None = None,
        title: str | None = None,
        summary: str | None = None,
        suggested_response: str | None = None,
    ) -> EmailRequestRecordModel | None:
        try:
            async with self._session_manager.session() as session:
                statement = select(EmailRequestRecordModel).where(
                    EmailRequestRecordModel.request_id == request_id
                )
                record = await session.scalar(statement)

                if record is None:
                    return None

                if content is not None:
                    record.email_content = content

                if processor is EmailProcessor.INTERNAL:
                    record.internal_prediction = prediction
                elif processor is EmailProcessor.GPT:
                    record.gpt_prediction = prediction
                    record.category = category.value if category else None
                    record.title = title
                    record.summary = summary
                    record.suggested_response = suggested_response
                else:
                    raise EmailRequestPersistenceError(
                        f"Unsupported processor result '{processor}'."
                    )

                record.status = self._resolve_status(record)
                return record
        except SQLAlchemyError as exc:
            raise EmailRequestPersistenceError(
                "Failed to update the queued email request."
            ) from exc

    async def mark_failed(self, *, request_id: str) -> EmailRequestRecordModel | None:
        try:
            async with self._session_manager.session() as session:
                statement = select(EmailRequestRecordModel).where(
                    EmailRequestRecordModel.request_id == request_id
                )
                record = await session.scalar(statement)

                if record is None:
                    return None

                record.status = QueueStatus.FAILED
                return record
        except SQLAlchemyError as exc:
            raise EmailRequestPersistenceError(
                "Failed to mark the queued email request as failed."
            ) from exc

    @staticmethod
    def _resolve_status(record: EmailRequestRecordModel) -> QueueStatus:
        if record.status is QueueStatus.FAILED:
            return QueueStatus.FAILED

        has_internal_result = record.internal_prediction is not None
        has_gpt_result = (
            record.gpt_prediction is not None
            and record.summary is not None
            and record.suggested_response is not None
        )

        if has_internal_result and has_gpt_result:
            return QueueStatus.COMPLETED

        if has_internal_result or has_gpt_result:
            return QueueStatus.PROCESSING

        return QueueStatus.PENDING


def _history_prediction_expression():
    return func.coalesce(
        EmailRequestRecordModel.gpt_prediction,
        EmailRequestRecordModel.internal_prediction,
    )


def _build_history_filters(
    *,
    classifications: tuple[str, ...],
    categories: tuple[str, ...],
):
    filters = []
    prediction = _history_prediction_expression()

    if classifications:
        classification_filters = []
        for classification in classifications:
            if classification == "productive":
                classification_filters.append(prediction.is_(True))
            elif classification == "not_productive":
                classification_filters.append(prediction.is_(False))
            elif classification == "unknown":
                classification_filters.append(prediction.is_(None))

        if classification_filters:
            filters.append(or_(*classification_filters))

    if categories:
        filters.append(EmailRequestRecordModel.category.in_(categories))

    return filters
