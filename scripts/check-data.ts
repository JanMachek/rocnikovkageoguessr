// Zkontroluje datové soubory bez databáze.
// Spuštění: npm run data:check
import { loadPlaces } from "./places-data";

const { places, errors, warnings } = loadPlaces();

for (const w of warnings) console.warn(`VAROVÁNÍ  ${w}`);
for (const e of errors) console.error(`CHYBA     ${e}`);

const cities = places.filter((p) => p.type === "city").length;
const countries = places.filter((p) => p.type === "country").length;
console.log(`\nNačteno ${places.length} míst: ${countries} států, ${cities} měst.`);

if (errors.length > 0) {
  console.error(`Chyb: ${errors.length}. Oprav je a spusť kontrolu znovu.`);
  process.exit(1);
}
console.log("Data jsou v pořádku.");
