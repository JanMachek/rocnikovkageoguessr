"use client";

import { useEffect, useRef, useState } from "react";
import type {
  Map as MapLibreMap,
  MapMouseEvent,
  MapLayerMouseEvent,
  GeoJSONSource,
  Marker,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { createMapStyle, DEFAULT_PLAYER_COLOR } from "../lib/mapStyle";
import { CONTINENT_BOUNDS, WORLD_VIEW, type Continent } from "../lib/continents";

type MapLibre = typeof import("maplibre-gl");
type LatLng = { lat: number; lng: number };

export type GuessPayload = LatLng & { countryCode?: string };

type Props = {
  // --- stejné jako ve starém souboru ---
  disabled: boolean;
  guess: LatLng | null;
  answer: LatLng | null;
  onGuess: (p: GuessPayload) => void;
  // --- nové, všechno nepovinné ---
  mode?: "states" | "cities"; // výchozí "cities" = chování jako dřív
  continent?: Continent; // přiblíží kontinent a ztlumí ostatní
  guessCountry?: string | null; // ADM0_A3 tipnutého státu (pro zvýraznění)
  answerCountry?: string | null; // ADM0_A3 správného státu
  playerColor?: string; // barva tipu
};

const NO_MATCH = ["==", ["get", "ADM0_A3"], ""] as never;
const EMPTY = { type: "FeatureCollection", features: [] } as never;

// posune délku o ±360 tak, aby byla do 180° od referenční (datová hranice)
function unwrapNear(ref: number, lng: number) {
  let d = lng - ref;
  while (d > 180) { lng -= 360; d -= 360; }
  while (d < -180) { lng += 360; d += 360; }
  return lng;
}

export default function GuessMap({
  disabled,
  guess,
  answer,
  onGuess,
  mode = "cities",
  continent,
  guessCountry,
  answerCountry,
  playerColor = DEFAULT_PLAYER_COLOR,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const mlRef = useRef<MapLibre | null>(null);
  const guessMarker = useRef<Marker | null>(null);
  const answerMarker = useRef<Marker | null>(null);
  const hoveredRef = useRef<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  const [ready, setReady] = useState(false);

  // vždy aktuální hodnoty pro event handlery
  const propsRef = useRef({
    mode,
    continent,
    locked: disabled || !!answer,
    onGuess,
  });
  useEffect(() => {
    propsRef.current = {
      mode,
      continent,
      locked: disabled || !!answer,
      onGuess,
    };
  }, [mode, continent, disabled, answer, onGuess]);

  // ---------- vytvoření mapy (jednou) ----------
  useEffect(() => {
    if (!container.current) return;
    let cancelled = false;
    let map: MapLibreMap | undefined;
    let ro: ResizeObserver | undefined;

    (async () => {
      const mod = await import("maplibre-gl");
      const ml: MapLibre = (mod as unknown as { default?: MapLibre }).default ?? mod;
      if (cancelled || !container.current) return;
      mlRef.current = ml;

      // MapLibre v6 v bundleru (Next.js) potřebuje explicitně adresu workeru.
      // Tohle nahrazuje starý hack s prázdným Blob workerem.
      ml.setWorkerUrl(
        new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString()
      );

      try {
        map = new ml.Map({
          container: container.current,
          style: createMapStyle(),
          bounds: WORLD_VIEW,
          fitBoundsOptions: { padding: 10 },
          minZoom: 0.5,
          attributionControl: false,
          dragRotate: false,
        });
      } catch (err) {
        // v6 vyžaduje WebGL2; bez něj konstruktor vyhodí chybu
        console.error("Mapu se nepodařilo vytvořit:", err);
        return;
      }
      map.touchZoomRotate.disableRotation();
      mapRef.current = map;
      const m = map;

      const inContinent = (cont?: string) => {
        const c = propsRef.current.continent;
        return !c || cont === c;
      };

      const clearHover = () => {
        if (hoveredRef.current) {
          m.setFeatureState(
            { source: "countries", id: hoveredRef.current },
            { hover: false }
          );
          hoveredRef.current = null;
        }
        m.getCanvas().style.cursor = "";
      };

      // hover jen tam, kde existuje (ne na dotykovém displeji)
      if (window.matchMedia("(hover: hover)").matches) {
        m.on("mousemove", "fill", (e: MapLayerMouseEvent) => {
          const p = propsRef.current;
          if (p.mode !== "states" || p.locked) return;
          const f = e.features?.[0];
          const code = f?.properties?.ADM0_A3 as string | undefined;
          if (!f || !code || !inContinent(f.properties?.CONTINENT)) {
            clearHover();
            return;
          }
          if (hoveredRef.current === code) return;
          clearHover();
          hoveredRef.current = code;
          m.setFeatureState({ source: "countries", id: code }, { hover: true });
          m.getCanvas().style.cursor = "pointer";
        });
        m.on("mouseleave", "fill", clearHover);
      }

      m.on("click", (e: MapMouseEvent) => {
        const p = propsRef.current;
        if (p.locked) return;
        const ll = e.lngLat.wrap(); // délka vždy v ±180

        if (p.mode === "cities") {
          p.onGuess({ lat: ll.lat, lng: ll.lng });
          return;
        }

        // státy: kliknutí do moře nebo na ztlumený kontinent se ignoruje
        const f = m.queryRenderedFeatures(e.point, { layers: ["fill"] })[0];
        const code = f?.properties?.ADM0_A3 as string | undefined;
        if (!f || !code || !inContinent(f.properties?.CONTINENT)) return;

        if (selectedRef.current) {
          m.setFeatureState(
            { source: "countries", id: selectedRef.current },
            { selected: false }
          );
        }
        selectedRef.current = code;
        m.setFeatureState({ source: "countries", id: code }, { selected: true });
        p.onGuess({ lat: ll.lat, lng: ll.lng, countryCode: code });
      });

      m.on("load", () => {
        if (!cancelled) setReady(true);
      });

      // mapa se přizpůsobí každé změně velikosti (otočení telefonu, layout)
      ro = new ResizeObserver(() => m.resize());
      ro.observe(container.current);
    })();

    return () => {
      cancelled = true;
      ro?.disconnect();
      map?.remove();
      mapRef.current = null;
      guessMarker.current = null;
      answerMarker.current = null;
      setReady(false);
    };
  }, []);

  // ---------- ztlumení ostatních kontinentů ----------
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    m.setPaintProperty(
      "fill",
      "fill-opacity",
      continent
        ? ["case", ["==", ["get", "CONTINENT"], continent], 1, 0.25]
        : 1
    );
  }, [continent, ready]);

  // ---------- nové kolo (tip je null): vyčistit a vrátit výchozí pohled ----------
  const noGuess = guess === null;
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready || !noGuess) return;
    m.removeFeatureState({ source: "countries" });
    hoveredRef.current = null;
    selectedRef.current = null;
    m.fitBounds(continent ? CONTINENT_BOUNDS[continent] : WORLD_VIEW, {
      padding: 10,
      duration: 0,
    });
  }, [noGuess, continent, ready]);

  // ---------- špendlík tipu ----------
  useEffect(() => {
    const m = mapRef.current;
    const ml = mlRef.current;
    if (!m || !ml || !ready) return;
    guessMarker.current?.remove();
    guessMarker.current = guess
      ? new ml.Marker({ color: playerColor })
          .setLngLat([guess.lng, guess.lat])
          .addTo(m)
      : null;
  }, [guess, playerColor, ready]);

  // ---------- výsledek kola: odpověď, čára, zvýraznění, přiblížení ----------
  useEffect(() => {
    const m = mapRef.current;
    const ml = mlRef.current;
    if (!m || !ml || !ready) return;

    answerMarker.current?.remove();
    answerMarker.current = null;
    (m.getSource("round") as GeoJSONSource).setData(EMPTY);
    m.setFilter("hl-correct", NO_MATCH);
    m.setFilter("hl-guess", NO_MATCH);
    if (!answer) {
      // nové kolo: tip vrátíme na původní souřadnice (po posunu přes datovou hranici)
      if (guess) {
        guessMarker.current?.setLngLat([guess.lng, guess.lat]);
      }
      return;
    }

    // tip posuneme o ±360, aby čára nešla přes celý svět
    const gLng = guess ? unwrapNear(answer.lng, guess.lng) : answer.lng;

    answerMarker.current = new ml.Marker({ color: "#16a34a" })
      .setLngLat([answer.lng, answer.lat])
      .addTo(m);

    if (guess) {
      guessMarker.current?.setLngLat([gLng, guess.lat]);
      (m.getSource("round") as GeoJSONSource).setData({
        type: "Feature",
        properties: { kind: "line" },
        geometry: {
          type: "LineString",
          coordinates: [
            [gLng, guess.lat],
            [answer.lng, answer.lat],
          ],
        },
      } as never);
    }

    if (selectedRef.current) {
      m.setFeatureState(
        { source: "countries", id: selectedRef.current },
        { selected: false }
      );
      selectedRef.current = null;
    }
    if (answerCountry) {
      m.setFilter("hl-correct", ["==", ["get", "ADM0_A3"], answerCountry]);
    }
    if (guessCountry && guessCountry !== answerCountry) {
      m.setPaintProperty("hl-guess", "fill-color", playerColor);
      m.setFilter("hl-guess", ["==", ["get", "ADM0_A3"], guessCountry]);
    }

    if (guess) {
      m.fitBounds(
        [
          [Math.min(gLng, answer.lng), Math.min(guess.lat, answer.lat)],
          [Math.max(gLng, answer.lng), Math.max(guess.lat, answer.lat)],
        ],
        { padding: 80, maxZoom: 6, duration: 800 }
      );
    } else {
      m.easeTo({ center: [answer.lng, answer.lat], zoom: 4, duration: 800 });
    }
  }, [answer, guess, answerCountry, guessCountry, playerColor, ready]);

  return <div ref={container} style={{ width: "100%", height: "100%" }} />;
}