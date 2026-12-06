"""Damage analysis orchestration.

Roboflow supplies detections; this module aggregates them into the API
response and keeps pickup/return photos on the same result for now.
"""

import logging

from .models import AnalyzeRequest, AnalyzeResponse
from .vision import VisionConfigError, VisionRequestError, analyze_image_url

logger = logging.getLogger(__name__)


def analyze_images(payload: AnalyzeRequest) -> AnalyzeResponse:
    urls = [*payload.pickup_urls, *payload.return_urls]
    if not urls:
        return AnalyzeResponse(summary="No photos supplied.")

    damages = []
    failures = 0
    for index, url in enumerate(urls, start=1):
        try:
            damages.extend(analyze_image_url(url))
        except VisionConfigError:
            raise
        except VisionRequestError as exc:
            failures += 1
            # Keep upstream failure details in server logs, not the client
            # response, which may contain private photo URLs or provider data.
            logger.warning(
                "Roboflow analysis failed for photo %d/%d: %s",
                index,
                len(urls),
                exc,
            )

    if failures == len(urls):
        raise VisionRequestError("All image analyses failed")

    total_min = sum(damage.cost_min for damage in damages)
    total_max = sum(damage.cost_max for damage in damages)

    if damages:
        summary = f"{len(damages)} damage(s) detected across {len(urls)} photo(s)."
    else:
        summary = f"No damage detected across {len(urls)} photo(s)."
    if failures:
        summary += f" {failures} photo(s) could not be analyzed."

    return AnalyzeResponse(
        damages=damages,
        total_cost_min=total_min,
        total_cost_max=total_max,
        summary=summary,
    )
