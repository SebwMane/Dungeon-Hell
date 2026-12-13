import { clamp } from '../../core/math';
import { CARDS, levelMultiplier, type CardDef } from '../../data/cards';
import { BOUNDS } from '../../data/layout';
import type { KnockbackAndLaneSystem } from '../lanes/KnockbackAndLaneSystem';
import type { World } from '../World';
import type { Ally, AllyType } from '../types';

export const ELIXIR_MAX = 10;
const REGEN_PER_SEC = 0.5;
const CAST_RANGE = 620; // distancia máxima del héroe a la que se puede jugar una carta

// Regeneración de elixir, mano de 4 cartas con ciclo, y ejecución de invocaciones y hechizos.
export class ElixirAndDeckSystem {
  elixir: number;
  hand: string[];
  queue: string[];

  constructor(
    private readonly world: World,
    private readonly lanes: KnockbackAndLaneSystem,
    deck: string[],
    private readonly levels: Record<string, number>,
    startElixir: number,
  ) {
    this.elixir = startElixir;
    const shuffled = [...deck].sort(() => Math.random() - 0.5);
    this.hand = shuffled.slice(0, 4);
    this.queue = shuffled.slice(4);
  }

  get next(): string {
    return this.queue[0];
  }

  /** Coste con el modificador del terreno (la forja abarata el fuego). */
  costOf(cardId: string): number {
    const def = CARDS[cardId];
    const delta = def.element === 'fuego' ? this.world.level.fireCostDelta : 0;
    return Math.max(1, def.cost + delta);
  }

  update(dt: number): void {
    const before = Math.floor(this.elixir);
    this.elixir = Math.min(ELIXIR_MAX, this.elixir + REGEN_PER_SEC * dt);
    if (Math.floor(this.elixir) !== before) this.world.bus.emit('OnElixirChanged', { value: this.elixir, max: ELIXIR_MAX });
  }

  addElixir(n: number): void {
    this.elixir = Math.min(ELIXIR_MAX, this.elixir + n);
    this.world.bus.emit('OnElixirChanged', { value: this.elixir, max: ELIXIR_MAX });
  }

  canAfford(cardId: string): boolean {
    return this.elixir >= this.costOf(cardId);
  }

  play(slot: number, x: number, y: number): boolean {
    const w = this.world;
    const id = this.hand[slot];
    const def = CARDS[id];
    if (!def) return false;
    const cost = this.costOf(id);
    if (this.elixir < cost) {
      w.bus.emit('OnCardRejected', { cardId: id, reason: 'Falta elixir' });
      return false;
    }
    if (y < 0 || y > w.level.length || Math.abs(y - w.hero.y) > CAST_RANGE) {
      w.bus.emit('OnCardRejected', { cardId: id, reason: 'Suéltala más cerca del héroe' });
      return false;
    }
    this.apply(def, x, y, levelMultiplier(this.levels[id] ?? 1));
    this.elixir -= cost;
    this.hand[slot] = this.queue.shift()!;
    this.queue.push(id);
    w.stats.cardsPlayed++;
    w.bus.emit('OnCardPlayed', { cardId: id, x, y });
    w.bus.emit('OnElixirChanged', { value: this.elixir, max: ELIXIR_MAX });
    w.bus.emit('OnHandChanged', { hand: [...this.hand], next: this.next });
    return true;
  }

  private apply(def: CardDef, x: number, y: number, mult: number): void {
    const w = this.world;
    const s = def.stats;
    const h = w.hero;
    switch (def.effect) {
      case 'tank': {
        const p = this.placePoint(x, y, s.radius);
        this.spawnAlly('escudero', p.x, p.y, s.radius, s.hp * mult, s.life, mult, 4);
        break;
      }
      case 'golem': {
        const p = this.placePoint(x, y, s.radius);
        this.spawnAlly('golem', p.x, p.y, s.radius, s.hp * mult, s.life, mult, 5);
        break;
      }
      case 'magnet': {
        const p = this.placePoint(x, y, s.radius);
        this.spawnAlly('totem', p.x, p.y, s.radius, s.hp * mult, s.life, mult, 99);
        break;
      }
      case 'wall': {
        const p = this.placePoint(x, y, s.radius);
        const a = this.spawnAlly('muro', p.x, p.y, s.radius, s.hp * mult, s.life, mult, 99);
        a.w = s.width;
        break;
      }
      case 'trap': {
        const p = this.placePoint(x, y, s.radius);
        this.spawnAlly('trampa', p.x, p.y, s.radius, 999, s.life, mult, 99);
        break;
      }
      case 'ram': {
        // Sale desde el héroe hacia el punto elegido.
        const a = this.spawnAlly('ariete', h.x, h.y - 10, s.radius, 999, 6, mult, 1);
        const dx = x - h.x, dy = y - h.y;
        const d = Math.hypot(dx, dy) || 1;
        a.dirX = dy > -20 && Math.abs(dx) < 30 ? 0 : dx / d;
        a.dirY = dy > -20 && Math.abs(dx) < 30 ? -1 : dy / d;
        break;
      }
      case 'repulse':
        this.repulse(x, y, s.radius, s.push * mult, s.damage * mult, def);
        break;
      case 'lateral':
        this.lateral(x, y, s.radius, s.push * mult, s.damage * mult);
        break;
      case 'torrent':
        this.torrent(x, y, s, mult);
        break;
      case 'imbue':
        h.imbueShots = s.shots;
        w.bus.emit('OnBanner', { text: 'Flechas heladas listas' });
        break;
      case 'rain':
        w.areas.push({ id: w.id(), kind: 'rain', x, y, r: s.radius, t: 0, dur: s.duration, mult, element: 'agua', done: false });
        break;
      case 'meteor':
        w.areas.push({ id: w.id(), kind: 'meteor', x, y, r: s.radius, t: 0, dur: s.delay, mult, element: 'fuego', done: false });
        break;
    }
  }

  private placePoint(x: number, y: number, r: number) {
    const p = { x: clamp(x, BOUNDS.left + r, BOUNDS.right - r), y, r };
    this.lanes.resolve(p);
    return p;
  }

  private spawnAlly(type: AllyType, x: number, y: number, r: number, hp: number, life: number, mult: number, mass: number): Ally {
    const a: Ally = {
      id: this.world.id(), kind: 'ally', type, x, y, vx: 0, vy: 0, r, mass, hp, maxHp: hp, dead: false, flash: 0,
      element: CARDS[type].element,
      status: { slow: 1, slowT: 0, burnDps: 0, burnT: 0, frozenT: 0 },
      life, maxLife: life, mult, hits: 0, attackCd: 0, hitIds: new Set(), dirX: 0, dirY: -1, travelled: 0, w: 0,
    };
    this.world.allies.push(a);
    return a;
  }

  private repulse(x: number, y: number, radius: number, push: number, damage: number, def: CardDef): void {
    const w = this.world;
    const h = w.hero;
    for (const b of w.hostiles()) {
      const dx = b.x - x, dy = b.y - y;
      const d = Math.hypot(dx, dy);
      if (d > radius + b.r) continue;
      // Lejos del héroe
      const ax = b.x - h.x, ay = b.y - h.y;
      const al = Math.hypot(ax, ay) || 1;
      const falloff = 1 - Math.min(1, d / (radius + b.r)) * 0.4;
      this.lanes.impulse(b, (ax / al) * push * falloff, (ay / al) * push * falloff);
      w.damageBody(b, damage, def.element);
      if (b.kind === 'boss' && (b.state === 'charge' || b.state === 'telegraph')) {
        b.state = 'recover';
        b.timer = 1.0;
        w.bus.emit('OnBanner', { text: '¡Embestida cortada!' });
      }
    }
    for (const p of w.projectiles) if (p.owner === 'enemy' && Math.hypot(p.x - x, p.y - y) < radius) p.dead = true;
  }

  private lateral(x: number, y: number, radius: number, push: number, damage: number): void {
    const w = this.world;
    for (const b of w.hostiles()) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d > radius + b.r) continue;
      const dir = this.lanes.otherLaneDir(b.x);
      if (b.kind === 'boss') {
        b.chargeX = clamp(b.x + dir * 200, BOUNDS.left + b.r, BOUNDS.right - b.r);
        if (b.state === 'telegraph' || b.state === 'charge') {
          b.state = 'recover';
          b.timer = 0.9;
          w.bus.emit('OnBanner', { text: '¡Jefe desviado!' });
        }
        w.damageBody(b, damage);
        continue;
      }
      this.lanes.impulse(b, dir * push, -push * 0.12);
      w.damageBody(b, damage);
    }
  }

  private torrent(x: number, y: number, s: Record<string, number>, mult: number): void {
    // Ola en una columna, desde el punto hacia adelante (lejos del héroe).
    const w = this.world;
    for (const b of w.hostiles()) {
      if (Math.abs(b.x - x) > s.width / 2 + b.r) continue;
      if (b.y > y + 60 || b.y < y - s.length) continue;
      this.lanes.impulse(b, 0, -s.push * mult);
      w.damageBody(b, s.damage * mult, 'agua');
      w.slow(b, 0.6, 1.5);
      if (b.kind === 'boss' && (b.state === 'charge' || b.state === 'telegraph')) { b.state = 'recover'; b.timer = 1.0; }
    }
    for (const p of w.projectiles) if (p.owner === 'enemy' && Math.abs(p.x - x) < s.width / 2 && p.y < y + 60 && p.y > y - s.length) p.dead = true;
  }
}
