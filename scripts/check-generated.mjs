import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { THREE_FILES } from '../apps/web/scripts/prepare-planner.mjs';

const root = new URL('../apps/web/', import.meta.url);
const files = ['lib/release.json', 'public/update-notice.js', 'public/app.js', 'public/prices.js', 'public/prices.xlsx', 'public/style.css', 'public/i18n.js', 'public/planner/index.html', 'public/map/index.html', 'public/model-viewer.js', 'lib/shell-markup.json', 'lib/bot-bundle.json',
  ...THREE_FILES.map(file => `public/vendor/three/${file}`)];
const before = files.map(file => readFileSync(new URL(file, root)));
const result = spawnSync(process.execPath, ['prepare-source.mjs'], { cwd: root, stdio: 'inherit' });
if (result.error) throw result.error;
assert.equal(result.status, 0, 'Source generation failed');
const changed = files.filter((file, i) => !before[i].equals(readFileSync(new URL(file, root))));
assert.deepEqual(changed, [], 'Generated assets were stale. Review and commit regenerated files.');
console.log('Generated assets match their sources.');
