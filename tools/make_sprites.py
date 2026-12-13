"""Genera los sprites del combate desde los concepts aprobados (docs/concepts).
Quita el fondo con rembg (modelo isnet-anime), separa cada pose de las hojas de direcciones
y deja todas las poses de una figura en el mismo lienzo, alineadas por los pies.
Requiere: pip install "rembg[cpu]" scipy
Uso: python3 tools/make_sprites.py docs/concepts public/assets

Salida:
  dir_<clave>_<0..4>.png  poses abajo, abajo-derecha, derecha, arriba-derecha, arriba
  cut_<clave>.png         figura de frente (la usa también la pantalla de preparación)
Ojo: tools/make_cutouts.py escribe los mismos cut_*.png desde las maquetas viejas; no correrlo después de este."""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
from rembg import remove, new_session
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
session = new_session('isnet-anime')

SHEETS = {'hero': 'sprite-heroe-direcciones.png', 'rata': 'sprite-rata-direcciones.png'}
SINGLE = {  # clave: (archivo, alto en px)
    'encapuchado': ('enemigos/acolito.png', 384),
    'bruto': ('enemigos/bruto.png', 384),
    'ballestero': ('enemigos/ballestero.png', 384),
    'morak': ('enemigos/morak.png', 512),
}


def outline(im, px=4, color=(226, 214, 255), opacity=0.6):
    """Contorno claro y suave detrás de la figura, para que se lea sobre el piso oscuro."""
    pad = px * 3
    can = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad))
    can.paste(im, (pad, pad))
    a = can.split()[3].filter(ImageFilter.MaxFilter(px * 2 + 1)).filter(ImageFilter.GaussianBlur(px * 0.6))
    glow = Image.new('RGBA', can.size, color + (0,))
    glow.putalpha(a.point(lambda v: int(v * opacity)))
    return Image.alpha_composite(glow, can)


def cutout(path):
    return remove(Image.open(path).convert('RGB'), session=session, post_process_mask=True)


def pieces(im, n):
    a = np.array(im)
    a[..., 3] = np.where(a[..., 3] < 20, 0, a[..., 3])
    im = Image.fromarray(a)
    solid = a[..., 3] > 40
    lab, _ = ndimage.label(ndimage.binary_dilation(solid, iterations=6))
    boxes = sorted(ndimage.find_objects(lab), key=lambda s: -solid[s].sum())[:n]
    boxes.sort(key=lambda s: s[1].start)
    res = []
    for s in boxes:
        c = im.crop((s[1].start, s[0].start, s[1].stop, s[0].stop))
        res.append(c.crop(c.getbbox()))
    return res


for key, name in SHEETS.items():
    cs = pieces(cutout(os.path.join(src, name)), 5)
    w, h = max(c.width for c in cs), max(c.height for c in cs)
    k = 400 / h
    for i, c in enumerate(cs):
        can = Image.new('RGBA', (w, h))
        can.paste(c, ((w - c.width) // 2, h - c.height))
        can = outline(can.resize((round(w * k), round(h * k)), Image.LANCZOS))
        can.save(os.path.join(out, f'dir_{key}_{i}.png'), optimize=True)
        if i == 0:
            can.save(os.path.join(out, f'cut_{key}.png'), optimize=True)
    print(key, 'ok')

for key, (name, height) in SINGLE.items():
    c = pieces(cutout(os.path.join(src, name)), 1)[0]
    outline(c.resize((round(c.width * height / c.height), height), Image.LANCZOS)).save(os.path.join(out, f'cut_{key}.png'), optimize=True)
    print(key, 'ok')
