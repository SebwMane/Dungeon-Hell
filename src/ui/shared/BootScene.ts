import Phaser from 'phaser';
import { hiDpi } from './hidpi';

import { CARDS } from '../../data/cards';

const CUTS = ['hero', 'morak', 'escudero', 'ariete', 'totem', 'rata', 'encapuchado', 'bruto', 'sabueso', 'engendro', 'piromante', 'ballestero', 'forjador', 'golem_hielo'];
const IMAGES = ['hero', 'morak_icon', 'forjador_icon', ...Object.values(CARDS).map((c) => c.texture)];
const JPGS = ['level_umbral', 'level_lava'];
// Ilustraciones generadas (recortadas con tools/make_characters.py)
const WEBPS = ['maqueta_gremio', 'heroe_retrato', 'heroe_frente', 'obj_cofre', 'ic_torre', 'ic_encargos', 'ic_contratos', 'ic_alquimista', 'ic_oro', 'ic_esencia', 'ic_llave', 'nav_mazo', 'nav_heroe', 'nav_gremio', 'nav_tienda',
  'gremio_fondo', 'gremio_frente', 'elena2', 'elena2_ojos', 'heroe2', 'ui_panel', 'ui_pergamino', 'ui_boton_oro', 'ui_boton_piedra',
  'ui_cinta', 'ui_placa_nombre', 'ui_pildora', 'ui_rango', 'ui_engranaje', 'elena_retrato'];

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    hiDpi(this);
    const bar = this.add.graphics();
    this.load.on('progress', (v: number) => {
      bar.clear();
      bar.fillStyle(0x2a2431, 1).fillRoundedRect(120, 470, 300, 18, 9);
      bar.fillStyle(0xa24ee0, 1).fillRoundedRect(120, 470, 300 * v, 18, 9);
    });
    for (const k of IMAGES) this.load.image(k, `assets/${k}.png`);
    for (const k of CUTS) this.load.image(`cut_${k}`, `assets/cut_${k}.png`);
    for (const k of JPGS) this.load.image(k, `assets/${k}.jpg`);
    for (const k of WEBPS) this.load.image(k, `assets/${k}.webp`);
  }

  create(): void {
    document.getElementById('loading')?.remove();
    this.scene.start('Guild');
  }
}
