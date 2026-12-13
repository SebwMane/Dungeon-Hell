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
import { GuildView3D } from './three/GuildView3D';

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
// ofertas y pase son solo visuales por ahora. La sala de fondo es 3D (GuildView3D).
export class GuildScene extends Phaser.Scene {
  private resTexts: Phaser.GameObjects.Text[] = [];
  private levelText!: Phaser.GameObjects.Text;
  private xpBar!: Phaser.GameObjects.Graphics;
  private missionId = 'umbral';
  private mission: Phaser.GameObjects.GameObject[] = [];
  private chestUi: Phaser.GameObjects.GameObject[] = [];
  private chestTimer?: Phaser.Time.TimerEvent;
  private view: GuildView3D | null = null;
  private lineText!: Phaser.GameObjects.Text;
  private lineIdx = 0;
  private lines: string[] = [];
  private tracing?: Phaser.GameObjects.Image;

  constructor() {
    super('Guild');
  }

  create(): void {
    hiDpi(this);
    this.resTexts = [];
    this.mission = [];
    this.chestUi = [];
    this.tracing = undefined;
    this.missionId = LobbyAndModeRouter.nextRoom().id;
    this.cameras.main.fadeIn(300, 0, 0, 0);
    // Sala 3D detrás de la interfaz; sin WebGL queda un fondo liso.
    this.view = GuildView3D.create();
    if (this.view) {
      const view = this.view;
      this.events.once('shutdown', () => { view.destroy(); if (this.view === view) this.view = null; });
      const z = this.add.zone(320, 400, 200, 260).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => this.nextLine());
    } else {
      this.cameras.main.setBackgroundColor('#1a1218');
    }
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

  update(time: number): void {
    if (!this.view) return;
    this.view.syncRect(this.game.canvas.getBoundingClientRect());
    this.view.render(time / 1000);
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
    this.pill(198, 8, 100, 24);
    resourceIcon(this, 'gold', 210, 20, 0.85);
    this.resTexts.push(txt(this, 226, 20, shortNum(p.gold), 15, { body: true, origin: [0, 0.5], strokeThickness: 2 }));
    this.pill(306, 8, 96, 24);
    this.gemIcon(320, 20, 0.95);
    this.resTexts.push(txt(this, 336, 20, String(p.gems ?? 0), 15, { body: true, origin: [0, 0.5], strokeThickness: 2 }));
    // energía (solo visual)
    const e = this.add.graphics();
    e.fillStyle(0x0b0a0e, 0.85).fillRoundedRect(198, 38, 204, 16, 8);
    e.fillStyle(0xb8862a, 1).fillRoundedRect(212, 41, 187, 10, 5);
    e.fillStyle(0xffd24a, 1).fillRoundedRect(212, 41, 187, 5, { tl: 5, tr: 5, bl: 0, br: 0 });
    this.boltIcon(206, 46, 0.9);
    txt(this, 305, 46, '100/100', 11, { body: true, strokeThickness: 2 });
    // rango
    const r = this.add.graphics();
    r.fillStyle(0x000000, 0.45).fillPoints([{ x: 422, y: 0 }, { x: 480, y: 0 }, { x: 480, y: 66 }, { x: 451, y: 80 }, { x: 422, y: 66 }], true);
    r.fillStyle(0x1f3a6a, 1).fillPoints([{ x: 420, y: 0 }, { x: 478, y: 0 }, { x: 478, y: 63 }, { x: 449, y: 77 }, { x: 420, y: 63 }], true);
    r.lineStyle(2, 0xc9a24a, 1).strokePoints([{ x: 420, y: 0 }, { x: 478, y: 0 }, { x: 478, y: 63 }, { x: 449, y: 77 }, { x: 420, y: 63 }], true);
    txt(this, 449, 14, 'RANGO', 10, { serif: true, color: '#cfd8ff', strokeThickness: 2 });
    txt(this, 449, 40, this.rank(), 28, { serif: true, color: '#ffffff', strokeThickness: 3 });
    // ajustes
    const gear = this.add.graphics({ x: 510, y: 32 });
    gear.fillStyle(0x9a9aa8, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      gear.fillCircle(Math.cos(a) * 11, Math.sin(a) * 11, 4);
    }
    gear.fillCircle(0, 0, 11).fillStyle(0x1c1820, 1).fillCircle(0, 0, 5);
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
    const rib = this.add.graphics();
    rib.fillStyle(0x8a1818, 1).fillPoints([{ x: 4, y: 178 }, { x: 124, y: 178 }, { x: 118, y: 187 }, { x: 124, y: 196 }, { x: 4, y: 196 }, { x: 10, y: 187 }], true);
    const pk = txt(this, 64, 187, 'PACK INICIO -80%', 9, { serif: true, strokeThickness: 2 });
    if (pk.width > 108) pk.setScale(108 / pk.width);
    txt(this, 64, 205, '◷ 1d 12h', 10, { body: true, color: '#e8d6a8', strokeThickness: 2 });
    // Evento: Torre
    const ev = this.medallion(64, 270, 32, 0x2a1648, () => this.towerInfo());
    ev.add(this.fitImage('ic_torre', 0, 0, 66));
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
    sh.add(this.fitImage('nav_tienda', 0, 0, 58));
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
    const img = add(this.fitImage('obj_cofre', x, y, 92));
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
    const g = this.add.graphics();
    const x = 118, y = 572, w = 304, h = 78;
    g.fillStyle(0x000000, 0.45).fillRoundedRect(x + 2, y + 4, w, h, 8);
    g.fillStyle(0x16141c, 0.95).fillRoundedRect(x, y, w, h, 8);
    g.lineStyle(2, 0x8a6a3a, 1).strokeRoundedRect(x, y, w, h, 8);
    g.fillStyle(0x16141c, 0.95).fillTriangle(290, y + 1, 306, y + 1, 300, y - 9);
    g.fillStyle(0x2a2430, 1).fillRoundedRect(196, y - 10, 150, 20, 4);
    g.lineStyle(1.5, 0xc9a24a, 1).strokeRoundedRect(196, y - 10, 150, 20, 4);
    txt(this, 271, y, 'RECEPCIONISTA - ELENA', 10, { serif: true, color: '#ffe08a', strokeThickness: 2 });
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
    this.view?.talk();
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
    const g = add(this.add.graphics());
    g.fillStyle(0x000000, 0.45).fillRoundedRect(x + 3, y + 5, w, h, 4);
    g.fillStyle(0xcdb88a, 1).fillRoundedRect(x - 2, y - 2, w + 4, h + 4, 5);
    g.fillStyle(0xefe2c0, 1).fillRoundedRect(x + 2, y + 2, w - 4, h - 4, 3);
    g.lineStyle(1.5, 0x8a6a3a, 0.8).strokeRoundedRect(x + 5, y + 5, w - 10, h - 10, 2);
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
    const g = this.add.graphics();
    const W = 240, H = 60;
    const shape = (dx: number, dy: number, w: number, h: number) => [
      { x: -w / 2 + dx, y: -h / 2 + dy }, { x: w / 2 + dx, y: -h / 2 + dy }, { x: w / 2 + 16 + dx, y: dy }, { x: w / 2 + dx, y: h / 2 + dy },
      { x: -w / 2 + dx, y: h / 2 + dy }, { x: -w / 2 - 16 + dx, y: dy },
    ];
    const draw = (pressed: boolean) => {
      const o = pressed ? 2 : 0;
      g.clear();
      g.fillStyle(0x000000, 0.5).fillPoints(shape(2, 6, W, H), true);
      g.fillStyle(0x5a3a0a, 1).fillPoints(shape(0, o, W + 6, H + 6), true);
      g.fillStyle(0xe0a21e, 1).fillPoints(shape(0, o, W, H), true);
      g.fillStyle(0xffd35a, 1).fillRect(-W / 2, -H / 2 + o, W, H * 0.45);
      g.fillStyle(0xffffff, 0.25).fillRect(-W / 2 + 8, -H / 2 + 4 + o, W - 16, 8);
      g.lineStyle(2, 0xfff0b0, 0.9).strokePoints(shape(0, o, W - 8, H - 8), true);
    };
    draw(false);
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
    const pg = this.add.graphics();
    pg.fillStyle(0x000000, 0.5).fillRoundedRect(-56, -19, 116, 44, 6);
    pg.fillStyle(0x6b6a78, 1).fillRoundedRect(-58, -22, 116, 44, 6);
    pg.fillStyle(0x2a2a36, 1).fillRoundedRect(-55, -19, 110, 38, 5);
    pg.fillStyle(0x3a3a48, 1).fillRoundedRect(-55, -19, 110, 16, { tl: 5, tr: 5, bl: 0, br: 0 });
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
    const c = modal(this, 'AJUSTES', 300, 300);
    c.add(txt(this, 270, 360, 'Modo calco: muestra tu maqueta encima para comparar.', 13, { body: true, wrap: 420 }));
    const label = () => (!this.tracing ? 'CALCO: APAGADO' : this.tracing.alpha < 0.6 ? 'CALCO: 50%' : 'CALCO: 85%');
    const b = button(this, 270, 420, 260, 50, label(), () => {
      this.cycleTracing();
      c.close();
      this.settings();
    }, 'purple', 16);
    c.add(b);
    c.add(txt(this, 270, 480, `Pantalla a ${DPR}x · versión de prueba`, 11, { body: true, color: '#9a90a8' }));
    c.add(button(this, 270, 540, 200, 40, 'REINICIAR PROGRESO', () => { progression.reset(); c.close(); this.scene.restart(); }, 'dark', 13));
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
    const c = modal(this, 'TORRE DEL CAOS', 210, 470);
    c.add(this.fitImage('ic_torre', 270, 330, 170));
    c.add(txt(this, 270, 440, 'Sube pisos cada vez más difíciles, empuja enemigos al vacío y gana recompensas.', 14, { body: true, wrap: 420 }));
    TOWER.floors.forEach((f, i) => c.add(txt(this, 270, 488 + i * 24, `Piso ${f.n}: ${f.name}`, 14, { color: '#c9a3ff' })));
    c.add(txt(this, 270, 610, 'Llega en una próxima versión. Por ahora, juega las misiones del Gremio.', 13, { body: true, color: '#ffe08a', wrap: 420 }));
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
