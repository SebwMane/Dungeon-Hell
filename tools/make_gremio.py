"""Prepara las capas pintadas del Gremio a partir de las imágenes de Gemini.

Uso: python3 tools/make_gremio.py mockups public/assets
- gremio_fondo: sala completa (fondo).
- gremio_frente: copia del mostrador y los objetos de encima, para dibujar a Elena detrás.
- elena2 / elena2_ojos: Elena recortada y la misma con los ojos cerrados (alineada).
- heroe2: arquero de espaldas en primer plano.
- ui_*: piezas del kit de interfaz.
Imprime la posición de Elena en la maqueta (encontrada por comparación de imágenes).
"""
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]


def cut(img, t_in=38.0, t_out=78.0, t_hole=34.0, min_hole=250, crop=True):
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    d = np.sqrt(((a - bg) ** 2).sum(-1))
    near = d < t_out
    lab, _ = ndimage.label(near)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgmask = np.isin(lab, list(edge))
    tight = d < t_hole
    lab2, n2 = ndimage.label(tight & ~bgmask)
    if n2:
        sizes = ndimage.sum(np.ones_like(d), lab2, index=np.arange(1, n2 + 1))
        big = np.where(sizes > min_hole)[0] + 1
        bgmask |= ndimage.binary_dilation(np.isin(lab2, big), iterations=2) & near
    alpha = np.clip((d - t_in) / (t_out - t_in), 0, 1)
    alpha = np.where(bgmask, alpha, 1.0)
    k = (1 - alpha)[..., None]
    rgb = np.where(k > 0, np.clip((a - bg * k) / np.maximum(alpha[..., None], 0.05), 0, 255), a)
    solid = ndimage.binary_fill_holes(alpha > 0.5)
    alpha = np.where(solid & ~bgmask, 1.0, alpha)
    # quita el tinte del fondo en el borde (verde o magenta)
    edge = ndimage.binary_dilation(alpha < 0.98, iterations=4)
    r_, g_, b_ = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    if bg[1] > bg[0] and bg[1] > bg[2]:
        g_[:] = np.where(edge, np.minimum(g_, np.maximum(r_, b_) * 1.02), g_)
    elif bg[0] > bg[1] and bg[2] > bg[1]:
        lim = g_ + 0.6 * np.abs(r_ - b_) + 18
        r_[:] = np.where(edge, np.minimum(r_, lim), r_)
        b_[:] = np.where(edge, np.minimum(b_, np.maximum(g_, r_) * 1.0), b_)
    am = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    res = Image.fromarray(rgb.astype(np.uint8)).convert('RGBA')
    res.putalpha(am)
    if crop:
        res = res.crop(res.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
    return res


def save(im, name, q=90):
    im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=q, method=6)
    print(name, im.size)


info = {}

# --- Sala y mostrador de primer plano (recortado de la misma sala) ---
sala = Image.open(os.path.join(src, 'gen2_sala.jpg')).convert('RGB')
W, H = sala.size
save(sala, 'gremio_fondo', 88)
mask = Image.new('L', (W, H), 0)
dr = ImageDraw.Draw(mask)
edge = [(0, 741), (200, 745), (400, 751), (560, 755), (W, 761)]
dr.polygon(edge + [(W, H), (0, H)], fill=255)
for poly in [
    [(28, 690), (140, 680), (142, 750), (28, 752)],              # libros
    [(146, 712), (160, 700), (186, 630), (212, 632), (186, 700), (184, 745), (146, 745)],  # tintero y pluma
    [(115, 735), (130, 716), (330, 716), (338, 748)],             # libro abierto
    [(640, 700), (668, 690), (700, 690), (735, 755), (735, 770), (640, 770)],  # farol
    [(525, 760), (600, 742), (650, 760), (650, 790), (525, 790)],  # pergaminos
]:
    dr.polygon(poly, fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(1.2))
front = sala.convert('RGBA')
front.putalpha(mask)
bb = mask.point(lambda v: 255 if v > 10 else 0).getbbox()
info['frente_y'] = bb[1]
save(front.crop((0, bb[1], W, H)), 'gremio_frente', 88)

# --- Elena (ojos abiertos) y ubicación en la maqueta ---
elena_full = cut(Image.open(os.path.join(src, 'gen2_elena.jpg')), t_hole=60.0, min_hole=20, crop=False)
eb = elena_full.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
elena = elena_full.crop(eb)
save(elena, 'elena2')

maq = cv2.cvtColor(np.asarray(Image.open(os.path.join(src, 'maqueta_gremio_v2.jpeg')).convert('RGB')), cv2.COLOR_RGB2GRAY).astype(np.float32)
e_rgba = np.asarray(elena)
e_gray = cv2.cvtColor(e_rgba[..., :3], cv2.COLOR_RGB2GRAY).astype(np.float32)
e_alpha = (e_rgba[..., 3] > 128).astype(np.float32)
# usa solo la parte superior (cabeza y torso), que en la maqueta no tapa el mostrador
top = int(e_gray.shape[0] * 0.55)
best = None
for s in np.arange(0.24, 0.50, 0.01):
    tw, th = int(e_gray.shape[1] * s), int(top * s)
    t = cv2.resize(e_gray[:top], (tw, th), interpolation=cv2.INTER_AREA)
    m = cv2.resize(e_alpha[:top], (tw, th), interpolation=cv2.INTER_NEAREST)
    region = maq[380:820, 180:640]
    if th >= region.shape[0] or tw >= region.shape[1]:
        continue
    r = cv2.matchTemplate(region, t, cv2.TM_CCORR_NORMED, mask=m)
    _, mx, _, loc = cv2.minMaxLoc(r)
    if best is None or mx > best[0]:
        best = (mx, s, loc[0] + 180, loc[1] + 380)
print('elena en maqueta: score %.3f escala %.2f x %d y %d' % best)
info['elena'] = {'scale': float(best[1]), 'x': int(best[2]), 'y': int(best[3])}

# --- Elena con ojos cerrados, alineada a la de ojos abiertos (solo se usa la zona de los ojos) ---
ojos_full = cut(Image.open(os.path.join(src, 'gen2_elena_ojos.jpg')), t_hole=60.0, min_hole=20, crop=False)
o_rgba = np.asarray(ojos_full)
o_gray = cv2.cvtColor(o_rgba[..., :3], cv2.COLOR_RGB2GRAY).astype(np.float32)
eo = np.asarray(elena_full)
eo_gray = cv2.cvtColor(eo[..., :3], cv2.COLOR_RGB2GRAY).astype(np.float32)
# plantilla: cara (sin ojos) de la versión abierta; se busca en la cerrada a varias escalas
fx0, fy0, fx1, fy1 = 380, 250, 680, 520  # zona de la cabeza en la imagen abierta
face = eo_gray[fy0:fy1, fx0:fx1]
best2 = None
for s in np.arange(0.70, 1.15, 0.01):
    t = cv2.resize(face, (int(face.shape[1] * s), int(face.shape[0] * s)), interpolation=cv2.INTER_AREA)
    r = cv2.matchTemplate(o_gray, t, cv2.TM_CCOEFF_NORMED)
    _, mx, _, loc = cv2.minMaxLoc(r)
    if best2 is None or mx > best2[0]:
        best2 = (mx, s, loc)
mx, s, (lx, ly) = best2
print('ojos cerrados: score %.3f escala %.2f' % (mx, s))
# lleva la imagen cerrada al marco de la abierta
inv = 1 / s
M = np.float32([[inv, 0, fx0 - lx * inv], [0, inv, fy0 - ly * inv]])
warped = cv2.warpAffine(o_rgba, M, (eo.shape[1], eo.shape[0]), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
# parche de ojos: banda horizontal alrededor de los ojos, con bordes suaves
patch = Image.fromarray(warped).crop(eb)
pm = Image.new('L', patch.size, 0)
ex0, ey0, ex1, ey1 = 410 - eb[0], 345 - eb[1], 640 - eb[0], 435 - eb[1]
ImageDraw.Draw(pm).rounded_rectangle((ex0, ey0, ex1, ey1), radius=30, fill=255)
pm = pm.filter(ImageFilter.GaussianBlur(8))
blink = elena.copy()
blink.paste(patch, (0, 0), Image.fromarray(np.minimum(np.asarray(pm), np.asarray(patch.getchannel('A')))))
save(blink, 'elena2_ojos')
info['elena_size'] = list(elena.size)

# --- Héroe en primer plano ---
# gen3_heroe.png (fondo gris con textura) se recorta con rembg; si no está, se usa gen2_heroe.jpg (magenta).
g3 = os.path.join(src, 'gen3_heroe.png')
if os.path.exists(g3):
    from rembg import new_session, remove
    heroe = remove(Image.open(g3).convert('RGB'), session=new_session('isnet-general-use'))
    a = np.asarray(heroe.getchannel('A')).astype(np.float32)
    a = np.where(a < 12, 0, a)
    a = ndimage.grey_erosion(a, size=(2, 2))  # quita el borde claro del fondo
else:
    heroe = cut(Image.open(os.path.join(src, 'gen2_heroe.jpg')), t_hole=70.0, min_hole=25)
    a = np.asarray(heroe.getchannel('A')).astype(np.float32)
# desvanece el borde inferior (la figura viene cortada)
h = a.shape[0]
fade = np.clip((h - np.arange(h)) / 110.0, 0, 1)[:, None]
heroe.putalpha(Image.fromarray((a * fade).astype(np.uint8)))
save(heroe, 'heroe2')
info['heroe_size'] = list(heroe.size)

# --- Kit de interfaz ---
ui = Image.open(os.path.join(src, 'gen2_ui.jpg'))
UI = {
    'ui_panel': (35, 30, 418, 505), 'ui_pergamino': (435, 25, 845, 505), 'ui_boton_oro': (25, 565, 428, 700),
    'ui_boton_piedra': (455, 575, 825, 690), 'ui_cinta': (25, 735, 425, 875), 'ui_placa': (445, 715, 835, 865),
    'ui_pildora': (38, 915, 415, 1062), 'ui_rango': (437, 885, 647, 1110), 'ui_engranaje': (650, 930, 795, 1070),
}
for k, b in UI.items():
    im = cut(ui.crop(b), t_hole=70.0, min_hole=25)
    save(im, k, 92)
    info[k] = list(im.size)

with open(os.path.join(out, 'gremio_capas.json'), 'w') as f:
    json.dump(info, f, indent=1)
print(json.dumps(info))

# pestaña superior de la placa: sirve como placa del nombre de Elena
placa = Image.open(os.path.join(out, 'ui_placa.webp')).convert('RGBA')
save(placa.crop((78, 0, 296, 48)), 'ui_placa_nombre', 92)

# retrato redondo de Elena para el tutorial del combate
from PIL import ImageDraw as _D
_c = elena.crop((325, 60, 595, 330))
_m = Image.new('L', _c.size, 0)
_D.Draw(_m).ellipse((0, 0, _c.size[0] - 1, _c.size[1] - 1), fill=255)
_r = Image.new('RGBA', _c.size, (58, 48, 66, 255))
_r.alpha_composite(_c)
_r.putalpha(_m)
save(_r.resize((160, 160), Image.LANCZOS), 'elena_retrato', 90)
