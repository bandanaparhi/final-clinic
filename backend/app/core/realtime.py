import asyncio
import json
import logging
from typing import Set, Dict, Any, Optional
from fastapi import WebSocket, WebSocketDisconnect

logger = logging.getLogger("clinic.realtime")

class RealtimeManager:
    def __init__(self):
        self.active_websockets: Set[WebSocket] = set()
        self.sse_queues: Set[asyncio.Queue] = set()
        self.main_loop: Optional[asyncio.AbstractEventLoop] = None

    def set_loop(self, loop: asyncio.AbstractEventLoop):
        self.main_loop = loop

    async def connect_ws(self, websocket: WebSocket):
        await websocket.accept()
        self.active_websockets.add(websocket)
        logger.info(f"WebSocket client connected. Active: {len(self.active_websockets)}")

    def disconnect_ws(self, websocket: WebSocket):
        self.active_websockets.discard(websocket)
        logger.info(f"WebSocket client disconnected. Active: {len(self.active_websockets)}")

    def connect_sse(self) -> asyncio.Queue:
        q = asyncio.Queue()
        self.sse_queues.add(q)
        return q

    def disconnect_sse(self, q: asyncio.Queue):
        self.sse_queues.discard(q)

    async def broadcast(self, event_type: str, data: Dict[str, Any]):
        payload = json.dumps({
            "type": event_type,
            "data": data,
        })
        
        # 1. WebSockets
        dead_ws = set()
        for ws in list(self.active_websockets):
            try:
                await ws.send_text(payload)
            except Exception:
                dead_ws.add(ws)
        self.active_websockets.difference_update(dead_ws)

        # 2. Server-Sent Events queues
        dead_sse = set()
        for q in list(self.sse_queues):
            try:
                q.put_nowait(payload)
            except Exception:
                dead_sse.add(q)
        self.sse_queues.difference_update(dead_sse)

    def broadcast_sync(self, event_type: str, data: Dict[str, Any]):
        """
        Thread-safe broadcast invocation called from synchronous database endpoints.
        """
        try:
            loop = self.main_loop
            if loop and loop.is_running():
                asyncio.run_coroutine_threadsafe(self.broadcast(event_type, data), loop)
            else:
                try:
                    cur_loop = asyncio.get_running_loop()
                    cur_loop.create_task(self.broadcast(event_type, data))
                except RuntimeError:
                    pass
        except Exception as e:
            logger.warning(f"Could not broadcast realtime event: {e}")

realtime_manager = RealtimeManager()

