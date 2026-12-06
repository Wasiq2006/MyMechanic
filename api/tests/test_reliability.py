import time
from threading import Lock

import pytest
from fastapi import HTTPException

from app import analyze as analyze_module
from app.main import analyze as analyze_endpoint
from app.models import AnalyzeRequest, Damage
from app.vision import VisionRateLimitError, parse_retry_after


def damage() -> Damage:
    return Damage(
        type="scratch", location="left", severity="minor", cost_min=2000,
        cost_max=6000, confidence=0.8,
    )


def test_request_rejects_more_than_ten_photos() -> None:
    with pytest.raises(ValueError):
        AnalyzeRequest(pickup_urls=[f"https://example.test/{i}.jpg" for i in range(11)])


def test_retry_after_is_clamped_and_defaults() -> None:
    assert parse_retry_after("-20") == 0
    assert parse_retry_after("20") == 5
    assert parse_retry_after("not a date") == 2
    assert parse_retry_after(None) == 2


def test_concurrent_analysis_preserves_order_and_sources(monkeypatch: pytest.MonkeyPatch) -> None:
    lock = Lock()
    in_flight = 0
    maximum = 0

    def fake(url: str) -> list[Damage]:
        nonlocal in_flight, maximum
        with lock:
            in_flight += 1
            maximum = max(maximum, in_flight)
        time.sleep(0.05)
        with lock:
            in_flight -= 1
        return [damage()]

    monkeypatch.setattr(analyze_module, "analyze_image_url", fake)
    urls = [f"https://example.test/{i}.jpg" for i in range(8)]
    response = analyze_module.analyze_images(AnalyzeRequest(pickup_urls=urls))

    assert maximum > 1
    assert maximum <= 4
    assert [item.source_url for item in response.damages] == urls


def test_all_rate_limited_returns_429(monkeypatch: pytest.MonkeyPatch) -> None:
    def fail(_url: str) -> list[Damage]:
        raise VisionRateLimitError("private provider details")

    monkeypatch.setattr(analyze_module, "analyze_image_url", fail)
    with pytest.raises(HTTPException) as exc_info:
        analyze_endpoint(AnalyzeRequest(pickup_urls=["https://img.test/a.jpg"]))
    assert exc_info.value.status_code == 429
    assert "private provider details" not in str(exc_info.value.detail)


def test_partial_failure_keeps_successful_damage(monkeypatch: pytest.MonkeyPatch) -> None:
    def fake(url: str) -> list[Damage]:
        if url.endswith("bad.jpg"):
            from app.vision import VisionRequestError
            raise VisionRequestError("upstream down")
        return [damage()]

    monkeypatch.setattr(analyze_module, "analyze_image_url", fake)
    result = analyze_module.analyze_images(
        AnalyzeRequest(pickup_urls=["https://img.test/good.jpg", "https://img.test/bad.jpg"])
    )
    assert len(result.damages) == 1
    assert result.damages[0].source_url == "https://img.test/good.jpg"
    assert result.total_cost_min == 2000
    assert "1 photo(s) could not be analyzed" in result.summary
