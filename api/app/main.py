import os

from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .analyze import analyze_images
from .models import AnalyzeRequest, AnalyzeResponse
from .vision import VisionConfigError, VisionRateLimitError, VisionRequestError

load_dotenv()

app = FastAPI(title="MyMechanic API", version="0.1.0")

allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

router = APIRouter()


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    try:
        return analyze_images(payload)
    except VisionConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except VisionRateLimitError as exc:
        raise HTTPException(
            status_code=429,
            detail="The AI service is busy. Please try again in a minute.",
        ) from exc
    except VisionRequestError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


# Serve routes at both root (internal service binding & local dev) and /api
# (if the API service is exposed under /api/(.*) in vercel.json).
app.include_router(router)
app.include_router(router, prefix="/api")
