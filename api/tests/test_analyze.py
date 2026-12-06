import pytest

from app import analyze as analyze_module
from app.models import AnalyzeRequest, Damage
from app.vision import VisionRequestError


def _damage() -> Damage:
    return Damage(
        type="scratch",
        location="left",
        severity="minor",
        cost_min=2000,
        cost_max=6000,
        bbox=[1, 2, 3, 4],
        confidence=0.8,
    )


def test_analyze_images_aggregates(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(analyze_module, "analyze_image_url", lambda _url: [_damage()])

    result = analyze_module.analyze_images(
        AnalyzeRequest(
            pickup_urls=["https://example.com/pickup.jpg"],
            return_urls=["https://example.com/return.jpg"],
        )
    )

    assert len(result.damages) == 2
    assert result.total_cost_min == 4000
    assert result.total_cost_max == 12000
    assert "2 damage(s)" in result.summary


def test_analyze_images_without_photos() -> None:
    result = analyze_module.analyze_images(AnalyzeRequest())

    assert result.damages == []
    assert result.summary == "No photos supplied."


def test_analyze_images_all_failed(monkeypatch: pytest.MonkeyPatch) -> None:
    def fail(_url: str) -> list[Damage]:
        raise VisionRequestError("upstream unavailable")

    monkeypatch.setattr(analyze_module, "analyze_image_url", fail)

    with pytest.raises(VisionRequestError):
        analyze_module.analyze_images(
            AnalyzeRequest(pickup_urls=["https://example.com/a.jpg"])
        )
