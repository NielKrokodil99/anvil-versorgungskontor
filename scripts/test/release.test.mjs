import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { nextVersion, parseVersion, compareVersions, releaseNotes, run } from '../release.mjs';

test('SemVer bumps, prerelease ordering, and invalid/downgrade rejection', () => {
  assert.equal(nextVersion('0.2.9', 'minor'), '0.3.0');
  assert.equal(nextVersion('1.2.9', 'patch'), '1.2.10');
  assert.equal(nextVersion('1.2.9', 'major'), '2.0.0');
  assert.equal(nextVersion('1.0.0-rc.9', '1.0.0-rc.10'), '1.0.0-rc.10');
  assert.ok(compareVersions('1.0.0', '1.0.0-rc.1') > 0);
  for (const invalid of ['1.02.3', 'v1.2.3', '1.2', '1.2.3-01', '1.2.3+build']) assert.throws(() => parseVersion(invalid));
  assert.throws(() => nextVersion('1.0.0', '1.0.0-rc.1'));
  assert.throws(() => nextVersion('1.0.0', '0.9.0'));
  assert.throws(() => releaseNotes('# Changes\n\n## [Unreleased]\n', '1.0.0', '2026-11-04'));
});

test('release preparation updates the complete version set and preserves historical notes', () => {
  const directory = mkdtempSync(join(tmpdir(), 'kontor-release-'));
  const root = pathToFileURL(`${directory}/`);
  try {
    mkdirSync(join(directory, 'apps/web'), { recursive: true });
    const pkg = { name: 'kontor', version: '0.2.0' };
    for (const file of ['package.json', 'apps/web/package.json']) writeFileSync(new URL(file, root), JSON.stringify(pkg));
    writeFileSync(new URL('apps/web/package-lock.json', root), JSON.stringify({ ...pkg, packages: { '': pkg } }));
    writeFileSync(new URL('CHANGELOG.md', root), '# Changes\n\n## [Unreleased]\n\n- New behavior.\n\n## [0.2.0] - 2026-11-04\n\n- Previous release.\n');
    run(['minor'], root);
    run(['--check', 'v0.3.0'], root);
    assert.throws(() => run(['--check', 'v0.2.0'], root));
    assert.match(readFileSync(new URL('CHANGELOG.md', root), 'utf8'), /\[0.3.0\][\s\S]*New behavior[\s\S]*\[0.2.0\]/);
    assert.throws(() => run(['patch'], root), /Add release notes/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
