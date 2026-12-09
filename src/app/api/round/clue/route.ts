import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { clues, rounds } from "@/db/schema";
import { toClue } from "@/lib/clues";
import { cluesUnlocked } from "@/lib/geo";

export async function POST(req: Request) {
  const { roundId } = await req.json().catch(() => ({}));
  if (typeof roundId !== "string") {
    return Response.json({ error: "Chybí roundId" }, { status: 400 });
  }

  const round = db.select().from(rounds).where(eq(rounds.id, roundId)).get();
  if (!round) return Response.json({ error: "Kolo neexistuje" }, { status: 404 });

  const unlocked = cluesUnlocked(Date.now() - round.startedAt + 1000);
  const list = db
    .select({
      level: clues.level,
      text: clues.text,
      mediaType: clues.mediaType,
      mediaUrl: clues.mediaUrl,
      mediaCredit: clues.mediaCredit,
    })
    .from(clues)
    .where(eq(clues.placeId, round.placeId))
    .orderBy(asc(clues.level))
    .limit(unlocked)
    .all();

  return Response.json({ clues: list.map(toClue) });
}
