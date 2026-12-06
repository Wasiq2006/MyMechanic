from typing import Self

import pytest

from app.vision import (
    VisionConfigError,
    analyze_image_url,
    estimate_location,
    estimate_severity,
    normalize_damage_type,
    normalize_severity,
    parse_predictions,
)


def test_normalize_damage_type() -> None:
    assert normalize_damage_type("Dents") == "dent"
    assert normalize_damage_type("glass crack") == "crack"
    assert normalize_damage_type("broken part") == "broken_part"
    assert normalize_damage_type("scuff mark") == "scratch"
    assert normalize_damage_type("object") == "other"
    assert normalize_damage_type("0 0.260254 0.673340 0.213867 0.124023") == "other"
    assert normalize_damage_type("unknown") == "other"


def test_normalize_severity() -> None:
    assert normalize_severity("severe") == "severe"
    assert normalize_severity("moderate-damage") == "moderate"
    assert normalize_severity("Minor") == "minor"
    assert normalize_severity("dent") is None
    assert normalize_severity("object") is None
    assert normalize_severity("yellow") is None


def test_estimate_severity() -> None:
    assert estimate_severity(100, 100, 1000, 1000) == "minor"
    assert estimate_severity(200, 200, 1000, 1000) == "moderate"
    assert estimate_severity(400, 400, 1000, 1000) == "severe"
    assert estimate_severity(0, 0, 0, 0) == "moderate"


def test_estimate_location() -> None:
    assert estimate_location(500, 500, 1000, 1000) == "center"
    assert estimate_location(100, 100, 1000, 1000) == "upper left"
    assert estimate_location(900, 500, 1000, 1000) == "right"
    assert estimate_location(0, 0, 0, 0) == "unknown"


def test_parse_predictions() -> None:
    payload = {
        "image": {"width": 1000, "height": 1000},
        "predictions": [
            {
                "x": 500,
                "y": 250,
                "width": 200,
                "height": 200,
                "confidence": 0.9,
                "class": "dent",
            },
            {
                "x": 500,
                "y": 500,
                "width": 100,
                "height": 100,
                "confidence": 0.1,
                "class": "scratch",
            },
        ],
    }

    damages = parse_predictions(payload, min_confidence=0.4)

    assert len(damages) == 1
    damage = damages[0]
    assert damage.type == "dent"
    assert damage.severity == "moderate"
    assert damage.location == "upper"
    assert damage.bbox == [400, 150, 200, 200]
    assert damage.cost_min == 8000
    assert damage.cost_max == 20000


def test_parse_predictions_uses_severity_class() -> None:
    payload = {
        "image": {"width": 1000, "height": 1000},
        "predictions": [
            {
                "x": 500,
                "y": 500,
                "width": 50,
                "height": 50,
                "confidence": 0.8,
                "class": "severe",
            }
        ],
    }

    damages = parse_predictions(payload, min_confidence=0.4)

    assert len(damages) == 1
    damage = damages[0]
    # The model classifies severity, not damage type.
    assert damage.type == "other"
    assert damage.severity == "severe"
    assert damage.cost_min == 20000
    assert damage.cost_max == 50000


def test_analyze_image_url_requires_config(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ROBOFLOW_API_KEY", raising=False)
    monkeypatch.delenv("ROBOFLOW_MODEL_ID", raising=False)

    with pytest.raises(VisionConfigError):
        analyze_image_url("https://example.com/car.jpg")


def test_analyze_image_url_sends_key_in_header(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    captured: dict[str, object] = {}

    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, object]:
            return {
                "image": {"width": 100, "height": 100},
                "predictions": [],
            }

    class FakeClient:
        def __init__(self, *args: object, **kwargs: object) -> None:
            pass

        def __enter__(self) -> Self:
            return self

        def __exit__(self, *args: object) -> bool:
            return False

        def post(self, url: str, **kwargs: object) -> FakeResponse:
            captured["url"] = url
            captured["kwargs"] = kwargs
            return FakeResponse()

    monkeypatch.setenv("ROBOFLOW_API_KEY", "test-key")
    monkeypatch.setenv("ROBOFLOW_MODEL_ID", "car_damage_severity-cnfnt/3")
    monkeypatch.setattr("app.vision.httpx.Client", FakeClient)

    damages = analyze_image_url("https://example.com/car.jpg")

    assert damages == []
    assert str(captured["url"]).endswith("/car_damage_severity-cnfnt/3")
    kwargs = captured["kwargs"]
    assert isinstance(kwargs, dict)
    assert kwargs["headers"]["Authorization"] == "Bearer test-key"
    assert kwargs["params"] == {"image": "https://example.com/car.jpg"}
