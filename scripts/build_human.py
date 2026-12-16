# Build public/models/human.glb from MakeHuman CC0 data (makehuman/data from github.com/makehumancommunity/makehuman).
# Usage: python3 scripts/build_human.py <data dir> human_raw.glb 0.5   (then gltf-transform meshopt, see public/models/README.txt)
# Build a light rigged human GLB from MakeHuman CC0 data (base mesh + muscle target + default skeleton/weights).
import json, struct, sys, numpy as np
D = sys.argv[1]; OUT = sys.argv[2]; MUSCLE = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
S = 0.1  # MakeHuman units are decimetres
verts, faces = [], []  # faces: (group, [idx])
g = None
for l in open(f'{D}/3dobjs/base.obj'):
    if l.startswith('v '): verts.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '): faces.append((g, [int(t.split('/')[0]) - 1 for t in l.split()[1:]]))
V = np.array(verts)
for l in open(f'{D}/targets/macrodetails/universal-male-young-maxmuscle-averageweight.target'):
    if l[0] == '#' or not l.strip(): continue
    p = l.split(); V[int(p[0])] += MUSCLE * np.array([float(x) for x in p[1:4]])
for e in ['african', 'asian', 'caucasian']:
    for l in open(f'{D}/targets/macrodetails/{e}-male-young.target'):
        if l[0] == '#' or not l.strip(): continue
        p = l.split(); V[int(p[0])] += (1 / 3) * np.array([float(x) for x in p[1:4]])
bodyIdx = sorted({i for g_, f in faces if g_ == 'body' for i in f})
V *= 1.74 / (V[bodyIdx, 1].max() - V[bodyIdx, 1].min())  # 1.74 m tall
sk = json.load(open(f'{D}/rigs/default.mhskel'))
jpos = {n: V[idx].mean(0) for n, idx in sk['joints'].items()}
bones = sk['bones']
KEEP = ['root', 'pelvis.L', 'upperleg01.L', 'upperleg02.L', 'lowerleg01.L', 'lowerleg02.L', 'foot.L',
        'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'clavicle.L', 'shoulder01.L', 'upperarm01.L', 'upperarm02.L',
        'lowerarm01.L', 'lowerarm02.L', 'wrist.L', 'neck01', 'neck02', 'neck03', 'head']
KEEP = [k for k in KEEP if not k.endswith('.L')] + [k for k in KEEP if k.endswith('.L')] + [k[:-2] + '.R' for k in KEEP if k.endswith('.L')]
KEEP = list(dict.fromkeys(KEEP))
# order parents first
def depth(n): return 0 if bones[n]['parent'] is None else 1 + depth(bones[n]['parent'])
KEEP.sort(key=depth)
kidx = {n: i for i, n in enumerate(KEEP)}
def kept(n):
    while n not in kidx: n = bones[n]['parent']
    return n
head = {n: jpos[bones[n]['head']] for n in bones}
tail = {n: jpos[bones[n]['tail']] for n in bones}
keepg = {'body': 'body', 'helper-l-eye': 'eye', 'helper-r-eye': 'eye'}
tris = {}
# weights
W = json.load(open(f'{D}/rigs/default_weights.mhw'))['weights']
nv = len(V); wm = np.zeros((nv, len(KEEP))); dom = [None] * nv; domw = np.zeros(nv)
for b, lst in W.items():
    k = kidx[kept(b)]
    for vi, w in lst:
        wm[vi, k] += w
        if w > domw[vi]: domw[vi] = w; dom[vi] = b
# body + eyes
eyeC = {}
for side in 'lr':
    ids = sorted({i for g_, f in faces if g_ == f'helper-{side}-eye' for i in f}); eyeC[side] = V[ids].mean(0)
eyes = (eyeC['l'] + eyeC['r']) / 2
ARMB = ('shoulder01', 'upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal')
HEADB = ('neck', 'head', 'jaw', 'eye', 'oris', 'levator', 'temporalis', 'special', 'orbicularis', 'tongue', 'risorius', 'nose', 'ear', 'cheek', 'lip', 'brow', 'lid')
def domcat(fv, keys):
    return sum(any((dom[v] or '').startswith(k) for k in keys) for v in fv) * 2 >= len(fv)
hipY = head['upperleg01.L'][1]; kneeY = head['lowerleg01.L'][1]; ankY = head['foot.L'][1]
thighCut = kneeY + 0.55 * (hipY - kneeY); waist = head['spine04'][1] + 0.0; neckY = head['neck01'][1]
def is_scalp(c):
    dy = c[1] - eyes[1]; dz = c[2] - eyes[2]
    return dy > 0.06 or (dy > 0.012 and dz < -0.06) or (dy > -0.03 and dz < -0.10)
def region(fv, grp):
    c = V[fv].mean(0)
    if grp == 'eye':
        side = 'l' if c[0] > 0 else 'r'; d = c - eyeC[side]; d /= np.linalg.norm(d)
        return 'iris' if d[2] > 0.88 else 'sclera'
    if c[1] < ankY + 0.035 and not domcat(fv, ARMB): return 'shoe'
    if neckF(c) > 0 and abs(c[0]) < head['upperarm01.L'][0] and not domcat(fv, HEADB): return 'skin'
    if domcat(fv, ARMB):
        side = '.L' if c[0] > 0 else '.R'; a = head['upperarm01' + side]; b = head['lowerarm01' + side]
        t = np.dot(c - a, b - a) / np.dot(b - a, b - a)
        return 'shirt' if t < 0.42 else 'skin'
    if domcat(fv, HEADB) and neckF(c) > 0:
        return 'scalp' if scalpF(c) > 0 else 'skin'
    if neckF(c) > 0: return 'skin'
    if c[1] > waist: return 'shirt'
    if c[1] > thighCut: return 'shorts'
    return 'skin'
def scalpF(p):
    dy = p[1] - eyes[1]; dz = p[2] - eyes[2]
    return max(dy - 0.06, min(dy - 0.012, -0.06 - dz), min(dy + 0.03, -0.10 - dz))
def sleeveF(p):
    side = '.L' if p[0] > 0 else '.R'; a_ = head['upperarm01' + side]; b_ = head['lowerarm01' + side]
    return np.dot(p - a_, b_ - a_) / np.dot(b_ - a_, b_ - a_) - 0.42
def neckF(p): return p[1] - (neckY - 0.035 - (0.02 if p[2] > 0 else 0))
TL = []  # (group, [a,b,c])
for gname, f in faces:
    if gname not in keepg: continue
    for i in range(1, len(f) - 1): TL.append((keepg[gname], [f[0], f[i], f[i + 1]]))
Vl = list(V); WM = list(wm); DOM = list(dom)
def newv(i, j, t):
    Vl.append(Vl[i] + t * (Vl[j] - Vl[i])); WM.append(WM[i] + t * (WM[j] - WM[i])); DOM.append(DOM[i] if t < 0.5 else DOM[j]); return len(Vl) - 1
def clip(field, sel):
    global TL
    out = []; cache = {}
    for grp, tri in TL:
        if grp != 'body' or not sel(tri):
            out.append((grp, tri)); continue
        fv = [field(Vl[i]) for i in tri]
        pos = [x > 0 for x in fv]
        if all(pos) or not any(pos): out.append((grp, tri)); continue
        # rotate so tri[0] is the lone vertex
        k = [i for i in range(3) if pos.count(pos[i]) == 1][0]
        a_, b_, c_ = tri[k], tri[(k + 1) % 3], tri[(k + 2) % 3]; fa, fb, fc = fv[k], fv[(k + 1) % 3], fv[(k + 2) % 3]
        def cut(i, j, fi, fj):
            key = (min(i, j), max(i, j))
            if key not in cache: cache[key] = newv(i, j, fi / (fi - fj))
            return cache[key]
        p = cut(a_, b_, fa, fb); q = cut(a_, c_, fa, fc)
        out += [(grp, [a_, p, q]), (grp, [p, b_, c_]), (grp, [p, c_, q])]
    TL = out
isArmV = lambda i: any((DOM[i] or '').startswith(k) for k in ARMB)
isHeadV = lambda i: any((DOM[i] or '').startswith(k) for k in HEADB)
anyArm = lambda t: sum(isArmV(i) for i in t) >= 2
clip(lambda p: p[1] - thighCut, lambda t: not anyArm(t) and Vl[t[0]][1] < hipY)
clip(lambda p: p[1] - waist, lambda t: not anyArm(t))
clip(lambda p: p[1] - (ankY + 0.035), lambda t: not anyArm(t))
clip(sleeveF, anyArm)
clip(neckF, lambda t: Vl[t[0]][1] > waist and abs(Vl[t[0]][0]) < head['upperarm01.L'][0])
clip(scalpF, lambda t: sum(isHeadV(i) for i in t) >= 2)
V = np.array(Vl); wm = np.array(WM); dom = DOM; nv = len(V)
for grp, tri in TL:
    r = region(tri, grp)
    tris.setdefault(r, []).append(tri)
# shoes: replace the bare foot (toes) with a smooth closed hull per foot
from scipy.spatial import ConvexHull
shoeT = tris.pop('shoe'); newT = []
for sgn in (1, -1):
    ids = sorted({i for t in shoeT for i in t if np.sign(V[i, 0]) == sgn})
    pts = V[ids]; hull = ConvexHull(pts); cen = pts.mean(0)
    base = len(V); P2 = pts.copy()
    d = P2 - cen; d[:, 1] *= 0.4; P2 += 0.006 * d / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9)
    V = np.vstack([V, P2]); wm = np.vstack([wm, wm[ids]]); dom += [dom[i] for i in ids]
    for tri in hull.simplices:
        a_, b_, c_ = pts[tri]; n = np.cross(b_ - a_, c_ - a_)
        if np.dot(n, (a_ + b_ + c_) / 3 - cen) < 0: tri = tri[[0, 2, 1]]
        newT.append([base + int(x) for x in tri])
tris['shoe'] = newT; nv = len(V)
used = sorted({i for t in tris.values() for tri in t for i in tri})
nv = len(V); remap = -np.ones(nv, int); remap[used] = np.arange(len(used))
P = V[used].astype(np.float32)
# top-4 weights
wsub = wm[used]; order = np.argsort(-wsub, 1)[:, :4]
J = order.astype(np.uint8); Wt = np.take_along_axis(wsub, order, 1)
Wt[Wt < 0.01] = 0; s = Wt.sum(1, keepdims=True)
noW = s[:, 0] == 0; J[noW, 0] = kidx['head']; Wt[noW, 0] = 1; s[noW] = 1
Wt = (Wt / s).astype(np.float32)
# smooth normals
N = np.zeros_like(P)
for t in tris.values():
    T = remap[np.array(t)]; fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for k in range(3): np.add.at(N, T[:, k], fn)
N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
# ---- write GLB
buf = bytearray(); views = []; accs = []
def add(arr, target=None, comp=5126, typ='VEC3', minmax=False):
    while len(buf) % 4: buf.append(0)
    b = arr.tobytes(); off = len(buf); buf.extend(b)
    v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(b)}
    if target: v['target'] = target
    views.append(v)
    a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr), 'type': typ}
    if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
aP = add(P, 34962, minmax=True); aN = add(N.astype(np.float32), 34962)
aJ = add(J, 34962, 5121, 'VEC4'); aW = add(Wt, 34962, 5126, 'VEC4')
COL = {'iris': [0.03, 0.015, 0.01], 'sclera': [0.75, 0.72, 0.68], 'skin': [0.42, 0.22, 0.13], 'shirt': [0.02, 0.025, 0.035], 'shorts': [0.05, 0.055, 0.07], 'shoe': [0.8, 0.8, 0.82], 'scalp': [0.012, 0.009, 0.007], 'eye': [0.05, 0.04, 0.04]}
ROUGH = {'iris': 0.15, 'sclera': 0.3, 'skin': 0.55, 'shirt': 0.8, 'shorts': 0.75, 'shoe': 0.5, 'scalp': 0.9, 'eye': 0.2}
mats = []; prims = []
for r, t in tris.items():
    idx = remap[np.array(t)].astype(np.uint16 if len(used) < 65535 else np.uint32).reshape(-1)
    ai = add(idx, 34963, 5123 if idx.dtype == np.uint16 else 5125, 'SCALAR')
    mats.append({'name': r, 'pbrMetallicRoughness': {'baseColorFactor': COL[r] + [1], 'metallicFactor': 0, 'roughnessFactor': ROUGH[r]}})
    prims.append({'attributes': {'POSITION': aP, 'NORMAL': aN, 'JOINTS_0': aJ, 'WEIGHTS_0': aW}, 'indices': ai, 'material': len(mats) - 1})
ibm = np.array([np.array([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [-head[n][0], -head[n][1], -head[n][2], 1]]).reshape(-1) for n in KEEP], np.float32)
aI = add(ibm, None, 5126, 'MAT4')
nodes = []
for n in KEEP:
    p = bones[n]['parent']; p = kept(p) if p else None
    tr = head[n] - (head[p] if p else 0)
    nodes.append({'name': n, 'translation': [float(x) for x in tr], 'extras': {'tail': [float(x) for x in tail[n]]}})
for i, n in enumerate(KEEP):
    ch = [kidx[m] for m in KEEP if bones[m]['parent'] and kept(bones[m]['parent']) == n]
    if ch: nodes[i]['children'] = ch
nodes.append({'name': 'body', 'mesh': 0, 'skin': 0})
nodes.append({'name': 'human', 'children': [kidx['root'], len(nodes) - 1]})
while len(buf) % 4: buf.append(0)
gl = {'asset': {'version': '2.0', 'generator': 'neegym build_human.py (MakeHuman CC0 assets)', 'copyright': 'MakeHuman assets CC0 1.0'},
      'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes,
      'meshes': [{'name': 'body', 'primitives': prims}], 'materials': mats,
      'skins': [{'joints': list(range(len(KEEP))), 'inverseBindMatrices': aI, 'skeleton': kidx['root']}],
      'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
js = json.dumps(gl).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
with open(OUT, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)))
    f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(buf), 0x004E4942)); f.write(buf)
H = P[:, 1].max() - P[:, 1].min()
print('verts', len(P), 'tris', {k: len(v) for k, v in tris.items()}, 'height', round(float(H), 3), 'bones', len(KEEP))
for n in ['upperleg01.L', 'lowerleg01.L', 'foot.L', 'upperarm01.L', 'lowerarm01.L', 'wrist.L', 'root', 'spine05', 'neck01', 'head']:
    print(n, np.round(head[n], 3), 'parent', bones[n]['parent'])
print('leg: hip-knee', np.linalg.norm(head['lowerleg01.L'] - head['upperleg01.L']).round(3), 'knee-ankle', np.linalg.norm(head['foot.L'] - head['lowerleg01.L']).round(3),
      'arm: sh-el', np.linalg.norm(head['lowerarm01.L'] - head['upperarm01.L']).round(3), 'el-wr', np.linalg.norm(head['wrist.L'] - head['lowerarm01.L']).round(3))
