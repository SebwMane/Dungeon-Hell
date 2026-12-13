import { CombatLoopController, type BattleSetup } from '../src/simulation/CombatLoopController';

export interface BotResult { phase: string; time: number; kills: number; hpLeft: number; cards: number; zone: number }

/**
 * Jugador automático simple: si no hay enemigos cerca avanza, si los hay se queda quieto para disparar
 * y juega la carta más barata sobre el enemigo más cercano cuando le alcanza el elixir.
 */
export function playBot(setup: BattleSetup, maxSeconds: number): BotResult {
  const sim = new CombatLoopController(setup);
  const w = sim.world;
  const dt = 1 / 30;
  let cardCd = 0;
  for (let t = 0; t < maxSeconds && w.phase !== 'victory' && w.phase !== 'defeat'; t += dt) {
    const h = w.hero;
    const foes = w.hostiles();
    let near = null as null | { x: number; y: number; d: number };
    for (const f of foes) {
      const d = Math.hypot(f.x - h.x, f.y - h.y);
      if (!near || d < near.d) near = { x: f.x, y: f.y, d };
    }
    if (!near || near.d > 520) sim.hero.setDragTarget(h.x, h.y - 120);
    else sim.hero.setDragTarget(null);
    cardCd -= dt;
    if (near && near.d < 500 && cardCd <= 0) {
      let best = -1;
      sim.deck.hand.forEach((id, i) => { if (sim.deck.canAfford(id) && (best < 0 || sim.deck.costOf(id) < sim.deck.costOf(sim.deck.hand[best]))) best = i; });
      if (best >= 0) { sim.deck.play(best, near.x, near.y); cardCd = 1.5; }
    }
    sim.update(dt);
  }
  return { phase: w.phase, time: w.stats.time, kills: w.stats.kills, hpLeft: Math.round(w.hero.hp), cards: w.stats.cardsPlayed, zone: w.zoneIndex };
}
