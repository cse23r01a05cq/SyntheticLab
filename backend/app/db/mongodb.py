"""Async MongoDB connection manager and index initialization."""

import logging
from typing import Any

from pymongo import ASCENDING, DESCENDING, AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import PyMongoError

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class MongoManager:
    """Manages the shared AsyncMongoClient and database reference."""

    client: AsyncMongoClient[dict[str, Any]] | None = None
    db: AsyncDatabase[dict[str, Any]] | None = None


mongo_manager = MongoManager()


async def connect_to_mongo() -> None:
    """Initialize MongoDB connection and ensure required indexes."""
    settings = get_settings()
    if mongo_manager.client is not None:
        return

    client: AsyncMongoClient[dict[str, Any]] = AsyncMongoClient(
        settings.MONGODB_URI,
        serverSelectionTimeoutMS=5000,
    )
    mongo_manager.client = client
    mongo_manager.db = client[settings.MONGODB_DB_NAME]

    try:
        await mongo_manager.db.command("ping")
        logger.info("Connected to MongoDB database '%s'", settings.MONGODB_DB_NAME)
        await ensure_indexes(mongo_manager.db)
    except PyMongoError as exc:
        logger.warning("MongoDB ping/index initialization failed at startup: %s", exc)


async def close_mongo_connection() -> None:
    """Close MongoDB client cleanly during shutdown."""
    if mongo_manager.client is not None:
        await mongo_manager.client.close()
        mongo_manager.client = None
        mongo_manager.db = None
        logger.info("Closed MongoDB connection")


def get_database() -> AsyncDatabase[dict[str, Any]]:
    """Return the active AsyncDatabase instance, initializing lazily if needed."""
    if mongo_manager.db is None:
        settings = get_settings()
        mongo_manager.client = AsyncMongoClient(
            settings.MONGODB_URI,
            serverSelectionTimeoutMS=5000,
        )
        mongo_manager.db = mongo_manager.client[settings.MONGODB_DB_NAME]
    return mongo_manager.db


async def check_mongo_health() -> bool:
    """Return True if MongoDB responds to ping, False otherwise."""
    try:
        db = get_database()
        await db.command("ping")
        return True
    except PyMongoError:
        return False


async def ensure_indexes(db: AsyncDatabase[dict[str, Any]]) -> None:
    """Create indexes across all SyntheticLab collections."""
    await db["users"].create_index([("email", ASCENDING)], unique=True)

    await db["research_projects"].create_index(
        [("user_id", ASCENDING), ("created_at", DESCENDING)]
    )
    await db["personas"].create_index(
        [("project_id", ASCENDING), ("user_id", ASCENDING)]
    )
    await db["interviews"].create_index(
        [("project_id", ASCENDING), ("user_id", ASCENDING), ("created_at", DESCENDING)]
    )
    await db["interviews"].create_index([("persona_id", ASCENDING)])
    await db["interview_messages"].create_index(
        [("interview_id", ASCENDING), ("created_at", ASCENDING)]
    )
    await db["simulation_sessions"].create_index(
        [("project_id", ASCENDING), ("user_id", ASCENDING), ("created_at", DESCENDING)]
    )
    await db["concept_tests"].create_index(
        [("project_id", ASCENDING), ("user_id", ASCENDING), ("created_at", DESCENDING)]
    )
    await db["research_analyses"].create_index(
        [("project_id", ASCENDING), ("user_id", ASCENDING), ("created_at", DESCENDING)]
    )
    await db["research_reports"].create_index(
        [("project_id", ASCENDING), ("user_id", ASCENDING), ("created_at", DESCENDING)]
    )
