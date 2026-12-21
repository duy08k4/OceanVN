import {
  Marker,
  type Map as MapLibreMap,
  type StyleSpecification,
} from "maplibre-gl";
import {
  VIETNAM_MARINE_MAP_CONFIG,
  VIETNAM_SOVEREIGNTY_LABELS,
} from "@/src/config";

const DISPUTED_AND_MARINE_SYMBOL_LAYER_IDS = new Set([
  "boundary_disputed",
  "water_name_point_label",
  "water_name_line_label",
  "label_other",
  "label_country_1",
  "label_country_2",
  "label_country_3",
]);

function createSovereigntyMarkerElement(
  name: string,
  sublabel: string | undefined,
  kind: "archipelago" | "sea"
): HTMLDivElement {
  const wrapper = document.createElement("div");
  wrapper.style.pointerEvents = "none";
  wrapper.style.userSelect = "none";
  wrapper.style.textAlign = "center";
  wrapper.style.zIndex = kind === "archipelago" ? "6" : "3";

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

/**
 * Tải style OpenFreeMap Positron đã lọc bỏ ranh giới tranh chấp và nhãn biển/đảo bên thứ 3.
 */
export async function fetchCleanVietnamMapStyle(options?: {
  signal?: AbortSignal;
  preserveStreetAndCityLabels?: boolean;
}): Promise<StyleSpecification> {
  const preserveStreetAndCityLabels =
    options?.preserveStreetAndCityLabels ?? false;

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
      signal: options?.signal,
    });
    if (response.ok) {
      const rawStyle = (await response.json()) as StyleSpecification;
      mapStyle = {
        ...rawStyle,
        layers: rawStyle.layers.filter((layer) => {
          if (preserveStreetAndCityLabels) {
            return !DISPUTED_AND_MARINE_SYMBOL_LAYER_IDS.has(layer.id);
          }
          return layer.type !== "symbol" && layer.id !== "boundary_disputed";
        }),
      };
    }
  } catch {
    // Fallback sang nền tối giản nếu không tải được style
  }

  return mapStyle;
}

/**
 * Gắn nhãn chủ quyền Biển Đông, Quần đảo Hoàng Sa và Trường Sa của Việt Nam lên bản đồ.
 */
export function mountVietnamSovereigntyMarkers(map: MapLibreMap): Marker[] {
  return VIETNAM_SOVEREIGNTY_LABELS.map((label) => {
    const el = createSovereigntyMarkerElement(
      label.name,
      label.sublabel,
      label.kind
    );
    return new Marker({ element: el, anchor: "center" })
      .setLngLat([label.longitude, label.latitude])
      .addTo(map);
  });
}
