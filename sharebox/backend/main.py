"""
ShareBox — Campus-Local File Sharing Server (FastAPI + WebSockets)
"""

import asyncio
import os
import shutil
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional, List, Dict, Any

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File, Form, HTTPException, BackgroundTasks, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import (
    HOST, PORT, UPLOAD_DIR, FRONTEND_DIR,
    HEARTBEAT_TIMEOUT_SECONDS, DEVICE_CLEANUP_INTERVAL_SECONDS, CHUNK_SIZE
)
from .models import (
    DeviceRegisterRequest, DeviceResponse, DeviceHeartbeatRequest,
    TransferRequestModel, TransferResponseModel, TransferActionRequest,
    TransferStatus, NetworkInfoResponse
)
from .network_utils import get_network_info, get_local_ip
from .device_manager import device_manager
from .transfer_manager import transfer_manager
from .websocket_manager import ws_manager


# ==========================================================================
# BACKGROUND LIFECYCLE & CLEANUP
# ==========================================================================
async def periodic_cleanup():
    """Background task to remove stale devices and expired uploads."""
    while True:
        try:
            await asyncio.sleep(DEVICE_CLEANUP_INTERVAL_SECONDS)
            stale_ids = device_manager.cleanup_stale_devices(HEARTBEAT_TIMEOUT_SECONDS)
            if stale_ids:
                await ws_manager.broadcast_device_list()
        except asyncio.CancelledError:
            break
        except Exception as e:
            print(f"[Cleanup Error] {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown banner & workers."""
    local_ip = get_local_ip()
    
    # Startup logging banner (ASCII-safe for Windows cp1252 consoles)
    print("\n" + "=" * 65)
    print(" [ShareBox] CAMPUS-LOCAL FILE SHARING SERVER")
    print("=" * 65)
    print(f" * Local Access:      http://localhost:{PORT}")
    print(f" * Campus Wi-Fi URL:  http://{local_ip}:{PORT}")
    print(" * Status:            LAN Coordination Active - No Internet Required")
    print(f" * Upload Buffer:     {UPLOAD_DIR}")
    print("=" * 65 + "\n")

    # Start background cleanup worker
    cleanup_task = asyncio.create_task(periodic_cleanup())

    yield

    # Shutdown
    cleanup_task.cancel()
    print("\n[ShareBox] Server Stopped.")


# ==========================================================================
# FASTAPI APP INITIALIZATION
# ==========================================================================
app = FastAPI(
    title="ShareBox Campus API",
    description="Local-network file sharing coordination and signaling server",
    version="1.0.0",
    lifespan=lifespan
)

# CORS: Allow all local network origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================================================
# 1. NETWORK INFORMATION API
# ==========================================================================
@app.get("/api/network", response_model=NetworkInfoResponse)
async def api_get_network_info():
    """Returns local machine network details and active device counts."""
    info = get_network_info(PORT)
    info["active_devices_count"] = len(device_manager.list_active_devices())
    return NetworkInfoResponse(**info)


# ==========================================================================
# 2. DEVICE DISCOVERY APIS
# ==========================================================================
@app.post("/api/devices/register", response_model=DeviceResponse)
async def api_register_device(request: DeviceRegisterRequest, req: Request):
    """Registers a client browser device on the campus network."""
    client_ip = req.client.host if req.client else "127.0.0.1"
    # Resolve local hostname if loopback
    if client_ip in ("127.0.0.1", "localhost", "::1"):
        client_ip = get_local_ip()

    device = device_manager.register_device(request, client_ip)
    await ws_manager.broadcast_device_list()
    return device


@app.get("/api/devices", response_model=List[DeviceResponse])
async def api_list_devices():
    """Lists all currently active devices on the local network."""
    return device_manager.list_active_devices()


@app.post("/api/devices/{device_id}/heartbeat")
async def api_device_heartbeat(device_id: str):
    """Refreshes active status timestamp for a device."""
    updated = device_manager.update_heartbeat(device_id)
    if not updated:
        raise HTTPException(status_code=404, detail="Device not found")
    return {"success": True, "device_id": device_id}


@app.post("/api/devices/{device_id}/disconnect")
async def api_device_disconnect(device_id: str):
    """Explicitly marks a device as disconnected."""
    device_manager.disconnect_device(device_id)
    await ws_manager.broadcast_device_list()
    return {"success": True, "device_id": device_id}


# ==========================================================================
# 3. TRANSFER MANAGEMENT APIS
# ==========================================================================
@app.post("/api/transfers/request", response_model=TransferResponseModel)
async def api_request_transfer(request: TransferRequestModel):
    """Initiates a transfer session and sends an incoming prompt to receiver."""
    sender = device_manager.get_device(request.sender_id)
    receiver = device_manager.get_device(request.receiver_id)

    if not sender or not receiver:
        raise HTTPException(status_code=404, detail="Sender or receiver device not found")

    tx = transfer_manager.create_transfer(request, sender.name, receiver.name)

    # Notify receiver via WebSocket
    await ws_manager.send_to_device(request.receiver_id, {
        "type": "transfer_request",
        "transfer_id": tx.transfer_id,
        "sender_id": tx.sender_id,
        "sender_name": tx.sender_name,
        "filename": tx.filename,
        "file_size": tx.file_size,
        "file_type": request.file_type
    })

    return tx


@app.post("/api/transfers/{transfer_id}/accept")
async def api_accept_transfer(transfer_id: str, action: TransferActionRequest):
    """Receiver accepts incoming transfer."""
    tx = transfer_manager.get_transfer(transfer_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Transfer not found")

    transfer_manager.update_status(transfer_id, TransferStatus.ACCEPTED)

    # Notify sender that receiver accepted
    await ws_manager.send_to_device(tx["sender_id"], {
        "type": "transfer_accepted",
        "transfer_id": transfer_id,
        "receiver_id": action.device_id
    })

    return {"success": True, "status": TransferStatus.ACCEPTED.value}


@app.post("/api/transfers/{transfer_id}/reject")
async def api_reject_transfer(transfer_id: str, action: TransferActionRequest):
    """Receiver rejects incoming transfer."""
    tx = transfer_manager.get_transfer(transfer_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Transfer not found")

    transfer_manager.update_status(transfer_id, TransferStatus.REJECTED)

    # Notify sender
    await ws_manager.send_to_device(tx["sender_id"], {
        "type": "transfer_rejected",
        "transfer_id": transfer_id,
        "receiver_id": action.device_id,
        "reason": action.reason or "Declined by recipient"
    })

    return {"success": True, "status": TransferStatus.REJECTED.value}


@app.post("/api/transfers/{transfer_id}/cancel")
async def api_cancel_transfer(transfer_id: str, action: TransferActionRequest):
    """Either party cancels an active transfer."""
    tx = transfer_manager.get_transfer(transfer_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Transfer not found")

    transfer_manager.update_status(transfer_id, TransferStatus.CANCELLED)
    transfer_manager.delete_transfer_file(transfer_id)

    # Notify both sides
    for peer_id in (tx["sender_id"], tx["receiver_id"]):
        await ws_manager.send_to_device(peer_id, {
            "type": "transfer_cancelled",
            "transfer_id": transfer_id,
            "cancelled_by": action.device_id
        })

    return {"success": True, "status": TransferStatus.CANCELLED.value}


@app.get("/api/transfers", response_model=List[TransferResponseModel])
async def api_list_transfers():
    """Lists recent transfer sessions."""
    return transfer_manager.list_transfers()


# ==========================================================================
# 4. FILE UPLOAD & STREAMING APIS
# ==========================================================================
@app.post("/api/upload")
async def api_upload_file(
    file: UploadFile = File(...),
    transfer_id: str = Form(...),
    sender_id: str = Form(...),
    receiver_id: str = Form(...)
):
    """
    Streaming file upload endpoint.
    Saves file chunks to disk without loading entire payload into RAM.
    """
    tx = transfer_manager.get_transfer(transfer_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Invalid transfer session")

    # Sanitize filename to prevent directory traversal
    safe_filename = os.path.basename(file.filename or "uploaded_file")
    dest_path = UPLOAD_DIR / f"{transfer_id}_{safe_filename}"

    transfer_manager.update_status(transfer_id, TransferStatus.TRANSFERRING)

    total_bytes = 0
    start_time = time.time()

    # Stream chunks to disk
    with open(dest_path, "wb") as f_out:
        while True:
            chunk = await file.read(CHUNK_SIZE)
            if not chunk:
                break
            f_out.write(chunk)
            total_bytes += len(chunk)

            # Update progress
            if tx.get("file_size", 0) > 0:
                pct = min(99, int((total_bytes / tx["file_size"]) * 100))
                elapsed = max(0.1, time.time() - start_time)
                speed_mb = (total_bytes / (1024 * 1024)) / elapsed
                speed_str = f"{speed_mb:.1f} MB/s"
                transfer_manager.update_progress(transfer_id, pct, speed_str)

                # Send progress to receiver
                await ws_manager.send_to_device(receiver_id, {
                    "type": "transfer_progress",
                    "transfer_id": transfer_id,
                    "progress": pct,
                    "speed": speed_str
                })

    transfer_manager.set_file_path(transfer_id, str(dest_path))
    transfer_manager.update_status(transfer_id, TransferStatus.COMPLETED)
    transfer_manager.update_progress(transfer_id, 100, f"{speed_mb:.1f} MB/s")

    # Notify receiver that file is ready for download
    await ws_manager.send_to_device(receiver_id, {
        "type": "transfer_complete",
        "transfer_id": transfer_id,
        "filename": safe_filename,
        "file_size": total_bytes,
        "download_url": f"/api/download/{transfer_id}"
    })

    return {
        "success": True,
        "transfer_id": transfer_id,
        "filename": safe_filename,
        "size": total_bytes
    }


@app.get("/api/download/{transfer_id}")
async def api_download_file(transfer_id: str, background_tasks: BackgroundTasks):
    """
    Allows recipient device to download the completed transferred file.
    """
    tx = transfer_manager.get_transfer(transfer_id)
    if not tx or not tx.get("file_path"):
        raise HTTPException(status_code=404, detail="File not found or transfer expired")

    file_path = Path(tx["file_path"])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File no longer available on disk")

    return FileResponse(
        path=file_path,
        filename=tx["filename"],
        media_type="application/octet-stream"
    )


# ==========================================================================
# 5. WEBSOCKET REAL-TIME ENDPOINT
# ==========================================================================
@app.websocket("/ws/{device_id}")
async def websocket_endpoint(websocket: WebSocket, device_id: str):
    """WebSocket connection endpoint for real-time notifications and signaling."""
    await ws_manager.connect(device_id, websocket)

    try:
        while True:
            data_text = await websocket.receive_text()
            try:
                msg = websocket.json() if hasattr(websocket, 'json') else {}
            except Exception:
                import json
                msg = json.loads(data_text)

            msg_type = msg.get("type")

            # Heartbeat ping
            if msg_type == "heartbeat":
                device_manager.update_heartbeat(device_id)

            # WebRTC Signaling Relay (offer, answer, ice_candidate)
            elif msg_type in ("offer", "answer", "ice_candidate", "peer_connected"):
                target_id = msg.get("target_device_id")
                if target_id:
                    await ws_manager.relay_signaling(
                        message_type=msg_type,
                        data=msg.get("data", {}),
                        sender_id=device_id,
                        target_id=target_id
                    )

            # Client-reported transfer progress
            elif msg_type == "transfer_progress":
                target_id = msg.get("target_device_id")
                if target_id:
                    await ws_manager.send_to_device(target_id, msg)

    except WebSocketDisconnect:
        await ws_manager.disconnect(device_id)
    except Exception as e:
        print(f"[WebSocket Exception {device_id}] {e}")
        await ws_manager.disconnect(device_id)


# ==========================================================================
# 6. STATIC FRONTEND SERVING
# ==========================================================================
if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")


# ==========================================================================
# DIRECT ENTRYPOINT
# ==========================================================================
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=HOST, port=PORT, reload=True)
