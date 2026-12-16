import * as THREE from 'three';

// Each exercise animation: two key poses (A = start, B = end of the effort) or a cyclic pose function,
// the segments that glow, an anchor that keeps hands/feet planted, and a flat vector machine.
// cues: joints that get a live angle label (El, Knee, Hip, Sh). side: 'l'|'r' when only one arm/leg works.
const S = 90; // yaw: face +X (side view)
const sitArms = { lSh: [10, 12, 0], lEl: 20 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);

// 2-bone leg IK in the sagittal plane. Returns [hipFlex, kneeFlex]; a forward body pitch swings the legs back, so it is added.
export function legIK(hip, target, pitch = 0, a = 0.43, b = 0.41 + 0.02) {
  const fwd = target.x - hip.x, up = target.y - hip.y;
  let d = Math.hypot(fwd, up); d = Math.min(d, a + b - 0.001);
  const knee = 180 - Math.acos((a * a + b * b - d * d) / (2 * a * b)) * 180 / Math.PI;
  const alpha = Math.acos((a * a + d * d - b * b) / (2 * a * d)) * 180 / Math.PI;
  const phi = Math.atan2(fwd, -up) * 180 / Math.PI;
  return [phi + alpha + pitch, knee];
}

// Inner / outer thigh machine (Jerai JPL-506 combo): seat, back pad, side handles and knee pads that swing with the thighs.
// dir 1 = pads on the inside of the knees (adduction), -1 = outside (abduction).
function hipMachine(k, scene, dir) {
  const g = new THREE.Group();
  g.add(k.at(k.box(0.9, 0.06, 1.1, k.C.frame2), 0, 0.03, 0.05));
  g.add(k.at(k.box(0.46, 0.07, 0.44, k.C.pad), 0, 0.43, 0.02));
  g.add(k.at(k.box(0.36, 0.7, 0.08, k.C.pad), 0, 0.88, -0.24, -0.17));
  g.add(k.beam([0, 0.04, 0], [0, 0.4, 0], 0.08)); g.add(k.beam([0, 0.04, -0.3], [0, 0.55, -0.3], 0.07));
  const st = k.stack(0.6); st.position.set(0, 0.12, -0.55); g.add(st);
  [-1, 1].forEach((s) => g.add(k.beam([0.27 * s, 0.42, -0.1], [0.27 * s, 0.42, 0.12], 0.04, k.C.metal)));
  scene.add(g);
  const pads = [0, 1].map(() => { const p = k.box(0.06, 0.2, 0.14, k.C.pad); scene.add(p); return p; });
  return (fig) => {
    [fig.joints.lKnee, fig.joints.rKnee].forEach((j, i) => {
      const kn = fig.world(j); const side = Math.sign(kn.x) || (i ? -1 : 1);
      pads[i].position.set(kn.x - side * dir * 0.08, kn.y - 0.02, kn.z - 0.12);
    });
  };
}

// Jerai JPL-509 seated leg curl / extension combo, built from the owner's photo p18:
// long flat seat, back pad leaning back, weight stack in a white arch frame BEHIND the back pad, a big white
// round cam beside the knee on the user's left, one lever from the cam to a long ankle roller across both legs,
// and a second arm from the cam to a long thigh roller. Curved hand grips under the front of the seat.
// Extension: ankle roller on the front of the lower shins, thigh roller parked up and forward (as in the photo).
// Curl: ankle roller behind the lower legs just above the heels, thigh roller pressed on the thighs just above
// the knees (ACE / NSCA: knee in line with the cam).
function legMachine(k, scene, mode) {
  const g = new THREE.Group();
  g.add(k.at(k.box(0.66, 0.09, 0.48, k.C.pad), 0.06, 0.55, 0));                 // seat
  g.add(k.at(k.box(0.09, 0.72, 0.44, k.C.pad), -0.3, 0.96, 0, 0, 0, 0.2));        // back pad, leaning back
  g.add(k.beam([-0.2, 0.05, 0], [0.0, 0.5, 0], 0.08)); g.add(k.beam([0.25, 0.05, 0], [0.18, 0.5, 0], 0.07));
  g.add(k.at(k.box(1.35, 0.05, 0.62, k.C.frame2), -0.15, 0.025, 0));             // base
  const st = k.stack(0.6); st.position.set(-0.68, 0.12, 0); g.add(st);           // stack behind the back pad
  [-1, 1].forEach((s) => g.add(k.beam([-0.68, 0.05, 0.2 * s], [-0.68, 1.35, 0.2 * s], 0.07)));
  g.add(k.beam([-0.68, 1.35, -0.2], [-0.68, 1.35, 0.2], 0.08));
  [-1, 1].forEach((s) => { const pl = k.disc(0.07, 0.05, k.C.frame2); pl.rotation.x = Math.PI / 2; pl.position.set(-0.68, 1.42, 0.13 * s); g.add(pl); });
  [-1, 1].forEach((s) => g.add(k.beam([0.3, 0.5, 0.27 * s], [0.36, 0.34, 0.27 * s], 0.035, k.C.pad)));   // hand grips
  const Z = -0.34;  // cam on the far side so the legs stay in view
  g.add(k.beam([0.18, 0.5, -0.24], [0.3, 0.6, Z], 0.06));                         // frame arm out to the cam
  scene.add(g);
  const cam = k.disc(0.2, 0.04, k.C.frame); cam.rotation.x = Math.PI / 2; scene.add(cam);
  const hub = k.disc(0.04, 0.06, k.C.metal); hub.rotation.x = Math.PI / 2; scene.add(hub);
  const lever = k.box(0.06, 1, 0.05, k.C.frame); scene.add(lever);
  const roller = k.cyl(0.06, 0.5, k.C.pad); roller.rotation.x = Math.PI / 2; scene.add(roller);
  const tArm = k.box(0.06, 1, 0.05, k.C.frame); scene.add(tArm);
  const tRoll = k.cyl(0.06, 0.46, k.C.pad); tRoll.rotation.x = Math.PI / 2; scene.add(tRoll);
  const Y = V(0, 1, 0);
  const arm = (box, from, to) => { const d = to.clone().sub(from); box.position.copy(from).add(to).multiplyScalar(0.5); box.scale.y = d.length(); box.quaternion.setFromUnitVectors(Y, d.normalize()); };
  return (fig) => {
    const kn = mid(fig.world(fig.joints.lKnee), fig.world(fig.joints.rKnee));
    const an = mid(fig.world(fig.joints.lAnk), fig.world(fig.joints.rAnk));
    const hp = mid(fig.world(fig.joints.lHip), fig.world(fig.joints.rHip));
    const d = an.clone().sub(kn); const L = d.length(); d.normalize();
    const back = V(d.y, -d.x, 0);
    const side = mode === 'curl' ? back : back.clone().negate();
    const r = kn.clone().add(d.clone().multiplyScalar(L - 0.06)).add(side.multiplyScalar(0.095)); r.z = 0;
    roller.position.copy(r);
    const c = V(kn.x, kn.y, Z); cam.position.copy(c); hub.position.copy(c).setZ(Z - 0.03);
    arm(lever, c, V(r.x, r.y, Z));
    let t;
    if (mode === 'curl') { const td = kn.clone().sub(hp).normalize(); t = hp.clone().lerp(kn, 0.8).add(V(-td.y, td.x, 0).multiplyScalar(0.1)); }
    else t = V(kn.x + 0.32, kn.y + 0.36, 0); // parked up and forward
    t.z = 0; tRoll.position.copy(t); arm(tArm, c, V(t.x, t.y, Z));
  };
}

// A flat pad between two side-view points (x,y), top surface on the line, thickness th, width w (z).
function padXY(k, a, b, th = 0.08, w = 0.5, z = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
  const m = k.box(len, th, w, k.C.pad);
  m.position.set((a[0] + b[0]) / 2 + Math.sin(ang) * th / 2, (a[1] + b[1]) / 2 - Math.cos(ang) * th / 2, z); m.rotation.z = ang;
  return m;
}

// Jerai Prone Leg Curl (sticker "PRONE LEG CURL"): a bench with a hump at the hips (chest pad sloping down to the
// head, thigh pad sloping down to the knees), hand grips under the front, the weight stack under the middle with a
// tall frame and top pulley behind, a small cam at the knee and one lever to an ankle roller on the BACK of the
// lower legs just above the heels. Start: legs nearly straight. Finish: heels curled up toward the hips.
function proneCurl(k, scene) {
  const g = new THREE.Group();
  g.add(padXY(k, [0.56, 0.72], [0.0, 0.84], 0.08, 0.42));      // chest pad
  g.add(padXY(k, [0.0, 0.84], [-0.4, 0.8], 0.08, 0.42));       // thigh pad
  g.add(k.at(k.box(1.3, 0.05, 0.6, k.C.frame2), 0.02, 0.025, -0.05));  // base
  g.add(k.beam([0.45, 0.05, 0], [0.38, 0.64, 0], 0.08)); g.add(k.beam([-0.3, 0.05, 0], [-0.22, 0.72, 0], 0.08));
  g.add(k.beam([0.42, 0.66, 0], [-0.26, 0.74, 0], 0.07));
  const st = k.stack(0.55); st.position.set(0.05, 0.08, -0.36); g.add(st);   // stack under the middle, behind
  [-1, 1].forEach((s) => g.add(k.beam([0.05 + 0.17 * s, 0.05, -0.36], [0.05 + 0.17 * s, 1.45, -0.36], 0.06)));
  g.add(k.beam([-0.15, 1.45, -0.36], [0.25, 1.45, -0.36], 0.07));
  const pl = k.disc(0.07, 0.05, k.C.frame2); pl.rotation.x = Math.PI / 2; pl.position.set(0.05, 1.38, -0.33); g.add(pl);
  // hand grips under the front of the chest pad
  g.add(k.beam([0.5, 0.66, 0], [0.62, 0.5, 0], 0.05));
  [-1, 1].forEach((s) => g.add(k.beam([0.62, 0.5, 0.06 * s], [0.62, 0.5, 0.3 * s], 0.035, k.C.pad)));
  const Z = 0.27;
  g.add(k.beam([-0.22, 0.72, 0.2], [-0.47, 0.86, Z], 0.05));    // frame arm out to the knee pivot
  scene.add(g);
  const cam = k.disc(0.07, 0.04, k.C.frame); cam.rotation.x = Math.PI / 2; scene.add(cam);
  const hub = k.disc(0.025, 0.06, k.C.metal); hub.rotation.x = Math.PI / 2; scene.add(hub);
  const lever = k.box(0.05, 1, 0.04, k.C.frame); scene.add(lever);
  const roller = k.cyl(0.055, 0.46, k.C.pad); roller.rotation.x = Math.PI / 2; scene.add(roller);
  const Y = V(0, 1, 0);
  const arm = (box, from, to) => { const d = to.clone().sub(from); box.position.copy(from).add(to).multiplyScalar(0.5); box.scale.y = d.length(); box.quaternion.setFromUnitVectors(Y, d.normalize()); };
  return (fig) => {
    const kn = mid(fig.world(fig.joints.lKnee), fig.world(fig.joints.rKnee));
    const an = mid(fig.world(fig.joints.lAnk), fig.world(fig.joints.rAnk));
    const d = an.clone().sub(kn); const L = d.length(); d.normalize();
    // back of the lower leg: the side facing up / toward the head when prone
    let back = V(-d.y, d.x, 0); if (back.y < 0 && Math.abs(back.y) > Math.abs(back.x) * 0.3) back.negate();
    if (d.x > -0.2 && back.x < 0) back = V(d.y, -d.x, 0);
    const r = kn.clone().add(d.clone().multiplyScalar(L - 0.07)).add(back.multiplyScalar(0.085)); r.z = 0;
    roller.position.copy(r);
    const c = V(kn.x, kn.y, Z); cam.position.copy(c); hub.position.copy(c).setZ(Z + 0.03);
    arm(lever, c, V(r.x, r.y, Z));
  };
}

// Jerai JPMP-701 functional training tower (photos p14, p03, p08): one dark centre tower holding two weight
// stacks, white side rails, and two swivel arms hinged near the top; each arm has a pulley at its tip that is set
// high, low or at chest height. f = direction from the tower to the user (xz), pts = pulley points in use.
function ftTower(k, scene, f, pts) {
  const lat = V(-f.z, 0, f.x);
  const c = pts.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / pts.length); c.y = 0;
  c.sub(f.clone().multiplyScalar(0.32)); if (pts.length === 1) c.sub(lat.clone().multiplyScalar(0.32));
  const g = new THREE.Group(); g.position.copy(c); g.rotation.y = Math.atan2(-f.z, f.x);
  g.add(k.at(k.box(0.34, 2.15, 0.5, k.C.plate), -0.04, 1.08, 0));
  [-1, 1].forEach((s) => g.add(k.at(k.box(0.08, 2.2, 0.06, k.C.frame), 0.08, 1.1, 0.29 * s)));
  g.add(k.at(k.box(0.5, 0.06, 0.8, k.C.frame2), 0, 0.03, 0));
  g.add(k.at(k.box(0.3, 0.08, 0.66, k.C.frame), 0.02, 2.2, 0));
  scene.add(g);
  const hinge = (s) => c.clone().add(lat.clone().multiplyScalar(0.32 * s)).add(f.clone().multiplyScalar(0.12)).setY(1.75);
  const used = new Set();
  pts.forEach((p) => {
    const s = pts.length === 1 ? 1 : Math.sign(p.clone().sub(c).dot(lat)) || 1; used.add(s);
    const h = hinge(s); scene.add(k.beam([h.x, h.y, h.z], [p.x, p.y, p.z], 0.07));
    const d = k.disc(0.06, 0.04, k.C.frame2); d.position.copy(p); d.rotation.x = Math.PI / 2; d.rotation.z = Math.atan2(f.x, f.z); scene.add(d);
  });
  [-1, 1].filter((s) => !used.has(s)).forEach((s) => { const h = hinge(s), e = h.clone().add(lat.clone().multiplyScalar(0.12 * s)).add(f.clone().multiplyScalar(0.25)).setY(0.75); scene.add(k.beam([h.x, h.y, h.z], [e.x, e.y, e.z], 0.07)); });
}

// A bar between two moving points (lever arms, belts, chains). Returns set(a, b).
function rod(k, scene, t = 0.06, color) {
  const b = k.box(t, 1, t, color || k.C.frame); scene.add(b); const Y = V(0, 1, 0);
  return (a, c) => { const d = c.clone().sub(a); const len = Math.max(d.length(), 0.01); b.position.copy(a).add(c).multiplyScalar(0.5); b.scale.set(1, len, 1); b.quaternion.setFromUnitVectors(Y, d.normalize()); };
}
// Plate-loaded iso-lateral levers: each hand holds a handle on a lever that turns about pivot P[side]; a plate sits
// on the lever at fraction f from the pivot.
function isoLevers(k, scene, P, f = 0.35) {
  const rs = P.map(() => rod(k, scene, 0.065));
  const ws = P.map(() => { const w = k.disc(0.2, 0.05); w.rotation.x = Math.PI / 2; scene.add(w); return w; });
  const hs = P.map(() => { const h = k.cyl(0.022, 0.16, k.C.pad); h.rotation.x = Math.PI / 2; scene.add(h); return h; });
  return (fig) => [fig.joints.lHand, fig.joints.rHand].forEach((j) => {
    const h = fig.world(j); const i = h.z > 0 ? 1 : 0; const p = P[i];
    rs[i](p, h); hs[i].position.copy(h); ws[i].position.copy(p.clone().lerp(h, f)).add(V(0, 0, 0.1 * Math.sign(p.z)));
  });
}
// Smith machine frame (Jerai sticker): two guide rods each side, top beam, base; the bar runs straight up and down.
function smithFrame(k, g) {
  g.add(k.at(k.box(1.1, 0.05, 1.6, k.C.frame2), 0, 0.025, 0));
  [-1, 1].forEach((s) => { g.add(k.beam([-0.15, 0.05, 0.7 * s], [-0.15, 2.2, 0.7 * s], 0.08)); g.add(k.beam([0.2, 0.05, 0.7 * s], [0.2, 2.2, 0.7 * s], 0.08)); });
  g.add(k.beam([-0.15, 2.2, -0.74], [-0.15, 2.2, 0.74], 0.08)); g.add(k.beam([0.2, 2.2, -0.74], [0.2, 2.2, 0.74], 0.08));
}
// Barbell on the upper back that follows the neck (squats). Returns update(fig).
function backBar(k, scene, len = 1.5, guided = false) {
  const bar = k.cyl(0.018, len, k.C.metal); bar.rotation.x = Math.PI / 2; scene.add(bar);
  const pl = [-1, 1].map((s) => { const d = k.disc(0.2, 0.05); d.rotation.x = Math.PI / 2; scene.add(d); return [d, s]; });
  let x0 = null;
  return (fig) => { const n = fig.world(fig.joints.neck), c = fig.world(fig.joints.chest); const x = n.x - 0.07 - (n.x - c.x) * 0.2;
    if (x0 === null) x0 = x; const bx = guided ? x0 : x; bar.position.set(bx, n.y - 0.04, 0); pl.forEach(([d, s]) => d.position.set(bx, n.y - 0.04, (len / 2 - 0.12) * s)); };
}

// Functional trainer, standing hip move with an ankle strap on the left leg. side 1 = tower on the left (+x, inner
// thigh pull), -1 = tower on the right (outer thigh, the cable crosses in front of the standing leg).
function cableLeg(k, scene, side) {
  const p = V(0.75 * side, 0.12, 0.05);
  ftTower(k, scene, V(-side, 0, 0), [p]);
  const line = k.cable(scene); const cuff = k.box(0.1, 0.06, 0.1, k.C.pad); scene.add(cuff);
  return (fig) => { const a = fig.world(fig.joints.lAnk).add(V(0, 0.04, 0)); cuff.position.copy(a); line(p, a); };
}

// Functional trainer rig: tower + cables to the hands. f = direction from the tower to the user (xz). pts = pulleys.
// how: 'pair' (each hand to its nearest pulley, D-handles), 'bar' (short bar at the hands' midpoint), 'rope' (rope ends
// in each hand), 'grip' (both hands on one handle), 'r' / 'l' (one hand only).
function ftRig(k, scene, f, pts, how = 'pair') {
  ftTower(k, scene, f, pts);
  const lines = pts.map(() => k.cable(scene));
  const hs = [0, 1].map(() => { const h = k.cyl(0.02, 0.13, k.C.pad); scene.add(h); return h; });
  const bar = k.cyl(0.015, 0.46, k.C.metal); bar.rotation.x = Math.PI / 2; bar.visible = how === 'bar'; scene.add(bar);
  if (!['pair', 'cross', 'rope'].includes(how)) hs[1].visible = false;
  return (fig) => {
    const a = fig.world(fig.joints.lHand), b = fig.world(fig.joints.rHand), m = mid(a, b);
    if (how === 'pair' || how === 'cross') {
      const far = how === 'cross' ? -1 : 1; // cross: each hand holds the cable from the far side
      [a, b].forEach((h, i) => { hs[i].position.copy(h); const p = pts.reduce((best, q) => (far * (q.distanceTo(h) - best.distanceTo(h)) < 0 ? q : best), pts[0]); lines[i](p, h); });
    } else if (how === 'bar') { bar.position.copy(m).add(V(0, -0.03, 0)); hs[0].visible = false; lines[0](pts[0], bar.position); }
    else if (how === 'rope') { hs[0].position.copy(a); hs[1].position.copy(b); lines[0](pts[0], m.clone().add(V(0, 0.07, 0))); }
    else { const h = how === 'r' ? b : how === 'l' ? a : m; hs[0].position.copy(h); lines[0](pts[0], h); }
  };
}
// Two arms swung out to the sides behind a user facing +Z (yaw 0); pulleys at height y.
const ftPair = (k, scene, y, how = 'pair', back = -0.3, w = 0.8) => ftRig(k, scene, V(0, 0, 1), [V(w, y, back), V(-w, y, back)], how);

// Flat bench along x (seat top at y 0.49), as on the Olympic flat bench / dumbbell bench.
function flatBench(k, g, x = -0.25, len = 1.2) {
  g.add(k.at(k.box(len, 0.08, 0.3, k.C.pad), x, 0.45, 0));
  g.add(k.beam([x - len / 2 + 0.15, 0.02, 0], [x - len / 2 + 0.15, 0.41, 0], 0.07)); g.add(k.beam([x + len / 2 - 0.15, 0.02, 0], [x + len / 2 - 0.15, 0.41, 0], 0.07));
}
// Barbell held in both hands (centre between the hands). len = bar length, r = plate radius (0 = no plates), guided = Smith.
function handBar(k, scene, len = 1.9, r = 0.2, guided = false) {
  const bar = k.cyl(0.016, len, k.C.metal); bar.rotation.x = Math.PI / 2; scene.add(bar);
  const pl = r ? [-1, 1].map((s) => { const d = k.disc(r, 0.05); d.rotation.x = Math.PI / 2; scene.add(d); return [d, s]; }) : [];
  let x0 = null;
  return (fig) => { const h = mid(fig.world(fig.joints.lHand), fig.world(fig.joints.rHand)); if (x0 === null) x0 = h.x; const x = guided ? x0 : h.x;
    bar.position.set(x, h.y, 0); pl.forEach(([d, s]) => d.position.set(x, h.y, (len / 2 - 0.16) * s)); };
}
// Dumbbells in the hands. turn: 'x' handle points across the body (side views), 'z' handle points front to back.
function handDbs(k, scene, turn = 'x', which = [0, 1], size = 0.26) {
  const ds = which.map(() => { const d = k.dumbbell(size); if (turn === 'x') d.rotation.x = Math.PI / 2; else d.rotation.z = Math.PI / 2; scene.add(d); return d; });
  return (fig) => which.forEach((w, i) => ds[i].position.copy(fig.world(w ? fig.joints.rHand : fig.joints.lHand)));
}
// Half rack (Jerai sticker 444): two tall uprights at the back, two short ones in front, safety bars, J-hooks.
function halfRack(k, g) {
  g.add(k.at(k.box(1.3, 0.05, 1.6, k.C.frame2), -0.1, 0.025, 0));
  [-1, 1].forEach((s) => { g.add(k.beam([-0.45, 0.05, 0.62 * s], [-0.45, 2.15, 0.62 * s], 0.08)); g.add(k.beam([0.25, 0.05, 0.62 * s], [0.25, 1.75, 0.62 * s], 0.08));
    g.add(k.beam([-0.45, 0.55, 0.62 * s], [0.45, 0.55, 0.62 * s], 0.05, k.C.metal)); g.add(k.at(k.box(0.12, 0.05, 0.06, k.C.metal), 0.3, 1.42, 0.62 * s)); });
  g.add(k.beam([-0.45, 2.15, -0.66], [-0.45, 2.15, 0.66], 0.08));
}
const sceneWith = (k, scene, ...fns) => { const g = new THREE.Group(); fns.forEach((f) => f(k, g)); scene.add(g); return g; };
const both = (...fs) => (fig, ph) => fs.forEach((f) => f && f(fig, ph));
// Shrug: the mannequin has no shoulder-blade joint, so both shoulders are lifted ~4 cm at the top of the move.
function shrugLift(fig) { const sh = [fig.joints.lSh, fig.joints.rSh]; const y0 = sh.map((j) => j.position.y);
  return (f, ph) => { sh.forEach((j, i) => { j.position.y = y0[i] + 0.04 * (ph || 0); }); f.root.updateMatrixWorld(true); }; }

export const ANIMS = {
  // ---- Jerai stickers, batch 2+ (plate-loaded presses, racks, new machines). Key angles: ACE / NSCA.
  smith_squat: {
    // Jerai Smith Machine sticker: bar on the upper back, feet a little in front of the bar, squat until the thighs
    // are about parallel, chest up, knees over the toes; stand up without locking the knees (NSCA).
    cam: 'front3', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.99, 0], lKnee: 4, lSh: [-10, 62], lEl: 118 },
    B: { yaw: S, pos: [0, 0.55, 0], pitch: 26, spine: 4, neck: -22, lHip: [92, 14], lKnee: 112, lAnk: 38, lSh: [-10, 62], lEl: 118 },
    build: (k, scene) => { const g = new THREE.Group(); smithFrame(k, g); scene.add(g); return backBar(k, scene, 1.5); },
  },
  bb_back_squat: {
    // Jerai Half Rack sticker: barbell back squat inside the rack, safety bars set just below the bottom position.
    // Same technique as the Smith squat but the bar is free, so it stays over the middle of the foot (NSCA).
    cam: 'front3', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis', 'back'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.99, 0], lKnee: 4, lSh: [-10, 62], lEl: 118 },
    B: { yaw: S, pos: [0, 0.55, 0], pitch: 26, spine: 4, neck: -22, lHip: [92, 14], lKnee: 112, lAnk: 38, lSh: [-10, 62], lEl: 118 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.3, 0.05, 1.6, k.C.frame2), -0.1, 0.025, 0));
      [-1, 1].forEach((s) => { g.add(k.beam([-0.45, 0.05, 0.62 * s], [-0.45, 2.15, 0.62 * s], 0.08)); g.add(k.beam([0.25, 0.05, 0.62 * s], [0.25, 1.75, 0.62 * s], 0.08));
        g.add(k.beam([-0.45, 0.55, 0.62 * s], [0.45, 0.55, 0.62 * s], 0.05, k.C.metal));                 // safety bars
        g.add(k.at(k.box(0.12, 0.05, 0.06, k.C.metal), 0.3, 1.42, 0.62 * s)); });                         // J-hooks
      g.add(k.beam([-0.45, 2.15, -0.66], [-0.45, 2.15, 0.66], 0.08));
      scene.add(g); return backBar(k, scene, 1.8);
    },
  },
  belt_squat: {
    // Jerai Belt Squat sticker: stand on the platform, belt round the hips hooked to the lever under you, hands on the
    // front handle. Squat straight down, chest up, to thighs about parallel; the spine carries no load (NSCA).
    cam: 'side', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis'], anchor: 'feet',
    A: { yaw: S, pos: [0, 1.17, 0], lKnee: 4, lSh: [40, 12], lEl: 40 },
    B: { yaw: S, pos: [0, 0.76, 0], pitch: 14, neck: -12, lHip: [88, 14], lKnee: 108, lAnk: 32, lSh: [62, 12], lEl: 20 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.7, 0.05, 0.9, k.C.frame2), 0.1, 0.025, 0));
      [-1, 1].forEach((s) => g.add(k.at(k.box(0.5, 0.12, 0.34, k.C.pad), 0, 0.12, 0.2 * s)));          // split platform
      g.add(k.beam([0.75, 0.05, 0], [0.45, 1.0, 0], 0.08)); g.add(k.beam([0.42, 1.0, -0.3], [0.42, 1.0, 0.3], 0.05, k.C.pad));  // front handle
      g.add(k.beam([-0.7, 0.05, 0], [-0.7, 0.3, 0], 0.08));
      scene.add(g);
      const P = V(-0.7, 0.3, 0), lever = rod(k, scene, 0.08), chain = rod(k, scene, 0.02, k.C.metal);
      const w = k.disc(0.2, 0.05); w.rotation.x = Math.PI / 2; scene.add(w);
      return (fig) => { const h = fig.world(fig.joints.pelvis); const e = V(h.x, 0.24 + (h.y - 0.9) * 0.25, 0);
        lever(P, e); chain(V(h.x, h.y - 0.08, 0), e); w.position.copy(e).add(V(0.05, 0, -0.42)); };
    },
  },
  hip_thrust: {
    // Jerai Hip Thrust sticker: upper back on the pad, pad of the lever across the hips, feet flat. Drive the hips up
    // until the body is a straight line knees-to-shoulders with shins vertical (~90 deg knee), squeeze, lower under
    // control (ACE). Sticker: 50 lb (22.7 kg) starting resistance.
    cam: 'side', cues: ['Hip', 'Knee'], active: ['pelvis', 'thigh'],
    A: { yaw: S, pos: [-0.134, 0.305, 0], pitch: -62, neck: 20, lHip: [58.9, 8], lKnee: 101.2, lAnk: 0, lSh: [20, 40], lEl: 120 },
    B: { yaw: S, pos: [-0.085, 0.5, 0], pitch: -90, neck: 35, lHip: [3.9, 8], lKnee: 89.7, lAnk: 0, lSh: [20, 40], lEl: 120 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.8, 0.05, 0.9, k.C.frame2), 0.0, 0.025, 0));
      g.add(k.at(k.box(0.16, 0.1, 0.5, k.C.pad), -0.56, 0.4, 0));                                        // back pad
      g.add(k.beam([-0.6, 0.05, 0], [-0.6, 0.35, 0], 0.08));
      g.add(k.at(k.box(0.36, 0.04, 0.5, k.C.pad), 0.45, 0.07, 0));                                       // foot plate
      [-1, 1].forEach((s) => g.add(k.beam([-0.75, 0.05, 0.36 * s], [-0.75, 0.55, 0.36 * s], 0.07)));
      scene.add(g);
      const P = [-1, 1].map((s) => V(-0.75, 0.55, 0.36 * s)), arms = P.map(() => rod(k, scene, 0.06));
      const pad = k.cyl(0.07, 0.5, k.C.pad); pad.rotation.x = Math.PI / 2; scene.add(pad);
      const w = k.disc(0.22, 0.05); w.rotation.x = Math.PI / 2; scene.add(w);
      return (fig) => { const h = fig.world(fig.joints.pelvis).add(V(0.04, 0.13, 0)); h.z = 0; pad.position.copy(h);
        P.forEach((p, i) => arms[i](p, V(h.x, h.y, p.z))); w.position.copy(P[0].clone().lerp(V(h.x, h.y, -0.36), 0.75)).setZ(-0.46); };
    },
  },
  shoulder_press: {
    // Jerai Isolateral Shoulder Press sticker (plate loaded): sit tall, back on the pad, handles at shoulder height;
    // each lever turns about a pivot behind and below the seat. Press up until the arms are straight (not locked),
    // lower until the hands are level with the shoulders (ACE).
    cam: 'side', cues: ['El'], active: ['delts', 'upperarm'],
    A: { yaw: S, pos: [0, 0.6, 0], pitch: -10, lHip: [86, 10], lKnee: 88, lAnk: -6, lSh: [92, 0, -62], lEl: 96 },
    B: { yaw: S, pos: [0, 0.6, 0], pitch: -10, lHip: [86, 10], lKnee: 88, lAnk: -6, lSh: [168, 0, -18], lEl: 10 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.5, 0.05, 1.1, k.C.frame2), -0.1, 0.025, 0));
      g.add(k.at(k.box(0.44, 0.08, 0.42, k.C.pad), 0.04, 0.47, 0));
      g.add(padXY(k, [-0.2, 0.55], [-0.33, 1.25], 0.08, 0.4));
      g.add(k.beam([0.04, 0.05, 0], [0.04, 0.43, 0], 0.08)); g.add(k.beam([-0.45, 0.05, 0], [-0.3, 0.9, 0], 0.08));
      [-1, 1].forEach((s) => { g.add(k.beam([-0.75, 0.05, 0.48 * s], [-0.72, 0.62, 0.48 * s], 0.08)); g.add(k.beam([-0.72, 0.62, 0.48 * s], [-0.3, 0.62, 0.48 * s], 0.07)); });
      scene.add(g);
      return isoLevers(k, scene, [-1, 1].map((s) => V(-0.72, 0.62, 0.48 * s)), 0.55);
    },
  },
  bb_bench_press: {
    // Jerai Olympic Flat Bench sticker: lie flat, eyes under the bar, feet flat. Unrack with straight arms, lower the
    // bar to the lower chest with forearms vertical and elbows ~45-60 deg from the body, press back up (NSCA). Use a spotter.
    cam: 'side', cues: ['El'], active: ['chest', 'delts', 'upperarm'],
    A: { yaw: S, pos: [0.05, 0.58, 0], pitch: -90, neck: 10, lHip: [-14, 12], lKnee: 76, lAnk: 6, lSh: [86, 22], lEl: 10 },
    B: { yaw: S, pos: [0.05, 0.58, 0], pitch: -90, neck: 10, lHip: [-14, 12], lKnee: 76, lAnk: 6, lSh: [-5, 58, -6], lEl: 98 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.2, 0.08, 0.3, k.C.pad), -0.25, 0.45, 0));
      g.add(k.beam([-0.7, 0.02, 0], [-0.7, 0.41, 0], 0.07)); g.add(k.beam([0.2, 0.02, 0], [0.2, 0.41, 0], 0.07));
      [-1, 1].forEach((s) => { g.add(k.beam([-0.62, 0.02, 0.55 * s], [-0.62, 1.2, 0.55 * s], 0.07)); g.add(k.at(k.box(0.1, 0.05, 0.06, k.C.metal), -0.56, 1.12, 0.55 * s)); });
      g.add(k.beam([-0.62, 0.02, -0.55], [-0.62, 0.02, 0.55], 0.07));
      scene.add(g);
      const bar = k.cyl(0.018, 1.9, k.C.metal); bar.rotation.x = Math.PI / 2; scene.add(bar);
      const pl = [-1, 1].map((s) => { const d = k.disc(0.2, 0.05); d.rotation.x = Math.PI / 2; scene.add(d); return [d, s]; });
      return (fig) => { const h = mid(fig.world(fig.joints.lHand), fig.world(fig.joints.rHand)); bar.position.set(h.x, h.y, 0); pl.forEach(([d, s]) => d.position.set(h.x, h.y, 0.78 * s)); };
    },
  },
  decline_press: {
    // Jerai Dual Axis Decline Bench sticker (plate loaded): lie on the decline pad, knees hooked under the rollers,
    // handles beside the lower chest. Press up and slightly toward the hips until the arms are straight (not locked),
    // lower with control, elbows ~45 deg from the body.
    cam: 'side', cues: ['El'], active: ['chest', 'delts', 'upperarm'],
    A: { yaw: S, pos: [0.0, 0.78, 0], pitch: -106, neck: 14, lHip: [22, 10], lKnee: 96, lAnk: 0, lSh: [-5, 48, -6], lEl: 98 },
    B: { yaw: S, pos: [0.0, 0.78, 0], pitch: -106, neck: 14, lHip: [22, 10], lKnee: 96, lAnk: 0, lSh: [84, 1], lEl: 10 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.8, 0.05, 1.1, k.C.frame2), -0.2, 0.025, 0));
      g.add(padXY(k, [0.1, 0.69], [-0.8, 0.43], 0.08, 0.38));                                            // decline pad, head low
      g.add(padXY(k, [0.38, 0.95], [0.1, 0.69], 0.08, 0.38));                                            // thigh pad up to the knees
      g.add(k.beam([0.0, 0.05, 0], [0.0, 0.62, 0], 0.08)); g.add(k.beam([-0.6, 0.05, 0], [-0.6, 0.45, 0], 0.08));
      g.add(k.beam([0.36, 0.05, 0], [0.36, 0.86, 0], 0.07)); g.add(k.beam([0.36, 0.7, 0], [0.62, 0.74, 0], 0.05));
      const r = k.cyl(0.06, 0.42, k.C.pad); r.rotation.x = Math.PI / 2; r.position.set(0.63, 0.8, 0); g.add(r);  // ankle rollers
      [-1, 1].forEach((s) => { g.add(k.beam([-0.95, 0.05, 0.55 * s], [-0.95, 1.45, 0.55 * s], 0.08)); g.add(k.beam([-0.95, 1.45, 0.55 * s], [-0.55, 1.45, 0.55 * s], 0.07)); });
      scene.add(g);
      return isoLevers(k, scene, [-1, 1].map((s) => V(-0.6, 1.45, 0.55 * s)), 0.3);
    },
  },
  low_row: {
    // Jerai Low Row sticker (plate loaded): chest on the pad, feet on the foot rests, reach forward and down to the
    // handles. Pull the elbows back close to the body, squeeze the shoulder blades, return slowly; chest stays on the pad.
    cam: 'side', cues: ['El'], active: ['back', 'upperarm'],
    A: { yaw: S, pos: [0, 0.6, 0], pitch: 14, neck: -10, lHip: [92, 10], lKnee: 70, lAnk: 10, lSh: [62, 14], lEl: 6 },
    B: { yaw: S, pos: [0, 0.6, 0], pitch: 14, neck: -10, lHip: [92, 10], lKnee: 70, lAnk: 10, lSh: [-28, 18], lEl: 100 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.6, 0.05, 1.0, k.C.frame2), 0.2, 0.025, 0));
      g.add(k.at(k.box(0.42, 0.08, 0.4, k.C.pad), -0.02, 0.5, 0)); g.add(k.beam([-0.02, 0.05, 0], [-0.02, 0.46, 0], 0.08));
      g.add(padXY(k, [0.31, 0.72], [0.37, 1.18], 0.09, 0.34));                                           // chest pad
      g.add(k.beam([0.42, 0.95, 0], [0.62, 0.6, 0], 0.07));
      g.add(k.at(k.box(0.06, 0.2, 0.5, k.C.pad), 0.5, 0.2, 0, 0, 0, 0.4));                                // foot rests
      [-1, 1].forEach((s) => { g.add(k.beam([0.95, 0.05, 0.5 * s], [0.95, 1.35, 0.5 * s], 0.08)); g.add(k.beam([0.95, 1.35, 0.5 * s], [0.7, 1.35, 0.5 * s], 0.07)); });
      g.add(k.beam([0.62, 0.05, 0], [0.62, 0.6, 0], 0.08));
      scene.add(g);
      return isoLevers(k, scene, [-1, 1].map((s) => V(0.72, 1.35, 0.5 * s)), 0.45);
    },
  },
  ab_crunch: {
    // Jerai Abdominal sticker: navel in line with the pivot, feet hooked behind the rollers, elbows on the pads,
    // fingers light on the handles. Curl the chest toward the hips with the abs (not the arms), pause, return slowly.
    cam: 'side', cues: ['Hip'], active: ['abs'],
    A: { yaw: S, pos: [0, 0.62, 0], pitch: -6, lHip: [92, 8], lKnee: 95, lAnk: -10, lSh: [62, 18], lEl: 125 },
    B: { yaw: S, pos: [0, 0.62, 0], pitch: 22, spine: 30, neck: -10, lHip: [92, 8], lKnee: 95, lAnk: -10, lSh: [62, 18], lEl: 125 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.3, 0.05, 0.9, k.C.frame2), -0.1, 0.025, 0));
      g.add(k.at(k.box(0.44, 0.08, 0.42, k.C.pad), 0.02, 0.49, 0)); g.add(k.beam([0.02, 0.05, 0], [0.02, 0.45, 0], 0.08));
      g.add(padXY(k, [-0.2, 0.56], [-0.27, 1.11], 0.08, 0.36));
      const r = k.cyl(0.05, 0.4, k.C.pad); r.rotation.x = Math.PI / 2; r.position.set(0.3, 0.2, 0); g.add(r);   // ankle rollers
      g.add(k.beam([0.25, 0.05, 0], [0.3, 0.2, 0], 0.05));
      g.add(k.beam([-0.55, 0.05, 0], [-0.55, 1.5, 0], 0.08)); const st = k.stack(0.6); st.position.set(-0.7, 0.12, 0); g.add(st);
      scene.add(g);
      const P = [-1, 1].map((s) => V(-0.02, 0.68, 0.3 * s)), arms = P.map(() => rod(k, scene, 0.05));
      const pads = [0, 1].map(() => { const p = k.box(0.24, 0.06, 0.1, k.C.pad); scene.add(p); return p; });
      return (fig) => [fig.joints.lEl, fig.joints.rEl].forEach((j, i) => { const e = fig.world(j); const pi = P[e.z > 0 ? 1 : 0];
        pads[i].position.copy(e).add(V(0.06, -0.04, 0)); pads[i].rotation.z = Math.atan2(e.y - pi.y, e.x - pi.x); arms[i](pi, V(e.x, e.y - 0.05, pi.z)); });
    },
  },

  treadmill_walk: {
    cam: 'side', cues: ['Knee'], active: ['thigh', 'calf', 'pelvis'], cycle: 1.15,
    pose: (t) => {
      const s = Math.sin(t * 2 * Math.PI);
      const kn = (ph) => 6 + 38 * Math.max(0, Math.sin(t * 2 * Math.PI + ph));
      return { yaw: S, pos: [0, 1.11 - 0.012 * Math.abs(Math.cos(t * 2 * Math.PI)), 0], spine: 4,
        lHip: [22 * s, 3], rHip: [-22 * s, 3], lKnee: kn(1.9), rKnee: kn(1.9 + Math.PI), lAnk: 5 * s, rAnk: -5 * s,
        lSh: [-20 * s, 6], rSh: [20 * s, 6], lEl: 35, rEl: 35 };
    },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.75, 0.1, 0.78, k.C.frame2), 0, 0.05, 0));
      g.add(k.at(k.box(1.55, 0.02, 0.56, k.C.pad), 0, 0.11, 0));
      [-1, 1].forEach((s) => g.add(k.beam([0.78, 0.1, 0.36 * s], [0.95, 1.3, 0.36 * s], 0.06)));
      g.add(k.at(k.box(0.22, 0.32, 0.8, k.C.frame), 1.0, 1.36, 0, 0, 0, 0.5));
      g.add(k.at(k.box(0.05, 0.2, 0.62, k.C.pad), 0.9, 1.33, 0, 0, 0, 0.5));
      scene.add(g);
    },
  },
  bike: {
    // human: show the realistic MakeHuman body (human.js) instead of the mannequin (pilot: spin bike only)
    cam: 'side', cues: ['Knee'], active: ['thigh', 'calf', 'pelvis'], cycle: 1.0, human: true,
    pose: (t, fig) => {
      const pitch = 28, base = { yaw: S, pos: [-0.12, 0.98, 0], pitch, spine: 10, neck: -25, lSh: [62, 8], lEl: 18 };
      fig.apply({ ...base });
      const hipL = fig.world(fig.joints.lHip), hipR = fig.world(fig.joints.rHip);
      // Forward pedalling: rider faces +X, so the crank turns clockwise in the side view (top of the stroke moves forward)
      const a = -t * 2 * Math.PI, c = V(0.2, 0.285, 0), r = 0.17; // knee bend at the bottom of the stroke ~30 deg (bike-fit range 25-35)
      const pl = V(c.x + r * Math.cos(a), c.y + r * Math.sin(a), 0), pr = V(c.x - r * Math.cos(a), c.y - r * Math.sin(a), 0);
      const [lh, lk] = legIK(hipL, pl.clone().add(V(0, 0.06, 0)), pitch);
      const [rh, rk] = legIK(hipR, pr.clone().add(V(0, 0.06, 0)), pitch);
      return { ...base, lHip: [lh, 2], rHip: [rh, 2], lKnee: lk, rKnee: rk, lAnk: -5, rAnk: -5, _pedals: [pl, pr] };
    },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.1, 0.06, 0.5, k.C.frame2), 0.05, 0.03, 0));
      g.add(k.beam([-0.15, 0.05, 0], [-0.05, 0.75, 0], 0.07));
      g.add(k.beam([0.42, 0.05, 0], [0.32, 0.95, 0], 0.07));
      g.add(k.beam([-0.05, 0.6, 0], [0.32, 0.6, 0], 0.06));
      g.add(k.at(k.box(0.26, 0.05, 0.16, k.C.pad), -0.1, 0.8, 0));
      g.add(k.beam([-0.1, 0.72, 0], [-0.1, 0.8, 0], 0.04, k.C.metal));
      g.add(k.at(k.box(0.06, 0.06, 0.5, k.C.pad), 0.42, 1.0, 0));
      const fw = k.disc(0.24, 0.06, k.C.frame2); fw.rotation.x = Math.PI / 2; fw.position.set(0.3, 0.285, -0.12); g.add(fw);
      const crank = k.disc(0.05, 0.08, k.C.metal); crank.rotation.x = Math.PI / 2; crank.position.set(0.2, 0.285, 0); g.add(crank);
      scene.add(g);
      const pedals = [k.box(0.1, 0.02, 0.08, k.C.pad), k.box(0.1, 0.02, 0.08, k.C.pad)];
      pedals.forEach((p) => scene.add(p));
      return (fig, ph, pose) => { pose._pedals.forEach((p, i) => { pedals[i].position.copy(p); pedals[i].position.z = i ? 0.09 : -0.09; }); }; // left leg is on the far side (-Z) when facing +X
    },
  },
  leg_press: {
    // Jerai 45 deg Leg Press sticker (plate loaded): low seat, back pad reclined ~30 deg from the floor, the foot plate
    // rides on a sled that runs up a 45 deg rail, plates on the sled horns, safety handles beside the hips.
    // Start: knees ~90 deg (thighs toward the chest, hips stay on the seat). Finish: legs pushed out, knees soft
    // (~20 deg, not locked; ACE / NSCA). No calf raises on this machine (sticker note).
    cam: 'side', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis'],
    A: { yaw: S, pos: [-0.039, 0.522, 0], pitch: -60, lHip: [114, 6], lKnee: 92, lAnk: -8, lSh: [0, 14], lEl: 20 },
    B: { yaw: S, pos: [-0.039, 0.522, 0], pitch: -60, lHip: [80.7, 6], lKnee: 21, lAnk: -8, lSh: [0, 14], lEl: 20 },
    build: (k, scene) => {
      const u = V(Math.SQRT1_2, Math.SQRT1_2, 0), n = V(Math.SQRT1_2, -Math.SQRT1_2, 0);
      const T0 = V(0.647, 1.043, 0), R0 = T0.clone().add(n.clone().multiplyScalar(0.36));
      const rail = (t) => R0.clone().add(u.clone().multiplyScalar(t));
      const lo = rail((0.1 - R0.y) / u.y), hi = rail((1.75 - R0.y) / u.y);
      const g = new THREE.Group();
      g.add(k.at(k.box(2.4, 0.06, 0.8, k.C.frame2), 0.55, 0.03, 0));                      // base
      g.add(padXY(k, [0.16, 0.43], [-0.04, 0.4], 0.08, 0.5));                               // seat
      g.add(padXY(k, [-0.04, 0.4], [-0.72, 0.79], 0.08, 0.5));                              // back pad
      g.add(k.beam([0.05, 0.05, 0], [0.05, 0.36, 0], 0.08)); g.add(k.beam([-0.55, 0.05, 0], [-0.55, 0.62, 0], 0.08));
      [-1, 1].forEach((s) => {
        g.add(k.beam([lo.x, lo.y, 0.3 * s], [hi.x, hi.y, 0.3 * s], 0.08));                // 45 deg rails
        g.add(k.beam([hi.x, 0.05, 0.3 * s], [hi.x, hi.y, 0.3 * s], 0.08));                // back upright
        g.add(k.beam([0.0, 0.42, 0.3 * s], [0.2, 0.42, 0.3 * s], 0.04, k.C.metal));        // safety handles
        const st = k.disc(0.2, 0.05); st.rotation.x = Math.PI / 2; st.position.set(hi.x + 0.05, 0.75, 0.42 * s); g.add(st); // storage plates
      });
      scene.add(g);
      const sled = new THREE.Group(); sled.rotation.z = -Math.PI / 4;                     // local x = n (to the rail), y = u (up the rail)
      sled.add(k.at(k.box(0.62, 0.05, 0.66, k.C.pad), 0.06, 0.1, 0));                     // foot plate
      sled.add(k.at(k.box(0.1, 0.8, 0.62, k.C.frame), 0.36, 0.3, 0));                     // sled body on the rails
      [-1, 1].forEach((s) => { const h = k.cyl(0.025, 0.2, k.C.metal); h.rotation.x = Math.PI / 2; h.position.set(0.3, 0.45, 0.42 * s); sled.add(h);
        const w = k.disc(0.22, 0.05); w.rotation.x = Math.PI / 2; w.position.set(0.3, 0.45, 0.44 * s); sled.add(w); });
      scene.add(sled);
      return (fig) => {
        const f = mid(fig.world(fig.joints.lAnk), fig.world(fig.joints.rAnk));
        const t = f.clone().sub(T0).dot(u); sled.position.copy(T0).add(u.clone().multiplyScalar(t)); sled.position.z = 0;
      };
    },
  },
  leg_extension: {
    cam: 'side', cues: ['Knee'], active: ['thigh'],
    A: { yaw: S, pos: [0, 0.66, 0], pitch: -8, lHip: [84, 4], lKnee: 92, lAnk: 10, lSh: [8, 18], lEl: 8 },
    B: { yaw: S, pos: [0, 0.66, 0], pitch: -8, lHip: [84, 4], lKnee: 6, lAnk: 10, lSh: [8, 18], lEl: 8 },
    build: (k, scene) => legMachine(k, scene, 'ext'),
  },
  leg_curl: {
    // Jerai Prone Leg Curl sticker + ACE: lie face down, knees just past the pad edge in line with the cam, roller on
    // the back of the lower legs above the heels. From nearly straight (knees soft) curl the heels up to ~110 deg,
    // hips stay pressed on the pad.
    cam: 'side', cues: ['Knee'], active: ['thigh'],
    A: { yaw: S, pos: [0, 0.95, 0], pitch: 100, neck: -25, lHip: [18, 4], lKnee: 5, lAnk: 30, lSh: [95, 15], lEl: 70 },
    B: { yaw: S, pos: [0, 0.95, 0], pitch: 100, neck: -25, lHip: [18, 4], lKnee: 110, lAnk: 20, lSh: [95, 15], lEl: 70 },
    build: (k, scene) => proneCurl(k, scene),
  },
  calf_raise: {
    // Jerai Standing Calf sticker: face the machine, shoulder pads coming back from the upright onto the shoulders,
    // balls of the feet on the step, heels hanging off, hands on the handles. Knees soft (not locked); lower the heels
    // for a slight stretch, then rise straight up onto the toes (NSCA).
    cam: 'side', cues: ['Knee'], active: ['calf'], anchor: null,
    A: { yaw: S, pos: [0, 1.12, 0], lKnee: 5, lAnk: 15, lSh: [18, 30], lEl: 120 },
    B: { yaw: S, pos: [0, 1.2, 0], lKnee: 5, lAnk: -28, lSh: [18, 30], lEl: 120 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.0, 0.05, 0.7, k.C.frame2), 0.2, 0.025, 0));
      g.add(k.at(k.box(0.24, 0.1, 0.56, k.C.pad), 0.14, 0.1, 0));                        // toe step
      [-1, 1].forEach((s) => g.add(k.beam([0.42, 0.05, 0.2 * s], [0.42, 2.0, 0.2 * s], 0.07)));   // upright in front
      g.add(k.beam([0.42, 2.0, -0.24], [0.42, 2.0, 0.24], 0.08));
      const st = k.stack(0.7); st.position.set(0.56, 0.12, 0); g.add(st);                // weight stack in front
      scene.add(g);
      const pads = new THREE.Group();
      [-1, 1].forEach((s) => { const p = k.box(0.22, 0.08, 0.1, k.C.pad); p.position.set(0, 0, 0.13 * s); pads.add(p);
        pads.add(k.beam([0.08, 0.0, 0.2 * s], [0.42, 0.0, 0.2 * s], 0.05));                // arms from the upright to the pads
        pads.add(k.beam([0.26, 0.0, 0.2 * s], [0.26, -0.1, 0.27 * s], 0.035));               // handle posts
        const h = k.cyl(0.022, 0.13, k.C.pad); h.position.set(0.26, -0.12, 0.27 * s); pads.add(h); });
      pads.add(k.at(k.box(0.1, 0.12, 0.5, k.C.frame), 0.42, 0.0, 0));                     // carriage on the upright
      scene.add(pads);
      return (fig) => { const c = fig.world(fig.joints.neck); pads.position.set(c.x - 0.02, c.y, 0); };
    },
  },
  goblet_squat: {
    cam: 'side', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.99, 0], lSh: [32, 12], lEl: 140 },
    B: { yaw: S, pos: [0, 0.5, 0], pitch: 22, spine: 6, neck: -18, lHip: [92, 14], lKnee: 118, lAnk: 47, lSh: [10, 12], lEl: 140 },
    build: (k, scene) => {
      const db = k.dumbbell(0.3); scene.add(db);
      return (fig) => { db.position.copy(mid(fig.world(fig.joints.lHand), fig.world(fig.joints.rHand))).add(V(0.03, -0.04, 0)); };
    },
  },
  hack_squat: {
    // Jerai Hack Squat sticker (plate loaded, lying sled): lie back on a carriage that slides up a ~30 deg rail, shoulder
    // pads on top of the shoulders, hands on the handles beside the head, feet flat on the fixed foot plate at the low end.
    // Start: knees ~100 deg (carriage low). Finish: legs extended, knees soft (~20 deg, not locked; NSCA).
    cam: 'side', cues: ['Knee'], active: ['thigh', 'pelvis'], anchor: 'feet',
    A: { yaw: S, pos: [0.121, 0.623, 0], pitch: -60, lHip: [42.8, 6], lKnee: 101, lAnk: -5, lSh: [8, 22], lEl: 145 },
    B: { yaw: S, pos: [-0.139, 0.772, 0], pitch: -60, lHip: [5.7, 6], lKnee: 21.4, lAnk: -5, lSh: [8, 22], lEl: 145 },
    build: (k, scene) => {
      const d = Math.PI / 180, r = V(-Math.cos(30 * d), Math.sin(30 * d), 0), nn = V(-r.y, r.x, 0); // r: up the rail, nn: down from the pad
      const F = V(0.592, 0.265, 0), legDir = V(Math.cos(-35 * d), Math.sin(-35 * d), 0);
      const g = new THREE.Group();
      g.add(k.at(k.box(2.3, 0.06, 0.8, k.C.frame2), -0.35, 0.03, 0));
      const plate = k.box(0.05, 0.5, 0.62, k.C.pad); plate.position.copy(F).add(legDir.clone().multiplyScalar(0.09)); plate.rotation.z = -35 * d; g.add(plate);
      g.add(k.beam([F.x + 0.12, 0.05, 0], [F.x + 0.1, F.y - 0.05, 0], 0.08));
      const R0 = V(0.3, 0.57, 0).add(nn.clone().multiplyScalar(0.3)), R1 = R0.clone().add(r.clone().multiplyScalar(1.7));
      [-1, 1].forEach((s) => { g.add(k.beam([R0.x, R0.y, 0.28 * s], [R1.x, R1.y, 0.28 * s], 0.08));
        g.add(k.beam([R0.x, 0.05, 0.28 * s], [R0.x, R0.y, 0.28 * s], 0.07)); g.add(k.beam([R1.x, 0.05, 0.28 * s], [R1.x, R1.y, 0.28 * s], 0.08)); });
      scene.add(g);
      const car = new THREE.Group(); car.rotation.z = Math.atan2(r.y, r.x);              // local x = up the rail
      car.add(k.at(k.box(0.95, 0.08, 0.46, k.C.pad), 0.3, 0.13, 0));                     // back pad
      car.add(k.at(k.box(0.95, 0.06, 0.5, k.C.frame), 0.3, 0.2, 0));
      [-1, 1].forEach((s) => { car.add(k.at(k.box(0.1, 0.18, 0.1, k.C.pad), 0.6, -0.02, 0.13 * s));   // shoulder pads
        const w = k.disc(0.2, 0.05); w.rotation.x = Math.PI / 2; w.position.set(0.72, 0.3, 0.42 * s); car.add(w); });
      scene.add(car);
      const grips = [0, 1].map(() => { const h = k.cyl(0.022, 0.14, k.C.pad); h.rotation.z = Math.atan2(r.y, r.x); scene.add(h); return h; });
      return (fig) => { const h = mid(fig.world(fig.joints.lHip), fig.world(fig.joints.rHip)); car.position.set(h.x, h.y, 0);
        [fig.joints.lHand, fig.joints.rHand].forEach((j, i) => grips[i].position.copy(fig.world(j))); };
    },
  },
  db_rdl: {
    cam: 'front3', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis', 'back'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.99, 0], lKnee: 8, lAnk: 8, lSh: [4, 6], lEl: 2 },
    // Bottom: hips pushed back, knees soft (~18 deg), back flat, dumbbells just below the knees and close to the legs.
    B: { yaw: S, pos: [-0.31, 0.87, 0], pitch: 65, neck: -30, lHip: [99, 6], lKnee: 18, lAnk: -16, lSh: [64, 6], lEl: 2 },
    build: (k, scene) => {
      const d1 = k.dumbbell(0.28), d2 = k.dumbbell(0.28); [d1, d2].forEach((d) => { d.rotation.x = Math.PI / 2; scene.add(d); });
      return (fig) => { d1.position.copy(fig.world(fig.joints.lHand)).add(V(0, -0.06, 0)); d2.position.copy(fig.world(fig.joints.rHand)).add(V(0, -0.06, 0)); };
    },
  },
  lat_pulldown: {
    cam: 'side', cues: ['El'], active: ['back', 'upperarm'],
    A: { yaw: S, pos: [0, 0.56, 0], pitch: -6, lHip: [84, 6], lKnee: 92, lSh: [172, 26], lEl: 8 },
    B: { yaw: S, pos: [0, 0.56, 0], pitch: -16, neck: 10, lHip: [74, 6], lKnee: 92, lSh: [18, 50, -10], lEl: 120 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(0.42, 0.07, 0.44, k.C.pad), 0.02, 0.43, 0));
      g.add(k.beam([0.0, 0.04, 0], [0.02, 0.4, 0], 0.08));
      g.add(k.at(k.box(1.1, 0.06, 0.6, k.C.frame2), -0.05, 0.03, 0));
      g.add(k.beam([-0.42, 0.04, 0], [-0.42, 2.35, 0], 0.09));
      g.add(k.beam([-0.42, 2.32, 0], [0.12, 2.32, 0], 0.08));
      const pad = k.cyl(0.05, 0.44, k.C.pad); pad.rotation.x = Math.PI / 2; pad.position.set(0.33, 0.63, 0); g.add(pad);
      g.add(k.beam([0.33, 0.63, 0.24], [0.15, 0.42, 0.24], 0.04, k.C.frame));
      const st = k.stack(0.7); st.position.set(-0.56, 0.12, 0); g.add(st);
      scene.add(g);
      const bar = new THREE.Group();
      const b = k.cyl(0.016, 1.15, k.C.metal); b.rotation.x = Math.PI / 2; bar.add(b);
      [-1, 1].forEach((s) => { const e = k.cyl(0.02, 0.2, k.C.pad); e.rotation.x = Math.PI / 2; e.position.z = 0.48 * s; bar.add(e); });
      scene.add(bar);
      const c = k.cable(scene);
      return (fig) => { const h = mid(fig.world(fig.joints.lHand), fig.world(fig.joints.rHand)); bar.position.set(h.x, h.y - 0.05, 0); c(V(0.12, 2.3, 0), bar.position); };
    },
  },
  seated_row: {
    cam: 'side', cues: ['El', 'Knee'], active: ['back', 'upperarm'],
    // Feet stay on the footplate, knees slightly bent; only a small forward lean at the stretch.
    A: { yaw: S, pos: [0, 0.5, 0], pitch: 10, neck: -10, lHip: [99, 6], lKnee: 15, lAnk: 8, lSh: [80, 6], lEl: 10 },
    B: { yaw: S, pos: [0, 0.5, 0], pitch: -4, lHip: [85, 6], lKnee: 15, lAnk: 8, lSh: [-30, 14], lEl: 104 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.3, 0.08, 0.36, k.C.pad), 0.15, 0.37, 0));
      g.add(k.beam([-0.4, 0.04, 0], [-0.4, 0.33, 0], 0.08)); g.add(k.beam([0.7, 0.04, 0], [0.7, 0.33, 0], 0.08));
      g.add(k.at(k.box(0.06, 0.32, 0.46, k.C.pad), 0.88, 0.3, 0, 0, 0, 0.35));
      g.add(k.beam([1.25, 0.04, 0], [1.25, 1.2, 0], 0.09));
      g.add(k.at(k.box(2.0, 0.06, 0.6, k.C.frame2), 0.4, 0.03, 0));
      scene.add(g);
      const h = k.box(0.05, 0.05, 0.22, k.C.metal); scene.add(h);
      const c = k.cable(scene);
      return (fig) => { const p = mid(fig.world(fig.joints.lHand), fig.world(fig.joints.rHand)); h.position.copy(p).add(V(0, -0.04, 0)); h.position.z = 0; c(V(1.2, 0.5, 0), h.position); };
    },
  },
  assisted_pullup: {
    cam: 'side', cues: ['El'], active: ['back', 'upperarm'], anchor: 'hands',
    A: { yaw: S, pos: [0, 1.02, 0], lHip: [-5, 6], lKnee: 95, lAnk: -20, lSh: [168, 22], lEl: 8 },
    B: { yaw: S, pos: [0, 1.32, 0], pitch: -6, lHip: [5, 6], lKnee: 95, lAnk: -20, lSh: [40, 52, -10], lEl: 118 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.2, 0.06, 0.8, k.C.frame2), -0.1, 0.03, 0));
      [-1, 1].forEach((s) => g.add(k.beam([-0.4, 0.04, 0.34 * s], [-0.4, 2.45, 0.34 * s], 0.08)));
      g.add(k.beam([-0.4, 2.42, -0.4], [-0.4, 2.42, 0.4], 0.07));
      [-1, 1].forEach((s) => g.add(k.beam([-0.4, 2.42, 0.34 * s], [0.12, 2.42, 0.34 * s], 0.06)));
      // Grip handles where the hands hold (the hands stay fixed, the body moves)
      [-1, 1].forEach((s) => g.add(k.beam([-0.4, 1.95, 0.34 * s], [0.07, 1.95, 0.34 * s], 0.05)));
      const grip = k.cyl(0.02, 1.0, k.C.pad); grip.rotation.x = Math.PI / 2; grip.position.set(0.07, 1.93, 0); g.add(grip);
      const st = k.stack(0.7); st.position.set(-0.55, 0.12, 0); g.add(st);
      scene.add(g);
      const pad = k.box(0.42, 0.07, 0.36, k.C.pad); scene.add(pad);
      const arm = k.box(0.05, 0.05, 0.05, k.C.frame); scene.add(arm);
      return (fig) => { const kn = mid(fig.world(fig.joints.lKnee), fig.world(fig.joints.rKnee)); pad.position.set(kn.x - 0.12, kn.y - 0.09, 0); arm.position.set(-0.35, kn.y - 0.12, 0); arm.scale.x = 2; };
    },
  },
  db_row: {
    cam: 'side', cues: ['El'], side: 'r', active: ['back', 'upperarm'],
    // Left knee + left hand on the bench, right foot on the floor, back flat. Right arm hangs straight,
    // then the elbow pulls back toward the hip, close to the body.
    A: { yaw: S, pos: [0, 0.92, 0], pitch: 70, neck: -30, lHip: [72, 4], lKnee: 92, lAnk: -30, rHip: [72, 10], rKnee: 6, rAnk: 10, lSh: [76, -4], lEl: 4, rSh: [72, 6], rEl: 2 },
    B: { yaw: S, pos: [0, 0.92, 0], pitch: 70, neck: -30, lHip: [72, 4], lKnee: 92, lAnk: -30, rHip: [72, 10], rKnee: 6, rAnk: 10, lSh: [76, -4], lEl: 4, rSh: [-26, 18], rEl: 112 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.15, 0.08, 0.32, k.C.pad), 0.02, 0.38, -0.12));
      g.add(k.beam([-0.4, 0.02, -0.12], [-0.4, 0.34, -0.12], 0.07)); g.add(k.beam([0.45, 0.02, -0.12], [0.45, 0.34, -0.12], 0.07));
      scene.add(g);
      const d = k.dumbbell(0.28); d.rotation.z = Math.PI / 2; scene.add(d); // neutral grip: handle points front-to-back
      return (fig) => { d.position.copy(fig.world(fig.joints.rHand)).add(V(0, -0.06, 0)); };
    },
  },
  pec_fly: {
    cam: 'front', cues: ['El'], active: ['chest', 'delts'],
    // Arms at shoulder height, elbows soft. Open until hands are in line with the chest (not behind it),
    // close until the handles almost meet in front of the chest.
    A: { yaw: 0, pos: [0, 0.56, 0], lHip: [90, 10], lKnee: 90, lSh: [0, 84, -8], lEl: 18 },
    B: { yaw: 0, pos: [0, 0.56, 0], lHip: [90, 10], lKnee: 90, lSh: [0, 84, 92], lEl: 18 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(0.44, 0.07, 0.42, k.C.pad), 0, 0.43, 0.04));
      g.add(k.at(k.box(0.3, 0.75, 0.08, k.C.pad), 0, 0.98, -0.17));
      g.add(k.beam([0, 0.04, -0.25], [0, 1.95, -0.25], 0.1));
      g.add(k.beam([-0.3, 1.5, -0.25], [0.3, 1.5, -0.25], 0.07));
      [-1, 1].forEach((s) => g.add(k.beam([0.19 * s, 1.5, -0.25], [0.19 * s, 1.5, 0], 0.06)));
      g.add(k.beam([0, 0.04, 0], [0, 0.4, 0], 0.08));
      g.add(k.at(k.box(0.8, 0.06, 0.9, k.C.frame2), 0, 0.03, -0.1));
      scene.add(g);
      // Each arm turns about a vertical axis right above the shoulder, so the handle follows the hand's arc.
      const Y = 1.5;
      const hs = [0, 1].map(() => { const h = k.cyl(0.022, 0.18, k.C.pad); scene.add(h); return h; });
      const arms = [0, 1].map(() => {
        const a = new THREE.Group(); const bm = k.box(0.045, 0.045, 1, k.C.frame); a.add(bm); scene.add(a);
        const drop = k.box(0.035, 1, 0.035, k.C.frame); scene.add(drop);
        return { a, bm, drop };
      });
      return (fig) => {
        [fig.joints.lHand, fig.joints.rHand].forEach((j, i) => {
          const p = fig.world(j).add(V(0, -0.05, 0)); hs[i].position.copy(p);
          const piv = V(i ? -0.19 : 0.19, Y, 0); const top = V(p.x, Y, p.z);
          const d = top.clone().sub(piv), len = Math.max(d.length(), 0.01);
          const A = arms[i]; A.a.position.copy(piv); A.a.rotation.y = Math.atan2(d.x, d.z);
          A.bm.scale.z = len; A.bm.position.z = len / 2;
          const hTop = p.y + 0.09; A.drop.scale.y = Y - hTop; A.drop.position.set(p.x, (Y + hTop) / 2, p.z);
        });
      };
    },
  },
  db_bench_press: {
    cam: 'side', cues: ['El'], active: ['chest', 'delts', 'upperarm'],
    // Feet flat on the floor. Top: arms straight up over the lower chest. Bottom: forearms vertical,
    // dumbbells beside the chest, upper arms about 45-50 deg from the body (not flared to 90).
    A: { yaw: S, pos: [0.05, 0.58, 0], pitch: -90, neck: 10, lHip: [-14, 12], lKnee: 76, lAnk: 6, lSh: [81, 1], lEl: 10 },
    B: { yaw: S, pos: [0.05, 0.58, 0], pitch: -90, neck: 10, lHip: [-14, 12], lKnee: 76, lAnk: 6, lSh: [-5, 48, -6], lEl: 98 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.2, 0.08, 0.3, k.C.pad), -0.25, 0.45, 0));
      g.add(k.beam([-0.7, 0.02, 0], [-0.7, 0.41, 0], 0.07)); g.add(k.beam([0.2, 0.02, 0], [0.2, 0.41, 0], 0.07));
      scene.add(g);
      const d1 = k.dumbbell(0.3), d2 = k.dumbbell(0.3); [d1, d2].forEach((d) => { d.rotation.x = Math.PI / 2; scene.add(d); });
      return (fig) => { d1.position.copy(fig.world(fig.joints.lHand)); d2.position.copy(fig.world(fig.joints.rHand)); };
    },
  },
  lateral_raise: {
    cam: 'front', cues: ['El'], active: ['delts'], anchor: null,
    A: { yaw: 0, pos: [0, 0.99, 0], lSh: [6, 10], lEl: 14 },
    B: { yaw: 0, pos: [0, 0.99, 0], lSh: [10, 84], lEl: 14 },
    build: (k, scene) => {
      const d1 = k.dumbbell(0.24), d2 = k.dumbbell(0.24); [d1, d2].forEach((d) => { d.rotation.x = Math.PI / 2; scene.add(d); });
      return (fig) => { d1.position.copy(fig.world(fig.joints.lHand)).add(V(0, -0.05, 0)); d2.position.copy(fig.world(fig.joints.rHand)).add(V(0, -0.05, 0)); };
    },
  },
  rear_delt_fly: {
    cam: 'back', cues: ['El'], active: ['delts', 'back'],
    A: { yaw: 180, pos: [0, 0.56, 0], pitch: 8, lHip: [96, 10], lKnee: 90, lAnk: 2, lSh: [88, 0, 10], lEl: 8 },
    B: { yaw: 180, pos: [0, 0.56, 0], pitch: 8, lHip: [96, 10], lKnee: 90, lAnk: 2, lSh: [88, 0, -78], lEl: 8 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(0.44, 0.07, 0.42, k.C.pad), 0, 0.43, 0));
      g.add(k.at(k.box(0.3, 0.6, 0.08, k.C.pad), 0, 1.0, -0.26));
      g.add(k.beam([0, 0.04, -0.36], [0, 1.95, -0.36], 0.1));
      g.add(k.beam([0, 0.04, 0], [0, 0.4, 0], 0.08));
      g.add(k.at(k.box(0.8, 0.06, 0.9, k.C.frame2), 0, 0.03, -0.1));
      scene.add(g);
      const hs = [0, 1].map(() => { const h = k.cyl(0.02, 0.2, k.C.pad); scene.add(h); return h; });
      return (fig) => { [fig.joints.lHand, fig.joints.rHand].forEach((j, i) => hs[i].position.copy(fig.world(j)).add(V(0, -0.04, 0))); };
    },
  },
  cable_curl: {
    cam: 'side', cues: ['El'], active: ['upperarm', 'forearm'], anchor: null,
    A: { yaw: S, pos: [0, 0.99, 0], lSh: [6, 8], lEl: 6 },
    B: { yaw: S, pos: [0, 0.99, 0], lSh: [14, 8], lEl: 138 },
    build: (k, scene) => {
      const g = new THREE.Group();
      ftTower(k, scene, V(-1, 0, 0), [V(0.7, 0.12, 0)]);
      const bar = k.cyl(0.015, 0.5, k.C.metal); bar.rotation.x = Math.PI / 2; scene.add(bar);
      const c = k.cable(scene);
      return (fig) => { const h = mid(fig.world(fig.joints.lHand), fig.world(fig.joints.rHand)); bar.position.set(h.x, h.y - 0.05, 0); c(V(0.7, 0.12, 0), bar.position); };
    },
  },
  rope_pushdown: {
    cam: 'side', cues: ['El'], active: ['upperarm'], anchor: null,
    A: { lAnk: 2, yaw: S, pos: [0, 0.98, 0], spine: 14, neck: -8, lHip: [6, 0], lKnee: 8, lSh: [-8, 10], lEl: 108 },
    B: { lAnk: 2, yaw: S, pos: [0, 0.98, 0], spine: 14, neck: -8, lHip: [6, 0], lKnee: 8, lSh: [12, 12], lEl: 4 },
    build: (k, scene) => {
      const g = new THREE.Group();
      ftTower(k, scene, V(-1, 0, 0), [V(0.55, 2.1, 0)]);
      const ropes = [0, 1].map(() => { const r = k.cyl(0.018, 0.16, k.C.pad); scene.add(r); return r; });
      const c = k.cable(scene);
      return (fig) => { const a = fig.world(fig.joints.lHand), b = fig.world(fig.joints.rHand); ropes[0].position.copy(a); ropes[1].position.copy(b); c(V(0.55, 2.1, 0), mid(a, b).add(V(0, 0.08, 0))); };
    },
  },
  plank: {
    cam: 'side', cues: ['Hip', 'El'], active: ['abs', 'delts'], hold: true,
    // Forearms flat on the mat, elbows right under the shoulders, one straight line from head to heels.
    A: { yaw: S, pos: [0, 0.26, 0], pitch: 80, neck: -20, lHip: [1, 4], lKnee: 0, lAnk: -70, lSh: [80, 10], lEl: 90 },
    B: { yaw: S, pos: [0, 0.27, 0], pitch: 80, neck: -20, lHip: [2, 4], lKnee: 0, lAnk: -70, lSh: [80, 10], lEl: 90 },
    build: (k, scene) => { scene.add(k.at(k.box(1.9, 0.015, 0.7, k.C.pad), 0, 0.008, 0)); },
  },
  // ---- Machines of the owner's gym (Jerai). Key angles: ACE exercise library / NSCA.
  db_shoulder_press: {
    cam: 'front3', cues: ['El'], active: ['delts', 'upperarm'],
    // Upright bench. Bottom: dumbbells at ear height, elbows under the wrists (~90 deg). Top: arms straight, not locked.
    A: { yaw: 20, pos: [0, 0.56, 0], pitch: -6, lHip: [88, 12], lKnee: 90, lAnk: -8, lSh: [92, 0, -62], lEl: 96 },
    B: { yaw: 20, pos: [0, 0.56, 0], pitch: -6, lHip: [88, 12], lKnee: 90, lAnk: -8, lSh: [168, 0, -18], lEl: 10 },
    build: (k, scene) => {
      const g = new THREE.Group(); g.rotation.y = 20 * Math.PI / 180;
      g.add(k.at(k.box(0.42, 0.07, 0.42, k.C.pad), 0, 0.43, 0.02));
      g.add(k.at(k.box(0.34, 0.78, 0.08, k.C.pad), 0, 0.92, -0.2, -0.08));
      g.add(k.beam([0, 0.04, 0], [0, 0.4, 0], 0.08)); g.add(k.beam([0, 0.04, -0.26], [0, 0.6, -0.26], 0.07));
      g.add(k.at(k.box(0.5, 0.05, 1.0, k.C.frame2), 0, 0.025, -0.05));
      scene.add(g);
      const ds = [0, 1].map(() => { const d = k.dumbbell(0.26); d.rotation.set(0, 0, Math.PI / 2); scene.add(d); return d; });
      return (fig) => { [fig.joints.lHand, fig.joints.rHand].forEach((j, i) => ds[i].position.copy(fig.world(j))); };
    },
  },
  smith_calf_raise: {
    cam: 'side', cues: ['Knee'], active: ['calf'], anchor: null,
    // Bar on the upper back, balls of the feet on a step. Knees soft; heels go below the step, then up high on the toes.
    A: { yaw: S, pos: [0, 1.1, 0], lKnee: 5, lAnk: 22, lSh: [-10, 62], lEl: 118 },
    B: { yaw: S, pos: [0, 1.19, 0], lKnee: 5, lAnk: -28, lSh: [-10, 62], lEl: 118 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.1, 0.05, 1.5, k.C.frame2), 0, 0.025, 0));
      g.add(k.at(k.box(0.24, 0.07, 0.6, k.C.pad), 0.1, 0.085, 0));
      [-1, 1].forEach((s) => { g.add(k.beam([-0.15, 0.05, 0.68 * s], [-0.15, 2.2, 0.68 * s], 0.08)); g.add(k.beam([-0.15, 0.05, 0.68 * s], [0.25, 0.05, 0.68 * s], 0.07)); });
      g.add(k.beam([-0.15, 2.2, -0.72], [-0.15, 2.2, 0.72], 0.08));
      scene.add(g);
      const bar = k.cyl(0.018, 1.5, k.C.metal); bar.rotation.x = Math.PI / 2; scene.add(bar);
      const pl = [-1, 1].map((s) => { const d = k.disc(0.16, 0.04); d.rotation.x = Math.PI / 2; scene.add(d); return [d, s]; });
      return (fig) => { const n = fig.world(fig.joints.neck); bar.position.set(n.x - 0.07, n.y - 0.04, 0); pl.forEach(([d, s]) => d.position.set(n.x - 0.07, n.y - 0.04, 0.58 * s)); };
    },
  },
  pendulum_squat: {
    cam: 'side', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis'], anchor: 'feet',
    // Back on the swinging pad, shoulders under the pads. Bottom: knees ~90 deg, heels down; top: knees soft.
    A: { yaw: S, pos: [0, 1.0, 0], pitch: -16, lHip: [16, 8], lKnee: 6, lAnk: -18, lSh: [20, 30], lEl: 120 },
    B: { yaw: S, pos: [0, 0.62, 0], pitch: -8, lHip: [88, 12], lKnee: 96, lAnk: 20, lSh: [20, 30], lEl: 120 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.7, 0.06, 0.9, k.C.frame2), -0.2, 0.03, 0));
      g.add(k.at(k.box(0.5, 0.06, 0.6, k.C.pad), 0.1, 0.12, 0, 0, 0, 0.22));
      [-1, 1].forEach((s) => { g.add(k.beam([-1.0, 0.05, 0.4 * s], [-0.85, 2.15, 0.4 * s], 0.09)); g.add(k.beam([-0.85, 2.15, 0.4 * s], [-0.3, 2.15, 0.4 * s], 0.07)); });
      const axle = k.cyl(0.03, 0.9, k.C.metal); axle.rotation.x = Math.PI / 2; axle.position.set(-0.55, 2.1, 0); g.add(axle);
      scene.add(g);
      const P = V(-0.55, 2.1, 0);
      const arm = new THREE.Group(); arm.position.copy(P); const ab = k.box(0.08, 1, 0.08, k.C.frame); arm.add(ab); scene.add(arm);
      const horn = k.disc(0.2, 0.05); horn.rotation.x = Math.PI / 2; scene.add(horn);
      const pad = k.box(0.08, 0.72, 0.42, k.C.pad); scene.add(pad);
      const sp = new THREE.Group(); [-1, 1].forEach((s) => { const p = k.box(0.22, 0.08, 0.1, k.C.pad); p.position.set(0, 0, 0.13 * s); sp.add(p); }); scene.add(sp);
      return (fig) => {
        const c = fig.world(fig.joints.chest), n = fig.world(fig.joints.neck); const back = V(c.x - 0.15, c.y + 0.02, 0);
        const d = back.clone().sub(P); arm.rotation.z = Math.atan2(d.x, -d.y); ab.scale.y = d.length(); ab.position.y = -d.length() / 2;
        horn.position.copy(P).add(d.clone().multiplyScalar(0.45)).setZ(0.5);
        pad.position.copy(back); pad.rotation.z = arm.rotation.z; sp.position.set(n.x - 0.02, n.y, 0); sp.rotation.z = arm.rotation.z;
      };
    },
  },
  incline_chest_press: {
    cam: 'side', cues: ['El'], active: ['chest', 'delts', 'upperarm'],
    // Jerai Incline Chest sticker (plate loaded, seated): back pad steep (~60 deg), levers hang from pivots above and
    // behind the head, plates on the levers; the hands press forward and up. Bottom: hands beside the upper chest, elbows ~45 deg from the body. Top: arms straight, not locked.
    A: { yaw: S, pos: [0.02, 0.6, 0], pitch: -30, neck: 6, lHip: [62, 12], lKnee: 95, lAnk: 6, lSh: [8, 48, -6], lEl: 96 },
    B: { yaw: S, pos: [0.02, 0.6, 0], pitch: -30, neck: 6, lHip: [62, 12], lKnee: 95, lAnk: 6, lSh: [96, 1], lEl: 10 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.5, 0.06, 1.1, k.C.frame2), -0.05, 0.03, 0));
      g.add(k.at(k.box(0.5, 0.08, 0.36, k.C.pad), 0.2, 0.47, 0));
      g.add(k.at(k.box(0.8, 0.08, 0.36, k.C.pad), -0.2, 0.86, 0, 0, 0, -1.05));
      g.add(k.beam([-0.4, 0.05, 0], [-0.3, 0.6, 0], 0.08)); g.add(k.beam([0.3, 0.05, 0], [0.3, 0.43, 0], 0.07));
      [-1, 1].forEach((s) => g.add(k.beam([-0.6, 0.05, 0.5 * s], [-0.55, 1.85, 0.5 * s], 0.08)));
      scene.add(g);
      const P = [-1, 1].map((s) => V(-0.55, 1.8, 0.5 * s));
      const Y = V(0, 1, 0);
      const levers = P.map((p) => { const b = k.box(0.06, 1, 0.06, k.C.frame); scene.add(b); const w = k.disc(0.17, 0.05); w.rotation.x = Math.PI / 2; w.position.copy(p).add(V(0.05, -0.05, 0.08 * Math.sign(p.z))); scene.add(w); return b; });
      const hs = [0, 1].map(() => { const h = k.cyl(0.022, 0.16, k.C.pad); h.rotation.x = Math.PI / 2; scene.add(h); return h; });
      return (fig) => {
        [fig.joints.lHand, fig.joints.rHand].forEach((j, i) => {
          const h = fig.world(j); hs[i].position.copy(h); const side = h.z > 0 ? 1 : 0; const p = P[side], b = levers[side];
          const d = h.clone().sub(p); const len = Math.max(d.length(), 0.01);
          b.position.copy(p).add(h).multiplyScalar(0.5); b.scale.set(1, len, 1); b.quaternion.setFromUnitVectors(Y, d.normalize());
        });
      };
    },
  },
  hip_adduction: {
    // Jerai Functional Trainer chart "Inner Thigh": stand side-on to the tower, ankle strap on the near (left) leg,
    // low pulley. From ~25 deg out, sweep the leg across just past the other foot; hip and trunk stay still (ACE).
    cam: 'front', cues: ['Gap'], active: ['thigh'], anchor: null,
    A: { yaw: 0, pos: [0, 0.99, 0], lHip: [0, 25], rHip: [0, 0], lKnee: 3, rKnee: 5, lSh: [10, 40], rSh: [10, 12], lEl: 30 },
    B: { yaw: 0, pos: [0, 0.99, 0], lHip: [8, -10], rHip: [0, 0], lKnee: 3, rKnee: 5, lSh: [10, 40], rSh: [10, 12], lEl: 30 },
    build: (k, scene) => cableLeg(k, scene, 1),
  },
  hip_abduction: {
    // Jerai Functional Trainer chart "Outer Thigh": stand side-on with the tower on the right, ankle strap on the far
    // (left) leg so the cable crosses in front. Lift the leg out to ~30 deg, toes forward, no leaning (ACE).
    cam: 'front', cues: ['Gap'], active: ['pelvis', 'thigh'], anchor: null,
    A: { yaw: 0, pos: [0, 0.99, 0], lHip: [4, -6], rHip: [0, 0], lKnee: 3, rKnee: 5, lSh: [10, 12], rSh: [10, 40], lEl: 30 },
    B: { yaw: 0, pos: [0, 0.99, 0], lHip: [0, 30], rHip: [0, 0], lKnee: 3, rKnee: 5, lSh: [10, 12], rSh: [10, 40], lEl: 30 },
    build: (k, scene) => cableLeg(k, scene, -1),
  },
  back_extension: {
    cam: 'side', cues: ['Hip'], active: ['back', 'pelvis'], anchor: 'feet',
    // 45 deg bench. Top: one straight line heels to head (not past it). Bottom: hinge at the hips, flat back.
    A: { yaw: S, pos: [0, 0.75, 0], pitch: 45, neck: -10, lHip: [0, 4], lKnee: 0, lAnk: -40, lSh: [30, 12, 60], lEl: 140 },
    B: { yaw: S, pos: [0, 0.75, 0], pitch: 130, neck: -10, lHip: [85, 4], lKnee: 0, lAnk: -40, lSh: [30, 12, 60], lEl: 140 },
    build: (k, scene, fig) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.4, 0.06, 0.7, k.C.frame2), -0.1, 0.03, 0));
      g.add(k.beam([-0.65, 0.05, 0], [0.1, 0.8, 0], 0.09));
      g.add(k.beam([0.1, 0.05, 0], [0.1, 0.75, 0], 0.08));
      scene.add(g);
      const pad = k.box(0.1, 0.42, 0.4, k.C.pad); pad.rotation.z = -Math.PI / 4; scene.add(pad);
      const foot = k.cyl(0.05, 0.4, k.C.pad); foot.rotation.x = Math.PI / 2; scene.add(foot);
      let set = false;
      return (f) => { if (set) return; set = true; const h = f.world(f.joints.lHip); pad.position.set(h.x + 0.08, h.y - 0.08, 0); const a = f.world(f.joints.lAnk); foot.position.set(a.x + 0.05, a.y + 0.07, 0); };
    },
  },
  preacher_curl: {
    cam: 'side', cues: ['El'], active: ['upperarm', 'forearm'],
    // Upper arms flat on the angled pad. Bottom: elbows almost straight (soft); top: forearms nearly upright.
    A: { yaw: S, pos: [0, 0.6, 0], pitch: 14, lHip: [100, 10], lKnee: 95, lAnk: -4, lSh: [52, 12], lEl: 16 },
    B: { yaw: S, pos: [0, 0.6, 0], pitch: 14, lHip: [100, 10], lKnee: 95, lAnk: -4, lSh: [52, 12], lEl: 118 },
    build: (k, scene, fig) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.1, 0.05, 0.7, k.C.frame2), 0.1, 0.025, 0));
      g.add(k.at(k.box(0.36, 0.07, 0.34, k.C.pad), -0.02, 0.47, 0)); g.add(k.beam([-0.02, 0.05, 0], [-0.02, 0.44, 0], 0.07));
      scene.add(g);
      const pad = k.box(0.06, 0.36, 0.5, k.C.pad); scene.add(pad); let post = null;
      // Jerai Bicep Curl machine (selectorized): stack in front of the arm pad, a cam at the elbows, one lever per side
      // to the handles that turn with the forearms.
      const st = k.stack(0.6); st.position.set(0.62, 0.12, 0); g.add(st);
      [-1, 1].forEach((sd) => g.add(k.beam([0.62, 0.05, 0.16 * sd], [0.62, 1.15, 0.16 * sd], 0.06)));
      const bar = k.cyl(0.02, 0.5, k.C.pad); bar.rotation.x = Math.PI / 2; scene.add(bar);
      const levers = [-1, 1].map(() => rod(k, scene, 0.05)); const cams = [-1, 1].map((sd) => { const c = k.disc(0.07, 0.04, k.C.frame); c.rotation.x = Math.PI / 2; scene.add(c); return c; });
      return (f) => {
        const el = mid(f.world(f.joints.lEl), f.world(f.joints.rEl)), hd = mid(f.world(f.joints.lHand), f.world(f.joints.rHand));
        [-1, 1].forEach((sd, i) => { const z = 0.3 * sd; cams[i].position.set(el.x, el.y - 0.02, z); levers[i](V(el.x, el.y - 0.02, z), V(hd.x, hd.y, z)); });
        const s = mid(f.world(f.joints.lSh), f.world(f.joints.rSh)), e = mid(f.world(f.joints.lEl), f.world(f.joints.rEl));
        const d = e.clone().sub(s); pad.position.copy(s.clone().add(e).multiplyScalar(0.5)).add(V(0.05, -0.06, 0)).setZ(0); pad.rotation.z = Math.atan2(-d.x, d.y);
        if (!post) { const lo = pad.position.clone().add(d.clone().normalize().multiplyScalar(0.16)); post = k.beam([lo.x, 0.05, 0], [lo.x, lo.y, 0], 0.07); scene.add(post); }
        bar.position.copy(hd).setZ(0);
      };
    },
  },
  // ---- Free-hand warm-up moves and the assisted dip (ACE / NSCA technique).
  push_up: {
    cam: 'side', cues: ['El', 'Hip'], active: ['chest', 'upperarm', 'delts'],
    // Top: arms straight (soft elbows) under the shoulders, one line head to heels. Bottom: chest near the floor,
    // elbows ~90 deg and about 45 deg out from the body, hands and toes stay on the floor.
    A: { yaw: S, pos: [-0.02, 0.43, 0], pitch: 68, neck: -20, lHip: [0, 4], lKnee: 0, lAnk: -58, lSh: [68, 18], lEl: 4 },
    B: { yaw: S, pos: [0, 0.285, 0], pitch: 78, neck: -20, lHip: [0, 4], lKnee: 0, lAnk: -68, lSh: [24, 40], lEl: 92 },
    build: (k, scene) => { scene.add(k.at(k.box(1.9, 0.015, 0.8, k.C.pad), -0.2, 0.008, 0)); },
  },
  bw_squat: {
    cam: 'side', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis'], anchor: 'feet',
    // Arms straight forward for balance; bottom: thighs about level with the floor, heels down, back flat.
    A: { yaw: S, pos: [0, 0.99, 0], lSh: [88, 10], lEl: 6 },
    B: { yaw: S, pos: [0, 0.5, 0], pitch: 22, spine: 6, neck: -18, lHip: [92, 14], lKnee: 118, lAnk: 47, lSh: [96, 10], lEl: 6 },
  },
  assisted_dip: {
    cam: 'side', cues: ['El', 'Sh'], active: ['chest', 'upperarm', 'delts'], anchor: 'hands',
    // Kneeling on the help pad, hands on the dip bars. Top: arms straight. Bottom: upper arms level with the floor
    // (elbows ~90 deg), chest leaning a little forward. Not deeper (shoulder strain, NSCA).
    A: { yaw: S, pos: [0, 1.32, 0], pitch: 6, lHip: [0, 6], lKnee: 95, lAnk: -20, lSh: [-4, 14], lEl: 4 },
    B: { yaw: S, pos: [0, 1.02, 0], pitch: 18, lHip: [18, 6], lKnee: 95, lAnk: -20, lSh: [-72, 22], lEl: 96 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.2, 0.06, 0.8, k.C.frame2), -0.1, 0.03, 0));
      [-1, 1].forEach((s) => g.add(k.beam([-0.4, 0.04, 0.34 * s], [-0.4, 2.45, 0.34 * s], 0.08)));
      g.add(k.beam([-0.4, 2.42, -0.4], [-0.4, 2.42, 0.4], 0.07));
      [-1, 1].forEach((s) => g.add(k.beam([-0.4, 2.42, 0.34 * s], [0.12, 2.42, 0.34 * s], 0.06)));
      // Dip bars at hand height, one on each side of the body
      [-1, 1].forEach((s) => g.add(k.beam([-0.4, 1.19, 0.33 * s], [0.18, 1.19, 0.33 * s], 0.05)));
      const st = k.stack(0.7); st.position.set(-0.55, 0.12, 0); g.add(st);
      scene.add(g);
      const pad = k.box(0.42, 0.07, 0.36, k.C.pad); scene.add(pad);
      const arm = k.box(0.05, 0.05, 0.05, k.C.frame); scene.add(arm);
      return (fig) => { const kn = mid(fig.world(fig.joints.lKnee), fig.world(fig.joints.rKnee)); pad.position.set(kn.x - 0.12, kn.y - 0.09, 0); arm.position.set(-0.35, kn.y - 0.12, 0); arm.scale.x = 2; };
    },
  },
  // ---- New exercises (On Focus days). Key angles follow ACE / NSCA technique notes.
  arm_warmup: {
    cam: 'front', cues: ['Sh'], active: ['delts'], anchor: null, cycle: 1.6,
    pose: (t) => { const a = t * 2 * Math.PI; return { yaw: 0, pos: [0, 0.99, 0], lSh: [10 + 25 * Math.sin(a), 80 + 12 * Math.cos(a)], lEl: 6 }; },
  },
  incline_db_press: {
    cam: 'side', cues: ['El'], active: ['chest', 'delts', 'upperarm'],
    // Bench at ~30 deg. Top: arms straight over the upper chest. Bottom: dumbbells beside the chest, elbows ~45 deg from the body.
    A: { yaw: S, pos: [0.02, 0.72, 0], pitch: -60, neck: 12, lHip: [5, 12], lKnee: 75, lAnk: 6, lSh: [96, 1], lEl: 10 },
    B: { yaw: S, pos: [0.02, 0.72, 0], pitch: -60, neck: 12, lHip: [5, 12], lKnee: 75, lAnk: 6, lSh: [8, 48, -6], lEl: 96 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(0.5, 0.08, 0.3, k.C.pad), 0.2, 0.47, 0));
      g.add(k.at(k.box(0.85, 0.08, 0.3, k.C.pad), -0.27, 0.72, 0, 0, 0, -0.52));
      g.add(k.beam([-0.55, 0.02, 0], [-0.45, 0.62, 0], 0.07)); g.add(k.beam([0.3, 0.02, 0], [0.3, 0.43, 0], 0.07));
      scene.add(g);
      const d1 = k.dumbbell(0.3), d2 = k.dumbbell(0.3); [d1, d2].forEach((d) => { d.rotation.x = Math.PI / 2; scene.add(d); });
      return (fig) => { d1.position.copy(fig.world(fig.joints.lHand)); d2.position.copy(fig.world(fig.joints.rHand)); };
    },
  },
  cable_fly: {
    cam: 'front3', camDir: [0.35, 0.22, 1], cues: ['El'], active: ['chest', 'delts'], anchor: null,
    // Elbows keep the same small bend (~15 deg); the hands meet in front of the chest.
    A: { lAnk: 10, yaw: 0, pos: [0, 0.99, 0], pitch: 8, lHip: [4, 6], rHip: [-10, 6], lKnee: 6, lSh: [80, 0, -70], lEl: 16 },
    B: { lAnk: 10, yaw: 0, pos: [0, 0.99, 0], pitch: 8, lHip: [4, 6], rHip: [-10, 6], lKnee: 6, lSh: [80, 0, 30], lEl: 16 },
    build: (k, scene) => ftPair(k, scene, 1.45),
  },
  // Login page mascot: standing dumbbell curl, palms up. Elbows stay at the sides (~10 deg forward), elbow ~140 deg at the top,
  // soft (not locked) at the bottom (ACE: biceps curl). The biceps bulge swells and glows at the top (pump).
  login_curl: {
    cam: 'front3', cues: [], active: ['biceps'], anchor: null, pump: true, minY: 0.82, camDir: [1, 0.16, 0.7],
    A: { yaw: 0, pos: [0, 0.99, 0], lSh: [4, 10], lEl: 8, lHip: [0, 4] },
    B: { yaw: 0, pos: [0, 0.99, 0], lSh: [12, 10], lEl: 138, lHip: [0, 4] },
    build: (k, scene) => {
      const d1 = k.dumbbell(0.26), d2 = k.dumbbell(0.26); scene.add(d1); scene.add(d2); // underhand grip: handle runs side to side
      d1.rotation.z = Math.PI / 2; d2.rotation.z = Math.PI / 2;
      return (fig) => { d1.position.copy(fig.world(fig.joints.lHand)); d2.position.copy(fig.world(fig.joints.rHand)); };
    },
  },
  hammer_curl: {
    cam: 'side', cues: ['El'], active: ['upperarm', 'forearm'], anchor: null,
    A: { yaw: S, pos: [0, 0.99, 0], lSh: [4, 8], lEl: 6 },
    B: { yaw: S, pos: [0, 0.99, 0], lSh: [12, 8], lEl: 132 },
    build: (k, scene) => {
      const d1 = k.dumbbell(0.24), d2 = k.dumbbell(0.24); scene.add(d1); scene.add(d2); // neutral grip: handle vertical
      d1.rotation.z = Math.PI / 2; d2.rotation.z = Math.PI / 2;
      return (fig) => { d1.position.copy(fig.world(fig.joints.lHand)); d2.position.copy(fig.world(fig.joints.rHand)); };
    },
  },
  overhead_triceps: {
    cam: 'side', cues: ['El'], active: ['upperarm'], anchor: null,
    // Facing away from a low pulley, staggered stance, upper arms by the ears; only the elbows move.
    A: { lAnk: 8, yaw: S, pos: [0, 0.97, 0], pitch: 14, neck: -10, lHip: [20, 4], rHip: [-14, 4], lKnee: 14, rKnee: 6, lSh: [160, 10], lEl: 130 },
    B: { lAnk: 8, yaw: S, pos: [0, 0.97, 0], pitch: 14, neck: -10, lHip: [20, 4], rHip: [-14, 4], lKnee: 14, rKnee: 6, lSh: [168, 10], lEl: 8 },
    build: (k, scene) => {
      const g = new THREE.Group();
      ftTower(k, scene, V(1, 0, 0), [V(-0.7, 0.15, 0)]);
      const ropes = [0, 1].map(() => { const r = k.cyl(0.018, 0.16, k.C.pad); scene.add(r); return r; });
      const c = k.cable(scene);
      return (fig) => { const a = fig.world(fig.joints.lHand), b = fig.world(fig.joints.rHand); ropes[0].position.copy(a); ropes[1].position.copy(b); c(V(-0.7, 0.15, 0), mid(a, b)); };
    },
  },
  dead_bug: {
    cam: 'side', cues: ['Hip', 'Knee'], active: ['abs'], anchor: null,
    // On the back, low back pressed down. Start: arms up, hips and knees 90 deg. Out: one arm overhead, the opposite leg long.
    A: { yaw: S, pos: [0, 0.11, 0], pitch: -90, neck: 8, lHip: [90, 6], lKnee: 90, rHip: [90, 6], rKnee: 90, lAnk: 0, lSh: [90, 6], rSh: [90, 6], lEl: 2, rEl: 2 },
    B: { yaw: S, pos: [0, 0.11, 0], pitch: -90, neck: 8, lHip: [90, 6], lKnee: 90, rHip: [18, 6], rKnee: 6, lAnk: 0, lSh: [168, 6], rSh: [90, 6], lEl: 2, rEl: 2 },
    build: (k, scene) => { scene.add(k.at(k.box(1.9, 0.015, 0.7, k.C.pad), 0, 0.008, 0)); },
  },
  side_plank: {
    cam: 'front', cues: ['Hip'], active: ['abs', 'pelvis'], hold: true,
    // Lying on the side, support hand under the shoulder, body in one straight line.
    A: { yaw: 0, pos: [0, 0.42, 0], roll: 72, lHip: [0, 2], lKnee: 0, lSh: [0, 6], lEl: 0, rSh: [0, 90], rEl: 90 },
    B: { yaw: 0, pos: [0, 0.43, 0], roll: 72, lHip: [0, 3], lKnee: 0, lSh: [0, 8], lEl: 0, rSh: [0, 90], rEl: 90 },
    build: (k, scene) => { scene.add(k.at(k.box(1.9, 0.015, 0.7, k.C.pad), 0.15, 0.008, 0)); },
  },
  // ---- More free-hand warm-ups (ACE / NSCA technique). Angles checked with the pose solver: feet flat, nothing under the mat.
  glute_bridge: {
    cam: 'side', cues: ['Hip', 'Knee'], active: ['pelvis', 'thigh'], anchor: 'feet',
    // On the back, knees bent, feet flat. Top: shoulders, hips and knees in one straight line, knees ~90 deg (ACE).
    A: { yaw: S, pos: [0, 0.11, 0], pitch: -90, neck: 8, lHip: [45, 8], lKnee: 100, lAnk: -10, lSh: [0, 12], lEl: 0 },
    B: { yaw: S, pos: [-0.03, 0.27, 0], pitch: -112, neck: 26, lHip: [0, 8], lKnee: 87, lAnk: -27, lSh: [-28, 12], lEl: 0 },
    build: (k, scene) => { scene.add(k.at(k.box(1.9, 0.015, 0.7, k.C.pad), 0, 0.008, 0)); },
  },
  reverse_lunge: {
    cam: 'side', cues: ['Knee'], active: ['thigh', 'pelvis'], anchor: 'lfoot',
    // Step the right leg back; bottom: both knees ~90 deg, front knee over the front ankle, back knee ~6 cm above
    // the floor, torso upright (ACE reverse lunge). The front foot stays planted.
    A: { yaw: S, pos: [0, 0.99, 0], pitch: 0, lHip: [0, 6], lKnee: 0, lAnk: 0, rHip: [0, 6], rKnee: 0, rAnk: 0, lSh: [4, 8], lEl: 6 },
    B: { yaw: S, pos: [-0.4, 0.59, 0], pitch: 5, lHip: [90, 6], lKnee: 88, lAnk: -9, rHip: [5, 6], rKnee: 88, rAnk: -60, lSh: [4, 8], lEl: 6 },
    cycle: 3.2,
    // The back foot lifts while it travels (knee bends a little more mid-step), so the toes never cut through the floor.
    pose: (t) => {
      const { A, B } = ANIMS.reverse_lunge; const p = 0.5 - 0.5 * Math.cos(2 * Math.PI * t), L = (a, b) => a + (b - a) * p, o = {};
      for (const k in B) o[k] = Array.isArray(B[k]) ? B[k].map((v, i) => L(A[k][i], v)) : typeof B[k] === 'number' ? L(A[k], B[k]) : B[k];
      const sw = Math.sqrt(Math.sin(Math.PI * p)); o.rKnee += 45 * sw; o.rHip[0] -= 10 * sw; return o;
    },
  },
  prone_ytw: {
    cam: 'front3', camDir: [0.3, 1.2, 0.55], cues: ['Sh'], active: ['back', 'delts'], anchor: null, cycle: 4.5,
    // Face down. Y (arms overhead, ~45 deg out), T (straight out to the sides), W (elbows bent, hands by the head):
    // each one lifted a few cm with the shoulder blades pulled down and together, then lowered. Chest stays on the mat.
    pose: (t) => {
      const P = [[184, 45, 0, 0], [90, 90, -10, 0], [20, 70, -48, 90]], UP = [[15, 0, 0], [0, 0, -12], [0, 0, -15]];
      const seg = Math.min(2, Math.floor(t * 3)), u = t * 3 - seg, a = P[(seg + 2) % 3], b = P[seg];
      const m = Math.min(1, u / 0.25), s = m * m * (3 - 2 * m), e = (i) => a[i] + (b[i] - a[i]) * s;
      const lift = u < 0.25 ? 0 : Math.sin(Math.PI * (u - 0.25) / 0.75), arc = u < 0.25 ? Math.sin(Math.PI * m) : 0;
      return { yaw: S, pos: [0, 0.13, 0], pitch: 90, neck: -10, lHip: [0, 4], lKnee: 0, lAnk: -70, lSh: [e(0) + UP[seg][0] * lift, e(1), e(2) + UP[seg][2] * lift - 25 * arc], lEl: e(3) };
    },
    build: (k, scene) => { scene.add(k.at(k.box(1.9, 0.015, 0.9, k.C.pad), 0, 0.008, 0)); },
  },
  bw_calf_raise: {
    cam: 'side', cues: ['Knee'], active: ['calf'], anchor: null,
    // Knees soft; rise straight up onto the balls of the feet, pause, lower the heels slowly.
    A: { yaw: S, pos: [0, 0.98, 0], lKnee: 4, lAnk: 0, lSh: [4, 10], lEl: 6 },
    B: { yaw: S, pos: [0, 1.07, 0], lKnee: 4, lAnk: -32, lSh: [4, 10], lEl: 6 },
  },
  // ---- Cool-down stretches: held still (ACSM: hold 10-30 s at mild tightness). Solved so feet, knees and hands rest on the floor.
  calf_stretch: {
    cam: 'side', cues: ['Knee'], active: ['calf'], hold: true, anchor: null,
    // Hands on the wall at shoulder height, left foot forward with the knee bent, right leg straight back, right heel down.
    A: { yaw: S, pos: [0, 0.91, 0], pitch: 13, lHip: [40, 4], lKnee: 19, lAnk: 11, rHip: [-6, 4], rKnee: 2, rAnk: 17, lSh: [94, 12], lEl: 18 },
    B: { yaw: S, pos: [0, 0.905, 0], pitch: 14, lHip: [41, 4], lKnee: 20, lAnk: 12, rHip: [-6, 4], rKnee: 2, rAnk: 18, lSh: [94, 12], lEl: 18 },
    build: (k, scene) => { scene.add(k.at(k.box(0.06, 2.2, 1.4, k.C.frame2), 0.7, 1.1, 0)); },
  },
  quad_stretch: {
    cam: 'side', cues: ['Knee'], cueSide: 'l', active: ['thigh'], hold: true, anchor: null,
    // Standing on the right leg; left hand holds the left ankle, heel toward the glute, knees side by side, thigh straight down.
    A: { yaw: S, pos: [0, 0.99, 0], lHip: [-1, 2], lKnee: 145, lAnk: -7, rHip: [0, 4], rKnee: 3, lSh: [-25, 0, 0], lEl: 0, rSh: [20, 70], rEl: 10 },
    B: { yaw: S, pos: [0, 0.99, 0], lHip: [-4, 2], lKnee: 147, lAnk: -7, rHip: [0, 4], rKnee: 3, lSh: [-27, 0, 0], lEl: 0, rSh: [20, 70], rEl: 10 },
  },
  chest_stretch: {
    cam: 'side', camDir: [-0.55, 0.2, 1], cues: ['El'], cueSide: 'l', active: ['chest', 'delts'], hold: true, anchor: null,
    // Hands clasped behind the low back, arms straight, lifted a little; chest up.
    A: { yaw: S, pos: [0, 0.99, 0], lSh: [-46, -10, -17], lEl: 16 },
    B: { yaw: S, pos: [0, 0.99, 0], lSh: [-51, -10, -17], lEl: 17 },
  },
  hip_flexor_stretch: {
    cam: 'side', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis'], hold: true, anchor: null,
    // Half-kneeling: right knee on the mat under the hip, left knee ~90 deg over the ankle, hips forward, body upright.
    A: { yaw: S, pos: [-0.14, 0.52, 0], pitch: 4, lHip: [94, 6], lKnee: 87, lAnk: -3, rHip: [-10, 6], rKnee: 85, rAnk: -40, lSh: [27, 10], lEl: 44 },
    B: { yaw: S, pos: [-0.13, 0.52, 0], pitch: 3, lHip: [93, 6], lKnee: 87, lAnk: -3, rHip: [-12, 6], rKnee: 86, rAnk: -40, lSh: [27, 10], lEl: 44 },
    build: (k, scene) => { scene.add(k.at(k.box(1.6, 0.015, 0.7, k.C.pad), -0.1, 0.008, 0)); },
  },
  childs_pose: {
    cam: 'side', cues: ['Hip'], active: ['back'], hold: true, anchor: null,
    // Knees on the mat, hips back over the heels, chest down to the thighs, arms long in front, palms on the mat.
    A: { yaw: S, pos: [-0.14, 0.205, 0], pitch: 86, neck: 22, lHip: [158, 14], lKnee: 163, lAnk: -90, lSh: [160, 12], lEl: 1 },
    B: { yaw: S, pos: [-0.14, 0.205, 0], pitch: 87, neck: 22, lHip: [158, 14], lKnee: 163, lAnk: -90, lSh: [162, 12], lEl: 1 },
    build: (k, scene) => { scene.add(k.at(k.box(1.9, 0.015, 0.7, k.C.pad), 0.1, 0.008, 0)); },
  },
  hamstring_stretch: {
    cam: 'front3', camDir: [0.6, 0.35, 0.8], cues: ['Hip', 'Knee'], active: ['thigh'], hold: true, anchor: null,
    // Seated: left leg straight on the mat, right sole against the left inner thigh, hinge forward from the hips
    // with a long back, hands on the left shin.
    A: { yaw: S, pos: [0, 0.25, 0], pitch: 38, neck: -10, lHip: [119, 4], lKnee: 3, lAnk: 10, rHip: [40, 70], rKnee: 113, rAnk: 0, lSh: [63, 10], lEl: 40 },
    B: { yaw: S, pos: [0, 0.25, 0], pitch: 40, neck: -10, lHip: [121, 4], lKnee: 3, lAnk: 10, rHip: [40, 70], rKnee: 113, rAnk: 0, lSh: [65, 10], lEl: 40 },
    build: (k, scene) => { scene.add(k.at(k.box(1.9, 0.015, 0.8, k.C.pad), 0.2, 0.008, 0)); },
  },
  cable_crunch: {
    cam: 'side', cues: ['Hip'], active: ['abs'], anchor: null,
    // Kneeling, hips stay over the knees; the spine curls down, the rope stays beside the head.
    A: { yaw: S, pos: [0, 0.55, 0], pitch: 20, spine: 4, neck: -10, lHip: [20, 8], lKnee: 92, lAnk: -60, lSh: [150, 18], lEl: 130 },
    B: { yaw: S, pos: [0, 0.53, 0], pitch: 46, spine: 40, neck: 10, lHip: [46, 8], lKnee: 92, lAnk: -60, lSh: [120, 18], lEl: 130 },
    build: (k, scene) => {
      const g = new THREE.Group();
      ftTower(k, scene, V(-1, 0, 0), [V(0.7, 2.1, 0)]);
      g.add(k.at(k.box(0.5, 0.03, 0.5, k.C.pad), -0.2, 0.015, 0));
      scene.add(g);
      const c = k.cable(scene);
      return (fig) => { const h = mid(fig.world(fig.joints.lHand), fig.world(fig.joints.rHand)); c(V(0.7, 2.1, 0), h); };
    },
  },
  pallof_press: {
    cam: 'front3', cues: ['El'], active: ['abs'], anchor: null,
    // Side-on to the cable; press the hands straight out from the chest and resist the turn.
    A: { lAnk: 4, yaw: 0, pos: [0, 0.97, 0], lHip: [6, 8], lKnee: 10, lSh: [30, 4, 40], lEl: 100 },
    B: { lAnk: 4, yaw: 0, pos: [0, 0.97, 0], lHip: [6, 8], lKnee: 10, lSh: [88, 4, 22], lEl: 6 },
    build: (k, scene) => {
      const g = new THREE.Group();
      ftTower(k, scene, V(0, 0, 1), [V(0, 1.3, -0.9)]);
      const hd = k.cyl(0.02, 0.14, k.C.pad); scene.add(hd);
      const c = k.cable(scene);
      return (fig) => { const h = mid(fig.world(fig.joints.lHand), fig.world(fig.joints.rHand)); hd.position.copy(h); c(V(0, 1.3, -0.9), h); };
    },
  },
  tbar_row: {
    // Chest-supported: chest rests on a pad at ~45 deg, arms hang straight down, then pull the elbows back.
    cam: 'side', cues: ['El'], active: ['back', 'upperarm'],
    A: { yaw: S, pos: [0, 1.0, 0], pitch: 45, neck: -20, lHip: [57, 8], lKnee: 42, lAnk: 30, lSh: [45, 10], lEl: 2 },
    B: { yaw: S, pos: [0, 1.0, 0], pitch: 45, neck: -20, lHip: [57, 8], lKnee: 42, lAnk: 30, lSh: [-28, 26], lEl: 100 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(0.3, 0.06, 0.5, k.C.pad), -0.25, 0.1, 0));
      g.add(k.beam([-0.4, 0.04, 0], [1.2, 0.04, 0], 0.08));
      g.add(k.beam([1.15, 0.04, 0], [1.15, 0.2, 0], 0.08));
      scene.add(g);
      // Chest pad follows the torso so it always sits on the chest at the same angle.
      const pad = k.box(0.4, 0.52, 0.08, k.C.pad); scene.add(pad);
      const posts = [-1, 1].map(() => { const b = k.box(0.05, 1, 0.05, k.C.frame); scene.add(b); return b; });
      // Lever pivots at the front on the floor; handles sit under the chest, plates on a horn near them.
      const piv = V(1.15, 0.2, 0);
      const lever = new THREE.Group(); const lb = k.box(1, 0.06, 0.06, k.C.frame); lever.add(lb); scene.add(lever);
      const h = k.cyl(0.018, 0.62, k.C.metal); h.rotation.x = Math.PI / 2; scene.add(h);
      const horn = k.cyl(0.02, 0.5, k.C.metal); horn.rotation.x = Math.PI / 2; scene.add(horn);
      const plates = [-1, 1].map(() => { const p = k.disc(0.13, 0.04, k.C.plate); p.rotation.x = Math.PI / 2; scene.add(p); return p; });
      const up = V(0, 1, 0);
      return (fig) => {
        const ch = fig.joints.chest; const q = ch.getWorldQuaternion(new THREE.Quaternion());
        pad.position.copy(ch.localToWorld(V(0, 0.08, 0.17))); pad.position.z = 0; pad.quaternion.copy(q);
        const under = ch.localToWorld(V(0, 0.02, 0.22));
        posts.forEach((b, i) => { const foot = V(0.95, 0.04, i ? 0.16 : -0.16), top = V(under.x, under.y, foot.z); const d = top.clone().sub(foot);
          b.position.copy(foot).add(top).multiplyScalar(0.5); b.scale.y = d.length(); b.quaternion.setFromUnitVectors(up, d.normalize()); });
        const p = mid(fig.world(fig.joints.lHand), fig.world(fig.joints.rHand)).add(V(0, -0.04, 0)); p.z = 0;
        h.position.copy(p);
        const d = p.clone().sub(piv), len = d.length(); const dir = d.clone().normalize();
        lever.position.copy(piv).add(p).multiplyScalar(0.5); lb.scale.x = len; lever.rotation.z = Math.atan2(d.y, d.x);
        const hp = p.clone().sub(dir.clone().multiplyScalar(0.3)); horn.position.copy(hp);
        plates.forEach((pl, i) => pl.position.set(hp.x, hp.y, i ? 0.2 : -0.2));
      };
    },
  },
  // ---- Jerai Functional Trainer chart (sticker 436): 24 moves, Start / Finish pictures. Key angles: ACE / NSCA.
  ft_kneel_pulldown: {
    // Kneel facing the tower, a handle in each hand from the two high pulleys; pull the elbows down to the sides.
    cam: 'front3', camDir: [0.35, 0.22, 1], cues: ['El'], active: ['back', 'upperarm'], anchor: null,
    A: { yaw: 180, pos: [0, 0.57, 0], pitch: -6, lHip: [0, 8], lKnee: 90, lAnk: -60, lSh: [0, 150], lEl: 10 },
    B: { yaw: 180, pos: [0, 0.57, 0], pitch: -10, lHip: [0, 8], lKnee: 90, lAnk: -60, lSh: [0, 35, -10], lEl: 120 },
    build: (k, scene) => { scene.add(k.at(k.box(0.5, 0.03, 0.5, k.C.pad), 0, 0.015, 0.2)); return ftRig(k, scene, V(0, 0, 1), [V(0.55, 2.05, -0.6), V(-0.55, 2.05, -0.6)]); },
  },
  ft_crossover: {
    // Pectoral crossover: high pulleys, small step forward, slight lean; hands sweep down and meet in front of the hips.
    cam: 'front3', camDir: [0.35, 0.22, 1], cues: ['El'], active: ['chest', 'delts'], anchor: null,
    A: { yaw: 0, pos: [0, 0.98, 0.1], pitch: 14, lHip: [10, 6], rHip: [-12, 6], lKnee: 10, lAnk: 6, lSh: [110, 0, -70], lEl: 18 },
    B: { yaw: 0, pos: [0, 0.98, 0.1], pitch: 14, lHip: [10, 6], rHip: [-12, 6], lKnee: 10, lAnk: 6, lSh: [48, 0, 28], lEl: 18 },
    build: (k, scene) => ftPair(k, scene, 2.0),
  },
  ft_incline_crossover: {
    // Low-to-high crossover: low pulleys, hands start low beside the hips and sweep up to meet at chin height.
    cam: 'front3', camDir: [0.35, 0.22, 1], cues: ['El'], active: ['chest', 'delts'], anchor: null,
    A: { yaw: 0, pos: [0, 0.98, 0.1], pitch: 4, lHip: [10, 6], rHip: [-12, 6], lKnee: 10, lAnk: 6, lSh: [10, 0, -40], lEl: 18 },
    B: { yaw: 0, pos: [0, 0.98, 0.1], pitch: 4, lHip: [10, 6], rHip: [-12, 6], lKnee: 10, lAnk: 6, lSh: [112, 0, 26], lEl: 18 },
    build: (k, scene) => ftPair(k, scene, 0.15),
  },
  ft_chest_press: {
    // Standing chest press: facing away from the tower, handles at chest height, press forward until the arms are long.
    cam: 'front3', camDir: [0.35, 0.22, 1], cues: ['El'], active: ['chest', 'upperarm'], anchor: null,
    A: { yaw: 0, pos: [0, 0.98, 0.15], pitch: 10, lHip: [14, 6], rHip: [-12, 6], lKnee: 12, lAnk: 6, lSh: [70, 0, -50], lEl: 100 },
    B: { yaw: 0, pos: [0, 0.98, 0.15], pitch: 10, lHip: [14, 6], rHip: [-12, 6], lKnee: 12, lAnk: 6, lSh: [82, 0, 14], lEl: 10 },
    build: (k, scene) => ftPair(k, scene, 1.35),
  },
  ft_rear_delt_fly: {
    // Facing the tower, cables crossed at shoulder height (left hand holds the right cable); open the arms wide.
    cam: 'front3', camDir: [0.35, 0.22, 1], cues: ['El'], active: ['delts', 'back'], anchor: null,
    A: { yaw: 180, pos: [0, 0.98, 0.35], lKnee: 6, lSh: [86, 0, 26], lEl: 10 },
    B: { yaw: 180, pos: [0, 0.98, 0.35], lKnee: 6, lSh: [86, 0, -80], lEl: 10 },
    build: (k, scene) => ftRig(k, scene, V(0, 0, 1), [V(0.55, 1.55, -0.3), V(-0.55, 1.55, -0.3)], 'cross'),
  },
  ft_shoulder_press: {
    // Facing away from the tower, low pulleys, handles at the shoulders; press straight up, elbows soft at the top.
    cam: 'front3', camDir: [0.35, 0.22, 1], cues: ['El'], active: ['delts', 'upperarm'], anchor: null,
    A: { yaw: 0, pos: [0, 0.98, 0], lHip: [6, 8], rHip: [-6, 8], lKnee: 6, lSh: [10, 88, -20], lEl: 100 },
    B: { yaw: 0, pos: [0, 0.98, 0], lHip: [6, 8], rHip: [-6, 8], lKnee: 6, lSh: [10, 165, -10], lEl: 12 },
    build: (k, scene) => ftPair(k, scene, 0.15, 'pair', -0.25, 0.6),
  },
  ft_lateral_raise: {
    // Side-on, low pulley, the far hand holds the handle across the front of the body; raise it out to shoulder height.
    cam: 'front', cues: ['El'], side: 'r', active: ['delts'], anchor: null,
    A: { yaw: 0, pos: [0, 0.98, 0], lKnee: 4, lSh: [10, 30], lEl: 20, rSh: [14, -10, 18], rEl: 14 },
    B: { yaw: 0, pos: [0, 0.98, 0], lKnee: 4, lSh: [10, 30], lEl: 20, rSh: [10, 86], rEl: 14 },
    build: (k, scene) => ftRig(k, scene, V(-1, 0, 0), [V(0.7, 0.15, 0.05)], 'r'),
  },
  ft_upright_row: {
    // Facing the tower, short bar from the low pulley; lift the elbows out to shoulder height, not higher (NSCA).
    cam: 'front3', camDir: [0.35, 0.22, 1], cues: ['El'], active: ['delts', 'back'], anchor: null,
    A: { yaw: 180, pos: [0, 0.98, 0.45], lKnee: 6, lSh: [6, 10, 20], lEl: 6 },
    B: { yaw: 180, pos: [0, 0.98, 0.45], lKnee: 6, lSh: [20, 80, 10], lEl: 120 },
    build: (k, scene) => ftRig(k, scene, V(0, 0, 1), [V(0, 0.15, -0.25)], 'bar'),
  },
  ft_shrug: {
    // Handles from the low pulleys in each hand, arms long; lift the shoulders straight up toward the ears.
    cam: 'front3', camDir: [0.35, 0.22, 1], cues: [], active: ['back', 'delts'], anchor: null, shrug: true,
    A: { yaw: 0, pos: [0, 0.98, 0], lKnee: 4, lSh: [4, 10], lEl: 4 },
    B: { yaw: 0, pos: [0, 0.98, 0], lKnee: 4, lSh: [4, 10], lEl: 4 },
    build: (k, scene, fig) => {
      const up = ftPair(k, scene, 0.15, 'pair', -0.2, 0.55); const sh = [fig.joints.lSh, fig.joints.rSh]; const y0 = sh.map((j) => j.position.y);
      // the mannequin has no shoulder-blade joint: lift both shoulders straight up by ~4 cm at the top
      return (f, ph) => { sh.forEach((j, i) => { j.position.y = y0[i] + 0.04 * (ph || 0); }); f.root.updateMatrixWorld(true); up(f); };
    },
  },
  ft_kickback: {
    // Bent over facing the tower, one handle from the low pulley, upper arm along the body; straighten the elbow back.
    cam: 'side', cues: ['El'], side: 'r', active: ['upperarm'], anchor: null,
    A: { yaw: S, pos: [0, 0.94, 0], pitch: 50, neck: -25, lHip: [70, 6], rHip: [40, 6], lKnee: 30, rKnee: 12, lAnk: 16, lSh: [50, 10], lEl: 40, rSh: [-38, 8], rEl: 95 },
    B: { yaw: S, pos: [0, 0.94, 0], pitch: 50, neck: -25, lHip: [70, 6], rHip: [40, 6], lKnee: 30, rKnee: 12, lAnk: 16, lSh: [50, 10], lEl: 40, rSh: [-42, 8], rEl: 4 },
    build: (k, scene) => ftRig(k, scene, V(-1, 0, 0), [V(0.75, 0.15, 0)], 'r'),
  },
  ft_bent_row: {
    // Facing the tower, hips back, flat back at ~45 deg, short bar from the low pulley; pull the bar to the belly.
    cam: 'side', cues: ['El', 'Hip'], active: ['back', 'upperarm'], anchor: null,
    A: { yaw: S, pos: [-0.05, 0.94, 0], pitch: 45, neck: -25, lHip: [62, 8], lKnee: 26, lAnk: 14, lSh: [62, 8], lEl: 4 },
    B: { yaw: S, pos: [-0.05, 0.94, 0], pitch: 45, neck: -25, lHip: [62, 8], lKnee: 26, lAnk: 14, lSh: [-22, 18], lEl: 100 },
    build: (k, scene) => ftRig(k, scene, V(-1, 0, 0), [V(0.8, 0.15, 0)], 'bar'),
  },
  ft_wood_chop: {
    // Side-on, both hands on one handle from the HIGH pulley; chop down across the body to the far knee, turning
    // through the trunk and pivoting the back foot. Arms stay long.
    cam: 'front', cues: [], active: ['abs', 'delts'], anchor: null,
    A: { yaw: 0, pos: [0, 0.98, 0], twist: 60, lHip: [0, 14], lKnee: 6, lSh: [135, 0, 22], lEl: 8 },
    B: { yaw: 0, pos: [0, 0.9, 0], pitch: 18, twist: -45, lHip: [34, 14], lKnee: 40, lAnk: 20, lSh: [40, 0, 20], lEl: 8 },
    build: (k, scene) => ftRig(k, scene, V(-1, 0, 0), [V(0.8, 2.05, 0)], 'grip'),
  },
  ft_reverse_chop: {
    // The same move from the LOW pulley: start low beside the near knee, lift across to above the far shoulder.
    cam: 'front', cues: [], active: ['abs', 'delts'], anchor: null,
    A: { yaw: 0, pos: [0, 0.9, 0], pitch: 18, twist: 45, lHip: [34, 14], lKnee: 40, lAnk: 20, lSh: [40, 0, 20], lEl: 8 },
    B: { yaw: 0, pos: [0, 0.98, 0], twist: -60, lHip: [0, 14], lKnee: 6, lSh: [135, 0, 22], lEl: 8 },
    build: (k, scene) => ftRig(k, scene, V(-1, 0, 0), [V(0.8, 0.15, 0)], 'grip'),
  },
  ft_torso_rotation: {
    // Side-on, handle at chest height held with straight arms in front of the chest; turn the trunk away, hips still.
    cam: 'front', cues: [], active: ['abs'], anchor: null,
    A: { yaw: 0, pos: [0, 0.97, 0], twist: 40, lHip: [4, 12], lKnee: 12, lSh: [86, 0, 30], lEl: 6 },
    B: { yaw: 0, pos: [0, 0.97, 0], twist: -40, lHip: [4, 12], lKnee: 12, lSh: [86, 0, 30], lEl: 6 },
    build: (k, scene) => ftRig(k, scene, V(-1, 0, 0), [V(0.8, 1.3, 0)], 'grip'),
  },
  ft_calf_raise: {
    // Handles from the low pulleys in each hand; rise straight up onto the toes, pause, lower the heels slowly.
    cam: 'side', cues: ['Knee'], active: ['calf'], anchor: null,
    A: { yaw: 0, pos: [0, 0.98, 0], lKnee: 4, lAnk: 0, lSh: [4, 10], lEl: 6 },
    B: { yaw: 0, pos: [0, 1.07, 0], lKnee: 4, lAnk: -32, lSh: [4, 10], lEl: 6 },
    camDir: [1, 0.2, 0.45],
    build: (k, scene) => ftPair(k, scene, 0.15, 'pair', -0.2, 0.55),
  },
  ft_squat: {
    // Facing the tower, both hands on one handle from the low pulley held at the chest; squat to about parallel.
    cam: 'side', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.99, 0], lSh: [30, 12], lEl: 130 },
    B: { yaw: S, pos: [0, 0.52, 0], pitch: 22, spine: 6, neck: -18, lHip: [90, 14], lKnee: 115, lAnk: 45, lSh: [40, 12], lEl: 120 },
    build: (k, scene) => ftRig(k, scene, V(-1, 0, 0), [V(0.8, 0.15, 0)], 'grip'),
  },
  ft_glute_kick: {
    // Facing the tower, ankle strap on the left leg from the low pulley; kick the straight leg back from the hip,
    // no arch in the low back (ACE cable kickback).
    cam: 'side', cues: ['Hip'], active: ['pelvis'], anchor: null,
    A: { yaw: S, pos: [0, 0.98, 0], pitch: 10, lHip: [8, 4], rHip: [10, 4], lKnee: 8, rKnee: 8, lSh: [60, 12], lEl: 20 },
    B: { yaw: S, pos: [0, 0.98, 0], pitch: 10, lHip: [-28, 4], rHip: [10, 4], lKnee: 8, rKnee: 8, lSh: [60, 12], lEl: 20 },
    build: (k, scene) => {
      const p = V(0.75, 0.12, 0.08); ftTower(k, scene, V(-1, 0, 0), [p]);
      const line = k.cable(scene); const cuff = k.box(0.1, 0.06, 0.1, k.C.pad); scene.add(cuff);
      return (fig) => { const a = fig.world(fig.joints.lAnk).add(V(0, 0.04, 0)); cuff.position.copy(a); line(p, a); };
    },
  },
  // ---- Smith machine, half rack, barbell / EZ and dumbbell moves. Key angles: NSCA Essentials (4th ed.), ACE library.
  smith_bench: {
    // Flat bench under the Smith bar: bar over the lower chest, elbows ~45-60 deg from the body; the bar runs on rails.
    cam: 'front3', cues: ['El'], active: ['chest', 'delts', 'upperarm'],
    A: { yaw: S, pos: [0.05, 0.58, 0], pitch: -90, neck: 10, lHip: [-14, 12], lKnee: 76, lAnk: 6, lSh: [86, 22], lEl: 10 },
    B: { yaw: S, pos: [0.05, 0.58, 0], pitch: -90, neck: 10, lHip: [-14, 12], lKnee: 76, lAnk: 6, lSh: [-5, 58, -6], lEl: 98 },
    build: (k, scene) => { sceneWith(k, scene, smithFrame, (k2, g) => flatBench(k2, g)); return handBar(k, scene, 1.5, 0.2, true); },
  },
  smith_row: {
    // Bent-over row on the Smith: hips back, flat back ~45 deg, pull the bar to the belly; the rails keep the bar path.
    cam: 'front3', cues: ['El', 'Hip'], active: ['back', 'upperarm'], anchor: 'feet',
    A: { yaw: S, pos: [-0.05, 0.94, 0], pitch: 45, neck: -25, lHip: [62, 8], lKnee: 26, lAnk: 14, lSh: [62, 14], lEl: 4 },
    B: { yaw: S, pos: [-0.05, 0.94, 0], pitch: 45, neck: -25, lHip: [62, 8], lKnee: 26, lAnk: 14, lSh: [-22, 22], lEl: 100 },
    build: (k, scene) => { sceneWith(k, scene, smithFrame); return handBar(k, scene, 1.5, 0.2, true); },
  },
  smith_split_squat: {
    // Split stance under the bar, front shin near vertical; drop the back knee toward the floor, both knees ~90 deg.
    cam: 'front3', cues: ['Knee'], active: ['thigh', 'pelvis'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.95, 0], lHip: [22, 6], rHip: [-24, 6], lKnee: 8, rKnee: 10, lAnk: 6, rAnk: -20, lSh: [-10, 62], lEl: 118 },
    B: { yaw: S, pos: [0, 0.6, 0], pitch: 4, lHip: [82, 6], rHip: [-8, 6], lKnee: 90, rKnee: 96, lAnk: 14, rAnk: -35, lSh: [-10, 62], lEl: 118 },
    build: (k, scene) => { sceneWith(k, scene, smithFrame); return backBar(k, scene, 1.5, true); },
  },
  smith_rdl: {
    // Romanian deadlift on the Smith: knees soft, push the hips back with a flat back until the bar is just below the knees.
    cam: 'front3', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis', 'back'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.99, 0], lKnee: 8, lAnk: 8, lSh: [4, 10], lEl: 2 },
    B: { yaw: S, pos: [-0.31, 0.87, 0], pitch: 65, neck: -30, lHip: [99, 6], lKnee: 18, lAnk: -16, lSh: [64, 10], lEl: 2 },
    build: (k, scene) => { sceneWith(k, scene, smithFrame); return handBar(k, scene, 1.5, 0.2, false); },
  },
  smith_ohp: {
    // Seated Smith shoulder press: bar in front of the chin, elbows under the wrists; press up to soft elbows.
    cam: 'front3', cues: ['El'], active: ['delts', 'upperarm'],
    A: { yaw: S, pos: [0, 0.56, 0], pitch: -4, lHip: [88, 12], lKnee: 90, lAnk: -8, lSh: [48, 48, -5], lEl: 140 },
    B: { yaw: S, pos: [0, 0.56, 0], pitch: -4, lHip: [88, 12], lKnee: 90, lAnk: -8, lSh: [168, 0, -18], lEl: 10 },
    build: (k, scene) => { sceneWith(k, scene, smithFrame, (k2, g) => { g.add(k2.at(k2.box(0.42, 0.07, 0.4, k2.C.pad), -0.02, 0.43, 0)); g.add(k2.beam([-0.02, 0.04, 0], [-0.02, 0.4, 0], 0.08)); }); return handBar(k, scene, 1.5, 0.2, true); },
  },
  bb_ohp: {
    // Standing barbell overhead press in the half rack: bar on the front of the shoulders, glutes and stomach tight,
    // press straight up past the face, finish with the bar over the mid-foot (NSCA).
    cam: 'front3', cues: ['El'], active: ['delts', 'upperarm', 'abs'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.99, 0], lKnee: 4, lSh: [48, 48, -5], lEl: 140 },
    B: { yaw: S, pos: [0, 0.99, 0], lKnee: 4, lSh: [168, 0, -18], lEl: 10 },
    build: (k, scene) => { sceneWith(k, scene, halfRack); return handBar(k, scene, 1.9); },
  },
  bb_row: {
    // Barbell bent-over row: hips back, flat back ~45 deg, bar hangs under the shoulders; pull to the belly.
    cam: 'front3', cues: ['El', 'Hip'], active: ['back', 'upperarm'], anchor: 'feet',
    A: { yaw: S, pos: [-0.05, 0.94, 0], pitch: 45, neck: -25, lHip: [62, 8], lKnee: 26, lAnk: 14, lSh: [62, 14], lEl: 4 },
    B: { yaw: S, pos: [-0.05, 0.94, 0], pitch: 45, neck: -25, lHip: [62, 8], lKnee: 26, lAnk: 14, lSh: [-22, 22], lEl: 100 },
    build: (k, scene) => handBar(k, scene, 1.9),
  },
  bb_rdl: {
    // Barbell Romanian deadlift: start standing, knees soft, push the hips back with a flat back, bar slides down the thighs
    // to just below the knees, then drive the hips forward (NSCA).
    cam: 'front3', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis', 'back'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.99, 0], lKnee: 8, lAnk: 8, lSh: [4, 10], lEl: 2 },
    B: { yaw: S, pos: [-0.31, 0.87, 0], pitch: 65, neck: -30, lHip: [99, 6], lKnee: 18, lAnk: -16, lSh: [64, 10], lEl: 2 },
    build: (k, scene) => handBar(k, scene, 1.9),
  },
  bb_deadlift: {
    // Conventional deadlift from the floor: bar over the mid-foot, shins near the bar, hips above the knees, flat back;
    // push the floor away and stand tall without leaning back (NSCA). Learn it with a coach.
    cam: 'front3', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis', 'back'], anchor: 'feet',
    A: { yaw: S, pos: [-0.283, 0.659, 0], pitch: 70, neck: -25, lHip: [140, 10], lKnee: 80, lAnk: 10, lSh: [65, 10], lEl: 2 },
    B: { yaw: S, pos: [0, 0.99, 0], lKnee: 4, lAnk: 4, lSh: [4, 10], lEl: 2 },
    build: (k, scene) => handBar(k, scene, 1.9, 0.225),
  },
  ez_curl: {
    // Standing EZ-bar curl: angled grip is easier on the wrists; elbows stay at the sides (ACE).
    cam: 'side', cues: ['El'], active: ['upperarm', 'forearm'], anchor: null,
    A: { yaw: S, pos: [0, 0.99, 0], lSh: [6, 10], lEl: 6 },
    B: { yaw: S, pos: [0, 0.99, 0], lSh: [14, 10], lEl: 138 },
    build: (k, scene) => handBar(k, scene, 1.2, 0.12),
  },
  ez_skull: {
    // Lying EZ-bar triceps extension on the flat bench: upper arms angled slightly back from vertical and still;
    // bend only the elbows to bring the bar toward the forehead, then straighten (NSCA).
    cam: 'side', cues: ['El'], active: ['upperarm'],
    A: { yaw: S, pos: [0.05, 0.58, 0], pitch: -90, neck: 10, lHip: [-14, 12], lKnee: 76, lAnk: 6, lSh: [100, 12], lEl: 10 },
    B: { yaw: S, pos: [0.05, 0.58, 0], pitch: -90, neck: 10, lHip: [-14, 12], lKnee: 76, lAnk: 6, lSh: [108, 12], lEl: 108 },
    build: (k, scene) => { sceneWith(k, scene, (k2, g) => flatBench(k2, g)); return handBar(k, scene, 1.2, 0.12); },
  },
  db_curl: {
    // Standing dumbbell curl, palms up; elbows at the sides, no swinging (ACE).
    cam: 'side', cues: ['El'], active: ['upperarm', 'forearm'], anchor: null,
    A: { yaw: S, pos: [0, 0.99, 0], lSh: [4, 10], lEl: 6 },
    B: { yaw: S, pos: [0, 0.99, 0], lSh: [12, 10], lEl: 136 },
    build: (k, scene) => handDbs(k, scene, 'x'),
  },
  db_split_squat: {
    // Static split squat with dumbbells at the sides: both feet stay put; drop the back knee toward the floor.
    cam: 'side', cues: ['Knee'], active: ['thigh', 'pelvis'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.95, 0], lHip: [22, 6], rHip: [-24, 6], lKnee: 8, rKnee: 10, lAnk: 6, rAnk: -20, lSh: [2, 8], lEl: 4 },
    B: { yaw: S, pos: [0, 0.6, 0], pitch: 4, lHip: [82, 6], rHip: [-8, 6], lKnee: 90, rKnee: 96, lAnk: 14, rAnk: -35, lSh: [2, 8], lEl: 4 },
    build: (k, scene) => handDbs(k, scene, 'z'),
  },
  db_bulgarian: {
    // Rear foot on the flat bench, front foot about one stride ahead; lower straight down until the front thigh is
    // about parallel, front knee over the foot (NSCA single-leg squat).
    cam: 'side', cues: ['Knee'], active: ['thigh', 'pelvis'], anchor: 'feet',
    A: { yaw: S, pos: [0, 0.96, 0], pitch: 4, lHip: [16, 6], rHip: [-30, 6], lKnee: 6, rKnee: 54, lAnk: 6, rAnk: -40, lSh: [2, 8], lEl: 4 },
    B: { yaw: S, pos: [0, 0.62, 0], pitch: 10, lHip: [86, 6], rHip: [-26, 6], lKnee: 96, rKnee: 105, lAnk: 20, rAnk: -40, lSh: [2, 8], lEl: 4 },
    build: (k, scene) => { sceneWith(k, scene, (k2, g) => flatBench(k2, g, -0.95, 1.0)); return handDbs(k, scene, 'z'); },
  },
  db_fly: {
    // Flat dumbbell fly: arms up over the chest with a small fixed elbow bend; open wide until the hands are about level
    // with the chest, then hug back up. Light weight (NSCA).
    cam: 'front3', cues: ['El'], active: ['chest', 'delts'],
    A: { yaw: S, pos: [0.05, 0.58, 0], pitch: -90, neck: 10, lHip: [-14, 12], lKnee: 76, lAnk: 6, lSh: [86, 8], lEl: 18 },
    B: { yaw: S, pos: [0.05, 0.58, 0], pitch: -90, neck: 10, lHip: [-14, 12], lKnee: 76, lAnk: 6, lSh: [14, 80], lEl: 24 },
    build: (k, scene) => { sceneWith(k, scene, (k2, g) => flatBench(k2, g)); return handDbs(k, scene, 'z'); },
  },
  db_front_raise: {
    // Standing front raise: arms long, raise the dumbbells in front to shoulder height, lower slowly (ACE).
    cam: 'side', cues: ['El'], active: ['delts'], anchor: null,
    A: { yaw: S, pos: [0, 0.99, 0], lSh: [4, 8], lEl: 8 },
    B: { yaw: S, pos: [0, 0.99, 0], lSh: [88, 8], lEl: 8 },
    build: (k, scene) => handDbs(k, scene, 'x'),
  },
  db_rear_fly: {
    // Bent-over rear delt fly: hinge to ~60 deg with a flat back, arms hang; open the arms out to the sides (ACE).
    cam: 'front3', cues: ['El'], active: ['delts', 'back'], anchor: 'feet',
    A: { yaw: S, pos: [-0.2, 0.92, 0], pitch: 60, neck: -30, lHip: [85, 8], lKnee: 22, lAnk: -6, lSh: [62, 4, 10], lEl: 14 },
    B: { yaw: S, pos: [-0.2, 0.92, 0], pitch: 60, neck: -30, lHip: [85, 8], lKnee: 22, lAnk: -6, lSh: [62, 4, -78], lEl: 14 },
    build: (k, scene) => handDbs(k, scene, 'z'),
  },
  db_shrug: {
    // Dumbbells at the sides, arms long; lift the shoulders straight up, pause, lower.
    cam: 'front3', cues: [], active: ['back', 'delts'], anchor: null,
    A: { yaw: S, pos: [0, 0.98, 0], lSh: [2, 10], lEl: 4 },
    B: { yaw: S, pos: [0, 0.98, 0], lSh: [2, 10], lEl: 4 },
    build: (k, scene, fig) => both(shrugLift(fig), handDbs(k, scene, 'z')),
  },
  db_overhead_ext: {
    // Seated overhead triceps extension: one dumbbell in both hands behind the head, upper arms by the ears and still.
    cam: 'side', cues: ['El'], active: ['upperarm'],
    A: { yaw: S, pos: [0, 0.56, 0], pitch: -2, lHip: [88, 12], lKnee: 90, lAnk: -8, lSh: [165, 12], lEl: 130 },
    B: { yaw: S, pos: [0, 0.56, 0], pitch: -2, lHip: [88, 12], lKnee: 90, lAnk: -8, lSh: [170, 12], lEl: 10 },
    build: (k, scene) => {
      sceneWith(k, scene, (k2, g) => { g.add(k2.at(k2.box(0.42, 0.07, 0.4, k2.C.pad), -0.02, 0.43, 0)); g.add(k2.beam([-0.02, 0.04, 0], [-0.02, 0.4, 0], 0.08)); });
      const d = k.dumbbell(0.28); d.rotation.z = Math.PI / 2; scene.add(d);
      return (fig) => d.position.copy(mid(fig.world(fig.joints.lHand), fig.world(fig.joints.rHand)));
    },
  },
  db_kickback: {
    // Dumbbell kickback: hinge with a flat back, free hand on the knee, upper arm along the body; straighten the elbow.
    cam: 'side', cues: ['El'], side: 'r', active: ['upperarm'], anchor: null,
    A: { yaw: S, pos: [0, 0.94, 0], pitch: 50, neck: -25, lHip: [70, 6], rHip: [40, 6], lKnee: 30, rKnee: 12, lAnk: 16, lSh: [50, 10], lEl: 40, rSh: [-38, 8], rEl: 95 },
    B: { yaw: S, pos: [0, 0.94, 0], pitch: 50, neck: -25, lHip: [70, 6], rHip: [40, 6], lKnee: 30, rKnee: 12, lAnk: 16, lSh: [50, 10], lEl: 40, rSh: [-42, 8], rEl: 4 },
    build: (k, scene) => handDbs(k, scene, 'x', [1]),
  },
};

// Machine-to-animation default for exercises added later without their own animation
export const PATTERN_FALLBACK = { legs: 'leg_press', back: 'lat_pulldown', chest: 'pec_fly', shoulders: 'shoulder_press', arms: 'cable_curl', core: 'plank', cardio: 'treadmill_walk', warmup: 'arm_warmup', cooldown: 'childs_pose' };
