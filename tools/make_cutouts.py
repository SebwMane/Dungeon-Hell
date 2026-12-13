"""Recorta los personajes de la maqueta de batalla sin fondo (para la vista 2.5D).
Requiere: pip install "rembg[cpu]"  (descarga los modelos la primera vez).
Uso: python3 tools/make_cutouts.py mockups public/assets"""
import os, sys
from PIL import Image
from rembg import remove, new_session

src_dir, out = sys.argv[1], sys.argv[2]
IMGS = {k: Image.open(os.path.join(src_dir, k + '.jpeg')).convert('RGB')
        for k in ['batalla', 'sala8_forja', 'sala9_hielo']}
# nombre: (caja en la maqueta, modelo, maqueta)
JOBS = {
    'hero': ((140, 820, 320, 1030), 'isnet-general-use'),
    'morak': ((395, 160, 640, 400), 'isnet-general-use'),
    'escudero': ((395, 440, 560, 630), 'isnet-general-use'),
    'ariete': ((490, 680, 665, 800), 'isnet-general-use'),
    'encapuchado': ((135, 270, 220, 385), 'isnet-general-use'),
    'bruto': ((555, 775, 675, 905), 'isnet-general-use'),
    'rata': ((240, 130, 320, 205), 'u2net'),
    'totem': ((170, 455, 295, 620), 'u2net'),
    # Abismo de Lava (criaturas de fuego) y Gólem de hielo, desde las maquetas nuevas
    'sabueso': ((295, 402, 440, 490), 'isnet-general-use', 'sala9_hielo'),
    'piromante': ((575, 495, 675, 596), 'isnet-general-use', 'sala9_hielo'),
    'engendro': ((540, 762, 628, 832), 'isnet-general-use', 'sala9_hielo'),
    'forjador': ((480, 352, 645, 515), 'isnet-general-use', 'sala8_forja'),
    'ballestero': ((30, 470, 145, 590), 'isnet-general-use', 'sala8_forja'),
    'golem_hielo': ((508, 1135, 606, 1222), 'u2net', 'sala9_hielo'),
}
sessions = {}
only = set(sys.argv[3:])
for name, job in JOBS.items():
    if only and name not in only:
        continue
    box, model = job[0], job[1]
    src = IMGS[job[2] if len(job) > 2 else 'batalla']
    sess = sessions.setdefault(model, new_session(model))
    c = src.crop(box)
    c = c.resize((c.width * 3, c.height * 3), Image.LANCZOS)
    img = remove(c, session=sess).convert('RGBA')
    # Limpia halos semitransparentes
    a = img.getchannel('A').point(lambda v: 0 if v < 70 else min(255, int((v - 70) * 1.6)))
    img.putalpha(a)
    img = img.crop(a.getbbox())
    img.thumbnail((256, 256), Image.LANCZOS)
    img.save(os.path.join(out, f'cut_{name}.png'))
    print(name, img.size)
