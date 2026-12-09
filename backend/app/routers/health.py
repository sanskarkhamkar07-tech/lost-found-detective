from datetime import datetime, timezone

from fastapi import APIRouter

from app.config import get_settings
from app.deps import get_clip_service, get_gemini_service, get_store
from app.models.schemas import DashboardStats, EngineSubsystemStatus, HealthResponse

router = APIRouter(tags=["system"])


@router.get("/api/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    settings = get_settings()
    db_ok, db_mode, db_detail = get_store().get_status()
    clip_ok, clip_mode, clip_detail = get_clip_service().get_status()
    gem_ok, gem_mode, gem_detail = get_gemini_service().get_status()

    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        database=EngineSubsystemStatus(available=db_ok, mode=db_mode, detail=db_detail),
        clip=EngineSubsystemStatus(available=clip_ok, mode=clip_mode, detail=clip_detail),
        gemini=EngineSubsystemStatus(available=gem_ok, mode=gem_mode, detail=gem_detail),
        timestamp=datetime.now(timezone.utc),
    )


@router.get("/api/stats", response_model=DashboardStats)
def get_dashboard_stats() -> DashboardStats:
    return get_store().get_stats()

