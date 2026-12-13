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

export const ANIMS = {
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
    cam: 'side', cues: ['Knee'], active: ['thigh', 'calf', 'pelvis'], cycle: 1.0,
    pose: (t, fig) => {
      const pitch = 28, base = { yaw: S, pos: [-0.12, 0.98, 0], pitch, spine: 10, neck: -25, lSh: [62, 8], lEl: 18 };
      fig.apply({ ...base });
      const hipL = fig.world(fig.joints.lHip), hipR = fig.world(fig.joints.rHip);
      const a = t * 2 * Math.PI, c = V(0.2, 0.285, 0), r = 0.17; // knee bend at the bottom of the stroke ~30 deg (bike-fit range 25-35)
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
      return (fig, ph, pose) => { pose._pedals.forEach((p, i) => { pedals[i].position.copy(p); pedals[i].position.z = i ? -0.09 : 0.09; }); };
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
    cam: 'side', cues: ['Knee', 'Hip'], active: ['thigh', 'pelvis', 'back'], anchor: 'feet',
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
  shoulder_press: {
    cam: 'front3', cues: ['El'], active: ['delts', 'upperarm'],
    A: { yaw: 20, pos: [0, 0.56, 0], pitch: -6, lHip: [88, 12], lKnee: 90, lAnk: -8, lSh: [92, 0, -62], lEl: 96 },
    B: { yaw: 20, pos: [0, 0.56, 0], pitch: -6, lHip: [88, 12], lKnee: 90, lAnk: -8, lSh: [168, 0, -18], lEl: 10 },
    build: (k, scene) => {
      const g = new THREE.Group(); g.rotation.y = 20 * Math.PI / 180;
      g.add(k.at(k.box(0.44, 0.07, 0.44, k.C.pad), 0, 0.43, 0.02));
      g.add(k.at(k.box(0.36, 0.8, 0.08, k.C.pad), 0, 0.95, -0.2, -0.1));
      g.add(k.beam([0, 0.04, -0.3], [0, 1.5, -0.32], 0.09));
      g.add(k.beam([0, 0.04, 0], [0, 0.4, 0], 0.08));
      g.add(k.at(k.box(0.9, 0.06, 1.0, k.C.frame2), 0, 0.03, -0.1));
      scene.add(g);
      const hs = [0, 1].map(() => { const h = k.cyl(0.02, 0.18, k.C.pad); h.rotation.x = Math.PI / 2; scene.add(h); return h; });
      return (fig) => { [fig.joints.lHand, fig.joints.rHand].forEach((j, i) => hs[i].position.copy(fig.world(j))); };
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
    // Seat back ~30 deg. Bottom: hands beside the upper chest, elbows ~45 deg from the body. Top: arms straight, not locked.
    A: { yaw: S, pos: [0.02, 0.72, 0], pitch: -60, neck: 12, lHip: [5, 12], lKnee: 75, lAnk: 6, lSh: [8, 48, -6], lEl: 96 },
    B: { yaw: S, pos: [0.02, 0.72, 0], pitch: -60, neck: 12, lHip: [5, 12], lKnee: 75, lAnk: 6, lSh: [96, 1], lEl: 10 },
    build: (k, scene) => {
      const g = new THREE.Group();
      g.add(k.at(k.box(1.5, 0.06, 1.1, k.C.frame2), -0.05, 0.03, 0));
      g.add(k.at(k.box(0.5, 0.08, 0.36, k.C.pad), 0.2, 0.47, 0));
      g.add(k.at(k.box(0.85, 0.08, 0.36, k.C.pad), -0.27, 0.72, 0, 0, 0, -0.52));
      g.add(k.beam([-0.4, 0.05, 0], [-0.35, 0.55, 0], 0.08)); g.add(k.beam([0.3, 0.05, 0], [0.3, 0.43, 0], 0.07));
      [-1, 1].forEach((s) => g.add(k.beam([-0.75, 0.05, 0.5 * s], [-0.7, 1.55, 0.5 * s], 0.08)));
      scene.add(g);
      const P = [-1, 1].map((s) => V(-0.7, 1.5, 0.5 * s));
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
    cam: 'front', cues: ['Gap'], active: ['thigh'],
    // Seated, pads on the inside of the knees. Start in a light stretch (~30 deg apart each side), squeeze until the knees nearly meet.
    A: { yaw: 0, pos: [0, 0.56, 0], pitch: -10, lHip: [86, 32], lKnee: 88, lAnk: -6, lSh: [10, 14], lEl: 30 },
    B: { yaw: 0, pos: [0, 0.56, 0], pitch: -10, lHip: [86, 5], lKnee: 88, lAnk: -6, lSh: [10, 14], lEl: 30 },
    build: (k, scene) => hipMachine(k, scene, 1),
  },
  hip_abduction: {
    cam: 'front', cues: ['Gap'], active: ['pelvis', 'thigh'],
    // Seated, pads on the outside of the knees. Start knees together, push out to ~30 deg each side.
    A: { yaw: 0, pos: [0, 0.56, 0], pitch: -10, lHip: [86, 5], lKnee: 88, lAnk: -6, lSh: [10, 14], lEl: 30 },
    B: { yaw: 0, pos: [0, 0.56, 0], pitch: -10, lHip: [86, 32], lKnee: 88, lAnk: -6, lSh: [10, 14], lEl: 30 },
    build: (k, scene) => hipMachine(k, scene, -1),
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
      const bar = k.cyl(0.015, 0.5, k.C.metal); bar.rotation.x = Math.PI / 2; scene.add(bar);
      return (f) => {
        const s = mid(f.world(f.joints.lSh), f.world(f.joints.rSh)), e = mid(f.world(f.joints.lEl), f.world(f.joints.rEl));
        const d = e.clone().sub(s); pad.position.copy(s.clone().add(e).multiplyScalar(0.5)).add(V(0.05, -0.06, 0)).setZ(0); pad.rotation.z = Math.atan2(-d.x, d.y);
        if (!post) { const lo = pad.position.clone().add(d.clone().normalize().multiplyScalar(0.16)); post = k.beam([lo.x, 0.05, 0], [lo.x, lo.y, 0], 0.07); scene.add(post); }
        bar.position.copy(mid(f.world(f.joints.lHand), f.world(f.joints.rHand))).setZ(0);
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
    cam: 'front3', cues: ['El'], active: ['chest', 'delts'], anchor: null,
    // Elbows keep the same small bend (~15 deg); the hands meet in front of the chest.
    A: { lAnk: 10, yaw: 0, pos: [0, 0.99, 0], pitch: 8, lHip: [4, 6], rHip: [-10, 6], lKnee: 6, lSh: [80, 0, -70], lEl: 16 },
    B: { lAnk: 10, yaw: 0, pos: [0, 0.99, 0], pitch: 8, lHip: [4, 6], rHip: [-10, 6], lKnee: 6, lSh: [80, 0, 30], lEl: 16 },
    build: (k, scene) => {
      const g = new THREE.Group();
      ftTower(k, scene, V(1, 0, 0), [V(-0.3, 1.45, 0.9), V(-0.3, 1.45, -0.9)]);
      const c1 = k.cable(scene), c2 = k.cable(scene);
      const hs = [0, 1].map(() => { const h = k.cyl(0.02, 0.14, k.C.pad); scene.add(h); return h; });
      return (fig) => { const a = fig.world(fig.joints.lHand), b = fig.world(fig.joints.rHand); hs[0].position.copy(a); hs[1].position.copy(b); c1(V(-0.3, 1.45, 0.9), a); c2(V(-0.3, 1.45, -0.9), b); };
    },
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
};

// Machine-to-animation default for exercises added later without their own animation
export const PATTERN_FALLBACK = { legs: 'leg_press', back: 'lat_pulldown', chest: 'pec_fly', shoulders: 'shoulder_press', arms: 'cable_curl', core: 'plank', cardio: 'treadmill_walk', warmup: 'arm_warmup' };
