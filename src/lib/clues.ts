import type { Clue } from "./types";

type ClueRow = {
  level: number;
  text: string;
  mediaType: "image" | "audio" | null;
  mediaUrl: string | null;
  mediaCredit: string | null;
};

// Řádek z databáze -> indicie pro prohlížeč
export function toClue(row: ClueRow): Clue {
  return {
    level: row.level,
    text: row.text,
    image: row.mediaType === "image" ? (row.mediaUrl ?? undefined) : undefined,
    audio: row.mediaType === "audio" ? (row.mediaUrl ?? undefined) : undefined,
    credit: row.mediaUrl ? (row.mediaCredit ?? undefined) : undefined,
  };
}
