"""Builds every AUTOFLOW model and exports public/models/autoflow.glb.

    blender --background --factory-startup --python blender/build_assets.py [-- preview.png]

Each machine is a real-world object you can name on sight: a robot that reads, a filing
cabinet, a sorting switch, a bookshelf, an alarm clock, a review desk, a paper-plane
launcher, a bin, a mailbox and a delivery van. Parts the game animates get a name
(`agent_eyeL`); everything else is anonymous. Models face +z with their base at y = 0.
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import ROOT, Model, arrow_pts, base, deg  # noqa: E402


def agent():
    m = Model('agent')
    base(m)
    m.box((0.5, 0.34, 0.42), (0, 0.28, 0), 'blue.gloss', r=0.13)
    m.box((0.3, 0.05, 0.04), (0, 0.3, 0.205), 'ink.matte', r=0.02)
    m.box((0.2, 0.13, 0.015), (0, 0.35, 0.21), 'white.matte', r=0.01, part='paper')
    head = m.pivot('head', (0, 0.6, 0))
    m.box((0.54, 0.34, 0.42), (0, 0.6, 0), 'blue.gloss', r=0.15, under=head)
    m.box((0.42, 0.22, 0.06), (0, 0.6, 0.19), 'ink.gloss', r=0.08, under=head)
    m.ball(0.045, (-0.09, 0.61, 0.225), 'teal.gloss.8', part='eyeL', under=head, scale=(1, 1.35, 0.6))
    m.ball(0.045, (0.09, 0.61, 0.225), 'teal.gloss.8', part='eyeR', under=head, scale=(1, 1.35, 0.6))
    for x in (-0.29, 0.29):
        m.cyl(0.07, 0.06, (x, 0.6, 0), 'grey.metal', under=head, rot=(0, 0, deg(90)))
    m.cyl(0.015, 0.1, (0, 0.82, 0), 'grey.metal', under=head)
    m.ball(0.045, (0, 0.89, 0), 'amber.gloss.6', part='spark', under=head)
    lens = m.pivot('lens', (0.22, 0.32, 0.26))
    m.ring(0.085, 0.02, (0.22, 0.36, 0.26), 'amber.gloss', under=lens, rot=(deg(90), 0, 0))
    m.cyl(0.075, 0.01, (0.22, 0.36, 0.26), 'sky.glass', under=lens, rot=(deg(90), 0, 0), bevel=0)
    m.cyl(0.018, 0.14, (0.25, 0.22, 0.23), 'amberDark.plastic', under=lens, rot=(0, 0, deg(-20)))
    m.box((0.08, 0.08, 0.2), (0.27, 0.27, 0.1), 'blue.gloss', r=0.035)


def cabinet():
    m = Model('cabinet')
    base(m)
    m.box((0.62, 0.6, 0.56), (0, 0.4, -0.01), 'teal.plastic', r=0.07)
    for i, y in enumerate((0.25, 0.53)):
        d = m.pivot(f'drawer{i}', (0, y, 0))
        m.box((0.52, 0.24, 0.06), (0, y, 0.27), 'cream.gloss', r=0.05, under=d)
        m.box((0.48, 0.2, 0.42), (0, y - 0.01, 0.05), 'cream.matte', r=0.02, under=d)
        m.box((0.16, 0.06, 0.012), (0, y + 0.06, 0.305), 'white.matte', r=0.005, under=d)
        m.box((0.2, 0.04, 0.04), (0, y - 0.03, 0.31), 'grey.metal', r=0.018, under=d)
        for j, c in enumerate(('amber', 'pink', 'green')):
            m.box((0.12, 0.1, 0.02), (-0.13 + j * 0.13, y + 0.1, 0.12 - j * 0.07), f'{c}.plastic', r=0.008, under=d)
    m.box((0.06, 0.08, 0.06), (0, 0.73, 0), 'grey.metal', r=0.02)
    m.box((0.32, 0.2, 0.03), (0, 0.81, 0), 'white.gloss', r=0.04)
    m.ball(0.033, (0, 0.835, 0.02), 'blue.gloss')
    m.ball(0.06, (0, 0.765, 0.015), 'blue.gloss', scale=(1, 0.55, 0.4))


def gate():
    m = Model('gate')
    base(m, out=None)
    m.slab(arrow_pts('x'), 0.022, (0.26, 0.105, 0.06), 'amber.gloss.4', part='arrowMatch')
    m.slab(arrow_pts('-x'), 0.022, (-0.26, 0.105, 0.06), 'grey.plastic', part='arrowOther')
    m.cyl(0.16, 0.06, (0, 0.13, 0), 'slate700.plastic')
    flip = m.pivot('flipper', (0, 0.2, 0))
    m.box((0.06, 0.14, 0.34), (0, 0.22, 0.13), 'slate800.gloss', r=0.03, under=flip)
    m.cyl(0.04, 0.4, (0, 0.33, 0), 'grey.metal')
    m.cyl(0.13, 0.05, (0, 0.52, 0), 'slate900.plastic')
    m.ball(0.12, (0, 0.62, 0), 'amber.gloss.6', part='lamp')
    m.ring(0.125, 0.025, (0, 0.6, 0), 'white.gloss')


BOOKS = ['red', 'amber', 'green', 'blue', 'pink', 'teal', 'violet', 'amberDark']


def library():
    m = Model('library')
    base(m)
    m.box((0.68, 0.64, 0.07), (0, 0.42, -0.22), 'violet.plastic', r=0.03)
    for x in (-0.31, 0.31):
        m.box((0.07, 0.64, 0.44), (x, 0.42, -0.02), 'violet.plastic', r=0.03)
    for y in (0.13, 0.42, 0.74):
        m.box((0.68, 0.05, 0.46), (0, y, -0.02), 'violet.gloss', r=0.02)
    widths = [0.07, 0.09, 0.06, 0.08, 0.07, 0.09, 0.06]
    for row, y0 in enumerate((0.155, 0.445)):
        x = -0.25
        for i, w in enumerate(widths):
            h = 0.2 + ((i * 7 + row * 3) % 4) * 0.015
            c = BOOKS[(i + row * 3) % len(BOOKS)]
            name = f'book{i // 2}' if row == 1 and i % 2 == 0 and i < 6 else None
            piv = m.pivot(name, (x + w / 2, y0, 0)) if name else None
            m.box((w - 0.008, h, 0.3), (x + w / 2, y0 + h / 2, -0.03), f'{c}.gloss', r=0.012, under=piv)
            m.box((w - 0.03, 0.025, 0.005), (x + w / 2, y0 + h * 0.7, 0.122), 'cream.matte', r=0.004, under=piv)
            x += w
    lens = m.pivot('lens', (0.16, 0.2, 0.3))
    m.ring(0.09, 0.022, (0.16, 0.24, 0.3), 'amber.gloss', under=lens, rot=(deg(70), 0, 0))
    m.cyl(0.08, 0.01, (0.16, 0.24, 0.3), 'sky.glass', under=lens, rot=(deg(70), 0, 0), bevel=0)
    m.cyl(0.02, 0.16, (0.28, 0.15, 0.33), 'red.plastic', under=lens, rot=(0, 0, deg(-55)))


def clock():
    m = Model('clock')
    base(m)
    for x in (-0.16, 0.16):
        m.cyl(0.05, 0.12, (x, 0.15, 0.02), 'grey.metal', r2=0.03)
    body = m.pivot('body', (0, 0.2, 0))
    m.cyl(0.28, 0.17, (0, 0.46, 0), 'pink.gloss', under=body, rot=(deg(90), 0, 0), seg=32)
    m.ring(0.265, 0.03, (0, 0.46, 0.085), 'white.gloss', under=body, rot=(deg(90), 0, 0))
    m.cyl(0.25, 0.02, (0, 0.46, 0.08), 'cream.gloss', under=body, rot=(deg(90), 0, 0), seg=32, bevel=0)
    for a in range(12):
        big = a % 3 == 0
        import math
        x, y = math.sin(a * math.pi / 6) * 0.2, math.cos(a * math.pi / 6) * 0.2
        m.box((0.03 if big else 0.018, 0.06 if big else 0.03, 0.01), (x, 0.46 + y, 0.093), 'ink.matte',
              r=0.005, under=body, rot=(0, 0, -a * math.pi / 6))
    m.box((0.035, 0.12, 0.012), (0.04, 0.49, 0.1), 'ink.plastic', r=0.012, under=body, rot=(0, 0, deg(-60)))
    hand = m.pivot('hand', (0, 0.46, 0.105), under=body)
    m.box((0.028, 0.19, 0.012), (0, 0.54, 0.105), 'red.plastic', r=0.01, under=hand)
    m.ball(0.028, (0, 0.46, 0.11), 'ink.gloss', under=body)
    for i, x in enumerate((-0.17, 0.17)):
        bell = m.pivot('bellL' if i == 0 else 'bellR', (x, 0.74, -0.02), under=body)
        m.ball(0.1, (x, 0.74, -0.02), 'amber.metal', under=bell, scale=(1, 0.75, 1))
        m.ball(0.022, (x, 0.83, -0.02), 'grey.metal', under=bell)
    m.cyl(0.02, 0.1, (0, 0.75, -0.02), 'grey.metal', under=body)
    m.box((0.34, 0.03, 0.04), (0, 0.8, -0.02), 'grey.metal', r=0.012, under=body)


def desk():
    m = Model('desk')
    base(m)
    for x in (-0.33, 0.33):
        m.box((0.06, 0.32, 0.46), (x, 0.26, 0.02), 'cream.matte', r=0.025)
    m.box((0.8, 0.06, 0.52), (0, 0.44, 0.02), 'amberDark.plastic', r=0.025)
    m.box((0.26, 0.05, 0.22), (0, 0.27, -0.3), 'blue.plastic', r=0.025)
    m.box((0.26, 0.3, 0.05), (0, 0.45, -0.4), 'blue.plastic', r=0.025)
    m.cyl(0.03, 0.16, (0, 0.18, -0.3), 'grey.metal')
    m.box((0.06, 0.12, 0.04), (-0.12, 0.52, -0.14), 'grey.metal', r=0.015)
    m.box((0.36, 0.24, 0.04), (-0.12, 0.66, -0.14), 'slate900.gloss', r=0.03, rot=(deg(-8), 0, 0))
    screen = m.box((0.31, 0.19, 0.01), (-0.12, 0.665, -0.117), 'teal.gloss.4', r=0.004, part='screen', rot=(deg(-8), 0, 0))
    m.slab([(-0.08, 0.0), (-0.03, -0.05), (0.08, 0.06), (0.05, 0.09), (-0.03, 0.01), (-0.06, 0.03)], 0.012,
           (-0.12, 0.665, -0.105), 'white.gloss', standing=True, rot=(deg(-8), 0, 0))
    m.box((0.22, 0.012, 0.28), (0.17, 0.478, 0.08), 'white.matte', r=0.004, rot=(0, deg(-12), 0))
    m.box((0.08, 0.004, 0.08), (0.17, 0.486, 0.1), 'red.matte', r=0.002, part='inked')
    stamp = m.pivot('stamp', (0.17, 0.49, 0.1))
    m.box((0.13, 0.05, 0.1), (0.17, 0.515, 0.1), 'ink.plastic', r=0.02, under=stamp)
    m.cyl(0.025, 0.1, (0.17, 0.59, 0.1), 'amberDark.plastic', under=stamp)
    m.ball(0.055, (0.17, 0.66, 0.1), 'red.gloss', under=stamp)
    m.box((0.2, 0.05, 0.16), (-0.24, 0.495, 0.14), 'grey.plastic', r=0.015)
    m.box((0.16, 0.04, 0.12), (-0.24, 0.51, 0.14), 'white.matte', r=0.004)


def dispatcher():
    m = Model('dispatcher')
    base(m, 'slate800', out=None)
    m.cyl(0.32, 0.05, (0, 0.125, 0), 'slate700.plastic', seg=28)
    for i in range(8):
        import math
        a = i * math.pi / 4
        m.ball(0.022, (math.sin(a) * 0.27, 0.155, math.cos(a) * 0.27), 'amber.gloss.5', part=f'dot{i}')
    m.box((0.14, 0.04, 0.5), (0, 0.24, 0.02), 'grey.metal', r=0.018, rot=(deg(18), 0, 0))
    m.box((0.05, 0.16, 0.05), (0, 0.2, 0.17), 'grey.metal', r=0.015)
    plane = m.pivot('plane', (0, 0.32, 0))
    v = [(0, 0.04, -0.24), (-0.2, 0.06, 0.16), (0, 0.06, 0.16), (0.2, 0.06, 0.16), (0, -0.05, 0.16)]
    m.mesh(v, [(0, 1, 2), (0, 2, 3), (0, 2, 4)], (0, 0.32, 0), 'white.gloss', under=plane, thick=0.014)
    m.cyl(0.03, 0.34, (-0.34, 0.27, -0.34), 'grey.metal')
    m.ball(0.06, (-0.34, 0.47, -0.34), 'red.gloss.6', part='beacon')


def bin_():
    m = Model('bin')
    base(m, 'cream', out=None)
    m.cyl(0.22, 0.48, (0, 0.34, 0), 'slate700.plastic', r2=0.28, seg=28, bevel=0.02)
    for i in range(8):
        import math
        a = i * math.pi / 4 + math.pi / 8
        m.box((0.035, 0.36, 0.03), (math.sin(a) * 0.245, 0.33, math.cos(a) * 0.245), 'slate800.plastic',
              r=0.012, rot=(0, a, 0))
    m.ring(0.275, 0.025, (0, 0.575, 0), 'slate800.gloss')
    lid = m.pivot('lid', (0, 0.6, -0.27))
    m.cyl(0.3, 0.06, (0, 0.61, 0), 'teal.gloss', under=lid, seg=28, bevel=0.025)
    m.box((0.16, 0.05, 0.05), (0, 0.66, 0), 'white.gloss', r=0.02, under=lid)
    pedal = m.pivot('pedal', (0, 0.12, 0.26))
    m.box((0.2, 0.05, 0.12), (0, 0.13, 0.32), 'red.gloss', r=0.02, under=pedal)
    m.ball(0.06, (0.32, 0.16, 0.28), 'white.matte', seg=8)


def inlet():
    m = Model('inlet')
    base(m, out=None)
    m.box((0.1, 0.42, 0.1), (0, 0.31, 0), 'amberDark.plastic', r=0.03)
    m.box((0.58, 0.24, 0.38), (0, 0.6, 0), 'blue.gloss', r=0.05)
    m.cyl(0.19, 0.58, (0, 0.72, 0), 'blue.gloss', rot=(0, 0, deg(90)), seg=28, bevel=0.04)
    m.box((0.04, 0.26, 0.3), (0.29, 0.64, 0), 'ink.matte', r=0.03)
    letter = m.pivot('letter', (0.3, 0.62, 0))
    m.box((0.16, 0.13, 0.02), (0.34, 0.62, 0), 'white.gloss', r=0.012, under=letter, rot=(0, deg(90), 0))
    m.slab([(-0.065, 0.05), (0.065, 0.05), (0, -0.01)], 0.006, (0.35, 0.62, 0), 'amber.gloss', standing=True,
           under=letter, rot=(0, deg(90), 0), bevel=0)
    flag = m.pivot('flag', (0.12, 0.62, 0.2))
    m.box((0.03, 0.3, 0.025), (0.12, 0.74, 0.205), 'grey.metal', r=0.01, under=flag)
    m.box((0.14, 0.1, 0.025), (0.19, 0.84, 0.205), 'red.gloss', r=0.02, under=flag)
    m.ball(0.055, (-0.18, 0.93, 0), 'green.gloss.9', part='lamp')
    m.cyl(0.02, 0.06, (-0.18, 0.88, 0), 'grey.metal')


def outlet():
    m = Model('outlet')
    base(m, 'slate800', out=None)
    m.box((0.5, 0.44, 0.52), (-0.1, 0.43, 0), 'white.gloss', r=0.07)
    m.box((0.02, 0.36, 0.42), (-0.355, 0.42, 0), 'ink.matte', r=0.02)
    m.box((0.48, 0.07, 0.01), (-0.1, 0.36, 0.262), 'green.gloss', r=0.008)
    m.slab([(-0.05, 0.0), (-0.02, -0.03), (0.05, 0.04), (0.03, 0.06), (-0.02, 0.01), (-0.035, 0.015)], 0.012,
           (-0.1, 0.5, 0.265), 'green.gloss', standing=True, bevel=0)
    m.box((0.3, 0.32, 0.5), (0.27, 0.36, 0), 'green.gloss', r=0.1)
    m.box((0.06, 0.15, 0.42), (0.39, 0.44, 0), 'sky.glass', r=0.04)
    m.box((0.14, 0.13, 0.02), (0.26, 0.43, 0.25), 'sky.glass', r=0.02)
    for x in (-0.22, 0.24):
        for z in (-0.25, 0.25):
            m.cyl(0.09, 0.07, (x, 0.19, z), 'ink.rubber', rot=(deg(90), 0, 0), bevel=0.02)
            m.cyl(0.04, 0.075, (x, 0.19, z), 'grey.metal', rot=(deg(90), 0, 0), bevel=0.01)
    for i, x in enumerate((-0.26, -0.1, 0.06)):
        m.ball(0.04, (x, 0.68, 0), 'green.gloss.6', part=f'light{i}')


def crate():
    m = Model('crate')
    m.box((0.76, 0.66, 0.76), (0, 0.35, 0), 'amberDark.matte', r=0.04)
    for z in (-0.385, 0.385):
        for y in (0.08, 0.62):
            m.box((0.8, 0.08, 0.04), (0, y, z), 'amber.matte', r=0.015)
        m.box((0.9, 0.07, 0.035), (0, 0.35, z), 'amber.matte', r=0.015, rot=(0, 0, deg(36)))
    for x in (-0.385, 0.385):
        m.box((0.04, 0.66, 0.8), (x, 0.35, 0), 'amber.matte', r=0.015)
    m.box((0.36, 0.2, 0.01), (0, 0.35, 0.41), 'red.gloss', r=0.03)
    m.box((0.22, 0.05, 0.012), (0, 0.35, 0.417), 'white.gloss', r=0.015)


def parcel():
    m = Model('parcel')
    m.box((0.66, 0.12, 0.72), (0, 0, 0), 'amber.gloss', r=0.045, part='body')
    m.slab([(-0.33, -0.36), (0.33, -0.36), (0, 0.05)], 0.02, (0, 0.06, 0), 'cream.gloss', part='flap', bevel=0.006)
    m.ball(0.045, (0, 0.075, 0.03), 'red.gloss', scale=(1, 0.4, 1), part='seal')


BUILDERS = [agent, cabinet, gate, library, clock, desk, dispatcher, bin_, inlet, outlet, crate, parcel]


def preview(roots, path):
    import math
    for i, r in enumerate(roots):
        r.location = ((i % 6) * 1.25 - 3.1, -(i // 6) * 1.4 + 0.5, 0)
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
    floor = bpy.context.object
    floor.data.materials.append(bpy.data.materials.get('cream.matte') or bpy.data.materials.new('floor'))
    bpy.ops.object.camera_add(location=(0, -9.5, 7.4), rotation=(math.radians(52), 0, 0))
    cam = bpy.context.object
    cam.data.lens = 42
    bpy.context.scene.camera = cam
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(40), math.radians(-25), math.radians(20)))
    sun = bpy.context.object
    sun.data.energy = 3.5
    world = bpy.context.scene.world or bpy.data.worlds.new('w')
    bpy.context.scene.world = world
    if not world.node_tree:
        world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.8, 0.9, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    sc = bpy.context.scene
    try:
        sc.render.engine = 'BLENDER_EEVEE'
    except TypeError:
        sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for r in roots:
        r.location = (0, 0, 0)
    for o in (floor, cam, sun):
        bpy.data.objects.remove(o, do_unlink=True)


def main():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for build in BUILDERS:
        build()
    roots = [o for o in bpy.data.objects if o.parent is None]
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if argv:
        preview(roots, argv[0])
    out = os.path.join(ROOT, 'public', 'models', 'autoflow.glb')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True,
                              export_texcoords=False, export_cameras=False, export_lights=False,
                              export_animations=False)
    print('AUTOFLOW: wrote', out, os.path.getsize(out), 'bytes')


main()
