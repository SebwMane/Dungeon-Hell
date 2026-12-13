import Phaser from 'phaser';
import { hiDpi } from '../shared/hidpi';
import { CARDS } from '../../data/cards';
import { BOSSES } from '../../data/enemies';
import { LEVELS } from '../../data/levels';
import { progression, upgradeCost, xpToNext } from '../../meta/progression/RewardAndProgressionService';
import type { CombatStats } from '../../simulation/types';
import { button, C, panel, resourceIcon, shortNum, toast, txt } from '../shared/theme';
import { openDeckPanel } from './DeckPanel';

// Pantalla de victoria y recompensas tras el jefe.
export class VictoryScene extends Phaser.Scene {
  private claimed = false;

  constructor() {
    super('Victory');
  }

  create(data: { stats: CombatStats; rewardTable: string; levelId: string }): void {
    hiDpi(this);
    const lv = LEVELS[data.levelId] ?? LEVELS.umbral;
    const bossDef = BOSSES[lv.boss.id];
    this.claimed = false;
    this.cameras.main.setBackgroundColor('#0d0b10');
    const r = progression.rewardsFor(data.rewardTable);
    this.cameras.main.fadeIn(400, 0, 0, 0);

    // Fondo: arco de piedra oscuro con rayos de luz
    const g = this.add.graphics();
    g.fillGradientStyle(0x1b1622, 0x1b1622, 0x0b090e, 0x0b090e, 1).fillRect(0, 0, 540, 960);
    g.fillStyle(0x2a2431, 1).fillRect(0, 0, 60, 960).fillRect(480, 0, 60, 960);
    const rays = this.add.graphics({ x: 270, y: 230 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      rays.fillStyle(0xffd77a, 0.07).fillTriangle(0, 0, Math.cos(a) * 520, Math.sin(a) * 520, Math.cos(a + 0.16) * 520, Math.sin(a + 0.16) * 520);
    }
    this.tweens.add({ targets: rays, angle: 360, duration: 40000, repeat: -1 });
    this.confetti();

    // Estandarte
    const wing = this.add.graphics();
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        wing.fillStyle(i % 2 ? 0xe9b54a : 0xc98d28, 1);
        const x = 270 + side * (190 + i * 6), y = 70 + i * 16;
        wing.fillTriangle(270 + side * 150, 100, x + side * 40, y, x, y + 26);
      }
    }
    panel(this, 85, 70, 370, 110, 0x2a1d3a, 0xe9b54a);
    txt(this, 270, 112, '¡VICTORIA!', 46, { color: '#ffe08a', stroke: '#4a2a08', strokeThickness: 8 });
    txt(this, 270, 156, lv.mode === 'torre' ? `${lv.name.toUpperCase()} SUPERADO: ${lv.subtitle.toUpperCase()}` : `${lv.name.toUpperCase()} COMPLETADA: ${lv.subtitle.toUpperCase()}`, 15, { color: '#ffffff' });
    const boss = this.add.image(270, 222, bossDef.icon).setDisplaySize(54, 54);
    const strike = this.add.graphics();
    strike.lineStyle(5, 0xd8413a, 1).lineBetween(boss.x - 24, boss.y + 24, boss.x + 24, boss.y - 24);
    strike.lineStyle(3, 0xe9b54a, 1).strokeCircle(boss.x, boss.y, 32);
    txt(this, 270, 272, `JEFE DERROTADO: ${bossDef.name.toUpperCase()}`, 17, { color: '#e8d6a8' });

    // Cartas obtenidas
    r.cards.forEach((c, i) => {
      const x = 130 + i * 140, y = 380;
      const card = this.add.image(x, y + 30, CARDS[c.id].texture).setDisplaySize(104, 136).setAlpha(0).setAngle((i - 1) * 6);
      this.tweens.add({ targets: card, alpha: 1, y, delay: 300 + i * 180, duration: 400, ease: 'Back.out' });
      const prof = progression.profile.cards[c.id];
      const after = prof.fragments + c.fragments;
      const ready = after >= upgradeCost(prof.level).fragments;
      const lbl = txt(this, x, y + 82, c.label, 15, { color: '#9be38f' }).setAlpha(0);
      const lbl2 = txt(this, x, y + 104, ready ? 'Lista para mejorar' : `${after}/${upgradeCost(prof.level).fragments}`, 12, { body: true, color: ready ? '#ffe08a' : '#cfc6d8' }).setAlpha(0);
      this.tweens.add({ targets: [lbl, lbl2], alpha: 1, delay: 600 + i * 180, duration: 300 });
    });

    // Cofre
    const chest = this.add.image(270, 600, 'obj_cofre');
    chest.setScale(230 / chest.width);
    this.tweens.add({ targets: chest, y: 592, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const glow = this.add.circle(270, 560, 90, 0xb46cf2, 0.2).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, scale: 1.25, alpha: 0.05, duration: 1100, yoyo: true, repeat: -1 });

    // Recursos
    const res: [Parameters<typeof resourceIcon>[1], string, string][] = [
      ['gold', shortNum(r.gold), 'ORO'], ['essence', String(r.essence), 'ESENCIA DE ELIXIR'], ['key', String(r.keys), 'LLAVE DE GRIETA'],
    ];
    res.forEach(([k, v, l], i) => {
      const x = 120 + i * 150;
      resourceIcon(this, k, x, 712, 1.5);
      txt(this, x, 748, v, 24, { color: k === 'gold' ? '#ffd766' : k === 'essence' ? '#d8a0ff' : '#9fd2ff' });
      txt(this, x, 772, l, 11, { body: true });
    });

    // Estadísticas de la partida
    const s = data.stats;
    const mins = Math.floor(s.time / 60), secs = Math.floor(s.time % 60).toString().padStart(2, '0');
    txt(this, 270, 800, `Tiempo ${mins}:${secs}  ·  Derrotados ${s.kills}  ·  Golpes x2 ${s.superEffective}  ·  Por trampas ${s.hazardKills}`, 12, { body: true, color: '#cfc6d8' });

    button(this, 270, 850, 420, 58, 'RECLAMAR Y VOLVER AL GREMIO', () => this.claim(data.rewardTable), 'gold', 19);
    button(this, 270, 906, 330, 36, 'VER DETALLES DEL MAZO / MEJORAR CARTAS', () => {
      this.claim(data.rewardTable, false);
      openDeckPanel(this);
    }, 'dark', 13);

    // XP
    const p = progression.profile;
    resourceIcon(this, 'xp', 150, 940, 0.8);
    txt(this, 150, 940, 'XP', 10);
    const xg = this.add.graphics();
    const frac = Math.min(1, (p.xp + r.xp) / xpToNext(p.level));
    xg.fillStyle(0x0d0b10, 1).fillRoundedRect(168, 933, 220, 14, 6);
    xg.fillStyle(C.gold, 1).fillRoundedRect(170, 935, 216 * frac, 10, 5);
    txt(this, 420, 940, `+${r.xp} EXP`, 15, { color: '#ffe08a' });
  }

  private claim(table: string, leave = true): void {
    if (!this.claimed) {
      this.claimed = true;
      const { leveledUp } = progression.claim(table);
      if (leveledUp) toast(this, `¡Subiste a nivel ${progression.profile.level}!`, 300);
    }
    if (leave) {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Guild'));
    }
  }

  private confetti(): void {
    const colors = [0xffd766, 0xb46cf2, 0x7fe3ff, 0x9be38f, 0xff8a80];
    for (let i = 0; i < 50; i++) {
      const x = Phaser.Math.Between(20, 520);
      const r = this.add.rectangle(x, Phaser.Math.Between(-300, -10), 6, 10, colors[i % colors.length]).setAngle(Phaser.Math.Between(0, 180));
      this.tweens.add({
        targets: r, y: 980, angle: r.angle + 360, x: x + Phaser.Math.Between(-60, 60),
        duration: Phaser.Math.Between(2600, 4800), delay: Phaser.Math.Between(0, 1500), onComplete: () => r.destroy(),
      });
    }
  }
}
