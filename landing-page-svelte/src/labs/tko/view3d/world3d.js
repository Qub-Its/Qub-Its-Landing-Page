// WebGL world of the takeoff simulator: the only module of this lab that imports three.js, loaded with a dynamic import().
// For the rotation test the A320's flight deck stands in for the 737's.
import {
  AlwaysStencilFunc, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, EqualStencilFunc, Fog, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points,
  ReplaceStencilOp, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { createCockpitView, createPainter } from '../../shared/three/cockpit-view.js';
import { buildFlightDeck } from '../../shared/three/flight-deck.js';
import { runwayLayout } from '../../shared/world/runway.js';
import { SIZE, STANDBY_CROP, drawEngines, drawFcu, drawNd, drawPfd, drawWheels } from '../../ldg/view3d/displays.js';

const THREE = {
  AlwaysStencilFunc, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, EqualStencilFunc, Fog, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points,
  ReplaceStencilOp, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, WebGLRenderer,
};

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ runway: import('../../shared/world/runway.js').Runway, airport: import('../../shared/world/airports.js').Airport, debugFail?: boolean }} o runway: the one in use, whose content the simulation replaces
 */
export async function createWorldView(canvas, { runway, airport, debugFail }) {
  const view = await createCockpitView(THREE, canvas, { runway: airport.runway, layout: runwayLayout(airport.runway), airport, debugFail, deck(sheet) {
  const pfd = sheet(SIZE, SIZE), nd = sheet(SIZE, SIZE), ewd = sheet(SIZE, SIZE), sd = sheet(SIZE, SIZE), fcu = sheet(512, 64);
  const onRunway = (/** @type {(g: any, s: any, rw: any) => void} */ draw) => (/** @type {any} */ g, /** @type {any} */ s) => draw(g, s, runway);
  const paint = createPainter([{ sheet: pfd, draw: onRunway(drawPfd) }], [{ sheet: ewd, draw: drawEngines }, { sheet: nd, draw: onRunway(drawNd) }, { sheet: sd, draw: drawWheels }, { sheet: fcu, draw: onRunway(drawFcu) }]);
  const { group, setPose } = buildFlightDeck(THREE, {
    textures: { pfd: pfd.map, nd: nd.map, ewd: ewd.map, sd: sd.map, fcu: fcu.map }, standbyCrop: STANDBY_CROP,
    textTexture: (draw, size) => { const t = sheet(size, size); draw(t.g); return t.map; },
  });
  return { group, update(v, now) { setPose(v.pose); paint(now, v.state); } };
  } });
  return { ...view,
    /** Changes what surrounds the runway. @param {import('../../shared/world/airports.js').Airport} next */
    place(next) { view.outdoor.place(next.runway, runwayLayout(next.runway), next); } };
}
