"""Pytest configuration and isolated MongoDB test database fixtures."""

import os
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from pymongo import MongoClient

# Force isolated test database before importing application settings.
os.environ["MONGODB_DB_NAME"] = "syntheticlab_test"
os.environ["APP_ENV"] = "test"
os.environ["LLM_PROVIDER"] = "demo"

from app.core.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def clean_test_database() -> Generator[None, None, None]:
    """Drop syntheticlab_test database before and after the test session."""
    get_settings.cache_clear()
    settings = get_settings()
    sync_client: MongoClient = MongoClient(settings.MONGODB_URI, serverSelectionTimeoutMS=5000)
    sync_client.drop_database(settings.MONGODB_DB_NAME)
    yield
    sync_client.drop_database(settings.MONGODB_DB_NAME)
    sync_client.close()


@pytest.fixture()
def client() -> Generator[TestClient, None, None]:
    """Yield a TestClient with FastAPI lifespan active."""
    with TestClient(app) as test_client:
        yield test_client
