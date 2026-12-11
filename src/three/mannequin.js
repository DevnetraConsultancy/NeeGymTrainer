import * as THREE from 'three';

// A smooth 3D mannequin built from primitives. Units: metres.
// Figure faces +Z in its local space; limbs hang along -Y.
const D = Math.PI / 180;

export function createMannequin({ skin = '#d8d2c8', joint = '#c9c2b6', accent = '#ff5a36' } = {}) {
  const baseMat = () => new THREE.MeshPhysicalMaterial({ color: skin, roughness: 0.42, metalness: 0.0, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.4, sheenColor: new THREE.Color('#ffffff') });
  const jointMat = new THREE.MeshPhysicalMaterial({ color: joint, roughness: 0.35, clearcoat: 0.5 });
  const accentColor = new THREE.Color(accent), skinColor = new THREE.Color(skin), black = new THREE.Color(0);
  const segments = {}; // name -> [mesh]
  const biceps = [];
  const reg = (name, mesh) => { (segments[name] ||= []).push(mesh); mesh.castShadow = true; mesh.receiveShadow = true; return mesh; };

  const limb = (rTop, rBot, len, mat) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, len, 32, 1, false);
    g.translate(0, -len / 2, 0);
    return new THREE.Mesh(g, mat);
  };
  const ball = (r, mat) => new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), mat);
  const ell = (sx, sy, sz, mat) => { const m = ball(1, mat); m.scale.set(sx, sy, sz); return m; };
  const J = (parent, x, y, z, order = 'XZY') => { const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.order = order; parent.add(o); return o; };

  const root = new THREE.Object3D();
  root.rotation.order = 'YXZ';
  const pelvis = J(root, 0, 0, 0);
  reg('pelvis', pelvis.add(ell(0.165, 0.105, 0.115, baseMat())) && pelvis.children[0]);

  // Spine & torso
  const spine = J(pelvis, 0, 0.06, 0);
  const abd = limb(0.118, 0.105, 0.17, baseMat()); abd.rotation.set(Math.PI, 0, 0); abd.scale.set(1.2, 1, 0.85);
  spine.add(abd); reg('abs', abd);
  const chest = J(spine, 0, 0.17, 0);
  const chestMesh = ell(0.18, 0.16, 0.1, baseMat()); chestMesh.position.set(0, 0.095, 0.025); chest.add(chestMesh); reg('chest', chestMesh);
  const backMesh = ell(0.178, 0.165, 0.095, baseMat()); backMesh.position.set(0, 0.085, -0.02); chest.add(backMesh); reg('back', backMesh);
  const neck = J(chest, 0, 0.245, 0);
  const neckMesh = limb(0.045, 0.05, 0.08, baseMat()); neckMesh.rotation.x = Math.PI; neck.add(neckMesh); reg('neck', neckMesh);
  const head = J(neck, 0, 0.08, 0);
  const headMesh = ell(0.088, 0.112, 0.1, baseMat()); headMesh.position.set(0, 0.075, 0.012); head.add(headMesh); reg('head', headMesh);
  const jaw = ell(0.06, 0.05, 0.07, baseMat()); jaw.position.set(0, 0.02, 0.04); head.add(jaw); reg('head', jaw);

  const arm = (side) => {
    const s = side === 'l' ? 1 : -1;
    const sh = J(chest, 0.19 * s, 0.185, 0, 'YXZ');
    reg('delts', sh.add(ball(0.058, jointMat.clone())) && sh.children[sh.children.length - 1]);
    const ua = limb(0.05, 0.037, 0.29, baseMat()); sh.add(ua); reg('upperarm', ua);
    const el = J(sh, 0, -0.29, 0);
    el.add(ball(0.039, jointMat));
    // Biceps bulge: hidden unless an animation asks for it (spec.pump), then it swells with the rep.
    const bi = ell(0.036, 0.085, 0.034, baseMat()); bi.position.set(0, -0.15, 0.026); bi.visible = false; sh.add(bi); reg('biceps', bi); biceps.push(bi);
    const fa = limb(0.037, 0.028, 0.25, baseMat()); el.add(fa); reg('forearm', fa);
    const hand = J(el, 0, -0.255, 0);
    const hm = ell(0.033, 0.06, 0.048, baseMat()); hm.position.y = -0.05; hand.add(hm); reg('hand', hm);
    return { sh, el, hand };
  };
  const leg = (side) => {
    const s = side === 'l' ? 1 : -1;
    const hip = J(pelvis, 0.088 * s, -0.045, 0);
    const th = limb(0.078, 0.052, 0.43, baseMat()); hip.add(th); reg('thigh', th);
    const knee = J(hip, 0, -0.43, 0);
    knee.add(ball(0.052, jointMat));
    const shin = limb(0.05, 0.034, 0.41, baseMat()); knee.add(shin); reg('shin', shin);
    const calf = ell(0.045, 0.1, 0.05, baseMat()); calf.position.set(0, -0.14, -0.012); knee.add(calf); reg('calf', calf);
    const ank = J(knee, 0, -0.41, 0);
    ank.add(ball(0.034, jointMat));
    const foot = ell(0.045, 0.032, 0.125, baseMat()); foot.position.set(0, -0.035, 0.07); ank.add(foot); reg('foot', foot);
    return { hip, knee, ank };
  };
  const L = arm('l'), R = arm('r'), LL = leg('l'), RL = leg('r');

  const joints = { root, pelvis, spine, chest, neck, head, lSh: L.sh, lEl: L.el, lHand: L.hand, rSh: R.sh, rEl: R.el, rHand: R.hand,
    lHip: LL.hip, lKnee: LL.knee, lAnk: LL.ank, rHip: RL.hip, rKnee: RL.knee, rAnk: RL.ank };

  // Apply an anatomical pose. Angles in degrees.
  // pose: { pos:[x,y,z], yaw, pitch (whole body lean fwd +), roll,
  //   spine (flex fwd +), twist, neck,
  //   lSh:[flex, abd, rot], lEl:flex, rSh..., lHip:[flex, abd], lKnee:flex, lAnk:dorsi, ... }
  function apply(p) {
    const P = (v, d = 0) => (v === undefined ? d : v);
    root.position.set(...(p.pos || [0, 0.99, 0]));
    root.rotation.set(P(p.pitch) * D, P(p.yaw) * D, P(p.roll) * D);
    spine.rotation.set(P(p.spine) * 0.5 * D, P(p.twist) * 0.5 * D, 0);
    chest.rotation.set(P(p.spine) * 0.5 * D, P(p.twist) * 0.5 * D, 0);
    neck.rotation.set(P(p.neck) * D, 0, 0);
    // [flex, abd, hz]  hz = horizontal adduction (+ toward midline, - out to side)
    const shoulder = (j, a, s) => { a = a || [0, 0, 0]; j.rotation.set(-a[0] * D, -(a[2] || 0) * D * s, (a[1] || 0) * D * s); };
    shoulder(L.sh, p.lSh, 1); shoulder(R.sh, p.rSh || p.lSh, -1);
    L.el.rotation.set(-P(p.lEl) * D, 0, 0);
    R.el.rotation.set(-P(p.rEl, P(p.lEl)) * D, 0, 0);
    L.hand.rotation.set(-P(p.lWr) * D, 0, 0);
    R.hand.rotation.set(-P(p.rWr, P(p.lWr)) * D, 0, 0);
    const hip = (j, a, s) => { a = a || [0, 0]; j.rotation.set(-a[0] * D, 0, (a[1] || 0) * D * s); };
    hip(LL.hip, p.lHip, 1); hip(RL.hip, p.rHip || p.lHip, -1);
    LL.knee.rotation.set(P(p.lKnee) * D, 0, 0);
    RL.knee.rotation.set(P(p.rKnee, P(p.lKnee)) * D, 0, 0);
    LL.ank.rotation.set(-P(p.lAnk) * D, 0, 0);
    RL.ank.rotation.set(-P(p.rAnk, P(p.lAnk)) * D, 0, 0);
    root.updateMatrixWorld(true);
  }

  // Glow the working segments. level 0..1
  function highlight(names, level) {
    Object.entries(segments).forEach(([n, meshes]) => {
      const on = names.includes(n);
      meshes.forEach((m) => {
        if (!m.material.emissive) return;
        m.material.emissive.copy(on ? accentColor : black);
        m.material.emissiveIntensity = on ? 0.2 + 0.6 * level : 0;
        m.material.color.copy(skinColor); if (on) m.material.color.lerp(accentColor, 0.35 + 0.45 * level);
      });
    });
  }

  const world = (j) => j.getWorldPosition(new THREE.Vector3());
  return { root, joints, apply, highlight, world, segments, biceps };
}
