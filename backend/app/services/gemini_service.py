from __future__ import annotations

import json
import logging
from typing import Any, Dict, List, Optional, Tuple

from app.config import Settings
from app.models.schemas import (
    GeminiIntakeResponse,
    GeminiMatchVerificationResponse,
    ItemOut,
    MatchScoreBreakdown,
)

logger = logging.getLogger(__name__)

VALID_CATEGORIES = {
    "wallet",
    "id_card",
    "phone",
    "book",
    "accessory",
    "electronics",
    "keys",
    "bag",
    "other",
}


class GeminiDetectiveService:
    """Real Gemini API agent for item photo enrichment and match verification reasoning."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._client = None

    def get_status(self) -> Tuple[bool, str, str]:
        if not self.settings.gemini_configured:
            return (
                False,
                "unconfigured",
                "Set GEMINI_API_KEY in backend/.env to enable Gemini intake & Detective reasoning.",
            )
        return (
            True,
            f"gemini:{self.settings.gemini_model}",
            f"Configured with {self.settings.gemini_model}.",
        )

    def _get_client(self):
        if not self.settings.gemini_configured:
            return None
        if self._client is None:
            from google import genai  # type: ignore

            self._client = genai.Client(api_key=self.settings.gemini_api_key)
        return self._client

    def analyze_item_image(
        self,
        image_bytes: bytes,
        mime_type: str = "image/jpeg",
        user_notes: str = "",
    ) -> GeminiIntakeResponse:
        if not self.settings.gemini_configured:
            return GeminiIntakeResponse(
                available=False,
                detail="GEMINI_API_KEY is not configured. Fill fields manually or configure Gemini in backend/.env.",
            )

        try:
            from google.genai import types  # type: ignore

            client = self._get_client()
            prompt = (
                "You are an AI intake assistant for a college campus Lost & Found Detective system.\n"
                "Inspect this item photo and optional student notes, then respond ONLY with valid JSON matching:\n"
                "{\n"
                '  "suggested_title": "concise 3-7 word item title",\n'
                '  "suggested_category": "one of: wallet, id_card, phone, book, accessory, electronics, keys, bag, other",\n'
                '  "brand": "brand or null",\n'
                '  "color": "primary color(s) or null",\n'
                '  "distinguishing_features": "visible stickers, scratches, wear, case, keychain, or null",\n'
                '  "tags": ["up to 6 concise searchable keywords"]\n'
                "}\n"
                f"Student notes: {user_notes or 'None provided'}"
            )

            response = client.models.generate_content(
                model=self.settings.gemini_model,
                contents=[
                    types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                    prompt,
                ],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.2,
                ),
            )
            payload: Dict[str, Any] = json.loads(response.text or "{}")
            category = payload.get("suggested_category", "other")
            if category not in VALID_CATEGORIES:
                category = "other"

            return GeminiIntakeResponse(
                available=True,
                detail=f"Analyzed with {self.settings.gemini_model}.",
                suggested_title=payload.get("suggested_title"),
                suggested_category=category,  # type: ignore[arg-type]
                brand=payload.get("brand"),
                color=payload.get("color"),
                distinguishing_features=payload.get("distinguishing_features"),
                tags=[str(t) for t in payload.get("tags", [])][:6],
            )
        except Exception as exc:
            logger.warning("Gemini intake error: %s", exc)
            return GeminiIntakeResponse(
                available=False,
                detail=f"Gemini request failed: {exc}",
            )

    def verify_match_pair(
        self,
        match_id: str,
        lost_item: ItemOut,
        found_item: ItemOut,
        overall_score: float,
        breakdown: MatchScoreBreakdown,
    ) -> GeminiMatchVerificationResponse:
        if not self.settings.gemini_configured:
            return GeminiMatchVerificationResponse(
                available=False,
                detail="GEMINI_API_KEY is not configured. Configure Gemini in backend/.env to run Detective verification.",
                match_id=match_id,
            )

        try:
            from google.genai import types  # type: ignore

            client = self._get_client()
            prompt = (
                "You are the Lost & Found Detective verification agent for a college campus.\n"
                "Evaluate whether this LOST report and FOUND report likely refer to the same physical belonging.\n"
                "Be objective: point out supporting clues AND any discrepancies. Never invent facts not in the reports.\n"
                "Return ONLY valid JSON:\n"
                "{\n"
                '  "reasoning": "2-4 sentences evaluating consistency across description, brand/color, location, and timing.",\n'
                '  "verification_questions": ["2 to 3 specific ownership verification questions only the true owner could answer"]\n'
                "}\n\n"
                f"COMPUTED SIGNALS:\n"
                f"- Overall Score: {round(overall_score * 100, 1)}%\n"
                f"- CLIP Image Similarity: {breakdown.image_similarity if breakdown.image_similarity is not None else 'Not available'}\n"
                f"- Text Similarity: {breakdown.text_similarity}\n"
                f"- Campus Location Score: {breakdown.location_score}\n"
                f"- Time Proximity Score: {breakdown.time_score}\n\n"
                f"LOST REPORT:\n"
                f"- Title: {lost_item.title} ({lost_item.category})\n"
                f"- Description: {lost_item.description}\n"
                f"- Brand/Color: {lost_item.brand or 'N/A'} / {lost_item.color or 'N/A'}\n"
                f"- Features: {lost_item.distinguishing_features or 'N/A'}\n"
                f"- Zone & Location: {lost_item.campus_zone} — {lost_item.location_detail}\n"
                f"- Timestamp: {lost_item.event_timestamp.isoformat()}\n\n"
                f"FOUND REPORT:\n"
                f"- Title: {found_item.title} ({found_item.category})\n"
                f"- Description: {found_item.description}\n"
                f"- Brand/Color: {found_item.brand or 'N/A'} / {found_item.color or 'N/A'}\n"
                f"- Features: {found_item.distinguishing_features or 'N/A'}\n"
                f"- Zone & Location: {found_item.campus_zone} — {found_item.location_detail}\n"
                f"- Custody Desk: {found_item.custody_location or 'Reporter holding item'}\n"
                f"- Timestamp: {found_item.event_timestamp.isoformat()}\n"
            )

            response = client.models.generate_content(
                model=self.settings.gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.2,
                ),
            )
            payload: Dict[str, Any] = json.loads(response.text or "{}")
            questions = [str(q) for q in payload.get("verification_questions", [])][:3]

            return GeminiMatchVerificationResponse(
                available=True,
                detail=f"Verified with {self.settings.gemini_model}.",
                match_id=match_id,
                reasoning=payload.get("reasoning"),
                verification_questions=questions,
            )
        except Exception as exc:
            logger.warning("Gemini match verification failed: %s", exc)
            return GeminiMatchVerificationResponse(
                available=False,
                detail=f"Gemini verification failed: {exc}",
                match_id=match_id,
            )

