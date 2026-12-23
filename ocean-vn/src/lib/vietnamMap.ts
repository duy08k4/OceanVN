import {
  Marker,
  type Map as MapLibreMap,
  type StyleSpecification,
} from "maplibre-gl";
import type { ThemeMode } from "@/src/components/ThemeProvider";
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

const styleCache = new Map<string, StyleSpecification>();

function createSovereigntyMarkerElement(
  name: string,
  sublabel: string | undefined,
  kind: "archipelago" | "sea",
  theme: ThemeMode
): HTMLDivElement {
  const isDark = theme === "dark";
  const wrapper = document.createElement("div");
  wrapper.style.pointerEvents = "none";
  wrapper.style.userSelect = "none";
  wrapper.style.textAlign = "center";
  wrapper.style.zIndex = kind === "archipelago" ? "6" : "3";

  if (kind === "archipelago") {
    wrapper.style.background = "var(--background)";
    wrapper.style.border = "1px solid var(--border-strong)";
    wrapper.style.borderRadius = "8px";
    wrapper.style.padding = "4px 8px";
    wrapper.style.boxShadow = "var(--shadow-card)";

    const titleEl = document.createElement("div");
    titleEl.textContent = name;
    titleEl.style.fontSize = "11px";
    titleEl.style.fontWeight = "700";
    titleEl.style.color = "var(--foreground)";
    titleEl.style.lineHeight = "1.25";
    titleEl.style.whiteSpace = "nowrap";
    wrapper.appendChild(titleEl);

    if (sublabel) {
      const subEl = document.createElement("div");
      subEl.textContent = sublabel;
      subEl.style.fontSize = "10px";
      subEl.style.fontWeight = "600";
      subEl.style.color = "var(--brand-steel)";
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
    seaEl.style.color = isDark ? "#9ec0e6" : "#5e85b1";
    seaEl.style.textShadow = isDark
      ? "0 1px 6px rgba(11, 18, 27, 0.95)"
      : "0 1px 4px rgba(255, 255, 255, 0.95)";
    seaEl.style.whiteSpace = "nowrap";
    wrapper.appendChild(seaEl);
  }

  return wrapper;
}

/**
 * Tải và cache style OpenFreeMap (Positron cho light mode, Fiord cho dark mode),
 * đồng thời lọc bỏ ranh giới tranh chấp và nhãn biển/đảo bên thứ 3.
 */
export async function fetchCleanVietnamMapStyle(options?: {
  signal?: AbortSignal;
  preserveStreetAndCityLabels?: boolean;
  theme?: ThemeMode;
}): Promise<StyleSpecification> {
  const preserveStreetAndCityLabels =
    options?.preserveStreetAndCityLabels ?? false;
  const theme: ThemeMode = options?.theme ?? "light";
  const cacheKey = `${theme}:${preserveStreetAndCityLabels ? "street" : "clean"}`;

  const cached = styleCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const styleUrl =
    theme === "dark"
      ? VIETNAM_MARINE_MAP_CONFIG.darkStyleUrl
      : VIETNAM_MARINE_MAP_CONFIG.styleUrl;

  let mapStyle: StyleSpecification = {
    version: 8,
    sources: {},
    layers: [
      {
        id: "ocean-fallback-background",
        type: "background",
        paint: {
          "background-color": theme === "dark" ? "#0b121b" : "#eef8ff",
        },
      },
    ],
  };

  try {
    const response = await fetch(styleUrl, {
      signal: options?.signal,
    });
    if (response.ok) {
      const rawStyle = (await response.json()) as StyleSpecification;
      mapStyle = {
        ...rawStyle,
        layers: rawStyle.layers.filter((layer) => {
          const isDisputed =
            DISPUTED_AND_MARINE_SYMBOL_LAYER_IDS.has(layer.id) ||
            layer.id.includes("disputed");
          if (preserveStreetAndCityLabels) {
            return !isDisputed;
          }
          return layer.type !== "symbol" && !layer.id.includes("disputed");
        }),
      };
      styleCache.set(cacheKey, mapStyle);
    }
  } catch {
    // Fallback sang nền tối giản nếu không tải được style
  }

  return mapStyle;
}

/**
 * Gắn nhãn chủ quyền Biển Đông, Quần đảo Hoàng Sa và Trường Sa của Việt Nam lên bản đồ.
 */
export function mountVietnamSovereigntyMarkers(
  map: MapLibreMap,
  theme: ThemeMode = "light"
): Marker[] {
  syncMapAttributionTheme(map, theme);
  return VIETNAM_SOVEREIGNTY_LABELS.map((label) => {
    const el = createSovereigntyMarkerElement(
      label.name,
      label.sublabel,
      label.kind,
      theme
    );
    return new Marker({ element: el, anchor: "center" })
      .setLngLat([label.longitude, label.latitude])
      .addTo(map);
  });
}

/**
 * Đồng bộ trực tiếp giao diện thanh attribution MapLibre theo theme để không phụ thuộc
 * thứ tự nạp hoặc cache CSS chunk.
 */
export function syncMapAttributionTheme(map: MapLibreMap, theme: ThemeMode) {
  const isDark = theme === "dark";
  const attrib = map
    .getContainer()
    .querySelector<HTMLElement>(".maplibregl-ctrl-attrib");
  if (!attrib) return;

  attrib.style.backgroundColor = isDark
    ? "rgba(11, 18, 27, 0.88)"
    : "rgba(255, 255, 255, 0.88)";
  attrib.style.color = isDark ? "#cbd5e1" : "#3f3f46";
  attrib.style.border = isDark ? "1px solid #233245" : "1px solid #e4e4e7";
  attrib.style.boxShadow = isDark
    ? "0 2px 10px rgba(0, 0, 0, 0.45)"
    : "0 2px 8px rgba(0, 0, 0, 0.08)";

  const button = attrib.querySelector<HTMLElement>(
    ".maplibregl-ctrl-attrib-button"
  );
  if (button) {
    button.style.backgroundColor = "transparent";
    button.style.filter = isDark ? "invert(0.92)" : "none";
  }

  for (const link of attrib.querySelectorAll<HTMLAnchorElement>("a")) {
    link.style.color = isDark ? "#cbd5e1" : "#3f3f46";
  }
}
