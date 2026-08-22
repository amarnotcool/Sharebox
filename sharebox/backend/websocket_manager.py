"""
WebSocket Connection Manager and Signaling Relay
"""

import json
from typing import Dict, Optional, Any
from fastapi import WebSocket
from .device_manager import device_manager


class WebSocketManager:
    """Manages real-time WebSockets and WebRTC signaling across connected campus devices."""

    def __init__(self):
        self._connections: Dict[str, WebSocket] = {}

    async def connect(self, device_id: str, websocket: WebSocket):
        """Registers an active WebSocket connection for a device."""
        await websocket.accept()
        self._connections[device_id] = websocket
        device_manager.update_heartbeat(device_id)
        # Broadcast updated device list to all connected peers
        await self.broadcast_device_list()

    async def disconnect(self, device_id: str):
        """Handles device WebSocket disconnection."""
        if device_id in self._connections:
            del self._connections[device_id]
        device_manager.disconnect_device(device_id)
        await self.broadcast_device_list()

    async def send_to_device(self, device_id: str, message: Dict[str, Any]) -> bool:
        """Sends a JSON message payload directly to a specific target device."""
        ws = self._connections.get(device_id)
        if ws:
            try:
                await ws.send_text(json.dumps(message))
                return True
            except Exception:
                await self.disconnect(device_id)
        return False

    async def broadcast(self, message: Dict[str, Any], exclude_id: Optional[str] = None):
        """Broadcasts a JSON message to all connected devices."""
        disconnected = []
        payload = json.dumps(message)

        for dev_id, ws in list(self._connections.items()):
            if exclude_id and dev_id == exclude_id:
                continue
            try:
                await ws.send_text(payload)
            except Exception:
                disconnected.append(dev_id)

        for dev_id in disconnected:
            await self.disconnect(dev_id)

    async def broadcast_device_list(self):
        """Broadcasts the current active devices list to all peers."""
        active_devices = [d.model_dump() for d in device_manager.list_active_devices()]
        await self.broadcast({
            "type": "device_list_update",
            "devices": active_devices
        })

    async def relay_signaling(self, message_type: str, data: Dict[str, Any], sender_id: str, target_id: str) -> bool:
        """Relays WebRTC peer-to-peer signaling messages (offer, answer, ICE candidates)."""
        return await self.send_to_device(target_id, {
            "type": message_type,
            "sender_id": sender_id,
            "data": data
        })


# Global Singleton Instance
ws_manager = WebSocketManager()
