import asyncio
import logging

from app.consumer import run_consumer


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run_consumer())
