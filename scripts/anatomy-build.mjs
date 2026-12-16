// Builds public/anatomy/body.glb for the ☰ Body map page from BodyParts3D 4.0
// (© The Database Center for Life Science, CC BY 4.0), using the web-ready copy in the npm package
// @dagno/anatomy-model (same data, metres, Y-up, feet at 0, front = +z, right side = -x).
//
//   npm pack @dagno/anatomy-model && tar xzf dagno-anatomy-model-*.tgz
//   node scripts/anatomy-build.mjs ./package/model
//
// Keeps all muscles and bones, drops vessels, nerves and organs, merges each gym muscle per side into one
// mesh named "m-<key>-<L|R>" (other muscles "m-x-<side>"), bones "b-<key>-<side>" (three.js drops ":" from names), simplifies with
// meshoptimizer and compresses with EXT_meshopt_compression + quantization so phones load it quickly.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder, weld, dedup, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const src = process.argv[2];
const out = process.argv[3] || 'public/anatomy/body.glb';
if (!src) { console.error('usage: node scripts/anatomy-build.mjs <model dir> [out.glb]'); process.exit(1); }
const atlas = JSON.parse(fs.readFileSync(path.join(src, 'atlas.json'), 'utf8'));

// Gym muscles (key -> name test). Order matters: first match wins.
const MUSCLE = [
  ['pectoralis_major', /pectoralis major/], ['deltoid', /deltoid/], ['biceps_brachii', /biceps brachii/],
  ['brachialis', /^(right|left) brachialis$/], ['brachioradialis', /brachioradialis/],
  ['forearm_flexors', /flexor carpi|flexor digitorum superficialis|palmaris longus|pronator teres/],
  ['forearm_extensors', /extensor carpi|^(right|left) extensor digitorum$/], ['triceps_brachii', /triceps brachii/],
  ['external_oblique', /external oblique/], ['serratus_anterior', /serratus anterior/], ['trapezius', /trapezius/],
  ['rhomboid', /rhomboid/], ['teres_major', /teres major/], ['infraspinatus', /infraspinatus/],
  ['erector_spinae', /iliocostalis|longissimus (thoracis|cervicis)|^((right|left) )?spinalis/],
  ['gluteus_maximus', /gluteus maximus/], ['gluteus_medius', /gluteus medius/],
  ['rectus_femoris', /rectus femoris/], ['vastus_lateralis', /vastus lateralis/], ['vastus_medialis', /vastus medialis/], ['vastus_intermedius', /vastus intermedius/],
  ['biceps_femoris', /biceps femoris/], ['semitendinosus', /semitendinosus/], ['semimembranosus', /semimembranosus/],
  ['adductor_magnus', /adductor magnus|adductor minimus/], ['adductor_longus', /adductor longus/], ['adductor_brevis', /adductor brevis/], ['gracilis', /gracilis/],
  ['gastrocnemius', /gastrocnemius/], ['soleus', /soleus/], ['tibialis_anterior', /tibialis anterior/],
];
const BONE = [
  ['skull', /frontal bone|parietal bone|temporal bone|occipital bone|sphenoid bone|ethmoid|zygomatic bone|maxilla|nasal bone|lacrimal bone|palatine bone|vomer|mandible|nasal concha/],
  ['clavicle', /clavicle/], ['sternum', /body of sternum|manubrium|xiphoid/], ['rib', /\brib\b|costal cartilage/],
  ['scapula', /scapula/], ['humerus', /humerus/], ['radius', /\bradius\b/], ['ulna', /\bulna\b/],
  ['vertebra', /vertebra|^atlas$|^axis$/], ['sacrum', /sacrum|coccyx/], ['hip_bone', /hip bone/],
  ['femur', /femur/], ['patella', /patella/], ['tibia', /\btibia\b/], ['fibula', /fibula/],
];
const SKIP = /tooth|gingiva|cartilage of (larynx|nose)|arytenoid|thyroid cartilage|cricoid|epiglott|auditory|malleus|incus|stapes|hyoid|tarsal plate|ossicle/;
const RATIO = { muscle: 0.32, mx: 0.2, bone: 0.24, bx: 0.3 };
const ERR = { muscle: 0.05, mx: 0.2, bone: 0.05, bx: 0.15 };

await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const chunks = atlas.chunks.map((c) => zlib.gunzipSync(fs.readFileSync(path.join(src, c.gzip))));
const STAT = {};
const groups = new Map(); // name -> [{pos, idx}]
let kept = 0;
for (const p of atlas.parts) {
  const name = p.name.toLowerCase();
  const side = /\bleft\b/.test(name) ? 'L' : /\bright\b/.test(name) ? 'R' : 'n';
  let g = null, kind = null;
  const m = MUSCLE.find(([, re]) => re.test(name));
  if (m) { g = `m-${m[0]}-${side}`; kind = 'muscle'; }
  else if (p.system === 'muscular') { if (/eye|ocular|rectus (superior|inferior|medialis|lateralis)$|oblique$|tongue|larynx|pharyn|palat|tensor tympani|stapedius|levator palpebrae/.test(name)) continue; g = `m-x-${side}`; kind = 'mx'; }
  else if (p.system === 'skeletal') {
    if (SKIP.test(name)) continue;
    const b = BONE.find(([, re]) => re.test(name));
    g = `b-${b ? b[0] : 'x'}-${side}`; kind = b ? 'bone' : 'bx';
  } else continue;
  const buf = chunks[p.chunk];
  const pos = new Float32Array(buf.buffer.slice(buf.byteOffset + p.positions, buf.byteOffset + p.positions + p.vertexCount * 12));
  let idx = new Uint32Array(buf.buffer.slice(buf.byteOffset + p.indices, buf.byteOffset + p.indices + p.indexCount * 4));
  // The source splits vertices at sharp normals; join equal positions so the simplifier can work across them.
  const seen = new Map(), remap = new Uint32Array(p.vertexCount);
  for (let v = 0; v < p.vertexCount; v++) { const k = `${pos[v * 3]},${pos[v * 3 + 1]},${pos[v * 3 + 2]}`; if (!seen.has(k)) seen.set(k, v); remap[v] = seen.get(k); }
  idx = idx.map((i) => remap[i]);
  const target = Math.max(36, Math.floor((idx.length * RATIO[kind]) / 3) * 3);
  let [simp] = MeshoptSimplifier.simplify(idx, pos, 3, target, ERR[kind], []);
  // Meshes with many open seams barely shrink; for those use the sloppy simplifier (fine at phone size).
  if (simp.length > target * 1.5) [simp] = MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, target, ERR[kind]);
  STAT[kind] = STAT[kind] || [0, 0, 0]; STAT[kind][0] += idx.length / 3; STAT[kind][1] += simp.length / 3; STAT[kind][2] += target / 3;
  if (simp.length >= 36) idx = simp;
  if (!groups.has(g)) groups.set(g, []);
  groups.get(g).push({ pos, idx });
  kept++;
}

const doc = new Document(); const buffer = doc.createBuffer(); const scene = doc.createScene('body');
let tris = 0;
for (const [g, parts] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
  // Merge, keeping only used vertices of each part.
  const P = [], I = []; let base = 0;
  for (const { pos, idx } of parts) {
    const map = new Map();
    for (const i of idx) { if (!map.has(i)) { map.set(i, base + map.size); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } I.push(map.get(i)); }
    base += map.size;
  }
  tris += I.length / 3;
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(I)).setBuffer(buffer));
  const mesh = doc.createMesh(g).addPrimitive(prim);
  scene.addChild(doc.createNode(g).setMesh(mesh));
}
// Smooth normals per merged mesh.
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  const p = prim.getAttribute('POSITION').getArray(), ix = prim.getIndices().getArray(), n = new Float32Array(p.length);
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(n).setBuffer(buffer));
}
doc.getRoot().getAsset().copyright = 'BodyParts3D, © The Database Center for Life Science, CC BY 4.0. Reduced and merged for NeeAtGym.';
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await doc.transform(dedup(), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8 }), prune());
fs.mkdirSync(path.dirname(out), { recursive: true });
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
await io.write(out, doc);
console.log(STAT);
console.log(`${kept} source meshes -> ${groups.size} meshes, ${tris} triangles, ${(fs.statSync(out).size / 1048576).toFixed(2)} MB -> ${out}`);
