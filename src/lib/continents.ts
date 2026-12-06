// Hodnoty musí odpovídat vlastnosti CONTINENT v Natural Earth
export type Continent =
  | "Africa"
  | "Asia"
  | "Europe"
  | "North America"
  | "South America"
  | "Oceania";

export type Bounds = [[number, number], [number, number]]; // [[západ, jih], [východ, sever]]

export const WORLD_VIEW: Bounds = [
  [-170, -58],
  [180, 80],
];

// Ručně zadané výřezy (Rusko a Oceánie přesahují datovou hranici)
export const CONTINENT_BOUNDS: Record<Continent, Bounds> = {
  Africa: [[-20, -36], [52, 38]],
  Asia: [[26, -11], [146, 55]],
  Europe: [[-25, 34], [60, 71]],
  "North America": [[-170, 7], [-50, 72]],
  "South America": [[-82, -56], [-34, 13]],
  Oceania: [[110, -48], [179, -9]],
};
