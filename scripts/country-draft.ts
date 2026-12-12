// Sestaví z dat z Wikidat koncepty států ve formátu hry.
// Obsahuje jen čisté funkce bez sítě, takže jdou zkoušet na vymyšlených datech.
import type { Place } from "../src/lib/types";

// Místo, které musí člověk doplnit. `npm run data:check` takový text nepustí dál.
export const PLACEHOLDER = "DOPLNIT";

// Wikidata: vlastnost P1622 (strana silničního provozu). Pravostranný provoz je Q14565199.
// Jakákoli jiná hodnota se bere jako levostranný provoz a vypíše se mezi poznámkami.
const SIDE_RIGHT = "Q14565199";

export type Basics = {
  code: string; // ISO 3166-1 alpha-3 (CZE), shodné s ADM0_A3 z Natural Earth
  name?: string;
  capital?: string;
  coord?: string; // "Point(14.4 50.1)"
  side?: string; // URL entity Wikidat
  continent?: string;
};
export type Population = { code: string; pop: number; date?: string };
export type Label = { code: string; label: string };

export type Drafts = {
  byContinent: Record<string, Place[]>;
  warnings: string[];
  notes: string[];
};

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Počet obyvatel stručně, bez skloňování: "10,9 mil.", "850 tis."
export function formatPopulation(n: number): string {
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    const rounded = m >= 100 ? Math.round(m) : Math.round(m * 10) / 10;
    return `${String(rounded).replace(".", ",")} mil.`;
  }
  if (n >= 1000) return `${Math.round(n / 1000)} tis.`;
  return String(n);
}

export function parseCoord(wkt?: string): { lat: number; lng: number } | null {
  const m = wkt?.match(/Point\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s*\)/i);
  if (!m) return null;
  const lng = Number(m[1]);
  const lat = Number(m[2]);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

// Název kontinentu z Wikidat -> název souboru
export function continentFile(label?: string): string {
  const l = (label ?? "").toLowerCase();
  if (l.includes("evrop")) return "evropa";
  if (l.includes("asi")) return "asie";
  if (l.includes("afri")) return "afrika";
  if (l.includes("jižní amer")) return "jizni-amerika";
  if (l.includes("amer")) return "severni-amerika"; // včetně Střední Ameriky a Karibiku
  if (l.includes("oceán") || l.includes("austrál")) return "oceanie";
  return "ostatni";
}

const isWikidataId = (s?: string) => !s || /^Q\d+$/.test(s);

function group(rows: Label[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const { code, label } of rows) {
    if (isWikidataId(label)) continue;
    const list = out.get(code) ?? [];
    if (!list.includes(label)) list.push(label);
    out.set(code, list);
  }
  return out;
}

const join = (items: string[] | undefined, fallback: string) =>
  items && items.length ? items.join(", ") : fallback;

export function buildDrafts(
  basics: Basics[],
  populations: Population[],
  languages: Label[],
  currencies: Label[],
  only?: Set<string>,
): Drafts {
  const warnings: string[] = [];
  const leftIds = new Map<string, string[]>(); // hodnota P1622 brána jako "vlevo" -> státy
  const langs = group(languages);
  const curs = group(currencies);

  // nejnovější počet obyvatel pro každý stát
  const latestPop = new Map<string, Population>();
  for (const p of populations) {
    const cur = latestPop.get(p.code);
    if (!cur || (p.date ?? "") > (cur.date ?? "")) latestPop.set(p.code, p);
  }

  // jeden stát může mít ve výsledku víc řádků (více hlavních měst, kontinentů)
  const byCode = new Map<string, Basics[]>();
  for (const b of basics) {
    if (only && !only.has(b.code)) continue;
    byCode.set(b.code, [...(byCode.get(b.code) ?? []), b]);
  }

  const byContinent: Record<string, Place[]> = {};
  const usedIds = new Set<string>();

  for (const [code, rows] of byCode) {
    const uniq = (pick: (b: Basics) => string | undefined) => [
      ...new Set(rows.map(pick).filter((v): v is string => !!v && !isWikidataId(v))),
    ];
    const name = uniq((r) => r.name)[0];
    if (!name) {
      warnings.push(`${code}: chybí český ani anglický název, stát přeskočen`);
      continue;
    }
    const coord = parseCoord(rows.find((r) => r.coord)?.coord);
    if (!coord) {
      warnings.push(`${code} (${name}): chybí souřadnice, stát přeskočen`);
      continue;
    }

    const capitals = uniq((r) => r.capital);
    const continents = uniq((r) => r.continent);
    const sideIds = new Set(rows.map((r) => r.side?.split("/").pop()).filter((x): x is string => !!x));
    let side: "vlevo" | "vpravo" | null = null;
    if (sideIds.size === 1 && sideIds.has(SIDE_RIGHT)) side = "vpravo";
    else if (sideIds.size > 0 && !sideIds.has(SIDE_RIGHT)) {
      side = "vlevo";
      for (const id of sideIds) leftIds.set(id, [...(leftIds.get(id) ?? []), code]);
    }
    if (!side) warnings.push(`${code} (${name}): strana jízdy není ve Wikidatech jasná, doplňte ručně`);
    if (capitals.length === 0) warnings.push(`${code} (${name}): chybí hlavní město`);
    if (!langs.has(code)) warnings.push(`${code} (${name}): chybí úřední jazyk`);
    if (!curs.has(code)) warnings.push(`${code} (${name}): chybí měna`);

    const pop = latestPop.get(code)?.pop;
    const fact4 = [
      continents.length ? continents.slice(0, 2).join(" a ") : PLACEHOLDER,
      pop ? `přibližně ${formatPopulation(pop)} obyvatel` : `počet obyvatel ${PLACEHOLDER}`,
      `hlavní město ${join(capitals, PLACEHOLDER)}`,
    ].join(", ") + ".";

    let id = slugify(name) || code.toLowerCase();
    if (usedIds.has(id)) id = `${id}-${code.toLowerCase()}`;
    usedIds.add(id);

    const place: Place = {
      id,
      type: "country",
      name,
      country: name,
      countryCode: code,
      lat: Math.round(coord.lat * 10000) / 10000,
      lng: Math.round(coord.lng * 10000) / 10000,
      difficulty: "medium",
      clues: [
        {
          level: 1,
          text: `${PLACEHOLDER}: krátký popis krajiny (a vyplnit mediaType, mediaUrl a mediaCredit u fotky nebo zvuku)`,
        },
        { level: 2, text: `Klima: ${PLACEHOLDER}. Auta jezdí ${side ?? PLACEHOLDER + " (vlevo/vpravo)"}.` },
        {
          level: 3,
          text: `Jazyk: ${join(langs.get(code), PLACEHOLDER)}. Měna: ${join(curs.get(code), PLACEHOLDER)}. Vlajka: ${PLACEHOLDER} (popis vlajky).`,
        },
        { level: 4, text: fact4 },
      ],
    };

    const file = continentFile(continents[0]);
    (byContinent[file] ??= []).push(place);
  }

  for (const list of Object.values(byContinent)) list.sort((a, b) => a.name.localeCompare(b.name, "cs"));
  const notes = [...leftIds].map(
    ([id, codes]) => `Strana jízdy: hodnota ${id} brána jako „vlevo“ (${codes.length} států: ${codes.join(", ")})`,
  );
  return { byContinent, warnings, notes };
}
