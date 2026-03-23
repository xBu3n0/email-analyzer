import pytest

from app.domain import (
    CharacterCount,
    EmailCategory,
    EmailFilename,
    EmailRequestId,
    EmailText,
    InvalidDomainException,
    NonProductiveCategory,
    ProductiveCategory,
    QueueStatus,
    TopicName,
    normalize_email_text,
    parse_email_category,
)


@pytest.mark.parametrize(
    ("factory", "raw_value", "expected_value"),
    [
        (EmailRequestId, "req-123", "req-123"),
        (EmailFilename, "email.txt", "email.txt"),
        (TopicName, "email-productivity.requests", "email-productivity.requests"),
        (EmailText, "From: user@example.com\nSubject: Hello", "From: user@example.com\nSubject: Hello"),
    ],
)
def test_string_email_value_objects_accept_valid_values(
    factory,
    raw_value: str,
    expected_value: str,
) -> None:
    # Arrange
    value = raw_value

    # Act
    value_object = factory(value)

    # Assert
    assert value_object.value == expected_value


@pytest.mark.parametrize(
    ("status", "expected_value"),
    [
        (QueueStatus.PENDING, "pending"),
        (QueueStatus.PROCESSING, "processing"),
        (QueueStatus.COMPLETED, "completed"),
        (QueueStatus.FAILED, "failed"),
    ],
)
def test_queue_status_accepts_supported_values(
    status: QueueStatus,
    expected_value: str,
) -> None:
    # Act
    value_object = QueueStatus(expected_value)

    # Assert
    assert value_object is status
    assert value_object.value == expected_value


@pytest.mark.parametrize(
    ("factory", "invalid_value", "expected_message"),
    [
        (EmailRequestId, "", "Email request id cannot be empty."),
        (EmailFilename, "", "Email filename cannot be empty."),
        (TopicName, "", "Topic name cannot be empty."),
    ],
)
def test_string_email_value_objects_reject_empty_values(
    factory,
    invalid_value: str,
    expected_message: str,
) -> None:
    # Arrange
    value = invalid_value

    # Act / Assert
    with pytest.raises(InvalidDomainException, match=expected_message):
        factory(value)


@pytest.mark.parametrize(
    ("factory", "invalid_value", "expected_message"),
    [
        (EmailRequestId, " req-123", "Email request id must be trimmed."),
        (EmailFilename, " email.txt", "Email filename must be trimmed."),
        (TopicName, " email-productivity.requests", "Topic name must be trimmed."),
        (EmailText, " hello", "Email text must be normalized."),
    ],
)
def test_string_email_value_objects_reject_untrimmed_values(
    factory,
    invalid_value: str,
    expected_message: str,
) -> None:
    # Arrange
    value = invalid_value

    # Act / Assert
    with pytest.raises(InvalidDomainException, match=expected_message):
        factory(value)


def test_queue_status_rejects_unknown_values() -> None:
    with pytest.raises(ValueError):
        QueueStatus("queued")


@pytest.mark.parametrize(
    ("category", "expected_value"),
    [
        (ProductiveCategory.MEETING, "meeting"),
        (ProductiveCategory.TASK, "task"),
        (ProductiveCategory.FOLLOW_UP, "follow_up"),
        (ProductiveCategory.PROJECT, "project"),
        (ProductiveCategory.REQUEST, "request"),
        (ProductiveCategory.FINANCE, "finance"),
        (ProductiveCategory.HIRING, "hiring"),
        (ProductiveCategory.SUPPORT, "support"),
        (ProductiveCategory.ADMINISTRATIVE, "administrative"),
    ],
)
def test_productive_category_accepts_supported_values(
    category: ProductiveCategory,
    expected_value: str,
) -> None:
    value_object = ProductiveCategory(expected_value)

    assert value_object is category
    assert value_object.value == expected_value


@pytest.mark.parametrize(
    ("category", "expected_value"),
    [
        (NonProductiveCategory.GREETING, "greeting"),
        (NonProductiveCategory.GRATITUDE, "gratitude"),
        (NonProductiveCategory.CELEBRATION, "celebration"),
        (NonProductiveCategory.SOCIAL, "social"),
        (NonProductiveCategory.MARKETING, "marketing"),
        (NonProductiveCategory.SPAM, "spam"),
    ],
)
def test_non_productive_category_accepts_supported_values(
    category: NonProductiveCategory,
    expected_value: str,
) -> None:
    value_object = NonProductiveCategory(expected_value)

    assert value_object is category
    assert value_object.value == expected_value


def test_productive_category_rejects_unknown_values() -> None:
    with pytest.raises(ValueError):
        ProductiveCategory("other")


def test_non_productive_category_rejects_unknown_values() -> None:
    with pytest.raises(ValueError):
        NonProductiveCategory("other")


@pytest.mark.parametrize(
    ("raw_value", "expected_category"),
    [
        ("meeting", ProductiveCategory.MEETING),
        ("gratitude", NonProductiveCategory.GRATITUDE),
        ("spam", NonProductiveCategory.SPAM),
    ],
)
def test_parse_email_category_resolves_both_groups(
    raw_value: str,
    expected_category: EmailCategory,
) -> None:
    assert parse_email_category(raw_value) is expected_category


def test_normalize_email_text_normalizes_whitespace_and_linebreaks() -> None:
    # Arrange
    value = "  Hello,\r\n\r\n\tthis   is   a   test.  \rSecond\tline \r\n\r\n\r\n Regards  "

    # Act
    normalized_text = normalize_email_text(value)

    # Assert
    assert normalized_text == "Hello,\n\nthis is a test.\nSecond line\n\nRegards"


def test_normalize_email_text_accepts_whitespace_only_input_as_empty_string() -> None:
    # Arrange
    value = " \r\n\t  "

    # Act
    normalized_text = normalize_email_text(value)

    # Assert
    assert normalized_text == ""


def test_character_count_rejects_negative_values() -> None:
    # Arrange
    value = -1

    # Act / Assert
    with pytest.raises(ValueError, match="Character count cannot be negative."):
        CharacterCount(value)


def test_character_count_accepts_valid_values() -> None:
    # Arrange
    value = 42

    # Act
    character_count = CharacterCount(value)

    # Assert
    assert character_count.value == 42
