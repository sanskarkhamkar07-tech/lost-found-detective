from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from app.config import Settings
from app.models.schemas import (
    ClaimCreate,
    ClaimOut,
    ClaimUpdate,
    DashboardStats,
    ItemOut,
    ItemStatus,
    MatchCandidateOut,
    MatchScoreBreakdown,
)
from app.services.matching_service import score_candidate_pair


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_dt(value: Any) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str):
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    return _utc_now()


class BaseStore:
    def get_status(self) -> Tuple[bool, str, str]:
        raise NotImplementedError

    def list_items(
        self,
        report_type: Optional[str] = None,
        category: Optional[str] = None,
        campus_zone: Optional[str] = None,
        status: Optional[str] = None,
        reporter_email: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[ItemOut]:
        raise NotImplementedError

    def get_item(self, item_id: str) -> Optional[ItemOut]:
        raise NotImplementedError

    def get_item_with_embeddings(
        self, item_id: str
    ) -> Tuple[Optional[ItemOut], Optional[List[float]], Optional[List[float]]]:
        raise NotImplementedError

    def create_item(
        self,
        payload: Dict[str, Any],
        image_embedding: Optional[List[float]],
        text_embedding: Optional[List[float]],
    ) -> ItemOut:
        raise NotImplementedError

    def update_item_status(self, item_id: str, status: ItemStatus) -> Optional[ItemOut]:
        raise NotImplementedError

    def upload_image(self, filename: str, content: bytes, content_type: str) -> str:
        raise NotImplementedError

    def upsert_match(
        self,
        lost_item_id: str,
        found_item_id: str,
        overall_score: float,
        matching_mode: str,
        breakdown: MatchScoreBreakdown,
    ) -> MatchCandidateOut:
        raise NotImplementedError

    def update_match_gemini(
        self,
        match_id: str,
        reasoning: Optional[str],
        questions: List[str],
    ) -> Optional[MatchCandidateOut]:
        raise NotImplementedError

    def list_matches(
        self,
        item_id: Optional[str] = None,
        min_score: float = 0.0,
    ) -> List[MatchCandidateOut]:
        raise NotImplementedError

    def get_match(self, match_id: str) -> Optional[MatchCandidateOut]:
        raise NotImplementedError

    def create_claim(self, claim: ClaimCreate) -> ClaimOut:
        raise NotImplementedError

    def list_claims(self, claimant_email: Optional[str] = None) -> List[ClaimOut]:
        raise NotImplementedError

    def update_claim(self, claim_id: str, update: ClaimUpdate) -> Optional[ClaimOut]:
        raise NotImplementedError

    def get_stats(self) -> DashboardStats:
        raise NotImplementedError


class LocalSQLiteStore(BaseStore):
    """Zero-config SQLite store used when Supabase credentials are not yet configured."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.db_path: Path = settings.data_dir / "lost_found.db"
        self._init_db()
        self._seed_initial_records_if_empty()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS items (
                    id TEXT PRIMARY KEY,
                    reporter_id TEXT,
                    reporter_name TEXT NOT NULL,
                    reporter_email TEXT NOT NULL,
                    report_type TEXT NOT NULL,
                    category TEXT NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT NOT NULL,
                    brand TEXT,
                    color TEXT,
                    distinguishing_features TEXT,
                    campus_zone TEXT NOT NULL,
                    location_detail TEXT NOT NULL,
                    custody_location TEXT,
                    event_timestamp TEXT NOT NULL,
                    image_url TEXT,
                    status TEXT NOT NULL DEFAULT 'open',
                    image_embedding TEXT,
                    text_embedding TEXT,
                    ai_tags TEXT NOT NULL DEFAULT '[]',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS item_matches (
                    id TEXT PRIMARY KEY,
                    lost_item_id TEXT NOT NULL,
                    found_item_id TEXT NOT NULL,
                    overall_score REAL NOT NULL,
                    image_similarity REAL,
                    text_similarity REAL NOT NULL,
                    location_score REAL NOT NULL,
                    time_score REAL NOT NULL,
                    matching_mode TEXT NOT NULL,
                    gemini_reasoning TEXT,
                    verification_questions TEXT NOT NULL DEFAULT '[]',
                    status TEXT NOT NULL DEFAULT 'suggested',
                    created_at TEXT NOT NULL,
                    UNIQUE (lost_item_id, found_item_id)
                );

                CREATE TABLE IF NOT EXISTS claims (
                    id TEXT PRIMARY KEY,
                    item_id TEXT NOT NULL,
                    match_id TEXT,
                    claimant_name TEXT NOT NULL,
                    claimant_email TEXT NOT NULL,
                    ownership_proof TEXT NOT NULL,
                    verification_answers TEXT NOT NULL DEFAULT '[]',
                    status TEXT NOT NULL DEFAULT 'pending',
                    admin_notes TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                """
            )

    def _seed_initial_records_if_empty(self) -> None:
        with self._connect() as conn:
            count = conn.execute("SELECT COUNT(*) FROM items").fetchone()[0]
            if count > 0:
                return

        now = _utc_now()
        samples = [
            {
                "reporter_name": "Aarav Sharma",
                "reporter_email": "aarav.sharma@campus.edu",
                "report_type": "lost",
                "category": "wallet",
                "title": "Black Leather Bifold Wallet",
                "description": "Lost a black leather Fossil bifold wallet containing my student ID card and metro pass.",
                "brand": "Fossil",
                "color": "Black",
                "distinguishing_features": "Silver corner clip and slight scuff on back",
                "campus_zone": "Main Library",
                "location_detail": "2nd Floor Quiet Reading Wing near Window Desk 14",
                "custody_location": None,
                "event_timestamp": (now - timedelta(hours=18)).isoformat(),
                "image_url": None,
                "status": "open",
                "ai_tags": ["wallet", "leather", "black", "fossil"],
            },
            {
                "reporter_name": "Maya Patel",
                "reporter_email": "maya.patel@campus.edu",
                "report_type": "found",
                "category": "wallet",
                "title": "Black Fossil Wallet Found Near Library",
                "description": "Found a black leather bifold wallet with a silver edge clip on a study desk in Main Library.",
                "brand": "Fossil",
                "color": "Black",
                "distinguishing_features": "Silver corner clip, university ID visible inside",
                "campus_zone": "Main Library",
                "location_detail": "2nd Floor Quiet Study Desk",
                "custody_location": "Main Library Security Desk",
                "event_timestamp": (now - timedelta(hours=14)).isoformat(),
                "image_url": None,
                "status": "open",
                "ai_tags": ["wallet", "fossil", "black", "library"],
            },
            {
                "reporter_name": "Liam Chen",
                "reporter_email": "liam.chen@campus.edu",
                "report_type": "lost",
                "category": "electronics",
                "title": "Space Gray AirPods Pro Case",
                "description": "Dropped AirPods Pro in a dark navy silicone protective sleeve with a carabiner.",
                "brand": "Apple",
                "color": "Navy",
                "distinguishing_features": "Matte navy silicone case with silver carabiner clip",
                "campus_zone": "Engineering Block",
                "location_detail": "Robotics Lab Corridor / 3rd Floor Vending Area",
                "custody_location": None,
                "event_timestamp": (now - timedelta(hours=9)).isoformat(),
                "image_url": None,
                "status": "open",
                "ai_tags": ["airpods", "apple", "earbuds", "navy"],
            },
            {
                "reporter_name": "Campus Security Desk",
                "reporter_email": "security@campus.edu",
                "report_type": "found",
                "category": "id_card",
                "title": "University Student ID Card - CS Dept",
                "description": "Student smart ID card in a transparent lanyard sleeve turned in after afternoon lecture.",
                "brand": "CampusCard",
                "color": "Blue & White",
                "distinguishing_features": "Blue lanyard with robotics club sticker on holder",
                "campus_zone": "Science Hall",
                "location_detail": "Lecture Theatre B Entrance",
                "custody_location": "Student Union Lost & Found Office",
                "event_timestamp": (now - timedelta(hours=6)).isoformat(),
                "image_url": None,
                "status": "open",
                "ai_tags": ["id card", "lanyard", "student id"],
            },
        ]

        created_items: List[ItemOut] = []
        for sample in samples:
            created_items.append(self.create_item(sample, None, None))

        # Run real deterministic matching across seeded items (no fake CLIP scores)
        lost_items = [i for i in created_items if i.report_type == "lost"]
        found_items = [i for i in created_items if i.report_type == "found"]
        for lost in lost_items:
            for found in found_items:
                overall, mode, breakdown = score_candidate_pair(lost, found, None, None)
                if overall >= 0.35:
                    self.upsert_match(lost.id, found.id, overall, mode, breakdown)

    def get_status(self) -> Tuple[bool, str, str]:
        return (
            True,
            "local_sqlite",
            "Running on local SQLite dev store (set SUPABASE_URL & keys to switch to Supabase).",
        )

    def _row_to_item(self, row: sqlite3.Row) -> ItemOut:
        img_emb = json.loads(row["image_embedding"]) if row["image_embedding"] else None
        return ItemOut(
            id=row["id"],
            reporter_id=row["reporter_id"],
            reporter_name=row["reporter_name"],
            reporter_email=row["reporter_email"],
            report_type=row["report_type"],
            category=row["category"],
            title=row["title"],
            description=row["description"],
            brand=row["brand"],
            color=row["color"],
            distinguishing_features=row["distinguishing_features"],
            campus_zone=row["campus_zone"],
            location_detail=row["location_detail"],
            custody_location=row["custody_location"],
            event_timestamp=_parse_dt(row["event_timestamp"]),
            image_url=row["image_url"],
            status=row["status"],
            has_clip_embedding=bool(img_emb),
            ai_tags=json.loads(row["ai_tags"] or "[]"),
            created_at=_parse_dt(row["created_at"]),
            updated_at=_parse_dt(row["updated_at"]),
        )

    def list_items(
        self,
        report_type: Optional[str] = None,
        category: Optional[str] = None,
        campus_zone: Optional[str] = None,
        status: Optional[str] = None,
        reporter_email: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[ItemOut]:
        clauses: List[str] = []
        params: List[Any] = []
        if report_type:
            clauses.append("report_type = ?")
            params.append(report_type)
        if category:
            clauses.append("category = ?")
            params.append(category)
        if campus_zone:
            clauses.append("campus_zone = ?")
            params.append(campus_zone)
        if status:
            clauses.append("status = ?")
            params.append(status)
        if reporter_email:
            clauses.append("LOWER(reporter_email) = LOWER(?)")
            params.append(reporter_email)
        if search:
            clauses.append("(LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(location_detail) LIKE ?)")
            term = f"%{search.lower()}%"
            params.extend([term, term, term])

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with self._connect() as conn:
            rows = conn.execute(
                f"SELECT * FROM items {where_sql} ORDER BY created_at DESC",
                params,
            ).fetchall()
        return [self._row_to_item(r) for r in rows]

    def get_item(self, item_id: str) -> Optional[ItemOut]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM items WHERE id = ?", (item_id,)).fetchone()
        return self._row_to_item(row) if row else None

    def get_item_with_embeddings(
        self, item_id: str
    ) -> Tuple[Optional[ItemOut], Optional[List[float]], Optional[List[float]]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM items WHERE id = ?", (item_id,)).fetchone()
        if not row:
            return None, None, None
        img_emb = json.loads(row["image_embedding"]) if row["image_embedding"] else None
        txt_emb = json.loads(row["text_embedding"]) if row["text_embedding"] else None
        return self._row_to_item(row), img_emb, txt_emb

    def create_item(
        self,
        payload: Dict[str, Any],
        image_embedding: Optional[List[float]],
        text_embedding: Optional[List[float]],
    ) -> ItemOut:
        item_id = str(uuid.uuid4())
        now = _utc_now().isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO items (
                    id, reporter_id, reporter_name, reporter_email, report_type,
                    category, title, description, brand, color, distinguishing_features,
                    campus_zone, location_detail, custody_location, event_timestamp,
                    image_url, status, image_embedding, text_embedding, ai_tags,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    item_id,
                    payload.get("reporter_id"),
                    payload["reporter_name"],
                    payload["reporter_email"],
                    payload["report_type"],
                    payload["category"],
                    payload["title"],
                    payload["description"],
                    payload.get("brand"),
                    payload.get("color"),
                    payload.get("distinguishing_features"),
                    payload["campus_zone"],
                    payload["location_detail"],
                    payload.get("custody_location"),
                    payload["event_timestamp"],
                    payload.get("image_url"),
                    payload.get("status", "open"),
                    json.dumps(image_embedding) if image_embedding is not None else None,
                    json.dumps(text_embedding) if text_embedding is not None else None,
                    json.dumps(payload.get("ai_tags", [])),
                    now,
                    now,
                ),
            )
        item = self.get_item(item_id)
        assert item is not None
        return item

    def update_item_status(self, item_id: str, status: ItemStatus) -> Optional[ItemOut]:
        now = _utc_now().isoformat()
        with self._connect() as conn:
            conn.execute(
                "UPDATE items SET status = ?, updated_at = ? WHERE id = ?",
                (status, now, item_id),
            )
        return self.get_item(item_id)

    def upload_image(self, filename: str, content: bytes, content_type: str) -> str:
        ext = Path(filename).suffix.lower() or ".jpg"
        safe_name = f"{uuid.uuid4().hex}{ext}"
        dest = self.settings.upload_dir / safe_name
        dest.write_bytes(content)
        return f"/uploads/{safe_name}"

    def _row_to_match(self, row: sqlite3.Row) -> MatchCandidateOut:
        lost_item = self.get_item(row["lost_item_id"])
        found_item = self.get_item(row["found_item_id"])
        return MatchCandidateOut(
            id=row["id"],
            lost_item_id=row["lost_item_id"],
            found_item_id=row["found_item_id"],
            overall_score=row["overall_score"],
            matching_mode=row["matching_mode"],
            breakdown=MatchScoreBreakdown(
                image_similarity=row["image_similarity"],
                text_similarity=row["text_similarity"],
                location_score=row["location_score"],
                time_score=row["time_score"],
                category_match=(
                    lost_item.category == found_item.category
                    if (lost_item and found_item)
                    else True
                ),
            ),
            gemini_reasoning=row["gemini_reasoning"],
            verification_questions=json.loads(row["verification_questions"] or "[]"),
            status=row["status"],
            lost_item=lost_item,
            found_item=found_item,
            created_at=_parse_dt(row["created_at"]),
        )

    def upsert_match(
        self,
        lost_item_id: str,
        found_item_id: str,
        overall_score: float,
        matching_mode: str,
        breakdown: MatchScoreBreakdown,
    ) -> MatchCandidateOut:
        now = _utc_now().isoformat()
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT id FROM item_matches WHERE lost_item_id = ? AND found_item_id = ?",
                (lost_item_id, found_item_id),
            ).fetchone()
            if existing:
                match_id = existing["id"]
                conn.execute(
                    """
                    UPDATE item_matches
                    SET overall_score = ?, image_similarity = ?, text_similarity = ?,
                        location_score = ?, time_score = ?, matching_mode = ?
                    WHERE id = ?
                    """,
                    (
                        overall_score,
                        breakdown.image_similarity,
                        breakdown.text_similarity,
                        breakdown.location_score,
                        breakdown.time_score,
                        matching_mode,
                        match_id,
                    ),
                )
            else:
                match_id = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO item_matches (
                        id, lost_item_id, found_item_id, overall_score,
                        image_similarity, text_similarity, location_score,
                        time_score, matching_mode, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        match_id,
                        lost_item_id,
                        found_item_id,
                        overall_score,
                        breakdown.image_similarity,
                        breakdown.text_similarity,
                        breakdown.location_score,
                        breakdown.time_score,
                        matching_mode,
                        now,
                    ),
                )
        match = self.get_match(match_id)
        assert match is not None
        return match

    def update_match_gemini(
        self,
        match_id: str,
        reasoning: Optional[str],
        questions: List[str],
    ) -> Optional[MatchCandidateOut]:
        with self._connect() as conn:
            conn.execute(
                "UPDATE item_matches SET gemini_reasoning = ?, verification_questions = ? WHERE id = ?",
                (reasoning, json.dumps(questions), match_id),
            )
        return self.get_match(match_id)

    def list_matches(
        self,
        item_id: Optional[str] = None,
        min_score: float = 0.0,
    ) -> List[MatchCandidateOut]:
        clauses = ["overall_score >= ?"]
        params: List[Any] = [min_score]
        if item_id:
            clauses.append("(lost_item_id = ? OR found_item_id = ?)")
            params.extend([item_id, item_id])

        where_sql = f"WHERE {' AND '.join(clauses)}"
        with self._connect() as conn:
            rows = conn.execute(
                f"SELECT * FROM item_matches {where_sql} ORDER BY overall_score DESC, created_at DESC",
                params,
            ).fetchall()
        return [self._row_to_match(r) for r in rows]

    def get_match(self, match_id: str) -> Optional[MatchCandidateOut]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM item_matches WHERE id = ?", (match_id,)).fetchone()
        return self._row_to_match(row) if row else None

    def _row_to_claim(self, row: sqlite3.Row) -> ClaimOut:
        return ClaimOut(
            id=row["id"],
            item_id=row["item_id"],
            match_id=row["match_id"],
            claimant_name=row["claimant_name"],
            claimant_email=row["claimant_email"],
            ownership_proof=row["ownership_proof"],
            verification_answers=json.loads(row["verification_answers"] or "[]"),
            status=row["status"],
            admin_notes=row["admin_notes"],
            item=self.get_item(row["item_id"]),
            created_at=_parse_dt(row["created_at"]),
            updated_at=_parse_dt(row["updated_at"]),
        )

    def create_claim(self, claim: ClaimCreate) -> ClaimOut:
        claim_id = str(uuid.uuid4())
        now = _utc_now().isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO claims (
                    id, item_id, match_id, claimant_name, claimant_email,
                    ownership_proof, verification_answers, status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
                """,
                (
                    claim_id,
                    claim.item_id,
                    claim.match_id,
                    claim.claimant_name,
                    claim.claimant_email,
                    claim.ownership_proof,
                    json.dumps(claim.verification_answers),
                    now,
                    now,
                ),
            )
            conn.execute(
                "UPDATE items SET status = 'under_review', updated_at = ? WHERE id = ? AND status = 'open'",
                (now, claim.item_id),
            )
            if claim.match_id:
                conn.execute(
                    "UPDATE item_matches SET status = 'claim_pending' WHERE id = ?",
                    (claim.match_id,),
                )
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM claims WHERE id = ?", (claim_id,)).fetchone()
        assert row is not None
        return self._row_to_claim(row)

    def list_claims(self, claimant_email: Optional[str] = None) -> List[ClaimOut]:
        with self._connect() as conn:
            if claimant_email:
                rows = conn.execute(
                    "SELECT * FROM claims WHERE LOWER(claimant_email) = LOWER(?) ORDER BY created_at DESC",
                    (claimant_email,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM claims ORDER BY created_at DESC").fetchall()
        return [self._row_to_claim(r) for r in rows]

    def update_claim(self, claim_id: str, update: ClaimUpdate) -> Optional[ClaimOut]:
        now = _utc_now().isoformat()
        with self._connect() as conn:
            existing = conn.execute("SELECT * FROM claims WHERE id = ?", (claim_id,)).fetchone()
            if not existing:
                return None
            conn.execute(
                "UPDATE claims SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?",
                (update.status, update.admin_notes, now, claim_id),
            )
            if update.status == "approved":
                conn.execute(
                    "UPDATE items SET status = 'claimed', updated_at = ? WHERE id = ?",
                    (now, existing["item_id"]),
                )
                if existing["match_id"]:
                    conn.execute(
                        "UPDATE item_matches SET status = 'confirmed' WHERE id = ?",
                        (existing["match_id"],),
                    )
            elif update.status == "handed_over":
                conn.execute(
                    "UPDATE items SET status = 'resolved', updated_at = ? WHERE id = ?",
                    (now, existing["item_id"]),
                )
            elif update.status == "rejected":
                conn.execute(
                    "UPDATE items SET status = 'open', updated_at = ? WHERE id = ?",
                    (now, existing["item_id"]),
                )
            row = conn.execute("SELECT * FROM claims WHERE id = ?", (claim_id,)).fetchone()
        return self._row_to_claim(row) if row else None

    def get_stats(self) -> DashboardStats:
        items = self.list_items()
        matches = self.list_matches(min_score=0.35)
        claims = self.list_claims()

        cat_counts: Dict[str, int] = {}
        zone_counts: Dict[str, int] = {}
        for item in items:
            cat_counts[item.category] = cat_counts.get(item.category, 0) + 1
            zone_counts[item.campus_zone] = zone_counts.get(item.campus_zone, 0) + 1

        return DashboardStats(
            total_lost=sum(1 for i in items if i.report_type == "lost"),
            total_found=sum(1 for i in items if i.report_type == "found"),
            open_reports=sum(1 for i in items if i.status in ("open", "under_review", "matched")),
            matched_pairs=len(matches),
            pending_claims=sum(1 for c in claims if c.status == "pending"),
            resolved_cases=sum(1 for i in items if i.status in ("resolved", "claimed")),
            clip_embedded_items=sum(1 for i in items if i.has_clip_embedding),
            category_counts=cat_counts,
            zone_counts=zone_counts,
        )


class SupabaseStore(BaseStore):
    """Production Supabase PostgreSQL + pgvector + Storage implementation."""

    def __init__(self, settings: Settings) -> None:
        from supabase import create_client  # type: ignore

        self.settings = settings
        key = settings.supabase_service_role_key or settings.supabase_anon_key
        self.client = create_client(settings.supabase_url, key)

    def get_status(self) -> Tuple[bool, str, str]:
        try:
            self.client.table("items").select("id").limit(1).execute()
            return True, "supabase", "Connected to Supabase PostgreSQL + pgvector."
        except Exception as exc:
            return False, "supabase_error", f"Supabase connection failed: {exc}"

    @staticmethod
    def _parse_vector(val: Any) -> Optional[List[float]]:
        if val is None:
            return None
        if isinstance(val, list):
            return [float(x) for x in val]
        if isinstance(val, str):
            return [float(x) for x in json.loads(val)]
        return None

    @staticmethod
    def _row_to_item(row: Dict[str, Any]) -> ItemOut:
        return ItemOut(
            id=str(row["id"]),
            reporter_id=row.get("reporter_id"),
            reporter_name=row["reporter_name"],
            reporter_email=row["reporter_email"],
            report_type=row["report_type"],
            category=row["category"],
            title=row["title"],
            description=row["description"],
            brand=row.get("brand"),
            color=row.get("color"),
            distinguishing_features=row.get("distinguishing_features"),
            campus_zone=row["campus_zone"],
            location_detail=row["location_detail"],
            custody_location=row.get("custody_location"),
            event_timestamp=_parse_dt(row["event_timestamp"]),
            image_url=row.get("image_url"),
            status=row.get("status", "open"),
            has_clip_embedding=bool(row.get("image_embedding")),
            ai_tags=row.get("ai_tags") or [],
            created_at=_parse_dt(row["created_at"]),
            updated_at=_parse_dt(row["updated_at"]),
        )

    def list_items(
        self,
        report_type: Optional[str] = None,
        category: Optional[str] = None,
        campus_zone: Optional[str] = None,
        status: Optional[str] = None,
        reporter_email: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[ItemOut]:
        query = self.client.table("items").select("*")
        if report_type:
            query = query.eq("report_type", report_type)
        if category:
            query = query.eq("category", category)
        if campus_zone:
            query = query.eq("campus_zone", campus_zone)
        if status:
            query = query.eq("status", status)
        if reporter_email:
            query = query.ilike("reporter_email", reporter_email)
        rows = query.order("created_at", desc=True).execute().data or []
        items = [self._row_to_item(r) for r in rows]
        if search:
            term = search.lower()
            items = [
                i
                for i in items
                if term in i.title.lower()
                or term in i.description.lower()
                or term in i.location_detail.lower()
            ]
        return items

    def get_item(self, item_id: str) -> Optional[ItemOut]:
        rows = self.client.table("items").select("*").eq("id", item_id).limit(1).execute().data
        return self._row_to_item(rows[0]) if rows else None

    def get_item_with_embeddings(
        self, item_id: str
    ) -> Tuple[Optional[ItemOut], Optional[List[float]], Optional[List[float]]]:
        rows = self.client.table("items").select("*").eq("id", item_id).limit(1).execute().data
        if not rows:
            return None, None, None
        row = rows[0]
        return (
            self._row_to_item(row),
            self._parse_vector(row.get("image_embedding")),
            self._parse_vector(row.get("text_embedding")),
        )

    def create_item(
        self,
        payload: Dict[str, Any],
        image_embedding: Optional[List[float]],
        text_embedding: Optional[List[float]],
    ) -> ItemOut:
        insert_data = {
            **payload,
            "image_embedding": image_embedding,
            "text_embedding": text_embedding,
        }
        res = self.client.table("items").insert(insert_data).execute()
        return self._row_to_item(res.data[0])

    def update_item_status(self, item_id: str, status: ItemStatus) -> Optional[ItemOut]:
        res = (
            self.client.table("items")
            .update({"status": status, "updated_at": _utc_now().isoformat()})
            .eq("id", item_id)
            .execute()
        )
        return self._row_to_item(res.data[0]) if res.data else None

    def upload_image(self, filename: str, content: bytes, content_type: str) -> str:
        ext = Path(filename).suffix.lower() or ".jpg"
        path = f"reports/{uuid.uuid4().hex}{ext}"
        bucket = self.settings.supabase_storage_bucket
        self.client.storage.from_(bucket).upload(
            path, content, file_options={"content-type": content_type}
        )
        return self.client.storage.from_(bucket).get_public_url(path)

    def _row_to_match(self, row: Dict[str, Any]) -> MatchCandidateOut:
        lost_item = self.get_item(str(row["lost_item_id"]))
        found_item = self.get_item(str(row["found_item_id"]))
        return MatchCandidateOut(
            id=str(row["id"]),
            lost_item_id=str(row["lost_item_id"]),
            found_item_id=str(row["found_item_id"]),
            overall_score=float(row["overall_score"]),
            matching_mode=row["matching_mode"],
            breakdown=MatchScoreBreakdown(
                image_similarity=row.get("image_similarity"),
                text_similarity=float(row["text_similarity"]),
                location_score=float(row["location_score"]),
                time_score=float(row["time_score"]),
                category_match=(
                    lost_item.category == found_item.category
                    if (lost_item and found_item)
                    else True
                ),
            ),
            gemini_reasoning=row.get("gemini_reasoning"),
            verification_questions=row.get("verification_questions") or [],
            status=row.get("status", "suggested"),
            lost_item=lost_item,
            found_item=found_item,
            created_at=_parse_dt(row["created_at"]),
        )

    def upsert_match(
        self,
        lost_item_id: str,
        found_item_id: str,
        overall_score: float,
        matching_mode: str,
        breakdown: MatchScoreBreakdown,
    ) -> MatchCandidateOut:
        data = {
            "lost_item_id": lost_item_id,
            "found_item_id": found_item_id,
            "overall_score": overall_score,
            "image_similarity": breakdown.image_similarity,
            "text_similarity": breakdown.text_similarity,
            "location_score": breakdown.location_score,
            "time_score": breakdown.time_score,
            "matching_mode": matching_mode,
        }
        res = (
            self.client.table("item_matches")
            .upsert(data, on_conflict="lost_item_id,found_item_id")
            .execute()
        )
        return self._row_to_match(res.data[0])

    def update_match_gemini(
        self,
        match_id: str,
        reasoning: Optional[str],
        questions: List[str],
    ) -> Optional[MatchCandidateOut]:
        res = (
            self.client.table("item_matches")
            .update({"gemini_reasoning": reasoning, "verification_questions": questions})
            .eq("id", match_id)
            .execute()
        )
        return self._row_to_match(res.data[0]) if res.data else None

    def list_matches(
        self,
        item_id: Optional[str] = None,
        min_score: float = 0.0,
    ) -> List[MatchCandidateOut]:
        query = self.client.table("item_matches").select("*").gte("overall_score", min_score)
        if item_id:
            query = query.or_(f"lost_item_id.eq.{item_id},found_item_id.eq.{item_id}")
        rows = query.order("overall_score", desc=True).execute().data or []
        return [self._row_to_match(r) for r in rows]

    def get_match(self, match_id: str) -> Optional[MatchCandidateOut]:
        rows = (
            self.client.table("item_matches").select("*").eq("id", match_id).limit(1).execute().data
        )
        return self._row_to_match(rows[0]) if rows else None

    def _row_to_claim(self, row: Dict[str, Any]) -> ClaimOut:
        return ClaimOut(
            id=str(row["id"]),
            item_id=str(row["item_id"]),
            match_id=row.get("match_id"),
            claimant_name=row["claimant_name"],
            claimant_email=row["claimant_email"],
            ownership_proof=row["ownership_proof"],
            verification_answers=row.get("verification_answers") or [],
            status=row["status"],
            admin_notes=row.get("admin_notes"),
            item=self.get_item(str(row["item_id"])),
            created_at=_parse_dt(row["created_at"]),
            updated_at=_parse_dt(row["updated_at"]),
        )

    def create_claim(self, claim: ClaimCreate) -> ClaimOut:
        res = (
            self.client.table("claims")
            .insert(
                {
                    "item_id": claim.item_id,
                    "match_id": claim.match_id,
                    "claimant_name": claim.claimant_name,
                    "claimant_email": claim.claimant_email,
                    "ownership_proof": claim.ownership_proof,
                    "verification_answers": claim.verification_answers,
                    "status": "pending",
                }
            )
            .execute()
        )
        return self._row_to_claim(res.data[0])

    def list_claims(self, claimant_email: Optional[str] = None) -> List[ClaimOut]:
        query = self.client.table("claims").select("*")
        if claimant_email:
            query = query.ilike("claimant_email", claimant_email)
        rows = query.order("created_at", desc=True).execute().data or []
        return [self._row_to_claim(r) for r in rows]

    def update_claim(self, claim_id: str, update: ClaimUpdate) -> Optional[ClaimOut]:
        res = (
            self.client.table("claims")
            .update(
                {
                    "status": update.status,
                    "admin_notes": update.admin_notes,
                    "updated_at": _utc_now().isoformat(),
                }
            )
            .eq("id", claim_id)
            .execute()
        )
        if not res.data:
            return None
        row = res.data[0]
        if update.status == "approved":
            self.update_item_status(str(row["item_id"]), "claimed")
        elif update.status == "handed_over":
            self.update_item_status(str(row["item_id"]), "resolved")
        return self._row_to_claim(row)

    def get_stats(self) -> DashboardStats:
        items = self.list_items()
        matches = self.list_matches(min_score=0.35)
        claims = self.list_claims()
        cat_counts: Dict[str, int] = {}
        zone_counts: Dict[str, int] = {}
        for item in items:
            cat_counts[item.category] = cat_counts.get(item.category, 0) + 1
            zone_counts[item.campus_zone] = zone_counts.get(item.campus_zone, 0) + 1
        return DashboardStats(
            total_lost=sum(1 for i in items if i.report_type == "lost"),
            total_found=sum(1 for i in items if i.report_type == "found"),
            open_reports=sum(1 for i in items if i.status in ("open", "under_review", "matched")),
            matched_pairs=len(matches),
            pending_claims=sum(1 for c in claims if c.status == "pending"),
            resolved_cases=sum(1 for i in items if i.status in ("resolved", "claimed")),
            clip_embedded_items=sum(1 for i in items if i.has_clip_embedding),
            category_counts=cat_counts,
            zone_counts=zone_counts,
        )


def build_store(settings: Settings) -> BaseStore:
    if settings.supabase_configured:
        return SupabaseStore(settings)
    return LocalSQLiteStore(settings)

