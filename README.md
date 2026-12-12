# Geografická hra
V rámci týmové ročníkové práce z programování vyvíjíme **Geografickou hru**.

Jedná se o webovou aplikaci částečně inspirovanou hrou Geoguessr a dalšími volně přístupnými zeměpisnými hrami.

## Pravidla hry
- Hráč podle postupně odhalovaných indicií hádá, kde na světě se nachází hledané místo, a svůj tip označí kliknutím na mapu. Čím méně indicií potřebuje a čím blíž se trefí, tím víc bodů získá.
- Na začátku si hráč vybere, jestli bude hádat státy, nebo města.
Kolo trvá 90 sekund. Na začátku hráč vidí první indicii a každých 15 sekund se odhalí další (např. fotka krajiny, klima, jazyk, vlajka nebo měna)

### Skóre
-  Haversinův vzorec × násobitel dle počtu indicii

## Technologie
- Next.js 16 + React 19: frontend i API 
- TypeScript
- MapLibre GL: interaktivní mapa.
- SQLite + Drizzle ORM: databáze míst, indicií a kol
- ESLint
- Node 24 LTS


autoři: Jan Machek, Antonín Kořen, Václav Císař - 3.F