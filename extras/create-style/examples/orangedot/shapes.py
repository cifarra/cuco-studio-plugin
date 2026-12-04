# The style's glyphs as SDF unions -> contours -> JSON paths (radius 100 units)
import json, numpy as np
from skimage import measure
N = 1200; L = 1.08
ys, xs = np.mgrid[-L:L:N*1j, -L:L:N*1j]
P = np.stack([xs, ys], -1)
def uneven_capsule(p, a, b, ra, rb):
    # iq: distance to a cone-capsule from a (radius ra) to b (radius rb), in 2D
    ba = b - a; h = np.linalg.norm(ba); u = ba / h; v = np.array([-u[1], u[0]])
    q = np.stack([((p - a) @ v), ((p - a) @ u)], -1); q[..., 0] = np.abs(q[..., 0])
    r1, r2 = ra, rb
    s = (r1 - r2) / h; c = np.sqrt(1 - s * s)
    k = q @ np.array([-s, c])
    d1 = np.linalg.norm(q, axis=-1) - r1
    d2 = np.linalg.norm(q - np.array([0, h]), axis=-1) - r2
    d3 = q @ np.array([c, s]) - r1
    return np.where(k < 0, d1, np.where(k > c * h, d2, d3))
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def contours(d, simplify=0.0015):
    cs = measure.find_contours(-d, 0.0)
    out = []
    for c in cs:
        c = measure.approximate_polygon(c, tolerance=simplify * N)
        pts = [[round(float((x / (N - 1) * 2 - 1) * L * 100), 2), round(float((y / (N - 1) * 2 - 1) * L * 100), 2)] for y, x in c[:-1]]
        out.append(pts)
    return out
# flower: 6 teardrop petals (one horizontal pair), narrow necks at a small hub
def flower(r0=0.055, d=0.72, rt=0.28, k=0.03, n=6, rot=0.0):
    D = None
    for i in range(n):
        a = rot + i * 2 * np.pi / n
        b = np.array([np.cos(a), np.sin(a)]) * d
        di = uneven_capsule(P, np.array([0.0, 0.0]), b, r0, rt)
        D = di if D is None else smin(D, di, k)
    return D
# open-centre asterisk: a ring and 8 spokes
def star():
    r = np.linalg.norm(P, axis=-1)
    ring = np.abs(r - 0.22) - 0.08
    D = ring
    for i in range(8):
        a = i * np.pi / 4; u = np.array([np.cos(a), np.sin(a)])
        D = np.minimum(D, uneven_capsule(P, u * 0.42, u * 0.92, 0.08, 0.08))
    return D
res = {"flower": contours(flower()), "star": contours(star()), "bloom": contours(flower(r0=0.30, d=0.64, rt=0.36, k=0.06))}
for k, v in res.items(): print(k, [len(c) for c in v])
json.dump(res, open("glyphs.json", "w"))
# preview
from PIL import Image
im = np.where(flower() < 0, 18, 228).astype(np.uint8); im2 = np.where(star() < 0, 18, 228).astype(np.uint8)
im3 = np.where(flower(r0=0.30, d=0.64, rt=0.36, k=0.06) < 0, 18, 228).astype(np.uint8)
Image.fromarray(np.hstack([im, im2, im3])).resize((1200, 400)).save("../frames/glyphs.png")
