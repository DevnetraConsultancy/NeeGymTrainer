import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

// "Pressure points": glowing dots on the muscles that do the work, plus live joint-angle labels
// (e.g. "Elbow 95°" / "Knee straight") so the user sees how bent each key joint should be.
// Muscle names match catalog.js (primary / secondary) and the 2D body map.

// [joint, local offset]. Offsets are in the joint's own frame, so the dot moves with the limb.
// 'L'/'R' in the joint name is filled per side; x offsets are mirrored for the right side.
const SPOTS = {
  chest: [['chest', [0.085, 0.12, 0.13]]],
  front_delts: [['Sh', [0.0, -0.02, 0.062]]],
  side_delts: [['Sh', [0.062, -0.03, 0.0]]],
  rear_delts: [['Sh', [0.0, -0.02, -0.062]]],
  traps: [['chest', [0.07, 0.2, -0.08]]],
  lats: [['chest', [0.15, 0.03, -0.07]]],
  lower_back: [['spine', [0.045, 0.06, -0.1]]],
  abs: [['spine', [0.04, 0.09, 0.11]]],
  obliques: [['spine', [0.12, 0.06, 0.04]]],
  biceps: [['Sh', [0.0, -0.16, 0.048]]],
  triceps: [['Sh', [0.0, -0.16, -0.048]]],
  forearms: [['El', [0.0, -0.08, 0.036]]],
  glutes: [['pelvis', [0.08, -0.03, -0.11]]],
  quads: [['Hip', [0.0, -0.2, 0.068]]],
  hamstrings: [['Hip', [0.0, -0.2, -0.068]]],
  adductors: [['Hip', [-0.06, -0.19, 0.02]]],
  calves: [['Knee', [0.0, -0.13, -0.075]]],
};
const LIMB = new Set(['Sh', 'El', 'Hip', 'Knee']);

// Joint-angle labels: [a, vertex, b] -> the angle at the vertex (180 = straight)
const ANGLES = {
  El: ['Sh', 'El', 'Hand'], Knee: ['Hip', 'Knee', 'Ank'], Hip: ['neck', 'Hip', 'Knee'], Sh: ['Hip', 'Sh', 'El'],
  Gap: ['lKnee', 'pelvis', 'rKnee'], // angle between the two thighs (inner / outer thigh machine)
};
const NAMES = {
  El: { en: 'Elbow', bn: 'কনুই' }, Knee: { en: 'Knee', bn: 'হাঁটু' }, Hip: { en: 'Hip', bn: 'কোমর' }, Sh: { en: 'Shoulder', bn: 'কাঁধ' }, Gap: { en: 'Thighs apart', bn: 'উরুর ফাঁক' },
};
const STRAIGHT = { en: 'straight', bn: 'সোজা' };
const ARC = 16, ARM = 0.3, RAD = 0.1; // arc points, guide length and arc radius (m)
const BN = '০১২৩৪৫৬৭৮৯';
const digits = (n, lang) => (lang === 'bn' ? String(n).replace(/[0-9]/g, (d) => BN[d]) : String(n));

function glowTexture() {
  // Solid orange core with a white ring and a soft halo, so it reads on light skin and dark machines.
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const halo = g.createRadialGradient(64, 64, 18, 64, 64, 64);
  halo.addColorStop(0, 'rgba(255,90,54,0.55)'); halo.addColorStop(1, 'rgba(255,90,54,0)');
  g.fillStyle = halo; g.fillRect(0, 0, 128, 128);
  g.beginPath(); g.arc(64, 64, 26, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
  g.beginPath(); g.arc(64, 64, 20, 0, Math.PI * 2); g.fillStyle = '#ff4a26'; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createOverlay({ scene, fig, container, spec, muscles, lang = 'en', labels = true }) {
  const J = fig.joints;
  const sides = spec.side ? [spec.side] : ['l', 'r'];
  const jointOf = (name, side) => (LIMB.has(name) || name === 'Hand' || name === 'Ank' ? J[side + name] : J[name]);

  // Pressure dots
  const tex = glowTexture();
  const dots = [];
  const add = (m, primary) => (SPOTS[m] || []).forEach(([jn, off]) => {
    ['l', 'r'].forEach((side) => {
      if (LIMB.has(jn) && !sides.includes(side)) return;
      const s = side === 'l' ? 1 : -1;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      const sp = new THREE.Sprite(mat); sp.renderOrder = 5;
      const out = new THREE.Vector3(off[0], 0, off[2]).normalize().multiplyScalar(0.025);
      sp.position.set((off[0] + out.x) * s, off[1], off[2] + out.z);
      jointOf(jn, side).add(sp);
      dots.push({ sp, primary, seed: Math.random() * 6 });
    });
  });
  (muscles?.primary || []).forEach((m) => add(m, true));
  (muscles?.secondary || []).forEach((m) => add(m, false));

  // Joint-angle labels
  let css = null; const tags = []; const mats = [];
  const cues = labels ? (spec.cues || []) : [];
  if (cues.length) {
    css = new CSS2DRenderer();
    css.setSize(container.clientWidth || 320, container.clientHeight || 320);
    Object.assign(css.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    container.appendChild(css.domElement);
    const side = spec.cueSide || (spec.cam === 'side' ? 'r' : 'l');
    // Guide color = the app accent (reads on the white mannequin and on the dark stage)
    const guide = (getComputedStyle(container).getPropertyValue('--accent') || '').trim() || '#ff5a36';
    cues.forEach((c) => {
      const [jn, ideal] = Array.isArray(c) ? c : [c];
      const el = document.createElement('div'); el.className = 'joint-tag';
      const [a, , b] = ANGLES[jn]; const fixed = jn === 'Gap'; const jo = (n) => (fixed ? J[n] : jointOf(n, side));
      const o = new CSS2DObject(el); o.center.set(-0.15, 1.15); (fixed ? J.pelvis : jointOf(jn, side)).add(o);
      // Dotted guide: a dashed line along both bones of the angle and an arc at the joint
      const line = (n, color, width, dash) => {
        const g = new LineGeometry(); g.setPositions(new Array(n * 3).fill(0));
        const m = new LineMaterial({ color, linewidth: width, dashed: true, dashSize: dash, gapSize: dash * 0.7, depthTest: false, transparent: true });
        m.resolution.set(container.clientWidth || 320, container.clientHeight || 320); mats.push(m);
        const l = new Line2(g, m); l.renderOrder = 7; l.frustumCulled = false; scene.add(l); return l;
      };
      tags.push({ el, jn, ideal, a: jo(a), v: fixed ? J.pelvis : jointOf(jn, side), b: jo(b), last: '', arms: line(3, guide, 3, 0.035), arc: line(ARC, guide, 3.5, 0.02) });
    });
  }
  const va = new THREE.Vector3(), vv = new THREE.Vector3(), vb = new THREE.Vector3(), tmp = new THREE.Vector3();
  const q = new THREE.Quaternion(), qk = new THREE.Quaternion();

  return {
    // ph = effort 0..1, sec = time
    update(ph, sec) {
      dots.forEach(({ sp, primary, seed }) => {
        const pulse = 0.5 + 0.5 * Math.sin(sec * 4 + seed);
        const k = (primary ? 0.7 : 0.45) + (primary ? 0.3 : 0.25) * ph;
        const size = (primary ? 0.17 : 0.1) * (0.8 + 0.35 * ph + 0.1 * pulse);
        sp.scale.set(size, size, 1); sp.material.opacity = k;
      });
      tags.forEach((t) => {
        t.a.getWorldPosition(va); t.v.getWorldPosition(vv); t.b.getWorldPosition(vb);
        const da = va.sub(vv).normalize(), db = vb.sub(vv).normalize();
        const deg = Math.round(da.angleTo(db) * 180 / Math.PI / 5) * 5;
        t.arms.geometry.setPositions([vv.x + da.x * ARM, vv.y + da.y * ARM, vv.z + da.z * ARM, vv.x, vv.y, vv.z, vv.x + db.x * ARM, vv.y + db.y * ARM, vv.z + db.z * ARM]);
        t.arms.computeLineDistances();
        q.setFromUnitVectors(da, db); const pc = [];
        for (let k = 0; k < ARC; k++) { qk.identity().slerp(q, k / (ARC - 1)); tmp.copy(da).applyQuaternion(qk).multiplyScalar(RAD).add(vv); pc.push(tmp.x, tmp.y, tmp.z); }
        t.arc.geometry.setPositions(pc); t.arc.computeLineDistances(); t.arc.visible = deg < 170;
        const txt = deg >= 165 ? `${NAMES[t.jn][lang] || NAMES[t.jn].en} ${STRAIGHT[lang] || STRAIGHT.en}` : `${NAMES[t.jn][lang] || NAMES[t.jn].en} ${digits(deg, lang)}°`;
        if (txt !== t.last) { t.el.textContent = txt; t.last = txt; }
      });
    },
    render(camera) { css && css.render(scene, camera); },
    resize(w, h) { css && css.setSize(w, h); mats.forEach((m) => m.resolution.set(w, h)); },
    dispose() { tex.dispose(); dots.forEach(({ sp }) => sp.material.dispose()); tags.forEach((t) => [t.arms, t.arc].forEach((l) => { scene.remove(l); l.geometry.dispose(); l.material.dispose(); })); css && css.domElement.remove(); },
  };
}
