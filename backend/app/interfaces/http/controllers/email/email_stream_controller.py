from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status

from app.infrastructure.realtime import build_result_event, build_status_event

router = APIRouter(tags=["email-requests"])


@router.websocket("/ws/{request_id}")
async def stream_email_request(
    request_id: str,
    websocket: WebSocket,
) -> None:
    container = websocket.app.state.container
    await container.request_stream_hub.connect(request_id, websocket)

    try:
        record = await container.email_request_repository.get_by_request_id(request_id)

        if record is None:
            record = container.transient_email_request_store.get(request_id)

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

        if record.status == "completed":
            await websocket.send_json(build_result_event(record))

        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        container.request_stream_hub.disconnect(request_id, websocket)
