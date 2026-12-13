import { circleRect, dist2 } from '../../core/math';
import { CARDS } from '../../data/cards';
import { HERO } from '../../data/hero';
import type { Element } from '../../data/elements';
import type { KnockbackAndLaneSystem } from '../lanes/KnockbackAndLaneSystem';
import type { World } from '../World';
import type { Boss, Enemy, Projectile } from '../types';

// Flechas del héroe (perforación y rebote en el carril izquierdo) y proyectiles enemigos.
export class ProjectileSystem {
  constructor(private readonly world: World, private readonly lanes: KnockbackAndLaneSystem) {}

  update(dt: number): void {
    const w = this.world;
    for (const p of w.projectiles) {
      if (p.dead) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const h = w.hero;
      if (p.x < 20 || p.x > 520 || p.y < -20 || p.y > w.level.length + 20 || Math.abs(p.y - h.y) > 900) {
        p.dead = true;
        continue;
      }
      if (this.lanes.solids().some((rc) => (!('tall' in rc) || (rc as { tall: boolean }).tall) && circleRect(p.x, p.y, p.r, rc))) {
        p.dead = true;
        continue;
      }
      if (p.owner === 'hero') this.heroArrow(p);
      else this.enemyBolt(p);
    }
    w.projectiles = w.projectiles.filter((p) => !p.dead);
  }

  private heroArrow(p: Projectile): void {
    const w = this.world;
    for (const e of w.hostiles()) {
      if (p.hitIds.has(e.id)) continue;
      const rr = e.r + p.r;
      if (dist2(p.x, p.y, e.x, e.y) > rr * rr) continue;
      p.hitIds.add(e.id);
      w.damageBody(e, p.damage, p.element);
      if (p.slow > 0) w.slow(e, 1 - p.slow, CARDS.flecha.stats.slowTime);
      if (p.hitIds.size === 2) w.stats.multiHits++;
      // Carril izquierdo = carril de tiro limpio: la flecha rebota una vez.
      if (!p.bounced && w.level.ricochet && e.x < 270) {
        const next = this.nearestOther(e, p);
        if (next) {
          p.bounced = true;
          const a = Math.atan2(next.y - e.y, next.x - e.x);
          p.x = e.x; p.y = e.y;
          p.vx = Math.cos(a) * HERO.arrow.speed;
          p.vy = Math.sin(a) * HERO.arrow.speed;
          return;
        }
      }
      if (p.pierce > 0) { p.pierce--; continue; }
      p.dead = true;
      return;
    }
  }

  private nearestOther(from: Enemy | Boss, p: Projectile): Enemy | Boss | null {
    let best: Enemy | Boss | null = null;
    let bd = HERO.ricochetRange * HERO.ricochetRange;
    for (const e of this.world.hostiles()) {
      if (e.id === from.id || p.hitIds.has(e.id)) continue;
      const d = dist2(from.x, from.y, e.x, e.y);
      if (d < bd && !this.lanes.lineBlocked(from.x, from.y, e.x, e.y)) { bd = d; best = e; }
    }
    return best;
  }

  private enemyBolt(p: Projectile): void {
    const w = this.world;
    // Los esbirros aliados bloquean los proyectiles enemigos.
    for (const a of w.allies) {
      if (a.dead || a.type === 'ariete' || a.type === 'trampa') continue;
      const rr = a.r + p.r;
      if (dist2(p.x, p.y, a.x, a.y) < rr * rr) {
        w.damageBody(a, p.damage);
        p.dead = true;
        return;
      }
    }
    const h = w.hero;
    const rr = h.r * 0.8 + p.r;
    if (dist2(p.x, p.y, h.x, h.y) < rr * rr) {
      w.damageHero(p.damage);
      p.dead = true;
    }
  }

  spawnBolt(x: number, y: number, angle: number, speed: number, damage: number, element: Element = 'bruma'): void {
    const w = this.world;
    w.projectiles.push({
      id: w.id(), owner: 'enemy', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      r: 7, damage, element, slow: 0, pierce: 0, bounced: false, hitIds: new Set(), dead: false,
    });
  }
}
