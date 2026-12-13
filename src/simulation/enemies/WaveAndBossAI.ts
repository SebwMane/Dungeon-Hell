import { clamp, dist2, rand } from '../../core/math';
import { BOSSES, ENEMIES } from '../../data/enemies';
import { BOUNDS } from '../../data/layout';
import type { WaveDef } from '../../data/levels';
import type { ProjectileSystem } from '../hero/ProjectileSystem';
import type { KnockbackAndLaneSystem } from '../lanes/KnockbackAndLaneSystem';
import type { World } from '../World';
import { newStatus, type Ally, type Boss, type Enemy } from '../types';

const BOSS_PATTERN = ['charge', 'volley', 'charge', 'summon'] as const;
const BLOCKERS = new Set(['escudero', 'golem', 'totem', 'muro']);

// Aparición de oleadas por zona y máquinas de estado de criaturas y jefes.
export class WaveAndBossAI {
  private wave: WaveDef | null = null;
  private waveClock = 0;
  private spawned = 0;

  constructor(
    private readonly world: World,
    private readonly lanes: KnockbackAndLaneSystem,
    private readonly projectiles: ProjectileSystem,
  ) {}

  startWave(def: WaveDef): void {
    this.wave = def;
    this.waveClock = 0;
    this.spawned = 0;
  }

  stopWaves(): void {
    this.wave = null;
  }

  waveDone(): boolean {
    if (!this.wave) return true;
    return this.spawned >= this.wave.spawns.length && this.world.enemies.every((e) => e.dead);
  }

  spawnEnemy(type: string, x: number, y: number): Enemy {
    const def = ENEMIES[type];
    const e: Enemy = {
      id: this.world.id(), kind: 'enemy', def, x, y, vx: 0, vy: 0, r: def.radius, mass: def.mass,
      hp: def.hp, maxHp: def.hp, dead: false, flash: 0, element: def.element, status: newStatus(),
      fireCd: def.ranged ? rand(0.8, 1.6) : 0, attacking: false, pulledBy: 0, sideT: 0, sideDir: 1,
    };
    this.lanes.resolve(e);
    this.world.enemies.push(e);
    return e;
  }

  spawnBoss(id: string): Boss {
    const def = BOSSES[id];
    const b: Boss = {
      id: this.world.id(), kind: 'boss', def, x: 270, y: -60, vx: 0, vy: 0, r: def.radius,
      mass: def.mass, hp: def.hp, maxHp: def.hp, dead: false, flash: 0, element: def.element, status: newStatus(),
      state: 'enter', timer: 0, chargeX: 270, step: 0, bursts: 0, addTimer: 0, hitHero: false,
    };
    this.world.boss = b;
    return b;
  }

  update(dt: number): void {
    const w = this.world;
    if (this.wave) {
      this.waveClock += dt;
      const spawns = this.wave.spawns;
      while (this.spawned < spawns.length && spawns[this.spawned].t <= this.waveClock) {
        const s = spawns[this.spawned++];
        this.spawnEnemy(s.type, s.x + rand(-12, 12), s.y + rand(-10, 10));
      }
    }
    for (const e of w.enemies) if (!e.dead) this.enemy(e, dt);
    if (w.boss && !w.boss.dead) this.boss(w.boss, dt);
    this.lanes.separate(w.enemies.filter((e) => !e.dead));
    w.enemies = w.enemies.filter((e) => !e.dead);
  }

  /** Estados alterados: quemadura, lentitud y congelamiento. Devuelve el factor de velocidad. */
  private tickStatus(b: Enemy | Boss, dt: number): number {
    const s = b.status;
    if (s.burnT > 0) {
      s.burnT -= dt;
      b.hp -= s.burnDps * dt;
      if (b.hp <= 0 && !b.dead) this.world.kill(b);
      if (s.burnT <= 0) s.burnDps = 0;
    }
    if (s.slowT > 0) { s.slowT -= dt; if (s.slowT <= 0) s.slow = 1; }
    if (s.frozenT > 0) { s.frozenT -= dt; return 0; }
    return s.slow;
  }

  private blockerTouching(e: Enemy | Boss): Ally | undefined {
    return this.world.allies.find((a) => {
      if (a.dead || !BLOCKERS.has(a.type)) return false;
      if (a.type === 'muro') return Math.abs(e.x - a.x) < a.w / 2 + e.r + 4 && Math.abs(e.y - a.y) < a.r + e.r + 4;
      return dist2(a.x, a.y, e.x, e.y) < (a.r + e.r + 6) ** 2;
    });
  }

  private pushOutOfWalls(e: Enemy | Boss): void {
    for (const a of this.world.allies) {
      if (a.type !== 'muro' || a.dead) continue;
      const hx = a.w / 2 + e.r, hy = a.r + e.r;
      const dx = e.x - a.x, dy = e.y - a.y;
      if (Math.abs(dx) < hx && Math.abs(dy) < hy) {
        if (hx - Math.abs(dx) < hy - Math.abs(dy)) e.x = a.x + Math.sign(dx || 1) * hx;
        else e.y = a.y + Math.sign(dy || 1) * hy;
      }
    }
  }

  private enemy(e: Enemy, dt: number): void {
    const w = this.world;
    const h = w.hero;
    if (e.flash > 0) e.flash -= dt;
    const speedK = this.tickStatus(e, dt);
    if (e.dead) return;
    const knocked = this.lanes.kbSpeed(e) > 70;
    let mx = 0, my = 0;
    e.attacking = false;
    if (!knocked && !e.pulledBy && speedK > 0) {
      const blocker = this.blockerTouching(e);
      const dHero = Math.sqrt(dist2(h.x, h.y, e.x, e.y));
      if (blocker) {
        e.attacking = true;
        w.damageBody(blocker, e.def.meleeDps * dt, e.element, false, true);
        blocker.flash = 0.05;
      } else if (dHero < h.r + e.r + 4) {
        e.attacking = true;
        e.fireCd -= dt;
        if (e.fireCd <= 0) { w.damageHero(Math.round(e.def.meleeDps * 0.6)); e.fireCd = 0.7; }
      } else {
        const r = e.def.ranged;
        let dirX = (h.x - e.x) / dHero, dirY = (h.y - e.y) / dHero;
        let speed = e.def.speed;
        if (r) {
          const clear = !this.lanes.lineBlocked(e.x, e.y, h.x, h.y);
          if (dHero < r.keep * 0.6) { dirX = -dirX; dirY = -dirY; speed *= 0.6; }
          else if (dHero < r.keep && clear) speed = 0;
          else if (!clear && e.sideT <= 0) {
            // Sin línea de tiro (un pilar en medio): se corre de costado hacia el lado que la despeja.
            // Antes se quedaba quieto detrás del pilar y la zona nunca terminaba.
            const px = -dirY, py = dirX;
            const left = !this.lanes.lineBlocked(e.x + px * 50, e.y + py * 50, h.x, h.y);
            const right = !this.lanes.lineBlocked(e.x - px * 50, e.y - py * 50, h.x, h.y);
            if (left || right) { e.sideDir = left ? 1 : -1; e.sideT = 0.6; }
          }
          if (dHero < r.keep * 1.4 && clear) {
            e.fireCd -= dt;
            if (e.fireCd <= 0) {
              e.fireCd = r.interval;
              this.projectiles.spawnBolt(e.x, e.y, Math.atan2(h.y - e.y, h.x - e.x), r.speed, r.damage, e.element);
            }
          }
        }
        if (e.sideT > 0) {
          // Rodeando un obstáculo
          e.sideT -= dt;
          const px = -dirY * e.sideDir, py = dirX * e.sideDir;
          dirX = dirX * 0.35 + px; dirY = dirY * 0.35 + py;
          const l = Math.hypot(dirX, dirY) || 1;
          dirX /= l; dirY /= l;
        }
        // Las criaturas que no son de fuego esquivan la lava
        if (e.element !== 'fuego' && speed > 0 && this.lanes.lavaAt(e.x + dirX * 30, e.y + dirY * 30)) {
          const px = -dirY, py = dirX;
          const side = this.lanes.lavaAt(e.x + px * 30, e.y + py * 30) ? -1 : 1;
          dirX = px * side; dirY = py * side;
        }
        mx = dirX * speed * speedK;
        my = dirY * speed * speedK;
      }
    }
    const ox = e.x, oy = e.y;
    this.lanes.move(e, mx, my, dt);
    this.pushOutOfWalls(e);
    // Atascado contra un muro: rodea por un costado un momento
    const want = Math.hypot(mx, my) * dt;
    if (want > 0.5 && e.sideT <= 0 && Math.hypot(e.x - ox, e.y - oy) < want * 0.3) {
      e.sideT = 0.7;
      e.sideDir = Math.random() < 0.5 ? -1 : 1;
    }
  }

  private boss(b: Boss, dt: number): void {
    const w = this.world;
    const h = w.hero;
    const def = b.def;
    const lv = w.level.boss;
    if (b.flash > 0) b.flash -= dt;
    const speedK = Math.max(0.35, this.tickStatus(b, dt));
    if (b.dead) return;
    b.timer -= dt;
    const enraged = b.hp < b.maxHp * 0.5;

    if (b.state !== 'enter') {
      b.addTimer += dt;
      if (b.addTimer > lv.addsEvery) {
        b.addTimer = 0;
        this.spawnEnemy(lv.addsType, 151 + rand(-25, 25), 40);
        this.spawnEnemy(lv.addsType, 389 + rand(-25, 25), 40);
      }
    }

    let mx = 0, my = 0;
    const bottom = lv.arenaBottom - b.r * 0.6;
    switch (b.state) {
      case 'enter':
        b.y += 90 * dt;
        if (b.y >= lv.homeY) { b.state = 'idle'; b.timer = def.idle; }
        return;
      case 'idle':
        mx = clamp((h.x - b.x) * 1.5, -120, 120);
        my = clamp((lv.homeY - b.y) * 3, -160, 160);
        if (b.timer <= 0) this.nextAction(b);
        break;
      case 'telegraph':
        mx = clamp((b.chargeX - b.x) * 5, -320, 320);
        my = clamp((lv.homeY - b.y) * 3, -160, 160);
        if (b.timer <= 0) { b.state = 'charge'; b.x = b.chargeX; b.hitHero = false; }
        break;
      case 'charge': {
        my = def.charge.speed * speedK;
        const blocker = this.blockerTouching(b);
        if (blocker && blocker.type !== 'totem') {
          w.damageBody(blocker, 140);
          w.damageBody(b, 60 * blocker.mult, blocker.element, true);
          b.state = 'recover';
          b.timer = 2.0;
          w.bus.emit('OnBanner', { text: '¡Embestida frenada!', sub: 'Aturdido: ¡dispara!' });
          w.bus.emit('OnWallSlam', { x: b.x, y: b.y + b.r, damage: 0 });
          break;
        }
        if (!b.hitHero && dist2(h.x, h.y, b.x, b.y) < (h.r + b.r) ** 2) {
          w.damageHero(def.charge.damage);
          h.kbx = (h.x < b.x ? -1 : 1) * 520;
          h.kby = 120;
          b.hitHero = true;
        }
        if (b.y >= bottom) { b.state = 'return'; b.timer = 0; }
        break;
      }
      case 'recover':
        if (b.timer <= 0) b.state = 'return';
        break;
      case 'return':
        my = -170 * speedK;
        if (b.y <= lv.homeY) { b.y = lv.homeY; b.state = 'idle'; b.timer = def.idle * (enraged ? 0.6 : 1); }
        break;
      case 'volley':
        if (b.timer <= 0) {
          const n = def.volley.bolts;
          const base = Math.atan2(h.y - b.y, h.x - b.x);
          for (let i = 0; i < n; i++) {
            const a = base + (i - (n - 1) / 2) * (def.volley.spread / (n - 1)) * 2;
            this.projectiles.spawnBolt(b.x, b.y + b.r * 0.7, a, def.volley.speed, def.volley.damage, b.element);
          }
          b.bursts--;
          b.timer = def.volley.gap;
          if (b.bursts <= 0) { b.state = 'idle'; b.timer = def.idle * (enraged ? 0.6 : 1); }
        }
        break;
      case 'summon':
        if (b.timer <= 0) {
          for (let i = 0; i < def.summon.count + (enraged ? 1 : 0); i++) {
            this.spawnEnemy(def.summon.type, clamp(b.x + rand(-90, 90), BOUNDS.left + 20, BOUNDS.right - 20), b.y + rand(20, 60));
          }
          b.state = 'idle';
          b.timer = def.idle;
        }
        break;
    }
    this.lanes.move(b, mx, my, dt, false);
    b.y = clamp(b.y, 30, bottom);
  }

  private nextAction(b: Boss): void {
    const w = this.world;
    const action = BOSS_PATTERN[b.step % BOSS_PATTERN.length];
    b.step++;
    const enraged = b.hp < b.maxHp * 0.5;
    if (action === 'charge') {
      b.chargeX = clamp(w.hero.x, BOUNDS.left + b.r, BOUNDS.right - b.r);
      b.state = 'telegraph';
      b.timer = b.def.charge.telegraph * (enraged ? 0.8 : 1);
      w.bus.emit('OnBossTelegraph', { x: b.chargeX, duration: b.timer });
    } else if (action === 'volley') {
      b.state = 'volley';
      b.bursts = b.def.volley.bursts + (enraged ? 1 : 0);
      b.timer = b.def.volley.windup; // aviso antes de la primera ráfaga (antes 0,3 s sin aviso)
      w.bus.emit('OnBossWindup', { kind: 'volley', duration: b.timer });
    } else {
      b.state = 'summon';
      b.timer = 0.6;
      w.bus.emit('OnBanner', { text: `${b.def.name} invoca refuerzos` });
    }
  }
}
