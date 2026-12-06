"""Roboflow hosted inference integration.

The model is selected with ROBOFLOW_MODEL_ID, so a different free Roboflow
model can be swapped in without changing application code.
"""

import os
import re
import time
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from typing import Any

import httpx

from .models import Damage, DamageType, Severity

DEFAULT_API_URL = "https://serverless.roboflow.com"
DEFAULT_MIN_CONFIDENCE = 0.4
DEFAULT_TIMEOUT_SECONDS = 20.0
_sleep = time.sleep

# PKR repair estimate ranges. These are estimates for decision support, not quotes.
COST_TABLE: dict[DamageType, dict[Severity, tuple[int, int]]] = {
    "dent": {
        "minor": (3000, 8000),
        "moderate": (8000, 20000),
        "severe": (20000, 50000),
    },
    "scratch": {
        "minor": (2000, 6000),
        "moderate": (6000, 15000),
        "severe": (15000, 30000),
    },
    "crack": {
        "minor": (4000, 10000),
        "moderate": (10000, 25000),
        "severe": (25000, 60000),
    },
    "broken_part": {
        "minor": (5000, 15000),
        "moderate": (15000, 40000),
        "severe": (40000, 100000),
    },
    "other": {
        "minor": (2000, 8000),
        "moderate": (8000, 20000),
        "severe": (20000, 50000),
    },
}

# Roboflow class names vary by model. Match on keywords, first match wins.
CLASS_KEYWORDS: tuple[tuple[str, DamageType], ...] = (
    ("broken", "broken_part"),
    ("missing", "broken_part"),
    ("shatter", "broken_part"),
    ("dent", "dent"),
    ("scratch", "scratch"),
    ("scuff", "scratch"),
    ("crack", "crack"),
)

# Some models classify severity directly instead of damage type. When the
# class name is a severity label we trust it over the bounding-box heuristic.
SEVERITY_LABELS: tuple[tuple[str, Severity], ...] = (
    ("severe", "severe"),
    ("major", "severe"),
    ("moderate", "moderate"),
    ("medium", "moderate"),
    ("minor", "minor"),
    ("light", "minor"),
    ("low", "minor"),
)

SEVERE_AREA_RATIO = 0.08
MODERATE_AREA_RATIO = 0.02


class VisionError(Exception):
    """Base class for vision failures."""


class VisionConfigError(VisionError):
    """Raised when Roboflow is not configured."""


class VisionRequestError(VisionError):
    """Raised when a Roboflow request fails."""


class VisionRateLimitError(VisionRequestError):
    """Raised when Roboflow continues rate limiting after one retry."""


def parse_retry_after(value: str | None, *, now: datetime | None = None) -> float:
    """Parse Retry-After seconds or HTTP date, clamped to 0–5s (default 2s)."""
    if value is None:
        return 2.0
    try:
        delay = float(value.strip())
    except (ValueError, AttributeError):
        try:
            target = parsedate_to_datetime(value)
            if target.tzinfo is None:
                target = target.replace(tzinfo=UTC)
            current = now or datetime.now(UTC)
            if current.tzinfo is None:
                current = current.replace(tzinfo=UTC)
            delay = (target - current).total_seconds()
        except (TypeError, ValueError, OverflowError):
            return 2.0
    return min(5.0, max(0.0, delay))


def normalize_damage_type(raw: str) -> DamageType:
    text = raw.strip().lower().replace("_", " ").replace("-", " ")
    for keyword, damage_type in CLASS_KEYWORDS:
        if keyword in text:
            return damage_type
    return "other"


def normalize_severity(raw: str) -> Severity | None:
    """Return a severity if the class name encodes one, else None."""
    text = raw.strip().lower().replace("_", " ").replace("-", " ")
    for keyword, severity in SEVERITY_LABELS:
        if re.search(rf"\b{re.escape(keyword)}\b", text):
            return severity
    return None


def estimate_severity(
    box_width: float,
    box_height: float,
    image_width: float,
    image_height: float,
) -> Severity:
    if image_width <= 0 or image_height <= 0 or box_width <= 0 or box_height <= 0:
        return "moderate"
    ratio = (box_width * box_height) / (image_width * image_height)
    if ratio >= SEVERE_AREA_RATIO:
        return "severe"
    if ratio >= MODERATE_AREA_RATIO:
        return "moderate"
    return "minor"


def estimate_location(
    x: float,
    y: float,
    image_width: float,
    image_height: float,
) -> str:
    """Return an image-relative location such as "upper left" or "center"."""
    if image_width <= 0 or image_height <= 0:
        return "unknown"
    if x < image_width / 3:
        horizontal = "left"
    elif x > 2 * image_width / 3:
        horizontal = "right"
    else:
        horizontal = "center"
    if y < image_height / 3:
        vertical = "upper"
    elif y > 2 * image_height / 3:
        vertical = "lower"
    else:
        vertical = "middle"

    if horizontal == "center" and vertical == "middle":
        return "center"
    if horizontal == "center":
        return vertical
    if vertical == "middle":
        return horizontal
    return f"{vertical} {horizontal}"


def cost_range(damage_type: DamageType, severity: Severity) -> tuple[int, int]:
    return COST_TABLE[damage_type][severity]


def parse_predictions(
    payload: dict[str, Any],
    *,
    min_confidence: float = DEFAULT_MIN_CONFIDENCE,
) -> list[Damage]:
    image = payload.get("image") or {}
    image_width = float(image.get("width") or 0)
    image_height = float(image.get("height") or 0)

    damages: list[Damage] = []
    for prediction in payload.get("predictions") or []:
        confidence = float(prediction.get("confidence") or 0)
        if confidence < min_confidence:
            continue

        width = float(prediction.get("width") or 0)
        height = float(prediction.get("height") or 0)
        raw_class = str(prediction.get("class") or "")
        damage_type = normalize_damage_type(raw_class)
        severity = normalize_severity(raw_class) or estimate_severity(
            width, height, image_width, image_height
        )
        cost_min, cost_max = cost_range(damage_type, severity)
        x = float(prediction.get("x") or 0)
        y = float(prediction.get("y") or 0)

        damages.append(
            Damage(
                type=damage_type,
                location=estimate_location(x, y, image_width, image_height),
                severity=severity,
                cost_min=cost_min,
                cost_max=cost_max,
                bbox=[
                    round(x - width / 2),
                    round(y - height / 2),
                    round(width),
                    round(height),
                ],
                confidence=confidence,
            )
        )
    return damages


def _config() -> tuple[str, str, float, float]:
    api_key = os.getenv("ROBOFLOW_API_KEY", "").strip()
    model_id = os.getenv("ROBOFLOW_MODEL_ID", "").strip().strip("/")
    if not api_key:
        raise VisionConfigError("ROBOFLOW_API_KEY is not set")
    if not model_id:
        raise VisionConfigError("ROBOFLOW_MODEL_ID is not set")

    try:
        min_confidence = float(
            os.getenv("ROBOFLOW_MIN_CONFIDENCE", str(DEFAULT_MIN_CONFIDENCE))
        )
        timeout = float(
            os.getenv("ROBOFLOW_TIMEOUT_SECONDS", str(DEFAULT_TIMEOUT_SECONDS))
        )
    except ValueError as exc:
        raise VisionConfigError("Roboflow numeric settings are invalid") from exc

    return api_key, model_id, min_confidence, timeout


def analyze_image_url(image_url: str) -> list[Damage]:
    """Run the configured Roboflow model against an image URL or path."""
    api_key, model_id, min_confidence, timeout = _config()
    base_url = os.getenv("ROBOFLOW_API_URL", DEFAULT_API_URL).rstrip("/")
    endpoint = f"{base_url}/{model_id}"

    try:
        with httpx.Client(timeout=timeout, follow_redirects=True) as client:
            for attempt in range(2):
                response = client.post(
                    endpoint,
                    params={"image": image_url},
                    headers={"Authorization": f"Bearer {api_key}"},
                )
                if getattr(response, "status_code", 200) != 429:
                    break
                if attempt == 1:
                    raise VisionRateLimitError("Roboflow rate limit persisted after retry")
                _sleep(parse_retry_after(response.headers.get("Retry-After")))
            response.raise_for_status()
            payload = response.json()
    except VisionRateLimitError:
        raise
    except httpx.HTTPStatusError as exc:
        detail = exc.response.text[:200].strip()
        raise VisionRequestError(
            f"Roboflow returned HTTP {exc.response.status_code}: {detail}"
        ) from exc
    except httpx.RequestError as exc:
        raise VisionRequestError(
            f"Roboflow request failed ({type(exc).__name__})"
        ) from exc
    except ValueError as exc:
        raise VisionRequestError("Roboflow returned invalid JSON") from exc

    if not isinstance(payload, dict):
        raise VisionRequestError("Roboflow returned an unexpected response")
    return parse_predictions(payload, min_confidence=min_confidence)
