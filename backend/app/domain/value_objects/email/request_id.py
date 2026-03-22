from dataclasses import dataclass

from app.domain.exceptions import InvalidDomainException


@dataclass(frozen=True, slots=True, init=False)
class EmailRequestId:
    value: str

    def __init__(self, value: str) -> None:
        if not isinstance(value, str):
            raise TypeError("Email request id must be a string.")

        if value != value.strip():
            raise InvalidDomainException("Email request id must be trimmed.")

        if value == "":
            raise InvalidDomainException("Email request id cannot be empty.")

        object.__setattr__(self, "value", value)

    def __str__(self) -> str:
        return self.value
