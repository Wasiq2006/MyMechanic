"""Damage analysis orchestration.

Roboflow supplies detections; this module aggregates them into the API
response and keeps pickup/return photos on the same result for now.
"""

import logging
from concurrent.futures import ThreadPoolExecutor

from .models import AnalyzeRequest, AnalyzeResponse
from .vision import (
    VisionConfigError,
    VisionRateLimitError,
    VisionRequestError,
    analyze_image_url,
)

logger = logging.getLogger(__name__)
MAX_CONCURRENT_REQUESTS = 4


def analyze_images(payload: AnalyzeRequest) -> AnalyzeResponse:
    urls = [*payload.pickup_urls, *payload.return_urls]
    if not urls:
        return AnalyzeResponse(summary="No photos supplied.")

    damages = []
    failures = 0
    rate_limited = False

    def analyze_one(url: str):
        try:
            return analyze_image_url(url), None
        except VisionConfigError as exc:
            return None, exc
        except VisionRequestError as exc:
            return None, exc

    with ThreadPoolExecutor(max_workers=min(MAX_CONCURRENT_REQUESTS, len(urls))) as pool:
        outcomes = list(pool.map(analyze_one, urls))

    for index, (url, (photo_damages, error)) in enumerate(zip(urls, outcomes), start=1):
        if error:
            if isinstance(error, VisionConfigError):
                raise error
            failures += 1
            rate_limited = rate_limited or isinstance(error, VisionRateLimitError)
            # Keep upstream failure details in server logs, not the client
            # response, which may contain private photo URLs or provider data.
            logger.warning(
                "Roboflow analysis failed for photo %d/%d: %s",
                index,
                len(urls),
                error,
            )
        else:
            damages.extend(damage.model_copy(update={"source_url": url}) for damage in photo_damages or [])

    if failures == len(urls):
        if rate_limited:
            raise VisionRateLimitError("All image analyses were rate limited")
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
