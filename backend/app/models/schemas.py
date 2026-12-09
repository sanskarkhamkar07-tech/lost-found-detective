from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


ReportType = Literal["lost", "found"]
ItemCategory = Literal[
    "wallet",
    "id_card",
    "phone",
    "book",
    "accessory",
    "electronics",
    "keys",
    "bag",
    "other",
]
ItemStatus = Literal["open", "under_review", "matched", "claimed", "resolved", "archived"]
ClaimStatus = Literal["pending", "approved", "rejected", "handed_over"]


class EngineSubsystemStatus(BaseModel):
    available: bool
    mode: str
    detail: str


class HealthResponse(BaseModel):
    status: str
    app_name: str
    database: EngineSubsystemStatus
    clip: EngineSubsystemStatus
    gemini: EngineSubsystemStatus
    timestamp: datetime


class ItemOut(BaseModel):
    id: str
    reporter_id: Optional[str] = None
    reporter_name: str
    reporter_email: str
    report_type: ReportType
    category: ItemCategory
    title: str
    description: str
    brand: Optional[str] = None
    color: Optional[str] = None
    distinguishing_features: Optional[str] = None
    campus_zone: str
    location_detail: str
    custody_location: Optional[str] = None
    event_timestamp: datetime
    image_url: Optional[str] = None
    status: ItemStatus = "open"
    has_clip_embedding: bool = False
    ai_tags: List[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ItemStatusUpdate(BaseModel):
    status: ItemStatus


class MatchScoreBreakdown(BaseModel):
    image_similarity: Optional[float] = None
    text_similarity: float
    location_score: float
    time_score: float
    category_match: bool


class MatchCandidateOut(BaseModel):
    id: str
    lost_item_id: str
    found_item_id: str
    overall_score: float
    matching_mode: str
    breakdown: MatchScoreBreakdown
    gemini_reasoning: Optional[str] = None
    verification_questions: List[str] = Field(default_factory=list)
    status: str = "suggested"
    lost_item: Optional[ItemOut] = None
    found_item: Optional[ItemOut] = None
    created_at: datetime


class ItemCreateResponse(BaseModel):
    item: ItemOut
    matches_found: List[MatchCandidateOut] = Field(default_factory=list)
    matching_mode: str
    clip_embedding_computed: bool


class GeminiIntakeResponse(BaseModel):
    available: bool
    detail: str
    suggested_title: Optional[str] = None
    suggested_category: Optional[ItemCategory] = None
    brand: Optional[str] = None
    color: Optional[str] = None
    distinguishing_features: Optional[str] = None
    tags: List[str] = Field(default_factory=list)


class GeminiMatchVerificationResponse(BaseModel):
    available: bool
    detail: str
    match_id: str
    reasoning: Optional[str] = None
    verification_questions: List[str] = Field(default_factory=list)


class ClaimCreate(BaseModel):
    item_id: str
    match_id: Optional[str] = None
    claimant_name: str
    claimant_email: str
    ownership_proof: str
    verification_answers: List[str] = Field(default_factory=list)


class ClaimUpdate(BaseModel):
    status: ClaimStatus
    admin_notes: Optional[str] = None


class ClaimOut(BaseModel):
    id: str
    item_id: str
    match_id: Optional[str] = None
    claimant_name: str
    claimant_email: str
    ownership_proof: str
    verification_answers: List[str] = Field(default_factory=list)
    status: ClaimStatus
    admin_notes: Optional[str] = None
    item: Optional[ItemOut] = None
    created_at: datetime
    updated_at: datetime


class DashboardStats(BaseModel):
    total_lost: int
    total_found: int
    open_reports: int
    matched_pairs: int
    pending_claims: int
    resolved_cases: int
    clip_embedded_items: int
    category_counts: Dict[str, int]
    zone_counts: Dict[str, int]

