import re
from dataclasses import dataclass

from app.domain.exceptions import InvalidDomainException

LINEBREAK_PATTERN = re.compile(r"\r\n?|\n")
HORIZONTAL_WHITESPACE_PATTERN = re.compile(r"[^\S\n]+")
EXCESSIVE_BLANK_LINES_PATTERN = re.compile(r"\n{3,}")


def normalize_email_text(value: str) -> str:
    normalized = value.replace("\u00a0", " ")
    normalized = LINEBREAK_PATTERN.sub("\n", normalized)
    normalized_lines = [
        HORIZONTAL_WHITESPACE_PATTERN.sub(" ", line).strip()
        for line in normalized.split("\n")
    ]
    normalized = "\n".join(normalized_lines).strip()
    return EXCESSIVE_BLANK_LINES_PATTERN.sub("\n\n", normalized)


@dataclass(frozen=True, slots=True, init=False)
class EmailText:
    value: str

    def __init__(self, value: str) -> None:
        if not isinstance(value, str):
            raise TypeError("Email text must be a string.")

        if value != normalize_email_text(value):
            raise InvalidDomainException("Email text must be normalized.")

        object.__setattr__(self, "value", value)

    def __str__(self) -> str:
        return self.value
