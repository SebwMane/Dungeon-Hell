import Phaser from 'phaser';
import { designPointer, hiDpi, type DesignPointer } from '../shared/hidpi';
import { clamp } from '../../core/math';
import { CARDS } from '../../data/cards';
import { ELEMENTS } from '../../data/elements';
import { BOSSES } from '../../data/enemies';
import { BOUNDS, SCREEN_FIELD, VIEW } from '../../data/layout';
import { progression } from '../../meta/progression/RewardAndProgressionService';
import { CombatLoopController, type BattleSetup } from '../../simulation/CombatLoopController';
import { ELIXIR_MAX } from '../../simulation/cards/ElixirAndDeckSystem';
import { C, button, panel, txt } from '../shared/theme';
import { BattleView3D, type PreviewInfo } from './three/BattleView3D';
import { settings } from '../../meta/settings/Settings';
import { runLog } from '../../meta/telemetry/RunLog';
import { fpsMeter } from '../shared/FpsMeter';
import { sound } from '../shared/Sound';
import type { Element } from '../../data/elements';
import { Tutorial, tutorialDone } from './Tutorial';

const CARD_Y = 850;
const CARD_W = 92;
const CARD_H = 120;
const CARD_XS = [134, 234, 334, 434];
const HAND_TOP = 782;

// Escena de combate: la vista 3D dibuja el nivel; Phaser dibuja HUD, mano, textos y ventanas.
export class BattleScene extends Phaser.Scene {
  private sim!: CombatLoopController;
  private setup!: BattleSetup;
  private view!: BattleView3D;
  private overlayG!: Phaser.GameObjects.Graphics;
  private labels = new Map<number, Phaser.GameObjects.Text>();
  private heroLabel!: Phaser.GameObjects.Text;
  private hud!: Phaser.GameObjects.Graphics;
  private hudLabel!: Phaser.GameObjects.Text;
  private hudHp!: Phaser.GameObjects.Text;
  private imbueText!: Phaser.GameObjects.Text;
  private advance!: Phaser.GameObjects.Container;
  private cardImgs: Phaser.GameObjects.Image[] = [];
  private cardOverlays: Phaser.GameObjects.Graphics[] = [];
  private costTexts: Phaser.GameObjects.Text[] = [];
  private nextImg!: Phaser.GameObjects.Image;
  private elixirG!: Phaser.GameObjects.Graphics;
  private elixirT!: Phaser.GameObjects.Text;
  private selected = -1;
  private cardDrag: { slot: number; pid: number; sx: number; sy: number; moved: boolean; ghost?: Phaser.GameObjects.Image } | null = null;
  private heroDrag: { pid: number; px: number; py: number; hx: number; hy: number } | null = null;
  private keys?: Record<string, Phaser.Input.Keyboard.Key>;
  private ended = false;
  private overlay: Phaser.GameObjects.Container | null = null;
  private zoneKills = 0;
  private zoneTotal = 1;
  private hitStop = 0; // ms de pausa al impactar
  private lastStopAt = 0;
  private trailT = 0;
  private cardCounts: Record<string, number> = {};
  private logged = false;
  private tutorial: Tutorial | null = null;
  private dragHint!: Phaser.GameObjects.Text;
  private selectedAt = 0;
  private heroPad: { sx: number; sy: number; cx: number; cy: number } | null = null;

  constructor() {
    super('Battle');
  }

  init(data: BattleSetup): void {
    this.setup = data;
    this.labels = new Map();
    this.cardImgs = [];
    this.cardOverlays = [];
    this.costTexts = [];
    this.selected = -1;
    this.cardDrag = null;
    this.heroDrag = null;
    this.ended = false;
    this.overlay = null;
    this.zoneKills = 0;
    this.zoneTotal = 1;
    this.lastHp = 9999;
    this.hitStop = 0;
    this.lastStopAt = 0;
    this.trailT = 0;
    this.cardCounts = {};
    this.logged = false;
    this.tutorial = null;
    this.heroPad = null;
  }

  create(): void {
    hiDpi(this);
    this.sim = new CombatLoopController(this.setup);
    const w = this.sim.world;
    const view = BattleView3D.create(w.level);
    if (!view) {
      this.cameras.main.setBackgroundColor('#0d0b10');
      txt(this, 270, 420, 'Este navegador no tiene WebGL', 22, { color: '#ffe08a' });
      txt(this, 270, 460, 'La batalla 3D lo necesita. Prueba en Chrome o Safari actualizados.', 14, { body: true, wrap: 440 });
      button(this, 270, 540, 260, 50, 'VOLVER AL GREMIO', () => this.scene.start('Guild'), 'dark', 16);
      this.ended = true;
      return;
    }
    this.view = view;
    this.events.once('shutdown', () => view.destroy());
    sound.setMusic('combate');
    fpsMeter.resetAverage();
    this.overlayG = this.add.graphics().setDepth(12);
    this.heroLabel = txt(this, 0, 0, 'DISPARO FIJO', 13, { color: '#ffd66b' }).setDepth(13).setAlpha(0);
    this.createAdvance();
    this.createHud();
    this.createHand();
    this.bindEvents();
    this.bindInput();
    this.showIntro();
    this.dragHint = txt(this, 270, 752, '', 13, { body: true, color: '#ffe08a', strokeThickness: 3 }).setDepth(52).setAlpha(0);
    if (this.setup.levelId === 'umbral' && !tutorialDone()) this.tutorial = new Tutorial(this, this.sim, CARD_XS[0], CARD_Y);
    this.cameras.main.fadeIn(300, 0, 0, 0);
  }

  // ---------- Construcción ----------

  private createHud(): void {
    const w = this.sim.world;
    const g = this.add.graphics().setDepth(30);
    g.fillStyle(0x0d0b10, 1).fillRect(0, 0, VIEW.w, SCREEN_FIELD.top);
    g.fillGradientStyle(0x0d0b10, 0x0d0b10, 0x1d1824, 0x1d1824, 1).fillRect(0, 0, VIEW.w, SCREEN_FIELD.top);
    g.lineStyle(2, C.panelEdge, 1).lineBetween(0, SCREEN_FIELD.top, VIEW.w, SCREEN_FIELD.top);
    const boss = BOSSES[w.level.boss.id];
    const icon = this.add.image(36, 40, boss.icon).setDisplaySize(52, 52).setDepth(31);
    const frame = this.add.graphics().setDepth(31);
    frame.lineStyle(3, ELEMENTS[boss.element].color, 1).strokeRoundedRect(icon.x - 27, icon.y - 27, 54, 54, 8);
    this.hud = this.add.graphics().setDepth(31);
    this.hudLabel = txt(this, 74, 18, '', 16, { origin: [0, 0.5] }).setDepth(32);
    txt(this, 74, 68, `${w.level.name.toUpperCase()} · ${w.level.subtitle.toUpperCase()}`, 13, { origin: [0, 0.5], color: '#e8d6a8' }).setDepth(32);
    this.add.image(372, 68, 'hero').setDisplaySize(22, 22).setDepth(32);
    this.hudHp = txt(this, 446, 68, '', 12, { body: true }).setDepth(33);
    button(this, 512, 18, 40, 30, 'II', () => this.togglePause(), 'dark', 16).setDepth(40);
  }

  private createAdvance(): void {
    const c = this.add.container(270, 118).setDepth(14).setVisible(false);
    const g = this.add.graphics();
    g.fillStyle(0xffd766, 0.95).fillTriangle(-16, 10, 16, 10, 0, -14);
    c.add([g, txt(this, 0, 26, 'AVANZA', 16, { color: '#ffe08a' })]);
    this.tweens.add({ targets: c, y: 108, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.advance = c;
  }

  private createHand(): void {
    const g = this.add.graphics().setDepth(30);
    g.fillStyle(0x15121a, 1).fillRect(0, SCREEN_FIELD.bottom, VIEW.w, VIEW.h - SCREEN_FIELD.bottom);
    g.fillGradientStyle(0x2a2431, 0x2a2431, 0x15121a, 0x15121a, 1).fillRect(0, SCREEN_FIELD.bottom, VIEW.w, 40);
    g.lineStyle(3, C.panelEdge, 1).lineBetween(0, SCREEN_FIELD.bottom, VIEW.w, SCREEN_FIELD.bottom);
    txt(this, 42, 800, 'SIGUE', 12, { color: '#bfb3cc' }).setDepth(31);
    this.nextImg = this.add.image(42, 848, 'card_escudero').setDisplaySize(52, 68).setDepth(31).setAlpha(0.85);
    for (let i = 0; i < 4; i++) {
      this.cardImgs.push(this.add.image(CARD_XS[i], CARD_Y, 'card_escudero').setDisplaySize(CARD_W, CARD_H).setDepth(31));
      this.cardOverlays.push(this.add.graphics().setDepth(32));
      this.costTexts.push(txt(this, 0, 0, '', 16).setDepth(34));
    }
    this.elixirG = this.add.graphics().setDepth(31);
    this.elixirT = txt(this, 62, 934, '', 18, { origin: [0, 0.5] }).setDepth(32);
    this.imbueText = txt(this, 510, 796, '', 13, { origin: [1, 0.5], color: '#8fd0ff' }).setDepth(32);
    this.refreshHand();
  }

  private refreshHand(): void {
    const d = this.sim.deck;
    d.hand.forEach((id, i) => this.cardImgs[i].setTexture(CARDS[id].texture).setDisplaySize(CARD_W, CARD_H));
    this.nextImg.setTexture(CARDS[d.next].texture).setDisplaySize(52, 68);
  }

  private showIntro(): void {
    const w = this.sim.world;
    const c = this.add.container(270, 440).setDepth(25);
    const g = this.add.graphics();
    g.fillStyle(0x0d0b10, 0.82).fillRoundedRect(-225, -92, 450, 184, 14);
    g.lineStyle(2, C.gold, 0.7).strokeRoundedRect(-225, -92, 450, 184, 14);
    c.add(g);
    c.add(txt(this, 0, -68, w.level.subtitle.toUpperCase(), 20, { color: '#ffd66b' }));
    c.add(txt(this, 0, -16,
      'Arrastra en el escenario para mover al héroe y avanza hacia arriba.\nSuelta para disparar: quieto dispara más rápido.\nArrastra una carta al escenario o tócala y toca el destino.',
      13, { body: true, align: 'center' }));
    c.add(txt(this, 0, 54, w.level.terrainText, 12, { body: true, wrap: 420, color: '#ffb38a', bold: false }));
    this.time.delayedCall(6500, () => this.tweens.add({ targets: c, alpha: 0, duration: 400, onComplete: () => c.destroy() }));
  }

  // ---------- Eventos de la simulación ----------

  private bindEvents(): void {
    const bus = this.sim.bus;
    const w = this.sim.world;
    bus.on('OnHandChanged', () => this.refreshHand());
    bus.on('OnDamage', (e) => {
      const p = this.view.simToScreen(e.x, e.y, 5);
      this.floatNumber(p.x, p.y, e.amount, e.kind, e.crit, e.mult, e.element as Element | undefined);
      if (e.kind !== 'enemy' && e.kind !== 'boss') return;
      if ((e.mult ?? 1) > 1) {
        sound.play('golpeX2');
        this.freeze(45);
        this.view.shake(0.45, 0.08);
      } else if ((e.mult ?? 1) < 1) sound.play('golpeDebil');
      else sound.play('golpe');
    });
    bus.on('OnHeroShot', () => sound.play('disparo'));
    bus.on('OnWallSlam', (e) => {
      sound.play('choque');
      sound.vibrate(25);
      this.freeze(75, true);
      this.view.ring(e.x, e.y, 46, 0xe8d8b8);
      this.view.burst(e.x, e.y, 0x8a7a66, 8, 55, 1);
      this.view.shake(1.6, 0.2);
      if (e.damage > 0) {
        const p = this.view.simToScreen(e.x, e.y, 7);
        this.popText(p.x, p.y, '¡IMPACTO!', '#ffb347', 18);
      }
      this.view.burst(e.x, e.y, 0xd8c8a8, 10, 40);
    });
    bus.on('OnEnemyKnockedBack', (e) => this.view.burst(e.x, e.y, 0x9aa0aa, 5, 22));
    bus.on('OnEnemyDied', (e) => {
      this.view.burst(e.x, e.y, 0x8a4fc2, 12, 34);
      this.zoneKills++;
      sound.play('muerte');
      this.freeze(30);
    });
    bus.on('OnHazardKill', (e) => {
      const p = this.view.simToScreen(e.x, e.y, 6);
      this.popText(p.x, p.y, e.kind === 'lava' ? '¡A LA LAVA!' : '¡TRAMPA!', '#ff8a3a', 18);
      this.view.burst(e.x, e.y, 0xff7a2a, 16, 40);
    });
    bus.on('OnCardPlayed', (e) => {
      this.cardFx(e.cardId, e.x, e.y);
      sound.play('carta');
      this.cardCounts[e.cardId] = (this.cardCounts[e.cardId] ?? 0) + 1;
    });
    bus.on('OnCardRejected', (e) => { this.popText(270, 740, e.reason, '#ff8a80', 18); sound.play('rechazo'); });
    bus.on('OnGateOpened', () => sound.play('porton'));
    bus.on('OnBossTelegraph', () => sound.play('aviso'));
    bus.on('OnBossWindup', () => {
      // aviso de la ráfaga del jefe: signo de exclamación sobre él y sonido
      const b = this.sim.world.boss;
      if (!b) return;
      sound.play('aviso');
      const p = this.view.simToScreen(b.x, b.y, this.view.figureTop(b.def.token) + 1.5);
      this.popText(p.x, p.y, '¡!', '#ff8a5a', 30);
    });
    bus.on('OnZoneStarted', (e) => {
      this.zoneKills = 0;
      this.zoneTotal = w.level.zones[e.zone].waves.reduce((n, wv) => n + wv.spawns.length, 0);
      this.banner(`ZONA ${e.zone + 1}/${e.total}`, e.name);
    });
    bus.on('OnWaveStarted', (e) => this.banner(`OLEADA ${e.wave + 1}/${e.total}`, undefined, '#ffb38a'));
    bus.on('OnZoneCleared', () => this.banner('¡ZONA DESPEJADA!', 'El portón se abre: avanza', '#9be38f'));
    bus.on('OnBossStarted', (e) => {
      const b = BOSSES[e.bossId];
      sound.play('jefe');
      sound.vibrate(120);
      this.view.shake(1.6, 0.6);
      this.banner(b.name.toUpperCase(), `${b.title} · ${ELEMENTS[b.element].name}`, '#ffb0a0');
    });
    bus.on('OnUpgradeGained', (e) => this.time.delayedCall(1200, () => this.banner(`MEJORA: ${e.name.toUpperCase()}`, e.desc, '#ffd66b')));
    bus.on('OnBanner', (e) => this.popText(270, 520, e.text, '#ffe08a', 20, e.sub));
    bus.on('OnHeroDamaged', (e) => {
      if (e.hp < this.lastHp) {
        this.cameras.main.flash(80, 120, 0, 0);
        this.view.shake(0.9, 0.14);
        sound.play('herido');
        sound.vibrate(40);
        this.freeze(60);
      }
      this.lastHp = e.hp;
    });
    bus.on('OnBossDefeated', () => this.onVictory());
    bus.on('OnHeroDied', () => this.onDefeat());
  }
  private lastHp = 9999;

  // ---------- Entrada ----------

  private bindInput(): void {
    const kb = this.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
      kb.on('keydown', (ev: KeyboardEvent) => {
        const n = ['1', '2', '3', '4'].indexOf(ev.key);
        if (n >= 0) this.selected = this.selected === n ? -1 : n;
        if (ev.key === 'Escape') this.togglePause();
      });
    }
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(designPointer(p)));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(designPointer(p)));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(designPointer(p)));
    this.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.onUp(designPointer(p)));
  }

  private cardAt(x: number, y: number): number {
    if (y < HAND_TOP || y > CARD_Y + CARD_H / 2 + 6) return -1;
    return CARD_XS.findIndex((cx) => Math.abs(x - cx) < CARD_W / 2 + 4);
  }

  private inField(y: number): boolean {
    return y > SCREEN_FIELD.top && y < SCREEN_FIELD.bottom;
  }

  private toSim(px: number, py: number): { x: number; y: number } {
    return this.view.screenToSim(px, py) ?? { x: px, y: -9999 };
  }

  private onDown(p: DesignPointer): void {
    if (this.ended || this.sim.paused) return;
    const slot = this.cardAt(p.x, p.y);
    if (slot >= 0) {
      this.cardDrag = { slot, pid: p.id, sx: p.x, sy: p.y, moved: false };
      return;
    }
    if (!this.inField(p.y)) return;
    if (this.tutorial?.covers(p.x, p.y)) return;
    if (this.selected >= 0) {
      this.playCard(this.selected, p.x, p.y);
      return;
    }
    const h = this.sim.world.hero;
    const sp = this.toSim(p.x, p.y);
    this.heroDrag = { pid: p.id, px: sp.x, py: sp.y, hx: h.x, hy: h.y };
    this.heroPad = { sx: p.x, sy: p.y, cx: p.x, cy: p.y };
    this.sim.hero.setDragTarget(h.x, h.y);
  }

  private onMove(p: DesignPointer): void {
    if (this.heroDrag && p.id === this.heroDrag.pid) {
      const d = this.heroDrag;
      if (this.heroPad) { this.heroPad.cx = p.x; this.heroPad.cy = p.y; }
      const sp = this.toSim(p.x, p.y);
      const L = this.sim.world.level.length;
      const tx = clamp(d.hx + (sp.x - d.px) * 1.15, BOUNDS.left, BOUNDS.right);
      const ty = clamp(d.hy + (sp.y - d.py) * 1.15, 0, L);
      this.sim.hero.setDragTarget(tx, ty);
      // La cámara se mueve con el héroe: se reancla el gesto para que no se dispare.
      const h = this.sim.world.hero;
      if (Math.hypot(tx - h.x, ty - h.y) > 140) { d.hx = h.x; d.hy = h.y; d.px = sp.x; d.py = sp.y; }
    }
    const cd = this.cardDrag;
    if (cd && p.id === cd.pid) {
      if (!cd.moved && Math.hypot(p.x - cd.sx, p.y - cd.sy) > 12) {
        cd.moved = true;
        this.selected = -1;
        cd.ghost = this.add.image(p.x, p.y, CARDS[this.sim.deck.hand[cd.slot]].texture).setDisplaySize(58, 76).setAlpha(0.85).setDepth(50);
      }
      if (cd.ghost) cd.ghost.setPosition(p.x, p.y - 50);
    }
  }

  private onUp(p: DesignPointer): void {
    if (this.heroDrag && p.id === this.heroDrag.pid) {
      this.heroDrag = null;
      this.heroPad = null;
      this.sim.hero.setDragTarget(null);
    }
    const cd = this.cardDrag;
    if (cd && p.id === cd.pid) {
      cd.ghost?.destroy();
      this.cardDrag = null;
      if (cd.moved) {
        if (this.inField(p.y - 50)) this.playCard(cd.slot, p.x, p.y - 50);
      } else {
        this.selected = this.selected === cd.slot ? -1 : cd.slot;
        this.selectedAt = this.time.now;
      }
    }
  }

  private playCard(slot: number, px: number, py: number): void {
    const p = this.toSim(px, py);
    if (this.sim.deck.play(slot, p.x, p.y)) this.selected = -1;
  }

  private pointerTarget(): { x: number; y: number; slot: number } | null {
    if (this.cardDrag?.moved) {
      const q = this.input.manager.pointers.find((r) => r.id === this.cardDrag!.pid);
      const p = q ? designPointer(q) : null;
      if (p && this.inField(p.y - 50)) return { x: p.x, y: p.y - 50, slot: this.cardDrag.slot };
      return null;
    }
    if (this.selected >= 0) {
      const p = designPointer(this.input.activePointer);
      if (this.inField(p.y)) return { x: p.x, y: p.y, slot: this.selected };
    }
    return null;
  }

  // ---------- Bucle ----------

  update(_t: number, deltaMs: number): void {
    if (!this.view) return;
    if (!this.ended) this.readKeys();
    this.tutorial?.update();
    if (this.selected >= 0 && this.time.now - this.selectedAt > 6000) this.selected = -1; // una carta elegida y olvidada se suelta sola
    if (this.hitStop > 0) this.hitStop -= deltaMs; // pausa de impacto: la simulación espera, la vista sigue
    else this.sim.update(deltaMs / 1000);
    this.trails(deltaMs / 1000);
    this.view.syncRect(this.game.canvas.getBoundingClientRect());
    this.render();
  }

  private readKeys(): void {
    if (!this.keys) return;
    const k = this.keys;
    const x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    const y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    this.sim.hero.setKeys(x, y);
  }

  private render(): void {
    const w = this.sim.world;
    const v = this.view;
    const t = this.time.now / 1000;
    const pt = this.pointerTarget();
    let preview: PreviewInfo | null = null;
    if (pt) {
      const sp = this.toSim(pt.x, pt.y);
      const id = this.sim.deck.hand[pt.slot];
      preview = { cardId: id, x: sp.x, y: sp.y, ok: this.sim.deck.canAfford(id) && Math.abs(sp.y - w.hero.y) < 620 };
    }
    v.render(w, t, preview);

    // Barras de vida y nombres sobre las figuras
    const g = this.overlayG;
    g.clear();
    this.renderControlHints(preview);
    const h = w.hero;
    const hp = v.simToScreen(h.x, h.y, v.figureTop('hero') + 0.6);
    this.drawBar(g, hp.x, hp.y, 46, h.hp / h.maxHp, 0x5bd45b);
    const ramp = clamp(h.stillTime / 2.5, 0, 1);
    const foot = v.simToScreen(h.x, h.y + 26, 0);
    this.heroLabel.setPosition(foot.x, foot.y + 8).setAlpha(h.firing ? 0.5 + ramp * 0.5 : 0);
    this.heroLabel.setText(ramp >= 1 ? 'DISPARO FIJO MÁX' : 'DISPARO FIJO');

    const seen = new Set<number>();
    for (const e of w.enemies) {
      if (e.hp < e.maxHp) {
        const p = v.simToScreen(e.x, e.y, v.figureTop(e.def.token) + 0.5);
        this.drawBar(g, p.x, p.y, Math.max(28, e.r * 1.8), e.hp / e.maxHp, ELEMENTS[e.element].color);
      }
    }
    for (const a of w.allies) {
      if (a.type === 'ariete' || a.type === 'trampa') continue;
      const top = a.type === 'totem' ? v.figureTop('totem') + 3.6 : a.type === 'muro' ? 8 : v.figureTop(a.type === 'golem' ? 'golem_hielo' : a.type) + 0.5;
      const p = v.simToScreen(a.x, a.y, top);
      const frac = a.type === 'totem' ? a.life / a.maxLife : a.hp / a.maxHp;
      this.drawBar(g, p.x, p.y, 44, frac, 0x5bd45b);
      this.label(a.id, p.x, p.y - 14, CARDS[a.type].short, '#c8f5c0', 11);
      seen.add(a.id);
    }
    const b = w.boss;
    if (b && !b.dead) {
      const p = v.simToScreen(b.x, b.y, v.figureTop(b.def.token) + 0.8);
      this.label(b.id, p.x, p.y, b.def.name.toUpperCase(), '#ffb0b0', 16);
      seen.add(b.id);
    }
    for (const [id, tx] of this.labels) if (!seen.has(id)) { tx.destroy(); this.labels.delete(id); }

    this.advance.setVisible(w.phase === 'explore' && w.zoneIndex >= 0);
    this.renderHud();
    this.renderHand();
  }

  /**
   * Ayudas de control: el pad donde arrastras al héroe, y un aviso al arrastrar o elegir una carta
   * (se cancela soltándola sobre la mano; en rojo si no se puede lanzar ahí).
   */
  private renderControlHints(preview: PreviewInfo | null): void {
    const g = this.overlayG;
    const pad = this.heroPad;
    if (pad) {
      const dx = pad.cx - pad.sx, dy = pad.cy - pad.sy;
      const len = Math.hypot(dx, dy);
      const k = len > 46 ? 46 / len : 1;
      g.lineStyle(2, 0xffffff, 0.35).strokeCircle(pad.sx, pad.sy, 46);
      g.fillStyle(0xffffff, 0.08).fillCircle(pad.sx, pad.sy, 46);
      g.fillStyle(0xffe08a, 0.55).fillCircle(pad.sx + dx * k, pad.sy + dy * k, 16);
    }
    const cd = this.cardDrag;
    let hint = '';
    let color = '#ffe08a';
    if (cd?.moved && cd.ghost) {
      const over = this.input.manager.pointers.find((r) => r.id === cd.pid);
      const p = over ? designPointer(over) : null;
      const cancel = !p || !this.inField(p.y - 50);
      cd.ghost.setTint(cancel ? 0x777777 : preview && !preview.ok ? 0xff7a7a : 0xffffff);
      if (cancel) hint = 'Suéltala aquí para cancelar';
      else if (preview && !preview.ok) {
        hint = this.sim.deck.canAfford(preview.cardId) ? 'Muy lejos del héroe' : 'Falta elixir';
        color = '#ff9a8a';
      }
    } else if (this.selected >= 0) {
      hint = 'Toca el campo para lanzarla · toca la carta para soltarla';
    }
    this.dragHint.setText(hint).setColor(color).setAlpha(hint ? 1 : 0);
  }

  private label(id: number, x: number, y: number, s: string, color: string, size: number): void {
    let t = this.labels.get(id);
    if (!t) {
      t = txt(this, x, y, s, size, { color }).setDepth(13);
      this.labels.set(id, t);
    }
    t.setPosition(x, y);
  }

  private drawBar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, frac: number, color: number): void {
    g.fillStyle(0x0d0b10, 0.85).fillRoundedRect(x - w / 2 - 1, y - 4, w + 2, 8, 3);
    g.fillStyle(color, 1).fillRoundedRect(x - w / 2, y - 3, Math.max(0, w * clamp(frac, 0, 1)), 6, 2);
  }

  private renderHud(): void {
    const w = this.sim.world;
    const g = this.hud;
    g.clear();
    const x0 = 74, x1 = 490, y = 42;
    g.fillStyle(0x0d0b10, 1).fillRoundedRect(x0 - 2, y - 9, x1 - x0 + 4, 18, 8);
    let frac = 0;
    let color = C.purple;
    const zones = w.level.zones.length;
    if (w.boss && (w.phase === 'boss' || w.phase === 'bossIntro' || w.phase === 'victory')) {
      frac = Math.max(0, w.boss.hp / w.boss.maxHp);
      color = 0xd8413a;
      this.hudLabel.setText(`${w.boss.def.name.toUpperCase()}  ·  ${Math.max(0, Math.ceil(w.boss.hp))}`);
    } else if (w.phase === 'encounter') {
      frac = clamp(this.zoneKills / this.zoneTotal, 0, 1);
      color = 0xe0603a;
      this.hudLabel.setText(`ZONA ${w.zoneIndex + 1}/${zones}  ·  OLEADA ${w.waveIndex + 1}/${w.level.zones[w.zoneIndex].waves.length}`);
    } else {
      frac = clamp(1 - w.hero.y / w.level.length, 0, 1);
      color = C.gold;
      const cleared = w.gatesOpen.filter(Boolean).length;
      this.hudLabel.setText(w.phase === 'intro' ? 'PREPÁRATE' : `AVANZA  ·  ZONAS ${cleared}/${zones}`);
    }
    g.fillStyle(color, 1).fillRoundedRect(x0, y - 7, (x1 - x0) * frac, 14, 7);
    g.fillStyle(0xffffff, 0.18).fillRoundedRect(x0 + 2, y - 6, Math.max(0, (x1 - x0) * frac - 4), 5, 3);
    const hx = 388, hw = 120;
    g.fillStyle(0x0d0b10, 1).fillRoundedRect(hx - 2, 61, hw + 4, 15, 6);
    g.fillStyle(w.hero.inLava ? 0xff8a3a : 0x5bd45b, 1).fillRoundedRect(hx, 63, hw * (w.hero.hp / w.hero.maxHp), 11, 5);
    this.hudHp.setText(`${Math.ceil(w.hero.hp)}/${w.hero.maxHp}`);
  }

  private renderHand(): void {
    const d = this.sim.deck;
    d.hand.forEach((id, i) => {
      const img = this.cardImgs[i];
      const afford = d.canAfford(id);
      const sel = this.selected === i;
      const dragging = this.cardDrag?.slot === i && this.cardDrag.moved;
      img.y = CARD_Y - (sel ? 14 : 0);
      img.setAlpha(dragging ? 0.4 : 1);
      if (afford) img.clearTint(); else img.setTint(0x777777);
      const o = this.cardOverlays[i];
      o.clear();
      const cost = d.costOf(id);
      if (!afford) {
        const frac = d.elixir / cost;
        o.fillStyle(0x000000, 0.45).fillRect(img.x - CARD_W / 2 + 4, img.y - CARD_H / 2 + 4, CARD_W - 8, (CARD_H - 8) * (1 - frac));
      }
      if (sel) o.lineStyle(4, 0xffe08a, 1).strokeRoundedRect(img.x - CARD_W / 2 - 2, img.y - CARD_H / 2 - 2, CARD_W + 4, CARD_H + 4, 10);
      // Coste modificado por el terreno
      const ct = this.costTexts[i];
      if (cost !== CARDS[id].cost) {
        o.fillStyle(0x2b8d2f, 1).fillCircle(img.x - CARD_W / 2 + 12, img.y - CARD_H / 2 + 12, 13);
        o.lineStyle(2, 0xffffff, 1).strokeCircle(img.x - CARD_W / 2 + 12, img.y - CARD_H / 2 + 12, 13);
        ct.setText(String(cost)).setPosition(img.x - CARD_W / 2 + 12, img.y - CARD_H / 2 + 12).setVisible(true);
      } else ct.setVisible(false);
      // Ventaja elemental de la carta en este nivel
      const el = CARDS[id].element;
      if (el !== 'neutro') o.fillStyle(ELEMENTS[el].color, 1).fillCircle(img.x + CARD_W / 2 - 9, img.y + CARD_H / 2 - 9, 6);
    });
    const shots = this.sim.world.hero.imbueShots;
    this.imbueText.setText(shots > 0 ? `FLECHAS HELADAS ×${shots}` : '');
    const g = this.elixirG;
    g.clear();
    const x0 = 118, x1 = 512, y = 934;
    const seg = (x1 - x0) / ELIXIR_MAX;
    g.fillStyle(0x5a1d8f, 1).fillTriangle(40, 920, 30, 936, 50, 936).fillCircle(40, 939, 10);
    g.fillStyle(0xc483ff, 1).fillCircle(40, 939, 7);
    g.fillStyle(0x0d0b10, 1).fillRoundedRect(x0 - 3, y - 11, x1 - x0 + 6, 22, 9);
    g.fillStyle(0x9b4ee0, 1).fillRoundedRect(x0, y - 8, (x1 - x0) * (d.elixir / ELIXIR_MAX), 16, 7);
    g.fillStyle(0xffffff, 0.2).fillRoundedRect(x0 + 2, y - 7, Math.max(0, (x1 - x0) * (d.elixir / ELIXIR_MAX) - 4), 5, 3);
    g.lineStyle(2, 0x0d0b10, 1);
    for (let i = 1; i < ELIXIR_MAX; i++) g.lineBetween(x0 + seg * i, y - 8, x0 + seg * i, y + 8);
    this.elixirT.setText(`${Math.floor(d.elixir)}/${ELIXIR_MAX}`);
  }

  // ---------- Efectos ----------

  private floatNumber(x: number, y: number, n: number, kind: string, crit?: boolean, mult?: number, element?: Element): void {
    if (n < 1) return;
    let color = kind === 'hero' ? '#ff6b6b' : kind === 'ally' ? '#ffb0b0' : crit ? '#ffb347' : '#ffffff';
    let s = String(n);
    let size = crit ? 19 : 15;
    const strong = (mult ?? 1) > 1;
    if (strong) { color = element ? ELEMENTS[element].css : '#7fffb0'; s = `${n} ×2`; size = 23; }
    if (mult && mult < 1) { color = '#8a8698'; s = `${n} ×½`; size = 13; }
    const t = txt(this, x + Phaser.Math.Between(-8, 8), y, s, size, { color }).setDepth(40);
    if (strong) {
      t.setScale(1.6);
      this.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.out' });
    }
    this.tweens.add({ targets: t, y: y - (strong ? 46 : 34), alpha: 0, delay: strong ? 120 : 0, duration: 650, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }

  /** Pausa de impacto. Las seguidas se ignoran para que no se trabe el juego, salvo los choques contra muros. */
  private freeze(ms: number, force = false): void {
    const now = this.time.now;
    if (!force && now - this.lastStopAt < 140) return;
    this.hitStop = Math.min(90, Math.max(this.hitStop, ms));
    this.lastStopAt = now;
  }

  /** Estela de los enemigos que salen disparados por un empujón. */
  private trails(dt: number): void {
    this.trailT += dt;
    if (this.trailT < 0.035) return;
    this.trailT = 0;
    for (const b of this.sim.world.hostiles()) {
      if (Math.hypot(b.vx, b.vy) > 240) this.view.trail(b.x, b.y, 0xd8c8a8);
    }
  }

  private logRun(result: 'victoria' | 'derrota' | 'abandono'): void {
    if (this.logged || !this.sim) return;
    this.logged = true;
    const w = this.sim.world;
    runLog.record({
      at: new Date().toISOString(), level: w.level.id, result, seconds: Math.round(w.stats.time), deck: [...this.setup.deck],
      cardsPlayed: { ...this.cardCounts }, damageTaken: Math.round(w.stats.damageTaken), hpLeft: Math.round(w.hero.hp), maxHp: w.hero.maxHp,
      zoneReached: Math.max(0, w.zoneIndex + 1), reachedBoss: !!w.boss, kills: w.stats.kills, superEffective: w.stats.superEffective,
      wallSlams: w.stats.wallSlams, hazardKills: w.stats.hazardKills, avgFps: fpsMeter.average(),
    });
  }

  private popText(x: number, y: number, s: string, color: string, size: number, sub?: string): void {
    const t = txt(this, x, y, s, size, { color }).setDepth(45).setScale(0.6);
    this.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.out' });
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, delay: 900, duration: 400, onComplete: () => t.destroy() });
    if (sub) {
      const st = txt(this, x, y + 24, sub, 14, { body: true }).setDepth(45);
      this.tweens.add({ targets: st, alpha: 0, delay: 1100, duration: 400, onComplete: () => st.destroy() });
    }
  }

  private banner(title: string, sub?: string, color = '#ffe08a'): void {
    const c = this.add.container(270, 300).setDepth(46);
    const g = this.add.graphics();
    g.fillStyle(0x0d0b10, 0.72).fillRect(-270, -40, 540, sub ? 86 : 70);
    g.lineStyle(2, C.gold, 0.6).lineBetween(-270, -40, 270, -40).lineBetween(-270, sub ? 46 : 30, 270, sub ? 46 : 30);
    c.add([g, txt(this, 0, -6, title, 28, { color })]);
    if (sub) c.add(txt(this, 0, 26, sub, 15, { body: true, color: '#e8e0f0' }));
    c.setAlpha(0).setScale(1, 0.4);
    this.tweens.add({ targets: c, alpha: 1, scaleY: 1, duration: 200, ease: 'Back.out' });
    this.tweens.add({ targets: c, alpha: 0, delay: 1600, duration: 350, onComplete: () => c.destroy() });
  }

  private cardFx(id: string, x: number, y: number): void {
    const def = CARDS[id];
    const v = this.view;
    const h = this.sim.world.hero;
    switch (def.effect) {
      case 'repulse': v.ring(x, y, def.stats.radius, 0x7fd6ff); v.burst(x, y, 0xbfefff, 14, def.stats.radius); break;
      case 'lateral': v.ring(x, y, def.stats.radius, 0xffb347); v.burst(x, y, 0xffd38a, 12, def.stats.radius); break;
      case 'tank': case 'golem': v.ring(x, y, 50, def.effect === 'golem' ? 0x9fe0ff : 0xc8c0b0); v.shake(0.8, 0.12); break;
      case 'magnet': v.ring(x, y, def.stats.pullRadius, 0xb9a3ff); break;
      case 'ram': v.ring(h.x, h.y, 40, 0x7fe3ff); break;
      case 'wall': v.burst(x, y, 0xbfefff, 18, 60); break;
      case 'torrent':
        for (let k = 0; k < 8; k++) v.burst(x + (Math.random() - 0.5) * def.stats.width, y - k * (def.stats.length / 8), 0x5ab8ff, 4, 30);
        v.shake(1, 0.2);
        break;
      case 'imbue': v.ring(h.x, h.y, 60, 0x7fd6ff); v.burst(h.x, h.y, 0xbfefff, 12, 30); break;
      case 'trap': v.ring(x, y, 30, 0xff7a2a); break;
      default: break;
    }
  }

  // ---------- Fin de partida y pausa ----------

  private togglePause(): void {
    if (this.ended) return;
    if (this.sim.paused) {
      this.sim.paused = false;
      this.overlay?.destroy();
      this.overlay = null;
      return;
    }
    this.sim.paused = true;
    const c = this.add.container(0, 0).setDepth(100);
    c.add([this.add.rectangle(270, 480, 540, 960, 0x000000, 0.6).setInteractive(), panel(this, 90, 330, 360, 350), txt(this, 270, 380, 'PAUSA', 34, { color: '#ffe08a' })]);
    c.add(button(this, 270, 460, 260, 56, 'CONTINUAR', () => this.togglePause(), 'green', 22));
    c.add(button(this, 192, 540, 150, 50, 'REINICIAR', () => { this.logRun('abandono'); this.scene.restart(this.setup); }, 'dark', 15));
    c.add(button(this, 348, 540, 150, 50, 'AL GREMIO', () => this.exitToCamp(), 'dark', 15));
    const s = settings.get();
    const toggle = (key: 'sound' | 'music') => () => { settings.toggle(key); this.togglePause(); this.togglePause(); };
    c.add(button(this, 192, 622, 150, 44, s.sound ? 'SONIDO: SÍ' : 'SONIDO: NO', toggle('sound'), 'dark', 14));
    c.add(button(this, 348, 622, 150, 44, s.music ? 'MÚSICA: SÍ' : 'MÚSICA: NO', toggle('music'), 'dark', 14));
    this.overlay = c;
  }

  private exitToCamp(): void {
    this.logRun('abandono');
    this.ended = true;
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Guild'));
  }

  private onVictory(): void {
    if (this.ended) return;
    this.ended = true;
    const w = this.sim.world;
    const b = w.boss!;
    this.view.burst(b.x, b.y, 0xd8a0ff, 40, 120);
    this.view.shake(2.5, 0.45);
    this.cameras.main.flash(300, 255, 240, 200);
    this.banner(`¡${b.def.name.toUpperCase()} DERROTADO!`, `${w.level.subtitle} queda despejado`, '#ffe08a');
    progression.recordBattle(w.stats, true, w.level.id);
    this.logRun('victoria');
    sound.setMusic(null);
    sound.play('victoria');
    sound.vibrate(80);
    this.time.delayedCall(1900, () => {
      this.cameras.main.fadeOut(350, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Victory', { stats: { ...w.stats }, rewardTable: w.level.rewardTable, levelId: w.level.id }));
    });
  }

  private onDefeat(): void {
    if (this.ended) return;
    this.ended = true;
    const w = this.sim.world;
    progression.recordBattle(w.stats, false, w.level.id);
    this.logRun('derrota');
    sound.setMusic(null);
    sound.play('derrota');
    this.time.delayedCall(700, () => {
      const c = this.add.container(0, 0).setDepth(100);
      c.add(this.add.rectangle(270, 480, 540, 960, 0x000000, 0.65).setInteractive());
      c.add(panel(this, 60, 290, 420, 360, 0x221622, 0x8a2f2f));
      c.add(txt(this, 270, 345, 'DERROTA', 40, { color: '#ff8a80' }));
      const where = w.boss ? `Caíste ante ${w.boss.def.name}` : `Caíste en la zona ${Math.max(1, w.zoneIndex + 1)}`;
      c.add(txt(this, 270, 395, where, 17, { body: true }));
      c.add(txt(this, 270, 435, `Derrotados ${w.stats.kills}  ·  Golpes x2 ${w.stats.superEffective}  ·  Por trampas ${w.stats.hazardKills}`, 13, { body: true, color: '#d0c4dc' }));
      c.add(txt(this, 270, 468, 'Consejo: elige cartas del elemento que vence a las criaturas del nivel.', 12, { body: true, color: '#ffe08a', wrap: 380 }));
      c.add(button(this, 270, 530, 280, 56, 'REINTENTAR', () => this.scene.restart(this.setup), 'gold', 22));
      c.add(button(this, 270, 600, 280, 46, 'CAMBIAR MAZO', () => this.scene.start('Prep', { levelId: w.level.id }), 'dark', 16));
    });
  }
}
