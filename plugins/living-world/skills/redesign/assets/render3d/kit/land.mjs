// Shared pieces of a wide backdrop: the camera of land-head.glsl, the sun and the clouds.
const CAMERA = { cam: [0, 7.2, 60], tgt: [0, 0, 0], fov: 6.2 / (60 * Math.hypot(1, 0.12)) };

const GLOW = [
  [0, 'rgba(255,251,230,1)'],
  [0.12, 'rgba(255,251,230,1)'],
  [0.2, 'rgba(255,240,190,0.75)'],
  [0.55, 'rgba(255,226,160,0.25)'],
  [1, 'rgba(255,226,160,0)'],
];

export const sun = (x, y, r = 380) => ({ glow: [x, y, r, r], stops: GLOW });

export const cloud = (x, y, width, alpha = 1) => ({
  shader: ['kit/props-head', 'kit/cloud', 'kit/props-tail'],
  camera: { cam: [1.6, 2.0, 5], tgt: [0, 0.45, 0], fov: 0.17 },
  size: [width, width / 2],
  at: [x, y],
  alpha,
});

/** One full-size render of a backdrop shader (in its own folder). */
export const scenery = (file, defines = []) => ({
  shader: ['kit/land-head', file, 'kit/land-tail'],
  camera: CAMERA,
  sun: [-0.6, 0.7, 0.55],
  size: [2200, 1240],
  defines,
  aa: 2,
});
