from typing import Protocol

from app.domain import EmailDocumentContent


class DocumentContentExtractor(Protocol):
    async def extract(
        self,
        *,
        filename: str | None,
        content: bytes,
        content_type: str | None,
    ) -> EmailDocumentContent: ...
