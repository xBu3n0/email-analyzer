from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Enum, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.domain import EmailSourceType, ProductiveCategory, QueueStatus


class Base(DeclarativeBase):
    pass


def _enum_values(enum_class: type[object]) -> list[str]:
    return [member.value for member in enum_class]


class EmailRequestRecordModel(Base):
    __tablename__ = "email_requests_records"

    request_id: Mapped[str] = mapped_column(String(255), primary_key=True)
    email_content: Mapped[str] = mapped_column(Text, nullable=False)
    source_type: Mapped[EmailSourceType] = mapped_column(
        Enum(
            EmailSourceType,
            native_enum=False,
            values_callable=_enum_values,
            validate_strings=True,
        ),
        nullable=False,
    )
    filename: Mapped[str | None] = mapped_column(String(512), nullable=True)
    character_count: Mapped[int] = mapped_column(Integer, nullable=False)
    topic: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[QueueStatus] = mapped_column(
        Enum(
            QueueStatus,
            native_enum=False,
            values_callable=_enum_values,
            validate_strings=True,
        ),
        nullable=False,
    )
    internal_prediction: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    gpt_prediction: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    productive_category: Mapped[ProductiveCategory | None] = mapped_column(
        Enum(
            ProductiveCategory,
            native_enum=False,
            values_callable=_enum_values,
            validate_strings=True,
        ),
        nullable=True,
    )
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    suggested_response: Mapped[str | None] = mapped_column(Text, nullable=True)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
