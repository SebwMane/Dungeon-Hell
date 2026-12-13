import { clamp, type Rect, segmentHitsRect } from '../../core/math';
import { BOUNDS } from '../../data/layout';
import type { Hazard } from '../../data/levels';
import type { World } from '../World';
import type { Body } from '../types';

const FRICTION = 5.5;
const SLAM_SPEED = 230;

// Terreno: muros, portones, trampas del suelo y física de empuje.
export class KnockbackAndLaneSystem {
  private clocks: number[];
  private heroAcc = 0;
  private heroAccT = 0;

  constructor(private readonly world: World) {
    this.clocks = world.level.hazards.map((_, i) => i * 0.37);
  }

  /** Sólidos activos: muros del nivel y portones aún cerrados. */
  solids(): Rect[] {
    const w = this.world;
    const list: Rect[] = [...w.level.solids];
    w.level.zones.forEach((z, i) => { if (z.gate && !w.gatesOpen[i]) list.push(z.gate); });
    return list;
  }

  impulse(b: Body, ix: number, iy: number): void {
    b.vx += ix / b.mass;
    b.vy += iy / b.mass;
    const force = Math.hypot(ix, iy) / b.mass;
    if (force > 80) this.world.bus.emit('OnEnemyKnockedBack', { id: b.id, x: b.x, y: b.y, force });
  }

  kbSpeed(b: Body): number {
    return Math.hypot(b.vx, b.vy);
  }

  /** Integra empuje + movimiento propio y resuelve choques; un empujón fuerte contra un muro hace daño. */
  move(b: Body, mx: number, my: number, dt: number, solids = true): void {
    const preSpeed = this.kbSpeed(b);
    b.x += (b.vx + mx) * dt;
    b.y += (b.vy + my) * dt;
    const decay = Math.exp(-FRICTION * dt);
    b.vx *= decay;
    b.vy *= decay;
    const hit = this.resolve(b, solids);
    if (hit && preSpeed > SLAM_SPEED) {
      const damage = Math.round(10 + preSpeed * 0.035);
      const w = this.world;
      w.stats.wallSlams++;
      w.bus.emit('OnWallSlam', { x: b.x, y: b.y, damage });
      const target = w.enemies.find((e) => e.id === b.id) ?? (w.boss && w.boss.id === b.id ? w.boss : null);
      if (target) w.damageBody(target, damage, 'neutro', true);
      b.vx *= 0.2;
      b.vy *= 0.2;
    }
  }

  resolve(b: { x: number; y: number; r: number; vx?: number; vy?: number }, solids = true): boolean {
    let hit = false;
    const L = this.world.level.length;
    const minX = BOUNDS.left + b.r, maxX = BOUNDS.right - b.r;
    if (b.x < minX) { b.x = minX; hit = true; if (b.vx !== undefined && b.vx < 0) b.vx = 0; }
    if (b.x > maxX) { b.x = maxX; hit = true; if (b.vx !== undefined && b.vx > 0) b.vx = 0; }
    if (b.y < b.r * 0.5) { b.y = b.r * 0.5; hit = true; if (b.vy !== undefined && b.vy < 0) b.vy = 0; }
    if (b.y > L - b.r * 0.5) { b.y = L - b.r * 0.5; hit = true; if (b.vy !== undefined && b.vy > 0) b.vy = 0; }
    if (!solids) return hit;
    for (const rc of this.solids()) {
      const nx = clamp(b.x, rc.x, rc.x + rc.w);
      const ny = clamp(b.y, rc.y, rc.y + rc.h);
      let dx = b.x - nx, dy = b.y - ny;
      const d2 = dx * dx + dy * dy;
      if (d2 >= b.r * b.r) continue;
      hit = true;
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2);
        b.x = nx + (dx / d) * b.r;
        b.y = ny + (dy / d) * b.r;
        dx /= d; dy /= d;
      } else {
        const left = b.x - rc.x, right = rc.x + rc.w - b.x, top = b.y - rc.y, bottom = rc.y + rc.h - b.y;
        const m = Math.min(left, right, top, bottom);
        if (m === left) { b.x = rc.x - b.r; dx = -1; dy = 0; }
        else if (m === right) { b.x = rc.x + rc.w + b.r; dx = 1; dy = 0; }
        else if (m === top) { b.y = rc.y - b.r; dx = 0; dy = -1; }
        else { b.y = rc.y + rc.h + b.r; dx = 0; dy = 1; }
      }
      if (b.vx !== undefined && b.vy !== undefined) {
        const vn = b.vx * dx + b.vy * dy;
        if (vn < 0) { b.vx -= vn * dx; b.vy -= vn * dy; }
      }
    }
    return hit;
  }

  /** ¿Un muro alto o un portón cerrado tapa la línea de tiro? Los muros bajos no tapan. */
  lineBlocked(x1: number, y1: number, x2: number, y2: number): boolean {
    // El margen de 6 cubre el radio de flechas y proyectiles, que chocan antes que su centro.
    return this.solids().some((r) => (!('tall' in r) || (r as { tall: boolean }).tall) && segmentHitsRect(x1, y1, x2, y2, r, 6));
  }

  pointInSolid(x: number, y: number): boolean {
    return this.solids().some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  }

  otherLaneDir(x: number): number {
    return x < (BOUNDS.left + BOUNDS.right) / 2 ? 1 : -1;
  }

  separate(bodies: Body[]): void {
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = (a.r + b.r) * 0.85;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) * 0.5;
        const wa = b.mass / (a.mass + b.mass), wb = a.mass / (a.mass + b.mass);
        a.x -= (dx / d) * push * wa; a.y -= (dy / d) * push * wa;
        b.x += (dx / d) * push * wb; b.y += (dy / d) * push * wb;
      }
    }
  }

  private inside(hz: Hazard, x: number, y: number, pad = 0): boolean {
    return x > hz.x - pad && x < hz.x + hz.w + pad && y > hz.y - pad && y < hz.y + hz.h + pad;
  }

  /** ¿Hay lava en este punto? (para que la IA evite pisarla) */
  lavaAt(x: number, y: number): boolean {
    return this.world.level.hazards.some((hz) => hz.kind === 'lava' && this.inside(hz, x, y));
  }

  /** Trampas del terreno: lava, agua, pinchos y rejillas incandescentes. */
  updateHazards(dt: number): void {
    const w = this.world;
    const h = w.hero;
    h.speedMult = 1;
    h.inLava = false;
    let heroDmg = 0;
    w.level.hazards.forEach((hz, i) => {
      if (hz.on !== undefined && hz.off !== undefined) {
        this.clocks[i] = (this.clocks[i] + dt) % (hz.on + hz.off);
        w.hazardOn[i] = this.clocks[i] < hz.on;
      }
      if (!w.hazardOn[i]) return;
      // Héroe
      if (this.inside(hz, h.x, h.y)) {
        if (hz.kind === 'water') h.speedMult = 0.55;
        else if (hz.kind === 'lava') { h.inLava = true; h.speedMult = 0.7; heroDmg += 28 * dt; }
        else heroDmg += 22 * dt;
      }
      // Enemigos y jefe
      for (const b of w.hostiles()) {
        if (!this.inside(hz, b.x, b.y, -b.r * 0.2)) continue;
        if (hz.kind === 'water') { if (b.element !== 'agua') w.slow(b, 0.6, 0.2); continue; }
        if ((hz.kind === 'lava' || hz.kind === 'grate') && b.element === 'fuego') continue;
        b.hp -= hz.dps * dt * (b.kind === 'boss' ? 0.4 : 1);
        b.flash = 0.06;
        if (hz.kind !== 'spikes') w.burn(b, 8, 1.5);
        if (b.hp <= 0 && !b.dead) {
          w.kill(b, true);
          w.bus.emit('OnHazardKill', { x: b.x, y: b.y, kind: hz.kind });
        }
      }
    });
    if (heroDmg > 0) {
      w.damageHero(heroDmg, true);
      this.heroAcc += heroDmg;
    }
    this.heroAccT += dt;
    if (this.heroAccT > 0.5) {
      if (this.heroAcc >= 1) w.bus.emit('OnDamage', { x: h.x, y: h.y - 20, amount: Math.round(this.heroAcc), kind: 'hero' });
      this.heroAcc = 0;
      this.heroAccT = 0;
    }
  }
}
