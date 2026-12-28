// Finds every picture by folder: scenes/<group>/assets.mjs. There is no list to edit.
// scenes/look.mjs (optional) gives every picture of the site the same finish and light.
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DEFAULTS = { size: [400, 400], aa: 3, quality: 0.86 };
const load = async (file) => (await import(pathToFileURL(file).href)).default;

const lookOf = async (root) => {
  const file = path.join(root, 'scenes', 'look.mjs');
  return { defines: [], ...(existsSync(file) ? await load(file) : {}) };
};

const loadGroup = async (root, group, look) => {
  const folder = `scenes/${group}`;
  const assets = await load(path.join(root, folder, 'assets.mjs'));
  const resolve = (shader = []) => shader.map((s) => (s.includes('/') ? s : `${folder}/${s}`));
  const dress = (part) => ({
    ...part,
    ...(part.shader ? { shader: resolve(part.shader) } : {}),
    defines: [...look.defines, ...(part.defines ?? [])],
    sun: part.sun ?? look.sun,
  });
  return Object.entries(assets).map(([name, asset]) => ({
    ...DEFAULTS,
    frames: [{}],
    ...dress(asset),
    id: `${group}/${name}`,
    name,
    group,
    shader: resolve(asset.shader),
    layers: asset.layers?.map((layer) => (layer.shader ? dress(layer) : layer)),
  }));
};

export const loadCatalog = async (root = ROOT) => {
  const look = await lookOf(root);
  const groups = readdirSync(path.join(root, 'scenes'), { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(path.join(root, 'scenes', e.name, 'assets.mjs')))
    .map((e) => e.name);
  return (await Promise.all(groups.map((g) => loadGroup(root, g, look)))).flat();
};

/** `home/lamp` is one picture, `home` a folder, `lamp` a name only one folder has. */
export const select = (assets, query) => {
  if (query === 'all') return assets;
  const exact = assets.filter((a) => a.id === query || a.group === query);
  if (exact.length) return exact;
  const named = assets.filter((a) => a.name === query);
  if (named.length === 1) return named;
  const reason = named.length ? 'Ambiguous' : 'Unknown';
  throw new Error(`${reason} picture "${query}". Choose: ${(named.length ? named : assets).map((a) => a.id).join(', ')}`);
};
