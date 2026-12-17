import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createMannequin } from './mannequin.js';
import { makeKit } from './kit.js';
import { ANIMS, PATTERN_FALLBACK } from './anims.js';
import { createOverlay } from './overlay.js';

const CAMS = {
  side: [0.42, 0.22, 1], front: [0.38, 0.16, 1], front3: [0.75, 0.2, 1], back: [0.45, 0.42, 1],
};
const lerp = (a, b, t) => a + (b - a) * t;
function lerpPose(A, B, t) {
  const o = {};
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const a = A[k], b = B[k], ref = a === undefined ? b : a;
    if (Array.isArray(ref)) { const n = Math.max((a || []).length, (b || []).length); o[k] = Array.from({ length: n }, (_, i) => lerp((a || [])[i] || 0, (b || [])[i] || 0, t)); }
    else if (typeof ref === 'number') o[k] = lerp(a || 0, b || 0, t);
    else o[k] = ref;
  }
  return o;
}
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// Rep tempo: lift 1.1s, squeeze 0.35s, lower 1.7s, pause 0.35s
function repPhase(sec) {
  const T = 3.5, t = sec % T;
  if (t < 1.1) return ease(t / 1.1);
  if (t < 1.45) return 1;
  if (t < 3.15) return 1 - ease((t - 1.45) / 1.7);
  return 0;
}

export function createViewer(container, animId, { theme = 'dark', interactive = true, still = null, group = null, muscles = null, lang = 'en', labels = interactive, paused: startPaused = false } = {}) {
  // Missing animation: use the one for the same body part, then leg press
  const spec = ANIMS[animId] || ANIMS[PATTERN_FALLBACK[group]] || ANIMS.leg_press;
  const W = () => container.clientWidth || 320, H = () => container.clientHeight || 320;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!still });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = theme === 'dark' ? 1.05 : 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  scene.add(new THREE.HemisphereLight('#ffffff', theme === 'dark' ? '#30343c' : '#c9ced6', 0.6));
  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(2.2, 4, 3); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0005;
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 3, bottom: -1, near: 0.5, far: 12 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(theme === 'dark' ? '#ffd2c2' : '#ffffff', 0.7); rim.position.set(-3, 2.5, -2); scene.add(rim);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64), new THREE.ShadowMaterial({ opacity: theme === 'dark' ? 0.45 : 0.18 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const kit = makeKit(theme);
  // Joints a clear darker tone than the skin, so elbow and knee bends read at a glance
  const fig = createMannequin({ skin: theme === 'dark' ? '#d9d3ca' : '#cfc8bd', joint: theme === 'dark' ? '#7d756b' : '#6f675d' });
  scene.add(fig.root);
  const update = spec.build ? spec.build(kit, scene, fig) : null;
  // Realistic human for animations that ask for it: it copies the mannequin's pose each frame; the mannequin
  // stays as the hidden driver (and as the fallback while loading or if the model can't load).
  let human = null, sync = null, gone = false;
  if (spec.human) {
    import('./human.js').then(({ loadHuman, bindHuman }) => loadHuman(theme).then((h) => {
      if (gone) { h.root.traverse((o) => { o.geometry && o.geometry.dispose(); }); return; }
      sync = bindHuman(h, fig); human = h; scene.add(h.root);
      fig.root.traverse((o) => { if (o.isMesh) o.visible = false; });
      if (still !== null) { pose(still, still * 0.5); renderer.render(scene, camera); overlay && overlay.render(camera); }
    })).catch((e) => console.warn('human model:', e));
  }
  const overlay = muscles || labels ? createOverlay({ scene, fig, container, spec, muscles, lang, labels }) : null;

  const getPose = (ph, sec) => (spec.pose ? spec.pose((sec / (spec.cycle || 1)) % 1, fig) : lerpPose(spec.A, spec.B, ph));
  const anchorJoints = spec.anchor === 'feet' ? [fig.joints.lAnk, fig.joints.rAnk] : spec.anchor === 'hands' ? [fig.joints.lHand, fig.joints.rHand] : spec.anchor === 'lfoot' ? [fig.joints.lAnk, fig.joints.lAnk] : null;
  let anchorRef = null;
  if (anchorJoints) { fig.apply(spec.A); anchorRef = fig.world(anchorJoints[0]).add(fig.world(anchorJoints[1])).multiplyScalar(0.5); }

  function pose(ph, sec) {
    const p = getPose(ph, sec);
    fig.apply(p);
    if (anchorRef) {
      const cur = fig.world(anchorJoints[0]).add(fig.world(anchorJoints[1])).multiplyScalar(0.5);
      fig.root.position.add(anchorRef.clone().sub(cur)); fig.root.updateMatrixWorld(true);
    }
    fig.highlight(spec.active || [], spec.hold ? 0.55 + 0.45 * Math.sin(sec * 2) : ph);
    if (spec.pump) fig.biceps.forEach((b) => { b.visible = true; b.scale.set(0.036 * (1 + 0.55 * ph), 0.085 * (1 - 0.15 * ph), 0.034 * (1 + 1.1 * ph)); });
    if (update) update(fig, ph, p);
    if (sync) sync();
    if (overlay) overlay.update(ph, sec);
  }

  // Frame the camera on everything at both key poses
  const camera = new THREE.PerspectiveCamera(30, W() / H(), 0.05, 50);
  const box = new THREE.Box3();
  [0, 1].forEach((ph) => { pose(ph, ph * 0.5); scene.children.forEach((c) => { if (c !== floor && !c.isLight) box.expandByObject(c); }); });
  box.min.y = Math.max(box.min.y, spec.minY || 0); // spec.minY: frame only the upper body box.max.x = Math.min(box.max.x, 2.2); box.min.x = Math.max(box.min.x, -2.2);
  box.max.z = Math.min(box.max.z, 1.2); box.min.z = Math.max(box.min.z, -1.2);
  const center = box.getCenter(new THREE.Vector3()); const size = box.getSize(new THREE.Vector3());
  const dir = new THREE.Vector3(...(spec.camDir || CAMS[spec.cam] || CAMS.side)).normalize();
  const fit = () => {
    const aspect = W() / H(); camera.aspect = aspect;
    const vFov = camera.fov * Math.PI / 180;
    const r = Math.max(size.y * 0.62, (Math.max(size.x, size.z) * 0.62) / aspect);
    const dist = r / Math.tan(vFov / 2) + 0.6;
    camera.position.copy(center).add(dir.clone().multiplyScalar(dist));
    camera.lookAt(center); camera.updateProjectionMatrix();
  };
  fit();
  floor.position.set(center.x, 0, center.z);

  let controls = null;
  if (interactive) {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(center); controls.enableDamping = true;
    // Two fingers: pinch to zoom in on a joint (elbow / knee bend) and move the view; double tap resets
    const d0 = camera.position.distanceTo(center);
    controls.enableZoom = true; controls.enablePan = true; controls.screenSpacePanning = true; controls.zoomSpeed = 0.9;
    controls.minDistance = d0 * 0.3; controls.maxDistance = d0 * 1.3;
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    controls.saveState();
    renderer.domElement.addEventListener('dblclick', () => controls.reset());
    controls.minPolarAngle = 0.5; controls.maxPolarAngle = 1.55;
  }

  // paused freezes the move but the view can still turn and zoom
  let raf = 0, visible = true, paused = !!startPaused, tp = 0, last = performance.now();
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.05 });
  io.observe(container);
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const now = performance.now(); if (!paused) tp += Math.min(0.1, (now - last) / 1000); last = now;
    if (!visible) return;
    const sec = tp;
    pose(spec.hold ? 0 : repPhase(sec), sec);
    controls && controls.update();
    renderer.render(scene, camera);
    overlay && overlay.render(camera);
  };
  if (still !== null) { pose(still, still * 0.5); renderer.render(scene, camera); overlay && overlay.render(camera); }
  else loop();

  const ro = new ResizeObserver(() => { renderer.setSize(W(), H()); overlay && overlay.resize(W(), H()); fit(); if (controls) controls.target.copy(center); });
  ro.observe(container);

  return {
    setPaused: (v) => { paused = v; },
    dispose: () => {
      gone = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); controls && controls.dispose();
      // Free everything on the GPU: shapes, materials, textures and the WebGL context itself
      const mats = new Set();
      scene.traverse((o) => { o.geometry && o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => mats.add(m)); });
      mats.forEach((m) => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); });
      scene.environment && scene.environment.dispose();
      overlay && overlay.dispose(); renderer.dispose(); pmrem.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    },
  };
}
