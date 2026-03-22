from enum import StrEnum


class AnalysisProvider(StrEnum):
    INTERNAL = "internal"
    GPT = "gpt"
    INTERNAL_GPT = "internal+gpt"
