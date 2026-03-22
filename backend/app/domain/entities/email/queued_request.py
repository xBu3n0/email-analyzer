from dataclasses import dataclass

from app.domain.entities.email.source_type import EmailSourceType
from app.domain.value_objects.email import (
    CharacterCount,
    EmailFilename,
    EmailRequestId,
    QueueStatus,
    TopicName,
)


@dataclass(slots=True, init=False)
class QueuedEmailRequest:
    request_id: EmailRequestId
    topic: TopicName
    source_type: EmailSourceType
    character_count: CharacterCount
    status: QueueStatus
    filename: EmailFilename | None = None

    def __init__(
        self,
        *,
        request_id: EmailRequestId,
        topic: TopicName,
        source_type: EmailSourceType,
        character_count: CharacterCount,
        status: QueueStatus,
        filename: EmailFilename | None = None,
    ) -> None:
        if not isinstance(request_id, EmailRequestId):
            raise TypeError("QueuedEmailRequest.request_id must be an EmailRequestId.")

        if not isinstance(topic, TopicName):
            raise TypeError("QueuedEmailRequest.topic must be a TopicName.")

        if not isinstance(source_type, EmailSourceType):
            raise TypeError("QueuedEmailRequest.source_type must be an EmailSourceType.")

        if not isinstance(character_count, CharacterCount):
            raise TypeError("QueuedEmailRequest.character_count must be a CharacterCount.")

        if not isinstance(status, QueueStatus):
            raise TypeError("QueuedEmailRequest.status must be a QueueStatus.")

        if filename is not None and not isinstance(filename, EmailFilename):
            raise TypeError("QueuedEmailRequest.filename must be an EmailFilename or None.")

        self.request_id = request_id
        self.topic = topic
        self.source_type = source_type
        self.character_count = character_count
        self.status = status
        self.filename = filename
