from dataclasses import dataclass

from app.domain.exceptions import InvalidDomainException


@dataclass(frozen=True, slots=True, init=False)
class EmailText:
    value: str

    def __init__(self, value: str) -> None:
        if not isinstance(value, str):
            raise TypeError("Email text must be a string.")

        if value != value.strip():
            raise InvalidDomainException("Email text must be trimmed.")

        object.__setattr__(self, "value", value)

    def __str__(self) -> str:
        return self.value
