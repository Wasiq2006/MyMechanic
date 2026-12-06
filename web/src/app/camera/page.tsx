"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";

import { getSupabase } from "@/lib/supabase";

type DamageType = "dent" | "scratch" | "crack" | "broken_part" | "other";
type Severity = "minor" | "moderate" | "severe";

type AnalyzeResponse = {
  damages: Array<{
    type: DamageType;
    location: string;
    severity: Severity;
    cost_min: number;
    cost_max: number;
    bbox: number[] | null;
    confidence: number;
  }>;
  total_cost_min: number;
  total_cost_max: number;
  summary: string;
};

const MAX_FILE_BYTES = 15 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function CameraPage() {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [kind, setKind] = useState<"pickup" | "return">("pickup");
  const [vehicleLabel, setVehicleLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    setFiles(selected);
    setError(null);
    setMessage(
      selected.length > 0
        ? `${selected.length} photo(s) selected.`
        : null,
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (files.length === 0 || busy) {
      return;
    }

    setBusy(true);
    setError(null);
    setMessage("Creating inspection…");

    let inspectionId: string | null = null;

    try {
      const supabase = getSupabase();

      const { data: inspection, error: inspectionError } = await supabase
        .from("inspections")
        .insert({
          vehicle_label: vehicleLabel.trim(),
          status: "analyzing",
        })
        .select("id, report_token")
        .single();

      if (inspectionError) {
        throw new Error(inspectionError.message);
      }
      if (!inspection) {
        throw new Error("Could not create the inspection.");
      }
      inspectionId = inspection.id;

      const urls: string[] = [];

      for (const [index, file] of files.entries()) {
        if (file.size > MAX_FILE_BYTES) {
          throw new Error(`${file.name} is larger than 15 MB.`);
        }

        const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${inspection.id}/${crypto.randomUUID()}.${extension}`;

        setMessage(`Uploading photo ${index + 1} of ${files.length}…`);

        const { error: uploadError } = await supabase.storage
          .from("car-photos")
          .upload(path, file, {
            contentType: file.type || "image/jpeg",
            upsert: false,
          });

        if (uploadError) {
          throw new Error(uploadError.message);
        }

        const { data: publicUrl } = supabase.storage
          .from("car-photos")
          .getPublicUrl(path);

        urls.push(publicUrl.publicUrl);

        const { error: photoError } = await supabase
          .from("inspection_photos")
          .insert({
            inspection_id: inspection.id,
            kind,
            storage_path: path,
            public_url: publicUrl.publicUrl,
          });

        if (photoError) {
          throw new Error(photoError.message);
        }
      }

      setMessage("Analyzing photos…");

      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

      const response = await fetch(`${apiUrl}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pickup_urls: kind === "pickup" ? urls : [],
          return_urls: kind === "return" ? urls : [],
          vehicle_label: vehicleLabel.trim(),
        }),
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(
          `Analysis failed (${response.status}): ${detail.slice(0, 200)}`,
        );
      }

      const analysis = (await response.json()) as AnalyzeResponse;
      const damages = analysis.damages ?? [];

      if (damages.length > 0) {
        const { error: damageError } = await supabase.from("damages").insert(
          damages.map((damage) => ({
            inspection_id: inspection.id,
            type: damage.type,
            location: damage.location,
            severity: damage.severity,
            cost_min: damage.cost_min,
            cost_max: damage.cost_max,
            confidence: damage.confidence,
            bbox: damage.bbox,
          })),
        );

        if (damageError) {
          throw new Error(damageError.message);
        }
      }

      const { error: updateError } = await supabase
        .from("inspections")
        .update({
          status: "complete",
          summary: analysis.summary,
          total_cost_min: analysis.total_cost_min,
          total_cost_max: analysis.total_cost_max,
        })
        .eq("id", inspection.id);

      if (updateError) {
        throw new Error(updateError.message);
      }

      router.push(`/report/${inspection.report_token}`);
    } catch (caught) {
      const text =
        caught instanceof Error ? caught.message : "Something went wrong.";
      setError(text);
      setMessage(null);

      if (inspectionId) {
        // Best-effort cleanup; ignore a second failure while reporting the first.
        await getSupabase()
          .from("inspections")
          .update({ status: "failed" })
          .eq("id", inspectionId);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-16">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-zinc-500">
          MyMechanic
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-950">
          Capture inspection photos
        </h1>
        <p className="max-w-2xl text-zinc-600">
          Add clear photos of the vehicle. They are uploaded to Supabase Storage
          and analyzed for damage.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="vehicle-label"
              className="text-sm font-medium text-zinc-900"
            >
              Vehicle label
            </label>
            <input
              id="vehicle-label"
              type="text"
              value={vehicleLabel}
              onChange={(event) => setVehicleLabel(event.target.value)}
              placeholder="e.g. Suzuki Alto — ABC 123"
              className="h-11 rounded-xl border border-zinc-300 px-3 text-sm text-zinc-950 outline-none focus:border-zinc-900"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="photo-kind"
              className="text-sm font-medium text-zinc-900"
            >
              Photo type
            </label>
            <select
              id="photo-kind"
              value={kind}
              onChange={(event) =>
                setKind(event.target.value as "pickup" | "return")
              }
              className="h-11 rounded-xl border border-zinc-300 bg-white px-3 text-sm text-zinc-950 outline-none focus:border-zinc-900"
            >
              <option value="pickup">Pickup</option>
              <option value="return">Return</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label
            htmlFor="photos"
            className="text-sm font-medium text-zinc-900"
          >
            Photos
          </label>
          <input
            id="photos"
            type="file"
            accept="image/*"
            multiple
            onChange={handleFiles}
            disabled={busy}
            className="block w-full cursor-pointer rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-3 py-3 text-sm text-zinc-700 file:mr-3 file:rounded-full file:border-0 file:bg-zinc-950 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-zinc-800"
          />
          <p className="text-xs text-zinc-500">
            Up to 15 MB per photo. On a phone, use HTTPS so the camera can open.
          </p>
        </div>

        {files.length > 0 ? (
          <ul className="flex flex-col gap-1 rounded-xl bg-zinc-50 p-3 text-sm text-zinc-700">
            {files.map((file) => (
              <li key={`${file.name}-${file.lastModified}`}>
                {file.name}{" "}
                <span className="text-zinc-400">({formatBytes(file.size)})</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="submit"
            disabled={busy || files.length === 0}
            className="inline-flex h-11 items-center justify-center rounded-full bg-zinc-950 px-6 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400"
          >
            {busy ? "Working…" : "Analyze photos"}
          </button>
          {message ? (
            <p aria-live="polite" className="text-sm text-zinc-600">
              {message}
            </p>
          ) : null}
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        ) : null}
      </form>
    </main>
  );
}
