import pytest

from app.domain import ServiceStatus


@pytest.mark.parametrize(
    ("status", "expected_value"),
    [
        (ServiceStatus.OK, "ok"),
    ],
)
def test_health_value_objects_accept_valid_values(
    status: ServiceStatus,
    expected_value: str,
) -> None:
    # Act
    value_object = ServiceStatus(expected_value)

    # Assert
    assert value_object is status
    assert value_object.value == expected_value


def test_health_value_objects_reject_unknown_values() -> None:
    with pytest.raises(ValueError):
        ServiceStatus("running")
