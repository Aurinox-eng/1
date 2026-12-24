"""Кадры бактерий → листы кадров для игры."""
import sys; sys.path.insert(0, '/tmp/bl')
from export_menu import *; import export_menu, glob, json
from math import ceil
META = {'coccus': 66, 'swarm': 33, 'rod': 50, 'runner': 44, 'splitter': 60, 'armored': 105, 'colony': 92, 'leader': 70, 'armadillo': 130, 'queen': 110, 'giant': 118, 'slick': 52}
SHIFT = {'swarm': -0.75, 'rod': -1.35, 'leader': -1.45, 'runner': -1.15, 'slick': -0.35}
out = {}
for kind in sys.argv[2:]:
    fs = sorted(glob.glob(f'/tmp/bl/frames/{kind}/*.exr')); ims = [solid(load(f), k=0.5, inner=0.8, sat=0.62, gain=1.05) for f in fs]; h, w = ims[0].shape[:2]
    # общая рамка всех кадров: лишний воздух по краям не хранится
    al = np.max([i[..., 3] for i in ims], 0); ys, xs = np.where(al > 6); x0, x1, y0, y1 = max(0, xs.min() - 2), min(w, xs.max() + 3), max(0, ys.min() - 2), min(h, ys.max() + 3); ims = [i[y0:y1, x0:x1] for i in ims]; fh, fw = ims[0].shape[:2]
    # лист не больше 2048 по каждой стороне: слишком крупные кадры чуть уменьшаются
    q = 1.0; fit = lambda q: (int(2048 // int(fw * q))) * (int(2048 // int(fh * q))) >= len(ims)
    while not fit(q): q -= 0.01
    R = META[kind]; cx, cy = (w / 2 - x0) / fw, (h / 2 + SHIFT.get(kind, 0) * R - y0) / fh
    if q < 1: nw, nh = int(fw * q), int(fh * q); ims = [cv2.resize(i, (nw, nh), interpolation=cv2.INTER_AREA) for i in ims]; R *= nw / fw; fw, fh = nw, nh
    cols = max(1, min(len(ims), int(2048 // fw))); best = min(range(1, cols + 1), key=lambda c: (abs(c * fw - ceil(len(ims) / c) * fh) + (4000 if ceil(len(ims) / c) * fh > 2048 else 0))); rows = ceil(len(ims) / best); sheet = np.zeros((rows * fh, best * fw, 4), 'u1')
    for i, im in enumerate(ims): r, c = divmod(i, best); sheet[r * fh:(r + 1) * fh, c * fw:(c + 1) * fw] = im
    webp(f'bug-{kind}', sheet, 88); out[kind] = dict(frames=len(ims), cols=best, w=fw, h=fh, cx=round(cx, 4), cy=round(cy, 4), r=round(R, 2))
p = '/tmp/bl/webg/sheets.json'; old = json.load(open(p)) if __import__('os').path.exists(p) else {}; old.update(out); json.dump(old, open(p, 'w')); print(json.dumps(out))
