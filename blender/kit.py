"""Modelling helpers for the AUTOFLOW asset script.

Every helper takes three.js coordinates (y up, the machine's front is +z) and converts
them to Blender's z-up space, so the models read the same in both files.

Materials are named `token.finish[.glow]`: `token` is a key of `P` in src/art/palette.ts
and `finish` one of the six finishes in src/three/materials.ts. The game swaps every
material for its own cached one by that name, so the colours here are only for previews.
"""
import math
import os
import re

import bmesh
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _palette():
    path = os.path.join(ROOT, 'src', 'art', 'palette.ts')
    src = open(path, encoding='utf8').read()
    out = {}
    for k, v in re.findall(r"(\w+): '#([0-9A-Fa-f]{6})'", src):
        out.setdefault(k, v)  # the normal palette comes first; colour-blind values follow
    return out


PAL = _palette()
FINISH = {
    'plastic': (0.42, 0.0), 'gloss': (0.14, 0.0), 'matte': (0.85, 0.0),
    'rubber': (0.95, 0.0), 'glass': (0.06, 0.0), 'metal': (0.28, 0.9),
}


def to_b(x, y, z):
    return (x, -z, y)


def rot_b(rx, ry, rz):
    return (rx, -rz, ry)


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(spec):
    m = bpy.data.materials.get(spec)
    if m:
        return m
    parts = spec.split('.')
    token, finish = parts[0], parts[1]
    if token not in PAL or finish not in FINISH:
        raise ValueError('bad material ' + spec)
    glow = int(parts[2]) / 10 if len(parts) > 2 else 0.0
    h = PAL[token]
    rgb = [_lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)]
    m = bpy.data.materials.new(spec)
    if not m.node_tree:
        m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Roughness'].default_value = FINISH[finish][0]
    bsdf.inputs['Metallic'].default_value = FINISH[finish][1]
    if glow:
        bsdf.inputs['Emission Color'].default_value = (*rgb, 1)
        bsdf.inputs['Emission Strength'].default_value = glow * 2
    return m


class Model:
    """One exported model: an empty root named after it, every part parented to it."""

    def __init__(self, name):
        self.name = name
        self.n = 0
        self.root = self.empty(name, (0, 0, 0), parent=False)

    def _name(self, part):
        self.n += 1
        return f'{self.name}_{part}' if part else f'{self.name}_p{self.n}'

    def empty(self, name, pos, parent=True, under=None):
        o = bpy.data.objects.new(name if not parent else self._name(name), None)
        bpy.context.collection.objects.link(o)
        o.location = to_b(*pos)
        if parent:
            self._attach(o, under or self.root)
        return o

    def pivot(self, part, pos, under=None):
        return self.empty(part, pos, under=under)

    def _attach(self, o, parent):
        bpy.context.view_layer.update()
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()

    def _finish(self, o, spec, part, under, rot, bevel, smooth=True):
        o.name = self._name(part)
        o.data.name = o.name
        if rot:
            o.rotation_euler = rot_b(*rot)
        o.data.materials.clear()
        o.data.materials.append(material(spec))
        if bevel:
            b = o.modifiers.new('bevel', 'BEVEL')
            b.width = bevel
            b.segments = 3
            b.limit_method = 'ANGLE'
            b.harden_normals = True
        if smooth:
            for p in o.data.polygons:
                p.use_smooth = True
        self._attach(o, under or self.root)
        return o

    def box(self, size, pos, spec, r=0.04, part=None, under=None, rot=None):
        w, h, d = size
        bpy.ops.mesh.primitive_cube_add(size=1, location=to_b(*pos))
        o = bpy.context.object
        o.scale = (w, d, h)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        r = min(r, min(size) / 2 - 0.002)
        return self._finish(o, spec, part, under, rot, r)

    def cyl(self, r, h, pos, spec, part=None, under=None, rot=None, r2=None, seg=24, bevel=0.015):
        bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2,
                                        depth=h, location=to_b(*pos))
        return self._finish(bpy.context.object, spec, part, under, rot, bevel)

    def ball(self, r, pos, spec, part=None, under=None, scale=None, seg=18):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=to_b(*pos))
        o = bpy.context.object
        if scale:
            o.scale = (scale[0], scale[2], scale[1])
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        return self._finish(o, spec, part, under, None, 0)

    def ring(self, r, tube, pos, spec, part=None, under=None, rot=None):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=tube, major_segments=28,
                                         minor_segments=10, location=to_b(*pos))
        return self._finish(bpy.context.object, spec, part, under, rot, 0)

    def slab(self, pts, thick, pos, spec, part=None, under=None, rot=None, standing=False, bevel=0.01):
        """A flat outline extruded by `thick`: lying on the floor (x,z) or standing (x,y)."""
        me = bpy.data.meshes.new('slab')
        bm = bmesh.new()
        if standing:
            vs = [bm.verts.new(to_b(x, y, -thick / 2)) for x, y in pts]
            ext = to_b(0, 0, thick)
        else:
            vs = [bm.verts.new(to_b(x, -thick / 2, z)) for x, z in pts]
            ext = to_b(0, thick, 0)
        face = bm.faces.new(vs)
        bmesh.ops.recalc_face_normals(bm, faces=[face])
        res = bmesh.ops.extrude_face_region(bm, geom=[face])
        moved = [e for e in res['geom'] if isinstance(e, bmesh.types.BMVert)]
        bmesh.ops.translate(bm, vec=ext, verts=moved)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new('slab', me)
        bpy.context.collection.objects.link(o)
        o.location = to_b(*pos)
        return self._finish(o, spec, part, under, rot, bevel, smooth=False)

    def text(self, body, size, pos, spec, part=None, under=None, extrude=0.03):
        """Standing 3D text from Blender's built-in font, converted to a mesh."""
        bpy.ops.object.text_add(location=to_b(*pos))
        o = bpy.context.object
        o.data.body = body
        o.data.size = size
        o.data.extrude = extrude
        o.data.align_x = 'CENTER'
        o.data.align_y = 'CENTER'
        o.rotation_euler = rot_b(math.pi / 2, 0, 0)
        bpy.ops.object.convert(target='MESH')
        o = bpy.context.object
        return self._finish(o, spec, part, under, (math.pi / 2, 0, 0), 0, smooth=False)

    def mesh(self, verts, faces, pos, spec, part=None, under=None, thick=0.012):
        """Free-form sheet (a paper plane), given thickness by a solidify modifier."""
        me = bpy.data.meshes.new('sheet')
        me.from_pydata([to_b(*v) for v in verts], [], faces)
        o = bpy.data.objects.new('sheet', me)
        bpy.context.collection.objects.link(o)
        o.location = to_b(*pos)
        s = o.modifiers.new('solid', 'SOLIDIFY')
        s.thickness = thick
        s.offset = 0
        return self._finish(o, spec, part, under, None, 0, smooth=False)


ARROW = [(-0.05, -0.06), (0.05, -0.06), (0.05, 0.02), (0.11, 0.02), (0, 0.12), (-0.11, 0.02), (-0.05, 0.02)]


def arrow_pts(direction):
    """The output arrow, pointing +z, +x or -x on the floor plane."""
    if direction == 'z':
        return ARROW
    s = 1 if direction == 'x' else -1
    return [(s * z, -s * x) for x, z in ARROW]


def base(m, colour='cream', out='z'):
    """The moulded pad every machine stands on, with an arrow for where work leaves it."""
    m.box((0.86, 0.1, 0.86), (0, 0.05, 0), f'{colour}.plastic', r=0.045, part='base')
    if out:
        m.slab(arrow_pts(out), 0.02, (0, 0.105, 0.31) if out == 'z' else (0, 0.105, 0.3), 'white.gloss', part='out')


def deg(d):
    return d * math.pi / 180
