import asyncio
import logging
import os

from app.consumer import run_consumer
from app.settings import configure_runtime


def main() -> None:
    configure_runtime()
    logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"))
    asyncio.run(run_consumer())
