// Načte a zkontroluje všechny soubory src/data/places/*.json.
// Nepoužívá databázi, takže jde spustit i bez ní (npm run data:check).
import fs from "node:fs";
import path from "node:path";
import type { Place } from "../src/lib/types";

const DIR = path.join(process.cwd(), "src", "data", "places");
const PUBLIC_DIR = path.join(process.cwd(), "public");

export type LoadResult = { places: Place[]; errors: string[]; warnings: string[] };

const isStr = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function loadPlaces(): LoadResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const places: Place[] = [];
  const seen = new Map<string, string>(); // id -> soubor

  const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort() : [];
  if (files.length === 0) errors.push(`Ve složce ${DIR} nejsou žádné .json soubory`);

  for (const file of files) {
    let data: unknown;
    try {
      data = JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8"));
    } catch (e) {
      errors.push(`${file}: neplatný JSON (${(e as Error).message})`);
      continue;
    }
    if (!Array.isArray(data)) {
      errors.push(`${file}: soubor musí obsahovat pole míst [ ... ]`);
      continue;
    }

    data.forEach((raw, i) => {
      const p = raw as Record<string, unknown>;
      const where = `${file} #${i + 1}${isStr(p?.id) ? ` (${p.id})` : ""}`;
      const err = (msg: string) => errors.push(`${where}: ${msg}`);

      if (!isStr(p?.id)) return err("chybí id");
      if (!/^[a-z0-9-]+$/.test(p.id)) err("id smí mít jen malá písmena bez diakritiky, čísla a pomlčky");
      if (seen.has(p.id)) err(`id už je použité v souboru ${seen.get(p.id)}`);
      seen.set(p.id, file);

      if (p.type !== "city" && p.type !== "country") err('type musí být "city" nebo "country"');
      if (!isStr(p.name)) err("chybí name");
      if (!isStr(p.country)) err("chybí country");
      if (!isStr(p.countryCode) || !/^[A-Z]{3}$/.test(p.countryCode)) err("countryCode musí mít 3 velká písmena (např. CZE)");
      if (!isNum(p.lat) || p.lat < -90 || p.lat > 90) err("lat musí být číslo od -90 do 90");
      if (!isNum(p.lng) || p.lng < -180 || p.lng > 180) err("lng musí být číslo od -180 do 180");
      if (!["easy", "medium", "hard"].includes(p.difficulty as string)) err('difficulty musí být "easy", "medium" nebo "hard"');

      const clues = Array.isArray(p.clues) ? (p.clues as Record<string, unknown>[]) : [];
      const levels = clues.map((c) => c?.level);
      if (clues.length !== 4 || ![1, 2, 3, 4].every((l) => levels.includes(l))) {
        err("musí mít přesně 4 indicie s level 1, 2, 3 a 4");
      }
      for (const c of clues) {
        if (!isStr(c?.text)) err(`indicie ${c?.level}: chybí text`);
        else if (c.text.includes("DOPLNIT")) err(`indicie ${c?.level}: text obsahuje DOPLNIT, je potřeba ho dopsat`);
        const hasUrl = c?.mediaUrl !== undefined;
        if (hasUrl !== (c?.mediaType !== undefined)) err(`indicie ${c?.level}: mediaType a mediaUrl musí být vyplněné obě, nebo žádná`);
        if (c?.mediaType !== undefined && c.mediaType !== "image" && c.mediaType !== "audio") {
          err(`indicie ${c?.level}: mediaType musí být "image" nebo "audio"`);
        }
        if (hasUrl) {
          if (!isStr(c.mediaUrl) || !c.mediaUrl.startsWith("/")) err(`indicie ${c?.level}: mediaUrl musí začínat lomítkem (např. /media/praha.jpg)`);
          else if (!fs.existsSync(path.join(PUBLIC_DIR, c.mediaUrl))) warnings.push(`${where}: soubor public${c.mediaUrl} neexistuje`);
          if (!isStr(c.mediaCredit)) warnings.push(`${where}: indicie ${c?.level} nemá mediaCredit (autor a licence)`);
        }
      }

      places.push(p as unknown as Place);
    });
  }

  return { places, errors, warnings };
}
