from collections import defaultdict

from fastapi import WebSocket


class RequestStreamHub:
    def __init__(self) -> None:
        self._connections: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, request_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections[request_id].add(websocket)

    def disconnect(self, request_id: str, websocket: WebSocket) -> None:
        connections = self._connections.get(request_id)

        if not connections:
            return

        connections.discard(websocket)

        if not connections:
            self._connections.pop(request_id, None)

    async def broadcast(self, request_id: str, payload: dict[str, object | None]) -> None:
        for websocket in tuple(self._connections.get(request_id, ())):
            try:
                await websocket.send_json(payload)
            except Exception:
                self.disconnect(request_id, websocket)
