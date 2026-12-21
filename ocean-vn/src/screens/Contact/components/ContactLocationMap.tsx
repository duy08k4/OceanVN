"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AttributionControl,
  Map as MapLibreMap,
  Marker,
  Popup,
  setWorkerUrl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { LocateFixed, Minus, Plus } from "lucide-react";
import {
  fetchCleanVietnamMapStyle,
  mountVietnamSovereigntyMarkers,
} from "@/src/lib/vietnamMap";
import type { ContactOrganizationLocation } from "@/src/types";

interface ContactLocationMapProps {
  location: ContactOrganizationLocation;
}

function createLocationMarkerElement(shortName: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.ariaLabel = `Vị trí ${shortName}`;
  button.style.display = "inline-flex";
  button.style.alignItems = "center";
  button.style.gap = "6px";
  button.style.padding = "5px 10px";
  button.style.borderRadius = "9999px";
  button.style.background = "#ffffff";
  button.style.border = "2px solid #1d92df";
  button.style.boxShadow = "0 4px 14px rgba(0, 0, 0, 0.16)";
  button.style.cursor = "pointer";
  button.style.fontFamily = "var(--font-inter), sans-serif";

  const dot = document.createElement("span");
  dot.style.width = "10px";
  dot.style.height = "10px";
  dot.style.borderRadius = "9999px";
  dot.style.background = "#38a9f4";
  dot.style.flexShrink = "0";
  button.appendChild(dot);

  const label = document.createElement("span");
  label.textContent = shortName;
  label.style.fontSize = "12px";
  label.style.fontWeight = "700";
  label.style.color = "#000000";
  label.style.whiteSpace = "nowrap";
  button.appendChild(label);

  return button;
}

function createLocationPopupContent(
  location: ContactOrganizationLocation
): HTMLDivElement {
  const container = document.createElement("div");
  container.style.padding = "4px 6px";
  container.style.maxWidth = "230px";
  container.style.fontFamily = "var(--font-inter), sans-serif";

  const title = document.createElement("div");
  title.textContent = `${location.organizationName} (${location.shortName})`;
  title.style.fontSize = "12px";
  title.style.fontWeight = "700";
  title.style.color = "var(--foreground)";
  container.appendChild(title);

  const address = document.createElement("div");
  address.textContent = location.address;
  address.style.marginTop = "3px";
  address.style.fontSize = "11px";
  address.style.lineHeight = "1.4";
  address.style.color = "var(--foreground-secondary)";
  container.appendChild(address);

  return container;
}

export default function ContactLocationMap({
  location,
}: ContactLocationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    let isDisposed = false;
    const abortController = new AbortController();
    const markers: Marker[] = [];
    let popup: Popup | null = null;

    async function initMap() {
      if (!container || isDisposed) return;

      const mapStyle = await fetchCleanVietnamMapStyle({
        signal: abortController.signal,
        preserveStreetAndCityLabels: true,
      });

      if (isDisposed || !containerRef.current || mapRef.current) return;

      setWorkerUrl("/maplibre-gl-worker.mjs");

      const map = new MapLibreMap({
        container: containerRef.current,
        center: [location.longitude, location.latitude],
        zoom: location.zoom,
        minZoom: 3,
        maxZoom: 18,
        attributionControl: false,
        style: mapStyle,
      });

      map.addControl(
        new AttributionControl({
          compact: true,
          customAttribution: "© OpenFreeMap © OpenMapTiles © OpenStreetMap",
        }),
        "bottom-right"
      );

      map.on("load", () => {
        markers.push(...mountVietnamSovereigntyMarkers(map));

        popup = new Popup({
          offset: 20,
          closeButton: true,
          closeOnClick: false,
        })
          .setLngLat([location.longitude, location.latitude])
          .setDOMContent(createLocationPopupContent(location));

        const markerEl = createLocationMarkerElement(location.shortName);
        const officeMarker = new Marker({
          element: markerEl,
          anchor: "center",
        })
          .setLngLat([location.longitude, location.latitude])
          .setPopup(popup)
          .addTo(map);

        markers.push(officeMarker);
        popup.addTo(map);
        setIsMapReady(true);
      });

      mapRef.current = map;
    }

    void initMap();

    return () => {
      isDisposed = true;
      abortController.abort();
      for (const marker of markers) {
        marker.remove();
      }
      popup?.remove();
      mapRef.current?.remove();
      mapRef.current = null;
      setIsMapReady(false);
    };
  }, [location]);

  function handleZoomIn() {
    mapRef.current?.zoomIn({ duration: 350 });
  }

  function handleZoomOut() {
    mapRef.current?.zoomOut({ duration: 350 });
  }

  function handleResetCenter() {
    mapRef.current?.flyTo({
      center: [location.longitude, location.latitude],
      zoom: location.zoom,
      duration: 800,
      essential: true,
    });
  }

  return (
    <div className="relative h-[340px] w-full bg-surface-muted sm:h-[420px] lg:h-[450px]">
      {!isMapReady && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-surface-muted text-xs text-foreground-muted"
        >
          Đang tải bản đồ vị trí...
        </div>
      )}

      <div
        ref={containerRef}
        aria-label={`Bản đồ vị trí ${location.organizationName} (${location.shortName})`}
        className="h-full w-full"
      />

      {/* Bộ nút điều khiển thu phóng & quay về vị trí cơ quan */}
      <div className="absolute top-3 right-3 z-20 flex flex-col overflow-hidden rounded-lg border border-border bg-background/95 shadow-xs">
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Phóng to bản đồ"
          title="Phóng to"
          className="flex h-8 w-8 items-center justify-center border-b border-border text-foreground-secondary transition-colors hover:bg-brand-sky-soft hover:text-brand-sky-dark"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Thu nhỏ bản đồ"
          title="Thu nhỏ"
          className="flex h-8 w-8 items-center justify-center border-b border-border text-foreground-secondary transition-colors hover:bg-brand-sky-soft hover:text-brand-sky-dark"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleResetCenter}
          aria-label={`Quay về vị trí ${location.shortName}`}
          title={`Về vị trí ${location.shortName}`}
          className="flex h-8 w-8 items-center justify-center text-foreground-secondary transition-colors hover:bg-brand-sky-soft hover:text-brand-sky-dark"
        >
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
