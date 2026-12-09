from __future__ import annotations

import math
import re
from datetime import datetime
from typing import Dict, List, Optional, Set, Tuple

from app.models.schemas import ItemOut, MatchScoreBreakdown
from app.services.clip_service import CLIPService

# Campus zone adjacency graph for realistic campus spatial proximity scoring
CAMPUS_ADJACENCY: Dict[str, Set[str]] = {
    "Main Library": {"Student Union", "Science Hall", "Academic Quad"},
    "Engineering Block": {"Science Hall", "Innovation Lab", "Shuttle Stop"},
    "Science Hall": {"Main Library", "Engineering Block", "Academic Quad"},
    "Student Union": {"Main Library", "Cafeteria", "Academic Quad", "Bookstore"},
    "Cafeteria": {"Student Union", "Hostel North", "Hostel South"},
    "Hostel North": {"Cafeteria", "Sports Complex"},
    "Hostel South": {"Cafeteria", "Shuttle Stop"},
    "Sports Complex": {"Hostel North", "Parking & Transit"},
    "Academic Quad": {"Main Library", "Science Hall", "Student Union", "Auditorium"},
    "Auditorium": {"Academic Quad", "Bookstore"},
    "Bookstore": {"Student Union", "Auditorium"},
    "Innovation Lab": {"Engineering Block"},
    "Shuttle Stop": {"Engineering Block", "Hostel South", "Parking & Transit"},
    "Parking & Transit": {"Shuttle Stop", "Sports Complex"},
}

STOPWORDS = {
    "a", "an", "the", "and", "or", "in", "on", "at", "near", "with", "for", "of",
    "to", "my", "is", "was", "it", "this", "that", "lost", "found", "item", "campus",
}


def _tokenize(text: str) -> List[str]:
    cleaned = re.sub(r"[^a-z0-9\s]", " ", text.lower())
    return [tok for tok in cleaned.split() if tok and tok not in STOPWORDS]


def _bigrams(tokens: List[str]) -> Set[str]:
    if len(tokens) < 2:
        return set(tokens)
    return {f"{tokens[i]}_{tokens[i + 1]}" for i in range(len(tokens) - 1)}


def compute_text_similarity(item_a: ItemOut, item_b: ItemOut) -> float:
    """Real deterministic lexical + attribute similarity (0.0 to 1.0)."""
    text_a = " ".join(
        filter(
            None,
            [
                item_a.title,
                item_a.description,
                item_a.brand,
                item_a.color,
                item_a.distinguishing_features,
                " ".join(item_a.ai_tags),
            ],
        )
    )
    text_b = " ".join(
        filter(
            None,
            [
                item_b.title,
                item_b.description,
                item_b.brand,
                item_b.color,
                item_b.distinguishing_features,
                " ".join(item_b.ai_tags),
            ],
        )
    )

    tokens_a = _tokenize(text_a)
    tokens_b = _tokenize(text_b)
    set_a, set_b = set(tokens_a), set(tokens_b)

    if not set_a or not set_b:
        return 0.0

    unigram_jaccard = len(set_a & set_b) / len(set_a | set_b)
    bg_a, bg_b = _bigrams(tokens_a), _bigrams(tokens_b)
    bigram_jaccard = len(bg_a & bg_b) / len(bg_a | bg_b) if (bg_a and bg_b) else 0.0

    # Recall-oriented overlap for concise descriptions vs detailed descriptions
    overlap_min = len(set_a & set_b) / min(len(set_a), len(set_b))

    score = 0.45 * unigram_jaccard + 0.35 * overlap_min + 0.20 * bigram_jaccard

    if item_a.brand and item_b.brand:
        if item_a.brand.strip().lower() == item_b.brand.strip().lower():
            score = min(1.0, score + 0.12)
    if item_a.color and item_b.color:
        if item_a.color.strip().lower() == item_b.color.strip().lower():
            score = min(1.0, score + 0.08)

    return round(max(0.0, min(1.0, score)), 4)


def compute_location_score(zone_a: str, detail_a: str, zone_b: str, detail_b: str) -> float:
    """Scores spatial proximity using exact campus zone, adjacency graph, and location detail tokens."""
    za = zone_a.strip()
    zb = zone_b.strip()

    if za.lower() == zb.lower():
        base = 0.85
    elif zb in CAMPUS_ADJACENCY.get(za, set()) or za in CAMPUS_ADJACENCY.get(zb, set()):
        base = 0.55
    else:
        base = 0.20

    toks_a = set(_tokenize(detail_a))
    toks_b = set(_tokenize(detail_b))
    detail_bonus = 0.0
    if toks_a and toks_b:
        detail_bonus = 0.15 * (len(toks_a & toks_b) / len(toks_a | toks_b))

    return round(min(1.0, base + detail_bonus), 4)


def compute_time_score(lost_ts: datetime, found_ts: datetime) -> float:
    """Scores temporal plausibility.

    Found items typically appear at or after the time lost. A slight negative delta
    (up to 3 hours) is tolerated for clock/memory estimation error; larger negative
    deltas are penalized. Positive deltas decay smoothly over ~7 days.
    """
    delta_hours = (found_ts - lost_ts).total_seconds() / 3600.0

    if delta_hours < -6.0:
        # Found significantly before it was reportedly lost
        penalty = math.exp(-abs(delta_hours + 6.0) / 18.0)
        return round(max(0.05, 0.35 * penalty), 4)

    if -6.0 <= delta_hours <= 0.0:
        return round(0.85 - (abs(delta_hours) / 6.0) * 0.25, 4)

    # Decay smoothly: 0h -> 1.0, 24h -> ~0.82, 72h -> ~0.55, 168h -> ~0.25
    score = math.exp(-delta_hours / 120.0)
    return round(max(0.10, min(1.0, score)), 4)


def score_candidate_pair(
    lost_item: ItemOut,
    found_item: ItemOut,
    lost_image_embedding: Optional[List[float]],
    found_image_embedding: Optional[List[float]],
    lost_text_embedding: Optional[List[float]] = None,
    found_text_embedding: Optional[List[float]] = None,
) -> Tuple[float, str, MatchScoreBreakdown]:
    """Computes a transparent multi-signal match score without fabricating unavailable signals."""
    category_match = lost_item.category == found_item.category
    lexical_sim = compute_text_similarity(lost_item, found_item)
    location_score = compute_location_score(
        lost_item.campus_zone,
        lost_item.location_detail,
        found_item.campus_zone,
        found_item.location_detail,
    )
    time_score = compute_time_score(lost_item.event_timestamp, found_item.event_timestamp)

    image_sim = CLIPService.cosine_similarity(lost_image_embedding, found_image_embedding)
    clip_text_sim = CLIPService.cosine_similarity(lost_text_embedding, found_text_embedding)

    effective_text_sim = (
        round(0.45 * lexical_sim + 0.55 * clip_text_sim, 4)
        if clip_text_sim is not None
        else lexical_sim
    )

    if image_sim is not None:
        # Full multi-modal CLIP + metadata weighting
        overall = (
            0.42 * image_sim
            + 0.28 * effective_text_sim
            + 0.16 * location_score
            + 0.14 * time_score
        )
        mode = "clip_visual+metadata"
    else:
        # Honest metadata + lexical weighting when CLIP image vectors aren't present
        overall = (
            0.52 * effective_text_sim
            + 0.26 * location_score
            + 0.22 * time_score
        )
        mode = "clip_text+metadata" if clip_text_sim is not None else "metadata_lexical_only"

    # Category mismatch reduces confidence unless one is "other"
    if not category_match and "other" not in (lost_item.category, found_item.category):
        overall *= 0.68

    overall = round(max(0.0, min(1.0, overall)), 4)

    breakdown = MatchScoreBreakdown(
        image_similarity=image_sim,
        text_similarity=effective_text_sim,
        location_score=location_score,
        time_score=time_score,
        category_match=category_match,
    )
    return overall, mode, breakdown

