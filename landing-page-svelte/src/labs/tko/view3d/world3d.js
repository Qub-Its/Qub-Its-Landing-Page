// WebGL world of the takeoff simulator: the only module of this lab that imports three.js, loaded with a dynamic import().
// The drawing is shared (shared/three/cockpit-view.js and outdoor.js); here are the 737's deck and its displays.
import {
  AlwaysStencilFunc, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, EqualStencilFunc, ExtrudeGeometry, Fog, Group, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Matrix4,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, Quaternion, ReplaceStencilOp, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { runwayLayout } from '../../shared/world/runway.js';
import { createCockpitView, createPainter } from '../../shared/three/cockpit-view.js';
import { buildDeck737 } from '../../shared/three/deck-737.js';
import { FLAP_DEG_737, build737, OUTLINE_737, set737Controls } from '../../shared/three/aircraft-737.js';
import { SUN } from '../../shared/three/outdoor.js';
import { createReplayScene } from '../../ldg/view3d/replay-scene.js';
import { buildShadow } from '../../shared/three/shadow.js';
import { createDeckPose, handle } from '../lib/deck-pose.js';
import { CDU_CROP, COMPASS_STRIP, drawEngines, drawModePanel, drawPfdNd, drawStill, H, LIGHTS_CROP, MODES_CROP, PANEL_H, PANEL_W, RTO_CROP, STANDBY_CROP, STILL_H, STILL_W, W } from './displays.js';

const THREE = {
  AlwaysStencilFunc, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, EqualStencilFunc, ExtrudeGeometry, Fog, Group, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Matrix4,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, Quaternion, ReplaceStencilOp, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, WebGLRenderer,
};

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ runway: import('../../shared/world/runway.js').Runway, airport: import('../../shared/world/airports.js').Airport, debugFail?: boolean }} o
 *   runway: the one in use, whose content the simulation replaces; airport: what surrounds it
 */
export async function createWorldView(canvas, o) {
  /** The departure of the frame being drawn. */
  let route = /** @type {import('./displays.js').Nav|null} */ (null);
  let hidePlain = () => {};
  const view = await createCockpitView(THREE, canvas, { ...o, runway: o.airport.runway, layout: runwayLayout(o.airport.runway), rich: true, deck(sheet) {
    const { runway } = o, pfdnd = sheet(W, H), eng = sheet(W, H), modes = sheet(PANEL_W, PANEL_H), still = sheet(STILL_W, STILL_H); drawStill(still.g);
    const shown = createDeckPose(); let last = 0;
    const onRunway = (/** @type {(g: any, s: any, rw: any, nav: any) => void} */ draw) => (/** @type {any} */ g, /** @type {any} */ s) => draw(g, s, runway, route);
    const paint = createPainter([{ sheet: pfdnd, draw: onRunway(drawPfdNd) }], [{ sheet: eng, draw: drawEngines }, { sheet: modes, draw: onRunway(drawModePanel) }]);
    const { group, setPose, hidePlainOverhead } = buildDeck737(THREE, {
      textures: { pfdnd: pfdnd.map, eng: eng.map, modes: modes.map, cdu: still.map }, cduCrop: CDU_CROP, compass: COMPASS_STRIP, sun: SUN, crops: { standby: STANDBY_CROP, modes: MODES_CROP, lights: LIGHTS_CROP, rto: RTO_CROP },
      textTexture: (draw, size) => { const t = sheet(size, size); draw(t.g); return t.map; },
    });
    hidePlain = hidePlainOverhead;
    return { group, update(v, now) {
      // The levers go where the pilot puts them in the time that a hand takes; after a gap (a pause, another view), at once.
      const dt = (now - last) / 1000; last = now; handle(shown, v.pose, dt < 0.25 ? dt : 10); setPose({ ...shown, compass: v.state.hdg - (o.runway.magVar ?? 0) }); route = v.nav ?? null; paint(now, v.state);
    } };
  } });
  const shadow = buildShadow(THREE, OUTLINE_737, SUN); view.outdoor.add(shadow.mesh);
  /** Built the first time a replay is opened. */
  let replay = /** @type {ReturnType<typeof createReplayScene>|null} */ (null);
  return {
    ...view,
    /** The world from the seat. @type {typeof view.render} */
    render(s, shot) { const a = /** @type {any} */ (s); shadow.set(a.x, a.y, a.radioAlt * 0.3048, a.hdg, a.bank); view.render(s, shot); },
    /** Puts the overhead panel in the cockpit. @param {(THREE: any, o: any) => ReturnType<typeof import('../../shared/three/overhead.js').buildOverhead>} build @param {boolean} small */
    addOverhead(build, small) { const part = view.addInside((sheet) => build(THREE, { sheet, small })); hidePlain(); return part; },
    /** Changes what surrounds the runway. @param {import('../../shared/world/airports.js').Airport} next */
    place(next) { view.outdoor.place(next.runway, runwayLayout(next.runway), next); },
    /** Prepares the replay of a recording (lib/replay.svelte.js). @param {Parameters<ReturnType<typeof createReplayScene>['load']>[0]} data */
    loadReplay(data) {
      if (!replay) { replay = createReplayScene(THREE, o.runway, /** @type {any} */ (SUN), { build: build737, set: set737Controls, rise: 0, flaps: FLAP_DEG_737, half: OUTLINE_737 }); view.outdoor.add(replay.group); }
      replay.load(data);
    },
    /** The aircraft from outside. @param {any} s @param {{ pos: number[], target: number[], fov: number }} rig @param {boolean} path */
    renderExterior(s, rig, path) {
      if (!replay) return;
      const r = replay;
      r.group.visible = true; shadow.mesh.visible = false;
      view.renderExterior(rig, (px) => r.update(s, path, px));
      r.group.visible = false;
    },
  };
}
