from dataclasses import dataclass


@dataclass(frozen=True, slots=True, init=False)
class CharacterCount:
    value: int

    def __init__(self, value: int) -> None:
        if not isinstance(value, int):
            raise TypeError("Character count must be an integer.")

        if value < 0:
            raise ValueError("Character count cannot be negative.")

        object.__setattr__(self, "value", value)

    def __int__(self) -> int:
        return self.value
