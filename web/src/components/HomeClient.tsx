"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAppContext } from "@/components/AppContext";
import { MapsLinkButton, ServiceIcon } from "@/components/Icons";
import {
  FAQ_ITEMS,
  QUICK_SERVICES,
  formatPkrRange,
} from "@/lib/services-data";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import type { InspectionRecord } from "@/lib/types";

function statusBadge(status: InspectionRecord["status"]) {
  switch (status) {
    case "complete":
      return {
        label: "Report Ready",
        classes:
          "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30",
      };
    case "analyzing":
      return {
        label: "Analyzing",
        classes:
          "bg-amber-100 dark:bg-amber-500/20 text-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-500/30",
      };
    case "failed":
      return {
        label: "Failed",
        classes:
          "bg-red-100 dark:bg-red-500/20 text-red-900 dark:text-red-300 border-red-300 dark:border-red-500/30",
      };
    default:
      return {
        label: "Draft",
        classes:
          "bg-slate-100 dark:bg-navy-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-navy-700",
      };
  }
}

export function HomeClient() {
  const { openBookingSheet } = useAppContext();
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [inspections, setInspections] = useState<InspectionRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(() =>
    isSupabaseConfigured(),
  );
  const [supabaseReady] = useState<boolean>(() => isSupabaseConfigured());

  useEffect(() => {
    if (!supabaseReady) {
      return;
    }

    let active = true;
    async function loadInspections() {
      try {
        const supabase = getSupabase();
        const { data, error } = await supabase
          .from("inspections")
          .select(
            "id, created_at, vehicle_label, status, report_token, summary, total_cost_min, total_cost_max",
          )
          .order("created_at", { ascending: false })
          .limit(5);

        if (!active) return;
        if (!error && data) {
          setInspections(data as InspectionRecord[]);
        }
      } catch {
        // Keep graceful empty state if Supabase is unreachable.
      } finally {
        if (active) {
          setLoadingHistory(false);
        }
      }
    }

    void loadInspections();
    return () => {
      active = false;
    };
  }, [supabaseReady]);

  return (
    <div className="space-y-8">
      <section aria-labelledby="hero-heading" className="space-y-4 pt-1">
        <div>
          <h1
            id="hero-heading"
            className="font-display font-bold text-[34px] text-slate-950 dark:text-white leading-[1.04] tracking-tight"
          >
            Inspect a vehicle
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            Photograph the car at pickup or return. Get a damage summary and an
            estimated repair range.
          </p>
        </div>

        <div className="flex gap-2.5">
          <Link
            href="/camera"
            className="flex-1 min-h-[50px] px-4 rounded-xl bg-racing-600 hover:bg-racing-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <svg
              className="w-5 h-5"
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
            <span>Start inspection</span>
          </Link>
          <a
            href="#recent"
            className="min-h-[50px] px-4 rounded-xl border border-slate-300 dark:border-navy-700 hover:border-slate-500 dark:hover:border-slate-400 text-slate-900 dark:text-white text-sm font-semibold flex items-center justify-center transition-colors"
          >
            History
          </a>
        </div>
      </section>

      {/* Quick Services 2x2 Grid */}
      <section aria-labelledby="services-heading">
        <div className="flex items-center justify-between mb-3">
          <h2
            id="services-heading"
            className="font-display font-semibold text-xl text-slate-950 dark:text-white"
          >
            Services
          </h2>
          <Link
            href="/services"
            className="text-sm font-semibold text-racing-700 dark:text-racing-500 hover:underline underline-offset-4"
          >
            All services
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          {QUICK_SERVICES.map((service) => (
            <div
              key={service.id}
              className="min-h-[112px] bg-white dark:bg-navy-900 hover:border-slate-400 dark:hover:border-slate-600 p-4 rounded-xl border border-slate-200 dark:border-navy-800 flex flex-col justify-between transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openBookingSheet(service.title, service.shopLabel)
                  }
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    service.accent === "red"
                      ? "bg-racing-50 dark:bg-racing-600/20 text-racing-700 dark:text-racing-500"
                      : "bg-slate-100 dark:bg-navy-800 text-slate-900 dark:text-slate-100"
                  }`}
                  aria-label={`Book ${service.title}`}
                >
                  <ServiceIcon id={service.id} />
                </button>
                <MapsLinkButton
                  query={service.mapsQuery}
                  label={`Open ${service.shopLabel} in Google Maps`}
                  className="w-12 h-12 -mt-1 -mr-1 rounded-xl bg-slate-100 dark:bg-navy-950 hover:bg-racing-50 dark:hover:bg-racing-600/20 text-racing-700 dark:text-racing-500 border border-slate-200 dark:border-navy-800 flex items-center justify-center transition-colors shrink-0"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  openBookingSheet(service.title, service.shopLabel)
                }
                className="mt-2.5 text-left w-full"
              >
                <p className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                  {service.title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                  {service.subtitle}
                </p>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Inspections / Activity */}
      <section id="recent" aria-labelledby="recent-heading">
        <div className="flex items-center justify-between mb-3">
          <h2
            id="recent-heading"
            className="font-display font-semibold text-xl text-slate-950 dark:text-white"
          >
            Recent Inspections
          </h2>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-navy-800 bg-white dark:bg-navy-900 divide-y divide-slate-200 dark:divide-navy-800 overflow-hidden">
          {loadingHistory ? (
            <div className="p-4 text-sm text-slate-600 dark:text-slate-400">
              Loading recent inspections…
            </div>
          ) : inspections.length > 0 ? (
            inspections.map((item) => {
              const badge = statusBadge(item.status);
              const dateLabel = new Date(item.created_at).toLocaleDateString(
                "en-PK",
                {
                  month: "short",
                  day: "numeric",
                },
              );
              const hasCost =
                typeof item.total_cost_max === "number" &&
                item.total_cost_max > 0;

              return (
                <Link
                  key={item.id}
                  href={`/report/${item.report_token}`}
                  className="w-full min-h-[72px] px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-navy-800/60 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {item.vehicle_label || "Vehicle Inspection"}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 truncate">
                      {dateLabel}
                      {hasCost
                        ? `  ·  ${formatPkrRange(item.total_cost_min, item.total_cost_max)}`
                        : item.summary
                          ? ` • ${item.summary}`
                          : ""}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-md border text-xs font-semibold shrink-0 ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </Link>
              );
            })
          ) : (
            <div className="p-5 text-center space-y-2">
              <p className="font-semibold text-sm text-slate-900 dark:text-white">
                No inspections recorded yet
              </p>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {supabaseReady
                  ? "Start a pickup or return photo scan to generate your first shareable report."
                  : "Connect Supabase env vars to persist history, or tap New Inspection to test the camera flow."}
              </p>
              <Link
                href="/camera"
                className="inline-flex min-h-[44px] px-4 rounded-lg bg-slate-900 dark:bg-racing-600 text-white text-sm font-semibold items-center justify-center mt-1"
              >
                Start Photo Scan
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Interactive FAQs Accordion */}
      <section aria-labelledby="faq-heading" className="space-y-3">
        <div className="flex items-center px-1">
          <h2
            id="faq-heading"
            className="font-display font-semibold text-xl text-slate-950 dark:text-white"
          >
            Common questions
          </h2>
        </div>

        <div className="border-t border-slate-200 dark:border-navy-800">
          {FAQ_ITEMS.map((faq) => {
            const isOpen = openFaqId === faq.id;
            return (
              <div
                key={faq.id}
                className="border-b border-slate-200 dark:border-navy-800"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`${faq.id}-panel`}
                  onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                  className="w-full min-h-[58px] px-1 py-3 text-left flex items-center justify-between gap-4 font-semibold text-sm text-slate-900 dark:text-white"
                >
                  <span>{faq.question}</span>
                  <svg
                    className={`w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-200 ease-workshop ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.4}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </button>
                <div
                  id={`${faq.id}-panel`}
                  aria-hidden={!isOpen}
                  className={`grid transition-[grid-template-rows] duration-200 ease-workshop ${
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="px-1 pb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
