"""Builds the AUTOFLOW hologram icons and exports public/models/autoflow.glb.

    blender --background --factory-startup --python blender/build_assets.py [-- preview.png]

One icon per node in src/scenes/flow/apps.ts, named `icon_<appId>`. Icons stand upright
facing +z, centred on the origin, about 0.6 units across; the game floats them above each
node and tilts them toward the camera. Materials glow: they read as light, not plastic.
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import ROOT, Model, deg  # noqa: E402

GLOW = 'white.gloss.9'


def envelope(m, colour):
    m.box((0.56, 0.38, 0.07), (0, 0, 0), f'{colour}.gloss.5', r=0.05)
    m.slab([(-0.25, 0.17), (0.25, 0.17), (0, -0.03)], 0.02, (0, 0, 0.045), GLOW, standing=True, bevel=0.004)


def mail():
    envelope(Model('icon_mail'), 'red')


def chat():
    m = Model('icon_chat')
    m.box((0.58, 0.4, 0.1), (0, 0.05, 0), 'green.gloss.5', r=0.17)
    m.slab([(-0.2, -0.1), (-0.04, -0.1), (-0.26, -0.27)], 0.1, (0, 0, 0), 'green.gloss.5', standing=True)
    for x in (-0.14, 0, 0.14):
        m.ball(0.045, (x, 0.05, 0.06), GLOW)


def messenger():
    m = Model('icon_messenger')
    # A plain paper plane, the generic 'send' sign: no disc, so it does not copy any logo.
    m.slab([(-0.32, 0.02), (0.34, 0.26), (0.06, -0.28), (-0.04, -0.06)], 0.06, (0, 0, 0), 'cyan.gloss.5', standing=True, bevel=0.012)
    m.slab([(-0.04, -0.06), (0.34, 0.26), (0.0, -0.16)], 0.02, (0, 0, 0.04), GLOW, standing=True, bevel=0.004)


def form():
    m = Model('icon_form')
    m.box((0.44, 0.56, 0.06), (0, 0, 0), 'violet.gloss.5', r=0.05)
    m.box((0.2, 0.08, 0.08), (0, 0.28, 0.01), GLOW, r=0.03)
    for i, y in enumerate((0.1, -0.02, -0.14)):
        m.box((0.06, 0.06, 0.02), (-0.13, y, 0.04), GLOW, r=0.01)
        m.box((0.2 - i * 0.03, 0.035, 0.02), (0.06, y, 0.04), GLOW, r=0.01)


def find_email():
    m = Model('icon_findEmail')
    m.cyl(0.3, 0.05, (0, 0, -0.03), 'amber.gloss.3', rot=(deg(90), 0, 0), seg=40, bevel=0.02)
    m.text('@', 0.52, (0, 0.02, 0.02), 'amber.gloss.9', extrude=0.04)


def has_email():
    m = Model('icon_hasEmail')
    m.box((0.4, 0.4, 0.08), (0, 0, 0), 'cyan.gloss.5', r=0.06, rot=(0, 0, deg(45)))
    m.text('?', 0.34, (0, 0.0, 0.06), GLOW, extrude=0.02)


def ai_sort():
    m = Model('icon_aiSort')
    m.box((0.42, 0.42, 0.08), (0, 0, 0), 'pink.gloss.5', r=0.06)
    for k in (-0.12, 0, 0.12):
        for x, y, w, h in ((k, 0.25, 0.04, 0.09), (k, -0.25, 0.04, 0.09), (0.25, k, 0.09, 0.04), (-0.25, k, 0.09, 0.04)):
            m.box((w, h, 0.03), (x, y, 0), 'pink.gloss.7', r=0.01)
    m.text('AI', 0.24, (0, 0.0, 0.05), GLOW, extrude=0.02)


def send_email():
    m = Model('icon_sendEmail')
    envelope(m, 'blue')
    m.slab([(0.0, -0.04), (0.12, -0.04), (0.12, -0.1), (0.24, 0.0), (0.12, 0.1), (0.12, 0.04), (0.0, 0.04)],
           0.04, (0.2, 0.16, 0.07), 'cyan.gloss.9', standing=True)


def crm():
    m = Model('icon_crm')
    m.box((0.58, 0.4, 0.06), (0, 0, 0), 'violet.gloss.5', r=0.05)
    m.ball(0.065, (-0.15, 0.07, 0.04), GLOW)
    m.ball(0.1, (-0.15, -0.09, 0.03), GLOW, scale=(1, 0.65, 0.4))
    for i, y in enumerate((0.08, -0.01, -0.1)):
        m.box((0.2 - i * 0.04, 0.04, 0.02), (0.1 - i * 0.02, y, 0.04), GLOW, r=0.012)


def alert():
    m = Model('icon_alert')
    m.cyl(0.24, 0.36, (0, 0.02, 0), 'amber.gloss.6', r2=0.08, seg=32, bevel=0.03)
    m.ball(0.09, (0, 0.2, 0), 'amber.gloss.6')
    m.ring(0.24, 0.03, (0, -0.16, 0), 'amber.gloss.8')
    m.ball(0.06, (0, -0.22, 0.02), GLOW)


def reply():
    m = Model('icon_reply')
    m.box((0.58, 0.4, 0.1), (0, 0.05, 0), 'green.gloss.5', r=0.17)
    m.slab([(0.2, -0.1), (0.04, -0.1), (0.26, -0.27)], 0.1, (0, 0, 0), 'green.gloss.5', standing=True)
    pts = []
    for i in range(9):
        a = math.pi * i / 8
        pts.append((0.02 + math.cos(a) * 0.13, 0.03 + math.sin(a) * 0.1))
    for i in range(8, -1, -1):
        a = math.pi * i / 8
        pts.append((0.02 + math.cos(a) * 0.07, 0.03 + math.sin(a) * 0.05))
    m.slab(pts, 0.02, (0, 0, 0.06), GLOW, standing=True, bevel=0)
    m.slab([(-0.16, 0.03), (-0.04, 0.03), (-0.1, -0.06)], 0.02, (0, 0, 0.06), GLOW, standing=True, bevel=0)


def guide():
    """Patch, the maintenance drone who talks the player through each request.

    Named parts the game animates: eyeL, eyeR and mouth (their light shows the mood),
    tip (the antenna light) and ring (the hover ring under the body).
    """
    m = Model('guide')
    m.box((0.56, 0.44, 0.42), (0, 0.05, 0), 'panelHigh.gloss', r=0.16, part='shell')
    m.box((0.46, 0.3, 0.08), (0, 0.07, 0.18), 'void.gloss', r=0.11, part='visor')
    for side, x in (('L', -0.1), ('R', 0.1)):
        m.ball(0.052, (x, 0.09, 0.222), 'sky.gloss.9', part='eye' + side, scale=(1, 1.45, 0.45))
    m.box((0.1, 0.02, 0.012), (0, -0.015, 0.224), 'sky.gloss.9', r=0.008, part='mouth')
    for side, x in (('L', -0.3), ('R', 0.3)):
        m.cyl(0.085, 0.07, (x, 0.06, 0), 'edge.metal', rot=(0, 0, deg(90)), seg=28, bevel=0.012, part='ear' + side)
        m.ring(0.05, 0.012, (x * 1.1, 0.06, 0), 'amber.gloss.6', rot=(0, 0, deg(90)))
    m.cyl(0.013, 0.17, (0.13, 0.35, -0.03), 'edge.metal', seg=10, bevel=0)
    m.ball(0.042, (0.13, 0.45, -0.03), 'amber.gloss.8', part='tip')
    m.box((0.3, 0.07, 0.28), (0, -0.2, 0), 'panel.gloss', r=0.03)
    m.ring(0.17, 0.024, (0, -0.27, 0), 'cyan.gloss.7', part='ring')


def star_pts(outer, inner):
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        r = outer if i % 2 == 0 else inner
        pts.append((math.cos(a) * r, math.sin(a) * r))
    return pts


def star():
    """The result screen's star. The game recolours an unearned one to a dark socket."""
    m = Model('star')
    m.slab(star_pts(0.31, 0.135), 0.1, (0, 0, 0), 'amber.gloss.5', standing=True, bevel=0.03, part='body')
    m.slab(star_pts(0.2, 0.088), 0.02, (0, 0, 0.055), 'amber.gloss.9', standing=True, bevel=0.006, part='face')


BUILDERS = [mail, chat, messenger, form, find_email, has_email, ai_sort, send_email, crm, alert, reply, guide, star]


def preview(roots, path):
    for i, r in enumerate(roots):
        r.location = ((i % 6) * 0.9 - 2.25, 0, -(i // 6) * 0.9 + 0.9)
    bpy.ops.object.camera_add(location=(0, -8, 0), rotation=(math.radians(90), 0, 0))
    cam = bpy.context.object
    cam.data.lens = 50
    bpy.context.scene.camera = cam
    world = bpy.context.scene.world or bpy.data.worlds.new('w')
    bpy.context.scene.world = world
    if not world.node_tree:
        world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.004, 0.006, 0.015, 1)
    sc = bpy.context.scene
    try:
        sc.render.engine = 'BLENDER_EEVEE'
    except TypeError:
        sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.render.resolution_x, sc.render.resolution_y = 1400, 900
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for r in roots:
        r.location = (0, 0, 0)
    bpy.data.objects.remove(cam, do_unlink=True)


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
