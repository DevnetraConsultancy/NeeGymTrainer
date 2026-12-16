import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Realistic human (MakeHuman CC0 base mesh, built by scripts/build_human.py, ~200 KB meshopt GLB).
// It does not have its own animations: every frame it copies the pose of the (hidden) mannequin, so the
// exercise poses in anims.js, the joint-angle guides and the pressure dots keep working unchanged.
// Hands and feet are solved with 2-bone IK onto the mannequin's hands/ankles, so they stay on the pedals and grips.
const URL_GLB = `${import.meta.env.BASE_URL}models/human.glb`;
let bytes = null; // fetched once, parsed fresh for every viewer (so disposing one viewer never breaks another)
const load = () => (bytes ||= fetch(URL_GLB).then((r) => { if (!r.ok) throw new Error('human.glb ' + r.status); return r.arrayBuffer(); }).catch((e) => { bytes = null; throw e; }));

// [mannequin joint, human bone, mannequin child joint (for the rest direction), human child bone]
const MAP = [
  ['pelvis', 'root'], ['spine', 'spine04'], ['chest', 'spine02'], ['neck', 'neck01'], ['head', 'head'],
  ['lSh', 'upperarm01.L', 'lEl', 'lowerarm01.L'], ['lEl', 'lowerarm01.L', 'lHand', 'wrist.L'], ['lHand', 'wrist.L'],
  ['rSh', 'upperarm01.R', 'rEl', 'lowerarm01.R'], ['rEl', 'lowerarm01.R', 'rHand', 'wrist.R'], ['rHand', 'wrist.R'],
  ['lHip', 'upperleg01.L', 'lKnee', 'lowerleg01.L'], ['lKnee', 'lowerleg01.L', 'lAnk', 'foot.L'], ['lAnk', 'foot.L'],
  ['rHip', 'upperleg01.R', 'rKnee', 'lowerleg01.R'], ['rKnee', 'lowerleg01.R', 'rAnk', 'foot.R'], ['rAnk', 'foot.R'],
];
// 2-bone chains solved by IK: [upper bone, lower bone, end bone, mannequin middle joint (pole), mannequin end joint]
const CHAINS = [
  ['upperleg01.L', 'lowerleg01.L', 'foot.L', 'lKnee', 'lAnk'], ['upperleg01.R', 'lowerleg01.R', 'foot.R', 'rKnee', 'rAnk'],
  ['upperarm01.L', 'lowerarm01.L', 'wrist.L', 'lEl', 'lHand'], ['upperarm01.R', 'lowerarm01.R', 'wrist.R', 'rEl', 'rHand'],
];

export async function loadHuman(theme = 'dark') {
  const buf = await load();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(buf.slice(0), '');
  const root = gltf.scene;
  const B = {}; let mesh = null;
  root.traverse((o) => {
    // GLTFLoader drops the '.' from names (upperleg01.L -> upperleg01L); keep the MakeHuman name as the key
    if (o.isBone) { const k = o.name.replace(/(L|R)$/, '.$1'); o.userData.key = k; B[k] = o; }
    if (o.isSkinnedMesh) { mesh = o; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
  });
  [].concat(mesh.material).forEach((m) => {
    if (m.name === 'skin') { m.roughness = 0.5; m.envMapIntensity = 0.8; }
    if (theme === 'light' && (m.name === 'shirt' || m.name === 'shorts')) m.color.multiplyScalar(1.4);
  });
  root.updateMatrixWorld(true);
  return { root, mesh, B };
}

// Make a driver that copies the mannequin pose onto the human every frame.
export function bindHuman(human, fig) {
  const { B } = human, J = fig.joints;
  const v = (o) => o.getWorldPosition(new THREE.Vector3());
  const restHead = {}; Object.keys(B).forEach((n) => { restHead[n] = v(B[n]); });

  // Mannequin rest: standing, limbs straight down, facing +Z (the same way the human mesh was built)
  const saved = fig.root.position.clone();
  fig.apply({ pos: [0, 0.99, 0] });
  const mRest = {}, corr = {};
  MAP.forEach(([mj, hb, mc, hc]) => {
    mRest[mj] = J[mj].getWorldQuaternion(new THREE.Quaternion());
    corr[hb] = new THREE.Quaternion();
    if (mc) {
      const dm = v(J[mc]).sub(v(J[mj])).normalize();
      const dh = restHead[hc].clone().sub(restHead[hb]).normalize();
      corr[hb].setFromUnitVectors(dh, dm);
    }
  });
  fig.root.position.copy(saved);
  const len = {}; CHAINS.forEach(([a, b, c]) => { len[a] = restHead[b].distanceTo(restHead[a]); len[b] = restHead[c].distanceTo(restHead[b]); });
  const hipMid0 = restHead['upperleg01.L'].clone().add(restHead['upperleg01.R']).multiplyScalar(0.5);
  const rootOff = hipMid0.clone().sub(restHead.root); // root bone -> hip centre, at rest
  const mapOf = {}; MAP.forEach(([mj, hb]) => { mapOf[hb] = mj; });
  const want = {}; // bone name -> target world quaternion
  const tq = new THREE.Quaternion(), pq = new THREE.Quaternion(), sw = new THREE.Quaternion();
  const restDir = (a, b) => restHead[b].clone().sub(restHead[a]).normalize();

  // Set every bone (parents first) so its world rotation is the wanted one
  function setBone(bone, parentQ) {
    let wq;
    if (want[bone.userData.key]) { wq = want[bone.userData.key]; bone.quaternion.copy(parentQ).invert().multiply(wq); }
    else { bone.quaternion.identity(); wq = parentQ.clone(); }
    bone.children.forEach((c) => c.isBone && setBone(c, wq));
  }

  return function sync() {
    fig.root.updateMatrixWorld(true);
    MAP.forEach(([mj, hb]) => {
      const qm = J[mj].getWorldQuaternion(tq);
      want[hb] = qm.clone().multiply(pq.copy(mRest[mj]).invert()).multiply(corr[hb]);
    });
    // Root position: human hip centre on the mannequin hip centre
    const hm = v(J.lHip).add(v(J.rHip)).multiplyScalar(0.5);
    B.root.position.copy(hm.sub(rootOff.clone().applyQuaternion(want.root)));
    setBone(B.root, new THREE.Quaternion());
    B.root.updateMatrixWorld(true);
    // IK: put wrists / ankles exactly where the mannequin has them, knee/elbow on the mannequin's side
    CHAINS.forEach(([a, b, c, mid, end]) => {
      const A = v(B[a]), T = v(J[end]), P = v(J[mid]);
      const la = len[a], lb = len[b];
      let d = A.distanceTo(T); d = Math.min(Math.max(d, Math.abs(la - lb) + 1e-3), la + lb - 1e-3);
      const ax = T.clone().sub(A).normalize();
      const pole = P.clone().sub(A); pole.sub(ax.clone().multiplyScalar(pole.dot(ax))).normalize();
      const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(la * la - x * x, 0));
      const K = A.clone().add(ax.clone().multiplyScalar(x)).add(pole.multiplyScalar(h));
      const T2 = A.clone().add(ax.multiplyScalar(d));
      // swing the copied rotations so the bones point at K and T, keeping the copied twist
      const upQ = want[a].clone(), loQ = want[b].clone();
      const curU = restDir(a, b).applyQuaternion(upQ), curL = restDir(b, c).applyQuaternion(loQ);
      want[a] = sw.setFromUnitVectors(curU, K.clone().sub(A).normalize()).clone().multiply(upQ);
      want[b] = sw.setFromUnitVectors(curL, T2.clone().sub(K).normalize()).clone().multiply(loQ);
    });
    setBone(B.root, new THREE.Quaternion());
    B.root.updateMatrixWorld(true);
  };
}
