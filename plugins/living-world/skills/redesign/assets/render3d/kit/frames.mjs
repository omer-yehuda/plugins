export const T = Math.PI * 2;
export const ease = (t) => t * t * (3 - 2 * t);
export const times = (n, frame) => Array.from({ length: n }, (_, i) => frame(i));

/** A film strip of `frames`, `cols` to a row. */
export const sheet = (rig, cols, frames) => ({ ...rig, cols, frames, aa: 3, quality: 0.84 });
