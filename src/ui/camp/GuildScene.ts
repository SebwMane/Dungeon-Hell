import Phaser from 'phaser';
import { audio } from '../shared/audio';
import { hiDpi } from '../shared/hidpi';
import { BLESSINGS, CONTRACTS } from '../../data/camp';
import { CARDS } from '../../data/cards';
import { ELEMENTS } from '../../data/elements';
import { LEVELS, LEVEL_ORDER } from '../../data/levels';
import { REWARD_TABLES } from '../../data/rewards';
import { TOWER } from '../../data/tower';
import { LobbyAndModeRouter } from '../../meta/camp/LobbyAndModeRouter';
import { progression, xpToNext } from '../../meta/progression/RewardAndProgressionService';
import { modal } from '../shared/Modal';
import { C, button, panel, resourceIcon, shortNum, toast, txt } from '../shared/theme';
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

// Lobby del Gremio: sala 3D con Elena, misión del día, estaciones y acceso a la incursión.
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

  constructor() {
    super('Guild');
  }

  create(): void {
    hiDpi(this);
    this.resTexts = [];
    this.mission = [];
    this.chestUi = [];
    this.missionId = LobbyAndModeRouter.nextRoom().id;
    this.cameras.main.fadeIn(300, 0, 0, 0);
    // Sala 3D detrás de la interfaz; sin WebGL queda un fondo liso.
    this.view = GuildView3D.create();
    if (this.view) {
      const view = this.view;
      this.events.once('shutdown', () => { view.destroy(); if (this.view === view) this.view = null; });
      const v = this.add.graphics();
      v.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.5, 0.5, 0, 0).fillRect(0, 80, 540, 90);
      // tocar a Elena: siguiente consejo
      const z = this.add.zone(300, 330, 230, 260).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => this.nextLine());
    } else {
      this.cameras.main.setBackgroundColor('#1a1218');
    }
    this.topBar();
    this.sideStations();
    this.chest();
    this.dialogue();
    this.drawMission();
    this.actions();
    this.navBar();
  }

  // ---------- Barra superior ----------

  private topBar(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(0x1a1520, 0x1a1520, 0x241d2c, 0x241d2c, 1).fillRect(0, 0, 540, 80);
    g.lineStyle(2, C.panelEdge, 1).lineBetween(0, 80, 540, 80);
    const p = progression.profile;
    panel(this, 8, 10, 172, 60, 0x22303a, 0xc98d28);
    this.fitImage('heroe_retrato', 40, 40, 46);
    txt(this, 72, 24, 'HÉROE', 15, { origin: [0, 0.5] });
    this.levelText = txt(this, 132, 24, `NV ${p.level}`, 13, { origin: [0, 0.5], color: '#ffe08a' });
    this.xpBar = this.add.graphics();
    this.drawXp();
    const items: [Parameters<typeof resourceIcon>[1], () => string][] = [
      ['gold', () => shortNum(progression.profile.gold)],
      ['essence', () => String(progression.profile.essence)],
      ['key', () => String(progression.profile.keys)],
    ];
    items.forEach(([k, val], i) => {
      const x = 196 + i * 112;
      const b = this.add.graphics();
      b.fillStyle(0x0d0b10, 0.75).fillRoundedRect(x - 4, 22, 104, 36, 14);
      resourceIcon(this, k, x + 13, 40, 0.95);
      this.resTexts.push(txt(this, x + 32, 40, val(), 16, { origin: [0, 0.5] }));
    });
  }

  private drawXp(): void {
    const p = progression.profile;
    this.xpBar.clear();
    this.xpBar.fillStyle(0x0d0b10, 1).fillRoundedRect(72, 44, 100, 12, 5);
    this.xpBar.fillStyle(C.gold, 1).fillRoundedRect(74, 46, 96 * Math.min(1, p.xp / xpToNext(p.level)), 8, 4);
    this.levelText.setText(`NV ${p.level}`);
  }

  private refreshTop(): void {
    const p = progression.profile;
    const vals = [shortNum(p.gold), String(p.essence), String(p.keys)];
    this.resTexts.forEach((t, i) => t.setText(vals[i]));
    this.drawXp();
    this.drawMission();
  }

  // ---------- Estaciones laterales ----------

  private roundIcon(x: number, y: number, label: string, tag: string, tagColor: number, draw: (c: Phaser.GameObjects.Container) => void, onTap: () => void, badge = false): void {
    const c = this.add.container(x, y);
    draw(c);
    const tg = this.add.graphics();
    tg.fillStyle(tagColor, 1).fillRoundedRect(-36, -52, 72, 18, 5);
    c.add([tg, txt(this, 0, -43, tag, 11)]);
    c.add(txt(this, 0, 50, label, 12, { wrap: 110 }));
    if (badge) c.add(this.add.circle(30, -26, 8, 0xd8413a).setStrokeStyle(2, 0xffffff));
    c.setSize(84, 110).setInteractive({ useHandCursor: true });
    c.on('pointerup', onTap);
  }

  private sideStations(): void {
    const contractReady = CONTRACTS.some((k) => {
      const pr = progression.contractProgress(k.id);
      return pr.done && !pr.claimed;
    });
    this.roundIcon(52, 164, 'TORRE DEL CAOS', 'EVENTO', 0x6a2fb2, (c) => {
      c.add(this.fitImage('ic_torre', 0, 0, 82));
    }, () => this.towerInfo());
    this.roundIcon(52, 296, 'CONTRATOS', 'ENCARGOS', 0x7a5a2c, (c) => {
      c.add(this.fitImage('ic_contratos', 0, 0, 82));
    }, () => this.contracts(), contractReady);
    this.roundIcon(52, 428, 'ALQUIMISTA', 'BENDICIÓN', 0x2b8d2f, (c) => {
      c.add(this.fitImage('ic_alquimista', 0, 0, 82));
    }, () => this.alchemist(), progression.profile.pendingBlessings.length > 0);
  }

  private chest(): void {
    this.chestUi.forEach((o) => o.destroy());
    this.chestUi = [];
    const x = 470, y = 170;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { this.chestUi.push(o); return o; };
    const left = progression.chestRemaining();
    if (left <= 0) add(this.add.circle(x, y - 4, 50, 0xffd060, 0.18).setBlendMode(Phaser.BlendModes.ADD));
    const img = add(this.fitImage('obj_cofre', x, y, 108));
    add(txt(this, x, y + 46, 'COFRE GRATIS', 13));
    if (left <= 0) {
      this.tweens.add({ targets: img, y: y - 6, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      add(button(this, x, y + 78, 120, 36, 'RECLAMAR', () => {
        const loot = progression.claimChest();
        if (loot) audio.play('coin');
        if (loot) {
          toast(this, `+${loot.gold} oro, +${loot.essence} esencia y ${loot.fragments} fragmentos de ${CARDS[loot.card].name}`, 300);
          this.refreshTop();
          this.chest();
        }
      }, 'gold', 15));
    } else {
      const hh = Math.floor(left / 3600000), mm = Math.floor((left % 3600000) / 60000);
      add(txt(this, x, y + 74, `Próximo: ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}h`, 12, { body: true, color: '#e8d6a8' }));
      this.chestTimer?.remove();
      this.chestTimer = this.time.delayedCall(Math.min(left + 200, 60000), () => this.chest());
    }
  }

  // ---------- Elena y la misión ----------

  private dialogue(): void {
    const cleared = progression.profile.roomsCleared;
    const line = cleared.includes('lava')
      ? 'Limpiaste las dos salas. La Torre del Caos abre pronto; mientras, puedes repetir misiones y mejorar tu mazo.'
      : cleared.includes('umbral')
        ? 'El Abismo de Lava despertó. Allá casi todo es fuego: lleva cartas de agua.'
        : '¡Saludos, aventurero! El Umbral de Piedra está lleno de criaturas de bruma. ¿Te atreves a limpiarlo?';
    panel(this, 112, 560, 404, 92, 0x1a1520, 0x7a5a2c, 0.94);
    const g = this.add.graphics();
    g.fillStyle(0x2a2036, 1).fillRoundedRect(210, 547, 210, 24, 8).lineStyle(2, C.gold, 1).strokeRoundedRect(210, 547, 210, 24, 8);
    txt(this, 315, 559, 'RECEPCIONISTA · ELENA', 12, { color: '#ffe08a' });
    this.lineIdx = 0;
    this.lines = [line, ...TIPS];
    this.lineText = txt(this, 314, 612, line, 14, { body: true, wrap: 380, bold: false });
    const hint = txt(this, 500, 640, '▶', 11, { color: '#ffe08a' });
    this.tweens.add({ targets: hint, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
    const z = this.add.zone(314, 606, 404, 92).setInteractive({ useHandCursor: true });
    z.on('pointerup', () => this.nextLine());
  }

  private lines: string[] = [];

  private nextLine(): void {
    this.lineIdx = (this.lineIdx + 1) % this.lines.length;
    this.lineText.setText(this.lines[this.lineIdx]);
    this.view?.talk();
  }

  update(time: number): void {
    if (!this.view) return;
    this.view.syncRect(this.game.canvas.getBoundingClientRect());
    this.view.render(time / 1000);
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
    const g = add(this.add.graphics());
    g.fillStyle(0x000000, 0.4).fillRoundedRect(44, 670, 460, 128, 10);
    g.fillStyle(0xeadbb4, 1).fillRoundedRect(40, 664, 460, 128, 10);
    g.lineStyle(3, 0x8a6a3a, 1).strokeRoundedRect(40, 664, 460, 128, 10);
    add(txt(this, 270, 684, `MISIÓN: ${lv.name.toUpperCase()} · ${lv.subtitle.toUpperCase()}`, 16, { color: '#3a2410', stroke: '#eadbb4', strokeThickness: 1 }));
    add(txt(this, 270, 706, lv.objective, 12, { body: true, color: '#4a3420', stroke: '#eadbb4', strokeThickness: 0, wrap: 420 }));
    const el = ELEMENTS[lv.mainElement];
    add(txt(this, 270, 726, `Criaturas de ${el.name.toLowerCase()}${done ? '  ·  Completada' : ''}`, 12, { body: true, color: '#7a2a10', stroke: '#eadbb4', strokeThickness: 0 }));
    add(resourceIcon(this, 'gold', 96, 760, 1.2));
    add(txt(this, 116, 760, `${shortNum(r.gold)}\nOro`, 13, { origin: [0, 0.5], align: 'left', color: '#3a2410', stroke: '#eadbb4', strokeThickness: 0, body: true }));
    add(resourceIcon(this, 'essence', 220, 760, 1.2));
    add(txt(this, 240, 760, `${r.essence}\nEsencia`, 13, { origin: [0, 0.5], align: 'left', color: '#3a2410', stroke: '#eadbb4', strokeThickness: 0, body: true }));
    const card = r.cards[0];
    add(this.add.image(350, 760, CARDS[card.id].texture).setDisplaySize(30, 40));
    add(txt(this, 372, 760, `+${card.fragments}\n${CARDS[card.id].short}`, 13, { origin: [0, 0.5], align: 'left', color: '#3a2410', stroke: '#eadbb4', strokeThickness: 0, body: true }));
    const list = this.unlockedMissions();
    if (list.length > 1) {
      const i = list.indexOf(this.missionId);
      const step = (d: number) => { this.missionId = list[(i + d + list.length) % list.length]; this.drawMission(); };
      add(button(this, 30, 728, 34, 52, '‹', () => step(-1), 'dark', 20));
      add(button(this, 510, 728, 34, 52, '›', () => step(1), 'dark', 20));
    }
  }

  private actions(): void {
    const main = button(this, 208, 840, 290, 64, 'INICIAR MISIÓN', () => {
      if (progression.profile.deck.length !== 5) { this.scene.start('Prep', { levelId: this.missionId }); return; }
      this.cameras.main.fadeOut(250, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => LobbyAndModeRouter.startLevel(this, this.missionId));
    }, 'gold', 26);
    this.tweens.add({ targets: main, scale: 1.03, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    button(this, 438, 840, 160, 56, 'PREPARAR MAZO', () => this.scene.start('Prep', { levelId: this.missionId }), 'purple', 15);
  }

  private navBar(): void {
    const g = this.add.graphics();
    g.fillStyle(0x221c29, 1).fillRect(0, 890, 540, 70);
    g.lineStyle(2, C.panelEdge, 1).lineBetween(0, 890, 540, 890);
    const items = ['MAZO', 'HÉROE', 'GREMIO', 'TORRE', 'TIENDA'];
    items.forEach((label, i) => {
      const x = 54 + i * 108;
      const active = i === 2;
      if (active) {
        g.fillStyle(0x3a2e45, 1).fillRect(x - 54, 890, 108, 70);
        g.lineStyle(3, C.gold, 1).lineBetween(x - 50, 891, x + 50, 891);
      }
      this.navIcon(i, x, 914);
      txt(this, x, 944, label, active ? 13 : 12, { color: active ? '#ffe08a' : '#cfc6d8' });
      const z = this.add.zone(x, 925, 108, 70).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        if (i === 0) this.scene.start('Prep', { levelId: this.missionId });
        else if (i === 1) this.heroInfo();
        else if (i === 3) this.towerInfo();
        else if (i === 4) toast(this, 'La tienda llega en una próxima versión', 840);
      });
    });
  }

  private navIcon(i: number, x: number, y: number): void {
    const keys = ['nav_mazo', 'nav_heroe', 'nav_gremio', 'ic_torre', 'nav_tienda'];
    this.fitImage(keys[i], x, y - 2, 38);
  }

  /** Imagen ajustada a un tamaño máximo (lado mayor). */
  private fitImage(key: string, x: number, y: number, size: number): Phaser.GameObjects.Image {
    const im = this.add.image(x, y, key);
    im.setScale(size / Math.max(im.width, im.height));
    return im;
  }

  // ---------- Ventanas ----------

  private towerInfo(): void {
    const c = modal(this, 'TORRE DEL CAOS', 150, 640);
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
        if (progression.claimContract(k.id)) { audio.play('coin'); toast(this, '¡Contrato cobrado!', 700); c.close(); this.contracts(); this.refreshTop(); }
        else toast(this, pr.claimed ? 'Ya lo cobraste' : 'Aún no está completo', 700);
      }, pr.done && !pr.claimed ? 'green' : 'dark', 14));
    });
  }

  private heroInfo(): void {
    const c = modal(this, 'HÉROE', 250, 420);
    const p = progression.profile;
    c.add(this.fitImage('heroe_frente', 130, 380, 190));
    c.add(txt(this, 220, 320, 'Arquera del Umbral', 20, { origin: [0, 0.5] }));
    c.add(txt(this, 220, 356, `Nivel ${p.level}  ·  XP ${p.xp}/${xpToNext(p.level)}`, 14, { body: true, origin: [0, 0.5] }));
    c.add(txt(this, 220, 400, 'Dispara sola al quedarse quieta y gana cadencia mientras no se mueve.', 13, { body: true, origin: [0, 0.5], wrap: 260, align: 'left' }));
    const s = p.stats;
    c.add(txt(this, 270, 490, `Batallas ${s.battles ?? 0}  ·  Victorias ${s.wins ?? 0}  ·  Ratas ${s.kill_rata ?? 0}  ·  Impactos ${s.wall_slams ?? 0}`, 13, { body: true, color: '#cfc6d8' }));
    c.add(txt(this, 270, 530, 'Equipo y talentos llegan en una próxima versión.', 13, { body: true, color: '#ffe08a' }));
    c.add(button(this, 160, 610, 200, 40, 'MEJORAR CARTAS', () => { c.close(); openDeckPanel(this, () => this.refreshTop()); }, 'purple', 13));
    c.add(button(this, 390, 610, 200, 40, 'REINICIAR PROGRESO', () => {
      progression.reset();
      c.close();
      this.scene.restart();
    }, 'dark', 13));
  }
}
