// Turns a catalog entry into what the page draws.

const fileName = (id, scale) => {
  if (scale === 1) return `${id}.webp`;
  return scale === 0.5 ? `${id}-half.webp` : `${id}@${scale}x.webp`;
};

const DEFAULT_SUN = [-0.55, 0.75, 0.6];

const scaled = (numbers, scale) => numbers.map((n) => Math.round(n * scale));

// A composed picture: every part gets its own size, place and render settings.
const layerJob = (layer, scale) => {
  if (layer.gradient) return layer;
  if (layer.glow) return { ...layer, glow: scaled(layer.glow, scale) };
  return {
    aa: 3,
    tile: 256,
    sun: DEFAULT_SUN,
    defines: [],
    ...layer,
    sun: layer.sun ?? DEFAULT_SUN,
    size: scaled(layer.size, scale),
    at: scaled(layer.at ?? [0, 0], scale),
  };
};

export const buildJob = (asset, scale = 1) => {
  if (!(scale > 0 && scale <= 1))
    throw new Error(`--scale must be above 0 and at most 1: ${scale}`);
  return {
    name: asset.id,
    shader: asset.shader,
    defines: asset.defines ?? [],
    size: scaled(asset.size, scale),
    frames: asset.frames,
    cols: asset.cols ?? 0,
    camera: asset.camera,
    aa: asset.aa,
    tile: asset.tile ?? 512,
    sun: asset.sun ?? DEFAULT_SUN,
    flip: asset.flip ?? false,
    layers: (asset.layers ?? []).map((layer) => layerJob(layer, scale)),
    quality: asset.quality,
    fileName: fileName(asset.id, scale),
  };
};

/** Without --scale, an asset marked `half` is written twice: full and half size. */
export const jobsFor = (asset, scale) =>
  (scale === undefined ? (asset.half ? [1, 0.5] : [1]) : [scale]).map((s) => buildJob(asset, s));
