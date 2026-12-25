// WebGL world of the landing simulator: the only module of this lab that imports three.js, loaded with a dynamic
// import(). It never reads the store: the caller passes a sample and a view for every frame. The drawing is shared
// (shared/three/cockpit-view.js and outdoor.js); here are the A320's deck, its displays and the replay.
import {
  AlwaysStencilFunc, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, EqualStencilFunc, ExtrudeGeometry, Fog, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, ReplaceStencilOp, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { createCockpitView, createPainter } from '../../shared/three/cockpit-view.js';
import { buildFlightDeck } from '../../shared/three/flight-deck.js';
import { runwayLayout } from '../../shared/world/runway.js';
import { SUN } from '../../shared/three/outdoor.js';
import { createReplayScene } from './replay-scene.js';
import { SIZE, STANDBY_CROP, drawEngines, drawFcu, drawNd, drawPfd, drawWheels } from './displays.js';

const THREE = {
  AlwaysStencilFunc, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, EqualStencilFunc, ExtrudeGeometry, Fog, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, ReplaceStencilOp, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, WebGLRenderer,
};

/** @typedef {import('../../shared/world/airports.js').Airport} Airport */
/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ runway: import('../../shared/world/runway.js').Runway, airport: Airport, debugFail?: boolean }} o runway: the one in use, whose content the simulation replaces
 */
export async function createWorldView(canvas, { runway, airport, debugFail = false }) {
  let hidePlain = () => {};
  const view = await createCockpitView(THREE, canvas, { runway: airport.runway, layout: runwayLayout(airport.runway), airport, debugFail, deck(sheet) {
    const pfd = sheet(SIZE, SIZE), nd = sheet(SIZE, SIZE), ewd = sheet(SIZE, SIZE), sd = sheet(SIZE, SIZE), fcu = sheet(512, 64);
    const onRunway = (/** @type {(g: any, s: any, rw: any) => void} */ draw) => (/** @type {any} */ g, /** @type {any} */ s) => draw(g, s, runway);
    const paint = createPainter([{ sheet: pfd, draw: onRunway(drawPfd) }], [{ sheet: ewd, draw: drawEngines }, { sheet: nd, draw: onRunway(drawNd) }, { sheet: sd, draw: drawWheels }, { sheet: fcu, draw: onRunway(drawFcu) }]);
    const { group, setPose, hidePlainOverhead } = buildFlightDeck(THREE, {
      textures: { pfd: pfd.map, nd: nd.map, ewd: ewd.map, sd: sd.map, fcu: fcu.map }, standbyCrop: STANDBY_CROP,
      textTexture: (draw, size) => { const t = sheet(size, size); draw(t.g); return t.map; },
    });
    hidePlain = hidePlainOverhead;
    return { group, update(v, now) { setPose(v.pose); paint(now, v.state); } };
  } });
  /** Built the first time a replay is opened. */
  let replay = /** @type {ReturnType<typeof createReplayScene>|null} */ (null);

  return {
    /** Puts the overhead panel in the cockpit. @param {(THREE: any, o: any) => ReturnType<typeof import('../../shared/three/overhead.js').buildOverhead>} build @param {boolean} small */
    addOverhead(build, small) { const part = view.addInside((sheet) => build(THREE, { sheet, small })); hidePlain(); return part; },
    /** Changes what surrounds the runway. @param {Airport} next */
    place(next) { view.outdoor.place(next.runway, runwayLayout(next.runway), next); },
    /** Prepares the replay of a recording (lib/replay.svelte.js). @param {Parameters<ReturnType<typeof createReplayScene>['load']>[0]} data */
    loadReplay(data) {
      if (!replay) { replay = createReplayScene(THREE, runway, /** @type {any} */ (SUN)); view.outdoor.add(replay.group); }
      replay.load(data);
    },
    /**
     * The aircraft from outside. @param {import('../lib/schema.js').LdgState} s @param {{ pos: number[], target: number[], fov: number }} rig @param {boolean} path
     */
    renderExterior(s, rig, path) {
      if (!replay) return;
      const r = replay;
      r.group.visible = true;
      view.renderExterior(rig, () => r.update(s, path));
      r.group.visible = false;
    },
    /**
     * @param {{ pitch: number, bank: number, hdg: number }} sample
     * `state`: what the displays show; `pose`: where the controls stand (lib/deck-pose.js).
     * @param {{ mode: 'cockpit', state: any, pose: ReturnType<typeof import('../lib/deck-pose.js').createDeckPose>, eye: { pos: number[], yaw: number, pitch: number, roll: number }, fov: number, head?: number[] }} v
     */
    render: (sample, v) => view.render(sample, v),
    resize: view.resize, info: view.info, dispose: view.dispose,
  };
}
