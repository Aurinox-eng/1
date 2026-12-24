import sys; sys.path.insert(0, '/tmp/bl')
from export_menu import *; import glob, os
for f in sorted(glob.glob('/tmp/bl/props/*.exr')):
    n = os.path.basename(f)[:-4]; webp(n if not n in ('wave', 'round') else 'btn-' + n, solid(load(f), k=0.6, inner=0.8, sat=0.62), 90)
