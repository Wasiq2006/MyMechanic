# Implementation Plan

## Overview

The tasks run in order:
1. Add test tooling and move the submit flow into a testable module without changing its behaviour.
2. Write exploration tests that fail on the current code, and preservation tests that pass on it.
3. Fix the API, then the web flow.
4. Update the README.
5. Run the full regression check.

The API work is in Python (pytest + Hypothesis). The web work is in TypeScript (Vitest + fast-check).

## Tasks

- [ ] 1. Set up test tooling and isolate the submit flow
  - [x] 1.1 Add Hypothesis to the API test dependencies
    - Add `hypothesis>=6.100` under `# dev/test` in `api/requirements.txt`
    - Confirm `pytest` still collects and passes the existing 12 tests
    - _Requirements: 2.5, 2.8_
  - [x] 1.2 Add Vitest and fast-check to the web app
    - Add `vitest` and `fast-check` as dev dependencies and a `"test": "vitest --run"` script in `web/package.json`
    - Create `web/vitest.config.ts` with the Node environment and the `@/` → `src/` alias
    - Add an `npm test` step after Lint in the web job of `.github/workflows/ci.yml`
    - _Requirements: 2.1, 2.2, 2.3, 2.6, 2.7_
  - [ ] 1.3 Extract the current submit pipeline into `web/src/lib/inspection-flow.ts` without changing behaviour
    - Move the body of `handleSubmit` in `web/src/app/camera/page.tsx` into `runInspection(input, deps)` with injected `supabase`, `fetch`, `uuid`, and `onProgress`
    - Keep the current order of steps, single attempts, late size check, and error text exactly as they are
    - Make `camera/page.tsx` call `runInspection` and keep its existing catch block that marks the inspection `failed`
    - _Requirements: 3.1, 3.2_

- [ ] 2. Write exploration tests that fail on the unfixed code
  - [ ] 2.1 Write API exploration tests in `api/tests/test_bug_exploration.py`
    - Patch `analyze_image_url` with a 0.2 s fake delay and assert that 4 URLs finish in under 0.5 s
    - Assert that every returned damage has `source_url` equal to its input URL
    - Patch `analyze_image_url` to raise a rate-limit failure for every URL and assert that `POST /analyze` returns HTTP 429
    - Run the tests and confirm all three fail on the current code
    - _Requirements: 1.5, 1.7, 1.8_
  - [ ] 2.2 Write web exploration tests in `web/src/lib/inspection-flow.exploration.test.ts`
    - Build an in-memory fake Supabase client (tables, storage, injectable faults) and a fake `fetch`
    - Assert that a network error on the first upload attempt is retried and the flow completes
    - Assert that a selection whose third file is over 15 MB makes zero Supabase and fetch calls
    - Assert that a failed upload message names the photo number
    - Run the tests and confirm they fail on the extracted, unchanged flow
    - _Requirements: 1.2, 1.3, 1.4, 1.6_

- [ ] 3. Write preservation tests that pass on the unfixed code
  - [ ] 3.1 Write API preservation tests in `api/tests/test_preservation.py`
    - An empty request returns the summary "No photos supplied."
    - A missing Roboflow configuration returns HTTP 503 from `POST /analyze`
    - A partial failure returns the successful damages, summed totals, and a summary counting the failed photos
    - An upstream error detail does not appear in the 502 response body
    - Keep the existing Bearer-header test in `test_vision.py` unchanged
    - _Requirements: 3.3, 3.4, 3.5, 3.7_
  - [ ] 3.2 Write web preservation tests in `web/src/lib/inspection-flow.preservation.test.ts`
    - With no faults, the flow creates 1 inspection, n storage objects, n photo rows, and the returned damages, sets status `complete`, and returns the `report_token`
    - A 4xx response other than 429 from `/api/analyze` fails the flow after exactly one call
    - A failure after the inspection exists leaves the inspection status `failed` through the page's catch path
    - _Requirements: 3.1, 3.2, 3.6_

- [ ] 4. Checkpoint: confirm the baseline
  - Run `pytest` in `api/` and `npm test` in `web/`
  - Confirm the exploration tests fail and the preservation tests pass, and ask the user if anything differs
  - _Requirements: 1.2, 1.5, 3.1_

- [ ] 5. Fix the API
  - [ ] 5.1 Add `source_url` and the photo limit to `api/app/models.py`
    - Add `source_url: str | None = None` to `Damage`
    - Reject an `AnalyzeRequest` with more than 10 URLs in total so FastAPI returns 422
    - _Requirements: 2.6, 2.7_
  - [ ] 5.2 Add rate-limit handling and the new timeout to `api/app/vision.py`
    - Set `DEFAULT_TIMEOUT_SECONDS = 20.0`
    - Add `VisionRateLimitError(VisionRequestError)` and `parse_retry_after(value, *, now=None)` with the [0, 5] clamp and the 2.0 default
    - On HTTP 429, sleep through a module-level `_sleep` and retry once; raise `VisionRateLimitError` on a second 429
    - Keep the Bearer header and the redacted error text
    - _Requirements: 2.5, 2.8, 3.7_
  - [ ]* 5.3 Write property test for Retry-After delay parsing
    - **Property 8: Retry-After delay parsing**
    - **Validates: Requirements 2.8**
    - Use Hypothesis with at least 100 examples, covering integers, negatives, decimals, HTTP-dates against a fixed `now`, random text, and `None`
  - [ ] 5.4 Run analyses concurrently in `api/app/analyze.py`
    - Add `MAX_CONCURRENT_REQUESTS = 4` and use `ThreadPoolExecutor(max_workers=min(4, len(urls)))`
    - Return tagged results per URL, set `source_url` with `model_copy`, and combine them in input order
    - Raise `VisionConfigError` if any worker hit it; when every photo fails, raise `VisionRateLimitError` if at least one was a 429, else `VisionRequestError`
    - Keep the logging of failures and the summary wording
    - _Requirements: 2.5, 2.7, 2.8, 3.3, 3.4, 3.5_
  - [ ] 5.5 Write property test for concurrent analysis
    - **Property 6: Concurrent analysis matches the sequential reference**
    - **Validates: Requirements 2.5, 2.7, 3.5**
    - Generate 1–10 URLs with random small delays and outcomes, compare against a sequential reference, and track maximum in-flight calls with a lock; at least 100 examples
  - [ ] 5.6 Map rate limits to HTTP 429 in `api/app/main.py`
    - Catch `VisionRateLimitError` before `VisionRequestError` and return 429 with "The AI service is busy. Please try again in a minute."
    - _Requirements: 2.8, 3.4_

- [ ] 6. Fix the web flow
  - [ ] 6.1 Create `web/src/lib/retry.ts`
    - Implement `withRetry` (3 attempts, 500 ms then 1000 ms delays, injectable `sleep`), `isNetworkError`, and `isRetryableStatus`
    - _Requirements: 2.2, 2.3, 3.6_
  - [ ]* 6.2 Write property test for withRetry attempt bounds
    - **Property 2: withRetry attempt bounds**
    - **Validates: Requirements 2.2, 2.3, 3.6**
    - Generate outcome sequences with fast-check, `numRuns: 100`, using a no-op `sleep`
  - [ ]* 6.3 Write property test for retry classification
    - **Property 3: Retry classification**
    - **Validates: Requirements 2.3, 3.6**
    - Generate status codes 100–599 and error shapes (TypeError, Supabase network error, Postgres error with `code`)
  - [ ] 6.4 Create `web/src/lib/image-resize.ts`
    - Implement `computeTargetSize` and `prepareUpload` with `createImageBitmap(..., { imageOrientation: "from-image" })`, a canvas, and `toBlob("image/jpeg", 0.8)`
    - Return the original file when decoding or encoding fails, or when the JPEG is not smaller
    - _Requirements: 2.1_
  - [ ]* 6.5 Write property test for downscale size
    - **Property 1: Downscale size stays within bounds and keeps aspect ratio**
    - **Validates: Requirements 2.1**
    - Generate dimensions 1–20000 with `numRuns: 100`; add one example test where a mocked `createImageBitmap` rejects and the original file is returned
  - [ ] 6.6 Add validation, mapping, and error formatting to `web/src/lib/inspection-flow.ts`
    - Implement `validateSelection` (1–10 files, each ≤ 15 MB), `mapDamagesToPhotos`, `StepError`, and `formatStepError`
    - Add `source_url?: string | null` to `DamageItem` in `web/src/lib/types.ts`
    - _Requirements: 2.4, 2.6, 2.7_
  - [ ]* 6.7 Write property test for selection validation
    - **Property 5: Selection validation happens before any network call**
    - **Validates: Requirements 2.6**
    - Generate 0–15 files with sizes 0–30 MB and assert the result, the message, and zero fake-client calls from `runInspection`
  - [ ]* 6.8 Write property test for damage-to-photo mapping
    - **Property 7: Damage-to-photo mapping**
    - **Validates: Requirements 2.7**
    - Generate photos with distinct URLs and damages with matching, unrelated, or missing `source_url`
  - [ ] 6.9 Rebuild `runInspection` with retries and idempotent writes
    - Validate first, then run `prepareUpload` on every file
    - Use `uuid()` for the inspection, photo, and damage ids, with storage path `{inspectionId}/{photoId}.jpg` (or the original extension when the fallback returns the original file)
    - Wrap every step in `withRetry`; treat `23505` and storage "already exists" on a retry as success, and select `report_token` by id after a duplicate inspection insert
    - Call `/api/analyze` with `AbortSignal.timeout(90_000)`, retrying on network errors and 502/503/504
    - Set `photo_id` with `mapDamagesToPhotos` and throw `StepError` with the step and photo number on final failure
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.7, 3.1, 3.6_
  - [ ] 6.10 Write property test for retried flow idempotency
    - **Property 4: Retried flow creates no duplicates**
    - **Validates: Requirements 2.2, 3.1**
    - Generate 1–10 photos, 0–5 damages each, and fault schedules (up to 2 faults per request, before-apply or lost-response) against the fake Supabase client; `numRuns: 100`
  - [ ] 6.11 Wire the camera page to the fixed flow
    - In `web/src/app/camera/page.tsx`, call `validateSelection` before setting `busy` and show its message without creating an inspection
    - Pass `crypto.randomUUID`, `prepareUpload`, and `setMessage` as `onProgress` to `runInspection`, and show `formatStepError(e)` on failure
    - Wrap the "mark failed" update in `withRetry` and keep ignoring its own failure
    - _Requirements: 2.4, 2.6, 3.2_
  - [ ] 6.12 Write example tests for `formatStepError`
    - Cover each step, with and without a photo number, for network and non-network errors, and the 200-character truncation
    - _Requirements: 2.4_

- [ ] 7. Update the README prerequisites
  - State Python 3.11+ for the API and limit the 3.11–3.13 note to the optional `run_inference.py` script
  - _Requirements: 2.9_

- [ ] 8. Final checkpoint: regression and integration
  - Run `ruff check .` and `pytest` in `api/`, and `npm run lint`, `npm test`, and `npm run build` in `web/`
  - Confirm the exploration tests from 2.1 and 2.2 now pass and the preservation tests from 3.1 and 3.2 still pass
  - Open an existing report with `null` `photo_id` damages and confirm it renders
  - Ask the user to test a deployed preview on a phone on mobile data with 5 photos, including toggling airplane mode during upload
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 3.1, 3.8_

## Notes

- Tasks marked `*` are optional property tests. Properties 4 and 6 are required because they are the main fix checks for duplicate-free retries and concurrent analysis.
- No Supabase schema change is needed. Client-supplied ids work with the existing `id` columns.
- If network errors continue only on Supabase calls after task 8, the next step is a Vercel rewrite that proxies `*.supabase.co`. The design describes this fallback, but it is outside this plan.
