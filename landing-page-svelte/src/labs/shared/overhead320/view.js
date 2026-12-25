// Where the overhead of the A320 is in its cockpit.
import { createView } from '../overhead/view.js';
import { PLATES } from './panel.js';

export const { FRAMES, point, STRIP, stripOf, fovOf, seenHeight, NEAR, fit, farthest, clampCamera, cameraPose, hit } = createView(PLATES, { cl: 0.53, front: [0.36, -0.8], slope: 45, aftSlope: 28 });
