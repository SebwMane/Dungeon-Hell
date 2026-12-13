"""Recorta los personajes generados (fondo liso) y los deja con transparencia.

Uso: python3 tools/make_characters.py mockups public/assets
Quita solo el fondo conectado al borde, así se conservan detalles del mismo color
dentro de la figura (por ejemplo la gema verde de Elena).
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]


def cut(img: Image.Image, t_in=38.0, t_out=78.0, t_hole=34.0, min_hole=250) -> Image.Image:
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    h, w, _ = a.shape
    border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    d = np.sqrt(((a - bg) ** 2).sum(-1))
    near = d < t_out
    lab, _ = ndimage.label(near)
    edge_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgmask = np.isin(lab, list(edge_labels))
    # huecos cerrados del mismo color de fondo (entre brazo y cuerpo, dentro del arco)
    tight = d < t_hole
    lab2, n2 = ndimage.label(tight & ~bgmask)
    if n2:
        sizes = ndimage.sum(np.ones_like(d), lab2, index=np.arange(1, n2 + 1))
        big = np.where(sizes > min_hole)[0] + 1
        bgmask |= ndimage.binary_dilation(np.isin(lab2, big), iterations=2) & near
    alpha = np.clip((d - t_in) / (t_out - t_in), 0, 1)
    alpha = np.where(bgmask, alpha, 1.0)
    # descontaminar el color del fondo en el borde
    k = (1 - alpha)[..., None]
    rgb = np.where(k > 0, np.clip((a - bg * k) / np.maximum(alpha[..., None], 0.05), 0, 255), a)
    # cerrar huecos pequeños dentro de la figura y suavizar el borde
    solid = ndimage.binary_fill_holes(alpha > 0.5)
    alpha = np.where(solid & ~bgmask, 1.0, alpha)
    am = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    res = Image.fromarray(rgb.astype(np.uint8)).convert('RGBA')
    res.putalpha(am)
    bbox = res.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
    return res.crop(bbox)


def save(im: Image.Image, name: str, max_h: int) -> None:
    if im.height > max_h:
        im = im.resize((round(im.width * max_h / im.height), max_h), Image.LANCZOS)
    im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=90, method=6)
    print(name, im.size)


elena = cut(Image.open(os.path.join(src, 'gen_elena.jpg')))
save(elena, 'elena', 1024)
heroe = cut(Image.open(os.path.join(src, 'gen_heroe_espalda.jpg')), t_hole=70.0, min_hole=25)
save(heroe, 'heroe_espalda', 1200)
poses = Image.open(os.path.join(src, 'gen_heroe_poses.jpg'))
front = cut(poses.crop((0, 10, 432, 572)), t_hole=70.0, min_hole=25)
save(front, 'heroe_frente', 560)
# retrato redondo para la barra superior
fw, fh = front.size
face = front.crop((int(fw * 0.22), 0, int(fw * 0.22) + int(fw * 0.42), int(fw * 0.42)))
face = face.resize((160, 160), Image.LANCZOS)
save(face, 'heroe_retrato', 160)

# Objetos del Gremio y elementos de interfaz (hojas generadas sobre fondo magenta)
obj = Image.open(os.path.join(src, 'gen_objetos.jpg'))
OBJ = {
    'obj_estandarte': (25, 195, 262, 505), 'obj_campana': (545, 265, 750, 460), 'obj_tintero': (780, 185, 950, 485),
    'obj_pergamino': (30, 610, 262, 840), 'obj_libros': (270, 620, 520, 840), 'obj_vela': (545, 575, 750, 840),
    'obj_cofre': (755, 620, 1000, 815),
}
for k, b in OBJ.items():
    save(cut(obj.crop(b), t_hole=70.0, min_hole=25), k, 512)
ico = Image.open(os.path.join(src, 'gen_iconos.jpg'))
ICO = {
    'ic_torre': (35, 35, 260, 260), 'ic_encargos': (280, 35, 505, 260), 'ic_contratos': (525, 35, 750, 260), 'ic_alquimista': (770, 35, 995, 260),
    'ic_oro': (40, 350, 240, 520), 'ic_esencia': (310, 340, 480, 515), 'ic_llave': (545, 345, 735, 515),
    'nav_mazo': (55, 795, 255, 1000), 'nav_heroe': (295, 790, 495, 995), 'nav_gremio': (540, 790, 735, 995), 'nav_tienda': (780, 790, 985, 995),
}
for k, b in ICO.items():
    save(cut(ico.crop(b), t_hole=70.0, min_hole=25), k, 256)
# retrato redondo con marco dorado para la barra superior
r = Image.open(os.path.join(out, 'heroe_retrato.webp')).convert('RGBA').resize((160, 160), Image.LANCZOS)
base = Image.new('RGBA', (160, 160), (34, 48, 58, 255))
base.alpha_composite(r)
mask = Image.new('L', (160, 160), 0)
from PIL import ImageDraw
ImageDraw.Draw(mask).ellipse((0, 0, 159, 159), fill=255)
base.putalpha(mask)
save(base, 'heroe_retrato', 160)
