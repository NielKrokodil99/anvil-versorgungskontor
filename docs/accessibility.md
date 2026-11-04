# Accessibility and responsive verification

Target: WCAG 2.2 AA. Run `npm run test:browser` against the local development server after migration. The runner uses actual headless Chrome/Chromium and axe-core, keeps a fresh browser profile, and saves screenshots and a machine-readable report in `apps/web/test-output/`.

Checks cover visitor pages, catalog dialogs, the planner iframe, and local operator views at mobile/tablet/desktop sizes. Keyboard and document overflow checks complement axe. `test/model-viewer-browser.mjs` serves generated fixture models (the extracted models are not committed) and checks the 3D viewer in the goods dialog and the sandboxed planner: hidden tabs without models, discarded stale tier downloads, keyboard rotate/zoom/pan/reset with linked instructions, and axe on the open viewer. The suite launches Chrome with software WebGL (`--use-angle=swiftshader --enable-unsafe-swiftshader`) for GPU-less runners. Failures must be fixed in authored `ui/` files and regenerated; do not patch compiled assets alone. Imported planner accessibility fixes belong in its preparation/integration layer, preserving the supplied source.

Before claiming conformance, also perform manual checks: screen-reader announcements, meaningful reading order, keyboard focus visibility and restoration, 200% zoom, 400% reflow, text spacing, real-device touch, and all state/error workflows. Browser emulation and automated scans cannot establish full accessibility or mobile conformance.

The [verification record](verification.md) distinguishes completed checks from outstanding manual review. Reference: [W3C WCAG quick reference](https://www.w3.org/WAI/WCAG22/quickref/).
