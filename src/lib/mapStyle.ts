import type { StyleSpecification } from "maplibre-gl";

export const SEA_COLOR = "#a8d4f0";
export const CORRECT_COLOR = "#22c55e";
export const DEFAULT_PLAYER_COLOR = "#2563eb";

// Barvy států podle vlastnosti MAPCOLOR7 (1-7) z Natural Earth
const LAND_BY_MAPCOLOR = [
  "match",
  ["get", "MAPCOLOR7"],
  1, "#f4d6d6",
  2, "#f6e7c1",
  3, "#d9ead3",
  4, "#d0e0f0",
  5, "#e4d7f0",
  6, "#f0dcc8",
  7, "#d7efe9",
  "#e5e7eb",
];

export function createMapStyle(): StyleSpecification {
  return {
    version: 8,
    // bez "glyphs" a "sprite" = žádné popisky a žádný cizí server
    sources: {
      countries: {
        type: "geojson",
        data: "/geo/countries.geojson",
        promoteId: "ADM0_A3",
      },
      round: {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": SEA_COLOR } },
      {
        id: "fill",
        type: "fill",
        source: "countries",
        paint: {
          "fill-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            "#f59e0b",
            ["boolean", ["feature-state", "hover"], false],
            "#fde68a",
            LAND_BY_MAPCOLOR,
          ] as never,
          "fill-opacity": 1,
        },
      },
      {
        id: "hl-correct",
        type: "fill",
        source: "countries",
        filter: ["==", ["get", "ADM0_A3"], ""],
        paint: { "fill-color": CORRECT_COLOR, "fill-opacity": 0.85 },
      },
      {
        id: "hl-guess",
        type: "fill",
        source: "countries",
        filter: ["==", ["get", "ADM0_A3"], ""],
        paint: { "fill-color": DEFAULT_PLAYER_COLOR, "fill-opacity": 0.7 },
      },
      {
        id: "borders",
        type: "line",
        source: "countries",
        paint: { "line-color": "#ffffff", "line-width": 0.6 },
      },
      {
        id: "round-line",
        type: "line",
        source: "round",
        filter: ["==", ["get", "kind"], "line"],
        paint: {
          "line-color": "#374151",
          "line-width": 2,
          "line-dasharray": [2, 2],
        },
      },
    ],
  };
}
