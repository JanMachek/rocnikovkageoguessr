// Stáhne data států z Wikidat a vytvoří koncepty míst, rozdělené podle kontinentů.
// Spuštění:  npm run data:import
//            npm run data:import -- --only CZE,JPN,BRA   (jen vybrané státy podle kódu)
//
// Výstup: složka data-draft/ (evropa.json, asie.json, ...). Ta se NENAHRÁVÁ do databáze.
// Každý si vezme soubor svého kontinentu, doplní texty označené DOPLNIT, fotku nebo zvuk
// k indicii 1 a hotová místa přesune do src/data/places/. Pak spustí npm run data:check.
import fs from "node:fs";
import path from "node:path";
import { buildDrafts, type Basics, type Label, type Population } from "./country-draft";

const ENDPOINT = "https://query.wikidata.org/sparql";
// Wikimedia chce v User-Agent identifikaci projektu
const USER_AGENT =
  "GeograficaHra/0.1 (skolni rocnikova prace; https://github.com/JanMachek/rocnikovkageoguessr)";

type Binding = Record<string, { value: string } | undefined>;

async function sparql(query: string, attempt = 1): Promise<Binding[]> {
  const url = `${ENDPOINT}?format=json&query=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { Accept: "application/sparql-results+json", "User-Agent": USER_AGENT },
  });
  if ((res.status === 429 || res.status >= 500) && attempt < 3) {
    const wait = Number(res.headers.get("retry-after")) || 5 * attempt;
    console.warn(`Wikidata vrátila ${res.status}, zkouším znovu za ${wait} s...`);
    await new Promise((r) => setTimeout(r, wait * 1000));
    return sparql(query, attempt + 1);
  }
  if (!res.ok) throw new Error(`Wikidata vrátila ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as { results: { bindings: Binding[] } };
  return json.results.bindings;
}

// Stejný základ pro všechny dotazy: současné svrchované státy s kódem ISO alpha-3
const COUNTRIES = `
  ?c wdt:P31 wd:Q3624078 ;
     wdt:P298 ?code .
  FILTER NOT EXISTS { ?c wdt:P576 ?zanik }`;
const LABELS = `SERVICE wikibase:label { bd:serviceParam wikibase:language "cs,en". }`;

const v = (b: Binding, k: string) => b[k]?.value;

async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice(7) ??
    (process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : undefined);
  const only = onlyArg ? new Set(onlyArg.toUpperCase().split(",").map((s) => s.trim())) : undefined;

  console.log("Stahuji základní údaje o státech...");
  const basics: Basics[] = (
    await sparql(`
    SELECT ?code ?cLabel ?capLabel ?coord ?side ?contLabel WHERE {
      ${COUNTRIES}
      OPTIONAL { ?c wdt:P36 ?cap . }
      OPTIONAL { ?c wdt:P625 ?coord . }
      OPTIONAL { ?c wdt:P1622 ?side . }
      OPTIONAL { ?c wdt:P30 ?cont . }
      ${LABELS}
    }`)
  ).map((b) => ({
    code: v(b, "code")!,
    name: v(b, "cLabel"),
    capital: v(b, "capLabel"),
    coord: v(b, "coord"),
    side: v(b, "side"),
    continent: v(b, "contLabel"),
  }));

  console.log("Stahuji počty obyvatel...");
  const populations: Population[] = (
    await sparql(`
    SELECT ?code ?pop ?date WHERE {
      ${COUNTRIES}
      ?c p:P1082 ?st .
      ?st ps:P1082 ?pop .
      OPTIONAL { ?st pq:P585 ?date . }
    }`)
  ).map((b) => ({ code: v(b, "code")!, pop: Number(v(b, "pop")), date: v(b, "date") }));

  console.log("Stahuji úřední jazyky...");
  const languages: Label[] = (
    await sparql(`
    SELECT ?code ?lLabel WHERE { ${COUNTRIES} ?c wdt:P37 ?l . ${LABELS} }`)
  ).map((b) => ({ code: v(b, "code")!, label: v(b, "lLabel")! }));

  console.log("Stahuji měny...");
  const currencies: Label[] = (
    await sparql(`
    SELECT ?code ?curLabel WHERE { ${COUNTRIES} ?c wdt:P38 ?cur . ${LABELS} }`)
  ).map((b) => ({ code: v(b, "code")!, label: v(b, "curLabel")! }));

  const { byContinent, warnings, notes } = buildDrafts(basics, populations, languages, currencies, only);

  const outDir = path.join(process.cwd(), "data-draft");
  fs.mkdirSync(outDir, { recursive: true });
  let total = 0;
  for (const [file, places] of Object.entries(byContinent)) {
    fs.writeFileSync(path.join(outDir, `${file}.json`), JSON.stringify(places, null, 2) + "\n");
    total += places.length;
    console.log(`  data-draft/${file}.json: ${places.length} států`);
  }

  for (const n of notes) console.log(`POZNÁMKA  ${n}`);
  for (const w of warnings) console.warn(`VAROVÁNÍ  ${w}`);
  console.log(`\nHotovo: ${total} států. Texty označené DOPLNIT je potřeba doplnit ručně.`);
  if (total === 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error("Stažení se nepovedlo:", e instanceof Error ? e.message : e);
  process.exit(1);
});
