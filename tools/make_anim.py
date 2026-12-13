"""Convierte un video de animación (fondo liso, cámara fija) en cuadros de sprite para el combate.
Pasos: saca cuadros con ffmpeg, quita el fondo con rembg (isnet-anime), recorta todos con la misma
caja (para que la figura no salte), agrega el contorno claro y los guarda como
anim_<clave>_<nombre>_<n>.png.
Requiere: ffmpeg, pip install "rembg[cpu]"
Uso: python3 tools/make_anim.py video.mp4 public/assets hero walk --fps 12 --start 0.0 --end 1.0 --height 400"""
import argparse, os, subprocess, tempfile
from PIL import Image, ImageFilter
from rembg import remove, new_session
import numpy as np
from scipy import ndimage

ap = argparse.ArgumentParser()
ap.add_argument('video'); ap.add_argument('out'); ap.add_argument('key'); ap.add_argument('name')
ap.add_argument('--fps', type=float, default=12); ap.add_argument('--start', type=float, default=0)
ap.add_argument('--end', type=float, default=None); ap.add_argument('--height', type=int, default=400)
ap.add_argument('--every', type=int, default=1, help='usar 1 de cada N cuadros')
a = ap.parse_args()


def outline(im, px=4, color=(226, 214, 255), opacity=0.6):
    pad = px * 3
    can = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad))
    can.paste(im, (pad, pad))
    al = can.split()[3].filter(ImageFilter.MaxFilter(px * 2 + 1)).filter(ImageFilter.GaussianBlur(px * 0.6))
    glow = Image.new('RGBA', can.size, color + (0,))
    glow.putalpha(al.point(lambda v: int(v * opacity)))
    return Image.alpha_composite(glow, can)


tmp = tempfile.mkdtemp()
cmd = ['ffmpeg', '-loglevel', 'error', '-ss', str(a.start), '-i', a.video]
if a.end is not None:
    cmd += ['-t', str(a.end - a.start)]
cmd += ['-vf', f'fps={a.fps}', os.path.join(tmp, 'f_%03d.png')]
subprocess.run(cmd, check=True)
names = sorted(os.listdir(tmp))[::a.every]
session = new_session('isnet-anime')
cuts = []
for n in names:
    im = remove(Image.open(os.path.join(tmp, n)).convert('RGB'), session=session, post_process_mask=True)
    a_ = np.array(im.split()[3]); a_[a_ < 20] = 0
    # Quita motas sueltas: deja solo las piezas de al menos 0,3% del área de la figura
    lab, n = ndimage.label(a_ > 0)
    if n > 1:
        sizes = ndimage.sum(a_ > 0, lab, range(1, n + 1))
        keep = np.isin(lab, [i + 1 for i, z in enumerate(sizes) if z >= sizes.max() * 0.003])
        a_[~keep] = 0
    im.putalpha(Image.fromarray(a_))
    cuts.append(im)
# Misma caja para todos los cuadros, para que la figura quede quieta en su lugar
boxes = [c.getbbox() for c in cuts if c.getbbox()]
box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
k = a.height / (box[3] - box[1])
for i, c in enumerate(cuts):
    c = c.crop(box)
    c = c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
    outline(c).save(os.path.join(a.out, f'anim_{a.key}_{a.name}_{i}.png'), optimize=True)
print(f'{len(cuts)} cuadros, caja {box}')
