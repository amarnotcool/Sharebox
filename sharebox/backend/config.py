"""
ShareBox Backend Configuration Settings
"""

import os
from pathlib import Path

# Base Paths
BACKEND_DIR = Path(__file__).resolve().parent
SHAREBOX_ROOT = BACKEND_DIR.parent
WORKSPACE_ROOT = SHAREBOX_ROOT.parent

# Frontend Directory
FRONTEND_DIR = SHAREBOX_ROOT / "frontend"
if not FRONTEND_DIR.exists():
    # Fallback to direct sharebox directory if not nested
    FRONTEND_DIR = SHAREBOX_ROOT

# Uploads & Shared Directories
UPLOAD_DIR = SHAREBOX_ROOT / "uploads"
SHARED_DIR = SHAREBOX_ROOT / "shared"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
SHARED_DIR.mkdir(parents=True, exist_ok=True)

# Server Network Configuration
HOST = os.getenv("SHAREBOX_HOST", "0.0.0.0")
PORT = int(os.getenv("SHAREBOX_PORT", "8000"))

# Transfer & Security Limits
MAX_UPLOAD_SIZE_MB = int(os.getenv("SHAREBOX_MAX_UPLOAD_MB", "5000"))  # 5 GB
CHUNK_SIZE = 1024 * 1024  # 1 MB streaming chunks for low RAM usage

# Lifecycle & Timeouts
HEARTBEAT_TIMEOUT_SECONDS = int(os.getenv("SHAREBOX_HEARTBEAT_TIMEOUT", "30"))
DEVICE_CLEANUP_INTERVAL_SECONDS = 10
TEMP_FILE_EXPIRY_HOURS = 24

# WebRTC & Signaling Configuration
ICE_SERVERS = [
    {"urls": "stun:stun.l.google.com:19302"},
    {"urls": "stun:global.stun.twilio.com:3478"}
]
