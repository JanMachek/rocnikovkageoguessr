// Nahraje místa ze src/data/places.ts do databáze.
// Spuštění: npm run db:seed
// Existující místa se stejným id se přepíšou, ostatní (např. přidaná přes db:studio) zůstanou.
import { eq } from "drizzle-orm";
import { db, DATABASE_PATH } from "../src/db";
import { clues, places } from "../src/db/schema";
import { PLACES } from "../src/data/places";

db.transaction((tx) => {
  for (const p of PLACES) {
    const row = {
      name: p.name,
      country: p.country,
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
        .values({ placeId: p.id, level: c.level, text: c.text, image: c.image ?? null })
        .run();
    }
  }
});

console.log(`Nahráno ${PLACES.length} míst do ${DATABASE_PATH}`);
