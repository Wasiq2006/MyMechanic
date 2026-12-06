"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { PartnerShop } from "@/lib/types";

function shopMarker(selected: boolean) {
  return L.divIcon({
    className: "",
    html: `<span class="mechanic-map-pin${selected ? " mechanic-map-pin-selected" : ""}" aria-hidden="true"></span>`,
    iconSize: [34, 42],
    iconAnchor: [17, 40],
  });
}

function MapBehavior({ shops }: { shops: PartnerShop[] }) {
  const map = useMap();
  const didFit = useRef(false);

  useEffect(() => {
    if (didFit.current || shops.length < 2) return;
    const bounds = L.latLngBounds(
      shops.map((shop) => [shop.coordinates.lat, shop.coordinates.lng]),
    );
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14, animate: false });
    didFit.current = true;
  }, [map, shops]);

  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    observer.observe(container);
    requestAnimationFrame(() => map.invalidateSize({ animate: false }));
    return () => observer.disconnect();
  }, [map]);

  return null;
}

export function MechanicMap({
  shops,
  selectedShop,
  onSelectShop,
}: {
  shops: PartnerShop[];
  selectedShop: PartnerShop;
  onSelectShop: (shop: PartnerShop) => void;
}) {
  return (
    <div
      role="region"
      aria-label={`Map showing ${shops.length} mechanic shops around Islamabad`}
      className="mechanic-map-frame h-[min(55vh,420px)] min-h-[260px] w-full sm:h-[360px] md:h-[400px] lg:h-[420px]"
    >
      <MapContainer
        center={[shops[0].coordinates.lat, shops[0].coordinates.lng]}
        zoom={12}
        scrollWheelZoom={false}
        dragging
        touchZoom
        doubleClickZoom
        style={{ height: "100%", width: "100%" }}
      >
        <MapBehavior shops={shops} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          updateWhenIdle
          keepBuffer={2}
        />
        {shops.map((shop) => (
          <Marker
            key={shop.id}
            position={[shop.coordinates.lat, shop.coordinates.lng]}
            icon={shopMarker(selectedShop.id === shop.id)}
            title={shop.name}
            alt={`Select ${shop.name}`}
            zIndexOffset={selectedShop.id === shop.id ? 500 : 0}
            eventHandlers={{ click: () => onSelectShop(shop) }}
          >
            <Popup>
              <div className="min-w-36">
                <strong className="block text-sm">{shop.name}</strong>
                <span className="mt-1 block text-xs">{shop.address}</span>
                <span className="mt-2 block text-xs font-semibold text-racing-700">
                  {shop.estimateNote} estimated range
                </span>
                <a
                  className="mt-2 inline-flex text-xs font-semibold"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.mapsQuery)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Directions
                </a>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
