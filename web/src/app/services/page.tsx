"use client";

import { useAppContext } from "@/components/AppContext";
import { MapsLinkButton } from "@/components/Icons";
import { QUICK_SERVICES } from "@/lib/services-data";

export default function ServicesPage() {
  const { openBookingSheet, openShopsSheet } = useAppContext();

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-3xl text-slate-950 dark:text-white">
            Services
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Choose a service to request a booking or open its location.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {QUICK_SERVICES.map((service) => (
          <div
            key={service.id}
            className="w-full min-h-[76px] bg-white dark:bg-navy-900 hover:border-slate-400 dark:hover:border-slate-600 p-4 rounded-xl border border-slate-200 dark:border-navy-800 flex items-center justify-between gap-3 transition-colors"
          >
            <button
              type="button"
              onClick={() => openBookingSheet(service.title, service.shopLabel)}
              className="flex-1 text-left min-h-[48px] flex flex-col justify-center"
            >
              <p className="font-bold text-base text-slate-900 dark:text-white">
                {service.title}
              </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {service.subtitle}
              </p>
            </button>
            <MapsLinkButton
              query={service.mapsQuery}
              label={`Open ${service.shopLabel} in Google Maps`}
              className="w-12 h-12 rounded-xl bg-racing-50 dark:bg-racing-600/20 hover:bg-racing-100 dark:hover:bg-racing-600/30 text-racing-700 dark:text-racing-500 border border-racing-200 dark:border-racing-600/30 flex items-center justify-center shrink-0 transition-colors"
            />
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => openShopsSheet("Vehicle Inspection & Repair")}
        className="w-full min-h-[52px] rounded-xl bg-slate-900 dark:bg-navy-800 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
      >
        Browse Partner Workshops in Islamabad
      </button>
    </div>
  );
}
