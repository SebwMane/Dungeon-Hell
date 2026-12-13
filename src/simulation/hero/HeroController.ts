import { clamp, dist2, lerp } from '../../core/math';
import { HERO } from '../../data/hero';
import { CARDS } from '../../data/cards';
import type { KnockbackAndLaneSystem } from '../lanes/KnockbackAndLaneSystem';
import type { World } from '../World';
import type { Boss, Enemy } from '../types';

const RANGE = 560;

// Movimiento vs. inactividad, cadencia creciente al estar detenido y disparo automático.
export class HeroController {
  constructor(private readonly world: World, private readonly lanes: KnockbackAndLaneSystem) {}

  setDragTarget(x: number | null, y = 0): void {
    this.world.hero.dragTarget = x === null ? null : { x, y };
  }

  setKeys(x: number, y: number): void {
    this.world.hero.keyX = x;
    this.world.hero.keyY = y;
  }

  fireInterval(): number {
    const t = clamp(this.world.hero.stillTime / HERO.rampTime, 0, 1);
    return lerp(HERO.fireIntervalStart, HERO.fireIntervalMin, t);
  }

  update(dt: number): void {
    const h = this.world.hero;
    const ox = h.x, oy = h.y;
    let mx = 0, my = 0;
    if (h.keyX !== 0 || h.keyY !== 0) {
      const l = Math.hypot(h.keyX, h.keyY);
      mx = (h.keyX / l) * HERO.moveSpeed;
      my = (h.keyY / l) * HERO.moveSpeed;
    } else if (h.dragTarget) {
      const dx = h.dragTarget.x - h.x, dy = h.dragTarget.y - h.y;
      const d = Math.hypot(dx, dy);
      if (d > 2) {
        const sp = Math.min(HERO.moveSpeed * 1.25, d / dt);
        mx = (dx / d) * sp;
        my = (dy / d) * sp;
      }
    }
    h.x += (mx * h.speedMult + h.kbx) * dt;
    h.y += (my * h.speedMult + h.kby) * dt;
    const decay = Math.exp(-7 * dt);
    h.kbx *= decay;
    h.kby *= decay;
    this.lanes.resolve(h);

    const moved = Math.hypot(h.x - ox, h.y - oy);
    h.moving = moved > 0.6;
    if (h.moving) {
      h.sinceMove = 0;
      h.stillTime = 0;
      h.firing = false;
    } else {
      h.sinceMove += dt;
      if (h.sinceMove > HERO.stopDelay) {
        h.firing = true;
        h.stillTime += dt;
      }
    }
    if (h.hurtFlash > 0) h.hurtFlash -= dt;

    h.fireCd -= dt;
    if (h.firing && h.fireCd <= 0) {
      const target = this.pickTarget();
      if (target) {
        this.shoot(target);
        h.fireCd = this.fireInterval();
        this.world.bus.emit('OnHeroShot', {});
      }
    }
  }

  private pickTarget(): Enemy | Boss | null {
    const h = this.world.hero;
    let best: Enemy | Boss | null = null;
    let bestScore = Infinity;
    for (const e of this.world.hostiles()) {
      let score = dist2(h.x, h.y, e.x, e.y);
      if (score > RANGE * RANGE) continue;
      if (this.lanes.lineBlocked(h.x, h.y, e.x, e.y)) score *= 6; // prefiere tiros limpios
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  private shoot(t: Enemy | Boss): void {
    const w = this.world;
    const h = w.hero;
    // Apunta adelantándose un poco al movimiento del objetivo.
    const lead = Math.sqrt(dist2(h.x, h.y, t.x, t.y)) / HERO.arrow.speed;
    const tx = t.x + t.vx * lead * 0.5;
    const ty = t.y + t.vy * lead * 0.5;
    const a = Math.atan2(ty - h.y, tx - h.x);
    h.aimAngle = a;
    const ice = h.imbueShots > 0;
    if (ice) h.imbueShots--;
    const st = CARDS.flecha.stats;
    w.projectiles.push({
      id: w.id(), owner: 'hero', x: h.x + Math.cos(a) * 18, y: h.y + Math.sin(a) * 18,
      vx: Math.cos(a) * HERO.arrow.speed, vy: Math.sin(a) * HERO.arrow.speed,
      r: HERO.arrow.radius, damage: HERO.arrow.damage + (ice ? st.bonus : 0), element: ice ? 'agua' : 'neutro', slow: ice ? st.slow : 0,
      pierce: h.upgrades.has('perforante') ? 1 : 0, bounced: false, hitIds: new Set(), dead: false,
    });
  }
}
