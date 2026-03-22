from dataclasses import dataclass
from datetime import datetime

from app.domain.entities.email.source_type import EmailSourceType
from app.domain.value_objects.email import CharacterCount, EmailFilename, EmailRequestId, EmailText


@dataclass(slots=True, init=False)
class EmailQueueMessage:
    request_id: EmailRequestId
    email: EmailText
    source_type: EmailSourceType
    character_count: CharacterCount
    received_at: datetime
    filename: EmailFilename | None = None

    def __init__(
        self,
        *,
        request_id: EmailRequestId,
        email: EmailText,
        source_type: EmailSourceType,
        character_count: CharacterCount,
        received_at: datetime,
        filename: EmailFilename | None = None,
    ) -> None:
        if not isinstance(request_id, EmailRequestId):
            raise TypeError("EmailQueueMessage.request_id must be an EmailRequestId.")

        if not isinstance(email, EmailText):
            raise TypeError("EmailQueueMessage.email must be an EmailText.")

        if not isinstance(source_type, EmailSourceType):
            raise TypeError("EmailQueueMessage.source_type must be an EmailSourceType.")

        if not isinstance(character_count, CharacterCount):
            raise TypeError("EmailQueueMessage.character_count must be a CharacterCount.")

        if not isinstance(received_at, datetime):
            raise TypeError("EmailQueueMessage.received_at must be a datetime.")

        if filename is not None and not isinstance(filename, EmailFilename):
            raise TypeError("EmailQueueMessage.filename must be an EmailFilename or None.")

        self.request_id = request_id
        self.email = email
        self.source_type = source_type
        self.character_count = character_count
        self.received_at = received_at
        self.filename = filename
