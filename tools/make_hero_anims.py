"""Arma las animaciones cuadro a cuadro del héroe (vista de espaldas, dirección 4).
Fuentes (en docs/concepts/anim/ no se guardan los videos por peso; se regeneran desde ElevenLabs):
  walk.mp4  - kling-2.5-turbo, image-to-video desde la pose de espaldas, caminando en el lugar
  shoot.mp4 - igual, disparando (el modelo duplicó el arco en la mitad del clip: solo sirven los primeros cuadros)
  aim.png   - gemini-3-pro-image con la misma pose de referencia: arco tensado apuntando hacia arriba
Todos los cuadros usan la MISMA escala de píxeles y el mismo centro, así la figura no cambia de tamaño ni salta
entre caminar, disparar y la imagen quieta de dir_hero_4. El lienzo de cada animación puede ser más alto
(el arco sobresale); el juego compensa con la altura de la textura.
Uso: python3 tools/make_hero_anims.py <carpeta con walk.mp4, shoot.mp4, aim.png> public/assets"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageFilter
from rembg import remove, new_session
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
W, H = 1928, 1072                 # tamaño del video
K = 400 / 617                     # px de salida por px de video (misma escala que dir_hero_4)
CX = 945                          # centro horizontal de la figura en el video
session = new_session('isnet-anime')


def outline(im, px=4, color=(226, 214, 255), opacity=0.6):
    pad = px * 3
    can = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad))
    can.paste(im, (pad, pad))
    al = can.split()[3].filter(ImageFilter.MaxFilter(px * 2 + 1)).filter(ImageFilter.GaussianBlur(px * 0.6))
    glow = Image.new('RGBA', can.size, color + (0,))
    glow.putalpha(al.point(lambda v: int(v * opacity)))
    return Image.alpha_composite(glow, can)


def cut(im):
    im = remove(im.convert('RGB'), session=session, post_process_mask=True)
    a = np.array(im.split()[3]); a[a < 20] = 0
    lab, n = ndimage.label(a > 0)
    if n > 1:
        sz = ndimage.sum(a > 0, lab, range(1, n + 1))
        a[~np.isin(lab, [i + 1 for i, z in enumerate(sz) if z >= sz.max() * 0.003])] = 0
    im.putalpha(Image.fromarray(a))
    return im


def frames(video, idx, fps=24):
    tmp = tempfile.mkdtemp()
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', video, '-vf', f'fps={fps}', os.path.join(tmp, 'f_%04d.png')], check=True)
    return [Image.open(os.path.join(tmp, f'f_{i + 1:04d}.png')) for i in idx]


def save(name, ims):
    boxes = [i.getbbox() for i in ims]
    top = min(b[1] for b in boxes); bot = max(b[3] for b in boxes)
    half = max(max(CX - b[0], b[2] - CX) for b in boxes)
    box = (CX - half, top, CX + half, bot)
    for n, im in enumerate(ims):
        c = im.crop(box)
        c = c.resize((round(c.width * K), round(c.height * K)), Image.LANCZOS)
        outline(c).save(os.path.join(out, f'anim_hero_{name}_{n}.png'), optimize=True)
    print(name, len(ims), 'cuadros, caja', box)


# Caminar: un ciclo completo (cuadros 40 a 77 del video a 24 fps), 1 de cada 5
save('walk', [cut(f) for f in frames(os.path.join(src, 'walk.mp4'), range(40, 78, 5))])

# Disparar: preparar flecha (video), tensar y sostener (imagen quieta), soltar y volver (video)
# (desde el cuadro 14 el modelo de video dibuja dos arcos, por eso solo se usan 0, 6 y 10)
shoot = [cut(f) for f in frames(os.path.join(src, 'shoot.mp4'), [0, 6, 10], fps=24)]
aim = cut(Image.open(os.path.join(src, 'aim.png')).convert('RGB').resize((W, H), Image.LANCZOS))
# La imagen quieta trae la sombra del suelo pegada: se borra lo gris (poco color) en la franja de los pies
arr = np.array(aim); rgb = arr[..., :3].astype(float)
mx, mn = rgb.max(-1), rgb.min(-1)
bb = aim.getbbox(); yy = np.arange(arr.shape[0])[:, None]
arr[..., 3][((mx - mn) < 7) & (mx > 58) & (mx < 128) & (yy > bb[1] + (bb[3] - bb[1]) * 0.75)] = 0
al = arr[..., 3] > 0
al = ndimage.binary_opening(al, iterations=2)          # borra las motas que deja la sombra
lab, n = ndimage.label(al); sz = ndimage.sum(al, lab, range(1, n + 1))
al = np.isin(lab, [i + 1 for i, z in enumerate(sz) if z >= sz.max() * 0.003])
al = ndimage.binary_closing(al, iterations=2)          # cierra los agujeritos del borde de la capa
arr[..., 3] = np.where(al, np.maximum(arr[..., 3], 255 * (arr[..., 3] > 0)), 0)
aim = Image.fromarray(arr)
# y sale un poco más grande que el video: se ajusta al mismo tamaño, apoyada en los pies
AIM_K = 0.94
bb = aim.getbbox()
aim = aim.resize((round(W * AIM_K), round(H * AIM_K)), Image.LANCZOS)
can = Image.new('RGBA', (W, H)); can.paste(aim, (round(CX - CX * AIM_K), round(bb[3] - bb[3] * AIM_K)))
aim = can
save('shoot', [shoot[1], shoot[2], aim, aim, aim, aim, shoot[0]])
