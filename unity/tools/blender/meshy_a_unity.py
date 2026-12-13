"""Aligera los FBX de Meshy para Unity.

Meshy entrega cada animación como un FBX con la malla y cuatro texturas 4K incrustadas (unos 35 MB cada uno).
Este script deja:
  <id>.fbx            malla + rig, sin texturas ni animación
  <id>@<clip>.fbx     solo el esqueleto con la animación (cientos de KB)
  <id>_color.png, <id>_normal.png (2048) y <id>_mask.png (1024, R = metálico, A = suavidad)

Uso (necesita el módulo bpy: pip install bpy, o correrlo con blender --background --python):
  python3 meshy_a_unity.py <carpeta_meshy> <id> <carpeta_salida> [arco]
Con "arco", toma <carpeta_meshy>/arco.fbx y lo pone en la mano izquierda, vertical y con la cuerda hacia
el cuerpo tal como queda en el cuadro 100 de la animación shoot. Sale como otra malla, "arco", pegada
al hueso LeftHand, con sus texturas arco_color.png, arco_normal.png y arco_mask.png.
La carpeta de Meshy debe tener <id>.fbx y <id>@<clip>.fbx. Luego copia la salida a
Assets/DungeonHell/Models/<id>/ y corre en Unity "Dungeon Hell > Preparar modelos 3D".
"""
import os
import sys

import bpy
import numpy as np

from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
src, uid, out = args[:3]
with_bow = "arco" in args[3:]
BOW_FRAME, BOW_GRIP = 100, 0.11
os.makedirs(out, exist_ok=True)


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(src, name))


def export(path, anim):
    bpy.ops.export_scene.fbx(
        filepath=path, object_types={"ARMATURE", "MESH"}, add_leaf_bones=False,
        bake_anim=anim, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=False,
        bake_anim_simplify_factor=0.0, path_mode="STRIP", embed_textures=False)


def find(images, key):
    return next((i for n, i in images.items() if key in n.lower()), None)


def save(img, name, size):
    im = img.copy()
    im.scale(size, size)
    im.filepath_raw = os.path.join(out, name)
    im.file_format = "PNG"
    im.save()


def textures(images, prefix, size):
    color = find(images, "basecolor") or next((i for n, i in images.items()
                                               if not any(k in n.lower() for k in ("normal", "metallic", "roughness"))), None)
    normal = find(images, "normal")
    metal, rough = find(images, "metallic"), find(images, "roughness")
    if color: save(color, prefix + "_color.png", size)
    if normal: save(normal, prefix + "_normal.png", size)
    if metal and rough: save_mask(metal, rough, prefix + "_mask.png", size // 2)


def armature():
    return next(o for o in bpy.data.objects if o.type == "ARMATURE")


def import_bow():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.join(src, "arco.fbx"))
    return next(o for o in bpy.data.objects if o not in before and o.type == "MESH")


def bow_offset():
    """Posición del arco respecto del hueso LeftHand, calculada con la pose de disparo."""
    load(uid + "@shoot.fbx")
    arm = armature()
    bpy.context.scene.frame_set(BOW_FRAME)
    def world(name):
        pb = arm.pose.bones[name]
        return arm.matrix_world @ pb.matrix, arm.matrix_world @ pb.head, arm.matrix_world @ pb.tail
    hand, head, tail = world("LeftHand")
    _, shoulder, _ = world("LeftArm")
    aim = head - shoulder
    aim.z = 0
    aim.normalize()
    x, z = -aim, Vector((0, 0, 1))          # la cuerda (+X del arco) mira al arquero
    rot = Matrix((x, z.cross(x), z)).transposed().to_4x4()
    grip = head + (tail - head).normalized() * BOW_GRIP
    bow = import_bow()
    m = Matrix.Translation(grip) @ rot @ Matrix.Translation(Vector((0.07, 0, 0))) @ bow.matrix_world
    return hand.inverted() @ m


def attach_bow(rel):
    arm = armature()
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    before = set(bpy.data.images)
    bow = import_bow()
    textures({i.name: i for i in bpy.data.images if i not in before}, "arco", 1024)
    bow.name = bow.data.name = "arco"
    for slot in bow.material_slots:
        if slot.material: slot.material.name = "arco"
    bow.matrix_world = arm.matrix_world @ arm.pose.bones["LeftHand"].matrix @ rel
    vg = bow.vertex_groups.new(name="LeftHand")
    vg.add(range(len(bow.data.vertices)), 1.0, "REPLACE")
    mw = bow.matrix_world.copy()
    bow.parent = arm
    bow.matrix_world = mw
    bow.modifiers.new("Armature", "ARMATURE").object = arm


def save_mask(metal, rough, name, n):
    m = metal.copy(); m.scale(n, n)
    r = rough.copy(); r.scale(n, n)
    pm = np.array(m.pixels[:]).reshape(-1, 4)
    pr = np.array(r.pixels[:]).reshape(-1, 4)
    mask = np.zeros_like(pm)
    mask[:, 0] = pm[:, 0]
    mask[:, 3] = 1 - pr[:, 1]
    mk = bpy.data.images.new("mask", n, n, alpha=True)
    mk.pixels[:] = mask.ravel().tolist()
    mk.filepath_raw = os.path.join(out, name)
    mk.file_format = "PNG"
    mk.save()


# Malla y texturas
rel = bow_offset() if with_bow else None
load(uid + ".fbx")
textures({i.name: i for i in bpy.data.images}, uid, 2048)
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
if rel is not None:
    attach_bow(rel)
export(os.path.join(out, uid + ".fbx"), False)

# Animaciones: solo el esqueleto
for f in sorted(os.listdir(src)):
    if not (f.startswith(uid + "@") and f.lower().endswith(".fbx")):
        continue
    clip = f[len(uid) + 1:-4].lower()
    load(f)
    for o in list(bpy.data.objects):
        if o.type == "MESH":
            bpy.data.objects.remove(o)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    act = arm.animation_data.action
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = int(act.frame_range[0]), int(act.frame_range[1])
    act.name = clip
    export(os.path.join(out, f"{uid}@{clip}.fbx"), True)
    print("clip", clip, sc.frame_start, sc.frame_end)
