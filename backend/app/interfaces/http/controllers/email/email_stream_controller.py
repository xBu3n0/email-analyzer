import asyncio

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status

from app.domain import QueueStatus
from app.infrastructure.realtime import (
    build_error_event,
    build_result_event,
    build_status_event,
)

router = APIRouter(tags=["email-requests"])
STREAM_TIMEOUT_SECONDS = 10


@router.websocket("/ws/{request_id}")
async def stream_email_request(
    request_id: str,
    websocket: WebSocket,
) -> None:
    container = websocket.app.state.container
    await container.request_stream_hub.connect(request_id, websocket)
    timeout_task: asyncio.Task[None] | None = None

    try:
        record = await _load_request_state(container, request_id)

        if record is None:
            await websocket.send_json(
                {
                    "type": "error",
                    "request_id": request_id,
                    "detail": "Email request not found.",
                }
            )
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

        await websocket.send_json(
            build_status_event(
                request_id=request_id,
                status=record.status,
                message="Listening for processor updates.",
            )
        )

        for failure in container.processor_failure_store.list_for_request(request_id):
            await websocket.send_json(
                build_error_event(
                    request_id=request_id,
                    detail=failure.detail,
                    code="processor_failed",
                    processor=failure.processor,
                )
            )

        if record.status is QueueStatus.COMPLETED:
            await websocket.send_json(build_result_event(record))
        elif record.status is not QueueStatus.FAILED:
            timeout_task = asyncio.create_task(
                _enforce_stream_timeout(
                    container=container,
                    request_id=request_id,
                    websocket=websocket,
                )
            )

        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        if timeout_task is not None:
            timeout_task.cancel()
            try:
                await timeout_task
            except asyncio.CancelledError:
                pass
        container.request_stream_hub.disconnect(request_id, websocket)


async def _load_request_state(container, request_id: str):
    record = await container.email_request_repository.get_by_request_id(request_id)

    if record is not None:
        return record

    return container.transient_email_request_store.get(request_id)


async def _enforce_stream_timeout(
    *,
    container,
    request_id: str,
    websocket: WebSocket,
) -> None:
    await asyncio.sleep(STREAM_TIMEOUT_SECONDS)

    record = await _load_request_state(container, request_id)

    if record is not None and record.status is QueueStatus.COMPLETED:
        return

    record = await _mark_failed(container, request_id)
    if record is not None:
        await websocket.send_json(
            build_status_event(
                request_id=request_id,
                status=record.status,
                message="Analysis failed.",
            )
        )

    failures = container.processor_failure_store.list_for_request(request_id)
    if failures:
        detail = " | ".join(failure.detail for failure in failures)
    else:
        detail = "Analysis timed out after 10 seconds without a final result."

    await websocket.send_json(
        build_error_event(
            request_id=request_id,
            detail=detail,
            code="timeout",
        )
    )
    await websocket.close(code=1013)
async def _mark_failed(container, request_id: str):
    record = await container.email_request_repository.mark_failed(request_id=request_id)

    if record is not None:
        return record

    return container.transient_email_request_store.mark_failed(request_id)
