// Imports 3D structure models exported from the game client (see docs/structure-models.md) into
// public/models/structures/, which is not committed by default. Geometry is welded, quantized and
// meshopt-compressed; textures are shrunk to JPEG and shared between models. The planner reads the
// written public/models/structures/index.json at runtime.
//
//   node scripts/import-structure-models.mjs <export-folder> [--tex 512] [--simplify 0.5] [--only Wall,Furnace]
import {existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync, readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, meshopt, prune, quantize, simplify, textureCompress, weld} from '@gltf-transform/functions';
import {MeshoptEncoder, MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name, fallback) => {const i = args.indexOf(name); if (i < 0) return fallback; const [value] = args.splice(i, 2).slice(1); return value;};
const texSize = Number(option('--tex', '512'));
const ratio = Number(option('--simplify', '1'));
const simplifyError = Number(option('--simplify-error', '0.0005'));
const onlyList = option('--only', '').split(',').filter(Boolean), only = onlyList.length ? onlyList : null;
const source = args[0];
if (!source || !existsSync(path.join(source, 'index.json'))) {
 console.error('Usage: node scripts/import-structure-models.mjs <export-folder-with-index.json> [--tex 512] [--simplify 0.5] [--only Wall]');
 process.exit(1);
}
const outDir = path.join(web, 'public/models/structures');
const planner = JSON.parse(readFileSync(path.join(web, 'resources/planner-original.html'), 'utf8')
 .match(/const DATA = (.*?);\nconst D = DATA/s)[1]);
const codes = new Set(planner.structures.map(s => s.code));

await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder});
const index = JSON.parse(readFileSync(path.join(source, 'index.json'), 'utf8'));
if (!only) rmSync(outDir, {recursive: true, force: true});
mkdirSync(path.join(outDir, 'tex'), {recursive: true});

const manifest = {source: index.source, dataStamp: index.dataStamp, units: 'metres, +Y up', models: {}};
let count = 0;
for (const structure of index.structures) {
 if (!codes.has(structure.code) || (only && !only.includes(structure.code))) continue;
 for (const tier of structure.tiers) {
  if (!tier.file) continue;
  const name = structure.code + (tier.tier == null ? '' : `-t${tier.tier}`);
  if (!/^[A-Za-z0-9_-]+$/.test(name)) throw Error(`Unsafe model name: ${name}`);
  const doc = await io.read(path.join(source, tier.file));
  // External game textures are shared between models: keep one copy per texture in tex/.
  for (const texture of doc.getRoot().listTextures()) {
   const base = path.basename(texture.getURI() || texture.getName() || 'texture').replace(/\.[^.]+$/, '');
   texture.setURI(`tex/${base.replace(/[^A-Za-z0-9_-]/g, '_')}.jpg`).setMimeType('image/jpeg');
  }
  const steps = [dedup(), weld()];
  if (ratio < 1) steps.push(simplify({simplifier: MeshoptSimplifier, ratio, error: simplifyError}));
  steps.push(prune(), textureCompress({encoder: sharp, targetFormat: 'jpeg', resize: [texSize, texSize], quality: 80}),
   quantize(), meshopt({encoder: MeshoptEncoder, level: 'medium'}));
  await doc.transform(...steps);
  await io.write(path.join(outDir, `${name}.gltf`), doc);
  (manifest.models[structure.code] ||= {})[tier.tier == null ? 'base' : `t${tier.tier}`] = `${name}.gltf`;
  count++;
 }
}
const total = readdirSync(outDir, {recursive: true}).map(f => path.join(outDir, f)).filter(f => statSync(f).isFile())
 .reduce((sum, f) => sum + statSync(f).size, 0);
if (!only) writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(manifest, null, 1) + '\n');
console.log(`${count} models, ${Object.keys(manifest.models).length} structures, ${(total / 1e6).toFixed(1)} MB in ${path.relative(web, outDir)}`);
