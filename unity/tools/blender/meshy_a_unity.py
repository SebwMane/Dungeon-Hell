"""Aligera los FBX de Meshy para Unity.

Meshy entrega cada animación como un FBX con la malla y cuatro texturas 4K incrustadas (unos 35 MB cada uno).
Este script deja:
  <id>.fbx            malla + rig, sin texturas ni animación
  <id>@<clip>.fbx     solo el esqueleto con la animación (cientos de KB)
  <id>_color.png, <id>_normal.png (2048) y <id>_mask.png (1024, R = metálico, A = suavidad)

Uso (necesita el módulo bpy: pip install bpy, o correrlo con blender --background --python):
  python3 meshy_a_unity.py <carpeta_meshy> <id> <carpeta_salida>
La carpeta de Meshy debe tener <id>.fbx y <id>@<clip>.fbx. Luego copia la salida a
Assets/DungeonHell/Models/<id>/ y corre en Unity "Dungeon Hell > Preparar modelos 3D".
"""
import os
import sys

import bpy
import numpy as np

src, uid, out = sys.argv[-3:]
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


# Malla y texturas
load(uid + ".fbx")
imgs = {i.name: i for i in bpy.data.images}
color, normal = find(imgs, "basecolor"), find(imgs, "normal")
metal, rough = find(imgs, "metallic"), find(imgs, "roughness")
if color: save(color, uid + "_color.png", 2048)
if normal: save(normal, uid + "_normal.png", 2048)
if metal and rough:
    n = 1024
    m = metal.copy(); m.scale(n, n)
    r = rough.copy(); r.scale(n, n)
    pm = np.array(m.pixels[:]).reshape(-1, 4)
    pr = np.array(r.pixels[:]).reshape(-1, 4)
    mask = np.zeros_like(pm)
    mask[:, 0] = pm[:, 0]
    mask[:, 3] = 1 - pr[:, 1]
    mk = bpy.data.images.new("mask", n, n, alpha=True)
    mk.pixels[:] = mask.ravel().tolist()
    mk.filepath_raw = os.path.join(out, uid + "_mask.png")
    mk.file_format = "PNG"
    mk.save()
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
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
