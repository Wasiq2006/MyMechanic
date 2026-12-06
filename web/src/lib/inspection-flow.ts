import type { AnalyzeResponse, DamageItem, PhotoKind } from "@/lib/types";
import { prepareUpload } from "@/lib/image-resize";
import { isNetworkError, isRetryableStatus, withRetry } from "@/lib/retry";

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_PHOTOS = 10;

type DbError = { message: string; code?: string } | null;
type DbResult = { error: DbError };

export interface InspectionFlowSupabase {
  from(table: string): {
    insert(values: Record<string, unknown> | Record<string, unknown>[]): PromiseLike<DbResult> & {
      select(columns: string): {
        single(): PromiseLike<{
          data: { id: string; report_token: string } | null;
          error: DbError;
        }>;
      };
    };
    select(columns: string): {
      eq(column: string, value: string): {
        single(): PromiseLike<{
          data: { id: string; report_token: string } | null;
          error: DbError;
        }>;
      };
    };
    update(values: Record<string, unknown>): {
      eq(column: string, value: string): PromiseLike<DbResult>;
    };
  };
  storage: {
    from(bucket: string): {
      upload(
        path: string,
        file: File,
        options?: { contentType?: string; upsert?: boolean },
      ): PromiseLike<DbResult>;
      getPublicUrl(path: string): { data: { publicUrl: string } };
    };
  };
}

export interface InspectionInput {
  files: File[];
  kind: PhotoKind;
  vehicleLabel: string;
}

export interface InspectionDeps {
  supabase: InspectionFlowSupabase;
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
  uuid: () => string;
  onProgress: (message: string) => void;
  prepareUpload?: (file: File) => Promise<File>;
  sleep?: (milliseconds: number) => Promise<void>;
  onInspectionCreated?: (inspectionId: string) => void;
}

export interface InspectionResult {
  reportToken: string;
}

export type InspectionStep = "inspection" | "upload" | "photo record" | "analysis" | "damage record" | "completion";

export class StepError extends Error {
  constructor(
    readonly step: InspectionStep,
    message: string,
    readonly photoNumber?: number,
  ) {
    super(message);
    this.name = "StepError";
  }
}

export function validateSelection(files: File[]): string | null {
  if (files.length < 1) return "Add at least one photo to continue.";
  if (files.length > MAX_PHOTOS) return "Choose no more than 10 photos.";
  const oversizedIndex = files.findIndex((file) => file.size > MAX_FILE_BYTES);
  return oversizedIndex < 0
    ? null
    : `Photo ${oversizedIndex + 1} (${files[oversizedIndex].name}) is larger than 15 MB.`;
}

export function mapDamagesToPhotos<T extends { publicUrl: string; id: string }>(
  damages: DamageItem[],
  photos: T[],
): Array<DamageItem & { photo_id: string | null }> {
  return damages.map((damage) => ({
    ...damage,
    photo_id:
      damage.source_url == null
        ? null
        : photos.find((photo) => photo.publicUrl === damage.source_url)?.id ?? null,
  }));
}

export function formatStepError(error: unknown): string {
  if (!(error instanceof StepError)) {
    return error instanceof Error ? error.message.slice(0, 200) : "Something went wrong. Please try again.";
  }
  const photo = error.photoNumber ? ` for photo ${error.photoNumber}` : "";
  const detail = error.message.slice(0, 200);
  return `Could not complete ${error.step}${photo}. ${detail} Please check your connection and retry.`;
}

function errorFor(result: DbResult): void {
  if (result.error) {
    const error = new Error(result.error.message) as Error & { code?: string };
    error.code = result.error.code;
    throw error;
  }
}

function isDuplicate(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown };
  return candidate.code === "23505" ||
    (typeof candidate.message === "string" && /already exists|duplicate/i.test(candidate.message));
}

function retryableWrite(error: unknown): boolean {
  return isNetworkError(error) || isDuplicate(error);
}

async function retryWrite<T>(operation: (attempt: number) => Promise<T>, sleep?: InspectionDeps["sleep"]): Promise<T> {
  return withRetry(operation, { sleep, shouldRetry: retryableWrite });
}

/** Runs the mobile inspection pipeline with preflight validation and idempotent retries. */
export async function runInspection(
  input: InspectionInput,
  deps: InspectionDeps,
): Promise<InspectionResult> {
  const { files, kind, vehicleLabel } = input;
  const { supabase, fetch: fetchFn, uuid, onProgress } = deps;
  const validationMessage = validateSelection(files);
  if (validationMessage) throw new StepError("inspection", validationMessage);

  const prepare = deps.prepareUpload ?? prepareUpload;
  const preparedFiles = await Promise.all(files.map(prepare));
  const inspectionId = uuid();
  const insertInspection = () => retryWrite(async () => {
    const result = await supabase.from("inspections").insert({
      id: inspectionId,
      vehicle_label: vehicleLabel.trim(),
      status: "analyzing",
    }).select("id, report_token").single();
    if (result.error && isDuplicate(result.error)) {
      const existing = await supabase.from("inspections").select("id, report_token").eq("id", inspectionId).single();
      if (!existing.error && existing.data) return existing.data;
    }
    if (result.error) errorFor(result);
    if (!result.data) throw new Error("Could not create the inspection.");
    return result.data;
  }, deps.sleep);

  let inspection: { id: string; report_token: string };
  try {
    inspection = await insertInspection();
  } catch (error) {
    throw new StepError("inspection", error instanceof Error ? error.message : "Unable to create inspection.");
  }
  deps.onInspectionCreated?.(inspection.id);

  const photos: Array<{ id: string; publicUrl: string }> = [];
  for (const [index, file] of preparedFiles.entries()) {
    const photoNumber = index + 1;
    const photoId = uuid();
    const extension = file.type === "image/jpeg"
      ? "jpg"
      : file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${inspectionId}/${photoId}.${extension}`;
    onProgress(`Uploading photo ${photoNumber} of ${files.length}…`);
    try {
      await retryWrite(async () => {
        const result = await supabase.storage.from("car-photos").upload(path, file, {
          contentType: file.type || "image/jpeg",
          upsert: false,
        });
        if (result.error && /already exists/i.test(result.error.message)) return;
        errorFor(result);
      }, deps.sleep);
    } catch (error) {
      throw new StepError("upload", error instanceof Error ? error.message : "Upload failed.", photoNumber);
    }

    const { data: publicUrl } = supabase.storage.from("car-photos").getPublicUrl(path);
    try {
      await retryWrite(async () => {
        const result = await supabase.from("inspection_photos").insert({
          id: photoId,
          inspection_id: inspectionId,
          kind,
          storage_path: path,
          public_url: publicUrl.publicUrl,
        });
        if (result.error && isDuplicate(result.error)) return;
        errorFor(result);
      }, deps.sleep);
    } catch (error) {
      throw new StepError("photo record", error instanceof Error ? error.message : "Could not save photo record.", photoNumber);
    }
    photos.push({ id: photoId, publicUrl: publicUrl.publicUrl });
  }

  onProgress("Analyzing photos…");
  let analysis: AnalyzeResponse;
  try {
    const response = await withRetry(async () => {
      const result = await fetchFn("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pickup_urls: kind === "pickup" ? photos.map((photo) => photo.publicUrl) : [],
          return_urls: kind === "return" ? photos.map((photo) => photo.publicUrl) : [],
          vehicle_label: vehicleLabel.trim(),
        }),
        signal: AbortSignal.timeout(90_000),
      });
      if (!result.ok && isRetryableStatus(result.status)) {
        throw new Error(`Retryable analysis response: ${result.status}`);
      }
      return result;
    }, {
      sleep: deps.sleep,
      shouldRetry: (error) => isNetworkError(error) ||
        (error instanceof Error && /Retryable analysis response/.test(error.message)),
    });
    if (!response.ok) throw new Error(`Analysis failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
    analysis = (await response.json()) as AnalyzeResponse;
  } catch (error) {
    throw new StepError("analysis", error instanceof Error ? error.message : "Analysis request failed.");
  }

  const damages = mapDamagesToPhotos(analysis.damages ?? [], photos);
  if (damages.length) {
    const rows = damages.map((damage) => ({
      id: uuid(),
      inspection_id: inspectionId,
      photo_id: damage.photo_id,
      type: damage.type,
      location: damage.location,
      severity: damage.severity,
      cost_min: damage.cost_min,
      cost_max: damage.cost_max,
      confidence: damage.confidence,
      bbox: damage.bbox,
    }));
    try {
      await retryWrite(async () => {
        const result = await supabase.from("damages").insert(rows);
        if (result.error && isDuplicate(result.error)) return;
        errorFor(result);
      }, deps.sleep);
    } catch (error) {
      throw new StepError("damage record", error instanceof Error ? error.message : "Could not save damage results.");
    }
  }

  try {
    await retryWrite(async () => {
      const result = await supabase.from("inspections").update({
        status: "complete",
        summary: analysis.summary,
        total_cost_min: analysis.total_cost_min,
        total_cost_max: analysis.total_cost_max,
      }).eq("id", inspectionId);
      errorFor(result);
    }, deps.sleep);
  } catch (error) {
    throw new StepError("completion", error instanceof Error ? error.message : "Could not complete inspection.");
  }

  return { reportToken: inspection.report_token };
}
