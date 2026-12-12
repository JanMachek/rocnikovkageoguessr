# Data míst

Tady jsou všechna místa hry. Každý soubor `*.json` obsahuje pole míst. Soubory se nahrají do databáze příkazem `npm run db:seed`.

Doporučení: každý pracuje ve **vlastním souboru** (např. `evropa.json`, `asie.json`), ať se v Gitu nepřepisujete.

Před commitem vždy spusť `npm run data:check`. Zkontroluje formát, duplicity a existenci souborů s fotkami a zvuky, a databázi k tomu nepotřebuje.

## Formát jednoho místa

```json
{
  "id": "praha",
  "type": "city",
  "name": "Praha",
  "country": "Česko",
  "countryCode": "CZE",
  "lat": 50.0755,
  "lng": 14.4378,
  "difficulty": "easy",
  "clues": [
    {
      "level": 1,
      "text": "Řeka protéká historickým městem a překlenuje ji kamenný most.",
      "mediaType": "image",
      "mediaUrl": "/media/praha.jpg",
      "mediaCredit": "Foto: Jméno Autora, CC BY-SA 4.0, Wikimedia Commons"
    },
    { "level": 2, "text": "Mírné pásmo. Auta jezdí vpravo." },
    { "level": 3, "text": "Měna: koruna. Vlajka je bílo-červená s modrým klínem." },
    { "level": 4, "text": "Evropa, přibližně 1,3 milionu obyvatel." }
  ]
}
```

| Pole | Význam |
| --- | --- |
| `id` | Jedinečné, malá písmena bez diakritiky, čísla a pomlčky (`kapske-mesto`). Nikdy ho neměň, váže se na něj databáze. |
| `type` | `city` (město) nebo `country` (stát). |
| `name` | Co se hádá. U státu je stejné jako `country`. |
| `country` | Název státu česky. |
| `countryCode` | Kód státu o třech velkých písmenech (`ADM0_A3` z Natural Earth: `CZE`, `JPN`, `BRA`). Podle něj mapa pozná stát. |
| `lat`, `lng` | Souřadnice. U státu stačí přibližný střed. |
| `difficulty` | `easy`, `medium` nebo `hard`. |
| `clues` | Přesně 4 indicie s `level` 1 až 4. |

## Koncepty států z Wikidat

Příkaz `npm run data:import` stáhne z Wikidat všechny současné státy a vytvoří koncepty v **`data-draft/`**, jeden soubor na kontinent (`evropa.json`, `asie.json`, ...). Tyhle koncepty se do databáze **nenahrávají**.

1. Spusť `npm run data:import`. Chceš-li jen vybrané státy: `npm run data:import -- --only CZE,JPN,BRA` (kódy ADM0_A3).
2. Otevři soubor svého kontinentu v `data-draft/` a vyber státy, které chceš ve hře.
3. Hotové státy zkopíruj do vlastního souboru v této složce (`src/data/places/`).
4. Dopiš všechno, co je označené `DOPLNIT`: popis krajiny a fotku nebo zvuk v indicii 1, klima v indicii 2 a popis vlajky v indicii 3. Zkontroluj také `difficulty` (výchozí je `medium`) a strany jízdy.
5. Spusť `npm run data:check`. Dokud někde zůstane `DOPLNIT`, kontrola skončí chybou a seed se nespustí.

Počet obyvatel je z Wikidat a jen přibližný. Jazyky a měny zkontroluj a případně zkrať na ty hlavní.

## Fotky a zvuky (indicie 1)

- `mediaType` je `image` nebo `audio`, `mediaUrl` je cesta v `public/` (soubor `public/media/praha.jpg` má `mediaUrl` `/media/praha.jpg`). Vyplň obě pole, nebo žádné.
- `mediaCredit` je povinné: autor a licence (Wikimedia Commons: CC0, CC BY nebo CC BY-SA).
- Fotka nesmí prozrazovat odpověď (nápisy, vlajky, slavné stavby).
- Fotky zmenši na šířku asi 1600 px, zvuky ať mají 10 až 15 sekund.

## Indicie u měst a států

U **měst** nikdy do indicie neuváděj přímo hlavní město ani název státu, hráč by hned věděl. U **států** je v indicii 4 hlavní město v pořádku.
