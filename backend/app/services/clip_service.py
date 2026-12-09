from __future__ import annotations

import io
import logging
from typing import List, Optional, Tuple

import numpy as np
from PIL import Image

from app.config import Settings

logger = logging.getLogger(__name__)


class CLIPService:
    """Real CLIP embedding service using open_clip when installed.

    Never fabricates random or placeholder embeddings: if torch/open_clip are not
    installed or disabled, status reports unavailable and embedding calls return None.
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._model = None
        self._preprocess = None
        self._tokenizer = None
        self._torch = None
        self._load_attempted = False
        self._error: Optional[str] = None

    def _ensure_loaded(self) -> bool:
        if not self.settings.enable_clip:
            self._error = "CLIP disabled via ENABLE_CLIP=false."
            return False

        if self._model is not None:
            return True

        if self._load_attempted:
            return False

        self._load_attempted = True
        try:
            import open_clip  # type: ignore
            import torch  # type: ignore

            device = "cuda" if torch.cuda.is_available() else "cpu"
            model, _, preprocess = open_clip.create_model_and_transforms(
                self.settings.clip_model_name,
                pretrained=self.settings.clip_pretrained,
                device=device,
            )
            model.eval()
            tokenizer = open_clip.get_tokenizer(self.settings.clip_model_name)

            self._torch = torch
            self._model = model
            self._preprocess = preprocess
            self._tokenizer = tokenizer
            self._device = device
            self._error = None
            logger.info(
                "Loaded CLIP model %s (%s) on %s",
                self.settings.clip_model_name,
                self.settings.clip_pretrained,
                device,
            )
            return True
        except ImportError as exc:
            self._error = (
                "CLIP libraries (open-clip-torch / torch) are not installed. "
                "Install backend/requirements-clip.txt to enable visual embeddings."
            )
            logger.info("CLIP unavailable: %s", exc)
            return False
        except Exception as exc:
            self._error = f"CLIP initialization failed: {exc}"
            logger.warning("CLIP init error: %s", exc)
            return False

    def get_status(self) -> Tuple[bool, str, str]:
        """Returns (available, mode, detail) without forcing heavy downloads on health check if missing."""
        if not self.settings.enable_clip:
            return False, "disabled", "CLIP disabled via ENABLE_CLIP=false."

        if self._model is not None:
            return (
                True,
                f"open_clip:{self.settings.clip_model_name}",
                f"Active ({self.settings.clip_model_name} / {self.settings.clip_pretrained}).",
            )

        # Lightweight import probe so /api/health stays fast
        try:
            import importlib.util

            has_open_clip = importlib.util.find_spec("open_clip") is not None
            has_torch = importlib.util.find_spec("torch") is not None
            if not (has_open_clip and has_torch):
                return (
                    False,
                    "unavailable",
                    "Install backend/requirements-clip.txt (open-clip-torch + torch) to enable CLIP visual embeddings.",
                )
            return (
                True,
                f"open_clip:{self.settings.clip_model_name} (lazy)",
                "CLIP dependencies installed; model loads on first image/text embedding.",
            )
        except Exception as exc:
            return False, "unavailable", f"CLIP probe failed: {exc}"

    def embed_image_bytes(self, image_bytes: bytes) -> Optional[List[float]]:
        if not self._ensure_loaded():
            return None

        assert self._torch is not None
        assert self._model is not None
        assert self._preprocess is not None

        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        image_tensor = self._preprocess(image).unsqueeze(0).to(self._device)

        with self._torch.no_grad():
            features = self._model.encode_image(image_tensor)
            features = features / features.norm(dim=-1, keepdim=True)
            vector = features.squeeze(0).cpu().numpy().astype(np.float32)
        return vector.tolist()

    def embed_text(self, text: str) -> Optional[List[float]]:
        if not text.strip() or not self._ensure_loaded():
            return None

        assert self._torch is not None
        assert self._model is not None
        assert self._tokenizer is not None

        tokens = self._tokenizer([text.strip()]).to(self._device)
        with self._torch.no_grad():
            features = self._model.encode_text(tokens)
            features = features / features.norm(dim=-1, keepdim=True)
            vector = features.squeeze(0).cpu().numpy().astype(np.float32)
        return vector.tolist()

    @staticmethod
    def cosine_similarity(vec_a: Optional[List[float]], vec_b: Optional[List[float]]) -> Optional[float]:
        if not vec_a or not vec_b or len(vec_a) != len(vec_b):
            return None
        a = np.asarray(vec_a, dtype=np.float32)
        b = np.asarray(vec_b, dtype=np.float32)
        denom = float(np.linalg.norm(a) * np.linalg.norm(b))
        if denom == 0.0:
            return None
        # Map cosine [-1, 1] safely into [0, 1]
        raw = float(np.dot(a, b) / denom)
        return round(max(0.0, min(1.0, (raw + 1.0) / 2.0 if raw < 0 else raw)), 4)

