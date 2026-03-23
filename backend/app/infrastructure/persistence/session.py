from __future__ import annotations

from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.infrastructure.persistence.models import Base


class SqlAlchemySessionManager:
    def __init__(self, *, database_url: str) -> None:
        self._engine = create_async_engine(database_url, future=True)
        self._session_factory = async_sessionmaker(
            self._engine,
            expire_on_commit=False,
            class_=AsyncSession,
        )

    async def dispose(self) -> None:
        await self._engine.dispose()

    async def create_schema(self) -> None:
        async with self._engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
            await connection.run_sync(self._ensure_email_request_columns)

    @asynccontextmanager
    async def session(self) -> AsyncIterator[AsyncSession]:
        async with self._session_factory() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    @staticmethod
    def _ensure_email_request_columns(connection) -> None:
        inspector = inspect(connection)

        if "email_requests_records" not in inspector.get_table_names():
            return

        existing_columns = {
            column["name"] for column in inspector.get_columns("email_requests_records")
        }

        if "category" not in existing_columns:
            connection.execute(
                text(
                    "ALTER TABLE email_requests_records "
                    "ADD COLUMN category VARCHAR(128)"
                )
            )

        if "title" not in existing_columns:
            connection.execute(
                text(
                    "ALTER TABLE email_requests_records "
                    "ADD COLUMN title VARCHAR(255)"
                )
            )

        if "productive_category" in existing_columns:
            connection.execute(
                text(
                    "UPDATE email_requests_records "
                    "SET category = productive_category "
                    "WHERE category IS NULL AND productive_category IS NOT NULL"
                )
            )
