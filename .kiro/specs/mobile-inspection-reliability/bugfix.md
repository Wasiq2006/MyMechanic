# Bugfix Requirements Document

## Introduction

On the deployed Vercel site, submitting an inspection from a phone on mobile data fails with `TypeError: Failed to fetch` (Chrome) or `TypeError: NetworkError when attempting to fetch resource.` (Firefox). It can fail at any step: "Creating inspection…", "Uploading photo X of Y…", or "Running AI damage scan…". The same flow works on a desktop browser.

The camera page sends full-size phone photos (often 3–12 MB each) directly to Supabase Storage, makes every request exactly once with no retry, and keeps the `/api/analyze` request open while the API analyses photos one at a time with up to a 30-second wait each. One dropped connection or a backgrounded tab on an unstable mobile link therefore fails the whole inspection. The error shown does not say which step failed.

This document also covers related defects found in the same flow:
- The 15 MB size check runs too late.
- Saved damages are not linked to their photo.
- Roboflow rate limits are not reported clearly.
- One README prerequisite line is out of date.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a phone submits photos for an inspection THEN the system uploads each photo at its original resolution and file size

1.2 WHEN a Supabase request (inspection insert, photo upload, photo row insert, damage insert, or status update) hits a transient network failure THEN the system aborts the whole inspection on the first failure without retrying

1.3 WHEN the `/api/analyze` request hits a transient network failure, or the API returns HTTP 502, 503, or 504 THEN the system aborts the inspection without retrying

1.4 WHEN a request fails with a network error THEN the system shows only the raw browser message (for example `TypeError: Failed to fetch`) without naming the step or photo that failed

1.5 WHEN `/api/analyze` receives several photo URLs THEN the system analyses them one after another, so the request can stay open for up to 30 seconds multiplied by the number of photos

1.6 WHEN the user selects any photo larger than 15 MB THEN the system first creates the inspection and uploads the earlier photos, and only then rejects the oversized file

1.7 WHEN the analysis returns damages THEN the system stores each damage row with `photo_id` set to null, because the API response does not say which photo produced each damage

1.8 WHEN Roboflow responds with HTTP 429 for every photo THEN the system returns a generic HTTP 502 "All image analyses failed" error that does not tell the user the service is busy

1.9 WHEN a developer reads the README prerequisites THEN the system documentation states that the project needs Python 3.11–3.13 because of `inference-sdk`, although only the optional `run_inference.py` script uses that library

### Expected Behavior (Correct)

2.1 WHEN a phone submits a photo that the browser can decode THEN the system SHALL downscale it so its longest edge is at most 1600 pixels and re-encode it as JPEG at quality 0.8 before upload, and SHALL upload the original file unchanged if decoding fails

2.2 WHEN a Supabase request in the inspection flow hits a transient network failure THEN the system SHALL retry it up to 3 attempts in total with increasing delays, and a retry SHALL NOT create a duplicate inspection, photo object, photo row, or damage row

2.3 WHEN the `/api/analyze` request hits a transient network failure or returns HTTP 502, 503, or 504 THEN the system SHALL retry it up to 3 attempts in total with increasing delays

2.4 WHEN a step still fails after its retries THEN the system SHALL show a message that names the step (and the photo number for uploads), says the connection was lost when the cause is a network error, and tells the user they can try again

2.5 WHEN `/api/analyze` receives several photo URLs THEN the system SHALL analyse them concurrently with at most 4 Roboflow requests in flight, SHALL use a default per-photo timeout of 20 seconds, and SHALL return damages in the same order as the input URLs

2.6 WHEN the user submits more than 10 photos, or any photo larger than 15 MB THEN the system SHALL reject the submission before creating an inspection or uploading any photo, and SHALL name the offending file or the photo limit in the message

2.7 WHEN the analysis returns damages THEN the system SHALL include the source image URL on each damage, and the web app SHALL store each damage row with `photo_id` set to the matching inspection photo

2.8 WHEN Roboflow responds with HTTP 429 for a photo THEN the system SHALL retry that photo once after the `Retry-After` delay capped at 5 seconds (2 seconds when the header is missing), and WHEN every photo still fails with at least one HTTP 429 THEN the system SHALL return HTTP 429 with a message saying the AI service is busy

2.9 WHEN a developer reads the README prerequisites THEN the system documentation SHALL state Python 3.11+ for the API and limit the 3.11–3.13 range to the optional `run_inference.py` script

### Unchanged Behavior (Regression Prevention)

3.1 WHEN every request succeeds on the first attempt THEN the system SHALL CONTINUE TO create one inspection, one storage object and one `inspection_photos` row per photo, and the damage rows, mark the inspection `complete`, and open `/report/{report_token}`

3.2 WHEN a step fails after all retries, or with a non-retryable error THEN the system SHALL CONTINUE TO mark an already-created inspection as `failed`

3.3 WHEN `/api/analyze` is called with no photo URLs THEN the system SHALL CONTINUE TO return an empty result with the summary "No photos supplied."

3.4 WHEN Roboflow is not configured THEN the system SHALL CONTINUE TO return HTTP 503 with the configuration error

3.5 WHEN some photos fail and others succeed THEN the system SHALL CONTINUE TO return the successful damages, the totals as sums of their cost ranges, and a summary that counts the failed photos

3.6 WHEN `/api/analyze` returns a 4xx error other than 429 THEN the system SHALL CONTINUE TO fail the inspection without retrying

3.7 WHEN Roboflow is called THEN the system SHALL CONTINUE TO send the API key only in the `Authorization: Bearer` header and keep upstream error details out of client responses

3.8 WHEN a report page loads an inspection THEN the system SHALL CONTINUE TO display its photos, damages, totals, and summary, including older damage rows whose `photo_id` is null
