from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import uuid4

from app.application.errors import InvalidEmailRequestError
from app.application.ports import EmailRequestPublisher, EmailRequestRepository
from app.domain import EmailQueueMessage, EmailSourceType, QueuedEmailRequest
from app.domain.value_objects import (
    CharacterCount,
    EmailFilename,
    EmailRequestId,
    EmailText,
    QueueStatus,
    TopicName,
)


@dataclass(slots=True, init=False)
class QueueEmailRequestCommand:
    email: EmailText
    source_type: EmailSourceType = EmailSourceType.RAW
    filename: EmailFilename | None = None

    def __init__(
        self,
        *,
        email: EmailText,
        source_type: EmailSourceType = EmailSourceType.RAW,
        filename: EmailFilename | None = None,
    ) -> None:
        if not isinstance(email, EmailText):
            raise TypeError("QueueEmailRequestCommand.email must be an EmailText.")

        if not isinstance(source_type, EmailSourceType):
            raise TypeError("QueueEmailRequestCommand.source_type must be an EmailSourceType.")

        if filename is not None and not isinstance(filename, EmailFilename):
            raise TypeError("QueueEmailRequestCommand.filename must be an EmailFilename or None.")

        self.email = email
        self.source_type = source_type
        self.filename = filename


class QueueEmailRequestUseCase:
    def __init__(
        self,
        *,
        email_request_publisher: EmailRequestPublisher,
        email_request_repository: EmailRequestRepository,
        max_text_length: int,
    ) -> None:
        self._email_request_publisher = email_request_publisher
        self._email_request_repository = email_request_repository
        self._max_text_length = max_text_length

    async def execute(self, command: QueueEmailRequestCommand) -> QueuedEmailRequest:
        text = command.email.value

        if not text:
            raise InvalidEmailRequestError("The provided email content is empty.")

        if len(text) > self._max_text_length:
            raise InvalidEmailRequestError(
                f"The provided email content exceeds the limit of {self._max_text_length} characters."
            )

        message = EmailQueueMessage(
            request_id=EmailRequestId(str(uuid4())),
            email=command.email,
            source_type=command.source_type,
            filename=command.filename,
            character_count=CharacterCount(len(text)),
            received_at=datetime.now(timezone.utc),
        )
        topic = await self._email_request_publisher.publish(message)

        queued_request = QueuedEmailRequest(
            request_id=message.request_id,
            topic=TopicName(topic),
            source_type=message.source_type,
            filename=message.filename,
            character_count=message.character_count,
            status=QueueStatus("pending"),
        )
        await self._email_request_repository.save(
            message=message,
            queued_request=queued_request,
        )

        return queued_request
