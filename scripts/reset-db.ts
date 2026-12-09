// Smaže soubor databáze (včetně -wal a -shm). Používá se v `npm run db:reset`.
// Nepoužívá src/db, aby databázi hned znovu nevytvořil.
import fs from "node:fs";
import path from "node:path";

const file = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "game.db");
for (const f of [file, `${file}-wal`, `${file}-shm`]) fs.rmSync(f, { force: true });
console.log(`Smazáno: ${file}`);
