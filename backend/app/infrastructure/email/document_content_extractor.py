from io import BytesIO
from pathlib import Path

from pypdf import PdfReader

from app.application.errors import InvalidEmailRequestError, UnsupportedDocumentTypeError
from app.domain import EmailDocumentContent, EmailSourceType
from app.domain.exceptions import InvalidDomainException
from app.domain.value_objects import EmailFilename, EmailText, normalize_email_text


class DefaultDocumentContentExtractor:
    async def extract(
        self,
        *,
        filename: str | None,
        content: bytes,
        content_type: str | None,
    ) -> EmailDocumentContent:
        if not content:
            raise InvalidEmailRequestError("The uploaded file is empty.")

        extension = Path(filename or "").suffix.lower()

        if extension == ".txt" or content_type == "text/plain":
            try:
                text = content.decode("utf-8-sig")
            except UnicodeDecodeError as exc:
                raise InvalidEmailRequestError("The uploaded .txt file must use UTF-8 encoding.") from exc

            try:
                return EmailDocumentContent(
                    text=EmailText(normalize_email_text(text)),
                    source_type=EmailSourceType.TXT,
                    filename=EmailFilename(filename) if filename else None,
                )
            except InvalidDomainException as exc:
                raise InvalidEmailRequestError(str(exc)) from exc

        if extension == ".pdf" or content_type == "application/pdf":
            try:
                text = self._extract_pdf_text(content)
            except Exception as exc:
                raise InvalidEmailRequestError("The uploaded PDF could not be read.") from exc

            try:
                return EmailDocumentContent(
                    text=EmailText(normalize_email_text(text)),
                    source_type=EmailSourceType.PDF,
                    filename=EmailFilename(filename) if filename else None,
                )
            except InvalidDomainException as exc:
                raise InvalidEmailRequestError(str(exc)) from exc

        raise UnsupportedDocumentTypeError("Only .txt and .pdf files are supported.")

    def _extract_pdf_text(self, content: bytes) -> str:
        reader = PdfReader(BytesIO(content))
        pages = [(page.extract_text() or "").strip() for page in reader.pages]
        return "\n\n".join(page for page in pages if page)
