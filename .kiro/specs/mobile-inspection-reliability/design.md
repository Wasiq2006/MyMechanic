# Mobile Inspection Reliability Bugfix Design

## Overview

Phones on mobile data fail to complete an inspection on the deployed Vercel site. The errors are `TypeError: Failed to fetch` and `TypeError: NetworkError when attempting to fetch resource.`, and they can happen at any step. Desktop works.

The fix makes each request smaller, shorter, and safely retryable, and reports which step failed. The same change set fixes the related defects in this flow: the late size check, the missing `photo_id` link, the generic error for rate limits, and the stale README line.

### Key decisions

| Decision | Chosen | Alternatives considered | Why |
|---|---|---|---|
| Reduce upload size | Downscale in the browser to a 1600 px longest edge, JPEG quality 0.8 | Upload originals; resize on the server | Cuts a typical phone photo to roughly 200–500 KB before it leaves the device. Roboflow resizes inputs to well under 1600 px, so detection quality is not reduced. Server-side resizing would still send the large file over mobile data. |
| Retry safety | Client-generated UUIDs for inspections, photos, and damages; treat "already exists" on a retry as success | Retry plain inserts; add server-side dedupe endpoint | A retried insert whose first response was lost would otherwise create duplicates. Client UUIDs need no schema change, because every `id` column already has a default and accepts a supplied value. |
| Where the retry logic lives | One `withRetry` helper used by every step | Rely on supabase-js built-in behaviour | supabase-js does not retry network failures for PostgREST writes or storage uploads. |
| Analysis latency | Thread pool with at most 4 concurrent Roboflow calls, per-photo timeout 20 s | `asyncio` rewrite; per-photo requests from the browser | The thread pool is a small change to the existing synchronous `httpx` code. Per-photo browser requests would multiply the requests made over the weak mobile link. |
| Supabase proxy through Vercel | Not included | Next.js rewrite `/sb/*` → `*.supabase.co` | The failures also hit same-origin `/api/analyze`, so a proxy alone would not fix them. It is the fallback if errors persist only on Supabase calls after this fix. |

## Glossary

- **Network error:** a request that the browser abandons without an HTTP response. Chrome reports it as `TypeError: Failed to fetch`, Firefox as `TypeError: NetworkError when attempting to fetch resource.`, and Safari as `TypeError: Load failed`.
- **Lost response:** a request that reached the server and was applied, but whose response never reached the phone. A naive retry of such a request creates a duplicate.
- **Step:** one stage of the submit flow. The steps are create inspection, upload photo, save photo row, AI damage scan, save damages, and finish.
- **`withRetry`:** the shared web helper that reruns a step on retryable errors.

## Bug Details

**C(X)**, the condition that triggers the defect: an inspection submission X where at least one request in the flow is interrupted by a transient network failure (the request may or may not have reached the server), or the API returns HTTP 502/503/504, or Roboflow returns HTTP 429.

Large uploads and long-held analysis requests raise the chance of C(X) on mobile data, so making them smaller and shorter is part of the fix even though it does not change C(X) itself.

Related defect conditions:
- **C_size(X):** X contains more than 10 photos or a photo over 15 MB.
- **C_link(X):** the analysis returns at least one damage.
- **C_doc:** the README Prerequisites section.

## Hypothesized Root Cause

The error strings are the browser's generic network errors (see Glossary). supabase-js passes them through as `error.message` (`"TypeError: Failed to fetch"`), which is why the user sees the `TypeError:` prefix. The failures happen at all three steps, including the same-origin `/api/analyze` call. That points to an unreliable connection, not one misconfigured endpoint. The current flow is fragile on such a connection for these reasons:

1. **Large uploads.** `camera/page.tsx` sends each 3–12 MB original over a slow mobile uplink, so every upload is open for a long time and is likely to be cut off.
2. **No retries.** Every request is made exactly once. One dropped connection, a network handover, or a briefly backgrounded tab fails the whole inspection.
3. **Long-held analysis request.** `analyze_images` calls Roboflow one photo at a time with a 30 s timeout each, so `/api/analyze` can stay open for minutes.
4. **Unhelpful message.** The catch block shows the raw error string, so the user cannot tell which step failed.

The related defects have direct causes in the current code:
- The size check sits inside the upload loop.
- The API response does not carry the source URL for each damage.
- A 429 is treated like any other request failure.
- The README line was not updated when `inference-sdk` moved to `requirements-inference.txt`.

If network errors continue only on Supabase calls after this fix, the next suspect is the carrier's route to `*.supabase.co`. The fallback for that case is the Vercel proxy rewrite listed in Key decisions.

## Expected Behavior

**Fix checking:** for every X satisfying C(X) where each failing request succeeds within 3 attempts, the fixed flow completes with exactly one inspection, one storage object and one photo row per photo, one row per damage, and status `complete`. For X where a step still fails after 3 attempts, the user sees a message naming that step.

**Preservation checking:** for every X not satisfying any of the conditions above, the fixed flow produces the same records, statuses, totals, and redirect as the current flow. The only intended differences are that uploaded files are smaller JPEGs and damage rows carry a `photo_id`.

## Fix Implementation

### Architecture

```mermaid
sequenceDiagram
  participant U as Phone browser (camera page)
  participant F as runInspection (web/src/lib/inspection-flow.ts)
  participant S as Supabase (REST + Storage)
  participant N as Next.js /api/analyze
  participant A as FastAPI /analyze
  participant R as Roboflow

  U->>F: submit(files, kind, label)
  F->>F: validateSelection (≤10 photos, each ≤15 MB)
  F->>F: prepareUpload: downscale each photo
  F->>S: insert inspection {id: uuid} (withRetry)
  loop each photo
    F->>S: upload {inspectionId}/{photoId}.jpg (withRetry, 409 on retry = ok)
    F->>S: insert inspection_photos {id: photoId} (withRetry, 23505 on retry = ok)
  end
  F->>N: POST /api/analyze (withRetry on network/502/503/504, 90 s timeout)
  N->>A: forward
  par at most 4 in flight
    A->>R: POST image (20 s timeout, one retry on 429)
  end
  A-->>N: damages[] with source_url, in input order
  N-->>F: response
  F->>F: map source_url → photo_id
  F->>S: insert damages {id: uuid, photo_id} (withRetry, 23505 on retry = ok)
  F->>S: update inspection status=complete (withRetry)
  F-->>U: redirect /report/{report_token}
```

### Components and Interfaces

#### Web (`web/src/lib/`)

**`image-resize.ts`** (new)
- `computeTargetSize(width: number, height: number, maxEdge = 1600): { width: number; height: number }`. This pure function keeps the aspect ratio, never upscales, and rounds to whole pixels with a minimum of 1.
- `prepareUpload(file: File): Promise<File>`. It decodes with `createImageBitmap(file, { imageOrientation: "from-image" })`, draws to a canvas at the target size, and encodes with `toBlob("image/jpeg", 0.8)`. It returns the original file if decoding or encoding fails, for example HEIC in a browser without HEIC support, or if the JPEG is not smaller than the original. The output file name keeps the original stem with a `.jpg` extension.

**`retry.ts`** (new)
- `withRetry<T>(op: (attempt: number) => Promise<T>, opts?: { attempts?: number; baseDelayMs?: number; isRetryable?: (e: unknown) => boolean; sleep?: (ms: number) => Promise<void> }): Promise<T>`. The defaults are 3 attempts and delays of 500 ms then 1000 ms. It stops at the first success. It rethrows non-retryable errors immediately and rethrows the last error once the attempts are used up.
- `isNetworkError(e: unknown): boolean`. This returns true for a `TypeError` thrown by `fetch`, an `AbortError`/`TimeoutError` from the analyze timeout, and Supabase error objects whose message matches `/Failed to fetch|NetworkError|Load failed|network/i`. "Load failed" is Safari's wording.
- `isRetryableStatus(status: number): boolean`. This returns true only for 502, 503, and 504.

**`inspection-flow.ts`** (new). This file holds the submit pipeline that currently lives in `camera/page.tsx`, with its dependencies injected so it can be tested.
- `validateSelection(files: { name: string; size: number }[]): { ok: true } | { ok: false; message: string }`. It accepts 1–10 files with each ≤ 15 MB. For an invalid selection it names the first oversized file or the 10-photo limit.
- `mapDamagesToPhotos(damages: DamageItem[], photos: { id: string; publicUrl: string }[]): (DamageItem & { photo_id: string | null })[]`. This pure function matches each damage's `source_url` to a photo URL and returns `null` when there is no match.
- `runInspection(input, deps): Promise<{ reportToken: string }>`. `input` is `{ files, kind, vehicleLabel }`. `deps` is `{ supabase, fetch, uuid, prepareUpload, onProgress, sleep }`. It runs the steps in the diagram and throws a `StepError` on failure.
- `class StepError extends Error { step: "create" | "upload" | "save-photo" | "analyze" | "save-damages" | "finish"; photoNumber?: number; network: boolean }`.
- `formatStepError(e: unknown): string`. An example output is "Upload of photo 2 of 5 failed: the connection was lost. Check your signal and try again." Non-network errors keep the server's detail, truncated to 200 characters as today.

Idempotency rules used inside `runInspection`:
- **Inspection insert:** on a retry, a Postgres `23505` error means the first attempt landed. The flow then selects `id, report_token` by `id`.
- **Storage upload:** on a retry, an "already exists" error (status 409 or message "The resource already exists") counts as success. The path is unique per photo id.
- **Photo row and damage batch insert:** on a retry, `23505` counts as success. The damage batch is one SQL statement, so it is inserted entirely or not at all.
- **Status updates:** these are idempotent and retried as-is.

**`camera/page.tsx`** (modified). `handleSubmit` calls `validateSelection` before setting `busy`, and then calls `runInspection` with the real Supabase client, `window.fetch`, `crypto.randomUUID`, and `setMessage` as `onProgress`. On error it shows `formatStepError(e)` and marks the inspection `failed` as it does today. The UI markup is unchanged.

**`types.ts`** (modified). `DamageItem` gets `source_url?: string | null`.

#### API (`api/app/`)

**`models.py`**
- `Damage.source_url: str | None = None`.
- `AnalyzeRequest` validation rejects more than 10 URLs in total, which FastAPI returns as a 422. This is a server-side guard for 2.6.

**`vision.py`**
- `DEFAULT_TIMEOUT_SECONDS = 20.0`. `ROBOFLOW_TIMEOUT_SECONDS` still overrides it.
- `class VisionRateLimitError(VisionRequestError)`.
- `parse_retry_after(value: str | None, *, now: datetime | None = None) -> float`. This handles both delta-seconds and HTTP-date values and clamps the result to [0, 5]. A missing or invalid value returns 2.0.
- `analyze_image_url`: on HTTP 429 it sleeps `parse_retry_after(...)` through a module-level `_sleep` (patched in tests) and retries once. A second 429 raises `VisionRateLimitError`. The Bearer header and the redacted error text are unchanged.

**`analyze.py`**
- `MAX_CONCURRENT_REQUESTS = 4`.
- `analyze_images` runs `analyze_image_url` for each URL in a `ThreadPoolExecutor(max_workers=min(4, len(urls)))`. Each worker returns a tagged result: the damages, a failure, a rate-limited failure, or a config error. The function sets `source_url` on each damage with `model_copy`. Results are combined in input order, so the output matches the old sequential behaviour.
- When any worker hits a config error, the function raises `VisionConfigError`, as before.
- When every photo fails, it raises `VisionRateLimitError` if at least one failure was a 429, and `VisionRequestError` otherwise.

**`main.py`**. `VisionRateLimitError` is caught before `VisionRequestError` and mapped to HTTP 429 with the detail "The AI service is busy. Please try again in a minute." The 503 and 502 mappings are unchanged.

#### Docs

**`README.md`**. The Prerequisites section states Python 3.11+ for the API and limits the 3.11–3.13 range to the optional `run_inference.py` script.

## Data Models

There are no schema changes.

| Field | Where | Change |
|---|---|---|
| `inspections.id`, `inspection_photos.id`, `damages.id` | Supabase | The client now supplies the UUID. The column defaults remain for other writers. |
| `damages.photo_id` | Supabase | Now filled from `source_url` matching. Older rows keep `null`. |
| `Damage.source_url` | API response | New optional field. Existing clients ignore it. |
| Storage path | `car-photos` bucket | Changes from `{inspectionId}/{randomUUID}.{ext}` to `{inspectionId}/{photoId}.jpg`, or the original extension when the fallback upload sends the original file. |

## Error Handling

| Failure | Retried? | User message (example) | Inspection status |
|---|---|---|---|
| Network error on any Supabase step | Up to 3 attempts | "Saving the inspection failed: the connection was lost…" | `failed` if it was created |
| Network error, timeout, or 502/503/504 on analyze | Up to 3 attempts | "AI damage scan failed: the connection was lost…" | `failed` |
| HTTP 429 from the API | No (the server already retried once) | "The AI service is busy. Please try again in a minute." | `failed` |
| HTTP 422 or other 4xx | No | Server detail, truncated to 200 characters | `failed` |
| HTTP 503 not configured | No | Server detail | `failed` |
| More than 10 photos or a photo over 15 MB | Not sent | "car3.jpg is larger than 15 MB." / "You can add up to 10 photos." | No inspection created |
| Image decode fails | n/a | None. The original file is uploaded. | — |

Marking the inspection `failed` after an error is itself wrapped in `withRetry`, and its own failure is still ignored, as today.

## Testing Strategy

**Tooling**
- API: pytest plus **Hypothesis** (added to `requirements.txt` under dev/test), at least 100 examples per property test.
- Web: add **Vitest** and **fast-check** as dev dependencies, with a `"test": "vitest --run"` script and a Node test environment. Each property runs with `numRuns: 100`. CI's web job gets an `npm test` step.

**Order**, following the bugfix workflow:
1. **Exploration tests.** Write these against the unfixed behaviour and confirm they fail.
   - API: 4 URLs with a 0.2 s fake delay finish in under 0.5 s; each damage has `source_url`; all-429 returns HTTP 429.
   - Web: after the behaviour-preserving extraction of `runInspection`, a lost response on the first upload is retried; an oversized third file causes zero Supabase calls.
2. **Preservation tests.** Write these against the current behaviour and confirm they pass before the fix: the happy-path record counts and redirect, the empty-request summary, 503 when not configured, partial-failure totals and summary, no retry on 4xx, and the Bearer header only.
3. **Fix.**
4. **Regression.** Rerun everything and run `ruff`, `pytest`, `npm run lint`, `npm test`, and `npm run build`.

**Example and integration tests** cover the following:
- The `formatStepError` text for each step (2.4).
- The `prepareUpload` fallback when `createImageBitmap` rejects (2.1).
- The default timeout of 20 s (2.5).
- 429 → HTTP 429 and the redacted detail at the endpoint (2.8, 3.7).
- Inspection marked `failed` after the retries are used up (3.2).
- The full `runInspection` happy path with a fake Supabase client and fake fetch (3.1).

**Smoke and manual checks**
- 3.8: open an existing report whose damages have a `null` `photo_id`.
- 2.9: README review.
- On a phone on mobile data, run a deployed preview with 5 photos, then repeat while toggling airplane mode during the upload step to confirm the retry and the error message.

## Correctness Properties

### Property 1: Downscale size stays within bounds and keeps aspect ratio

*For all* positive integer dimensions (w, h) up to 20000, `computeTargetSize(w, h, 1600)` returns (w', h') with `max(w', h') = min(max(w, h), 1600)` within 1 pixel of rounding, `w' ≤ w`, `h' ≤ h`, `w', h' ≥ 1`, and `|w'/h' − w/h|` within the rounding error of one pixel.

**Validates: Requirements 2.1**

### Property 2: withRetry attempt bounds

*For all* sequences of outcomes (success, retryable error, non-retryable error) of any length, `withRetry` calls the operation `min(k, 3)` times, where k is the 1-based position of the first success or non-retryable error. It resolves with the first success's value when that happens within 3 attempts, rethrows a non-retryable error immediately, and otherwise rethrows the third error.

**Validates: Requirements 2.2, 2.3, 3.6**

### Property 3: Retry classification

*For all* HTTP status codes from 100 to 599, `isRetryableStatus(s)` is true if and only if s ∈ {502, 503, 504}. *For all* error messages, `isNetworkError` is true for a `TypeError` or a Supabase error whose message matches the network pattern, and false for Postgres error objects with a `code`.

**Validates: Requirements 2.3, 3.6**

### Property 4: Retried flow creates no duplicates

*For all* inputs (1–10 photos, 0–5 damages per photo) and *for all* fault schedules, where each request may fail at most twice either before reaching the fake store or after being applied with its response lost, `runInspection` against an in-memory fake Supabase ends with exactly 1 inspection, n storage objects, n photo rows, and d damage rows (where d is the total damages returned), status `complete`, and returns that inspection's `report_token`.

**Validates: Requirements 2.2, 3.1**

### Property 5: Selection validation happens before any network call

*For all* lists of files (0–15 files, sizes 0 to 30 MB), `validateSelection` returns ok if and only if 1 ≤ count ≤ 10 and every size ≤ 15 MB. When it is not ok, the message names the first oversized file or the photo limit, and `runInspection` makes zero calls to the fake Supabase and fetch.

**Validates: Requirements 2.6**

### Property 6: Concurrent analysis matches the sequential reference

*For all* lists of 1–10 URLs, each with a random small delay and a random outcome (damage list, request failure, rate-limit failure), and at least one non-failure, `analyze_images` returns the same damages, in the same order and with `source_url` equal to the originating URL, as a sequential reference implementation. Its totals equal the sums of `cost_min` and `cost_max`, its summary counts the failed photos, and the number of concurrent `analyze_image_url` calls never exceeds 4.

**Validates: Requirements 2.5, 2.7, 3.5**

### Property 7: Damage-to-photo mapping

*For all* sets of photos with distinct URLs and *for all* damages whose `source_url` is either one of those URLs or an unrelated URL or missing, `mapDamagesToPhotos` sets `photo_id` to the id of the photo with the matching URL, sets `null` otherwise, and leaves every other field and the order unchanged.

**Validates: Requirements 2.7**

### Property 8: Retry-After delay parsing

*For all* header values (non-negative integers, negative numbers, decimals, HTTP-dates relative to a fixed `now`, random text, and `None`), `parse_retry_after` returns a value in [0, 5]. It returns `min(v, 5)` for a numeric v ≥ 0, `min(max(date − now, 0), 5)` for a valid HTTP-date, and 2.0 for a missing or invalid value.

**Validates: Requirements 2.8**
