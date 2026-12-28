// Ready-made camera and shader settings, so an asset file stays a few lines long.
// A shader name with a slash starts at the render3d folder; a bare one is in the asset's own folder.

/** A small object that sits on the scene. */
export const object = (file, fov, camera = {}) => ({
  shader: ['kit/props-head', file, 'kit/props-tail'],
  camera: { cam: [1.6, 2.0, 5], tgt: [0, 0.45, 0], fov, ...camera },
});
