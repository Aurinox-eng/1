"""Общие приёмы для моделей: сцена, свет, материалы, рендер (Blender Cycles, процессор)."""
import bpy, math, random, os, sys, time
from mathutils import Vector, noise

def reset(samples=48, res=(512, 512), transparent=True, look='AgX - Medium High Contrast', exposure=0.0, bounces=8):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device = 'CPU'
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.03
    c.use_denoising = True
    try: c.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    c.max_bounces = bounces
    c.transmission_bounces = bounces
    c.transparent_max_bounces = 12
    c.volume_bounces = 0
    c.caustics_reflective = False
    c.caustics_refractive = False
    s.render.resolution_x, s.render.resolution_y = res
    s.render.resolution_percentage = 100
    s.render.film_transparent = transparent
    c.film_transparent_glass = transparent
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    s.render.image_settings.compression = 15
    s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = look
    except Exception as e: print('look', e)
    s.view_settings.exposure = exposure
    w = bpy.data.worlds.new('w'); s.world = w
    w.use_nodes = True
    return s

def world(color=(0.01, 0.015, 0.03), strength=1.0, gradient=None):
    w = bpy.context.scene.world
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (*color, 1); bg.inputs[1].default_value = strength
    nt.links.new(bg.outputs[0], out.inputs[0])
    if gradient:
        # отражения: небо из нескольких мягких полос света, чтобы лак и стекло было чему отражать
        tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        nt.links.new(tc.outputs['Generated'], sep.inputs[0])
        m = nt.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = 0.5; m.inputs[2].default_value = 0.5
        nt.links.new(sep.outputs[2], m.inputs[0]); nt.links.new(m.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
        cr = ramp.color_ramp
        while len(cr.elements) > 1: cr.elements.remove(cr.elements[-1])
        for i, (p, col) in enumerate(gradient):
            e = cr.elements[0] if i == 0 else cr.elements.new(p)
            e.position = p; e.color = (*col, 1)

def area(loc, target, size, power, color=(1, 1, 1), shape='DISK', size_y=None):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = shape; l.size = size
    if size_y: l.size_y = size_y
    l.energy = power; l.color = color
    o = bpy.data.objects.new('a', l); bpy.context.scene.collection.objects.link(o)
    o.location = loc
    d = Vector(target) - Vector(loc)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return o

def point(loc, power, color=(1, 1, 1), r=0.1):
    l = bpy.data.lights.new('p', 'POINT'); l.energy = power; l.color = color; l.shadow_soft_size = r
    o = bpy.data.objects.new('p', l); bpy.context.scene.collection.objects.link(o); o.location = loc
    return o

def camera(loc, target, lens=50, ortho=None, dof=None, fstop=2.8):
    cam = bpy.data.cameras.new('c')
    o = bpy.data.objects.new('c', cam); bpy.context.scene.collection.objects.link(o)
    o.location = loc
    d = Vector(target) - Vector(loc)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    if ortho: cam.type = 'ORTHO'; cam.ortho_scale = ortho
    else: cam.lens = lens
    if dof is not None:
        cam.dof.use_dof = True; cam.dof.focus_distance = dof; cam.dof.aperture_fstop = fstop
    bpy.context.scene.camera = o
    return o

def mat(name='m', **kw):
    """Principled BSDF: имена входов — как в Blender, с подчёркиваниями вместо пробелов."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    for k, v in kw.items():
        key = k.replace('_', ' ')
        i = b.inputs[key]
        i.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and i.type == 'RGBA' else v
    return m, nt, b

def add(obj_data, name='o', material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    o = bpy.data.objects.new(name, obj_data); bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = rot; o.scale = scale
    if material: 
        obj_data.materials.clear(); obj_data.materials.append(material)
    if smooth and hasattr(obj_data, 'polygons'):
        for p in obj_data.polygons: p.use_smooth = True
    return o

def uv_sphere(seg=96, rings=64, r=1.0):
    import bmesh
    me = bpy.data.meshes.new('s'); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r); bm.to_mesh(me); bm.free()
    return me

def ico(sub=5, r=1.0):
    import bmesh
    me = bpy.data.meshes.new('i'); bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); bm.to_mesh(me); bm.free()
    return me

def lathe(profile, seg=128):
    """Тело вращения вокруг оси X: профиль — точки (x, радиус)."""
    me = bpy.data.meshes.new('l'); vs = []; fs = []
    n = len(profile)
    for x, r in profile:
        for k in range(seg):
            a = 2 * math.pi * k / seg
            vs.append((x, r * math.cos(a), r * math.sin(a)))
    for i in range(n - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg
            fs.append((a, b, b + seg, a + seg))
    me.from_pydata(vs, [], fs); me.update()
    return me

def capsule_profile(half, r, n=24, x0=None, x1=None):
    """Профиль капсулы вдоль X (половина длины цилиндра `half`, радиус r); x0, x1 — обрезать."""
    pts = []
    for i in range(n + 1):
        a = math.pi - (math.pi / 2) * i / n
        pts.append((-half + r * math.cos(a), r * math.sin(a)))
    for i in range(n + 1):
        a = math.pi / 2 - (math.pi / 2) * i / n
        pts.append((half + r * math.cos(a), r * math.sin(a)))
    pts = [(x, max(y, 1e-4)) for x, y in pts]
    if x0 is None and x1 is None: return pts
    lo = x0 if x0 is not None else -1e9; hi = x1 if x1 is not None else 1e9
    import bisect
    def at(x):
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            if ax <= x <= bx and bx > ax: return ay + (by - ay) * (x - ax) / (bx - ax)
        return pts[0][1] if x < pts[0][0] else pts[-1][1]
    out = [p for p in pts if lo < p[0] < hi]
    if x0 is not None: out.insert(0, (lo, at(lo)))
    if x1 is not None: out.append((hi, at(hi)))
    return out

def curve_tube(points, radii, name='t', material=None, res=2, bevel=1.0, cyclic=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = bevel; cu.bevel_resolution = 4; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('NURBS' if not cyclic else 'POLY'); sp.points.add(len(points) - 1)
    for p, co, r in zip(sp.points, points, radii): p.co = (*co, 1); p.radius = r
    if not cyclic: sp.use_endpoint_u = True; sp.order_u = min(4, len(points))
    sp.use_cyclic_u = cyclic
    if material: cu.materials.append(material)
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o)
    return o

def render(path):
    s = bpy.context.scene; s.render.filepath = path
    t = time.time(); bpy.ops.render.render(write_still=True); print('RENDER', os.path.basename(path), round(time.time() - t, 1), 's', flush=True)

def exr(path):
    """Рендер в линейный EXR (проявка — post.py)."""
    s = bpy.context.scene
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'; s.render.image_settings.exr_codec = 'DWAA'
    render(path)

def curves_many(strands, name='hair', material=None, bevel_res=2, res_u=3):
    """Много отростков одним объектом: strands — список (точки, радиусы)."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = bevel_res; cu.resolution_u = res_u; cu.use_fill_caps = True
    for pts, radii in strands:
        sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1)
        for p, co, r in zip(sp.points, pts, radii): p.co = (co[0], co[1], co[2], 1); p.radius = r
        sp.use_endpoint_u = True; sp.order_u = min(4, len(pts))
    if material: cu.materials.append(material)
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o); return o

def balls(items, name='balls', material=None, sub=2):
    """Много шариков одной сеткой: items — (центр, радиус)."""
    import bmesh
    base = ico(sub, 1.0); import numpy as np
    n = len(base.vertices); co = np.empty(n * 3, 'f'); base.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    f = np.array([list(p.vertices) for p in base.polygons], 'i')
    vs = np.concatenate([co * r + np.array(c, 'f') for c, r in items]); fs = np.concatenate([f + i * n for i in range(len(items))])
    me = bpy.data.meshes.new(name); me.from_pydata(vs.tolist(), [], fs.tolist()); me.update()
    return add(me, name, material)
