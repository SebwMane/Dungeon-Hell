import Phaser from 'phaser';
import { hiDpi } from '../shared/hidpi';
import { BLESSINGS, CONTRACTS } from '../../data/camp';
import { CARDS } from '../../data/cards';
import { LEVELS, LEVEL_ORDER } from '../../data/levels';
import { REWARD_TABLES } from '../../data/rewards';
import { TOWER } from '../../data/tower';
import { LobbyAndModeRouter } from '../../meta/camp/LobbyAndModeRouter';
import { progression, xpToNext } from '../../meta/progression/RewardAndProgressionService';
import { modal } from '../shared/Modal';
import { C, button, panel, resourceIcon, shortNum, toast, txt } from '../shared/theme';
import { DPR } from '../shared/hidpi';
import { openDeckPanel } from './DeckPanel';
import { settings } from '../../meta/settings/Settings';
import { runLog } from '../../meta/telemetry/RunLog';
import { sound } from '../shared/Sound';
import { setTutorialDone, tutorialDone } from '../combat/Tutorial';
import { LobbyProps } from '../shared/three/PropRenderer';

// Consejos de Elena al tocarla o tocar su diálogo.
const TIPS = [
  'Cada criatura tiene un elemento. Agua vence a Fuego, Fuego a Bruma, Bruma a Piedra y Piedra a Agua.',
  'Empuja a los enemigos contra los muros: el golpe les hace daño extra.',
  'Tu arquera dispara sola cuando se queda quieta. Muévete solo cuando haga falta.',
  'En el Abismo de Lava las cartas de fuego cuestan 1 menos, pero allá los enemigos no se queman.',
  'El cofre del Gremio se rellena cada 4 horas. No lo dejes esperando.',
];

// Lobby del Gremio, con la distribución de la maqueta de Sebw (maqueta_gremio): barra superior con
// retrato, oro, gemas, energía y rango; ofertas, evento y pase a la izquierda; tienda y cofre a la
// derecha; diálogo de Elena, tarjeta de misión, botones y barra inferior. Gemas, energía, rango,
// ofertas y pase son solo visuales por ahora. La sala es pintada en capas (fondo, Elena, mostrador,
// héroe) con las ilustraciones de Gemini de Sebw; ver tools/make_gremio.py.
export class GuildScene extends Phaser.Scene {
  private resTexts: Phaser.GameObjects.Text[] = [];
  private levelText!: Phaser.GameObjects.Text;
  private xpBar!: Phaser.GameObjects.Graphics;
  private missionId = 'umbral';
  private mission: Phaser.GameObjects.GameObject[] = [];
  private chestUi: Phaser.GameObjects.GameObject[] = [];
  private chestTimer?: Phaser.Time.TimerEvent;
  private elena?: Phaser.GameObjects.Container;
  private lineText!: Phaser.GameObjects.Text;
  private lineIdx = 0;
  private lines: string[] = [];
  private tracing?: Phaser.GameObjects.Image;
  private props!: LobbyProps;

  constructor() {
    super('Guild');
  }

  create(): void {
    hiDpi(this);
    this.props = new LobbyProps(this);
    this.resTexts = [];
    this.mission = [];
    this.chestUi = [];
    this.tracing = undefined;
    this.missionId = LobbyAndModeRouter.nextRoom().id;
    this.cameras.main.fadeIn(300, 0, 0, 0);
    sound.setMusic('gremio');
    this.room();
    // sombra suave bajo la barra superior y sobre la zona de la interfaz inferior
    const v = this.add.graphics();
    v.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.55, 0.55, 0, 0).fillRect(0, 64, 540, 70);
    v.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.5, 0.5).fillRect(0, 700, 540, 180);
    this.topBar();
    this.leftColumn();
    this.rightColumn();
    this.dialogue();
    this.drawMission();
    this.actions();
    this.navBar();
  }

  // ---------- Sala pintada ----------

  /**
   * Capas de la sala, de atrás hacia adelante: fondo, Elena (respira y parpadea), mostrador recortado
   * del mismo fondo (así Elena queda detrás, calzando exacto) y el héroe en primer plano. Las posiciones
   * vienen de comparar con la maqueta (756x1344 px; K pasa a unidades de diseño 540x960).
   */
  private room(): void {
    const K = 540 / 756;
    this.add.image(0, 0, 'gremio_fondo').setOrigin(0, 0).setScale(K);
    // luz cálida de las antorchas y el farol, debajo de los personajes
    if (!this.textures.exists('chispa')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      for (let r = 8; r > 0; r--) g.fillStyle(0xffffff, 0.12 + (8 - r) * 0.1).fillCircle(8, 8, r);
      g.generateTexture('chispa', 16, 16);
      g.destroy();
    }
    const glow = (x: number, y: number, r: number, color: number, a: number) => {
      const im = this.add.image(x, y, 'chispa').setScale(r / 8).setTint(color).setAlpha(a).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: im, alpha: a * 0.6, scale: (r / 8) * 0.92, duration: 140 + Math.random() * 120, yoyo: true, repeat: -1, ease: 'Sine.inOut', repeatDelay: Math.random() * 200 });
      return im;
    };
    const torches = [{ x: 217 * K, y: 420 * K }, { x: 727 * K, y: 416 * K }];
    for (const t of torches) {
      glow(t.x, t.y - 10, 46, 0xff8a2a, 0.35);
      this.add.particles(t.x, t.y, 'chispa', {
        x: { min: -5, max: 5 }, speedY: { min: -46, max: -26 }, speedX: { min: -6, max: 6 },
        lifespan: { min: 380, max: 620 }, scale: { start: 0.9, end: 0.1 }, alpha: { start: 0.85, end: 0 },
        tint: [0xffd27a, 0xff9a3a, 0xff6a1a], blendMode: 'ADD', frequency: 45,
      });
      this.add.particles(t.x, t.y - 14, 'chispa', {
        speedY: { min: -60, max: -30 }, speedX: { min: -14, max: 14 }, lifespan: 1200,
        scale: { start: 0.22, end: 0 }, alpha: { start: 1, end: 0 }, tint: 0xffc060, blendMode: 'ADD', frequency: 420,
      });
    }
    // polvo flotando en la luz
    this.add.particles(0, 0, 'chispa', {
      x: { min: 80, max: 520 }, y: { min: 180, max: 560 }, speedY: { min: -6, max: 4 }, speedX: { min: -5, max: 5 },
      lifespan: 6000, scale: { min: 0.08, max: 0.2 }, alpha: { values: [0, 0.9, 0.9, 0], interpolation: 'linear' }, tint: 0xffe2b0,
      blendMode: 'ADD', frequency: 260, maxAliveParticles: 30,
    }).setAlpha(0.7);
    // Elena (detrás del mostrador)
    const es = 0.37 * K;
    const e = this.add.container((267 + (760 * 0.37) / 2) * K, (478 + 902 * 0.37) * K);
    const open = this.add.image(0, 0, 'elena2').setOrigin(0.5, 1).setScale(es);
    const shut = this.add.image(0, 0, 'elena2_ojos').setOrigin(0.5, 1).setScale(es).setVisible(false);
    e.add([open, shut]);
    this.elena = e;
    this.tweens.add({ targets: e, scaleY: 1.012, scaleX: 0.996, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const blink = () => {
      shut.setVisible(true);
      this.time.delayedCall(130, () => shut.setVisible(false));
      this.time.delayedCall(2600 + Math.random() * 2800, blink);
    };
    this.time.delayedCall(1800, blink);
    // mostrador y objetos encima
    this.add.image(0, 629 * K, 'gremio_frente').setOrigin(0, 0).setScale(K);
    glow(687 * K, 788 * K, 34, 0xffb050, 0.3);
    // héroe en primer plano, a la izquierda
    const hs = 0.63 * K;
    const h = this.add.image((-125 + (864 * 0.63) / 2) * K, (455 + 1152 * 0.63) * K, 'heroe2').setOrigin(0.5, 1).setScale(hs);
    this.tweens.add({ targets: h, scaleY: hs * 1.01, duration: 2300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // tocar a Elena la hace hablar
    this.add.zone(291, 400, 170, 230).setInteractive({ useHandCursor: true }).on('pointerup', () => this.nextLine());
  }

  /** Pequeño saltito de Elena al hablar. */
  private talk(): void {
    if (!this.elena) return;
    const e = this.elena, y0 = (478 + 902 * 0.37) * (540 / 756);
    this.tweens.add({ targets: e, y: y0 - 4, duration: 110, yoyo: true, repeat: 1, ease: 'Sine.out', onComplete: () => e.setY(y0) });
  }

  /** Pieza del kit de interfaz estirada por nueve partes; s es la escala de la textura. */
  private kit(key: string, x: number, y: number, w: number, h: number, l: number, r: number, t: number, b: number, s: number): Phaser.GameObjects.NineSlice {
    return this.add.nineslice(x, y, key, undefined, w / s, h / s, l, r, t, b).setScale(s);
  }

  // ---------- Piezas de dibujo ----------

  private fitImage(key: string, x: number, y: number, size: number): Phaser.GameObjects.Image {
    const im = this.add.image(x, y, key);
    im.setScale(size / Math.max(im.width, im.height));
    return im;
  }

  /** Píldora oscura con borde fino (contadores de la barra superior). */
  private pill(x: number, y: number, w: number, h: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    g.fillStyle(0x0b0a0e, 0.85).fillRoundedRect(x, y, w, h, h / 2);
    g.lineStyle(1.5, 0x4a3a2a, 1).strokeRoundedRect(x, y, w, h, h / 2);
    return g;
  }

  private gemIcon(x: number, y: number, s = 1): Phaser.GameObjects.Graphics {
    const g = this.add.graphics({ x, y });
    g.fillStyle(0x5a1d8f, 1).fillPoints([{ x: -11 * s, y: -4 * s }, { x: -6 * s, y: -10 * s }, { x: 6 * s, y: -10 * s }, { x: 11 * s, y: -4 * s }, { x: 0, y: 11 * s }], true);
    g.fillStyle(0xb46cf2, 1).fillPoints([{ x: -8 * s, y: -4 * s }, { x: -4 * s, y: -8 * s }, { x: 4 * s, y: -8 * s }, { x: 8 * s, y: -4 * s }, { x: 0, y: 8 * s }], true);
    g.fillStyle(0xe6c8ff, 1).fillTriangle(-4 * s, -8 * s, 0, -4 * s, -8 * s, -4 * s);
    g.lineStyle(1, 0xffffff, 0.6).lineBetween(-8 * s, -4 * s, 8 * s, -4 * s);
    return g;
  }

  private boltIcon(x: number, y: number, s = 1): Phaser.GameObjects.Graphics {
    const g = this.add.graphics({ x, y });
    g.fillStyle(0x8a5a0a, 1).fillPoints([{ x: 3 * s, y: -11 * s }, { x: -7 * s, y: 2 * s }, { x: 0, y: 2 * s }, { x: -3 * s, y: 11 * s }, { x: 8 * s, y: -3 * s }, { x: 1 * s, y: -3 * s }], true);
    g.fillStyle(0xffd24a, 1).fillPoints([{ x: 2 * s, y: -9 * s }, { x: -5 * s, y: 1 * s }, { x: 1 * s, y: 1 * s }, { x: -1.5 * s, y: 8 * s }, { x: 6 * s, y: -2 * s }, { x: 0, y: -2 * s }], true);
    return g;
  }

  /** Cinta de color con texto (etiquetas OFERTA, EVENTO, PASE, TIENDA). */
  private tag(x: number, y: number, label: string, color: number, w = 64): void {
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(x - w / 2 + 1, y - 8, w, 18, 3);
    g.fillStyle(color, 1).fillRoundedRect(x - w / 2, y - 9, w, 18, 3);
    g.lineStyle(1, 0xffe08a, 0.8).strokeRoundedRect(x - w / 2, y - 9, w, 18, 3);
    txt(this, x, y, label, 11, { serif: true, color: '#ffffff', strokeThickness: 2 });
  }

  /** Medallón redondo con borde dorado y un dibujo dentro. */
  private medallion(x: number, y: number, r: number, fill: number, onTap: () => void): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.45).fillCircle(2, 4, r + 3);
    g.fillStyle(0x6b4a1a, 1).fillCircle(0, 0, r + 3);
    g.fillStyle(0xd9a640, 1).fillCircle(0, 0, r + 1);
    g.fillStyle(fill, 1).fillCircle(0, 0, r - 3);
    c.add(g);
    c.setSize(r * 2 + 8, r * 2 + 8).setInteractive({ useHandCursor: true });
    c.on('pointerup', onTap);
    return c;
  }

  // ---------- Barra superior ----------

  private topBar(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(0x1c1820, 0x1c1820, 0x2a2430, 0x2a2430, 1).fillRect(0, 0, 540, 64);
    g.lineStyle(2, 0x6b5a3a, 1).lineBetween(0, 64, 540, 64);
    const p = progression.profile;
    // retrato con aro dorado
    g.fillStyle(0x000000, 0.5).fillCircle(41, 35, 29);
    g.fillStyle(0xb8862a, 1).fillCircle(39, 33, 28);
    g.fillStyle(0x22303a, 1).fillCircle(39, 33, 25);
    const port = this.fitImage('heroe_retrato', 39, 33, 50);
    port.setInteractive({ useHandCursor: true }).on('pointerup', () => this.heroInfo());
    txt(this, 76, 18, 'HÉROE', 17, { serif: true, origin: [0, 0.5], strokeThickness: 2 });
    this.levelText = txt(this, 76, 36, `LV. ${p.level}`, 12, { body: true, origin: [0, 0.5], color: '#cfc6d8', strokeThickness: 2 });
    this.xpBar = this.add.graphics();
    this.drawXp();
    // oro y gemas
    this.kit('ui_pildora', 248, 20, 104, 26, 110, 40, 0, 0, 26 / 103);
    resourceIcon(this, 'gold', 209, 20, 0.8);
    this.resTexts.push(txt(this, 226, 20, shortNum(p.gold), 15, { body: true, origin: [0, 0.5], strokeThickness: 2 }));
    this.kit('ui_pildora', 356, 20, 100, 26, 110, 40, 0, 0, 26 / 103);
    this.gemIcon(317, 20, 0.85);
    this.resTexts.push(txt(this, 334, 20, String(p.gems ?? 0), 15, { body: true, origin: [0, 0.5], strokeThickness: 2 }));
    // energía (solo visual)
    const e = this.add.graphics();
    e.fillStyle(0x0b0a0e, 0.85).fillRoundedRect(198, 38, 204, 16, 8);
    e.fillStyle(0xb8862a, 1).fillRoundedRect(212, 41, 187, 10, 5);
    e.fillStyle(0xffd24a, 1).fillRoundedRect(212, 41, 187, 5, { tl: 5, tr: 5, bl: 0, br: 0 });
    this.boltIcon(206, 46, 0.9);
    txt(this, 305, 46, '100/100', 11, { body: true, strokeThickness: 2 });
    // rango
    this.add.image(449, 0, 'ui_rango').setOrigin(0.5, 0).setScale(64 / 194);
    txt(this, 449, 20, 'RANGO', 9, { serif: true, color: '#cfd8ff', strokeThickness: 2 });
    txt(this, 449, 42, this.rank(), 26, { serif: true, color: '#ffffff', strokeThickness: 3 });
    // ajustes
    this.fitImage('ui_engranaje', 510, 32, 40);
    this.add.zone(510, 32, 46, 46).setInteractive({ useHandCursor: true }).on('pointerup', () => this.settings());
  }

  /** Rango del gremio según las salas limpiadas (solo visual por ahora). */
  private rank(): string {
    const n = progression.profile.roomsCleared.length;
    return ['E', 'D', 'C', 'B', 'A', 'S'][Math.min(5, n)];
  }

  private drawXp(): void {
    const p = progression.profile;
    this.xpBar.clear();
    this.xpBar.fillStyle(0x0b0a0e, 1).fillRoundedRect(76, 46, 96, 8, 4);
    this.xpBar.fillStyle(C.gold, 1).fillRoundedRect(77, 47, Math.max(4, 94 * Math.min(1, p.xp / xpToNext(p.level))), 6, 3);
    this.levelText.setText(`LV. ${p.level}`);
  }

  private refreshTop(): void {
    const p = progression.profile;
    const vals = [shortNum(p.gold), String(p.gems ?? 0)];
    this.resTexts.forEach((t, i) => t.setText(vals[i]));
    this.drawXp();
    this.drawMission();
  }

  // ---------- Columnas laterales ----------

  private leftColumn(): void {
    const soon = (what: string) => () => toast(this, `${what} llega en una próxima versión`, 470);
    // Oferta (visual)
    const of = this.medallion(64, 150, 32, 0x3a1410, soon('La tienda de ofertas'));
    const sw = this.add.graphics();
    sw.fillStyle(0xff7a1a, 0.55).fillCircle(0, 0, 22);
    sw.fillStyle(0xd8d8e0, 1).fillPoints([{ x: -14, y: 14 }, { x: 10, y: -12 }, { x: 14, y: -14 }, { x: 12, y: -10 }, { x: -12, y: 16 }], true);
    sw.fillStyle(0xb8862a, 1).fillRect(-16, 6, 12, 4).fillRect(-18, 12, 6, 6);
    of.add(sw);
    this.tag(64, 113, 'OFERTA', 0xb02020, 62);
    this.add.image(64, 189, 'ui_cinta').setDisplaySize(132, 36);
    const pk = txt(this, 64, 185, 'PACK INICIO -80%', 9, { serif: true, strokeThickness: 2 });
    if (pk.width > 96) pk.setScale(96 / pk.width);
    txt(this, 64, 212, '◷ 1d 12h', 10, { body: true, color: '#e8d6a8', strokeThickness: 2 });
    // Evento: Torre
    const ev = this.medallion(64, 270, 32, 0x2a1648, () => this.towerInfo());
    ev.add(this.props.image('torre', 'ic_torre', 0, 0, 66));
    this.tag(64, 234, 'EVENTO', 0x8a1e3a, 62);
    txt(this, 64, 314, 'TORRE OSCURA\nEVENTO', 11, { serif: true, strokeThickness: 2, align: 'center' });
    // Pase (visual)
    const pa = this.medallion(64, 392, 32, 0x1a2a5a, soon('El pase del gremio'));
    const sh = this.add.graphics();
    sh.fillStyle(0x9ad0ff, 0.9).fillTriangle(-26, -8, -8, -2, -10, 8).fillTriangle(26, -8, 8, -2, 10, 8);
    sh.fillStyle(0xd9a640, 1).fillPoints([{ x: 0, y: -16 }, { x: 13, y: -10 }, { x: 11, y: 6 }, { x: 0, y: 17 }, { x: -11, y: 6 }, { x: -13, y: -10 }], true);
    sh.fillStyle(0x2a5ab8, 1).fillPoints([{ x: 0, y: -12 }, { x: 9, y: -8 }, { x: 8, y: 4 }, { x: 0, y: 12 }, { x: -8, y: 4 }, { x: -9, y: -8 }], true);
    pa.add(sh);
    this.tag(64, 356, 'PASE', 0x8a6a1a, 50);
    txt(this, 64, 432, 'PASE GREMIO', 11, { serif: true, strokeThickness: 2 });
  }

  private rightColumn(): void {
    const sh = this.medallion(477, 150, 30, 0x1e3a3a, () => toast(this, 'La tienda llega en una próxima versión', 470));
    sh.add(this.props.image('tienda', 'nav_tienda', 0, 0, 58));
    this.tag(477, 114, 'TIENDA', 0x8a6a1a, 58);
    txt(this, 477, 190, 'OFERTAS', 11, { serif: true, strokeThickness: 2 });
    this.chest();
  }

  private chest(): void {
    this.chestUi.forEach((o) => o.destroy());
    this.chestUi = [];
    const x = 476, y = 252;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { this.chestUi.push(o); return o; };
    const left = progression.chestRemaining();
    if (left <= 0) {
      const glow = add(this.add.circle(x, y - 2, 44, 0x8fe8ff, 0.2).setBlendMode(Phaser.BlendModes.ADD));
      this.tweens.add({ targets: glow, alpha: 0.05, scale: 1.2, duration: 900, yoyo: true, repeat: -1 });
    }
    const img = add(this.props.image('cofre', 'obj_cofre', x, y, 92, 0));
    add(txt(this, x, y + 46, 'COFRE GRATIS', 12, { serif: true, strokeThickness: 2 }));
    if (left <= 0) {
      this.tweens.add({ targets: img, y: y - 5, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const b = add(this.add.container(x, y + 78));
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.45).fillRoundedRect(-55, -15, 112, 36, 6);
      g.fillStyle(0xb06a10, 1).fillRoundedRect(-56, -18, 112, 36, 6);
      g.fillStyle(0xf2b23a, 1).fillRoundedRect(-54, -16, 108, 32, 5);
      g.fillStyle(0xffd77a, 1).fillRoundedRect(-54, -16, 108, 14, { tl: 5, tr: 5, bl: 0, br: 0 });
      b.add([g, txt(this, 0, -7, '¡LISTO para abrir!', 9, { body: true, color: '#5a2a00', stroke: '#ffe08a', strokeThickness: 1 }), txt(this, 0, 7, 'RECLAMAR', 13, { serif: true, color: '#ffffff', stroke: '#6b3d08', strokeThickness: 3 })]);
      b.setSize(112, 36).setInteractive({ useHandCursor: true });
      b.on('pointerup', () => {
        const loot = progression.claimChest();
        if (loot) {
          toast(this, `+${loot.gold} oro, +${loot.essence} esencia y ${loot.fragments} fragmentos de ${CARDS[loot.card].name}`, 470);
          this.refreshTop();
          this.chest();
        }
      });
    } else {
      const hh = Math.floor(left / 3600000), mm = Math.floor((left % 3600000) / 60000);
      add(this.pill(x - 52, y + 64, 104, 22));
      add(txt(this, x, y + 75, `◷ Próximo: ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}h`, 10, { body: true, color: '#e8d6a8', strokeThickness: 2 }));
      this.chestTimer?.remove();
      this.chestTimer = this.time.delayedCall(Math.min(left + 200, 60000), () => this.chest());
    }
  }

  // ---------- Elena y la misión ----------

  private dialogue(): void {
    const cleared = progression.profile.roomsCleared;
    const line = cleared.includes('lava')
      ? 'Limpiaste las dos salas. La Torre Oscura abre pronto; mientras, puedes repetir misiones y mejorar tu mazo.'
      : cleared.includes('umbral')
        ? 'El Abismo de Lava despertó. Allá casi todo es fuego: lleva cartas de agua.'
        : '¡Saludos, aventurero! El Umbral de Piedra está lleno de criaturas de bruma. ¿Te atreves a limpiarlo?';
    const x = 118, y = 572, w = 304, h = 78;
    const sh = this.add.graphics();
    sh.fillStyle(0x000000, 0.4).fillRoundedRect(x + 3, y + 5, w, h, 8);
    this.kit('ui_panel', x + w / 2, y + h / 2, w, h, 56, 56, 56, 56, 0.42).setAlpha(0.97);
    this.add.image(271, y, 'ui_placa_nombre').setDisplaySize(176, 28);
    txt(this, 271, y + 1, 'RECEPCIONISTA - ELENA', 10, { serif: true, color: '#ffe08a', strokeThickness: 2 });
    this.lineIdx = 0;
    this.lines = [line, ...TIPS];
    this.lineText = txt(this, 270, y + 42, line, 12.5, { body: true, wrap: 284, bold: false, strokeThickness: 2 });
    const hint = txt(this, 410, y + 68, '▶', 9, { color: '#ffe08a' });
    this.tweens.add({ targets: hint, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
    this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true }).on('pointerup', () => this.nextLine());
  }

  private nextLine(): void {
    this.lineIdx = (this.lineIdx + 1) % this.lines.length;
    this.lineText.setText(this.lines[this.lineIdx]);
    this.talk();
  }

  private unlockedMissions(): string[] {
    return LEVEL_ORDER.filter((id) => LobbyAndModeRouter.isUnlocked(id));
  }

  private drawMission(): void {
    this.mission.forEach((o) => o.destroy());
    this.mission = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { this.mission.push(o); return o; };
    const lv = LEVELS[this.missionId];
    const r = REWARD_TABLES[lv.rewardTable];
    const done = progression.profile.roomsCleared.includes(lv.id);
    const x = 92, y = 662, w = 358, h = 104;
    const sh = add(this.add.graphics());
    sh.fillStyle(0x000000, 0.4).fillRoundedRect(x + 4, y + 6, w, h, 6);
    add(this.kit('ui_pergamino', x + w / 2, y + h / 2, w + 8, h + 14, 40, 40, 60, 60, 0.36));
    const ink = { color: '#2e1c0e', stroke: '#efe2c0', strokeThickness: 0 };
    const title = add(txt(this, 271, y + 18, `MISIÓN DE GREMIO: ${lv.name.toUpperCase()} - ${lv.subtitle.toUpperCase()}`, 11.5, { serif: true, ...ink }));
    if (title.width > w - 24) title.setScale((w - 24) / title.width);
    add(txt(this, 271, y + 36, `Objetivo: ${lv.objective}${done ? '  (completada)' : ''}`, 10.5, { body: true, wrap: 330, ...ink, color: '#4a3420' }));
    const ry = y + 74;
    add(resourceIcon(this, 'gold', 130, ry, 1.1));
    add(txt(this, 150, ry, `${shortNum(r.gold)}\nOro`, 11.5, { origin: [0, 0.5], align: 'left', body: true, ...ink }));
    add(resourceIcon(this, 'essence', 240, ry, 1.1));
    add(txt(this, 258, ry, `${r.essence}x\nEsencia`, 11.5, { origin: [0, 0.5], align: 'left', body: true, ...ink }));
    const card = r.cards[0];
    add(this.add.image(345, ry, CARDS[card.id].texture).setDisplaySize(26, 34));
    add(txt(this, 363, ry, `+${card.fragments}\n${CARDS[card.id].short}`, 11.5, { origin: [0, 0.5], align: 'left', body: true, ...ink }));
    const list = this.unlockedMissions();
    if (list.length > 1) {
      const i = list.indexOf(this.missionId);
      const step = (d: number) => { this.missionId = list[(i + d + list.length) % list.length]; this.drawMission(); };
      add(button(this, 76, y + h / 2, 26, 44, '‹', () => step(-1), 'dark', 18));
      add(button(this, 466, y + h / 2, 26, 44, '›', () => step(1), 'dark', 18));
    }
  }

  private actions(): void {
    // Botón dorado ornamentado (puntas de diamante a los lados)
    const c = this.add.container(270, 818);
    const W = 240, H = 60;
    const g = this.kit('ui_boton_oro', 0, 0, W + 36, H + 8, 80, 80, 0, 0, (H + 8) / 127);
    const draw = (pressed: boolean) => { g.setY(pressed ? 2 : 0); g.setTint(pressed ? 0xdddddd : 0xffffff); };
    const t1 = txt(this, 0, -7, 'INICIAR MISIÓN', 20, { serif: true, color: '#fff8e6', stroke: '#6b3d08', strokeThickness: 4 });
    const t2 = txt(this, 0, 16, 'VER DETALLES', 10, { serif: true, color: '#fff0c8', stroke: '#6b3d08', strokeThickness: 2 });
    c.add([g, t1, t2]);
    c.setSize(W + 32, H).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => draw(true));
    c.on('pointerout', () => draw(false));
    c.on('pointerup', () => {
      draw(false);
      if (progression.profile.deck.length !== 5) { this.scene.start('Prep', { levelId: this.missionId }); return; }
      this.cameras.main.fadeOut(250, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => LobbyAndModeRouter.startLevel(this, this.missionId));
    });
    this.tweens.add({ targets: c, scale: 1.03, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Preparar mazo: botón de piedra oscura con ícono
    const p = this.add.container(466, 818);
    const pg = this.kit('ui_boton_piedra', 0, 0, 120, 46, 40, 40, 0, 0, 46 / 104);
    p.add([pg, this.fitImage('nav_mazo', -36, 0, 28), txt(this, 12, 0, 'PREPARAR\nMAZO', 11, { serif: true, strokeThickness: 2 })]);
    p.setSize(116, 44).setInteractive({ useHandCursor: true }).on('pointerup', () => this.scene.start('Prep', { levelId: this.missionId }));
  }

  private navBar(): void {
    const g = this.add.graphics();
    g.fillStyle(0x15131a, 1).fillRect(0, 880, 540, 80);
    g.lineStyle(2, 0x6b5a3a, 1).lineBetween(0, 880, 540, 880);
    const items = ['MAZO', 'HÉROE', 'GREMIO', 'TORRE', 'TIENDA'];
    const keys = ['nav_mazo', 'nav_heroe', 'nav_gremio', 'ic_torre', 'nav_tienda'];
    items.forEach((label, i) => {
      const x = 54 + i * 108;
      const active = i === 2;
      g.fillStyle(active ? 0x3a3044 : 0x221e28, 1).fillRect(x - 52, 884, 104, 76);
      g.lineStyle(1, 0x4a3f52, 1).strokeRect(x - 52, 884, 104, 76);
      if (active) {
        g.lineStyle(3, C.gold, 1).lineBetween(x - 50, 885, x + 50, 885);
        g.fillStyle(C.gold, 1).fillTriangle(x - 6, 884, x + 6, 884, x, 876);
      }
      this.fitImage(keys[i], x, 911, active ? 40 : 36);
      txt(this, x, 943, label, active ? 13 : 12, { serif: true, color: active ? '#ffe08a' : '#cfc6d8', strokeThickness: 2 });
      const z = this.add.zone(x, 920, 108, 76).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        if (i === 0) this.scene.start('Prep', { levelId: this.missionId });
        else if (i === 1) this.heroInfo();
        else if (i === 3) this.towerInfo();
        else if (i === 4) toast(this, 'La tienda llega en una próxima versión', 840);
      });
    });
  }

  // ---------- Ajustes y modo calco ----------

  private settings(): void {
    const c = modal(this, 'AJUSTES', 170, 640);
    const st = settings.get();
    const reopen = () => { c.close(); this.settings(); };
    const flip = (key: 'sound' | 'music' | 'vibration' | 'fps') => () => { settings.toggle(key); reopen(); };
    const onOff = (v: boolean) => (v ? 'SÍ' : 'NO');
    c.add(txt(this, 270, 222, 'Sonido y vibración', 14, { serif: true, color: '#ffe08a' }));
    c.add(button(this, 162, 266, 190, 44, `SONIDO: ${onOff(st.sound)}`, flip('sound'), 'dark', 14));
    c.add(button(this, 378, 266, 190, 44, `MÚSICA: ${onOff(st.music)}`, flip('music'), 'dark', 14));
    c.add(button(this, 270, 320, 260, 44, `VIBRACIÓN: ${onOff(st.vibration)}`, flip('vibration'), 'dark', 14));
    c.add(txt(this, 270, 352, 'La vibración solo funciona en Android; Safari de iPhone no la permite.', 11, { body: true, color: '#9a90a8', wrap: 420 }));
    c.add(txt(this, 270, 392, 'Medición', 14, { serif: true, color: '#ffe08a' }));
    c.add(button(this, 270, 436, 260, 44, `MEDIDOR FPS: ${onOff(st.fps)}`, flip('fps'), 'dark', 14));
    c.add(txt(this, 270, 474, runLog.summary(), 11.5, { body: true, wrap: 430 }));
    c.add(button(this, 270, 516, 260, 44, 'EXPORTAR REGISTRO', () => { void runLog.export().then((m) => toast(this, m, 600)); }, 'purple', 14));
    c.add(txt(this, 270, 562, 'Comparar con la maqueta', 14, { serif: true, color: '#ffe08a' }));
    const label = !this.tracing ? 'CALCO: APAGADO' : this.tracing.alpha < 0.6 ? 'CALCO: 50%' : 'CALCO: 85%';
    c.add(button(this, 270, 606, 260, 44, label, () => { this.cycleTracing(); reopen(); }, 'purple', 14));
    c.add(txt(this, 270, 652, `Pantalla a ${DPR}x · versión de prueba`, 11, { body: true, color: '#9a90a8' }));
    c.add(button(this, 162, 700, 200, 40, 'REINICIAR PROGRESO', () => { progression.reset(); c.close(); this.scene.restart(); }, 'dark', 12));
    c.add(button(this, 378, 700, 200, 40, 'BORRAR REGISTRO', () => { runLog.clear(); reopen(); }, 'dark', 12));
    c.add(button(this, 270, 752, 260, 40, tutorialDone() ? 'REPETIR TUTORIAL' : 'TUTORIAL: PENDIENTE', () => { setTutorialDone(false); toast(this, 'El tutorial sale en tu próxima partida del Umbral', 600); reopen(); }, 'dark', 13));
  }

  private cycleTracing(): void {
    if (!this.tracing) {
      this.tracing = this.add.image(0, 0, 'maqueta_gremio').setOrigin(0, 0).setDisplaySize(540, 960).setDepth(150).setAlpha(0.5);
    } else if (this.tracing.alpha < 0.6) {
      this.tracing.setAlpha(0.85);
    } else {
      this.tracing.destroy();
      this.tracing = undefined;
    }
  }

  private towerInfo(): void {
    const c = modal(this, 'TORRE OSCURA', 150, 640);
    c.add(this.fitImage('ic_torre', 270, 240, 120));
    c.add(txt(this, 270, 322, 'Cuatro pisos de criaturas de bruma y fuego mezcladas. Cada piso pega más fuerte y termina con un guardián.', 14, { body: true, wrap: 420 }));
    TOWER.floors.forEach((f, i) => {
      const y = 400 + i * 86;
      const unlocked = LobbyAndModeRouter.isTowerFloorUnlocked(f.n);
      const cleared = progression.profile.roomsCleared.includes(f.levelId);
      const lv = LEVELS[f.levelId];
      c.add(panel(this, 50, y - 34, 440, 72, cleared ? 0x1f2a22 : 0x2a2233, unlocked ? 0x8a5ad0 : 0x4a4452));
      c.add(txt(this, 70, y - 14, `PISO ${f.n} · ${f.name.toUpperCase()}`, 15, { origin: [0, 0.5], color: unlocked ? '#e0c8ff' : '#8a8494' }));
      const info = cleared ? 'Superado · se puede repetir' : unlocked ? `Enemigos +${Math.round((lv.scaling!.hp - 1) * 100)} % de vida` : `Supera el piso ${f.n - 1} para abrirlo`;
      c.add(txt(this, 70, y + 12, info, 12, { origin: [0, 0.5], body: true, color: cleared ? '#9be38f' : '#cfc6d8' }));
      if (unlocked) {
        c.add(button(this, 420, y, 110, 44, cleared ? 'REPETIR' : 'SUBIR', () => {
          c.close();
          this.cameras.main.fadeOut(250, 0, 0, 0);
          this.cameras.main.once('camerafadeoutcomplete', () => LobbyAndModeRouter.startTower(this, f.n));
        }, cleared ? 'dark' : 'purple', 15));
      }
    });
    c.add(txt(this, 270, 760, 'Juegas con tu mazo actual. Cámbialo en PREPARAR MAZO.', 12, { body: true, color: '#ffe08a' }));
  }

  private alchemist(): void {
    const c = modal(this, 'ALQUIMISTA', 220, 440, () => this.refreshTop());
    c.add(txt(this, 270, 266, 'Bendiciones para tu próxima batalla', 15, { body: true, color: '#e8d6a8' }));
    BLESSINGS.forEach((b, i) => {
      const y = 330 + i * 140;
      c.add(panel(this, 46, y - 40, 448, 120, 0x1a1520, 0x7a5a2c));
      c.add(resourceIcon(this, b.cost.essence ? 'essence' : 'gold', 80, y, 1.3));
      c.add(txt(this, 108, y - 18, b.name, 19, { origin: [0, 0.5], color: '#d8a0ff' }));
      c.add(txt(this, 108, y + 14, b.desc, 13, { body: true, origin: [0, 0.5], wrap: 220, align: 'left' }));
      const active = progression.profile.pendingBlessings.includes(b.id);
      const price = b.cost.essence ? `${b.cost.essence} ESENCIA` : `${b.cost.gold} ORO`;
      const btn = button(this, 418, y, 130, 46, active ? 'ACTIVA' : price, () => {
        const err = progression.buyBlessing(b.id);
        if (err) toast(this, err, 640);
        else { toast(this, `${b.name} lista para la próxima batalla`, 640); c.close(); this.alchemist(); this.refreshTop(); }
      }, active ? 'dark' : 'purple', 14);
      c.add(btn);
    });
  }

  private contracts(): void {
    const c = modal(this, 'CONTRATOS', 200, 500, () => this.refreshTop());
    c.add(txt(this, 270, 246, 'Encargos que avanzan mientras juegas', 15, { body: true, color: '#e8d6a8' }));
    CONTRACTS.forEach((k, i) => {
      const y = 316 + i * 122;
      const pr = progression.contractProgress(k.id);
      c.add(panel(this, 46, y - 44, 448, 108, 0x1a1520, 0x7a5a2c));
      c.add(txt(this, 66, y - 20, k.name, 15, { origin: [0, 0.5], wrap: 280, align: 'left' }));
      const g = this.add.graphics();
      g.fillStyle(0x0d0b10, 1).fillRoundedRect(66, y + 8, 250, 14, 6);
      g.fillStyle(pr.done ? 0x5bd45b : C.purple, 1).fillRoundedRect(68, y + 10, 246 * (pr.value / pr.goal), 10, 5);
      c.add(g);
      c.add(txt(this, 66, y + 40, `${pr.value}/${pr.goal}  ·  Premio: ${k.reward.gold} oro y ${k.reward.essence} esencia`, 12, { body: true, origin: [0, 0.5], color: '#cfc6d8' }));
      const label = pr.claimed ? 'COBRADO' : pr.done ? 'COBRAR' : 'EN CURSO';
      c.add(button(this, 420, y + 2, 120, 44, label, () => {
        if (progression.claimContract(k.id)) { toast(this, '¡Contrato cobrado!', 700); c.close(); this.contracts(); this.refreshTop(); }
        else toast(this, pr.claimed ? 'Ya lo cobraste' : 'Aún no está completo', 700);
      }, pr.done && !pr.claimed ? 'green' : 'dark', 14));
    });
  }

  private heroInfo(): void {
    const c = modal(this, 'HÉROE', 230, 480);
    const p = progression.profile;
    c.add(this.fitImage('heroe_frente', 130, 380, 190));
    c.add(txt(this, 220, 320, 'Arquera del Umbral', 20, { origin: [0, 0.5] }));
    c.add(txt(this, 220, 356, `Nivel ${p.level}  ·  XP ${p.xp}/${xpToNext(p.level)}`, 14, { body: true, origin: [0, 0.5] }));
    c.add(txt(this, 220, 400, 'Dispara sola al quedarse quieta y gana cadencia mientras no se mueve.', 13, { body: true, origin: [0, 0.5], wrap: 260, align: 'left' }));
    const s = p.stats;
    c.add(txt(this, 270, 490, `Batallas ${s.battles ?? 0}  ·  Victorias ${s.wins ?? 0}  ·  Ratas ${s.kill_rata ?? 0}  ·  Impactos ${s.wall_slams ?? 0}`, 13, { body: true, color: '#cfc6d8' }));
    c.add(txt(this, 270, 530, 'Equipo y talentos llegan en una próxima versión.', 13, { body: true, color: '#ffe08a' }));
    c.add(button(this, 160, 610, 200, 40, 'MEJORAR CARTAS', () => { c.close(); openDeckPanel(this, () => this.refreshTop()); }, 'purple', 13));
    c.add(button(this, 390, 610, 200, 40, 'CONTRATOS', () => { c.close(); this.contracts(); }, 'dark', 13));
    c.add(button(this, 160, 660, 200, 40, 'ALQUIMISTA', () => { c.close(); this.alchemist(); }, 'dark', 13));
    c.add(txt(this, 390, 660, 'Reiniciar: en Ajustes', 11, { body: true, color: '#9a90a8' }));
  }
}
