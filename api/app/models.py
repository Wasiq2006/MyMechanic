from typing import Literal

from pydantic import BaseModel, Field


DamageType = Literal["dent", "scratch", "crack", "broken_part", "other"]
Severity = Literal["minor", "moderate", "severe"]


class AnalyzeRequest(BaseModel):
    pickup_urls: list[str] = Field(default_factory=list)
    return_urls: list[str] = Field(default_factory=list)
    vehicle_label: str = ""


class Damage(BaseModel):
    type: DamageType
    location: str
    severity: Severity
    cost_min: int = Field(ge=0)
    cost_max: int = Field(ge=0)
    bbox: list[int] | None = None
    confidence: float = Field(ge=0, le=1)


class AnalyzeResponse(BaseModel):
    damages: list[Damage] = Field(default_factory=list)
    total_cost_min: int = 0
    total_cost_max: int = 0
    summary: str = ""
