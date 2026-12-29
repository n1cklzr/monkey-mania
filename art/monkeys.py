"""Sculpts Bump, Echo and Zip in Blender and exports models/monkeys.glb.

    pip install bpy && python art/monkeys.py          (or: blender -b -P art/monkeys.py)

Coordinates below are the game's: x right, y up, z towards the viewer. P() turns them into Blender's.
Shapes are built from soft blobs, melted together with a voxel remesh, smoothed, and thinned out.
Colour lives in the vertices, with ambient occlusion baked in by Cycles. Vertex alpha scales the ink outline.
"""
import bpy, math, os, sys
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'models', 'monkeys.glb')
CAST = {
    'blind': dict(fur='#c4622a', fur2='#f09a50', skin='#ffd9b0', suit='#ff7a1f', suit2='#ffb03a', trim='#ffe14d', ear='#ff9f8a'),
    'deaf': dict(fur='#ff9d2e', fur2='#ffc95c', skin='#ffe6c2', suit='#12c4ba', suit2='#5ff0dc', trim='#fff6e0', ear='#ff9f9a'),
    'mute': dict(fur='#6f8dff', fur2='#a5bcff', skin='#ffe0cf', suit='#ff4f9e', suit2='#ff93c8', trim='#ffe95c', ear='#ff9fc0'),
}
P = lambda x, y, z: Vector((x, -z, y))
SC = bpy.context.scene


def lin(h, k=1.0):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [min(1, (x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) * k) for x in c]


def mix(a, b, t):
    t = max(0, min(1, t))
    return [x + (y - x) * t for x, y in zip(a, b)]


def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def activate(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def blob(x, y, z, rx, ry, rz, rot=(0, 0, 0), seg=28):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg * 2 // 3, radius=1)
    o = bpy.context.object
    # rot is in game axes
    r = Euler((rot[0], -rot[2], rot[1])).to_matrix().to_4x4()
    o.matrix_world = Matrix.Translation(P(x, y, z)) @ r @ Matrix.Diagonal((rx, rz, ry, 1))
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def rope(points, seg=16):
    """A tapered chain of blobs through [(x, y, z, radius)...]."""
    out = []
    for a, b in zip(points, points[1:]):
        d = math.dist(a[:3], b[:3])
        n = max(2, int(d / (min(a[3], b[3]) * .45)))
        for i in range(n + 1):
            t = i / n
            x, y, z, r = [p + (q - p) * t for p, q in zip(a, b)]
            out.append(blob(x, y, z, r, r, r, seg=seg))
    return out


def curve(points, n=5):
    """Catmull-Rom through points, so ropes bend softly."""
    pts = [points[0]] + points + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        a, b, c, d = pts[i - 1:i + 3]
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3) for p, q, r, s in zip(a, b, c, d)))
    return out + [points[-1]]


def torus(x, y, z, R, r, rot=(0, 0, 0), scale=(1, 1, 1), arc=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=32, minor_segments=10)
    o = bpy.context.object  # lies flat in Blender's xy = the game's xz
    r3 = Euler((rot[0], -rot[2], rot[1])).to_matrix().to_4x4()
    o.matrix_world = Matrix.Translation(P(x, y, z)) @ r3 @ Matrix.Diagonal((scale[0], scale[2], scale[1], 1))
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def slab(x, y, z, w, h, d, r=.03, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True)
    m = o.modifiers.new('b', 'BEVEL'); m.width = r; m.segments = 3
    bpy.ops.object.modifier_apply(modifier='b')
    r3 = Euler((rot[0], -rot[2], rot[1])).to_matrix().to_4x4()
    o.matrix_world = Matrix.Translation(P(x, y, z)) @ r3
    bpy.ops.object.transform_apply(location=True, rotation=True)
    return o


def join(objs, name='part'):
    activate(objs[0])
    for o in objs:
        o.select_set(True)
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    return o


def melt(objs, voxel, soft, tris):
    """Fuse overlapping blobs into one sculpted skin."""
    o = join(objs)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = soft
    bpy.ops.object.modifier_apply(modifier='r')
    bpy.ops.object.modifier_apply(modifier='s')
    return thin(o, tris)


def thin(o, tris):
    activate(o)
    o.data.calc_loop_triangles()
    n = len(o.data.loop_triangles)
    if n > tris:
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / n
        bpy.ops.object.modifier_apply(modifier='d')
    return o


def paint(o, f, line=1.0):
    """f(x, y, z, normal) -> linear rgb, in game coordinates."""
    for a in list(o.data.color_attributes):
        o.data.color_attributes.remove(a)
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for v in o.data.vertices:
        c = v.co
        r = f(c.x, c.z, -c.y, Vector((v.normal.x, v.normal.z, -v.normal.y)))
        w = line(c.x, c.z, -c.y) if callable(line) else line
        a.data[v.index].color = (*r[:3], w)
    return o


flat = lambda h: (lambda x, y, z, n, c=lin(h): c)


def finish(objs, name):
    o = join(objs, name)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


# ---------- heads ----------
def head(role, c):
    fur, fur2, skin, ear = lin(c['fur']), lin(c['fur2']), lin(c['skin']), lin(c['ear'])
    chub = {'blind': 1.08, 'deaf': 1.0, 'mute': .96}[role]
    b = [blob(0, .33, -.02, .43, .39, .39, seg=40), blob(0, .19, .0, .40 * chub, .27, .35, seg=36)]
    for s in (-1, 1):
        b += [blob(s * .24 * chub, .14, .06, .20, .17, .22), blob(s * .40, .27, -.03, .1, .1, .07)]  # cheek fluff, ear root
        b += [torus(s * .515, .29, -.05, .118, .048, (math.pi / 2, s * .42, s * -.12), (1, 1, 1.06)), blob(s * .51, .29, -.075, .125, .13, .035, (0, s * .42, 0))]
    tuft = {
        'blind': [[(-.02, .66, .02, .10), (-.10, .80, .05, .066), (-.17, .86, .10, .026)], [(.02, .68, 0, .10), (.03, .81, .02, .07), (.0, .89, .08, .024)], [(.06, .66, 0, .09), (.16, .79, .03, .06), (.24, .82, .08, .022)]],
        'deaf': [[(0, .66, .08, .11), (.04, .80, .14, .085), (.0, .88, .24, .055), (-.08, .86, .30, .024)], [(-.06, .67, .02, .08), (-.15, .78, .06, .05), (-.22, .78, .12, .02)]],
        'mute': [[(.0, .66, .0, .11), (.02, .80, -.02, .088), (.08, .91, .02, .058), (.17, .94, .08, .022)], [(-.05, .67, .03, .08), (-.10, .82, .06, .055), (-.16, .88, .12, .02)], [(.07, .65, .02, .07), (.17, .74, .05, .045), (.24, .74, .1, .018)]],
    }[role]
    for t in tuft:
        b += rope(curve(t))
    H = melt(b, .0145, 7, 3800)
    paint(H, lambda x, y, z, n: mix(mix(fur, fur2, smooth(.50, 1.0, y) * .9 + max(0, n.y) * .12), [k * .72 for k in fur], smooth(.12, -.12, y) * .55))
    parts = [H]
    # face: a heart of soft skin with real cheeks
    f = [blob(0, .115, .235, .235, .15, .20, seg=36), blob(0, .30, .20, .2, .15, .16)]
    for s in (-1, 1):
        f += [blob(s * .145, .325, .20, .185, .195, .175, seg=32), blob(s * .175, .12, .20, .15, .12, .17, seg=28)]
    F = melt(f, .0125, 9, 1900)
    blush, deep = lin('#ff7f86'), lin('#f0a882')

    def face(x, y, z, n):
        k = mix(skin, blush, smooth(.115, .02, math.hypot((abs(x) - .245) * .9, (y - .135) * 1.25)) * .8)
        return mix(k, deep, smooth(.02, -.05, y) * .5)
    parts.append(paint(F, face, .55))
    for s in (-1, 1):
        parts.append(paint(blob(s * .522, .29, -.036, .092, .098, .03, (0, s * .42, 0), 20), lambda x, y, z, n: mix(ear, skin, smooth(.26, .38, y) * .55), 0))
    # button nose
    N = melt([blob(0, .222, .425, .046, .030, .034), blob(-.022, .230, .424, .028, .024, .03), blob(.022, .230, .424, .028, .024, .03)], .006, 4, 500)
    parts.append(paint(N, lambda x, y, z, n: mix(lin('#5c2436'), lin('#b45a6a'), smooth(.4, 1, n.y)), .35))
    parts += {'blind': blindfold, 'deaf': phones, 'mute': tape}[role](c)
    return finish(parts, role + '_head')


def shell(rx, rz, y0, y1, bulge, seg=64):
    """A cloth band hugging the head."""
    vs, fs, rings = [], [], 7
    for j in range(rings):
        t = j / (rings - 1)
        k = 1 + bulge * math.sin(t * math.pi)
        for i in range(seg):
            a = i / seg * math.tau
            fold = 1 + .006 * math.sin(a * 9 + t * 4)
            vs.append(P(math.sin(a) * rx * k * fold, y0 + (y1 - y0) * t + .012 * math.cos(a), math.cos(a) * rz * k * fold - .015))
    for j in range(rings - 1):
        for i in range(seg):
            fs.append((j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    me = bpy.data.meshes.new('band'); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new('band', me); SC.collection.objects.link(o)
    activate(o)
    m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .035; m.offset = 1
    bpy.ops.object.modifier_apply(modifier='t')
    return o


def blindfold(c):
    a, d = lin('#7a4dff'), lin('#4a22c9')
    cloth = lambda x, y, z, n: mix(mix(d, a, smooth(.20, .34, y)), lin('#a98bff'), smooth(.36, .46, y) * .6)
    band = shell(.427, .405, .215, .445, .035)
    out = [paint(band, cloth, .9)]
    knot = melt([blob(.10, .33, -.44, .075, .07, .06), blob(.22, .38, -.47, .13, .08, .045, (0, 0, .5)), blob(-.02, .39, -.47, .12, .075, .045, (0, 0, -.6))] + rope(curve([(.12, .32, -.45, .05), (.22, .20, -.50, .058), (.24, .05, -.50, .05)])) + rope(curve([(.08, .32, -.45, .05), (.02, .18, -.51, .055), (-.02, .06, -.50, .045)])), .011, 5, 900)
    out.append(paint(knot, cloth))
    gold = '#ffe14d'
    for s in (-1, 1):  # happy sewn-on eyes with lashes
        pts = []
        for i in range(9):
            t = i / 8 * 2 - 1
            x = s * .165 + t * .082
            pts.append((x, .285 + .062 * (1 - t * t), .394 * math.sqrt(max(0, 1 - (x / .44) ** 2)) + .052, .0155))
        out.append(paint(melt(rope(pts, 10), .006, 3, 260), flat(gold), .5))
        for k in (-.7, 0, .7):
            x = s * .165 + k * .082
            y = .285 + .062 * (1 - k * k)
            z = .394 * math.sqrt(1 - (x / .44) ** 2) + .052
            out.append(paint(join(rope([(x, y, z, .009), (x + k * .035, y + .04, z - .004, .006)], 6)), flat(gold), 0))
    return out


def phones(c):
    red, dark, gold = lin('#ff2f55'), lin('#c4123c'), lin('#ffd83a')
    arc = [(math.cos(a) * .505, .30 + math.sin(a) * .455, -.02, .036 + .012 * math.sin(a)) for a in [math.pi * i / 22 for i in range(23)]]
    out = [paint(melt(rope(arc, 14), .011, 3, 900), lambda x, y, z, n: mix(red, lin('#ff8a9c'), smooth(.55, .8, y) * smooth(.1, .8, n.y)))]
    for s in (-1, 1):
        out.append(paint(thin(blob(s * .515, .28, -.01, .085, .175, .17, seg=32), 600), lambda x, y, z, n: mix(dark, red, smooth(.12, .36, y))))
        out.append(paint(torus(s * .47, .28, -.01, .135, .05, (0, 0, math.pi / 2)), flat('#4a2a78'), .6))
        out.append(paint(thin(blob(s * .585, .28, -.01, .045, .105, .10, seg=26), 300), lambda x, y, z, n: mix(gold, lin('#fff0a0'), smooth(.28, .38, y)), .6))
    # little boom mic
    out.append(paint(melt(rope(curve([(.52, .16, .06, .02), (.46, .04, .22, .016), (.30, .0, .37, .016)]), 10) + [blob(.27, .0, .385, .04, .034, .034)], .008, 3, 380), lambda x, y, z, n: lin('#3a2a66') if x > .315 else gold))
    return out


def tape(c):
    out = []
    for r, dz in ((.42, .012), (-.42, 0)):
        o = slab(0, .085, .0, .34, .088, .02, .006, (0, 0, r))
        activate(o)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.subdivide(number_cuts=5); bpy.ops.object.mode_set(mode='OBJECT')
        for v in o.data.vertices:  # wrap it round the muzzle
            x, y = v.co.x, v.co.z
            v.co.y -= .437 + dz - 1.35 * x * x - 1.0 * (y - .105) ** 2
        thin(o, 420)
        out.append(paint(o, lambda x, y, z, n: mix(lin('#fff8ea'), lin('#e6d3ff'), .5 + .5 * math.sin((x + y) * 90) if abs(n.z) > .5 else .8), .8))
    return out


# ---------- bodies ----------
def body(role, c):
    suit, suit2, trim, fur = lin(c['suit']), lin(c['suit2']), lin(c['trim']), lin(c['fur'])
    fat = {'blind': 1.12, 'deaf': 1.0, 'mute': .94}[role]
    b = [blob(0, .36, -.01, .265 * fat, .28, .235 * fat, seg=36), blob(0, .19, .03, .325 * fat, .24, .29 * fat, seg=36)]
    for s in (-1, 1):
        b += [blob(s * .235, .47, .0, .11, .1, .105)]
        b += rope([(s * .16, .06, .10, .145), (s * .25, .03, .36, .118)], 24)
    B = melt(b, .0135, 9, 2800)
    paint(B, lambda x, y, z, n: mix(mix(suit, suit2, smooth(.25, .6, y) * .45 + max(0, n.y) * .25), [k * .7 for k in suit], smooth(.1, -.1, y) * .5))
    parts = [B]
    # soft tummy patch
    T_ = thin(blob(0, .215, .13 * fat, .215 * fat, .19, .215 * fat, seg=30), 420)
    parts.append(paint(T_, lambda x, y, z, n: mix(suit2, [1, 1, 1], smooth(.2, .45, y) * .25), .35))
    # puffy collar, cuffs of the boots, boots
    ring = [blob(math.cos(a) * .2, .585, math.sin(a) * .185, .082, .062, .082, seg=16) for a in [math.tau * i / 12 for i in range(12)]]
    parts.append(paint(melt(ring, .011, 5, 900), lambda x, y, z, n: mix([k * .78 for k in trim], trim, smooth(.52, .62, y))))
    for s in (-1, 1):
        boot = melt([blob(s * .265, -.05, .43, .125, .115, .13, seg=24), blob(s * .285, -.085, .535, .135, .1, .155, seg=24)], .012, 6, 560)
        parts.append(paint(boot, lambda x, y, z, n: mix([k * .75 for k in trim], trim, smooth(-.16, .0, y))))
        parts.append(paint(torus(s * .252, .0, .385, .108, .032, (math.pi / 2 - .1, s * .2, 0)), flat(c['suit2']), .7))
    # chest gadget and badge
    parts.append(paint(slab(0, .43, .222 * fat, .2, .115, .06, .024, (-.22, 0, 0)), lambda x, y, z, n: mix([k * .8 for k in trim], trim, smooth(.38, .44, y)), .8))
    # tail with a curl
    path = curve([(0, .06, -.24, .05), (.12, .0, -.44, .052), (.36, .08, -.52, .05), (.50, .30, -.50, .047), (.44, .52, -.46, .044), (.29, .53, -.45, .042), (.25, .41, -.45, .044), (.33, .35, -.45, .05)])
    parts.append(paint(melt(rope(path, 14), .012, 5, 900), lambda x, y, z, n: mix(fur, lin(c['fur2']), smooth(.15, .5, y) * .9)))
    return finish(parts, role + '_body')


# ---------- hands (js/monkey.js uses the same numbers) ----------
FINGERS = [dict(x=-.098, y=.052, z=.018, a=.062, b=.055, r=.0345)] + [dict(x=-(.078 - i * .052), y=.168, z=0, a=a, b=a * .8, r=r) for i, (a, r) in enumerate([(.074, .0275), (.086, .0285), (.078, .0275), (.060, .025)])]


def finger_axis(i, s):
    ang = s * .85 if i == 0 else -s * (i - 2.5) * .17
    return Vector((-math.sin(ang), math.cos(ang), 0))


def hand(s, name):
    skin, pink, deep = lin('#ffdcb8'), lin('#ff9d93'), lin('#f3b48c')
    b = [blob(0, .085, 0, .105, .098, .056, seg=28), blob(s * -.04, .06, .015, .07, .065, .055), blob(s * .045, .06, .012, .06, .07, .052), blob(0, .0, 0, .066, .06, .052)]
    joints = []
    for i, f in enumerate(FINGERS):
        d = finger_axis(i, s)
        root = Vector((s * f['x'], f['y'], f['z'])); mid = root + d * (f['a'] + f['r'] * .4); tip = mid + d * f['b']
        joints.append((root, mid, tip, d, f))
        base = root - d * .03
        b += rope([(*base, f['r'] * .98), (*mid, f['r'] * .97), (*tip, f['r'] * 1.1)], 16)
    o = melt(b, .0062, 4, 2200)
    paint(o, lambda x, y, z, n: mix(mix(skin, pink, .75 * max(smooth(.045, .0, (Vector((x, y, z)) - j[2] - j[3] * .02).length) for j in joints)), deep, smooth(.04, -.04, y) * .4), .8)
    # skin weights by hand: each vertex belongs to one finger, with soft joints
    names = ['palm'] + [f'f{i}{k}' for i in range(5) for k in 'rm']
    vg = {n: o.vertex_groups.new(name=n) for n in names}
    for v in o.data.vertices:
        p = Vector((v.co.x, v.co.z, -v.co.y)); best = None
        for i, (root, mid, tip, d, f) in enumerate(joints):
            t = (p - root).dot(d); q = root + d * max(0, min((tip - root).length, t)); dist = (p - q).length - f['r']
            if best is None or dist < best[0]:
                best = (dist, i, t, (mid - root).length)
        _, i, t, L = best
        wr = smooth(-.024, .02, t); wm = smooth(L - .02, L + .02, t)
        for n, w in (('palm', 1 - wr), (f'f{i}r', wr * (1 - wm)), (f'f{i}m', wr * wm)):
            if w > .001:
                vg[n].add([v.index], w, 'REPLACE')
    arm = bpy.data.objects.new(name + '_rig', bpy.data.armatures.new(name)); SC.collection.objects.link(arm)
    activate(arm); bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    pb = eb.new('palm'); pb.head = P(0, -.02, 0); pb.tail = P(0, .1, 0)
    for i, (root, mid, tip, d, f) in enumerate(joints):
        r = eb.new(f'f{i}r'); r.head = P(*root); r.tail = P(*mid); r.parent = pb
        m = eb.new(f'f{i}m'); m.head = P(*mid); m.tail = P(*tip); m.parent = r
    bpy.ops.object.mode_set(mode='OBJECT')
    o = finish([o], name); o.parent = arm
    m = o.modifiers.new('a', 'ARMATURE'); m.object = arm
    return o


def bake_ao(objs, dist=.35, strength=.75):
    SC.render.engine = 'CYCLES'; SC.cycles.device = 'CPU'; SC.cycles.samples = 48
    if not SC.world:
        SC.world = bpy.data.worlds.new('w')
    SC.world.light_settings.distance = dist
    for o in objs:
        me = o.data
        ao = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
        me.color_attributes.active_color = ao
        if not me.materials:
            me.materials.append(bpy.data.materials.new('m'))
        activate(o)
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        ao, col = me.color_attributes['AO'], me.color_attributes['Col']
        for i in range(len(me.vertices)):
            k = ao.data[i].color[0]; k = 1 - strength * (1 - min(1, k * 1.12))
            r, g, b, w = col.data[i].color
            # shade towards a warm, saturated dark instead of grey
            col.data[i].color = (r * (k * .8 + .2), g * k, b * (k * .85 + .15), w)
        me.color_attributes.remove(me.color_attributes['AO'])
        me.color_attributes.active_color = me.color_attributes['Col']
        me.color_attributes.render_color_index = me.color_attributes.active_color_index


def main():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
    mat = bpy.data.materials.new('vertex'); mat.use_nodes = True
    n = mat.node_tree; vc = n.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    n.links.new(vc.outputs['Color'], n.nodes['Principled BSDF'].inputs['Base Color'])
    everything = []
    for role, c in CAST.items():
        H, B = head(role, c), body(role, c)
        everything += [H, B]
        for o in (H, B):
            o.data.materials.clear(); o.data.materials.append(mat)
        H.location = P(0, .74, 0)  # sit the head on the body so they shade each other
        for o in everything[:-2]:
            o.hide_render = True
        bake_ao([H, B])
        for o in (H, B):
            o.hide_render = True
        H.location = (0, 0, 0)
    for s, name in ((-1, 'hand_r'), (1, 'hand_l')):
        o = hand(s, name); o.data.materials.append(mat); everything.append(o)
        bake_ao([o], .08, .5); o.hide_render = True
    for o in everything:
        o.hide_render = False
        o.data.calc_loop_triangles(); print(o.name, len(o.data.vertices), 'verts', len(o.data.loop_triangles), 'tris')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_texcoords=False, export_skins=True, export_def_bones=False)
    # lay them out in a row for anyone opening the .blend
    for i, role in enumerate(CAST):
        bpy.data.objects[role + '_body'].location.x = i * 1.6; bpy.data.objects[role + '_head'].location = Vector((i * 1.6, 0, .74))
    bpy.data.objects['hand_r_rig'].location.x = -1.2; bpy.data.objects['hand_l_rig'].location.x = -.8
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'monkeys.blend'), compress=True)
    print('glb', os.path.getsize(OUT) // 1024, 'KB')


main()
