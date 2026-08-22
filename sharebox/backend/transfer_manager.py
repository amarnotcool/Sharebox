"""
Transfer Session Lifecycle and File State Manager
"""

import os
import time
import uuid
from pathlib import Path
from typing import Dict, List, Optional, Any
from .models import TransferRequestModel, TransferResponseModel, TransferStatus


class TransferManager:
    """Manages file transfer requests, statuses, and file locations."""

    def __init__(self):
        self._transfers: Dict[str, Dict[str, Any]] = {}

    def create_transfer(
        self,
        request: TransferRequestModel,
        sender_name: str,
        receiver_name: str
    ) -> TransferResponseModel:
        """Initializes a new transfer request session."""
        transfer_id = f"tx_{uuid.uuid4().hex[:10]}"
        now = time.time()

        transfer_data = {
            "transfer_id": transfer_id,
            "sender_id": request.sender_id,
            "sender_name": sender_name,
            "receiver_id": request.receiver_id,
            "receiver_name": receiver_name,
            "filename": request.filename,
            "file_size": request.file_size,
            "file_type": request.file_type or "file",
            "status": TransferStatus.PENDING.value,
            "progress": 0,
            "speed": "0 MB/s",
            "created_at": now,
            "file_path": None,
            "download_url": f"/api/download/{transfer_id}"
        }

        self._transfers[transfer_id] = transfer_data
        return TransferResponseModel(**transfer_data)

    def get_transfer(self, transfer_id: str) -> Optional[Dict[str, Any]]:
        """Retrieves raw transfer record by ID."""
        return self._transfers.get(transfer_id)

    def get_transfer_model(self, transfer_id: str) -> Optional[TransferResponseModel]:
        """Retrieves TransferResponseModel by ID."""
        data = self._transfers.get(transfer_id)
        if data:
            return TransferResponseModel(**data)
        return None

    def update_status(self, transfer_id: str, status: TransferStatus) -> bool:
        """Updates transfer status."""
        if transfer_id in self._transfers:
            self._transfers[transfer_id]["status"] = status.value
            return True
        return False

    def update_progress(self, transfer_id: str, progress: int, speed: str = "") -> bool:
        """Updates transfer progress percentage and speed."""
        if transfer_id in self._transfers:
            self._transfers[transfer_id]["progress"] = progress
            if speed:
                self._transfers[transfer_id]["speed"] = speed
            return True
        return False

    def set_file_path(self, transfer_id: str, file_path: str) -> bool:
        """Associates a stored uploaded file path with the transfer."""
        if transfer_id in self._transfers:
            self._transfers[transfer_id]["file_path"] = file_path
            return True
        return False

    def list_transfers(self, limit: int = 50) -> List[TransferResponseModel]:
        """Returns recent transfers ordered by timestamp."""
        sorted_txs = sorted(
            self._transfers.values(),
            key=lambda x: x.get("created_at", 0),
            reverse=True
        )
        return [TransferResponseModel(**tx) for tx in sorted_txs[:limit]]

    def delete_transfer_file(self, transfer_id: str) -> bool:
        """Cleans up the temporary upload file for a transfer."""
        tx = self._transfers.get(transfer_id)
        if tx and tx.get("file_path"):
            path = Path(tx["file_path"])
            if path.exists():
                try:
                    os.remove(path)
                    tx["file_path"] = None
                    return True
                except Exception:
                    pass
        return False


# Global Singleton Instance
transfer_manager = TransferManager()
