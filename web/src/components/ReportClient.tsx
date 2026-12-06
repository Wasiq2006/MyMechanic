"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAppContext } from "@/components/AppContext";
import { formatPkrRange } from "@/lib/services-data";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import type {
  DamageRecord,
  InspectionPhotoRecord,
  InspectionRecord,
} from "@/lib/types";

function severityBadge(severity: DamageRecord["severity"]) {
  switch (severity) {
    case "severe":
      return "bg-red-100 dark:bg-red-500/20 text-red-900 dark:text-red-300 border-red-300 dark:border-red-500/30";
    case "moderate":
      return "bg-amber-100 dark:bg-amber-500/20 text-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-500/30";
    default:
      return "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30";
  }
}

function formatDamageLabel(type: DamageRecord["type"]): string {
  switch (type) {
    case "broken_part":
      return "Broken Part";
    case "dent":
      return "Dent";
    case "scratch":
      return "Scratch";
    case "crack":
      return "Crack";
    default:
      return "Vehicle Damage";
  }
}

function AnnotatedPhoto({
  photo,
  damages,
}: {
  photo: InspectionPhotoRecord;
  damages: DamageRecord[];
}) {
  const [dims, setDims] = useState<{ width: number; height: number } | null>(
    null,
  );

  if (!photo.public_url) {
    return null;
  }

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-navy-800 bg-slate-100 dark:bg-navy-950">
      <Image
        src={photo.public_url}
        alt={`${photo.kind} inspection photo`}
        width={800}
        height={600}
        onLoad={(event) => {
          const img = event.currentTarget;
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            setDims({ width: img.naturalWidth, height: img.naturalHeight });
          }
        }}
        className="w-full h-auto block"
      />
      <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-slate-900/80 text-white text-xs font-semibold capitalize">
        {photo.kind}
      </span>

      {dims
        ? damages.map((damage) => {
            if (!damage.bbox || damage.bbox.length !== 4) {
              return null;
            }
            const [x, y, w, h] = damage.bbox;
            const left = `${Math.max(0, Math.min(100, (x / dims.width) * 100))}%`;
            const top = `${Math.max(0, Math.min(100, (y / dims.height) * 100))}%`;
            const width = `${Math.max(2, Math.min(100, (w / dims.width) * 100))}%`;
            const height = `${Math.max(2, Math.min(100, (h / dims.height) * 100))}%`;

            return (
              <div
                key={damage.id}
                style={{ left, top, width, height }}
                className="absolute border-2 border-racing-500 bg-racing-500/15 rounded-md pointer-events-none"
              >
                <span className="absolute -top-5 left-0 bg-racing-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap">
                  {formatDamageLabel(damage.type)} • {damage.severity}
                </span>
              </div>
            );
          })
        : null}
    </div>
  );
}

export function ReportClient({ token }: { token: string }) {
  const { openBookingSheet, showToast } = useAppContext();

  const [inspection, setInspection] = useState<InspectionRecord | null>(null);
  const [photos, setPhotos] = useState<InspectionPhotoRecord[]>([]);
  const [damages, setDamages] = useState<DamageRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(() => isSupabaseConfigured());
  const [error, setError] = useState<string | null>(() =>
    isSupabaseConfigured()
      ? null
      : "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY) to load saved reports.",
  );

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      return;
    }

    let active = true;
    async function loadReport() {
      try {
        const supabase = getSupabase();
        const { data: insp, error: inspErr } = await supabase
          .from("inspections")
          .select(
            "id, created_at, vehicle_label, status, report_token, summary, total_cost_min, total_cost_max",
          )
          .eq("report_token", token)
          .maybeSingle();

        if (!active) return;
        if (inspErr) {
          throw new Error(inspErr.message);
        }
        if (!insp) {
          setError("No inspection report found for this token.");
          setLoading(false);
          return;
        }

        const record = insp as InspectionRecord;
        setInspection(record);

        const [photosRes, damagesRes] = await Promise.all([
          supabase
            .from("inspection_photos")
            .select(
              "id, inspection_id, kind, storage_path, public_url, created_at",
            )
            .eq("inspection_id", record.id)
            .order("created_at", { ascending: true }),
          supabase
            .from("damages")
            .select(
              "id, inspection_id, photo_id, type, location, severity, cost_min, cost_max, confidence, bbox, is_new, created_at",
            )
            .eq("inspection_id", record.id)
            .order("created_at", { ascending: true }),
        ]);

        if (!active) return;
        if (photosRes.data) {
          setPhotos(photosRes.data as InspectionPhotoRecord[]);
        }
        if (damagesRes.data) {
          setDamages(damagesRes.data as DamageRecord[]);
        }
      } catch (caught) {
        if (!active) return;
        setError(
          caught instanceof Error
            ? caught.message
            : "Could not load inspection report.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadReport();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Shareable report link copied");
    } catch {
      showToast("Copy link from your browser address bar");
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Row */}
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
        <div className="text-center min-w-0">
          <h1 className="font-display font-semibold text-2xl text-slate-950 dark:text-white truncate">
            {inspection?.vehicle_label || "Vehicle Report"}
          </h1>
        </div>
        <button
          type="button"
          onClick={handleCopyLink}
          className="min-h-[48px] px-3 rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 hover:border-racing-600 text-xs font-bold text-slate-900 dark:text-white shrink-0"
          aria-label="Copy shareable report link"
        >
          Share
        </button>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-navy-900 rounded-3xl p-6 border border-slate-200 dark:border-navy-800 shadow-card text-center text-sm font-semibold text-slate-600 dark:text-slate-300">
          Loading inspection report…
        </div>
      ) : error ? (
        <div className="bg-white dark:bg-navy-900 rounded-3xl p-6 border border-red-200 dark:border-red-500/30 shadow-card space-y-3">
          <p className="font-bold text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
            Token: {token}
          </p>
          <Link
            href="/camera"
              className="inline-flex min-h-[48px] px-5 rounded-xl bg-racing-600 hover:bg-racing-700 text-white text-sm font-semibold items-center justify-center"
          >
            Start New Inspection
          </Link>
        </div>
      ) : inspection ? (
        <>
          {/* Cost Estimate & Summary Card */}
          <section className="bg-white dark:bg-navy-900 rounded-3xl p-5 border border-slate-200 dark:border-navy-800 shadow-card space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {new Date(inspection.created_at).toLocaleString("en-PK", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                  {inspection.summary || "Inspection completed."}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-500/20 text-emerald-950 dark:text-emerald-300 text-xs font-semibold capitalize shrink-0">
                {inspection.status}
              </span>
            </div>

            <div className="bg-slate-50 dark:bg-navy-950 rounded-2xl p-4 border border-slate-200 dark:border-navy-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Estimated Repair Cost
                </p>
                <p className="font-display font-extrabold text-2xl text-slate-900 dark:text-white">
                  {formatPkrRange(
                    inspection.total_cost_min,
                    inspection.total_cost_max,
                  )}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Damages Found
                </p>
                <p className="font-display font-extrabold text-2xl text-racing-700 dark:text-racing-500">
                  {damages.length}
                </p>
              </div>
            </div>

            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Cost ranges are estimates in PKR. Ask a mechanic to confirm the
              final quote.
            </p>
          </section>

          {/* Inspection Photos (with Bounding Boxes when photo_id matches or on single-photo scans) */}
          {photos.length > 0 ? (
            <section aria-labelledby="photos-heading" className="space-y-3">
              <h2
                id="photos-heading"
                className="font-display font-semibold text-xl text-slate-950 dark:text-white px-1"
              >
                Inspection Photos
              </h2>
              <div className="space-y-3">
                {photos.map((photo, index) => {
                  const matchedDamages = damages.filter(
                    (d) =>
                      d.photo_id === photo.id ||
                      (d.photo_id === null && index === 0 && photos.length === 1),
                  );
                  return (
                    <AnnotatedPhoto
                      key={photo.id}
                      photo={photo}
                      damages={matchedDamages}
                    />
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Detected Damages Breakdown */}
          <section aria-labelledby="damages-heading" className="space-y-3">
            <h2
              id="damages-heading"
              className="font-display font-semibold text-xl text-slate-950 dark:text-white px-1"
            >
              Detected Damages
            </h2>

            {damages.length > 0 ? (
              <div className="space-y-3">
                {damages.map((damage) => (
                  <div
                    key={damage.id}
                    className="bg-white dark:bg-navy-900 rounded-2xl p-4 border border-slate-200 dark:border-navy-800 shadow-card flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-sm text-slate-900 dark:text-white">
                          {formatDamageLabel(damage.type)}
                        </p>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold capitalize ${severityBadge(damage.severity)}`}
                        >
                          {damage.severity}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Location:{" "}
                        <span className="capitalize text-slate-800 dark:text-slate-200">
                          {damage.location || "unknown"}
                        </span>{" "}
                        • Confidence:{" "}
                        {Math.round((damage.confidence ?? 0) * 100)}%
                      </p>
                    </div>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white text-right shrink-0">
                      {formatPkrRange(damage.cost_min, damage.cost_max)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white dark:bg-navy-900 rounded-2xl p-5 border border-slate-200 dark:border-navy-800 text-center text-sm font-medium text-slate-600 dark:text-slate-300">
                No damage was detected in this inspection.
              </div>
            )}
          </section>

          {/* Repair Quote / Action CTA */}
          <div className="flex gap-3 pt-1">
            <Link
              href="/camera"
              className="min-h-[52px] px-5 rounded-2xl bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 dark:hover:bg-navy-700 text-slate-900 dark:text-white font-bold text-sm flex items-center justify-center"
            >
              New Scan
            </Link>
            <button
              type="button"
              onClick={() =>
                openBookingSheet(
                  inspection.vehicle_label
                    ? `Repair: ${inspection.vehicle_label}`
                    : "Body & Damage Repair",
                  "F-9 Auto Hub • 0.8 km",
                )
              }
              className="flex-1 min-h-[52px] bg-racing-600 hover:bg-racing-700 text-white font-semibold text-base rounded-xl"
            >
              Book Repair Now
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
