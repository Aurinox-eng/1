"""Капсулы эскадры для меню: три ракурса. Солнце — справа за капсулой (левая половина кадра; правая — зеркально)."""
import sys; sys.path.insert(0, '/tmp/bl')
from hero import *
which = sys.argv[1]; K = float(sys.argv[2]); S = int(sys.argv[3])
V = {  # ракурс: крен, наклон носа вверх, поворот носа от зрителя; размер кадра; ширина поля
  'a': dict(roll=20, pitch=16, yaw=26, res=(960, 720), scale=5.1, seed=3),
  'b': dict(roll=60, pitch=-11, yaw=14, res=(700, 460), scale=5.0, seed=8),
  'c': dict(roll=100, pitch=33, yaw=30, res=(480, 420), scale=4.7, seed=11),
}[which]
s = reset(samples=S, res=tuple(int(v * K) for v in V['res']), transparent=True, bounces=10); world((0.006, 0.009, 0.02), 1)
e = bpy.data.objects.new('e', None); s.collection.objects.link(e); hero(e, seed=V['seed'], n=260 if which == 'a' else 200, radii=(0.075, 0.10, 0.125) if which == 'a' else (0.10, 0.13, 0.16))
e.rotation_mode = 'ZYX'; e.rotation_euler = (math.radians(V['roll']), math.radians(-V['pitch']), math.radians(V['yaw']))
t = Vector((0, 0, 0))
area(t + Vector((-2.5, -4.5, 5.5)), t, 5, 560, (0.90, 0.94, 1.0), 'RECTANGLE', 0.7)
area(t + Vector((3.5, -5, -3.5)), t, 5, 190, (0.35, 0.6, 1.0), 'RECTANGLE', 0.5)
area(t + Vector((6.5, 5.5, 1.5)), t, 4, 1150, (1.0, 0.58, 0.22), 'RECTANGLE', 2.0)
area(t + Vector((-5, 5, -2.5)), t, 4, 170, (0.35, 0.55, 1.0), 'RECTANGLE', 1.2)
camera((0, -14, 0), (0, 0, 0), ortho=V['scale']); exr(f'/tmp/bl/out/cap-{which}.exr')
