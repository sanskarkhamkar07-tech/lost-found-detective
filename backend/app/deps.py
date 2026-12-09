from functools import lru_cache

from app.config import get_settings
from app.services.clip_service import CLIPService
from app.services.gemini_service import GeminiDetectiveService
from app.services.store import BaseStore, build_store


@lru_cache
def get_store() -> BaseStore:
    return build_store(get_settings())


@lru_cache
def get_clip_service() -> CLIPService:
    return CLIPService(get_settings())


@lru_cache
def get_gemini_service() -> GeminiDetectiveService:
    return GeminiDetectiveService(get_settings())

