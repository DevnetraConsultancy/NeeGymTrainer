// 3D anatomy viewer: loads public/anatomy/body.glb (BodyParts3D muscles + bones, meshopt-compressed),
// lets the user turn and zoom it, and keeps a pin on every listed muscle or bone.
// Mesh names in the GLB: "m-<key>-L|R|n" for muscles, "b-<key>-L|R|n" for bones (see scripts/anatomy-build.mjs).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const MODEL = '/anatomy/body.glb';
let cache = null; // the GLB is downloaded once per app run
const loadModel = () => (cache ||= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL).catch((e) => { cache = null; throw e; }));

// Pin direction: which way the pin's surface faces. f = front (+z), b = back (-z), x = outer side of the right arm/leg.
const DIRS = { f: new THREE.Vector3(0, 0, 1), b: new THREE.Vector3(0, 0, -1), x: new THREE.Vector3(-1, 0, 0) };

export async function createAnatomy(container, { theme = 'dark', accent = '#ff5a5f', items = [], onPick = () => {}, onProgress } = {}) {
  const W = () => container.clientWidth || 320, H = () => container.clientHeight || 480;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#ffffff', '#3a2a28', 0.55));
  const key = new THREE.DirectionalLight('#ffffff', 1.5); key.position.set(1.5, 3, 3); scene.add(key);
  const rim = new THREE.DirectionalLight('#ffd9cc', 0.8); rim.position.set(-2, 2, -3); scene.add(rim);

  const gltf = await loadModel();
  if (onProgress) onProgress(1);
  const body = gltf.scene.clone(true);
  scene.add(body);

  // Realistic-looking flat materials: muscle red with a soft sheen, bone ivory, highlight = app accent.
  const muscleMat = new THREE.MeshPhysicalMaterial({ color: '#8a1f1a', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.45, sheen: 0.5, sheenColor: new THREE.Color('#ff7b66') });
  const boneMat = new THREE.MeshStandardMaterial({ color: '#d8ccb2', roughness: 0.6 });
  const dimMat = muscleMat.clone(); dimMat.color.set('#4a1714'); dimMat.clearcoat = 0.1;
  const hiMat = muscleMat.clone(); hiMat.color.set(accent); hiMat.emissive = new THREE.Color(accent); hiMat.emissiveIntensity = 0.35;
  const hiBone = boneMat.clone(); hiBone.color.set(accent); hiBone.emissive = new THREE.Color(accent); hiBone.emissiveIntensity = 0.3;
  const byKey = {}; // key -> meshes
  const muscles = [], bones = [];
  body.traverse((o) => {
    if (!o.isMesh) return;
    const [kind, k, side] = (o.name || '').split('-');
    o.userData = { kind, key: k, side };
    if (kind === 'm') { o.material = muscleMat; muscles.push(o); } else { o.material = boneMat; bones.push(o); }
    (byKey[k] ||= []).push(o);
  });

  // Frame the whole body.
  const box = new THREE.Box3().setFromObject(body);
  const center = box.getCenter(new THREE.Vector3()); const size = box.getSize(new THREE.Vector3());
  center.y += size.y * 0.035; // leave room for the buttons on top
  const camera = new THREE.PerspectiveCamera(28, W() / H(), 0.02, 20);
  const fit = () => {
    camera.aspect = W() / H();
    const vFov = camera.fov * Math.PI / 180;
    const r = Math.max(size.y * 0.58, (size.x * 0.6) / camera.aspect);
    camera.position.set(center.x, center.y, center.z + r / Math.tan(vFov / 2));
    camera.updateProjectionMatrix();
  };
  fit();
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(center); controls.enableDamping = true; controls.screenSpacePanning = true;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  const d0 = camera.position.distanceTo(center);
  controls.minDistance = d0 * 0.12; controls.maxDistance = d0 * 1.4; controls.zoomSpeed = 1.1;
  controls.saveState();

  // Pins: one surface point per item, found by a ray from outside toward the item's right-side meshes.
  const ray = new THREE.Raycaster();
  const layer = document.createElement('div'); layer.className = 'anat-pins'; container.appendChild(layer);
  const pins = items.map((it) => {
    const meshes = it.mesh.flatMap((k) => byKey[k] || []);
    const right = meshes.filter((m) => m.userData.side !== 'L');
    const use = right.length ? right : meshes;
    const dir = DIRS[it.dir || it.side] || DIRS.f;
    let p;
    if (!use.length) { if (!it.at) return null; p = new THREE.Vector3(...it.at); }
    else {
      const b = new THREE.Box3(); use.forEach((m) => b.expandByObject(m));
      const c = b.getCenter(new THREE.Vector3());
      ray.set(c.clone().add(dir.clone().multiplyScalar(2)), dir.clone().negate());
      const hit = ray.intersectObjects(use, false)[0];
      p = hit ? hit.point : c;
    }
    const el = document.createElement('button');
    el.className = 'anat-pin'; el.type = 'button'; el.setAttribute('aria-label', it.label);
    el.innerHTML = `<i></i><span>${it.short}</span>`;
    el.addEventListener('click', (e) => { e.stopPropagation(); onPick(it.id); });
    layer.appendChild(el);
    return { it, p, dir, el, meshes };
  }).filter(Boolean);

  let mode = 'muscle', selected = null, showNames = false;
  const apply = () => {
    muscles.forEach((m) => { m.visible = mode === 'muscle'; m.material = selected && mode === 'muscle' ? dimMat : muscleMat; });
    bones.forEach((m) => { m.material = boneMat; });
    const sel = pins.find((x) => x.it.id === selected);
    if (sel) sel.meshes.forEach((m) => { m.material = m.userData.kind === 'm' ? hiMat : hiBone; });
    pins.forEach((x) => { x.el.hidden = x.it.layer !== mode; x.el.classList.toggle('on', x.it.id === selected); x.el.classList.toggle('named', showNames || x.it.id === selected); });
  };
  apply();

  // Tap on the body itself also picks the muscle/bone under the finger.
  const ptr = new THREE.Vector2(); let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(mode === 'muscle' ? [...muscles, ...bones] : bones, false)[0];
    if (!hit) return;
    const k = hit.object.userData.key;
    const pin = pins.find((x) => x.it.layer === mode && x.it.mesh.includes(k));
    if (pin) onPick(pin.it.id);
  });
  renderer.domElement.addEventListener('dblclick', () => controls.reset());

  const v = new THREE.Vector3(), toCam = new THREE.Vector3();
  const placePins = () => {
    const w = W(), h = H();
    for (const x of pins) {
      if (x.el.hidden) continue;
      toCam.copy(camera.position).sub(x.p);
      const facing = toCam.normalize().dot(x.dir) > 0.05;
      v.copy(x.p).project(camera);
      const sy = ((1 - v.y) / 2) * h;
      const off = !facing || v.z > 1 || Math.abs(v.x) > 1.05 || sy < 54 || sy > h - 6; // not under the top buttons
      x.el.style.opacity = off ? '0' : '1'; x.el.style.pointerEvents = off ? 'none' : 'auto';
      x.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    }
  };

  let raf = 0, visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.05 }); io.observe(container);
  const loop = () => { raf = requestAnimationFrame(loop); if (!visible) return; controls.update(); renderer.render(scene, camera); placePins(); };
  loop();
  const ro = new ResizeObserver(() => { renderer.setSize(W(), H()); fit(); controls.target.copy(center); }); ro.observe(container);

  // Smoothly turn to face a pin's side (front, back or the side) and zoom in a little.
  let anim = 0;
  const lookAt = (id, zoom = 0.55) => {
    const x = pins.find((p) => p.it.id === id); if (!x) return;
    const fromPos = camera.position.clone(), fromT = controls.target.clone();
    const toT = x.p.clone().lerp(center, 0.35);
    const dist = d0 * zoom;
    const toPos = toT.clone().add(x.dir.clone().add(new THREE.Vector3(0, 0.12, 0)).normalize().multiplyScalar(dist));
    const t0 = performance.now(); cancelAnimationFrame(anim);
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / 650), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      camera.position.lerpVectors(fromPos, toPos, e); controls.target.lerpVectors(fromT, toT, e);
      if (t < 1) anim = requestAnimationFrame(step);
    };
    step();
  };

  return {
    select(id, focus = true) { selected = id; apply(); if (id && focus) lookAt(id); },
    setMode(m) { mode = m; if (selected && !pins.find((x) => x.it.id === selected && x.it.layer === m)) selected = null; apply(); },
    setNames(on) { showNames = on; apply(); },
    view(side) { // 'f' | 'b' | 'reset'
      if (side === 'reset') { controls.reset(); return; }
      const fromPos = camera.position.clone(), fromT = controls.target.clone();
      const dist = d0; const toPos = center.clone().add(new THREE.Vector3(0, 0, side === 'b' ? -dist : dist));
      const t0 = performance.now(); cancelAnimationFrame(anim);
      const step = () => { const t = Math.min(1, (performance.now() - t0) / 650), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; camera.position.lerpVectors(fromPos, toPos, e); controls.target.lerpVectors(fromT, center, e); if (t < 1) anim = requestAnimationFrame(step); };
      step();
    },
    dispose() {
      cancelAnimationFrame(raf); cancelAnimationFrame(anim); io.disconnect(); ro.disconnect(); controls.dispose();
      [muscleMat, dimMat, boneMat, hiMat, hiBone].forEach((m) => m.dispose());
      scene.environment && scene.environment.dispose(); pmrem.dispose();
      layer.remove(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    },
  };
}
