import glob, os
from fontTools.ttLib import TTFont
os.makedirs('/tmp/fonts/ttf', exist_ok=True)
for f in glob.glob('/tmp/fonts/x-*/package/files/*-normal.woff2'):
    b = os.path.basename(f)[:-6]
    if any(s in b for s in ('unbounded-cyrillic-900', 'unbounded-latin-900', 'unbounded-cyrillic-800', 'unbounded-latin-800', 'rubik-cyrillic-700', 'rubik-latin-700', 'exo-2-cyrillic-700', 'exo-2-latin-700', 'unbounded-cyrillic-700', 'unbounded-latin-700')) and 'ext' not in b:
        t = TTFont(f); t.flavor = None; t.save(f'/tmp/fonts/ttf/{b}.ttf'); print(b, len(t.getGlyphOrder()))
