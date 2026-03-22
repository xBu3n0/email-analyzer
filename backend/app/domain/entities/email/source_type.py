from enum import StrEnum


class EmailSourceType(StrEnum):
    RAW = "raw"
    TXT = "txt"
    PDF = "pdf"
