# Goods images and 3D models in orders and the catalog

Every good in the order catalog shows its icon from the [Official Anvil Empires Wiki](https://anvilempires.wiki.gg):

| Where | What is shown |
| --- | --- |
| Goods & recipes grid | the icon instead of the category symbol (also on phones) |
| Item detail dialog | the image; vehicles and siege engines with an installed model get tabs **Image** and **3D model**; recipe ingredients with icons |
| Order list (orders and "My requests") | icon of the first position |
| Order detail | icon per position and per line of the material plan |
| New order / request form | icon of the selected good next to each position, updated when the selection changes |

Thumbnails are decorative (`alt=""`) because the good's name always stands next to them. The large image in the item detail carries the good's name as its alternative text.

## Data and refresh

| Piece | Location | Committed |
| --- | --- | --- |
| Icons (unmodified wiki PNGs, about 0.8 MB) | `apps/web/public/art/items/` | yes |
| Mapping catalog id → icon file and → planner building-site code | `apps/web/ui/item-media.json` | yes |
| Rendering and tab logic | `apps/web/ui/item-media.js`, inserted into `public/app.js` by `prepare-source.mjs`; styles in `ui/pagan-theme.css` | yes |

`node apps/web/scripts/fetch-item-images.mjs` refreshes both. For every catalog id (the English wiki article name) it reads the article's infobox through the wiki API, follows redirects, and takes `Icon` and `CodeNameString`; when an article has one infobox per empire, the Pagans variant wins. Icons are downloaded from `https://anvilempires.wiki.gg/images/<file>`, checked to be PNGs, and files no longer referenced are removed. Run it after changing `lib/catalog.mjs`, review the reported missing goods and the image diff, then `npm run generate`. Generation and the running site never contact the wiki. The game artwork belongs to its respective owners; the catalog page credits the wiki.

Measured on 4 November 2026 (wiki revision 32100): all 125 goods have an icon (124 files; the wiki uses the same icon for Cassiterite Ore and Cassiterite Fragments).

## 3D models

Goods whose wiki `CodeNameString` (tier suffix removed) or English name matches a planner building site get that code in `models`: currently Battering Ram, Caravan, Cargo Ship, Catapult, Hand Cart, Heavy Battering Ram, Makeshift Battering Ram, Resource Wagon, Scorpion, Siege Ladder, Siege Tower and Small Boat. They reuse the optional structure models from [3D structure models](structure-models.md); with the 2 November 2026 export, nine of them have a model (Battering Ram, Scorpion and Small Boat have none).

Their tab bar starts hidden. When the item dialog opens, the page fetches `/models/structures/index.json` once and shows the tabs only if a model exists for that good, so deployments without models show just the image and no dead tab. Weapons, armour, food and resources have no 3D models.

The viewer is operated by mouse, touch or keyboard (see [controls](structure-models.md)). Both the planner and the main page load the same viewer module, `/model-viewer.js` (source `ui/model-viewer.mjs`), on first use. It imports three.js from `/vendor/three/` by path: generation rewrites the add-ons' bare `'three'` import to `/vendor/three/build/three.module.min.js`, so neither page needs an import map (the main page could not add one before its framework scripts load).
