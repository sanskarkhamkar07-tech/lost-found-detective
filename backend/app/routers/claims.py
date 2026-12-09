from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query

from app.deps import get_store
from app.models.schemas import ClaimCreate, ClaimOut, ClaimUpdate

router = APIRouter(prefix="/api/claims", tags=["claims"])


@router.get("", response_model=List[ClaimOut])
def list_claims(claimant_email: Optional[str] = Query(default=None)) -> List[ClaimOut]:
    return get_store().list_claims(claimant_email=claimant_email)


@router.post("", response_model=ClaimOut, status_code=201)
def create_claim(body: ClaimCreate) -> ClaimOut:
    store = get_store()
    item = store.get_item(body.item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Target item report not found")
    return store.create_claim(body)


@router.patch("/{claim_id}", response_model=ClaimOut)
def update_claim(claim_id: str, body: ClaimUpdate) -> ClaimOut:
    updated = get_store().update_claim(claim_id, body)
    if not updated:
        raise HTTPException(status_code=404, detail="Claim not found")
    return updated

