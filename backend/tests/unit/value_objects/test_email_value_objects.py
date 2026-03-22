import pytest

from app.domain import (
    CharacterCount,
    EmailFilename,
    EmailRequestId,
    EmailText,
    InvalidDomainException,
    QueueStatus,
    TopicName,
)


@pytest.mark.parametrize(
    ("factory", "raw_value", "expected_value"),
    [
        (EmailRequestId, "req-123", "req-123"),
        (EmailFilename, "email.txt", "email.txt"),
        (TopicName, "email-productivity.requests", "email-productivity.requests"),
        (QueueStatus, "queued", "queued"),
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
    ("factory", "invalid_value", "expected_message"),
    [
        (EmailRequestId, "", "Email request id cannot be empty."),
        (EmailFilename, "", "Email filename cannot be empty."),
        (TopicName, "", "Topic name cannot be empty."),
        (QueueStatus, "", "Queue status cannot be empty."),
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
        (QueueStatus, " queued", "Queue status must be trimmed."),
        (EmailText, " hello", "Email text must be trimmed."),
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
