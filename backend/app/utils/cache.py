import json
import logging
from typing import Optional, Any
from app.config import settings

logger = logging.getLogger(__name__)

_redis_client = None


async def get_redis():
    global _redis_client
    if _redis_client is None and settings.REDIS_URL:
        try:
            import redis.asyncio as redis

            _redis_client = redis.from_url(
                settings.REDIS_URL, encoding="utf-8", decode_responses=True
            )
            await _redis_client.ping()
            logger.info("Redis connected successfully")
        except Exception as e:
            logger.warning(f"Redis connection failed: {e}. Caching disabled.")
            _redis_client = None
    return _redis_client


async def cache_get(key: str) -> Optional[Any]:
    client = await get_redis()
    if not client:
        return None
    try:
        value = await client.get(key)
        if value:
            return json.loads(value)
    except Exception as e:
        logger.warning(f"Cache get error: {e}")
    return None


async def cache_set(key: str, value: Any, ttl: Optional[int] = None) -> bool:
    client = await get_redis()
    if not client:
        return False
    try:
        effective_ttl = ttl or settings.CACHE_TTL
        await client.setex(key, effective_ttl, json.dumps(value, default=str))
        return True
    except Exception as e:
        logger.warning(f"Cache set error: {e}")
    return False


async def cache_delete(key: str) -> bool:
    client = await get_redis()
    if not client:
        return False
    try:
        await client.delete(key)
        return True
    except Exception as e:
        logger.warning(f"Cache delete error: {e}")
    return False


async def cache_delete_pattern(pattern: str) -> bool:
    client = await get_redis()
    if not client:
        return False
    try:
        keys = await client.keys(pattern)
        if keys:
            await client.delete(*keys)
        return True
    except Exception as e:
        logger.warning(f"Cache delete pattern error: {e}")
    return False
