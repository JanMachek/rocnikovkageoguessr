import { eq } from "drizzle-orm";
import { db } from "@/db";
import { places, rounds } from "@/db/schema";
import { ROUND_SECONDS } from "@/lib/config";
import { clueMultiplier, cluesUnlocked, distancePoints, haversineKm } from "@/lib/geo";

export async function POST(req: Request) {
  const { roundId, lat, lng } = await req.json().catch(() => ({}));
  if (typeof roundId !== "string") {
    return Response.json({ error: "Chybí roundId" }, { status: 400 });
  }

  // smazání a načtení v jednom kroku => každé kolo jde vyhodnotit jen jednou
  const round = db.delete(rounds).where(eq(rounds.id, roundId)).returning().get();
  if (!round) return Response.json({ error: "Kolo neexistuje" }, { status: 404 });

  const place = db.select().from(places).where(eq(places.id, round.placeId)).get();
  if (!place) return Response.json({ error: "Místo neexistuje" }, { status: 404 });

  const elapsed = Date.now() - round.startedAt;
  const cluesUsed = cluesUnlocked(elapsed);

  let distanceKm: number | null = null;
  let score = 0;

  const hasGuess = typeof lat === "number" && typeof lng === "number";
  const inTime = elapsed <= (ROUND_SECONDS + 3) * 1000;

  if (hasGuess && inTime) {
    distanceKm = haversineKm({ lat, lng }, place);
    score = Math.round(distancePoints(distanceKm) * clueMultiplier(cluesUsed));
  }

  return Response.json({
    distanceKm: distanceKm === null ? null : Math.round(distanceKm),
    score,
    cluesUsed,
    answer: {
      id: place.id,
      type: place.type,
      name: place.name,
      country: place.country,
      countryCode: place.countryCode,
      lat: place.lat,
      lng: place.lng,
    },
  });
}
