"""Offline Cycles renderer. One world unit projects to one horizontal CSS pixel."""
import math
from contextlib import contextmanager
from functools import lru_cache

import bpy
from mathutils import Matrix, Vector

tilt = math.radians(16)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def rgb(hex_color):
    def linear(v):
        return v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(linear(c/255) for c in bytes.fromhex(hex_color.lstrip('#')))


@lru_cache(None)
def mat(color, rough=.55, metal=0, glow=0):
    item = bpy.data.materials.new(color)
    item.use_nodes = True
    bsdf = item.node_tree.nodes.get('Principled BSDF')
    rgba = (*rgb(color), 1)
    item.diffuse_color = rgba
    for key, val in [('Base Color', rgba), ('Roughness', rough), ('Metallic', metal),
                     ('Emission Color', rgba), ('Emission Strength', glow)]:
        bsdf.inputs[key].default_value = val
    return item


def add(name, data, xyz):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = xyz
    return obj


class Model:
    """Batch meshes by part and material, with a local coordinate frame per building."""
    mat = staticmethod(mat)

    def __init__(self):
        self.transform = Matrix.Identity(4)
        self.groups = {}
        self.part = ''

    @contextmanager
    def group(self, name, x, y=0, z=0, yaw=0):
        old, part = self.transform, self.part
        self.transform = old @ Matrix.Translation((x,y,z)) @ Matrix.Rotation(yaw, 4, 'Z')
        self.part = part + name + ' '
        try:
            yield
        finally:
            self.part, self.transform = part, old

    def mesh(self, name, verts, faces, mat, smooth=False):
        vv, ff = self.groups.setdefault((self.part + name, mat, smooth), ([], []))
        offset = len(vv)
        vv.extend(self.transform @ Vector(v) for v in verts)
        ff.extend(tuple(i + offset for i in f) for f in faces)

    def box(self, center, extent, material, name='beam'):
        x,y,z = center
        a,b,c = [i/2 for i in extent]
        vertices = [(x+u, y+v, z+h) for h in (-c,c) for u,v in [(-a,-b),(a,-b),(a,b),(-a,b)]]
        self.mesh(name, vertices, [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),
                                   (2,3,7,6),(3,0,4,7)], material)

    def rings(self, name, rings, material, smooth=True):
        n = len(rings[0])
        count = (len(rings)-1)*n
        faces = [(k+j, k+(j+1)%n, k+n+(j+1)%n, k+n+j)
                 for k in range(0, count, n) for j in range(n)]
        faces.extend([tuple(reversed(range(n))), tuple(range(count, count+n))])
        self.mesh(name, [p for ring in rings for p in ring], faces, material, smooth)

    def rod(self, name, p1, p2, radius, mat, sides=9):
        a, b = Vector(p1), Vector(p2)
        axis = (b-a).normalized()
        if not axis.length:
            return
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        rim = [(u*math.cos(t*math.tau/sides) + v*math.sin(t*math.tau/sides))*radius
               for t in range(sides)]
        self.rings(name, [[p+d for d in rim] for p in (a,b)], mat)

    def line(self, name, points, radius, mat):
        for a,b in zip(points,points[1:]):
            self.rod(name, a, b, radius, mat)

    def ell(self, name, center, radii, mat):
        x,y,z = center
        a,b,c = radii
        rings = []
        for i in range(11):
            u = (i/10-.5)*(math.pi-.01)
            rings.append([(x+a*math.cos(u)*math.cos(t*math.pi/8),
                           y+b*math.cos(u)*math.sin(t*math.pi/8),
                           z+c*math.sin(u)) for t in range(16)])
        self.rings(name,rings,mat)

    def lamp(self, center, power, color='#ff952e', radius=2):
        light = bpy.data.lights.new('Candle', 'POINT')
        light.color = rgb(color)
        light.energy = power
        light.shadow_soft_size = radius
        add(self.part+'Light', light, self.transform @ Vector(center))

    def finish(self):
        for (name, material, smooth), (vertices, faces) in self.groups.items():
            data = bpy.data.meshes.new(name)
            data.from_pydata(vertices, [], faces)
            data.materials.append(material)
            if smooth:
                data.shade_smooth()
            data.update()
            add(name, data, (0,0,0))
        self.groups.clear()


def setup(width, height, scale, samples):
    target = Vector((width/2,0,height/2 / math.cos(tilt)))
    camera = add('Orthographic camera', bpy.data.cameras.new('Market'),
                 target + Vector((0,-math.cos(tilt),math.sin(tilt))) * 620)
    camera.rotation_euler = (math.pi/2-tilt,0,0)
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = width
    camera.data.clip_end = 1400
    scene.camera = camera
    scene.world = bpy.data.worlds.new('Twilight')
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (*rgb('#aab8e7'),1)
    bg.inputs['Strength'].default_value = .32
    for direction, tint, strength in [((-.6,-.9,1), '#ffdcaa', 1.15), ((.5,.7,.6),'#ffb360',2.6)]:
        sun = bpy.data.lights.new('Last light', 'SUN')
        sun.angle = .19
        sun.energy = strength
        sun.color = rgb(tint)
        add(sun.name,sun,(0,0,180)).rotation_euler = Vector(direction).to_track_quat('Z','Y').to_euler()
    render = scene.render
    render.engine = 'CYCLES'
    render.threads_mode = 'FIXED'
    render.threads = 6
    render.resolution_x = width * scale
    render.resolution_y = height * scale
    render.resolution_percentage = 100
    render.film_transparent = True
    render.image_settings.file_format = 'WEBP'
    render.image_settings.color_mode = 'RGBA'
    render.image_settings.quality = 96
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 4
    scene.cycles.use_denoising = True
    scene.cycles.sample_clamp_indirect = 3
    scene.view_settings.view_transform = 'Khronos PBR Neutral'
    scene.view_settings.exposure = .27

