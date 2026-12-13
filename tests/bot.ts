import { CombatLoopController, type BattleSetup } from '../src/simulation/CombatLoopController';
import { STARTING_DECK } from '../src/data/cards';

export function setup(levelId: string, extra: Partial<BattleSetup> = {}): BattleSetup {
  return { levelId, deck: [...STARTING_DECK], levels: {}, bonusElixir: 0, bonusHp: 0, ...extra };
}

/**
 * Bot sencillo: avanza hasta que empieza un encuentro, se queda quieto para disparar
 * y juega cartas sobre el enemigo más cercano cuando tiene elixir.
 * Devuelve la fase final y el tiempo simulado.
 */
export function runBot(sim: CombatLoopController, maxSeconds = 240, opts: { cards?: boolean } = {}) {
  const w = sim.world;
  const dt = 1 / 60;
  let t = 0;
  let cardCd = 0;
  let lastY = w.hero.y, stuckT = 0, sideT = 0, side = 1;
  while (t < maxSeconds && w.phase !== 'victory' && w.phase !== 'defeat') {
    const h = w.hero;
    const hostiles = w.hostiles();
    if (w.phase === 'explore' || w.phase === 'intro') {
      // Avanza; si no progresa (pilar, muro), rodea por un costado un momento.
      stuckT = h.y < lastY - 0.5 ? 0 : stuckT + dt;
      lastY = h.y;
      if (stuckT > 0.3 && sideT <= 0) {
        sideT = 0.5;
        // Rodea por el lado sin lava; si ninguno tiene, hacia el centro.
        const lavaL = sim.lanes.lavaAt(h.x - 50, h.y - 20), lavaR = sim.lanes.lavaAt(h.x + 50, h.y - 20);
        side = lavaL && !lavaR ? 1 : lavaR && !lavaL ? -1 : h.x < 270 ? 1 : -1;
      }
      if (sideT > 0) { sideT -= dt; sim.hero.setKeys(side, -0.3); } else sim.hero.setKeys(0, -1);
    } else {
      // Retrocede si alguien está muy cerca; si no, quieto para disparar.
      const close = hostiles.find((e) => Math.hypot(e.x - h.x, e.y - h.y) < 110);
      const canBack = h.y < w.level.length - 40 && !sim.lanes.lavaAt(h.x, h.y + 50);
      // Si retrocede, vuelve hacia el centro del pasillo (lejos de la lava de los bordes).
      sim.hero.setKeys(close && canBack ? Math.sign(270 - h.x) * 0.4 : 0, close && canBack ? 1 : 0);
    }
    cardCd -= dt;
    if (opts.cards !== false && cardCd <= 0 && hostiles.length) {
      const target = hostiles.reduce((a, b) => (Math.hypot(a.x - h.x, a.y - h.y) < Math.hypot(b.x - h.x, b.y - h.y) ? a : b));
      for (let s = 0; s < 4; s++) {
        if (sim.deck.canAfford(sim.deck.hand[s]) && sim.deck.play(s, target.x, target.y)) { cardCd = 1.5; break; }
      }
    }
    sim.update(dt);
    t += dt;
  }
  return { phase: w.phase, time: t };
}
