import { EventBus } from '../core/EventBus';
import { elementMult, type Element } from '../data/elements';
import type { LevelDef } from '../data/levels';
import type { Ally, AreaEffect, Boss, CombatStats, Enemy, Hero, Phase, Projectile } from './types';

// Estado completo de la partida. Los sistemas lo leen y modifican; la vista solo lo lee.
export class World {
  nextId = 1;
  time = 0;
  phase: Phase = 'intro';
  phaseTimer = 0;
  zoneIndex = 0; // zona actual (0 = la de inicio)
  waveIndex = 0;
  gatesOpen: boolean[];
  hazardOn: boolean[];
  enemies: Enemy[] = [];
  allies: Ally[] = [];
  projectiles: Projectile[] = [];
  areas: AreaEffect[] = [];
  boss: Boss | null = null;
  stats: CombatStats = {
    time: 0, kills: 0, killsByType: {}, damageTaken: 0, wallSlams: 0, multiHits: 0, cardsPlayed: 0, superEffective: 0, hazardKills: 0,
  };

  constructor(public readonly bus: EventBus, public readonly level: LevelDef, public readonly hero: Hero) {
    this.gatesOpen = level.zones.map(() => false);
    this.hazardOn = level.hazards.map((h) => h.kind === 'lava' || h.kind === 'water');
  }

  id(): number {
    return this.nextId++;
  }

  damageHero(amount: number, silent = false): void {
    if (this.phase === 'victory' || this.phase === 'defeat') return;
    const h = this.hero;
    h.hp = Math.max(0, h.hp - amount);
    h.hurtFlash = 0.25;
    this.stats.damageTaken += amount;
    if (!silent) this.bus.emit('OnDamage', { x: h.x, y: h.y - 20, amount: Math.round(amount), kind: 'hero' });
    this.bus.emit('OnHeroDamaged', { hp: h.hp, max: h.maxHp });
  }

  /** Daño con ventaja elemental. Devuelve el daño final. */
  damageBody(b: Enemy | Boss | Ally, amount: number, element: Element = 'neutro', crit = false, silent = false): number {
    if (b.dead) return 0;
    let mult = b.kind === 'ally' ? 1 : elementMult(element, b.element);
    // Los jefes resisten todo lo que no sea su debilidad: así importa llevar el elemento correcto.
    if (b.kind === 'boss' && mult === 1) mult = b.def.neutralTaken;
    const dmg = amount * mult;
    b.hp -= dmg;
    b.flash = 0.12;
    if (mult > 1) this.stats.superEffective++;
    const kind = b.kind === 'boss' ? 'boss' : b.kind === 'ally' ? 'ally' : 'enemy';
    if (!silent) this.bus.emit('OnDamage', { x: b.x, y: b.y - b.r, amount: Math.round(dmg), kind, crit, mult, element });
    if (b.hp <= 0) this.kill(b);
    return dmg;
  }

  kill(b: Enemy | Boss | Ally, byHazard = false): void {
    if (b.dead) return;
    b.dead = true;
    b.hp = Math.min(b.hp, 0);
    if (b.kind === 'enemy') {
      this.stats.kills++;
      if (byHazard) this.stats.hazardKills++;
      this.stats.killsByType[b.def.id] = (this.stats.killsByType[b.def.id] ?? 0) + 1;
      this.bus.emit('OnEnemyDied', { id: b.id, type: b.def.id, x: b.x, y: b.y });
    } else if (b.kind === 'boss') {
      this.stats.killsByType[b.def.id] = (this.stats.killsByType[b.def.id] ?? 0) + 1;
    }
  }

  slow(b: Enemy | Boss, factor: number, time: number): void {
    const s = b.status;
    s.slow = Math.min(s.slow, factor);
    s.slowT = Math.max(s.slowT, time);
  }

  burn(b: Enemy | Boss, dps: number, time: number): void {
    if (b.element === 'fuego') return;
    b.status.burnDps = Math.max(b.status.burnDps, dps);
    b.status.burnT = Math.max(b.status.burnT, time);
  }

  freeze(b: Enemy | Boss, time: number): void {
    b.status.frozenT = Math.max(b.status.frozenT, b.kind === 'boss' ? time * 0.4 : time);
  }

  hostiles(): (Enemy | Boss)[] {
    const list: (Enemy | Boss)[] = this.enemies.filter((e) => !e.dead);
    if (this.boss && !this.boss.dead && this.boss.state !== 'enter') list.push(this.boss);
    return list;
  }
}
