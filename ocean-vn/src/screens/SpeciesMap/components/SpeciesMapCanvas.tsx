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
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useTheme, type ThemeMode } from "@/src/components/ThemeProvider";
import { VIETNAM_MARINE_MAP_CONFIG } from "@/src/config";
import {
  fetchCleanVietnamMapStyle,
  mountVietnamSovereigntyMarkers,
} from "@/src/lib/vietnamMap";
import {
  getScientificNameSegments,
  getThreatenedLevel,
} from "@/src/screens/Species/speciesHelpers";
import type { SpeciesMapItem, ThreatenedSpeciesLevel } from "@/src/types";

export interface MapFocusTarget {
  longitude: number;
  latitude: number;
  zoom?: number;
  seq: number;
}

export interface MapClusterSummaryPopup {
  speciesCount: number;
  latitude: number;
  longitude: number;
}

interface SpeciesMapCanvasProps {
  species: SpeciesMapItem[];
  threatenedLevels?: ThreatenedSpeciesLevel[];
  selectedSpeciesId: string | null;
  clusterPopup: MapClusterSummaryPopup | null;
  focusTarget: MapFocusTarget | null;
  resetViewSeq: number;
  zoomInSeq: number;
  zoomOutSeq: number;
  onSelectSpecies: (
    item: SpeciesMapItem,
    latitude: number,
    longitude: number
  ) => void;
  onSelectClusterSpecies: (
    items: SpeciesMapItem[],
    latitude: number,
    longitude: number,
    totalPoints: number,
    suggestedZoom?: number
  ) => void;
  onClearSelection: () => void;
}

const SOURCE_ID = "species-points";
const CLUSTER_LAYER_ID = "species-clusters";
const POINT_LAYER_ID = "species-unclustered-points";
const SELECTED_LAYER_ID = "species-selected-points";
const CLUSTER_MAX_ZOOM = 9;

function addSpeciesMapLayers(
  map: MapLibreMap,
  data: GeoJSON.FeatureCollection<GeoJSON.Point>,
  selectedSpeciesId: string | null,
  theme: ThemeMode
) {
  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, {
      type: "geojson",
      data,
      cluster: true,
      clusterMaxZoom: CLUSTER_MAX_ZOOM,
      clusterRadius: 44,
    });
  }

  if (!map.getLayer(CLUSTER_LAYER_ID)) {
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
        "circle-stroke-color": theme === "dark" ? "#38a9f4" : "#1d92df",
      },
    });
  }

  if (!map.getLayer(POINT_LAYER_ID)) {
    map.addLayer({
      id: POINT_LAYER_ID,
      type: "circle",
      source: SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-color": ["get", "threatenedHex"],
        "circle-radius": 7,
        "circle-stroke-width": 1.75,
        "circle-stroke-color": theme === "dark" ? "#f1f5f9" : "#18181b",
      },
    });
  }

  if (!map.getLayer(SELECTED_LAYER_ID)) {
    map.addLayer({
      id: SELECTED_LAYER_ID,
      type: "circle",
      source: SOURCE_ID,
      filter: ["==", ["get", "speciesId"], selectedSpeciesId ?? ""],
      paint: {
        "circle-color": ["get", "threatenedHex"],
        "circle-radius": 11,
        "circle-stroke-width": 3,
        "circle-stroke-color": "#38a9f4",
      },
    });
  }
}

export default function SpeciesMapCanvas({
  species,
  threatenedLevels,
  selectedSpeciesId,
  clusterPopup,
  focusTarget,
  resetViewSeq,
  zoomInSeq,
  zoomOutSeq,
  onSelectSpecies,
  onSelectClusterSpecies,
  onClearSelection,
}: SpeciesMapCanvasProps) {
  const { theme } = useTheme();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const sovereigntyMarkersRef = useRef<Marker[]>([]);
  const clusterMarkersRef = useRef<Marker[]>([]);
  const clusterSyncRafRef = useRef<number | null>(null);
  const scheduleSyncClusterRef = useRef<() => void>(() => {});
  const lastClusterSignatureRef = useRef("");
  const popupRef = useRef<Popup | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  const appliedThemeRef = useRef<ThemeMode | null>(null);
  const selectedSpeciesIdRef = useRef<string | null>(selectedSpeciesId);

  const [isMapReady, setIsMapReady] = useState(false);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    selectedSpeciesIdRef.current = selectedSpeciesId;
  }, [selectedSpeciesId]);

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

  const onSelectClusterSpeciesRef = useRef(onSelectClusterSpecies);
  useEffect(() => {
    onSelectClusterSpeciesRef.current = onSelectClusterSpecies;
  }, [onSelectClusterSpecies]);

  const onClearSelectionRef = useRef(onClearSelection);
  useEffect(() => {
    onClearSelectionRef.current = onClearSelection;
  }, [onClearSelection]);

  const geojson = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(() => {
    const features: GeoJSON.Feature<GeoJSON.Point>[] = [];

    for (const item of species) {
      const level = getThreatenedLevel(
        item.threatened_symbol,
        threatenedLevels
      );

      for (const coord of item.coordinates) {
        features.push({
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [coord.longitude, coord.latitude],
          },
          properties: {
            speciesId: item.id,
            threatenedHex: level.hex,
          },
        });
      }
    }

    return {
      type: "FeatureCollection",
      features,
    };
  }, [species, threatenedLevels]);

  const geojsonRef = useRef(geojson);
  useEffect(() => {
    geojsonRef.current = geojson;
  }, [geojson]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    let isDisposed = false;
    const abortController = new AbortController();
    const initialTheme = themeRef.current;

    async function initMap() {
      if (!container || isDisposed) return;

      const mapStyle = await fetchCleanVietnamMapStyle({
        signal: abortController.signal,
        preserveStreetAndCityLabels: false,
        theme: initialTheme,
      });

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
        if (!map.getLayer(CLUSTER_LAYER_ID)) return;

        const clusterFeatures = map.queryRenderedFeatures({
          layers: [CLUSTER_LAYER_ID],
        });

        const uniqueClusters: Array<{
          clusterId: number;
          count: number;
          coords: [number, number];
        }> = [];
        const seenClusterIds = new Set<number>();

        for (const feature of clusterFeatures) {
          const clusterId = feature.properties?.cluster_id as
            | number
            | undefined;
          const count = feature.properties?.point_count as number | undefined;
          if (
            clusterId === undefined ||
            count === undefined ||
            seenClusterIds.has(clusterId) ||
            feature.geometry.type !== "Point"
          ) {
            continue;
          }
          seenClusterIds.add(clusterId);
          uniqueClusters.push({
            clusterId,
            count,
            coords: feature.geometry.coordinates as [number, number],
          });
        }

        const nextSignature = uniqueClusters
          .map(
            (c) =>
              `${c.clusterId}:${c.count}:${c.coords[0].toFixed(4)}:${c.coords[1].toFixed(4)}`
          )
          .join("|");
        if (nextSignature === lastClusterSignatureRef.current) {
          return;
        }
        lastClusterSignatureRef.current = nextSignature;

        for (const marker of clusterMarkersRef.current) {
          marker.remove();
        }
        clusterMarkersRef.current = [];

        for (const cluster of uniqueClusters) {
          const el = document.createElement("div");
          el.textContent = String(cluster.count);
          el.style.pointerEvents = "none";
          el.style.userSelect = "none";
          el.style.zIndex = "1";
          el.style.fontFamily = "var(--font-jetbrains-mono), monospace";
          el.style.fontSize = "11px";
          el.style.fontWeight = "700";
          el.style.color = "#000000";

          const marker = new Marker({ element: el, anchor: "center" })
            .setLngLat(cluster.coords)
            .addTo(map);
          clusterMarkersRef.current.push(marker);
        }
      }

      function scheduleSyncClusterCountMarkers() {
        if (clusterSyncRafRef.current !== null) return;
        clusterSyncRafRef.current = window.requestAnimationFrame(() => {
          clusterSyncRafRef.current = null;
          syncClusterCountMarkers();
        });
      }
      scheduleSyncClusterRef.current = scheduleSyncClusterCountMarkers;

      map.on("load", () => {
        appliedThemeRef.current = initialTheme;
        sovereigntyMarkersRef.current = mountVietnamSovereigntyMarkers(
          map,
          initialTheme
        );
        addSpeciesMapLayers(
          map,
          geojsonRef.current,
          selectedSpeciesIdRef.current,
          initialTheme
        );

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

          const pointFeatures = hitFeatures.filter(
            (f) => f.layer.id === POINT_LAYER_ID && f.geometry.type === "Point"
          );
          if (pointFeatures.length > 0) {
            const seenSpeciesIds = new Set<string>();
            const matchedSpeciesList: SpeciesMapItem[] = [];
            for (const feature of pointFeatures) {
              const speciesId = String(feature.properties?.speciesId ?? "");
              if (!speciesId || seenSpeciesIds.has(speciesId)) continue;
              const matched = speciesByIdRef.current.get(speciesId);
              if (matched) {
                seenSpeciesIds.add(speciesId);
                matchedSpeciesList.push(matched);
              }
            }

            if (matchedSpeciesList.length > 0) {
              const topGeometry = pointFeatures[0].geometry;
              if (topGeometry.type !== "Point") return;
              const [lng, lat] = topGeometry.coordinates as [number, number];
              if (matchedSpeciesList.length === 1) {
                onSelectSpeciesRef.current(matchedSpeciesList[0], lat, lng);
              } else {
                onSelectClusterSpeciesRef.current(
                  matchedSpeciesList,
                  lat,
                  lng,
                  pointFeatures.length,
                  Math.min(
                    Math.max(map.getZoom(), CLUSTER_MAX_ZOOM + 1.5),
                    VIETNAM_MARINE_MAP_CONFIG.maxZoom
                  )
                );
              }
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
            const pointCount = Number(
              clusterFeature.properties?.point_count ?? 0
            );
            const [lng, lat] = clusterFeature.geometry.coordinates as [
              number,
              number,
            ];
            const source = map.getSource(SOURCE_ID) as
              | GeoJSONSource
              | undefined;
            if (!source) return;

            try {
              const expansionZoom =
                await source.getClusterExpansionZoom(clusterId);
              const currentZoom = map.getZoom();
              const isAtMaxClusterThreshold =
                currentZoom >= CLUSTER_MAX_ZOOM - 0.15 ||
                expansionZoom > CLUSTER_MAX_ZOOM ||
                currentZoom >= expansionZoom - 0.1;

              if (isAtMaxClusterThreshold) {
                const leafLimit = Math.max(pointCount, 500);
                const leaves = await source.getClusterLeaves(
                  clusterId,
                  leafLimit,
                  0
                );
                const seenSpeciesIds = new Set<string>();
                const leafSpecies: SpeciesMapItem[] = [];
                for (const leaf of leaves) {
                  const speciesId = String(leaf.properties?.speciesId ?? "");
                  if (!speciesId || seenSpeciesIds.has(speciesId)) continue;
                  const matched = speciesByIdRef.current.get(speciesId);
                  if (matched) {
                    seenSpeciesIds.add(speciesId);
                    leafSpecies.push(matched);
                  }
                }

                if (leafSpecies.length === 1) {
                  onSelectSpeciesRef.current(leafSpecies[0], lat, lng);
                  return;
                }
                if (leafSpecies.length >= 2) {
                  onSelectClusterSpeciesRef.current(
                    leafSpecies,
                    lat,
                    lng,
                    leaves.length,
                    Math.min(
                      Math.max(currentZoom, CLUSTER_MAX_ZOOM + 1),
                      VIETNAM_MARINE_MAP_CONFIG.maxZoom
                    )
                  );
                  return;
                }
              }

              map.flyTo({
                center: [lng, lat],
                zoom: Math.min(
                  expansionZoom + 0.5,
                  VIETNAM_MARINE_MAP_CONFIG.maxZoom
                ),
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

        map.on("moveend", scheduleSyncClusterCountMarkers);
        map.on("sourcedata", (event) => {
          if (event.sourceId === SOURCE_ID && event.isSourceLoaded) {
            scheduleSyncClusterCountMarkers();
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
      if (clusterSyncRafRef.current !== null) {
        window.cancelAnimationFrame(clusterSyncRafRef.current);
        clusterSyncRafRef.current = null;
      }
      lastClusterSignatureRef.current = "";
      scheduleSyncClusterRef.current = () => {};
      appliedThemeRef.current = null;
      for (const marker of sovereigntyMarkersRef.current) {
        marker.remove();
      }
      sovereigntyMarkersRef.current = [];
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
    if (!map || !isMapReady || appliedThemeRef.current === theme) return;

    let cancelled = false;
    const abortController = new AbortController();
    let handleStyleLoad: (() => void) | null = null;

    async function switchStyle() {
      const activeMap = mapRef.current;
      if (!activeMap) return;
      const nextStyle = await fetchCleanVietnamMapStyle({
        signal: abortController.signal,
        preserveStreetAndCityLabels: false,
        theme,
      });
      if (cancelled || mapRef.current !== activeMap) return;

      handleStyleLoad = () => {
        if (cancelled || mapRef.current !== activeMap) return;
        for (const marker of sovereigntyMarkersRef.current) {
          marker.remove();
        }
        sovereigntyMarkersRef.current = mountVietnamSovereigntyMarkers(
          activeMap,
          theme
        );
        addSpeciesMapLayers(
          activeMap,
          geojsonRef.current,
          selectedSpeciesIdRef.current,
          theme
        );
        lastClusterSignatureRef.current = "";
        scheduleSyncClusterRef.current();
        appliedThemeRef.current = theme;
      };

      activeMap.once("style.load", handleStyleLoad);
      activeMap.setStyle(nextStyle);
    }

    void switchStyle();

    return () => {
      cancelled = true;
      abortController.abort();
      if (handleStyleLoad) {
        map.off("style.load", handleStyleLoad);
      }
    };
  }, [isMapReady, theme]);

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

    if (!selectedSpeciesId && !clusterPopup && popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
    }
  }, [clusterPopup, isMapReady, selectedSpeciesId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapReady || !focusTarget) return;

    const isMobileViewport = window.innerWidth < 640;
    const hasRightPanel = Boolean(selectedSpeciesId || clusterPopup);
    const flyPadding = isMobileViewport
      ? { top: 48, bottom: Math.round(window.innerHeight * 0.54), left: 16, right: 16 }
      : { top: 24, bottom: 48, left: 376, right: hasRightPanel ? 396 : 24 };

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
        titleEl.style.color = "var(--foreground)";
        for (const seg of getScientificNameSegments(matched)) {
          const span = document.createElement("span");
          span.textContent = seg.text;
          span.style.fontStyle = seg.italic ? "italic" : "normal";
          titleEl.appendChild(span);
        }
        popupNode.appendChild(titleEl);

        const metaEl = document.createElement("div");
        metaEl.textContent = `IUCN: ${matched.threatened_symbol ?? "NE"} • ${focusTarget.latitude.toFixed(3)}, ${focusTarget.longitude.toFixed(3)}`;
        metaEl.style.marginTop = "2px";
        metaEl.style.fontSize = "11px";
        metaEl.style.fontFamily = "var(--font-jetbrains-mono), monospace";
        metaEl.style.color = "var(--foreground-muted)";
        popupNode.appendChild(metaEl);

        popupRef.current = new Popup({
          closeButton: false,
          offset: 12,
        })
          .setLngLat([focusTarget.longitude, focusTarget.latitude])
          .setDOMContent(popupNode)
          .addTo(map);
      }
    } else if (clusterPopup) {
      const popupNode = document.createElement("div");
      popupNode.style.padding = "6px 8px";
      popupNode.style.fontFamily = "var(--font-inter), sans-serif";

      const titleEl = document.createElement("div");
      titleEl.textContent = `${clusterPopup.speciesCount} loài tại vị trí này`;
      titleEl.style.fontSize = "12px";
      titleEl.style.fontWeight = "700";
      titleEl.style.color = "var(--foreground)";
      popupNode.appendChild(titleEl);

      const metaEl = document.createElement("div");
      metaEl.textContent = `${clusterPopup.latitude.toFixed(3)}°N, ${clusterPopup.longitude.toFixed(3)}°E`;
      metaEl.style.marginTop = "2px";
      metaEl.style.fontSize = "11px";
      metaEl.style.fontFamily = "var(--font-jetbrains-mono), monospace";
      metaEl.style.color = "var(--foreground-muted)";
      popupNode.appendChild(metaEl);

      popupRef.current = new Popup({
        closeButton: false,
        offset: 12,
      })
        .setLngLat([clusterPopup.longitude, clusterPopup.latitude])
        .setDOMContent(popupNode)
        .addTo(map);
    }
  }, [clusterPopup, focusTarget, isMapReady, selectedSpeciesId]);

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
      className="relative z-0 h-full w-full"
    />
  );
}
