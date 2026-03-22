import asyncio

from app.domain import EmailSourceType
from app.infrastructure.email.document_content_extractor import DefaultDocumentContentExtractor

def test_txt_document_extractor_normalizes_trim_whitespace_and_linebreaks() -> None:
    # Arrange
    extractor = DefaultDocumentContentExtractor()
    content = b"  Hello,\r\n\r\n\tthis   is   a   test.  \rSecond\tline \r\n\r\n\r\n Regards  "

    # Act
    document = asyncio.run(
        extractor.extract(
            filename="email.txt",
            content=content,
            content_type="text/plain",
        )
    )

    # Assert
    assert document.source_type is EmailSourceType.TXT
    assert document.text.value == "Hello,\n\nthis is a test.\nSecond line\n\nRegards"
