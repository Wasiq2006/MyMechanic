"use client";

import { useState, type FormEvent } from "react";
import { useAppContext } from "@/components/AppContext";
import { MapPinIcon } from "@/components/Icons";
import {
  PARTNER_SHOPS,
  SOS_ISSUES,
  openGoogleMapsUrl,
} from "@/lib/services-data";

export function BookingSheet() {
  const {
    booking,
    closeBookingSheet,
    openShopsSheet,
    showToast,
  } = useAppContext();

  const [locationType, setLocationType] = useState<"Garage Bay" | "Home Visit">(
    "Garage Bay",
  );
  const [slot, setSlot] = useState("Today • 2:00 PM");
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  if (!booking.open) {
    return null;
  }

  function handleClose() {
    setSubmittedMsg(null);
    closeBookingSheet();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = `${booking.serviceTitle} at ${booking.shopLabel}, ${locationType.toLowerCase()}, preferred for ${slot}. Call the workshop to confirm.`;
    setSubmittedMsg(message);
    showToast("Booking details ready to confirm");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-service-title"
      className="fixed sm:absolute inset-0 z-40 bg-slate-900/60 dark:bg-black/75 flex flex-col justify-end sheet-backdrop-enter"
    >
      <div className="bg-white dark:bg-navy-900 rounded-t-3xl p-5 pb-7 space-y-4 shadow-2xl border-t border-slate-200 dark:border-navy-800 sheet-panel-enter">
        {submittedMsg ? (
          <div className="text-center py-4 space-y-3">
            <div
              className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 flex items-center justify-center mx-auto text-2xl font-bold"
              aria-hidden="true"
            >
              ✓
            </div>
            <h4 className="font-display font-semibold text-2xl text-slate-950 dark:text-white">
              Booking details
            </h4>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {submittedMsg}
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[52px] rounded-xl bg-slate-900 dark:bg-racing-600 text-white text-sm font-semibold"
            >
              Done
            </button>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h3
                  id="sheet-service-title"
                  className="font-display font-semibold text-2xl text-slate-950 dark:text-white"
                >
                  {booking.serviceTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-navy-950 hover:bg-slate-200 dark:hover:bg-navy-800 text-slate-900 dark:text-white flex items-center justify-center"
                aria-label="Close booking sheet"
              >
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.2}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="bg-slate-50 dark:bg-navy-950 px-4 py-3 rounded-2xl border border-slate-200 dark:border-navy-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-slate-600 dark:text-slate-400 font-semibold">
                    Workshop
                  </span>
                  <button
                    type="button"
                    onClick={() => openShopsSheet(booking.serviceTitle)}
                    className="min-h-[36px] px-2.5 rounded-lg text-xs font-extrabold text-racing-700 dark:text-racing-500 hover:bg-racing-50 dark:hover:bg-racing-600/20 transition-colors"
                  >
                    Change Shop
                  </button>
                </div>
                <a
                  href={openGoogleMapsUrl(booking.shopLabel)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white hover:text-racing-700 dark:hover:text-racing-500 text-left"
                  aria-label="Open selected shop in Google Maps"
                >
                  <MapPinIcon className="w-4 h-4 text-racing-600 dark:text-racing-500 shrink-0" />
                  <span className="underline underline-offset-2">
                    {booking.shopLabel}
                  </span>
                </a>
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Final mechanic quotes vary by shop — tap location to open
                  Google Maps.
                </p>
              </div>

              <fieldset>
                <legend className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Service Location
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  {(["Garage Bay", "Home Visit"] as const).map((option) => (
                    <label key={option} className="cursor-pointer">
                      <input
                        type="radio"
                        name="location_type"
                        value={option}
                        checked={locationType === option}
                        onChange={() => setLocationType(option)}
                        className="peer sr-only"
                      />
                      <div className="min-h-[48px] px-3 rounded-2xl border-2 border-slate-200 dark:border-navy-800 bg-slate-50 dark:bg-navy-950 peer-checked:border-racing-600 peer-checked:bg-racing-50 dark:peer-checked:bg-racing-600/20 flex items-center justify-center">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {option}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div>
                <label
                  htmlFor="sheet-slot"
                  className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Preferred Time Slot
                </label>
                <select
                  id="sheet-slot"
                  value={slot}
                  onChange={(e) => setSlot(e.target.value)}
                  className="w-full min-h-[48px] bg-slate-50 dark:bg-navy-950 border-2 border-slate-200 dark:border-navy-800 rounded-2xl px-4 text-sm font-bold text-slate-900 dark:text-white focus:border-racing-600"
                >
                  <option>Today • 2:00 PM</option>
                  <option>Today • 4:30 PM</option>
                  <option>Tomorrow • 10:00 AM</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full min-h-[54px] bg-racing-600 hover:bg-racing-700 text-white font-semibold text-base rounded-xl"
              >
                Confirm Booking
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export function SosSheet() {
  const { sosOpen, closeSosSheet, showToast } = useAppContext();
  const [selectedIssue, setSelectedIssue] = useState<string>(SOS_ISSUES[0]);
  const [dispatched, setDispatched] = useState(false);

  if (!sosOpen) {
    return null;
  }

  function handleClose() {
    setDispatched(false);
    closeSosSheet();
  }

  function handleDispatch() {
    setDispatched(true);
    showToast("Roadside help details ready");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-sheet-title"
      className="fixed sm:absolute inset-0 z-40 bg-slate-900/65 dark:bg-black/80 flex flex-col justify-end sheet-backdrop-enter"
    >
      <div className="bg-white dark:bg-navy-900 rounded-t-3xl p-5 pb-7 space-y-4 shadow-2xl border-t border-slate-200 dark:border-navy-800 sheet-panel-enter">
        {dispatched ? (
          <div className="text-center py-3 space-y-3.5">
            <div
              className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 flex items-center justify-center mx-auto text-2xl font-extrabold"
              aria-hidden="true"
            >
              ✓
            </div>
            <div>
              <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-400">
                Request details
              </span>
              <h4 className="font-display font-semibold text-2xl text-slate-950 dark:text-white mt-0.5">
                Check workshop availability
              </h4>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                For{" "}
                <strong className="text-slate-900 dark:text-white">
                  {selectedIssue}
                </strong>{" "}
                near F-9 Markaz, Islamabad. Open the area in Maps and call a
                workshop to confirm availability and arrival time.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[52px] rounded-xl bg-slate-900 dark:bg-racing-600 text-white text-sm font-semibold"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3
                  id="sos-sheet-title"
                  className="font-display font-semibold text-2xl text-slate-950 dark:text-white"
                >
                  Roadside help
                </h3>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-navy-950 hover:bg-slate-200 dark:hover:bg-navy-800 text-slate-900 dark:text-white flex items-center justify-center"
                aria-label="Close Emergency SOS sheet"
              >
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.2}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <a
              href={openGoogleMapsUrl("F-9 Markaz, Islamabad")}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full text-left bg-slate-50 dark:bg-navy-950 hover:border-racing-600 rounded-2xl p-3.5 border border-slate-200 dark:border-navy-800 flex items-center gap-3 transition-colors"
              aria-label="Open F-9 Markaz Islamabad in Google Maps"
            >
              <div className="w-10 h-10 rounded-xl bg-racing-50 dark:bg-racing-600/20 text-racing-700 dark:text-racing-500 flex items-center justify-center shrink-0">
                <MapPinIcon className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Service area
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  F-9 Markaz, Islamabad — Mobile Unit Ready
                </p>
              </div>
            </a>

            <fieldset>
              <legend className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                What do you need help with?
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                {SOS_ISSUES.map((issue) => (
                  <label key={issue} className="cursor-pointer">
                    <input
                      type="radio"
                      name="sos_issue"
                      value={issue}
                      checked={selectedIssue === issue}
                      onChange={() => setSelectedIssue(issue)}
                      className="peer sr-only"
                    />
                    <div className="min-h-[50px] px-3 rounded-2xl border-2 border-slate-200 dark:border-navy-800 bg-slate-50 dark:bg-navy-950 peer-checked:border-racing-600 peer-checked:bg-racing-50 dark:peer-checked:bg-racing-600/20 flex items-center justify-center text-center">
                      <span className="font-bold text-xs text-slate-900 dark:text-white">
                        {issue}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </fieldset>

            <button
              type="button"
              onClick={handleDispatch}
              className="w-full min-h-[54px] bg-racing-600 hover:bg-racing-700 text-white font-semibold text-base rounded-xl"
            >
              Dispatch Nearest Mechanic Now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ShopsSheet() {
  const { shops, closeShopsSheet, openBookingSheet } = useAppContext();

  if (!shops.open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shops-sheet-title"
      className="fixed sm:absolute inset-0 z-40 bg-slate-900/65 dark:bg-black/80 flex flex-col justify-end sheet-backdrop-enter"
    >
      <div className="bg-white dark:bg-navy-900 rounded-t-3xl p-5 pb-7 space-y-4 shadow-2xl border-t border-slate-200 dark:border-navy-800 max-h-[82%] flex flex-col sheet-panel-enter">
        <div className="flex items-center justify-between shrink-0">
          <div>
            <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">
              Partner Workshops • Islamabad
            </span>
            <h3
              id="shops-sheet-title"
              className="font-display font-semibold text-2xl text-slate-950 dark:text-white"
            >
              Nearby Shops &amp; Garages
            </h3>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
              For: {shops.serviceTitle} (Rates vary by workshop)
            </p>
          </div>
          <button
            type="button"
            onClick={closeShopsSheet}
            className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-navy-950 hover:bg-slate-200 dark:hover:bg-navy-800 text-slate-900 dark:text-white flex items-center justify-center shrink-0"
            aria-label="Close nearby shops sheet"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto no-scrollbar pr-0.5">
          {PARTNER_SHOPS.map((shop) => (
            <div
              key={shop.id}
              className="bg-slate-50 dark:bg-navy-950 rounded-2xl p-4 border border-slate-200 dark:border-navy-800 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    {shop.name}
                  </p>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-950 dark:text-amber-300 text-[11px] font-bold shrink-0">
                    ★ {shop.rating}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">
                  {shop.address} • {shop.distance}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                  {shop.specialty} • {shop.estimateNote}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={openGoogleMapsUrl(shop.mapsQuery)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${shop.name} in Google Maps`}
                  className="w-11 h-11 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 text-racing-700 dark:text-racing-500 flex items-center justify-center hover:bg-racing-50 dark:hover:bg-racing-600/20"
                >
                  <MapPinIcon className="w-5 h-5" />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    openBookingSheet(
                      shops.serviceTitle,
                      `${shop.name} • ${shop.distance}`,
                    )
                  }
              className="min-h-[44px] px-3.5 rounded-lg bg-racing-600 hover:bg-racing-700 text-white text-sm font-semibold"
                >
                  Select
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
