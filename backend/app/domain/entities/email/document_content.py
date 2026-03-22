from dataclasses import dataclass

from app.domain.entities.email.source_type import EmailSourceType
from app.domain.value_objects.email import EmailFilename, EmailText


@dataclass(slots=True, init=False)
class EmailDocumentContent:
    text: EmailText
    source_type: EmailSourceType
    filename: EmailFilename | None = None

    def __init__(
        self,
        *,
        text: EmailText,
        source_type: EmailSourceType,
        filename: EmailFilename | None = None,
    ) -> None:
        if not isinstance(text, EmailText):
            raise TypeError("EmailDocumentContent.text must be an EmailText.")

        if not isinstance(source_type, EmailSourceType):
            raise TypeError("EmailDocumentContent.source_type must be an EmailSourceType.")

        if filename is not None and not isinstance(filename, EmailFilename):
            raise TypeError("EmailDocumentContent.filename must be an EmailFilename or None.")

        self.text = text
        self.source_type = source_type
        self.filename = filename
