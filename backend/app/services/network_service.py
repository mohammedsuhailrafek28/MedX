from __future__ import annotations

from backend.app.models.network import NetworkSurface
from backend.app.services.json_store import read_json


def get_network_surface() -> NetworkSurface:
    return NetworkSurface.model_validate(read_json("network.json"))
