# Price book

Open **Preiskontor / Price book** in the shared navigation, or bookmark `/#prices` on your local Kontor. It is available with the same public browsing access as the catalog and planner. This feature does not publish a site or change Discord/order permissions.

The imported simulation contains 248 entries in 14 categories. 184 entries have locally stored wiki icons; all entries always display their names, including the 64 without a reliable image match. Original categories, prices (including missing prices), item notes and model assumptions are preserved. The interface supports German and English; source notes and model assumptions remain in their original German. These are **simulated estimates, not verified market prices**. Nothing updates order prices automatically.

Search matches English names, available German aliases and categories. Choose a category, price/name sort or favorites. Favorites stay in this browser (`anvil-prices-favorites-v1`); they are not account-synchronized. Click an item to see its original note, wiki/source links and quantity calculator. Quantities must be whole numbers from 1 to 1,000,000; missing prices do not offer a calculator. The Excel download preserves the prepared workbook.

## Sources and maintenance

- `apps/web/ui/prices/data.json`: imported price-list rows, original model assumptions, German search aliases and individual wiki attribution links.
- `apps/web/ui/prices/view.js` and `style.css`: authored interface, independent of catalog/order prices.
- `apps/web/public/art/prices/`: imported wiki artwork from the saved 2026-11-04 wiki cache; original rights remain with Siege Camp/the respective owners.
- `apps/web/resources/prices/prices.xlsx`: prepared Excel artifact imported from `Anvil_Empires_Preise_mit_Icons.xlsx`.

`npm run generate` embeds the dataset in `public/prices.js`, appends scoped styles to the shared stylesheet and copies the workbook to `public/prices.xlsx`. The standard generated-files check covers both outputs. Both runtimes serve the same assets; Node explicitly allows the module, XLSX and PNG paths and uses the XLSX MIME type. Worker cache headers require revalidation. No database migration, new credentials or version bump is required.

Run the focused anonymous browser check with `node apps/web/test/prices-browser.mjs` (set `CHROME_BIN` when needed). It starts a disposable loopback server using the normal HTTP server and anonymous application bootstrap, and needs no database or Discord connection.
