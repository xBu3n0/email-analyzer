from app.domain.value_objects.email.category import (
    EMAIL_CATEGORY_VALUES,
    EmailCategory,
    parse_email_category,
)
from app.domain.value_objects.email.character_count import CharacterCount
from app.domain.value_objects.email.filename import EmailFilename
from app.domain.value_objects.email.non_productive_category import NonProductiveCategory
from app.domain.value_objects.email.processor import EmailProcessor
from app.domain.value_objects.email.productive_category import ProductiveCategory
from app.domain.value_objects.email.provider import AnalysisProvider
from app.domain.value_objects.email.request_id import EmailRequestId
from app.domain.value_objects.email.status import QueueStatus
from app.domain.value_objects.email.text import EmailText, normalize_email_text
from app.domain.value_objects.email.topic import TopicName

__all__ = [
    "CharacterCount",
    "EMAIL_CATEGORY_VALUES",
    "EmailFilename",
    "EmailCategory",
    "NonProductiveCategory",
    "EmailProcessor",
    "EmailRequestId",
    "EmailText",
    "ProductiveCategory",
    "QueueStatus",
    "AnalysisProvider",
    "TopicName",
    "normalize_email_text",
    "parse_email_category",
]
