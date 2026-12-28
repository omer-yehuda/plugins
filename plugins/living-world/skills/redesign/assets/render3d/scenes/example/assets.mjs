import { object } from '../../kit/kit.mjs';

// One entry per picture. The camera's last number is the zoom: smaller means bigger.
export default {
  kettle: object('kettle', 0.155, { tgt: [0, 0.5, 0] }),
  swatch: { ...object('swatch', 0.062, { cam: [0, 1, 6], tgt: [0, 0.3, 0] }), size: [900, 260] },
};
