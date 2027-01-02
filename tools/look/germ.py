import sys; sys.path.insert(0, '/tmp/bl')
from kit import *
import numpy as np

def fib(n, jitter=0.0):
    g = math.pi * (3 - math.sqrt(5)); out = []
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n; r = math.sqrt(max(0, 1 - z * z)); a = g * i
        v = Vector((r * math.cos(a), r * math.sin(a), z))
        if jitter: v = (v + Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1))) * jitter).normalized()
        out.append(v)
    return out

def gel(name, deep, body, glow, vein=5.0, rim=1.6, rough=0.28, scale=2.6, sss=0.5, bump=0.35, vein_w=0.05, coat=0.6):
    """Живая оболочка: тёмное тело, светящиеся прожилки (Вороной), яркая кромка, мокрый блеск."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    tc = N.new('ShaderNodeTexCoord')
    warp = N.new('ShaderNodeTexNoise'); warp.inputs['Scale'].default_value = 2.2; warp.inputs['Detail'].default_value = 3
    mixv = N.new('ShaderNodeVectorMath'); mixv.operation = 'MULTIPLY_ADD'; mixv.inputs[1].default_value = (0.35, 0.35, 0.35)
    L.new(tc.outputs['Object'], warp.inputs['Vector']); L.new(warp.outputs['Color'], mixv.inputs[0]); L.new(tc.outputs['Object'], mixv.inputs[2])
    vor = N.new('ShaderNodeTexVoronoi'); vor.feature = 'DISTANCE_TO_EDGE'; vor.inputs['Scale'].default_value = scale
    L.new(mixv.outputs[0], vor.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB'); cr = ramp.color_ramp; cr.interpolation = 'EASE'
    cr.elements[0].position = 0.0; cr.elements[0].color = (1, 1, 1, 1); cr.elements[1].position = vein_w; cr.elements[1].color = (0, 0, 0, 1)
    L.new(vor.outputs['Distance'], ramp.inputs[0])
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.35
    pw = N.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.2
    L.new(lw.outputs['Facing'], pw.inputs[0])
    # цвет тела: от глубокого к светлому по шуму
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 5.0; n2.inputs['Detail'].default_value = 6
    L.new(tc.outputs['Object'], n2.inputs['Vector'])
    cr2 = N.new('ShaderNodeValToRGB'); cr2.color_ramp.elements[0].position = 0.35; cr2.color_ramp.elements[0].color = (*deep, 1); cr2.color_ramp.elements[1].position = 0.7; cr2.color_ramp.elements[1].color = (*body, 1)
    L.new(n2.outputs['Fac'], cr2.inputs[0]); L.new(cr2.outputs[0], b.inputs['Base Color'])
    # свечение: прожилки + кромка
    a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; a.inputs[1].default_value = vein; L.new(ramp.outputs[0], a.inputs[0])
    c = N.new('ShaderNodeMath'); c.operation = 'MULTIPLY_ADD'; c.inputs[1].default_value = rim; L.new(pw.outputs[0], c.inputs[0]); L.new(a.outputs[0], c.inputs[2])
    b.inputs['Emission Color'].default_value = (*glow, 1); L.new(c.outputs[0], b.inputs['Emission Strength'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (0.4, 0.8, 0.5); b.inputs['Subsurface Scale'].default_value = 0.25
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.08
    # рельеф: пузыри между прожилками и мелкая зернистость
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.12
    cr3 = N.new('ShaderNodeValToRGB'); cr3.color_ramp.interpolation = 'EASE'; cr3.color_ramp.elements[0].position = 0; cr3.color_ramp.elements[1].position = 0.28
    L.new(vor.outputs['Distance'], cr3.inputs[0])
    n3 = N.new('ShaderNodeTexNoise'); n3.inputs['Scale'].default_value = 26; n3.inputs['Detail'].default_value = 4; L.new(tc.outputs['Object'], n3.inputs['Vector'])
    s2 = N.new('ShaderNodeMath'); s2.operation = 'MULTIPLY_ADD'; s2.inputs[1].default_value = 0.16; L.new(n3.outputs['Fac'], s2.inputs[0]); L.new(cr3.outputs[0], s2.inputs[2])
    L.new(s2.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m

def spike_mat(name, base, tip, strength=4.0):
    """Отросток: у основания тёмный, к кончику светится (по радиусу от середины тела)."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    g = N.new('ShaderNodeNewGeometry'); ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(g.outputs['Position'], ln.inputs[0])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.95; mr.inputs['From Max'].default_value = 1.55; L.new(ln.outputs['Value'], mr.inputs['Value'])
    mx = N.new('ShaderNodeValToRGB'); mx.color_ramp.elements[0].color = (*base, 1); mx.color_ramp.elements[1].color = (*tip, 1); L.new(mr.outputs[0], mx.inputs[0])
    L.new(mx.outputs[0], b.inputs['Base Color']); L.new(mx.outputs[0], b.inputs['Emission Color'])
    p = N.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 2.5; L.new(mr.outputs[0], p.inputs[0])
    q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = strength; q.inputs[2].default_value = 0.05; L.new(p.outputs[0], q.inputs[0]); L.new(q.outputs[0], b.inputs['Emission Strength'])
    b.inputs['Roughness'].default_value = 0.25; b.inputs['Coat Weight'].default_value = 0.5
    b.inputs['Subsurface Weight'].default_value = 0.4; b.inputs['Subsurface Scale'].default_value = 0.1
    return m

def blob(sub=6, amp=0.09, freq=1.3, seed=0, squash=(1, 1, 1)):
    me = ico(sub, 1.0); off = Vector((seed * 7.1, seed * 3.3, seed))
    n = len(me.vertices); co = np.empty(n * 3, 'f'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    for i in range(n):
        v = Vector(co[i]); k = noise.noise(v * freq + off) * amp + noise.noise(v * freq * 2.7 + off) * amp * 0.4
        co[i] = [v.x * (1 + k) * squash[0], v.y * (1 + k) * squash[1], v.z * (1 + k) * squash[2]]
    me.vertices.foreach_set('co', co.ravel()); me.update(); return me
