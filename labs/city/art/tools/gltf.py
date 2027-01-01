"""Đọc GLB/glTF bằng numpy: hình, màu nướng từ texture ra từng góc tam giác, tư thế từ hoạt hình. Không chạy gì nằm trong file.
Trả về lưới Z lên, mặt trước -Y (đổi từ Y lên, mặt trước +Z của glTF): v (n,3), tri (m,3), col (m,3,3) tuyến tính, mat (m,)."""
import base64, io, json, struct, urllib.parse
from pathlib import Path
import numpy as np
from PIL import Image

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


class Gltf:
    def __init__(self, path):
        self.path = Path(path)
        b = self.path.read_bytes()
        self.bin = None
        if b[:4] == b'glTF':
            n = struct.unpack('<I', b[12:16])[0]
            self.j = json.loads(b[20:20 + n])
            if len(b) > 28 + n:
                self.bin = b[28 + n:]
        else:
            self.j = json.loads(b)
        self.bufs, self.imgs = {}, {}

    def buf(self, i):
        if i not in self.bufs:
            u = self.j['buffers'][i].get('uri')
            if u is None:
                self.bufs[i] = self.bin
            elif u.startswith('data:'):
                self.bufs[i] = base64.b64decode(u.split(',', 1)[1])
            else:
                self.bufs[i] = (self.path.parent / urllib.parse.unquote(u)).read_bytes()
        return self.bufs[i]

    def acc(self, i):
        a = self.j['accessors'][i]
        dt, n = np.dtype(CT[a['componentType']]), NC[a['type']]
        if 'bufferView' not in a:
            return np.zeros((a['count'], n), dt)
        v = self.j['bufferViews'][a['bufferView']]
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        st = v.get('byteStride') or dt.itemsize * n
        raw = np.frombuffer(self.buf(v['buffer']), np.uint8, count=st * (a['count'] - 1) + dt.itemsize * n, offset=off)
        idx = np.arange(a['count'])[:, None] * st + np.arange(dt.itemsize * n)
        out = raw[idx].copy().view(dt).reshape(a['count'], n)
        if a.get('normalized'):
            out = out.astype(np.float32) / np.iinfo(dt).max
        return out

    def image(self, i):
        if i not in self.imgs:
            m = self.j['images'][i]
            if 'uri' in m:
                u = m['uri']
                data = base64.b64decode(u.split(',', 1)[1]) if u.startswith('data:') else (self.path.parent / urllib.parse.unquote(u)).read_bytes()
            else:
                v = self.j['bufferViews'][m['bufferView']]
                o = v.get('byteOffset', 0)
                data = self.buf(v['buffer'])[o:o + v['byteLength']]
            self.imgs[i] = np.asarray(Image.open(io.BytesIO(data)).convert('RGB'), np.float32) / 255
        return self.imgs[i]

    def clips(self):
        return [a.get('name', str(i)) for i, a in enumerate(self.j.get('animations', []))]

    def pose(self, clip=None, t=0.0):
        """Ma trận thế giới của từng node, ở thời điểm t (0..1 của clip)."""
        N = self.j['nodes']
        loc = []
        for n in N:
            if 'matrix' in n:
                m = np.array(n['matrix'], float).reshape(4, 4).T
                loc.append({'m': m})
            else:
                loc.append({'t': np.array(n.get('translation', [0, 0, 0]), float), 'r': np.array(n.get('rotation', [0, 0, 0, 1]), float), 's': np.array(n.get('scale', [1, 1, 1]), float)})
        if clip is not None:
            a = self.j['animations'][self.clips().index(clip)]
            end = max(self.acc(s['input']).max() for s in a['samplers'])
            for c in a['channels']:
                s, tg = a['samplers'][c['sampler']], c['target']
                k = {'translation': 't', 'rotation': 'r', 'scale': 's'}.get(tg['path'])
                if k is None or 'm' in loc[tg['node']]:
                    continue
                T, V = self.acc(s['input'])[:, 0], self.acc(s['output']).astype(float)
                if s.get('interpolation') == 'CUBICSPLINE':
                    V = V.reshape(len(T), 3, -1)[:, 1]
                x = t * end
                i = int(np.clip(np.searchsorted(T, x) - 1, 0, len(T) - 1))
                q = min(i + 1, len(T) - 1)
                f = 0 if q == i else float(np.clip((x - T[i]) / (T[q] - T[i]), 0, 1))
                if s.get('interpolation') == 'STEP':
                    f = 0
                A, B = V[i], V[q]
                if k == 'r' and A @ B < 0:
                    B = -B
                r = A * (1 - f) + B * f
                loc[tg['node']][k] = r / np.linalg.norm(r) if k == 'r' else r
        W = [None] * len(N)

        def mat(l):
            if 'm' in l:
                return l['m']
            x, y, z, w = l['r']
            R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            m = np.eye(4)
            m[:3, :3] = R * l['s']
            m[:3, 3] = l['t']
            return m

        def walk(i, P):
            W[i] = P @ mat(loc[i])
            for c in N[i].get('children', []):
                walk(c, W[i])
        for r in self.j['scenes'][self.j.get('scene', 0)]['nodes']:
            walk(r, np.eye(4))
        return W

    def colors(self, prim, tri):
        m = self.j['materials'][prim['material']] if 'material' in prim else {}
        pbr = m.get('pbrMetallicRoughness', {})
        base = np.array(pbr.get('baseColorFactor', [1, 1, 1, 1]), float)[:3]
        out = np.broadcast_to(base, (*tri.shape, 3)).copy()
        tex = pbr.get('baseColorTexture')
        if tex is not None:
            uv = self.acc(prim['attributes'][f"TEXCOORD_{tex.get('texCoord', 0)}"]).astype(float)
            x = tex.get('extensions', {}).get('KHR_texture_transform')
            if x:
                s, o, r = np.array(x.get('scale', [1, 1])), np.array(x.get('offset', [0, 0])), x.get('rotation', 0)
                c, d = np.cos(r), np.sin(r)
                uv = uv * s
                uv = np.stack([uv[:, 0] * c + uv[:, 1] * d, -uv[:, 0] * d + uv[:, 1] * c], 1) + o
            im = self.image(self.j['textures'][tex['index']]['source'])
            # kéo góc vào tâm tam giác một chút: khỏi lấy nhầm ô màu bên cạnh trong bảng màu
            p = uv[tri]
            p = p + (p.mean(1, keepdims=True) - p) * 0.04
            h, w = im.shape[:2]
            px = np.clip((p[..., 0] % 1.0) * w, 0, w - 1).astype(int)
            py = np.clip((p[..., 1] % 1.0) * h, 0, h - 1).astype(int)
            out = out * to_lin(im[py, px])
        if 'COLOR_0' in prim['attributes']:
            out = out * self.acc(prim['attributes']['COLOR_0']).astype(float)[:, :3][tri]
        return out

    def mesh(self, clip=None, t=0.0, skip=()):
        W = self.pose(clip, t)
        V, T, C, M, base = [], [], [], [], 0
        names = [m.get('name', '') for m in self.j.get('materials', [])]
        for i, n in enumerate(self.j['nodes']):
            if 'mesh' not in n or W[i] is None or n.get('name') in skip:
                continue
            for p in self.j['meshes'][n['mesh']]['primitives']:
                if p.get('mode', 4) != 4:
                    continue
                v = self.acc(p['attributes']['POSITION']).astype(float)
                tri = self.acc(p['indices'])[:, 0].astype(int).reshape(-1, 3) if 'indices' in p else np.arange(len(v)).reshape(-1, 3)
                h = np.c_[v, np.ones(len(v))]
                if 'skin' in n and 'JOINTS_0' in p['attributes']:
                    sk = self.j['skins'][n['skin']]
                    ib = self.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
                    J = np.stack([W[j] @ ib[k] for k, j in enumerate(sk['joints'])])
                    jo, we = self.acc(p['attributes']['JOINTS_0']).astype(int), self.acc(p['attributes']['WEIGHTS_0']).astype(float)
                    we = we / we.sum(1, keepdims=True)
                    v = np.einsum('nk,nkij,nj->ni', we, J[jo], h)[:, :3]
                else:
                    v = (h @ W[i].T)[:, :3]
                    if np.linalg.det(W[i][:3, :3]) < 0:
                        tri = tri[:, ::-1]
                V.append(v), T.append(tri + base), C.append(self.colors(p, tri))
                M += [names[p['material']] if 'material' in p else ''] * len(tri)
                base += len(v)
        v = np.concatenate(V)
        v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)  # Y lên -> Z lên
        return v, np.concatenate(T), np.concatenate(C), np.array(M)


def load(path, clip=None, t=0.0, skip=()):
    return Gltf(path).mesh(clip, t, skip)
