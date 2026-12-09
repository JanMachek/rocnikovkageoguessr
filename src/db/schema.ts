import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// Místa, která se dají v kole hádat (města i státy)
export const places = sqliteTable("places", {
  id: text("id").primaryKey(),
  type: text("type", { enum: ["city", "country"] }).notNull(),
  name: text("name").notNull(),
  country: text("country").notNull(),
  countryCode: text("country_code").notNull(), // ADM0_A3 z Natural Earth
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  difficulty: text("difficulty", { enum: ["easy", "medium", "hard"] }).notNull(),
});

// Indicie k místům (level 1 = první, nejtěžší indicie)
export const clues = sqliteTable(
  "clues",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    placeId: text("place_id")
      .notNull()
      .references(() => places.id, { onDelete: "cascade" }),
    level: integer("level").notNull(),
    text: text("text").notNull(),
    mediaType: text("media_type", { enum: ["image", "audio"] }),
    mediaUrl: text("media_url"), // cesta v public/, např. /media/praha.jpg
    mediaCredit: text("media_credit"), // autor a licence
  },
  (t) => [uniqueIndex("clues_place_level").on(t.placeId, t.level)],
);

// Rozehraná kola (dřív Map v paměti serveru)
export const rounds = sqliteTable("rounds", {
  id: text("id").primaryKey(),
  placeId: text("place_id")
    .notNull()
    .references(() => places.id, { onDelete: "cascade" }),
  startedAt: integer("started_at").notNull(), // Date.now() v ms
});
