"""
Network Utilities for Local IP Discovery and Subnet Detection
"""

import socket
from typing import Dict, Any
from .config import PORT


def get_local_ip() -> str:
    """
    Finds the machine's primary local IP on the current Wi-Fi/Hotspot network.
    Uses a UDP socket to resolve the routing interface without sending packets.
    """
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        # Does not actually establish a connection or send packets
        s.connect(('10.255.255.255', 1))
        local_ip = s.getsockname()[0]
    except Exception:
        try:
            local_ip = socket.gethostbyname(socket.gethostname())
        except Exception:
            local_ip = "127.0.0.1"
    finally:
        s.close()
    
    # If returned loopback, attempt secondary lookup
    if local_ip.startswith("127."):
        try:
            # Check host addresses
            host_ips = socket.gethostbyname_ex(socket.gethostname())[2]
            for ip in host_ips:
                if not ip.startswith("127."):
                    local_ip = ip
                    break
        except Exception:
            pass

    return local_ip


def get_hostname() -> str:
    """Returns the local computer hostname."""
    try:
        return socket.gethostname()
    except Exception:
        return "ShareBox-Host"


def get_network_info(port: int = PORT) -> Dict[str, Any]:
    """Returns comprehensive local network details for ShareBox clients."""
    local_ip = get_local_ip()
    hostname = get_hostname()
    
    return {
        "hostname": hostname,
        "local_ip": local_ip,
        "port": port,
        "local_url": f"http://localhost:{port}",
        "network_url": f"http://{local_ip}:{port}",
        "network_available": local_ip != "127.0.0.1",
        "internet_required": False
    }
