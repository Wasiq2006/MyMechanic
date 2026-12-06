from typing import Literal

from pydantic import BaseModel, Field, model_validator

DamageType = Literal["dent", "scratch", "crack", "broken_part", "other"]
Severity = Literal["minor", "moderate", "severe"]


class AnalyzeRequest(BaseModel):
    pickup_urls: list[str] = Field(default_factory=list)
    return_urls: list[str] = Field(default_factory=list)
    vehicle_label: str = ""

    @model_validator(mode="after")
    def limit_photo_count(self) -> "AnalyzeRequest":
        if len(self.pickup_urls) + len(self.return_urls) > 10:
            raise ValueError("A maximum of 10 photos may be analyzed at once.")
        return self


class Damage(BaseModel):
    type: DamageType
    location: str
    severity: Severity
    cost_min: int = Field(ge=0)
    cost_max: int = Field(ge=0)
    bbox: list[int] | None = None
    confidence: float = Field(ge=0, le=1)
    source_url: str | None = None


class AnalyzeResponse(BaseModel):
    damages: list[Damage] = Field(default_factory=list)
    total_cost_min: int = 0
    total_cost_max: int = 0
    summary: str = ""
