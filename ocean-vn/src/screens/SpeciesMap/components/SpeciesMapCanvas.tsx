"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AttributionControl,
  Map as MapLibreMap,
  Marker,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  VIETNAM_MARINE_MAP_CONFIG,
  VIETNAM_SOVEREIGNTY_LABELS,
} from "@/src/config";
import {
  getScientificName,
  getScientificNameSegments,
  getThreatenedLevel,
} from "@/src/screens/Species/speciesHelpers";
import type { Species } from "@/src/types";

export interface MapFocusTarget {
  longitude: number;
  latitude: number;
  zoom?: number;
  seq: number;
}

interface SpeciesMapCanvasProps {
  species: Species[];
  selectedSpeciesId: string | null;
  focusTarget: MapFocusTarget | null;
  resetViewSeq: number;
  zoomInSeq: number;
  zoomOutSeq: number;
  onSelectSpecies: (
    item: Species,
    latitude: number,
    longitude: number
  ) => void;
  onClearSelection: () => void;
}

const SOURCE_ID = "species-points";
const CLUSTER_LAYER_ID = "species-clusters";
const POINT_LAYER_ID = "species-unclustered-points";
const SELECTED_LAYER_ID = "species-selected-points";

function createSovereigntyMarkerElement(
  name: string,
  sublabel: string | undefined,
  kind: "archipelago" | "sea"
): HTMLDivElement {
  const wrapper = document.createElement("div");
  wrapper.style.pointerEvents = "none";
  wrapper.style.userSelect = "none";
  wrapper.style.textAlign = "center";

  if (kind === "archipelago") {
    wrapper.style.background = "rgba(255, 255, 255, 0.92)";
    wrapper.style.border = "1px solid #d4d4d8";
    wrapper.style.borderRadius = "8px";
    wrapper.style.padding = "4px 8px";
    wrapper.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.08)";

    const titleEl = document.createElement("div");
    titleEl.textContent = name;
    titleEl.style.fontSize = "11px";
    titleEl.style.fontWeight = "700";
    titleEl.style.color = "#000000";
    titleEl.style.lineHeight = "1.25";
    titleEl.style.whiteSpace = "nowrap";
    wrapper.appendChild(titleEl);

    if (sublabel) {
      const subEl = document.createElement("div");
      subEl.textContent = sublabel;
      subEl.style.fontSize = "10px";
      subEl.style.fontWeight = "600";
      subEl.style.color = "#486b94";
      subEl.style.lineHeight = "1.2";
      subEl.style.whiteSpace = "nowrap";
      wrapper.appendChild(subEl);
    }
  } else {
    const seaEl = document.createElement("div");
    seaEl.textContent = name;
    seaEl.style.fontSize = "12px";
    seaEl.style.fontWeight = "700";
    seaEl.style.letterSpacing = "0.14em";
    seaEl.style.color = "#5e85b1";
    seaEl.style.textShadow = "0 1px 4px rgba(255, 255, 255, 0.95)";
    seaEl.style.whiteSpace = "nowrap";
    wrapper.appendChild(seaEl);
  }

  return wrapper;
}

export default function SpeciesMapCanvas({
  species,
  selectedSpeciesId,
  focusTarget,
  resetViewSeq,
  zoomInSeq,
  zoomOutSeq,
  onSelectSpecies,
  onClearSelection,
}: SpeciesMapCanvasProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const clusterMarkersRef = useRef<Marker[]>([]);
  const popupRef = useRef<Popup | null>(null);

  const [isMapReady, setIsMapReady] = useState(false);

  const speciesById = useMemo(
    () => new Map(species.map((item) => [item.id, item])),
    [species]
  );
  const speciesByIdRef = useRef(speciesById);
  useEffect(() => {
    speciesByIdRef.current = speciesById;
  }, [speciesById]);

  const onSelectSpeciesRef = useRef(onSelectSpecies);
  useEffect(() => {
    onSelectSpeciesRef.current = onSelectSpecies;
  }, [onSelectSpecies]);

  const onClearSelectionRef = useRef(onClearSelection);
  useEffect(() => {
    onClearSelectionRef.current = onClearSelection;
  }, [onClearSelection]);

  const geojson = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(() => {
    const features: GeoJSON.Feature<GeoJSON.Point>[] = [];

    for (const item of species) {
      const scientificName = getScientificName(item);
      const level = getThreatenedLevel(item.threatened_symbol);

      for (const coord of item.coordinates) {
        features.push({
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [coord.longitude, coord.latitude],
          },
          properties: {
            coordId: coord.id,
            speciesId: item.id,
            scientificName,
            threatenedSymbol: item.threatened_symbol,
            threatenedHex: level.hex,
            latitude: coord.latitude,
            longitude: coord.longitude,
          },
        });
      }
    }

    return {
      type: "FeatureCollection",
      features,
    };
  }, [species]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    let isDisposed = false;
    const abortController = new AbortController();
    const sovereigntyMarkers: Marker[] = [];

    async function initMap() {
      if (!container || isDisposed) return;

      let mapStyle: StyleSpecification = {
        version: 8,
        sources: {},
        layers: [
          {
            id: "ocean-fallback-background",
            type: "background",
            paint: { "background-color": "#eef8ff" },
          },
        ],
      };

      try {
        const response = await fetch(VIETNAM_MARINE_MAP_CONFIG.styleUrl, {
          signal: abortController.signal,
        });
        if (response.ok) {
          const rawStyle = (await response.json()) as StyleSpecification;
          mapStyle = {
            ...rawStyle,
            layers: rawStyle.layers.filter(
              (layer) =>
                layer.type !== "symbol" && layer.id !== "boundary_disputed"
            ),
          };
        }
      } catch {
        // Fallback sang nền biển tối giản nếu không tải được style
      }

      if (isDisposed || !mapContainerRef.current || mapRef.current) return;

      setWorkerUrl("/maplibre-gl-worker.mjs");

      const map = new MapLibreMap({
        container: mapContainerRef.current,
        center: VIETNAM_MARINE_MAP_CONFIG.center,
        zoom: VIETNAM_MARINE_MAP_CONFIG.zoom,
        minZoom: VIETNAM_MARINE_MAP_CONFIG.minZoom,
        maxZoom: VIETNAM_MARINE_MAP_CONFIG.maxZoom,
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

      function syncClusterCountMarkers() {
        for (const marker of clusterMarkersRef.current) {
          marker.remove();
        }
        clusterMarkersRef.current = [];

        if (!map.getLayer(CLUSTER_LAYER_ID)) return;

        const clusterFeatures = map.queryRenderedFeatures({
          layers: [CLUSTER_LAYER_ID],
        });

        const seenClusterIds = new Set<number>();
        for (const feature of clusterFeatures) {
          const clusterId = feature.properties?.cluster_id as
            | number
            | undefined;
          const count = feature.properties?.point_count as number | undefined;
          if (
            clusterId === undefined ||
            count === undefined ||
            seenClusterIds.has(clusterId)
          ) {
            continue;
          }
          seenClusterIds.add(clusterId);

          if (feature.geometry.type !== "Point") continue;
          const coords = feature.geometry.coordinates as [number, number];

          const el = document.createElement("div");
          el.textContent = String(count);
          el.style.pointerEvents = "none";
          el.style.userSelect = "none";
          el.style.fontFamily = "var(--font-jetbrains-mono), monospace";
          el.style.fontSize = "11px";
          el.style.fontWeight = "700";
          el.style.color = "#000000";

          const marker = new Marker({ element: el, anchor: "center" })
            .setLngLat(coords)
            .addTo(map);
          clusterMarkersRef.current.push(marker);
        }
      }

      map.on("load", () => {
        for (const label of VIETNAM_SOVEREIGNTY_LABELS) {
          const el = createSovereigntyMarkerElement(
            label.name,
            label.sublabel,
            label.kind
          );
          const marker = new Marker({ element: el, anchor: "center" })
            .setLngLat([label.longitude, label.latitude])
            .addTo(map);
          sovereigntyMarkers.push(marker);
        }

        map.addSource(SOURCE_ID, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
          cluster: true,
          clusterMaxZoom: 9,
          clusterRadius: 44,
        });

        map.addLayer({
          id: CLUSTER_LAYER_ID,
          type: "circle",
          source: SOURCE_ID,
          filter: ["has", "point_count"],
          paint: {
            "circle-color": [
              "step",
              ["get", "point_count"],
              "#eef8ff",
              10,
              "#93d5fc",
              30,
              "#38a9f4",
            ],
            "circle-radius": [
              "step",
              ["get", "point_count"],
              16,
              10,
              20,
              30,
              24,
            ],
            "circle-stroke-width": 2,
            "circle-stroke-color": "#1d92df",
          },
        });

        map.addLayer({
          id: POINT_LAYER_ID,
          type: "circle",
          source: SOURCE_ID,
          filter: ["!", ["has", "point_count"]],
          paint: {
            "circle-color": ["get", "threatenedHex"],
            "circle-radius": 7,
            "circle-stroke-width": 1.75,
            "circle-stroke-color": "#18181b",
          },
        });

        map.addLayer({
          id: SELECTED_LAYER_ID,
          type: "circle",
          source: SOURCE_ID,
          filter: ["==", ["get", "speciesId"], ""],
          paint: {
            "circle-color": ["get", "threatenedHex"],
            "circle-radius": 11,
            "circle-stroke-width": 3,
            "circle-stroke-color": "#38a9f4",
          },
        });

        // Gom xử lý click cụm cluster, điểm loài và click vùng trống vào 1 listener duy nhất
        map.on("click", async (event: MapLayerMouseEvent) => {
          const hitBbox: [[number, number], [number, number]] = [
            [event.point.x - 8, event.point.y - 8],
            [event.point.x + 8, event.point.y + 8],
          ];
          const hitFeatures = map.queryRenderedFeatures(hitBbox, {
            layers: [POINT_LAYER_ID, CLUSTER_LAYER_ID],
          });

          if (hitFeatures.length === 0) {
            onClearSelectionRef.current();
            return;
          }

          const pointFeature = hitFeatures.find(
            (f) => f.layer.id === POINT_LAYER_ID && f.geometry.type === "Point"
          );
          if (pointFeature && pointFeature.geometry.type === "Point") {
            const props = pointFeature.properties ?? {};
            const speciesId = String(props.speciesId ?? "");
            const matchedSpecies = speciesByIdRef.current.get(speciesId);
            if (matchedSpecies) {
              const [lng, lat] = pointFeature.geometry.coordinates as [
                number,
                number,
              ];
              onSelectSpeciesRef.current(matchedSpecies, lat, lng);
            }
            return;
          }

          const clusterFeature = hitFeatures.find(
            (f) =>
              f.layer.id === CLUSTER_LAYER_ID && f.geometry.type === "Point"
          );
          if (clusterFeature && clusterFeature.geometry.type === "Point") {
            const clusterId = clusterFeature.properties?.cluster_id as
              | number
              | undefined;
            if (clusterId === undefined) return;
            const source = map.getSource(SOURCE_ID) as
              | GeoJSONSource
              | undefined;
            if (!source) return;

            try {
              const zoom = await source.getClusterExpansionZoom(clusterId);
              map.flyTo({
                center: clusterFeature.geometry.coordinates as [number, number],
                zoom: Math.min(zoom + 0.5, VIETNAM_MARINE_MAP_CONFIG.maxZoom),
                speed: 0.8,
                curve: 1.35,
                duration: 1200,
                essential: true,
              });
            } catch {
              // Bỏ qua nếu cluster đã thay đổi trong lúc chuyển zoom
            }
          }
        });

        for (const layerId of [CLUSTER_LAYER_ID, POINT_LAYER_ID]) {
          map.on("mouseenter", layerId, () => {
            map.getCanvas().style.cursor = "pointer";
          });
          map.on("mouseleave", layerId, () => {
            map.getCanvas().style.cursor = "";
          });
        }

        map.on("moveend", syncClusterCountMarkers);
        map.on("sourcedata", (event) => {
          if (event.sourceId === SOURCE_ID && event.isSourceLoaded) {
            syncClusterCountMarkers();
          }
        });
        setIsMapReady(true);
      });

      mapRef.current = map;
    }

    void initMap();

    return () => {
      isDisposed = true;
      abortController.abort();
      for (const marker of sovereigntyMarkers) {
        marker.remove();
      }
      for (const marker of clusterMarkersRef.current) {
        marker.remove();
      }
      clusterMarkersRef.current = [];
      popupRef.current?.remove();
      popupRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      setIsMapReady(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapReady) return;

    const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    source?.setData(geojson);
  }, [geojson, isMapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapReady) return;

    if (map.getLayer(SELECTED_LAYER_ID)) {
      map.setFilter(SELECTED_LAYER_ID, [
        "==",
        ["get", "speciesId"],
        selectedSpeciesId ?? "",
      ]);
    }

    if (!selectedSpeciesId && popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
    }
  }, [isMapReady, selectedSpeciesId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapReady || !focusTarget) return;

    const isMobileViewport = window.innerWidth < 640;
    const flyPadding = isMobileViewport
      ? { top: 48, bottom: Math.round(window.innerHeight * 0.54), left: 16, right: 16 }
      : { top: 24, bottom: 48, left: 376, right: selectedSpeciesId ? 396 : 24 };

    map.flyTo({
      center: [focusTarget.longitude, focusTarget.latitude],
      zoom: focusTarget.zoom ?? VIETNAM_MARINE_MAP_CONFIG.maxZoom,
      padding: flyPadding,
      speed: 0.85,
      curve: 1.3,
      duration: 1150,
      essential: true,
    });

    if (popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
    }

    if (selectedSpeciesId) {
      const matched = speciesByIdRef.current.get(selectedSpeciesId);
      if (matched) {
        const popupNode = document.createElement("div");
        popupNode.style.padding = "6px 8px";
        popupNode.style.fontFamily = "var(--font-inter), sans-serif";

        const titleEl = document.createElement("div");
        titleEl.style.fontSize = "12px";
        titleEl.style.fontWeight = "700";
        titleEl.style.color = "#000000";
        for (const seg of getScientificNameSegments(matched)) {
          const span = document.createElement("span");
          span.textContent = seg.text;
          span.style.fontStyle = seg.italic ? "italic" : "normal";
          titleEl.appendChild(span);
        }
        popupNode.appendChild(titleEl);

        const metaEl = document.createElement("div");
        metaEl.textContent = `IUCN: ${matched.threatened_symbol} • ${focusTarget.latitude.toFixed(3)}, ${focusTarget.longitude.toFixed(3)}`;
        metaEl.style.marginTop = "2px";
        metaEl.style.fontSize = "11px";
        metaEl.style.fontFamily = "var(--font-jetbrains-mono), monospace";
        metaEl.style.color = "#52525b";
        popupNode.appendChild(metaEl);

        popupRef.current = new Popup({
          closeButton: false,
          offset: 12,
        })
          .setLngLat([focusTarget.longitude, focusTarget.latitude])
          .setDOMContent(popupNode)
          .addTo(map);
      }
    }
  }, [focusTarget, isMapReady, selectedSpeciesId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapReady || resetViewSeq === 0) return;

    popupRef.current?.remove();
    popupRef.current = null;

    map.flyTo({
      center: VIETNAM_MARINE_MAP_CONFIG.center,
      zoom: VIETNAM_MARINE_MAP_CONFIG.zoom,
      speed: 0.85,
      curve: 1.3,
      duration: 1400,
      essential: true,
    });
  }, [isMapReady, resetViewSeq]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapReady || zoomInSeq === 0) return;
    map.zoomIn({ duration: 450 });
  }, [isMapReady, zoomInSeq]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapReady || zoomOutSeq === 0) return;
    map.zoomOut({ duration: 450 });
  }, [isMapReady, zoomOutSeq]);

  return (
    <div
      ref={mapContainerRef}
      aria-label="Bản đồ phân bố sinh vật biển Việt Nam toàn màn hình"
      className="h-full w-full"
    />
  );
}
