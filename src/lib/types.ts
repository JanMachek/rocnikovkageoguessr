// Indicie tak, jak ji dostane prohlížeč
export type Clue = {
  level: number;
  text: string;
  image?: string; // cesta k fotce, např. /media/praha.jpg
  audio?: string; // cesta ke zvuku, např. /media/praha.mp3
  credit?: string; // autor a licence média
};

export type PlaceType = "city" | "country";
export type Difficulty = "easy" | "medium" | "hard";
export type MediaType = "image" | "audio";

// Indicie v datových souborech (src/data/places/*.json)
export type ClueData = {
  level: number;
  text: string;
  mediaType?: MediaType;
  mediaUrl?: string;
  mediaCredit?: string;
};

// Místo v datových souborech (src/data/places/*.json)
export type Place = {
  id: string;
  type: PlaceType;
  name: string;
  country: string;
  countryCode: string; // 3 písmena, ADM0_A3 z Natural Earth (CZE, JPN, ...)
  lat: number;
  lng: number;
  difficulty: Difficulty;
  clues: ClueData[];
};
