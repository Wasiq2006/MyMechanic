"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useAppContext } from "@/components/AppContext";
import { SCAN_PRESETS } from "@/lib/services-data";
import { getSupabase } from "@/lib/supabase";
import type { AnalyzeResponse, PhotoKind } from "@/lib/types";

const MAX_FILE_BYTES = 15 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatPhotoCount(count: number): string {
  return `${count} ${count === 1 ? "photo" : "photos"}`;
}

export default function CameraPage() {
  const router = useRouter();
  const { showToast } = useAppContext();

  const [files, setFiles] = useState<File[]>([]);
  const [kind, setKind] = useState<PhotoKind>("pickup");
  const [vehicleLabel, setVehicleLabel] = useState("");
  const [activePresetIndex, setActivePresetIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const cameraReplaceTargetRef = useRef<File | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const previews = useMemo(
    () =>
      files.map((file) => ({
        key: `${file.name}-${file.lastModified}-${file.size}`,
        file,
        name: file.name,
        size: file.size,
        url: URL.createObjectURL(file),
      })),
    [files],
  );

  useEffect(() => {
    return () => {
      previews.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [previews]);

  function handleFiles(
    event: ChangeEvent<HTMLInputElement>,
    append = false,
    replaceTarget: File | null = null,
  ) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selected.length === 0) return;

    setFiles((current) => {
      if (replaceTarget) {
        return current.map((file) =>
          file === replaceTarget ? selected[0] : file,
        );
      }
      return append ? [...current, ...selected] : selected;
    });
    setError(null);
    if (replaceTarget) {
      setMessage("Photo replaced. Review it before analyzing.");
    } else {
      const count = append ? files.length + selected.length : selected.length;
      setMessage(`${formatPhotoCount(count)} ready to review.`);
    }
  }

  function openCamera(replaceTarget: File | null = null) {
    cameraReplaceTargetRef.current = replaceTarget;
    cameraInputRef.current?.click();
  }

  function removePhoto(photo: File) {
    const remaining = files.filter((file) => file !== photo);
    setFiles(remaining);
    setError(null);
    setMessage(
      remaining.length > 0
        ? `${formatPhotoCount(remaining.length)} selected.`
        : "No photos selected. Add a photo to continue.",
    );
  }

  function clearPhotos() {
    setFiles([]);
    setError(null);
    setMessage("Photos removed. Add clear images of the vehicle to continue.");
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

      const response = await fetch("/api/analyze", {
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

      showToast("Inspection complete — opening report");
      router.push(`/report/${inspection.report_token}`);
    } catch (caught) {
      const text =
        caught instanceof Error ? caught.message : "Something went wrong.";
      setError(text);
      setMessage(null);

      if (inspectionId) {
        try {
          await getSupabase()
            .from("inspections")
            .update({ status: "failed" })
            .eq("id", inspectionId);
        } catch {
          // Ignore secondary cleanup failures while reporting the primary error.
        }
      }
    } finally {
      setBusy(false);
    }
  }

  const activePreset = SCAN_PRESETS[activePresetIndex] ?? SCAN_PRESETS[0];

  return (
    <div className="space-y-4">
      {/* Scanner Header */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="w-12 h-12 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 hover:bg-slate-100 dark:hover:bg-navy-800 text-slate-900 dark:text-white flex items-center justify-center shrink-0"
          aria-label="Back to Home"
        >
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </Link>
        <h1 className="font-display font-semibold text-2xl text-slate-950 dark:text-white">
          Scan Car Damage
        </h1>
        <div className="w-12 h-12 shrink-0" aria-hidden="true" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Static Camera Capture Frame / Selected Photo Preview */}
        <div className="bg-white dark:bg-navy-900 rounded-3xl p-4 border-2 border-dashed border-slate-300 dark:border-navy-800 flex flex-col items-center justify-center text-center min-h-[200px]">
          {previews.length > 0 ? (
            <div className="w-full space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                {previews.map((item, index) => (
                  <div
                    key={`${item.key}-${index}`}
                    className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 dark:border-navy-800 bg-slate-100 dark:bg-navy-950"
                  >
                    <Image
                      src={item.url}
                      alt={item.name}
                      fill
                      className="object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => openCamera(item.file)}
                      disabled={busy}
                      aria-label={`Retake ${item.name}`}
                      title={`Retake ${item.name}`}
                      className="absolute left-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-slate-950/85 text-white transition-colors duration-200 ease-workshop hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4 8h3l1.5-2h7L17 8h3v11H4V8z"
                        />
                        <circle cx="12" cy="13" r="3" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => removePhoto(item.file)}
                      disabled={busy}
                      aria-label={`Remove ${item.name}`}
                      title={`Remove ${item.name}`}
                      className="absolute top-2 right-2 flex h-11 w-11 items-center justify-center rounded-full bg-slate-950/85 text-white transition-colors duration-200 ease-workshop hover:bg-racing-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.2}
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M6 6l12 12M18 6L6 18"
                        />
                      </svg>
                    </button>
                    <span className="absolute bottom-1.5 right-1.5 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                      {formatBytes(item.size)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between gap-3 text-left">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {formatPhotoCount(previews.length)} selected
                  <span className="block mt-0.5 font-normal text-slate-500 dark:text-slate-400">
                    Up to 15 MB each
                  </span>
                </p>
                <button
                  type="button"
                  onClick={clearPhotos}
                  disabled={busy}
                  className="min-h-11 shrink-0 px-3 rounded-lg text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors duration-200 ease-workshop disabled:opacity-50"
                >
                  Remove all
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="w-16 h-16 rounded-2xl bg-racing-50 dark:bg-racing-600/20 text-racing-700 dark:text-racing-500 flex items-center justify-center mb-3">
                <svg
                  className="w-8 h-8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.2}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                  />
                  <circle cx="12" cy="13" r="3" />
                </svg>
              </div>
              <p className="font-display font-semibold text-2xl text-slate-950 dark:text-white">
                {activePreset.part}
              </p>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1 max-w-[280px] leading-relaxed">
                {activePreset.desc}
              </p>
            </>
          )}
        </div>

        {/* Capture Guidance Chips */}
        <div>
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Capture Tips by Damage Type
          </p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {SCAN_PRESETS.map((preset, index) => {
              const active = index === activePresetIndex;
              return (
                <button
                  key={preset.part}
                  type="button"
                  onClick={() => setActivePresetIndex(index)}
                  className={`min-h-[48px] shrink-0 px-4 rounded-xl text-xs font-bold transition-colors ${
                    active
                      ? "bg-slate-900 dark:bg-racing-600 text-white"
                      : "bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-800 text-slate-900 dark:text-white"
                  }`}
                >
                  {preset.part}
                </button>
              );
            })}
          </div>
        </div>

        {/* Vehicle Label & Inspection Kind */}
        <div className="bg-white dark:bg-navy-900 rounded-2xl p-4 border border-slate-200 dark:border-navy-800 shadow-card space-y-4">
          <div>
            <label
              htmlFor="vehicle-label"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Vehicle Label
            </label>
            <input
              id="vehicle-label"
              type="text"
              value={vehicleLabel}
              onChange={(event) => setVehicleLabel(event.target.value)}
              placeholder="e.g. Suzuki Alto — ABC 123"
              disabled={busy}
              className="w-full min-h-[48px] bg-slate-50 dark:bg-navy-950 border-2 border-slate-200 dark:border-navy-800 rounded-2xl px-4 text-sm font-semibold text-slate-900 dark:text-white focus:border-racing-600 outline-none"
            />
          </div>

          <fieldset>
            <legend className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Inspection Stage
            </legend>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { value: "pickup", label: "Pickup Photos" },
                  { value: "return", label: "Return Photos" },
                ] as const
              ).map((option) => (
                <label key={option.value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="photo_kind"
                    value={option.value}
                    checked={kind === option.value}
                    onChange={() => setKind(option.value)}
                    disabled={busy}
                    className="peer sr-only"
                  />
                  <div className="min-h-[48px] px-3 rounded-2xl border-2 border-slate-200 dark:border-navy-800 bg-slate-50 dark:bg-navy-950 peer-checked:border-racing-600 peer-checked:bg-racing-50 dark:peer-checked:bg-racing-600/20 flex items-center justify-center">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {option.label}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {message ? (
          <p
            aria-live="polite"
            className="rounded-xl bg-slate-100 dark:bg-navy-900 border border-slate-200 dark:border-navy-800 px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-200 text-center"
          >
            {message}
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-xs font-semibold text-red-800 dark:text-red-200"
          >
            {error}
          </p>
        ) : null}

        {/* Capture & Analyze Actions */}
        <div className="sticky bottom-0 z-10 -mx-4 grid grid-cols-2 gap-3 border-t border-slate-200 bg-[#F8FAFC] px-4 pb-2 pt-3 dark:border-navy-800 dark:bg-navy-950">
          <button
            type="button"
            onClick={() => openCamera()}
            disabled={busy}
            className="cursor-pointer min-h-[54px] rounded-2xl bg-white dark:bg-navy-900 border-2 border-slate-300 dark:border-navy-800 hover:border-slate-900 dark:hover:border-white text-slate-900 dark:text-white text-sm font-bold flex items-center justify-center gap-2 px-3 disabled:opacity-50"
          >
            <svg
              className="w-5 h-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span>Take Photo</span>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              disabled={busy}
              onChange={(event) => {
                const replaceTarget = cameraReplaceTargetRef.current;
                cameraReplaceTargetRef.current = null;
                handleFiles(event, true, replaceTarget);
              }}
              className="hidden"
            />
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            disabled={busy}
            className="cursor-pointer min-h-[54px] rounded-2xl bg-white dark:bg-navy-900 border-2 border-slate-300 dark:border-navy-800 hover:border-slate-900 dark:hover:border-white text-slate-900 dark:text-white text-sm font-bold flex items-center justify-center gap-2 px-3 disabled:opacity-50"
          >
            <svg
              className="w-5 h-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span>{files.length > 0 ? "Add Photos" : "Choose Photos"}</span>
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              disabled={busy}
              onChange={(event) => handleFiles(event, true)}
              className="hidden"
            />
          </button>

          <button
            type="submit"
            disabled={busy || files.length === 0}
            className="col-span-2 min-h-[54px] rounded-xl bg-racing-600 hover:bg-racing-700 disabled:bg-slate-400 dark:disabled:bg-navy-800 disabled:cursor-not-allowed text-white font-semibold text-base flex items-center justify-center gap-2 px-3 transition-colors"
          >
            <span>
              {busy
                ? "Analyzing…"
                : `Analyze ${files.length === 1 ? "photo" : "photos"}`}
            </span>
          </button>
        </div>

      </form>
    </div>
  );
}
