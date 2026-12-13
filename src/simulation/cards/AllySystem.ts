import { dist2 } from '../../core/math';
import { CARDS } from '../../data/cards';
import type { KnockbackAndLaneSystem } from '../lanes/KnockbackAndLaneSystem';
import type { World } from '../World';
import type { Ally } from '../types';

// Comportamiento de esbirros, estructuras y trampas invocadas, y de las áreas de hechizo.
export class AllySystem {
  constructor(private readonly world: World, private readonly lanes: KnockbackAndLaneSystem) {}

  update(dt: number): void {
    const w = this.world;
    for (const a of w.allies) {
      if (a.dead) continue;
      a.life -= dt;
      if (a.flash > 0) a.flash -= dt;
      if (a.life <= 0 || a.hp <= 0) { a.dead = true; continue; }
      switch (a.type) {
        case 'escudero': this.melee(a, dt, CARDS.escudero.stats.dps, 0); break;
        case 'golem': this.melee(a, dt, CARDS.golem.stats.dps, CARDS.golem.stats.freeze); break;
        case 'ariete': this.ariete(a, dt); break;
        case 'totem': this.totem(a, dt); break;
        case 'muro': this.muro(a); break;
        case 'trampa': this.trampa(a); break;
      }
    }
    w.allies = w.allies.filter((a) => !a.dead);
    this.areas(dt);
  }

  private melee(a: Ally, dt: number, dps: number, freeze: number): void {
    const w = this.world;
    a.attackCd -= dt;
    if (a.attackCd > 0) return;
    for (const e of w.hostiles()) {
      const rr = a.r + e.r + 8;
      if (dist2(a.x, a.y, e.x, e.y) < rr * rr) {
        w.damageBody(e, dps * 0.8 * a.mult, a.element);
        if (freeze > 0) w.freeze(e, freeze);
        a.attackCd = 0.8;
        return;
      }
    }
  }

  private ariete(a: Ally, dt: number): void {
    const w = this.world;
    const s = CARDS.ariete.stats;
    const step = s.speed * dt;
    a.x += a.dirX * step;
    a.y += a.dirY * step;
    a.travelled += step;
    if (a.travelled > s.range || this.lanes.pointInSolid(a.x + a.dirX * a.r, a.y + a.dirY * a.r) || a.x < 40 || a.x > 500) { a.dead = true; return; }
    for (const e of w.hostiles()) {
      if (a.hitIds.has(e.id)) continue;
      const rr = a.r + e.r;
      if (dist2(a.x, a.y, e.x, e.y) > rr * rr) continue;
      a.hitIds.add(e.id);
      a.hits++;
      const sx = -a.dirY, sy = a.dirX; // perpendicular
      const side = Math.sign((e.x - a.x) * sx + (e.y - a.y) * sy) || 1;
      w.damageBody(e, s.damage * a.mult * (e.kind === 'boss' ? 1.8 : 1), a.element);
      this.lanes.impulse(e, (a.dirX * s.push + sx * side * s.push * 0.3) * a.mult, (a.dirY * s.push + sy * side * s.push * 0.3) * a.mult);
      if (e.kind === 'boss') {
        if (e.state === 'charge') {
          e.state = 'recover';
          e.timer = 1.2;
          w.bus.emit('OnBanner', { text: '¡Choque de carneros!' });
        }
        a.dead = true;
        return;
      }
      if (a.hits >= s.hits) { a.dead = true; return; }
    }
  }

  private totem(a: Ally, dt: number): void {
    const w = this.world;
    const s = CARDS.totem.stats;
    const R = s.pullRadius;
    for (const e of w.enemies) {
      if (e.dead) continue;
      const dx = a.x - e.x, dy = a.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d > R || d < a.r + e.r) { if (e.pulledBy === a.id) e.pulledBy = 0; continue; }
      e.pulledBy = a.id;
      const strength = (s.pull * a.mult * (1 - (d / R) * 0.5)) / Math.max(1, e.mass * 0.7);
      e.x += (dx / d) * strength * dt;
      e.y += (dy / d) * strength * dt;
      this.lanes.resolve(e);
    }
  }

  /** Muro de escarcha: bloquea (se trata como sólido en la IA) y congela a quien lo toca. */
  private muro(a: Ally): void {
    const w = this.world;
    for (const e of w.hostiles()) {
      if (Math.abs(e.x - a.x) < a.w / 2 + e.r && Math.abs(e.y - a.y) < a.r + e.r) {
        if (e.status.frozenT <= 0) w.freeze(e, 0.9);
      }
    }
  }

  private trampa(a: Ally): void {
    const w = this.world;
    const s = CARDS.trampa.stats;
    const trig = w.hostiles().find((e) => dist2(a.x, a.y, e.x, e.y) < (a.r + e.r) ** 2);
    if (!trig) return;
    a.dead = true;
    for (const e of w.hostiles()) {
      if (dist2(a.x, a.y, e.x, e.y) > (s.blast + e.r) ** 2) continue;
      w.damageBody(e, s.damage * a.mult, 'fuego', true);
      w.burn(e, 10 * a.mult, 3);
    }
    w.bus.emit('OnWallSlam', { x: a.x, y: a.y, damage: 0 });
    w.bus.emit('OnBanner', { text: '¡Trampa ígnea!' });
  }

  private areas(dt: number): void {
    const w = this.world;
    for (const ar of w.areas) {
      ar.t += dt;
      if (ar.kind === 'rain') {
        const st = CARDS.lluvia.stats;
        for (const e of w.hostiles()) {
          if (dist2(ar.x, ar.y, e.x, e.y) > (ar.r + e.r) ** 2) continue;
          w.damageBody(e, st.dps * ar.mult * dt, 'agua', false, true);
          w.slow(e, st.slow, 0.3);
        }
        if (ar.t >= ar.dur) ar.done = true;
      } else if (ar.kind === 'meteor' && ar.t >= ar.dur && !ar.done) {
        ar.done = true;
        const st = CARDS.meteoro.stats;
        for (const e of w.hostiles()) {
          const d = Math.hypot(e.x - ar.x, e.y - ar.y);
          if (d > ar.r + e.r) continue;
          w.damageBody(e, st.damage * ar.mult, 'fuego', true);
          w.burn(e, 12, 3);
          const n = d > 1 ? 1 / d : 0;
          this.lanes.impulse(e, (e.x - ar.x) * n * st.push, (e.y - ar.y) * n * st.push);
        }
        w.bus.emit('OnWallSlam', { x: ar.x, y: ar.y, damage: 0 });
      }
    }
    w.areas = w.areas.filter((a) => !a.done || (a.kind === 'meteor' && a.t < a.dur + 0.4));
  }
}
