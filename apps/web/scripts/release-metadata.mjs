import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

// Hash authored runtime inputs, never generated outputs, secrets, or timestamps.
export function releaseMetadata(root = new URL('../', import.meta.url)) {
  const version = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')).version;
  const hash = createHash('sha256');
  const generated = new Set(['lib/release.json', 'lib/shell-markup.json', 'lib/bot-bundle.json']);
  function include(path) {
    if (generated.has(path)) return;
    hash.update(path + '\0');
    hash.update(readFileSync(new URL(path, root), 'utf8').replace(/\r\n/g, '\n'));
    hash.update('\0');
  }
  function directory(path) {
    for (const entry of readdirSync(new URL(path, root), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      if (entry.isDirectory()) directory(`${path}/${entry.name}`);
      else if (entry.isFile()) include(`${path}/${entry.name}`);
    }
  }
  for (const path of ['app', 'bot', 'db', 'lib', 'scripts', 'server', 'ui', 'worker', 'resources', 'public/art']) directory(path);
  for (const path of ['package.json', 'package-lock.json', 'prepare-source.mjs', 'public/_headers']) include(path);
  return { version, buildId: hash.digest('hex').slice(0, 20) };
}
