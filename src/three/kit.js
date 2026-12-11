import * as THREE from 'three';

// Flat "vector" machine parts: unlit fills + crisp outlines.
export function makeKit(theme = 'dark') {
  const C = theme === 'dark'
    ? { frame: '#e9ecf1', frame2: '#c9ced6', pad: '#2a2e36', metal: '#9aa3ae', plate: '#1d2026', accent: '#ff5a36', line: '#0d0f12', cable: '#c7cdd5' }
    : { frame: '#f4f6f9', frame2: '#d5dae2', pad: '#2a2e36', metal: '#8f98a3', plate: '#22262d', accent: '#ff5a36', line: '#5b6370', cable: '#7b8491' };
  const mats = {};
  const mat = (c) => (mats[c] ||= new THREE.MeshBasicMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  const lineMat = new THREE.LineBasicMaterial({ color: C.line, transparent: true, opacity: 0.85 });
  const outline = (mesh, angle = 25) => { mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, angle), lineMat)); return mesh; };

  const box = (w, h, d, color = C.frame) => outline(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)));
  const cyl = (r, len, color = C.metal, seg = 20) => outline(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat(color)), 40);
  const disc = (r, t, color = C.plate) => outline(new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, 36), mat(color)), 40);

  // A beam between two points
  const beam = (a, b, t = 0.06, color = C.frame) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const m = box(t, len, t, color);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return m;
  };
  const at = (obj, x, y, z, rx = 0, ry = 0, rz = 0) => { obj.position.set(x, y, z); obj.rotation.set(rx, ry, rz); return obj; };

  const dumbbell = (len = 0.32) => {
    const g = new THREE.Group();
    g.add(cyl(0.014, len, C.metal));
    [-1, 1].forEach((s) => { const p = disc(0.055, 0.07, C.plate); p.position.y = s * (len / 2 - 0.035); g.add(p); });
    return g;
  };
  const stack = (h = 0.6) => {
    const g = new THREE.Group();
    const n = 10;
    for (let i = 0; i < n; i++) { const b = box(0.22, h / n - 0.006, 0.12, i === n - 1 ? C.accent : C.plate); b.position.y = i * (h / n); g.add(b); }
    return g;
  };
  // Dynamic cable between a fixed point and a moving point
  const cable = (scene) => {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: C.cable }));
    scene.add(l);
    return (a, b) => { geo.setFromPoints([a, b]); };
  };
  return { C, box, cyl, disc, beam, at, dumbbell, stack, cable, mat };
}
