"""Damage analysis placeholder.

Sumaid: replace `analyze_images` with the real vision-model integration.
Keep the response shape aligned with docs/architecture.md and README.
"""

from .models import AnalyzeRequest, AnalyzeResponse


def analyze_images(payload: AnalyzeRequest) -> AnalyzeResponse:
    # TODO: call vision model with pickup/return image URLs and parse damage JSON.
    # For now, return a safe empty result so the API contract is usable end-to-end.
    _ = payload
    return AnalyzeResponse(
        damages=[],
        total_cost_min=0,
        total_cost_max=0,
        summary="No analysis performed yet (AI service placeholder).",
    )
