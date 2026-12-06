import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

// Cesta k souboru databáze; na serveru jde změnit proměnnou prostředí DATABASE_PATH
export const DATABASE_PATH =
  process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "game.db");

function createDb() {
  fs.mkdirSync(path.dirname(DATABASE_PATH), { recursive: true });
  const sqlite = new Database(DATABASE_PATH);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite);
}

// Jedno spojení pro celý proces (v `next dev` se moduly při změnách načítají znovu)
const g = globalThis as unknown as { __db?: ReturnType<typeof createDb> };
export const db = (g.__db ??= createDb());
