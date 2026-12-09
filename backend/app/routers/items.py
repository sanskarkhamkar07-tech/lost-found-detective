from __future__ import annotations

import json
from typing import List, Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile

from app.config import get_settings
from app.deps import get_clip_service, get_gemini_service, get_store
from app.models.schemas import (
    GeminiIntakeResponse,
    ItemCategory,
    ItemCreateResponse,
    ItemOut,
    ItemStatusUpdate,
    MatchCandidateOut,
    ReportType,
)
from app.services.matching_service import score_candidate_pair

router = APIRouter(prefix="/api/items", tags=["items"])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/jpg"}


@router.get("", response_model=List[ItemOut])
def list_items(
    report_type: Optional[ReportType] = Query(default=None),
    category: Optional[ItemCategory] = Query(default=None),
    campus_zone: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    reporter_email: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
) -> List[ItemOut]:
    return get_store().list_items(
        report_type=report_type,
        category=category,
        campus_zone=campus_zone,
        status=status,
        reporter_email=reporter_email,
        search=search,
    )


@router.get("/{item_id}", response_model=ItemOut)
def get_item(item_id: str) -> ItemOut:
    item = get_store().get_item(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item report not found")
    return item


@router.post("/analyze-image", response_model=GeminiIntakeResponse)
async def analyze_item_image(
    image: UploadFile = File(...),
    notes: str = Form(default=""),
) -> GeminiIntakeResponse:
    settings = get_settings()
    if image.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Unsupported image format. Use JPG, PNG, or WEBP.")

    content = await image.read()
    if len(content) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"Image exceeds {settings.max_upload_mb} MB limit.")

    return get_gemini_service().analyze_item_image(
        image_bytes=content,
        mime_type=image.content_type or "image/jpeg",
        user_notes=notes,
    )


@router.post("", response_model=ItemCreateResponse, status_code=201)
async def create_item_report(
    report_type: ReportType = Form(...),
    category: ItemCategory = Form(...),
    title: str = Form(...),
    description: str = Form(...),
    campus_zone: str = Form(...),
    location_detail: str = Form(...),
    event_timestamp: str = Form(...),
    reporter_name: str = Form(...),
    reporter_email: str = Form(...),
    brand: Optional[str] = Form(default=None),
    color: Optional[str] = Form(default=None),
    distinguishing_features: Optional[str] = Form(default=None),
    custody_location: Optional[str] = Form(default=None),
    ai_tags: str = Form(default="[]"),
    image: Optional[UploadFile] = File(default=None),
) -> ItemCreateResponse:
    settings = get_settings()
    store = get_store()
    clip = get_clip_service()

    image_url: Optional[str] = None
    image_embedding: Optional[List[float]] = None

    if image is not None and image.filename:
        if image.content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(status_code=400, detail="Unsupported image format. Use JPG, PNG, or WEBP.")
        content = await image.read()
        if len(content) > settings.max_upload_mb * 1024 * 1024:
            raise HTTPException(
                status_code=400,
                detail=f"Image exceeds {settings.max_upload_mb} MB limit.",
            )
        image_url = store.upload_image(
            image.filename, content, image.content_type or "image/jpeg"
        )
        image_embedding = clip.embed_image_bytes(content)

    try:
        parsed_tags = json.loads(ai_tags) if ai_tags else []
        if not isinstance(parsed_tags, list):
            parsed_tags = []
    except json.JSONDecodeError:
        parsed_tags = [t.strip() for t in ai_tags.split(",") if t.strip()]

    composite_text = " ".join(
        filter(None, [title, description, brand, color, distinguishing_features, " ".join(parsed_tags)])
    )
    text_embedding = clip.embed_text(composite_text)

    created_item = store.create_item(
        payload={
            "reporter_name": reporter_name.strip(),
            "reporter_email": reporter_email.strip(),
            "report_type": report_type,
            "category": category,
            "title": title.strip(),
            "description": description.strip(),
            "brand": brand.strip() if brand else None,
            "color": color.strip() if color else None,
            "distinguishing_features": distinguishing_features.strip()
            if distinguishing_features
            else None,
            "campus_zone": campus_zone.strip(),
            "location_detail": location_detail.strip(),
            "custody_location": custody_location.strip() if custody_location else None,
            "event_timestamp": event_timestamp,
            "image_url": image_url,
            "status": "open",
            "ai_tags": parsed_tags,
        },
        image_embedding=image_embedding,
        text_embedding=text_embedding,
    )

    # Real matching against opposite-type active items
    opposite_type = "found" if report_type == "lost" else "lost"
    candidates = store.list_items(report_type=opposite_type)
    matches_found: List[MatchCandidateOut] = []
    used_mode = "metadata_lexical_only"

    for candidate in candidates:
        if candidate.status in ("resolved", "archived"):
            continue
        _, cand_img_emb, cand_txt_emb = store.get_item_with_embeddings(candidate.id)
        if report_type == "lost":
            lost_item, found_item = created_item, candidate
            l_img, f_img = image_embedding, cand_img_emb
            l_txt, f_txt = text_embedding, cand_txt_emb
        else:
            lost_item, found_item = candidate, created_item
            l_img, f_img = cand_img_emb, image_embedding
            l_txt, f_txt = cand_txt_emb, text_embedding

        overall, mode, breakdown = score_candidate_pair(
            lost_item, found_item, l_img, f_img, l_txt, f_txt
        )
        used_mode = mode
        if overall >= 0.30:
            matches_found.append(
                store.upsert_match(lost_item.id, found_item.id, overall, mode, breakdown)
            )

    matches_found.sort(key=lambda m: m.overall_score, reverse=True)
    return ItemCreateResponse(
        item=created_item,
        matches_found=matches_found[:8],
        matching_mode=used_mode,
        clip_embedding_computed=image_embedding is not None,
    )


@router.patch("/{item_id}/status", response_model=ItemOut)
def update_item_status(item_id: str, body: ItemStatusUpdate) -> ItemOut:
    updated = get_store().update_item_status(item_id, body.status)
    if not updated:
        raise HTTPException(status_code=404, detail="Item report not found")
    return updated

