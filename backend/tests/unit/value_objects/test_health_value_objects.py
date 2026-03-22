import pytest

from app.domain import InvalidDomainException, ServiceStatus


@pytest.mark.parametrize(
    ("factory", "raw_value", "expected_value"),
    [
        (ServiceStatus, "ok", "ok"),
    ],
)
def test_health_value_objects_accept_valid_values(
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
        (ServiceStatus, "", "Service status cannot be empty."),
    ],
)
def test_health_value_objects_reject_empty_values(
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
        (ServiceStatus, " ok", "Service status must be trimmed."),
    ],
)
def test_health_value_objects_reject_untrimmed_values(
    factory,
    invalid_value: str,
    expected_message: str,
) -> None:
    # Arrange
    value = invalid_value

    # Act / Assert
    with pytest.raises(InvalidDomainException, match=expected_message):
        factory(value)
