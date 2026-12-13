import Phaser from 'phaser';
import type { CombatLoopController } from '../../simulation/CombatLoopController';
import { SCREEN_FIELD } from '../../data/layout';
import { sound } from '../shared/Sound';
import { button, txt } from '../shared/theme';

// Tutorial de 3 pasos con Elena en la primera sala (fase de controles del plan maestro).
// Se muestra una sola vez; en Ajustes del Gremio se puede repetir.

const KEY = 'dh_tutorial_hecho';

export function tutorialDone(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setTutorialDone(done: boolean): void {
  try {
    if (done) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    /* sin almacenamiento */
  }
}

interface Step { text: string; hint: 'swipe' | 'still' | 'card' | 'none' }

const STEPS: Step[] = [
  { text: 'Arrastra el dedo en el campo para mover a tu héroe. Puedes arrastrar desde cualquier parte, no hace falta tocarlo.', hint: 'swipe' },
  { text: 'Cuando aparezcan enemigos, quédate quieto: disparas solo y cada vez más rápido.', hint: 'still' },
  { text: 'Arrastra una carta hasta un enemigo para empujarlo. Si choca contra un muro, recibe daño extra.', hint: 'card' },
  { text: '¡Bien hecho! Lleva cartas del elemento que vence a las criaturas de cada sala.', hint: 'none' },
];

export class Tutorial {
  private step = -1;
  private box: Phaser.GameObjects.Container;
  private text: Phaser.GameObjects.Text;
  private counter: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Container | null = null;
  private startX = 0;
  private startY = 0;
  private kills = 0;
  private finished = false;
  private offs: (() => void)[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly sim: CombatLoopController, private readonly cardX: number, private readonly cardY: number) {
    const y = SCREEN_FIELD.top + 8;
    const c = scene.add.container(0, y).setDepth(60);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.45).fillRoundedRect(14, 4, 512, 92, 12);
    g.fillStyle(0x16141c, 0.94).fillRoundedRect(12, 0, 512, 92, 12);
    g.lineStyle(2, 0xc9a24a, 1).strokeRoundedRect(12, 0, 512, 92, 12);
    const portrait = scene.add.image(56, 46, 'elena_retrato').setDisplaySize(70, 70);
    const ring = scene.add.graphics();
    ring.lineStyle(3, 0xc9a24a, 1).strokeCircle(56, 46, 36);
    this.text = txt(scene, 100, 46, '', 13, { body: true, origin: [0, 0.5], align: 'left', wrap: 330, strokeThickness: 2 });
    this.counter = txt(scene, 476, 18, '', 11, { serif: true, color: '#ffe08a', strokeThickness: 2 });
    const skip = button(scene, 476, 62, 74, 32, 'SALTAR', () => this.finish(), 'dark', 12);
    c.add([g, portrait, ring, txt(scene, 100, 12, 'ELENA', 11, { serif: true, color: '#ffe08a', origin: [0, 0.5], strokeThickness: 2 }), this.text, this.counter, skip]);
    this.box = c;
    const bus = sim.bus;
    this.offs.push(bus.on('OnEnemyDied', () => { this.kills++; }));
    this.offs.push(bus.on('OnCardPlayed', () => { if (this.step === 2) this.go(3); }));
    scene.events.once('shutdown', () => this.offs.forEach((f) => f()));
    const h = sim.world.hero;
    this.startX = h.x;
    this.startY = h.y;
    this.go(0);
  }

  /** Para que tocar el cuadro de Elena no mueva al héroe. */
  covers(x: number, y: number): boolean {
    return !this.finished && x > 12 && x < 524 && y > SCREEN_FIELD.top + 8 && y < SCREEN_FIELD.top + 100;
  }

  get active(): boolean {
    return !this.finished;
  }

  update(): void {
    if (this.finished) return;
    const w = this.sim.world;
    const h = w.hero;
    if (this.step === 0 && Math.hypot(h.x - this.startX, h.y - this.startY) > 90) this.go(1);
    else if (this.step === 1 && this.kills >= 2) this.go(2);
    else if (this.step === 2 && this.sim.deck.elixir < 3) this.sim.deck.addElixir(3 - this.sim.deck.elixir); // que alcance para la carta
  }

  private go(i: number): void {
    this.step = i;
    const s = STEPS[i];
    sound.play('toque');
    this.text.setText(s.text);
    this.counter.setText(i < 3 ? `${i + 1}/3` : '');
    this.box.setAlpha(0).setY(SCREEN_FIELD.top - 6);
    this.scene.tweens.add({ targets: this.box, alpha: 1, y: SCREEN_FIELD.top + 8, duration: 220, ease: 'Back.out' });
    this.hint?.destroy();
    this.hint = this.makeHint(s.hint);
    if (i === 3) this.scene.time.delayedCall(4000, () => this.finish());
  }

  private makeHint(kind: Step['hint']): Phaser.GameObjects.Container | null {
    const sc = this.scene;
    if (kind === 'swipe') {
      // dedo que arrastra hacia arriba en el campo
      const c = sc.add.container(270, 560).setDepth(59);
      const g = sc.add.graphics();
      g.lineStyle(4, 0xffe08a, 0.5).lineBetween(0, 0, 0, -110);
      g.fillStyle(0xffe08a, 0.5).fillTriangle(-12, -100, 12, -100, 0, -122);
      const dot = sc.add.circle(0, 0, 16, 0xffffff, 0.85);
      c.add([g, dot]);
      sc.tweens.add({ targets: dot, y: -100, duration: 900, repeat: -1, ease: 'Sine.inOut', repeatDelay: 250 });
      return c;
    }
    if (kind === 'card') {
      const c = sc.add.container(this.cardX, this.cardY - 92).setDepth(59);
      const g = sc.add.graphics();
      g.fillStyle(0xffe08a, 1).fillTriangle(-14, -10, 14, -10, 0, 12);
      c.add([g, txt(sc, 0, -26, 'ARRASTRA', 12, { serif: true, color: '#ffe08a' })]);
      sc.tweens.add({ targets: c, y: this.cardY - 102, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      return c;
    }
    return null;
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    setTutorialDone(true);
    this.hint?.destroy();
    this.scene.tweens.add({ targets: this.box, alpha: 0, duration: 200, onComplete: () => this.box.destroy() });
  }
}
