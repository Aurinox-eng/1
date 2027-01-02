"""Прикидка кадра меню: небо + титан (квадратный кадр, центр — солнце)."""
import sys; from grade2 import *
def place(dst, a, cx, cy, w, gain=1.0, flip=False):
    """Положить слой a (линейный, RGBA с умноженной альфой) шириной w с центром cx, cy."""
    h = round(a.shape[0] * w / a.shape[1]); b = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA if w < a.shape[1] else cv2.INTER_CUBIC)
    if flip: b = b[:, ::-1]
    x, y = round(cx - w / 2), round(cy - h / 2); H, W = dst.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0: return dst
    s = b[y0 - y:y1 - y, x0 - x:x1 - x]; dst[y0:y1, x0:x1] = s[..., :3] * gain + dst[y0:y1, x0:x1] * (1 - s[..., 3:4]); return dst
if __name__ == '__main__':
    W, H = 1280, 720; t = load('/tmp/bl/out/titan3.exr'); bg, d = sky(W, H, 0.5, 0.51, 0.265)
    place(bg, t, W * 0.5, H * 0.51, int(H * 1.42)); save('/tmp/bl/out/c3.jpg', finish(bg, d, W / 960))
