"""Кадры башен → файлы игры: полоса уровней I–V на каждую башню, основания, значки."""
import sys; sys.path.insert(0, '/tmp/bl')
from export_menu import *; import export_menu, os
from isheet_ids import IDS
def im(p, k=0.8): return solid(load(p), k=k, inner=0.8, sat=0.62)
what = sys.argv[2:]
if 'base' in what: webp('tower-base', np.hstack([im(f'/tmp/bl/tw/base-x-{l}.exr') if os.path.exists(f'/tmp/bl/tw/base-x-{l}.exr') else im(f'/tmp/bl/tw/base-base-{l}.exr') for l in range(1, 6)]), 90)
if 'icons' in what:
    a = [im(f'/tmp/bl/tw/icon-{i}-1.exr') for i in IDS]; webp('icons', np.vstack([np.hstack(a[r * 4:r * 4 + 4]) for r in range(4)]), 90)
if 'heads' in what:
    for i in IDS:
        fs = [f'/tmp/bl/tw/head-{i}-{l}.exr' for l in range(1, 6)]
        if all(map(os.path.exists, fs)): webp(f'tower-{i}', np.hstack([im(f) for f in fs]), 90)
        else: print('нет', i)
