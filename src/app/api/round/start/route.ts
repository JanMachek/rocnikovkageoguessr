import { randomUUID } from "crypto";
import { asc, eq, lt, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { clues, places, rounds } from "@/db/schema";

// Nedohraná kola starší než hodina se smažou
const ROUND_TTL_MS = 60 * 60 * 1000;

function randomPlaceId(exclude: string[]): string | undefined {
  const pick = (useExclude: boolean) =>
    db
      .select({ id: places.id })
      .from(places)
      .where(useExclude && exclude.length ? notInArray(places.id, exclude) : undefined)
      .orderBy(sql`random()`)
      .limit(1)
      .get()?.id;

  // když už se odehrála všechna místa, vybírá se znovu ze všech
  return pick(true) ?? pick(false);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const exclude: string[] = Array.isArray(body.exclude)
    ? body.exclude.filter((x: unknown): x is string => typeof x === "string")
    : [];

  const placeId = randomPlaceId(exclude);
  if (!placeId) {
    return Response.json({ error: "V databázi nejsou žádná místa" }, { status: 500 });
  }

  const firstClue = db
    .select({ level: clues.level, text: clues.text, image: clues.image })
    .from(clues)
    .where(eq(clues.placeId, placeId))
    .orderBy(asc(clues.level))
    .limit(1)
    .get();

  const now = Date.now();
  db.delete(rounds).where(lt(rounds.startedAt, now - ROUND_TTL_MS)).run();

  const roundId = randomUUID();
  db.insert(rounds).values({ id: roundId, placeId, startedAt: now }).run();

  return Response.json({
    roundId,
    clue: firstClue && { ...firstClue, image: firstClue.image ?? undefined },
  });
}
