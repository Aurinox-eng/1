"""Исполинская бактерия, версия для меню: темнее, острее, со жгутами к зрителю."""
import sys; sys.path.insert(0, '/tmp/bl')
from titan2 import *
DARK = dict(deep=(0.0008, 0.0055, 0.008), body=(0.003, 0.036, 0.036), glow=(0.04, 1.0, 0.28), tip=(0.16, 1.0, 0.26), mid=(0.003, 0.060, 0.040))
def titan3(parent, seed=5, C=DARK, short=6000, long=1500, whips=15, front=7, amp=0.17, k=1.0, axis=(0, -1, 0)):
    random.seed(seed)
    def P(o): o.parent = parent; return o
    off = Vector((seed * 7.1, seed * 3.3, seed))
    def surf(v): return 1 + noise.noise(v * 1.1 + off) * amp + noise.noise(v * 1.1 * 2.7 + off) * amp * 0.4
    P(add(blob(6, amp, 1.1, seed), 'body', skin('skin', C, axis=axis, vein=1.45 * k, focus=1.2, rim=0.09, bump=0.9, scale=2.4, vein_w=0.026, fine=0.17 * k)))
    hair = []
    for v in fib(short, 0.02):
        q = surf(v); L0 = random.uniform(0.07, 0.20); t = tangent(v)
        hair.append(([v * q * 0.99, v * (q + L0 * 0.5) + t * L0 * 0.18, v * (q + L0 * 0.95) + t * L0 * 0.55], [0.0068, 0.0044, 0.0012]))
    P(curves_many(hair, 'hair', spike_mat2('hair', C['deep'], C['mid'], C['tip'], 1.0, 1.32, 0.55 * k, 0.35, 3.0), bevel_res=1, res_u=2))
    lh = []
    for v in fib(long, 0.06):
        q = surf(v); clump = max(0, 0.55 + 1.1 * noise.noise(v * 1.9 + off)); L0 = random.uniform(0.20, 0.50) + 0.38 * clump * random.random(); t = tangent(v); r = random.uniform(0.0055, 0.011)
        pts = [v * (q - 0.02 + L0 * u) + t * (0.34 * L0 * u * u) for u in (0, 0.2, 0.45, 0.72, 1.0)]
        lh.append((pts, [r * 2.1, r * 1.45, r, r * 0.6, r * 0.22]))
    P(curves_many(lh, 'long', spike_mat2('long', C['deep'], C['mid'], C['tip'], 1.05, 1.85, 2.4 * k, 0.28, 2.6), bevel_res=1, res_u=3))
    am = spike_mat2('arm', C['deep'], C['mid'], C['tip'], 1.15, 2.75, 1.9 * k, 0.22, 2.2); arm = []; N = Vector((0, 1, 0))
    for i in range(whips):
        a = 2 * math.pi * (i + 0.5 + random.uniform(-0.26, 0.26)) / whips; v = Vector((math.cos(a), random.uniform(-0.35, 0.25), math.sin(a))).normalized(); t = v.cross(N).normalized() * random.choice((-1, 1))
        arm.append(whip(v, t, N, random.uniform(0.026, 0.040), random.uniform(1.05, 1.85), random.uniform(0, 6.28), random.uniform(0.9, 1.6), random.uniform(0.12, 0.22), 0.30, 24, 0.95))
    # жгуты, направленные к зрителю: дают глубину
    for i in range(front):
        a = 2 * math.pi * (i + 0.3) / front; v = Vector((math.cos(a) * 0.85, -0.62, math.sin(a) * 0.85)).normalized(); t = v.cross(N).normalized() * random.choice((-1, 1))
        arm.append(whip(v, t, N, random.uniform(0.026, 0.036), random.uniform(0.85, 1.25), random.uniform(0, 6.28), random.uniform(0.8, 1.3), random.uniform(0.12, 0.18), 0.35, 24, 0.95))
    P(curves_many(arm, 'arms', am, 4, 4))
if __name__ == '__main__':
    W = int(sys.argv[1]); S = int(sys.argv[2]); s = reset(samples=S, res=(W, W), transparent=True); world((0.004, 0.006, 0.016), 1)
    rt = bpy.data.objects.new('t', None); s.collection.objects.link(rt); titan3(rt)
    T = (0, 0, 0)
    area((0, 4.6, 0.1), T, 3.0, 2700, (1.0, 0.60, 0.22)); area((0, -6, 3.6), T, 1.6, 150, (0.30, 0.62, 1.0))
    camera((0, -9, 0), T, lens=52); exr(sys.argv[3] if len(sys.argv) > 3 else '/tmp/bl/out/titan3.exr')
