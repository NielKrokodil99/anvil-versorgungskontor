import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

// Stable and prerelease SemVer; build metadata is intentionally unsupported.
const pattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?$/;
export function parseVersion(value) {
  const match = typeof value === 'string' && value.match(pattern);
  if (!match) throw new Error(`Invalid release version: ${value}`);
  return { parts: match.slice(1, 4).map(BigInt), prerelease: match[4]?.split('.') ?? [] };
}
export function compareVersions(a, b) {
  const left = parseVersion(a), right = parseVersion(b);
  for (let i = 0; i < 3; i++) {
    if (left.parts[i] !== right.parts[i]) return left.parts[i] > right.parts[i] ? 1 : -1;
  }
  if (!left.prerelease.length || !right.prerelease.length) {
    return Number(!left.prerelease.length) - Number(!right.prerelease.length);
  }
  for (let i = 0; i < Math.max(left.prerelease.length, right.prerelease.length); i++) {
    const x = left.prerelease[i], y = right.prerelease[i];
    if (x === y) continue;
    if (x === undefined || y === undefined) return x === undefined ? -1 : 1;
    const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
    if (nx && ny) return BigInt(x) > BigInt(y) ? 1 : -1;
    if (nx !== ny) return nx ? -1 : 1;
    return x > y ? 1 : -1;
  }
  return 0;
}
export function nextVersion(current, requested) {
  const parsed = parseVersion(current);
  let next = requested;
  if (['major', 'minor', 'patch'].includes(requested)) {
    if (parsed.prerelease.length) throw new Error('Use an explicit version when promoting a prerelease.');
    const index = ['major', 'minor', 'patch'].indexOf(requested);
    parsed.parts[index]++;
    next = parsed.parts.map((part, i) => i > index ? 0 : part).join('.');
  }
  if (compareVersions(next, current) <= 0) throw new Error('The release version must increase.');
  return next;
}
export function releaseNotes(changelog, version, date) {
  const marker = '## [Unreleased]\n';
  if (!changelog.includes(marker)) throw new Error('Missing Unreleased changelog section.');
  const notes = changelog.split(marker)[1].split('\n## [')[0];
  if (!/^[-*] \S/m.test(notes)) throw new Error('Add release notes under Unreleased first.');
  if (changelog.includes(`## [${version}]`)) throw new Error('This version already has release notes.');
  return changelog.replace(marker, `${marker}\n## [${version}] - ${date}\n`);
}
export function run(args, root = new URL('../', import.meta.url)) {
  const read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
  const web = read('apps/web/package.json');
  const manifest = read('package.json');
  const lock = read('apps/web/package-lock.json');
  parseVersion(web.version);
  if ([manifest.version, lock.version, lock.packages[''].version].some(v => v !== web.version)) {
    throw new Error('Root, application, and lockfile versions must agree.');
  }
  if (lock.name !== web.name || lock.packages[''].name !== web.name) throw new Error('Lockfile package name differs.');
  if (args[0] === '--check') {
    if (args[1] && args[1] !== `v${web.version}`) throw new Error('Release tag does not match package version.');
    console.log(`Version ${web.version} is consistent.`);
    return;
  }
  if (args.length !== 1) throw new Error('Usage: release.mjs patch|minor|major|X.Y.Z[-prerelease] or --check [vX.Y.Z]');
  const next = nextVersion(web.version, args[0]);
  const changelog = releaseNotes(readFileSync(new URL('CHANGELOG.md', root), 'utf8'), next, new Date().toISOString().slice(0, 10));
  web.version = manifest.version = lock.version = lock.packages[''].version = next;
  // Validate everything before writing; a release is always reviewed before commit.
  for (const [path, value] of [['package.json', manifest], ['apps/web/package.json', web], ['apps/web/package-lock.json', lock]]) {
    writeFileSync(new URL(path, root), `${JSON.stringify(value, null, 2)}\n`);
  }
  writeFileSync(new URL('CHANGELOG.md', root), changelog);
  console.log(`Prepared ${next}. Review, validate, and commit the release; no tag or push was performed.`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { run(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
