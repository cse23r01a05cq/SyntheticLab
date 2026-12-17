"""System and health response schemas."""

from datetime import datetime
from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Health check payload."""

    status: str
    app_name: str
    version: str
    environment: str
    ai_mode: str
    is_demo_ai_mode: bool
    database_connected: bool
    timestamp: datetime


class SystemInfoResponse(BaseModel):
    """Non-secret runtime information and research disclaimer."""

    app_name: str
    version: str
    llm_provider: str
    llm_model: str
    is_demo_ai_mode: bool
    database_connected: bool
    ai_disclaimer: str
