# 3D structure models in the planner

When a structure is pinned in the planner's plan graph or full graph, its detail panel shows two tabs: **Image** (the wiki icon) and **3D model**. The 3D tab renders the structure with three.js; tier buttons switch between upgrade tiers, and in the plan graph the tier selected in the build list is preselected.

Controls: drag rotates, the mouse wheel or two fingers zoom, right-drag pans. On the focused view, arrow keys rotate, Shift + arrow keys pan, `+`/`-` (or Page Up/Down) zoom and Home resets the view; the visible instructions are linked to the canvas with `aria-describedby`. When a tier is switched while another is still downloading, only the most recent request may replace the model.

Vehicles and siege engines in the goods catalog reuse these models in their item dialog; see [Goods images and 3D models](item-images.md).

## Runtime pieces

| Piece | Location | Committed |
| --- | --- | --- |
| Planner tabs | `apps/web/ui/planner/structure-models.js`, styles in `ui/planner/theme.css` | yes |
| Shared viewer (renderer, camera, controls, loader) | `apps/web/ui/model-viewer.mjs`, copied by `npm run generate` to `public/model-viewer.js` | yes (generated) |
| three.js modules (pinned npm `three`) | copied by `npm run generate` to `apps/web/public/vendor/three/`; the add-ons' bare `'three'` import is rewritten to `/vendor/three/build/three.module.min.js`, so no import map is needed | yes (generated) |
| Models, textures, manifest | `apps/web/public/models/structures/` (`*.gltf`, `*.bin`, `tex/*.jpg`, `index.json`) | **no** (`.gitignore`) |

The planner runs in a sandboxed iframe with an opaque origin. Its CSP therefore allows `script-src 'self' 'wasm-unsafe-eval'` (viewer and three.js modules and the meshopt decoder), `connect-src 'self'` and `img-src data: blob: 'self'`, and both runtimes send `Access-Control-Allow-Origin: *` for `/model-viewer.js`, `/vendor/three/*` and `/models/structures/*` (Node: `server/http.mjs`, Workers: `public/_headers`). The planner fetches `/models/structures/index.json` only when the 3D tab is first opened. Without models it shows "No 3D models are installed"; structures without a model show "There is no 3D model for this structure".

## Producing the models

The models are extracted from a local Anvil Empires playtest client; nothing is downloaded at build time.

1. Export from the game install with the local extraction tools (`_Rezepte_Export/tools/models.py` next to the game, not part of this repository). It writes one `.glb` per building site and tier plus shared textures and an `index.json`. Each part uses the most detailed level of detail with at most 40,000 vertices (otherwise the smallest one); Unreal axes and centimetres are converted to glTF axes and metres.
2. Import into the web app:

   ```sh
   cd apps/web
   node scripts/import-structure-models.mjs "<game>/_Rezepte_Export/Modelle"
   ```

   The script welds, quantizes and meshopt-compresses the geometry, re-encodes textures as 512 px JPEG shared between models, and writes `public/models/structures/index.json`. Options: `--tex <px>`, `--simplify <ratio>` with `--simplify-error <relative error>`, `--only <code,...>`.

Measured on the 2 November 2026 data: 432 tiers of 310 structures, about 100 MB (13 MB textures); `--simplify 0.25 --simplify-error 0.003` gives about 81 MB, `--simplify-error 0.01` about 70 MB. The largest single model is the town keep (about 5 MB).

## Publishing decision

The models and textures are game assets extracted from a playtest client. They are deliberately not committed: decide on rights and hosting before publishing them. Options are committing the generated folder, deploying it alongside the app from a private build step, or hosting it elsewhere and serving it under `/models/structures/`. Container and Workers builds include the folder only if it exists when they are built.
