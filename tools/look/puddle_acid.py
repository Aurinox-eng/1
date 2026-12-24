# Едкая лужа Сиропа: та же снятая лужа, перекрашенная в лимонный.   python puddle_acid.py src/look/battle
import sys, cv2, numpy as np
out = sys.argv[1]
im = cv2.imread(f'{out}/puddle.webp', cv2.IMREAD_UNCHANGED)
b, g, r = (im[:, :, i].astype(np.float32) for i in range(3))
im[:, :, :3] = np.dstack([b * 0.75, r * 0.72 + g * 0.34, r * 1.14 + 10]).clip(0, 255).astype(np.uint8)
im[im[:, :, 3] == 0] = 0
cv2.imwrite(f'{out}/puddle-acid.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 88])
