// Nahraje místa ze src/data/places/*.json do databáze.
// Spuštění: npm run db:seed
// Místa se stejným id se přepíšou, ostatní (např. přidaná přes db:studio) zůstanou.
import { eq } from "drizzle-orm";
import { db, DATABASE_PATH } from "../src/db";
import { clues, places } from "../src/db/schema";
import { loadPlaces } from "./places-data";

const { places: data, errors, warnings } = loadPlaces();

for (const w of warnings) console.warn(`VAROVÁNÍ  ${w}`);
if (errors.length > 0) {
  for (const e of errors) console.error(`CHYBA     ${e}`);
  console.error(`\nData nejsou v pořádku (chyb: ${errors.length}), do databáze se nic nenahrálo.`);
  process.exit(1);
}

db.transaction((tx) => {
  for (const p of data) {
    const row = {
      type: p.type,
      name: p.name,
      country: p.country,
      countryCode: p.countryCode,
      lat: p.lat,
      lng: p.lng,
      difficulty: p.difficulty,
    };
    tx.insert(places)
      .values({ id: p.id, ...row })
      .onConflictDoUpdate({ target: places.id, set: row })
      .run();

    tx.delete(clues).where(eq(clues.placeId, p.id)).run();
    for (const c of p.clues) {
      tx.insert(clues)
        .values({
          placeId: p.id,
          level: c.level,
          text: c.text,
          mediaType: c.mediaType ?? null,
          mediaUrl: c.mediaUrl ?? null,
          mediaCredit: c.mediaCredit ?? null,
        })
        .run();
    }
  }
});

const countries = data.filter((p) => p.type === "country").length;
console.log(`Nahráno ${data.length} míst (${countries} států, ${data.length - countries} měst) do ${DATABASE_PATH}`);
