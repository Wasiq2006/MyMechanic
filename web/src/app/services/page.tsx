"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useAppContext } from "@/components/AppContext";
import { PARTNER_SHOPS, openGoogleMapsUrl } from "@/lib/services-data";
import type { PartnerShop } from "@/lib/types";

const MechanicMap = dynamic(
  () => import("@/components/MechanicMap").then((module) => module.MechanicMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="mechanic-map-frame h-[min(55vh,420px)] min-h-[260px] animate-pulse bg-slate-200 dark:bg-navy-800 sm:h-[360px] md:h-[400px] lg:h-[420px]"
        aria-label="Loading mechanic map"
      />
    ),
  },
);

function DetailIcon({ kind }: { kind: "pin" | "tool" | "cost" }) {
  const path = {
    pin: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z",
    tool: "m14.7 6.3 3 3M4 20l7.2-7.2m0 0a5 5 0 0 1 6.6-6.6l-3 3 3 3 3-3a5 5 0 0 1-6.6 6.6Z",
    cost: "M12 2v20m5-15H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  }[kind];
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
      {kind === "pin" ? <circle cx="12" cy="10" r="2.4" /> : null}
    </svg>
  );
}

function WorkshopCard({
  shop,
  selected,
  onSelect,
  onBook,
}: {
  shop: PartnerShop;
  selected: boolean;
  onSelect: () => void;
  onBook: (shop: PartnerShop) => void;
}) {
  if (selected) {
    return (
      <article className="col-span-2 overflow-hidden rounded-[26px] bg-navy-900 p-4 text-white shadow-card dark:border dark:border-navy-700 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-300">Selected workshop</p>
            <h2 className="mt-1 font-display text-2xl font-bold leading-tight">{shop.name}</h2>
          </div>
          <span className="shrink-0 rounded-full border border-white/20 px-2.5 py-1 text-xs font-semibold text-slate-100">
            {shop.distance}
          </span>
        </div>

        <div className="mt-4 space-y-2.5 text-sm text-slate-100">
          <p className="flex items-start gap-2"><DetailIcon kind="pin" /> <span>{shop.address}</span></p>
          <p className="flex items-start gap-2"><DetailIcon kind="tool" /> <span>{shop.specialty}</span></p>
          <p className="flex items-start gap-2"><DetailIcon kind="cost" /> <span>{shop.estimateNote} estimated range</span></p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <a
            href={openGoogleMapsUrl(shop.mapsQuery)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white px-3 text-sm font-bold text-navy-900 transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <DetailIcon kind="pin" /> Directions
          </a>
          <button
            type="button"
            onClick={() => onBook(shop)}
            className="min-h-12 rounded-2xl bg-racing-600 px-3 text-sm font-bold text-white transition-colors hover:bg-racing-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Request service
          </button>
        </div>
      </article>
    );
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`Show ${shop.name} on map and view details`}
      className="group min-h-40 rounded-[24px] border border-slate-200 bg-white p-3.5 text-left shadow-card transition-colors hover:border-racing-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-racing-600 dark:border-navy-800 dark:bg-navy-900 dark:hover:border-racing-500 sm:p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-navy-900 group-hover:bg-racing-50 group-hover:text-racing-700 dark:bg-navy-800 dark:text-white dark:group-hover:bg-racing-600/20 dark:group-hover:text-racing-500">
          <DetailIcon kind="tool" />
        </span>
        <span className="pt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{shop.distance}</span>
      </div>
      <h3 className="mt-3 font-display text-lg font-bold leading-tight text-slate-950 dark:text-white">{shop.name}</h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{shop.specialty}</p>
      <p className="mt-3 border-t border-slate-100 pt-2.5 text-xs font-semibold text-slate-700 dark:border-navy-800 dark:text-slate-200">{shop.estimateNote}</p>
    </button>
  );
}

export default function ServicesPage() {
  const { openBookingSheet } = useAppContext();
  const [selectedShopId, setSelectedShopId] = useState(PARTNER_SHOPS[0].id);
  const selectedShop = useMemo(
    () => PARTNER_SHOPS.find((shop) => shop.id === selectedShopId) ?? PARTNER_SHOPS[0],
    [selectedShopId],
  );
  const otherShops = PARTNER_SHOPS.filter((shop) => shop.id !== selectedShop.id);

  return (
    <div className="space-y-5 pb-2">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold leading-tight text-slate-950 dark:text-white">
          Find a mechanic
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Explore workshops around Islamabad and open a shop to see its details.
        </p>
      </header>

      <section aria-labelledby="workshop-map-heading" className="space-y-2">
        <div className="flex items-center justify-between gap-3 px-0.5">
          <div>
            <h2 id="workshop-map-heading" className="text-sm font-bold text-slate-950 dark:text-white">Workshop map</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Tap a marker to view its details</p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-navy-800 dark:text-slate-200">
            {PARTNER_SHOPS.length} shops
          </span>
        </div>
        <MechanicMap
          shops={PARTNER_SHOPS}
          selectedShop={selectedShop}
          onSelectShop={(shop) => setSelectedShopId(shop.id)}
        />
        <p className="px-0.5 pt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Pins mark the listed neighborhood; confirm the exact shop location before traveling.
        </p>
      </section>

      <section aria-labelledby="nearby-workshops-heading" className="space-y-3">
        <div className="flex items-end justify-between gap-3 px-0.5">
          <div>
            <h2 id="nearby-workshops-heading" className="font-display text-xl font-bold text-slate-950 dark:text-white">Nearby workshops</h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">Select a card to focus the map</p>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Islamabad</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <WorkshopCard
            shop={selectedShop}
            selected
            onSelect={() => undefined}
            onBook={(shop) => openBookingSheet("Vehicle Inspection & Repair", `${shop.name} • ${shop.distance}`)}
          />
          {otherShops.map((shop) => (
            <WorkshopCard
              key={shop.id}
              shop={shop}
              selected={false}
              onSelect={() => setSelectedShopId(shop.id)}
              onBook={(selected) => openBookingSheet("Vehicle Inspection & Repair", `${selected.name} • ${selected.distance}`)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
