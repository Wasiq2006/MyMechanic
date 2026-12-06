"""Run the configured Roboflow SDK against one local image or image URL.

Install requirements-inference.txt first.
Usage from api/: python run_inference.py /path/to/car.jpg
"""

import argparse
import json
import os

from dotenv import load_dotenv
from inference_sdk import InferenceConfiguration, InferenceHTTPClient

from app.vision import _config, parse_predictions


def main() -> None:
    load_dotenv()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", help="Local image path or publicly reachable image URL")
    args = parser.parse_args()

    api_key, model_id, min_confidence, _timeout = _config()
    api_url = os.getenv("ROBOFLOW_API_URL", "https://serverless.roboflow.com")
    client = InferenceHTTPClient(api_url=api_url, api_key=api_key).configure(
        InferenceConfiguration(api_key_transport="header")
    )
    result = client.infer(args.image, model_id=model_id)
    damages = parse_predictions(result, min_confidence=min_confidence)
    print(
        json.dumps(
            {
                "model_id": model_id,
                "raw_result": result,
                "damages": [damage.model_dump() for damage in damages],
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
