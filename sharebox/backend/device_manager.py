"""
Device Discovery and Lifecycle Registry Manager
"""

import time
import uuid
from typing import Dict, List, Optional, Any
from .models import DeviceRegisterRequest, DeviceResponse
from .config import HEARTBEAT_TIMEOUT_SECONDS


class DeviceManager:
    """Manages active devices discovered on the campus Wi-Fi network."""

    def __init__(self):
        self._devices: Dict[str, Dict[str, Any]] = {}

    def register_device(self, request: DeviceRegisterRequest, client_ip: str) -> DeviceResponse:
        """Registers a new or reconnecting device."""
        device_id = request.device_id or f"sbx_{uuid.uuid4().hex[:8]}"
        
        now = time.time()
        device_data = {
            "id": device_id,
            "name": request.name,
            "type": str(request.type.value if hasattr(request.type, 'value') else request.type),
            "os": request.os or "Unknown OS",
            "ip": client_ip,
            "room_code": request.room_code or "SBX-4821",
            "is_online": True,
            "last_seen": now,
            "signal": 95
        }
        
        self._devices[device_id] = device_data
        return DeviceResponse(**device_data)

    def get_device(self, device_id: str) -> Optional[DeviceResponse]:
        """Retrieves device information by ID."""
        data = self._devices.get(device_id)
        if data:
            return DeviceResponse(**data)
        return None

    def list_active_devices(self, exclude_id: Optional[str] = None) -> List[DeviceResponse]:
        """Returns all currently online and active devices on the network."""
        now = time.time()
        active = []
        for dev_id, data in self._devices.items():
            if exclude_id and dev_id == exclude_id:
                continue
            
            # Check timeout
            if data["is_online"] and (now - data["last_seen"] <= HEARTBEAT_TIMEOUT_SECONDS):
                active.append(DeviceResponse(**data))
        return active

    def list_all_devices(self) -> List[DeviceResponse]:
        """Returns all registered devices."""
        return [DeviceResponse(**d) for d in self._devices.values()]

    def update_heartbeat(self, device_id: str) -> bool:
        """Refreshes last_seen timestamp for a device."""
        if device_id in self._devices:
            self._devices[device_id]["last_seen"] = time.time()
            self._devices[device_id]["is_online"] = True
            return True
        return False

    def disconnect_device(self, device_id: str) -> bool:
        """Explicitly marks a device as offline."""
        if device_id in self._devices:
            self._devices[device_id]["is_online"] = False
            return True
        return False

    def cleanup_stale_devices(self, timeout_seconds: int = HEARTBEAT_TIMEOUT_SECONDS) -> List[str]:
        """Marks inactive devices as offline. Returns list of changed device IDs."""
        now = time.time()
        stale_ids = []
        for dev_id, data in self._devices.items():
            if data["is_online"] and (now - data["last_seen"] > timeout_seconds):
                data["is_online"] = False
                stale_ids.append(dev_id)
        return stale_ids


# Global Singleton Instance
device_manager = DeviceManager()
