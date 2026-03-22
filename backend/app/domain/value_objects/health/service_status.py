from dataclasses import dataclass

from app.domain.exceptions import InvalidDomainException


@dataclass(frozen=True, slots=True, init=False)
class ServiceStatus:
    value: str

    def __init__(self, value: str) -> None:
        if not isinstance(value, str):
            raise TypeError("Service status must be a string.")

        if value != value.strip():
            raise InvalidDomainException("Service status must be trimmed.")

        if value == "":
            raise InvalidDomainException("Service status cannot be empty.")

        object.__setattr__(self, "value", value)

    def __str__(self) -> str:
        return self.value
