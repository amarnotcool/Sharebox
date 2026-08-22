"""
ShareBox Data Models and Schemas (Pydantic & Enums)
"""

from enum import Enum
from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field
import time


class DeviceType(str, Enum):
    LAPTOP = "laptop"
    PHONE = "phone"
    TABLET = "tablet"
    LAB_PC = "lab-pc"
    OTHER = "other"


class TransferStatus(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    CONNECTING = "connecting"
    TRANSFERRING = "transferring"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


# ==========================================================================
# DEVICE MODELS
# ==========================================================================
class DeviceRegisterRequest(BaseModel):
    name: str = Field(..., description="Human-readable device name e.g. Dev's Laptop")
    type: DeviceType = Field(default=DeviceType.LAPTOP, description="Device classification")
    os: Optional[str] = Field(default="Unknown OS", description="Operating system")
    room_code: Optional[str] = Field(default="SBX-4821", description="Campus room/pairing code")
    device_id: Optional[str] = Field(default=None, description="Existing device ID if reconnecting")


class DeviceResponse(BaseModel):
    id: str
    name: str
    type: str
    os: str
    ip: str
    room_code: str
    is_online: bool = True
    last_seen: float = Field(default_factory=time.time)
    signal: int = 95


class DeviceHeartbeatRequest(BaseModel):
    device_id: str


# ==========================================================================
# TRANSFER MODELS
# ==========================================================================
class TransferRequestModel(BaseModel):
    sender_id: str
    receiver_id: str
    filename: str
    file_size: int
    file_type: Optional[str] = "file"


class TransferResponseModel(BaseModel):
    transfer_id: str
    sender_id: str
    sender_name: str
    receiver_id: str
    receiver_name: str
    filename: str
    file_size: int
    status: str
    progress: int = 0
    speed: Optional[str] = "0 MB/s"
    created_at: float = Field(default_factory=time.time)
    download_url: Optional[str] = None


class TransferActionRequest(BaseModel):
    device_id: str
    reason: Optional[str] = None


# ==========================================================================
# WEBSOCKET & NETWORK MODELS
# ==========================================================================
class WSMessage(BaseModel):
    type: str
    data: Optional[Dict[str, Any]] = None
    target_device_id: Optional[str] = None
    sender_device_id: Optional[str] = None


class NetworkInfoResponse(BaseModel):
    hostname: str
    local_ip: str
    port: int
    local_url: str
    network_url: str
    network_available: bool
    internet_required: bool = False
    active_devices_count: int = 0
