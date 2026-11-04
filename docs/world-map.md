# World map

The **Weltkarte** page embeds a self-contained, sandboxed map viewer (`/map/index.html`). It shows both worlds found in the Anvil Empires playtest client (data as of 2 November 2026) on the game's own map textures:

| World | Map texture | Content |
| --- | --- | --- |
| Calligo02 | `Calligo02Map` (12288 px, 125 units/px) | 110 named areas with area borders (`Calligo02TerritoryZoneMask`), 51 town sites and 153 town buildings, 248 bandit camps, 132 bandit fortresses, 12 shipyards, forest density by tree type |
| Calligo01 | `AnvilMap_Feb_25_2026` (14336 × 16384 px, 160 units/px, origin y −300000) | 48 named places, 23 town sites and 30 town buildings, 80 bandit camps, 13 bandit fortresses, 6389 berry/branch and 3 berry bush spawn points, 2964 fishing spots, forest density by tree type |

Visitors can switch worlds, toggle layers and area overlays, search places/areas, zoom and pan (mouse, keyboard, touch), and read type, region, world coordinates and map grid square in a tooltip. The page works standalone in a new tab as well.

## Data and limitations

- Positions come from the R2 world data in the client (`Anvil/Content/Data/Maps/*.col`). Object records hold a MurmurHash2 (32-bit, seed 0) of the entity template name, position, rotation and scale. Region files store local coordinates; the region `MapInfo` entry gives the offset. Town positions match `RegionConfig_*.json` exactly.
- The projection uses the game's own map definition (`BPMapList`, `MapData`: `Scale`, `WorldOrigin`, `PlayableWorldSize`, `GridDimension`, place and area names). It was checked against coastlines (trees, fishing spots) and area centres.
- **Not in the client data:** surface ore deposits, ore mines and cave entrances. Mines (`LatticeMine01–04` with iron, copper, tin, coal and stone chunks) only exist in the underworld cave modules. The berry/branch spawner template references the `WorldEntrance` template, so cave entrances can appear at those spawn points; the server decides at runtime. The page states this explicitly.
- Tree type 1/2/3 yields log type 1/2/3 according to the tree templates. Forest overlays are densities, not individual trees.
- Calligo02 corner regions A, C, G and I only contain trees and are harder to verify against the texture.

## Files

- `apps/web/ui/map/viewer.html` – authored viewer (no external libraries, CSP without network access except same-origin images).
- `apps/web/ui/map/en.json` – English viewer strings; `ui/map/host.js` – the Kontor page that embeds the viewer.
- `apps/web/resources/map/worlds.json` – imported map data (layers, points, regions, tile pyramid metadata).
- `apps/web/public/map/tiles/<world>/<level>/<x>_<y>.webp` and `public/map/overlays/*.webp` – imported images (512 px WebP tiles, forest and border overlays; about 8 MB, every file far below the 25 MiB Cloudflare limit).
- `apps/web/scripts/prepare-map.mjs` – `npm run generate` embeds the data and translations into `public/map/index.html` (drift-checked).

Tiles, overlays and `worlds.json` are produced from a local game installation by the extraction scripts kept with the exported recipe data (`_Rezepte_Export` in the game folder), not by `npm run generate`. Replace them together after a game update and regenerate. Do not edit the images or the JSON by hand.

The Node server only serves `/map/index.html`, tiles and overlays matching a strict pattern. Cloudflare serves the same files from `public/`; `_headers` sets `Cache-Control: no-cache` so updates revalidate.
