import sys; sys.path.insert(0, '/tmp/bl')
from kit import *

def enamel(name, color, rough=0.16):
    return mat(name, Base_Color=color, Roughness=rough, Coat_Weight=1.0, Coat_Roughness=0.03, Subsurface_Weight=0.12, Subsurface_Radius=(0.3, 0.3, 0.4), Subsurface_Scale=0.15)[0]
def metal(name, color=(1.0, 0.60, 0.20), rough=0.2):
    return mat(name, Base_Color=color, Metallic=1.0, Roughness=rough)[0]
def glassy(name, color, rough=0.02, ior=1.38):
    return mat(name, Base_Color=color, Roughness=rough, Transmission_Weight=1.0, IOR=ior, Coat_Weight=0.4, Coat_Roughness=0.02)[0]
def glow(name, color, k):
    return mat(name, Base_Color=(color[0] * 0.5, color[1] * 0.5, color[2] * 0.5), Emission_Color=color, Emission_Strength=k, Roughness=0.4)[0]

def packed(inside, n, radii, tries=9000, gap=0.012, box=(0, 2.1)):
    """Шарики начинки без пересечений: сетка по ячейкам, чтобы не сравнивать всех со всеми."""
    cell = max(radii) * 2 + gap; grid = {}; out = []
    for _ in range(tries):
        if len(out) >= n: break
        p = Vector((random.uniform(*box), random.uniform(-1, 1), random.uniform(-1, 1))); r = random.choice(radii)
        if not inside(p, r): continue
        k = tuple(int(math.floor(c / cell)) for c in p); ok = True
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for q, rr in grid.get((k[0] + dx, k[1] + dy, k[2] + dz), ()):
                        if (p - q).length < r + rr + gap: ok = False; break
                    if not ok: break
                if not ok: break
            if not ok: break
        if ok: grid.setdefault(k, []).append((p, r)); out.append((p, r))
    return out

def capsule_ship(parent, half=1.15, r=1.0, back=(0.9, 0.9, 0.93), front=(0.10, 0.34, 1.0), beads=((1.0, 0.55, 0.12), (0.25, 0.65, 1.0)), k=(1.6, 1.2), gold=None, seed=3, n=240, engrave=True, det=128):
    """Капсула: эмалевый корпус, золотой пояс, стеклянный нос со светящейся начинкой. Нос смотрит по +X."""
    random.seed(seed)
    gold = gold or metal('gold')
    def P(o): o.parent = parent; return o
    P(add(lathe(capsule_profile(half, r, x1=-0.02), det), 'hull', enamel('hull', back)))
    P(add(lathe(capsule_profile(half, r * 0.985, x0=0.02), det), 'nose', glassy('nose', front)))
    P(add(lathe([(-0.16, 0.98), (-0.16, 1.05), (-0.12, 1.085), (0.12, 1.085), (0.16, 1.05), (0.16, 0.98)], det), 'band', gold))
    for x in (-0.085, 0.085): P(add(lathe([(x - 0.014, 1.075), (x - 0.01, 1.105), (x + 0.01, 1.105), (x + 0.014, 1.075)], det), 'edge', gold))
    for i in range(24):
        a = 2 * math.pi * i / 24; P(add(ico(2, 0.036), 'rivet', gold, loc=(0, 1.092 * math.cos(a), 1.092 * math.sin(a))))
    if engrave:
        dark = metal('groove', (0.75, 0.45, 0.16), 0.3)
        for x in (-half * 0.92, -half * 0.45): P(add(lathe([(x - 0.012, r * 0.997), (x - 0.008, r * 1.006), (x + 0.008, r * 1.006), (x + 0.012, r * 0.997)], det), 'ring', dark))
    def inside(p, q):
        x = max(0, p.x - half); return p.x > 0.14 + q and math.sqrt(x * x + p.y ** 2 + p.z ** 2) < 0.86 - q
    ms = [glow('b0', beads[0], k[0]), glow('b1', beads[1], k[1])]
    for i, (p, q) in enumerate(packed(inside, n, [0.075, 0.095, 0.12], box=(0.1, half + 1))):
        P(add(ico(3, q), 'bead', ms[0 if i % 5 < 2 else 1], loc=p))

def tablet(parent, r=1.0, h=0.42, color=(0.93, 0.92, 0.88), score=True, gold=None):
    """Круглая таблетка с риской. Ось — X."""
    def P(o): o.parent = parent; return o
    prof = [(-h, 1e-4), (-h, r * 0.55)]
    for i in range(13):
        a = math.pi / 2 * i / 12; prof.append((-h * 0.62 - h * 0.38 * math.cos(a), r * 0.55 + r * 0.45 * math.sin(a)))
    prof += [(-x, y) for x, y in reversed(prof)]
    P(add(lathe(prof, 128), 'tab', enamel('tab', color, 0.3)))
    P(add(lathe([(-0.07, r * 0.99), (-0.05, r * 1.03), (0.05, r * 1.03), (0.07, r * 0.99)], 128), 'rim', gold or metal('gold')))
