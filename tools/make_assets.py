"""Genera los recursos del demo recortando las maquetas en mockups/.
Uso: python3 tools/make_assets.py <carpeta_maquetas> <carpeta_salida>"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
bat = Image.open(os.path.join(src, 'batalla.jpeg')).convert('RGB')
vic = Image.open(os.path.join(src, 'victoria.jpeg')).convert('RGB')
cam = Image.open(os.path.join(src, 'campamento.jpeg')).convert('RGB')
sel = Image.open(os.path.join(src, 'selector.jpeg')).convert('RGB')
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

def token(img, box, size, ring, name, ring_w=None):
    """Recorte cuadrado -> ficha circular con borde de color."""
    c = img.crop(box).resize((size, size), Image.LANCZOS)
    ss = 4
    mask = Image.new('L', (size*ss, size*ss), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size*ss-1, size*ss-1), fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    o = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    o.paste(c, (0, 0), mask)
    big = Image.new('RGBA', (size*ss, size*ss), (0, 0, 0, 0))
    w = (ring_w or max(3, size//16)) * ss
    ImageDraw.Draw(big).ellipse((w//2, w//2, size*ss-w//2-1, size*ss-w//2-1), outline=ring, width=w)
    o = Image.alpha_composite(o, big.resize((size, size), Image.LANCZOS))
    o.save(os.path.join(out, name + '.png'))

token(bat, (150, 850, 300, 1000), 96, (240, 200, 90, 255), 'hero')
token(bat, (405, 175, 625, 395), 192, (170, 70, 230, 255), 'morak', 7)
token(bat, (400, 470, 545, 615), 96, (120, 200, 120, 255), 'escudero')
token(bat, (495, 665, 655, 825), 96, (110, 220, 230, 255), 'ariete')
token(bat, (175, 480, 285, 590), 96, (240, 190, 90, 255), 'totem')
token(bat, (252, 143, 300, 191), 64, (200, 60, 60, 255), 'rata')
token(bat, (138, 278, 212, 352), 72, (150, 80, 200, 255), 'encapuchado')
token(bat, (560, 785, 670, 895), 96, (220, 70, 70, 255), 'bruto')
bat.crop((22, 22, 85, 88)).save(os.path.join(out, 'morak_icon.png'))

# Cartas (las 4 de la maqueta) y Tótem compuesto sobre la plantilla del Escudero
cards = {'escudero': (157, 1135, 268, 1280), 'ariete': (282, 1135, 393, 1280),
         'rafaga': (407, 1135, 518, 1280), 'empellon': (532, 1135, 643, 1280)}
for k, b in cards.items():
    bat.crop(b).resize((148, 194), Image.LANCZOS).save(os.path.join(out, 'card_' + k + '.png'))
tpl = bat.crop(cards['escudero']).copy()
art = bat.crop((185, 486, 275, 592)).resize((86, 100), Image.LANCZOS)
tpl.paste(art, (13, 12))
d = ImageDraw.Draw(tpl)
# repintar insignia de coste
d.ellipse((2, 0, 30, 28), fill=(150, 50, 200)); d.ellipse((5, 3, 27, 25), fill=(185, 80, 230))
f = ImageFont.truetype(BOLD, 17)
d.text((16, 14), '3', font=f, fill='white', anchor='mm', stroke_width=2, stroke_fill=(60, 20, 80))
d.rectangle((10, 113, 101, 133), fill=(48, 36, 30))
f2 = ImageFont.truetype(BOLD, 13)
d.text((55, 123), 'TÓTEM', font=f2, fill='white', anchor='mm', stroke_width=2, stroke_fill=(20, 15, 10))
tpl.resize((148, 194), Image.LANCZOS).save(os.path.join(out, 'card_totem.png'))

# (El Gremio, la torre y el cofre ya no usan recortes: se dibujan en 3D o en vectores.)
print('ok')

# Cartas nuevas: agua/hielo (Sala 9) y fuego (Sala 8)
s9 = Image.open(os.path.join(src, 'sala9_hielo.jpeg')).convert('RGB')
s8 = Image.open(os.path.join(src, 'sala8_forja.jpeg')).convert('RGB')
NEW = {
    'lluvia': (s9, (120, 1108, 247, 1290)), 'muro': (s9, (252, 1108, 370, 1290)), 'torrente': (s9, (372, 1108, 492, 1290)),
    'golem': (s9, (496, 1108, 614, 1290)), 'flecha': (s9, (615, 1108, 740, 1290)),
    'meteoro': (s8, (106, 1097, 238, 1275)), 'trampa': (s8, (236, 1097, 360, 1275)),
}
for k, (im, b) in NEW.items():
    im.crop(b).resize((148, 194), Image.LANCZOS).save(os.path.join(out, 'card_' + k + '.png'))
# Iconos de jefe
s8.crop((22, 22, 100, 100)).save(os.path.join(out, 'forjador_icon.png'))
sel_lava = Image.open(os.path.join(src, 'sala5_lava.jpeg')).convert('RGB')
sel_lava.crop((60, 150, 700, 600)).resize((320, 225), Image.LANCZOS).save(os.path.join(out, 'level_lava.jpg'), quality=86)
bat.crop((60, 100, 700, 550)).resize((320, 225), Image.LANCZOS).save(os.path.join(out, 'level_umbral.jpg'), quality=86)
print('ok2')

