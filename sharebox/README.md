# ShareBox — Campus-Local File Sharing Platform

> **Share Anything. Locally. Instantly.**  
> Ultra-fast, zero-cloud file sharing designed for college campuses, dorms, and computer labs.

---

## 🚀 Overview

**ShareBox** enables devices connected to the **same Wi-Fi network or mobile hotspot** to discover each other, stage files, and transfer videos, documents, archives, and folders at high local-network speeds without requiring internet access or app installation.

### Key Highlights
- **Zero Cloud & Zero Internet:** All discovery, signaling, and data transfer stay 100% on the local subnet.
- **FastAPI + WebSockets Backend:** Lightweight Python server acting as the LAN coordination and signaling engine.
- **Streaming Multi-Part Transfers:** High-speed streaming uploads and downloads that don't load entire large files into server RAM.
- **WebRTC Signaling Ready:** Complete WebSocket relay architecture (`offer`, `answer`, `ice_candidate`) ready for direct peer-to-peer data channels.
- **Pure HTML5 / CSS3 / Vanilla JS Frontend:** Glassmorphic dark/light UI with real-time speed gauges, chunk visualizer, and Canvas QR pairing.

---

## 📂 Project Structure

```text
sharebox/
│
├── frontend/                   # Static Frontend Application
│   ├── index.html              # Main Dashboard (Radar, Dropzone, Staging, Modals)
│   ├── style.css               # Glassmorphic CSS design system
│   ├── script.js               # Connected Vanilla JS Engine (WebSocket + REST)
│   ├── assets/
│   │   └── logo.svg            # Vector brand logo
│   └── pages/
│       ├── transfer.html       # Transfer Hub monitor & logs
│       └── settings.html       # Campus settings & diagnostics
│
├── backend/                    # FastAPI Python Backend
│   ├── main.py                 # Server entry point, REST APIs, WebSockets & static mount
│   ├── config.py               # Network config, limits, paths & timeouts
│   ├── models.py               # Pydantic schemas & enums
│   ├── websocket_manager.py    # Real-time WebSocket connection pool & signaling relay
│   ├── device_manager.py       # In-memory device registry & heartbeat lifecycle
│   ├── transfer_manager.py     # Transfer state management & progress tracking
│   ├── network_utils.py        # Local IP discovery & network interface helpers
│   └── requirements.txt        # Backend dependencies
│
├── uploads/                    # Temporary streaming transfer directory
├── shared/                     # Shared folder for local persistence
└── README.md                   # Project documentation
```

---

## 🛠️ Installation & Setup

### Prerequisites
- Python 3.11+
- Modern Web Browser (Chrome, Firefox, Safari, Edge)

### Quick Start

1. **Navigate to the backend directory**:
   ```bash
   cd backend
   ```

2. **Create and activate a virtual environment**:
   - **Windows (Command Prompt / PowerShell)**:
     ```bash
     python -m venv venv
     venv\Scripts\activate
     ```
   - **macOS / Linux**:
     ```bash
     python3 -m venv venv
     source venv/bin/activate
     ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Start the ShareBox server**:
   ```bash
   python main.py
   ```

---

## 🌐 Accessing ShareBox

When the server starts, it prints your local and Wi-Fi access URLs:

```text
=================================================================
 🚀 SHAREBOX — CAMPUS-LOCAL FILE SHARING SERVER
=================================================================
 💻 Local Access:      http://localhost:8000
 📱 Campus Wi-Fi URL:  http://192.168.1.24:8000
 🌐 Status:            LAN Coordination Active • No Internet Required
 📂 Upload Buffer:     c:\...\sharebox\uploads
=================================================================
```

### Multi-Device Testing on Campus Wi-Fi
1. Ensure your laptop and other devices (phones, tablets, other laptops) are connected to the **same Wi-Fi network or mobile hotspot**.
2. Open `http://<your-laptop-ip>:8000` (e.g. `http://192.168.1.24:8000`) on your phone or peer laptop.
3. Both devices will automatically discover each other in the **"Nearby Devices"** radar list.
4. Drag or select a file to send — the receiver will see an instant prompt to accept and download the file.

---

## 📡 REST & WebSocket API Reference

### Network & Devices
| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/network` | `GET` | Returns machine hostname, local IP, and LAN status |
| `/api/devices/register` | `POST` | Registers a browser device on the network |
| `/api/devices` | `GET` | Lists all currently online devices |
| `/api/devices/{id}/heartbeat` | `POST` | Refreshes device active heartbeat |
| `/api/devices/{id}/disconnect`| `POST` | Explicitly disconnects a device |

### File Transfers
| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/transfers/request` | `POST` | Initiates a transfer session between peers |
| `/api/transfers/{id}/accept`| `POST` | Receiver accepts the incoming transfer |
| `/api/transfers/{id}/reject`| `POST` | Receiver declines the incoming transfer |
| `/api/transfers/{id}/cancel`| `POST` | Cancels an ongoing transfer |
| `/api/transfers` | `GET` | Returns recent transfer history sessions |
| `/api/upload` | `POST` | Streaming chunked file upload endpoint |
| `/api/download/{id}` | `GET` | Streaming file download endpoint for recipient |

### WebSockets
| Endpoint | Protocol | Description |
| :--- | :--- | :--- |
| `/ws/{device_id}` | `WebSocket` | Real-time discovery updates, transfer prompts, progress, and WebRTC signaling |

---

## 🔒 Security & Privacy
- **Direct Subnet Isolation:** Data never leaves the local Wi-Fi router or hotspot.
- **Path Traversal Protection:** All filenames are sanitized with standard basename extraction.
- **Streaming Chunks:** Memory-efficient stream buffers prevent RAM exhaustion on large files.
- **Heartbeat Expiry:** Stale or disconnected devices are automatically purged.
