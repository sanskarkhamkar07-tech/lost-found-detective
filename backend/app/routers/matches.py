from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query

from app.deps import get_gemini_service, get_store
from app.models.schemas import GeminiMatchVerificationResponse, MatchCandidateOut
from app.services.matching_service import score_candidate_pair

router = APIRouter(prefix="/api/matches", tags=["matches"])


@router.get("", response_model=List[MatchCandidateOut])
def list_matches(
    item_id: Optional[str] = Query(default=None),
    min_score: float = Query(default=0.30, ge=0.0, le=1.0),
) -> List[MatchCandidateOut]:
    return get_store().list_matches(item_id=item_id, min_score=min_score)


@router.post("/recompute/{item_id}", response_model=List[MatchCandidateOut])
def recompute_matches_for_item(item_id: str) -> List[MatchCandidateOut]:
    store = get_store()
    target, t_img_emb, t_txt_emb = store.get_item_with_embeddings(item_id)
    if not target:
        raise HTTPException(status_code=404, detail="Item not found")

    opposite_type = "found" if target.report_type == "lost" else "lost"
    candidates = store.list_items(report_type=opposite_type)
    results: List[MatchCandidateOut] = []

    for cand in candidates:
        if cand.status in ("resolved", "archived"):
            continue
        _, c_img_emb, c_txt_emb = store.get_item_with_embeddings(cand.id)
        if target.report_type == "lost":
            lost_item, found_item = target, cand
            l_img, f_img = t_img_emb, c_img_emb
            l_txt, f_txt = t_txt_emb, c_txt_emb
        else:
            lost_item, found_item = cand, target
            l_img, f_img = c_img_emb, t_img_emb
            l_txt, f_txt = c_txt_emb, t_txt_emb

        overall, mode, breakdown = score_candidate_pair(
            lost_item, found_item, l_img, f_img, l_txt, f_txt
        )
        if overall >= 0.30:
            results.append(
                store.upsert_match(lost_item.id, found_item.id, overall, mode, breakdown)
            )

    results.sort(key=lambda m: m.overall_score, reverse=True)
    return results


@router.post("/{match_id}/verify-with-gemini", response_model=GeminiMatchVerificationResponse)
def verify_match_with_gemini(match_id: str) -> GeminiMatchVerificationResponse:
    store = get_store()
    match = store.get_match(match_id)
    if not match or not match.lost_item or not match.found_item:
        raise HTTPException(status_code=404, detail="Match candidate not found")

    result = get_gemini_service().verify_match_pair(
        match_id=match_id,
        lost_item=match.lost_item,
        found_item=match.found_item,
        overall_score=match.overall_score,
        breakdown=match.breakdown,
    )
    if result.available and result.reasoning:
        store.update_match_gemini(
            match_id=match_id,
            reasoning=result.reasoning,
            questions=result.verification_questions,
        )
    return result

