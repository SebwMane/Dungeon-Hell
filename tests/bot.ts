import { CARDS } from '../src/data/cards';
import { elementMult, type Element } from '../src/data/elements';
import { BOUNDS } from '../src/data/layout';
import { CombatLoopController, type BattleSetup } from '../src/simulation/CombatLoopController';
import type { Boss, Enemy } from '../src/simulation/types';

// Jugadores automáticos para pruebas y para el simulador de balance (tools/simular.ts).
// "habil" imita a alguien que ya entiende el juego: se aleja de los cuerpo a cuerpo, esquiva la
// embestida con algo de retraso y a veces falla, evita trampas y elige cartas por elemento y situación.
// "novato" avanza, dispara y lanza cartas al azar cuando le sobra elixir.

export type BotProfile = 'habil' | 'novato';

export interface BotResult {
  phase: string;
  win: boolean;
  time: number;
  kills: number;
  hpLeft: number;
  maxHp: number;
  cards: number;
  zone: number; // zona alcanzada (0 = ninguna, 1..3, 4 = jefe)
  reachedBoss: boolean;
  bossHpLeft: number; // fracción de vida que le quedó al jefe (si se llegó)
  wallSlams: number;
  superEffective: number;
  hazardKills: number;
  damageTaken: number;
  dmgByZone: number[]; // daño recibido en cada zona y en el jefe
  timeByZone: number[];
}

type Foe = Enemy | Boss;

export function playBot(setup: BattleSetup, maxSeconds: number, profile: BotProfile = 'habil', rnd: () => number = Math.random): BotResult {
  const sim = new CombatLoopController(setup);
  const w = sim.world;
  const L = w.level;
  const dt = 1 / 30;
  const skilled = profile === 'habil';
  let cardCd = 0;
  let laneX = L.start.x;
  let stuckT = 0;
  let lastY = w.hero.y;
  let dodgeDecision: { at: number; go: boolean } | null = null;
  const dmgByZone = [0, 0, 0, 0];
  const timeByZone = [0, 0, 0, 0];
  let lastHp = w.hero.hp;
  let blindT = 0;
  let idleT = 0;
  let anchor = { x: 0, y: 0, t: 0 };
  let detour = { until: 0, dy: 150 }; // tiempo sin dañar a nadie con enemigos cerca
  let lastFoeHp = 0;

  const hazardAt = (x: number, y: number, pad = 18): boolean =>
    L.hazards.some((hz, i) => w.hazardOn[i] !== false && (hz.kind !== 'water') && x > hz.x - pad && x < hz.x + hz.w + pad && y > hz.y - pad && y < hz.y + hz.h + pad);
  const clampX = (x: number) => Math.max(BOUNDS.left + 25, Math.min(BOUNDS.right - 25, x));
  const target = (x: number, y: number) => {
    let tx = clampX(x);
    if (hazardAt(tx, y) || hazardAt((tx + w.hero.x) / 2, (y + w.hero.y) / 2)) {
      // busca la columna libre más cercana en todo el ancho, como haría una persona mirando el mapa
      const xs: number[] = [];
      for (let cx = BOUNDS.left + 25; cx <= BOUNDS.right - 25; cx += 12) xs.push(cx);
      xs.sort((p, q) => Math.abs(p - tx) - Math.abs(q - tx));
      const free = xs.find((cx) => !hazardAt(cx, y) && !hazardAt(cx, (y + w.hero.y) / 2));
      if (free !== undefined) {
        tx = free;
        // si la columna libre está lejos, primero se mueve de costado sin avanzar
        if (Math.abs(free - w.hero.x) > 10) y = w.hero.y;
      }
    }
    sim.hero.setDragTarget(tx, Math.max(0, Math.min(L.length, y)));
  };

  for (let t = 0; t < maxSeconds && w.phase !== 'victory' && w.phase !== 'defeat'; t += dt) {
    const h = w.hero;
    const zoneSlot = w.boss ? 3 : Math.max(0, Math.min(2, w.zoneIndex));
    timeByZone[zoneSlot] += dt;
    if (h.hp < lastHp) dmgByZone[zoneSlot] += lastHp - h.hp;
    lastHp = h.hp;

    const foes: Foe[] = w.hostiles();
    let near: Foe | null = null;
    let nd = Infinity;
    for (const f of foes) {
      const d = Math.hypot(f.x - h.x, f.y - h.y);
      if (d < nd) { nd = d; near = f; }
    }
    const boss = w.boss && !w.boss.dead ? w.boss : null;

    // ---- Movimiento ----
    // Si quiere moverse y lleva 1 s sin avanzar (un muro bajo en medio), rodea por arriba o por abajo.
    if (t - anchor.t > 1) {
      const wants = !!h.dragTarget && Math.hypot(h.dragTarget.x - h.x, h.dragTarget.y - h.y) > 20;
      if (wants && Math.hypot(h.x - anchor.x, h.y - anchor.y) < 8 && t > detour.until) { detour = { until: t + 0.8, dy: -detour.dy }; }
      anchor = { x: h.x, y: h.y, t };
    }
    if (t < detour.until) { sim.hero.setDragTarget(h.x, Math.max(0, Math.min(L.length, h.y + detour.dy))); cardCd -= dt; sim.update(dt); continue; }
    if (hazardAt(h.x, h.y, 0)) {
      target(h.x, h.y + 70); // salir de la trampa hacia atrás
    } else if (boss && boss.state === 'telegraph' && Math.abs(boss.chargeX - h.x) < boss.r + h.r + 20) {
      // esquivar la embestida: el hábil reacciona tarde y falla 1 de cada 4; el novato casi nunca
      if (!dodgeDecision) dodgeDecision = { at: t + (skilled ? 0.35 : 0.8), go: rnd() < (skilled ? 0.75 : 0.25) };
      if (t >= dodgeDecision.at && dodgeDecision.go) target(boss.chargeX < 270 ? boss.chargeX + 170 : boss.chargeX - 170, h.y);
      else sim.hero.setDragTarget(null);
    } else {
      if (!boss || boss.state !== 'telegraph') dodgeDecision = null;
      const melee = near && (near.kind === 'boss' ? false : !(near as Enemy).def.ranged);
      if (skilled && near && melee && nd < 95) {
        // alejarse del cuerpo a cuerpo
        const dx = h.x - near.x, dy = h.y - near.y, l = Math.hypot(dx, dy) || 1;
        target(h.x + (dx / l) * 110, h.y + (dy / l) * 110 + 20);
      } else if (boss) {
        const d = Math.hypot(boss.x - h.x, boss.y - h.y);
        if (d > 360) target(laneX, h.y - 120);
        else sim.hero.setDragTarget(null);
      } else if (!near || nd > 430 || w.phase === 'explore') {
        if (h.y > lastY - 2) stuckT += dt; else stuckT = 0;
        if (stuckT > 0.6) { laneX = laneX < 270 ? 389 : 151; stuckT = 0; }
        target(laneX, h.y - 130);
      } else if (idleT > 4 && near) {
        // lleva rato sin hacer daño: se acerca al enemigo, como haría una persona aburrida de esperar
        target(near.x + (h.x - near.x) * 0.4, near.y + (h.y - near.y) * 0.4);
        if (idleT > 6) idleT = 0;
      } else if (blindT > 1.2) {
        // un pilar tapa el tiro: cambia de posición como lo haría una persona
        target(h.x < 270 ? h.x + 90 : h.x - 90, h.y - 40);
        if (blindT > 2.2) blindT = 0;
      } else sim.hero.setDragTarget(null);
    }
    if (near && nd < 430 && sim.lanes.lineBlocked(h.x, h.y, near.x, near.y)) blindT += dt; else blindT = 0;
    const foeHp = foes.reduce((n, f) => n + f.hp, 0);
    if (near && foeHp >= lastFoeHp - 0.01) idleT += dt; else idleT = 0;
    lastFoeHp = foeHp;
    lastY = h.y;

    // ---- Cartas ----
    cardCd -= dt;
    if (near && nd < 400 && cardCd <= 0) {
      const pick = skilled ? chooseCard(sim, near, foes) : randomCard(sim, rnd);
      if (pick) {
        const ok = sim.deck.play(pick.slot, pick.x, pick.y);
        cardCd = ok ? (skilled ? 0.9 : 2.2) : 0.5;
      }
    }
    sim.update(dt);
  }
  const b = w.boss;
  return {
    phase: w.phase, win: w.phase === 'victory', time: w.stats.time, kills: w.stats.kills,
    hpLeft: Math.max(0, Math.round(w.hero.hp)), maxHp: w.hero.maxHp, cards: w.stats.cardsPlayed,
    zone: b ? 4 : Math.max(0, w.zoneIndex + 1), reachedBoss: !!b, bossHpLeft: b ? Math.max(0, b.hp) / b.maxHp : 1,
    wallSlams: w.stats.wallSlams, superEffective: w.stats.superEffective, hazardKills: w.stats.hazardKills,
    damageTaken: w.stats.damageTaken, dmgByZone, timeByZone,
  };
}

function randomCard(sim: CombatLoopController, rnd: () => number): { slot: number; x: number; y: number } | null {
  const d = sim.deck;
  if (d.elixir < 7) return null;
  const slots = d.hand.map((id, i) => ({ id, i })).filter((c) => d.canAfford(c.id));
  if (!slots.length) return null;
  const c = slots[Math.floor(rnd() * slots.length)];
  const h = sim.world.hero;
  const f = sim.world.hostiles()[0];
  return { slot: c.i, x: f ? f.x : h.x, y: f ? f.y : h.y - 120 };
}

/** Elige carta y lugar como lo haría alguien que conoce las reglas. */
function chooseCard(sim: CombatLoopController, near: Foe, foes: Foe[]): { slot: number; x: number; y: number } | null {
  const w = sim.world;
  const h = w.hero;
  const d = sim.deck;
  const close = foes.filter((f) => Math.hypot(f.x - h.x, f.y - h.y) < 420);
  const around = (x: number, y: number, r: number) => close.filter((f) => Math.hypot(f.x - x, f.y - y) < r).length;
  const els = new Map<Element, number>();
  for (const f of close) els.set(f.element, (els.get(f.element) ?? 0) + (f.kind === 'boss' ? 4 : 1));
  const main = [...els.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? near.element;
  const boss = w.boss && !w.boss.dead ? w.boss : null;
  const nearWall = near.x < 130 || near.x > 410;
  const dx = near.x - h.x, dy = near.y - h.y, l = Math.hypot(dx, dy) || 1;
  let best: { slot: number; x: number; y: number; score: number } | null = null;
  d.hand.forEach((id, slot) => {
    if (!d.canAfford(id)) return;
    const c = CARDS[id];
    const mult = elementMult(c.element, main);
    let score = 0;
    let x = near.x, y = near.y;
    switch (c.effect) {
      case 'meteor': score = 1.2 + 0.9 * around(near.x, near.y, 100); break;
      case 'rain': score = 1 + 0.7 * around(near.x, near.y, 125); break;
      case 'torrent': score = 1 + 0.6 * around(near.x, near.y + 150, 200); y = h.y - 60; x = near.x; break;
      case 'repulse': score = l < 160 ? 2.2 : 0.4; x = h.x + (dx / l) * 60; y = h.y + (dy / l) * 60; break;
      case 'lateral': score = nearWall ? 2.4 : 1.2; break;
      case 'ram': score = 1.6; x = h.x; y = h.y - 60; break;
      case 'trap': score = 1.3; x = h.x + (dx / l) * Math.min(l * 0.6, 120); y = h.y + (dy / l) * Math.min(l * 0.6, 120); break;
      case 'tank': case 'golem': case 'wall': {
        // no amontona aliados: con dos vivos ya tapan el tiro del héroe
        const alive = w.allies.filter((al) => !al.dead && al.type !== 'trampa').length;
        const meleeNear = close.filter((f) => f.kind === 'enemy' && !(f as Enemy).def.ranged).length;
        score = alive >= 2 ? 0 : boss ? (boss.state === 'telegraph' ? 3.5 : 0.6) : meleeNear >= 3 ? 2 : 0.7;
        x = boss && boss.state === 'telegraph' ? boss.chargeX : h.x + (dx / l) * 90;
        y = h.y + (dy / l) * 90;
        break;
      }
      case 'magnet': score = close.length >= 3 ? 1.8 : 0.6; break;
      case 'imbue': score = h.imbueShots > 0 ? 0 : 1.4 + 0.15 * close.length; x = h.x; y = h.y - 40; break;
    }
    score *= c.effect === 'imbue' ? elementMult('agua', main) : mult;
    score /= Math.sqrt(d.costOf(id));
    if (!best || score > best.score) best = { slot, x, y, score };
  });
  const b = best as { slot: number; x: number; y: number; score: number } | null;
  if (!b || b.score < 0.35) return null;
  return { slot: b.slot, x: Math.max(BOUNDS.left + 10, Math.min(BOUNDS.right - 10, b.x)), y: b.y };
}
