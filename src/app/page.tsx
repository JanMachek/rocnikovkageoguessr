"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { Clue, PlaceType } from "@/lib/types";
import type { GuessPayload } from "@/components/GuessMap";
import { ROUNDS, ROUND_SECONDS, CLUE_EVERY_MS } from "@/lib/config";

const GuessMap = dynamic(() => import("@/components/GuessMap"), { ssr: false });

type Result = {
  distanceKm: number | null;
  score: number;
  cluesUsed: number;
  answer: {
    id: string;
    type: PlaceType;
    name: string;
    country: string;
    countryCode: string;
    lat: number;
    lng: number;
  };
};

const CLUE_EVERY_S = CLUE_EVERY_MS / 1000;

export default function Home() {
  const [placeType, setPlaceType] = useState<PlaceType | null>(null); // co se hádá: státy, nebo města
  const [roundId, setRoundId] = useState<string | null>(null);
  const [clues, setClues] = useState<Clue[]>([]);
  const [guess, setGuess] = useState<GuessPayload | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [roundNo, setRoundNo] = useState(0);
  const [total, setTotal] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const played = useRef<string[]>([]);
  const submitting = useRef(false);

  async function startRound(type: PlaceType) {
    setError(null);
    try {
      const res = await fetch("/api/round/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exclude: played.current, type }),
      });
      const r = await res.json();
      if (!res.ok) {
        setError(r.error ?? "Kolo se nepodařilo spustit.");
        return;
      }
      submitting.current = false;
      setPlaceType(type);
      setResult(null);
      setGuess(null);
      setElapsed(0);
      setRoundId(r.roundId);
      setClues([r.clue]);
      setRoundNo((n) => n + 1);
    } catch {
      setError("Server neodpovídá. Zkus to prosím znovu.");
    }
  }

  async function loadClues() {
    if (!roundId) return;
    const r = await fetch("/api/round/clue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roundId }),
    }).then((res) => res.json());
    if (r.clues) setClues(r.clues);
  }

  async function submit() {
    if (!roundId || submitting.current) return;
    submitting.current = true;
    const res = await fetch("/api/round/guess", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roundId,
        lat: guess?.lat,
        lng: guess?.lng,
        countryCode: guess?.countryCode,
      }),
    });
    const r = await res.json();
    if (!res.ok) {
      // např. server se mezitím restartoval a kolo už neexistuje
      resetGame();
      setError(r.error ?? "Tip se nepodařilo vyhodnotit.");
      return;
    }
    played.current.push(r.answer.id);
    setResult(r);
    setTotal((t) => t + r.score);
  }

  function resetGame() {
    played.current = [];
    setPlaceType(null);
    setRoundId(null);
    setResult(null);
    setGuess(null);
    setClues([]);
    setRoundNo(0);
    setTotal(0);
    setError(null);
  }

  // odpočet
  useEffect(() => {
    if (!roundId || result) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [roundId, result]);


  useEffect(() => {
    if (!roundId || result) return;
    if (elapsed > 0 && elapsed % CLUE_EVERY_S === 0 && elapsed < ROUND_SECONDS) loadClues();
    if (elapsed >= ROUND_SECONDS) submit();

  }, [elapsed]);

  const lastRound = roundNo >= ROUNDS;

  return (
    <main className="game">
      <aside className="panel">
        <h1>Geografická hra</h1>

        {error && <p className="error">{error}</p>}

        {!roundId ? (
          <>
            <p>Co chceš hádat?</p>
            <div className="modes">
              <button onClick={() => startRound("country")}>Státy</button>
              <button onClick={() => startRound("city")}>Města</button>
            </div>
          </>
        ) : (
          <>
            <div className="meta">
              {placeType === "country" ? "Státy" : "Města"} · Kolo {roundNo}/{ROUNDS} · Skóre{" "}
              {total} · {Math.max(0, ROUND_SECONDS - elapsed)} s
            </div>

            <ol className="clues">
              {clues.map((c) => (
                <li key={c.level}>
                  {c.image && <img src={c.image} alt="" />}
                  {c.audio && <audio controls src={c.audio} />}
                  {c.text}
                  {c.credit && <small className="credit">{c.credit}</small>}
                </li>
              ))}
            </ol>

            {!result && (
              <button disabled={!guess} onClick={submit}>
                Potvrdit tip
              </button>
            )}

            {result && (
              <div className="result">
                <h2>
                  {result.answer.type === "country"
                    ? result.answer.name
                    : `${result.answer.name}, ${result.answer.country}`}
                </h2>
                {result.distanceKm === null ? (
                  <p>Bez tipu, 0 bodů.</p>
                ) : (
                  <p>
                    Vzdálenost: {result.distanceKm} km · indicií: {result.cluesUsed}
                  </p>
                )}
                <p className="points">+{result.score} bodů</p>

                {lastRound ? (
                  <>
                    <p>Konec hry! Celkem: {total} bodů</p>
                    <button onClick={resetGame}>Hrát znovu</button>
                  </>
                ) : (
                  <button onClick={() => startRound(placeType ?? "city")}>Další kolo</button>
                )}
              </div>
            )}
          </>
        )}
      </aside>

      <div className="mapWrap">
        <GuessMap
          disabled={!roundId || !!result}
          mode={placeType === "country" ? "states" : "cities"}
          guess={guess}
          answer={result ? result.answer : null}
          guessCountry={guess?.countryCode ?? null}
          answerCountry={result?.answer.countryCode ?? null}
          onGuess={setGuess}
        />
      </div>
    </main>
  );
}
