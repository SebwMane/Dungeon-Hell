import { describe, expect, it } from 'vitest';
import { elementMult } from '../src/data/elements';
import { STARTING_DECK } from '../src/data/cards';
import { LEVEL_ORDER } from '../src/data/levels';
import { BOUNDS } from '../src/data/layout';
import { CombatLoopController } from '../src/simulation/CombatLoopController';
import { ELIXIR_MAX } from '../src/simulation/cards/ElixirAndDeckSystem';
import { playBot } from './bot';

const setup = (levelId = 'umbral', deck = STARTING_DECK) => ({ levelId, deck: [...deck], levels: {}, bonusElixir: 0, bonusHp: 0 });

describe('elementos', () => {
  it('cada elemento vence al siguiente del ciclo y pierde con el anterior', () => {
    expect(elementMult('agua', 'fuego')).toBe(2);
    expect(elementMult('fuego', 'bruma')).toBe(2);
    expect(elementMult('bruma', 'piedra')).toBe(2);
    expect(elementMult('piedra', 'agua')).toBe(2);
    expect(elementMult('fuego', 'agua')).toBe(0.5);
    expect(elementMult('neutro', 'fuego')).toBe(1);
    expect(elementMult('agua', 'bruma')).toBe(1);
  });

  it('el daño aplica la ventaja y mata al llegar a cero', () => {
    const sim = new CombatLoopController(setup());
    const e = sim.ai.spawnEnemy('sabueso', 270, 1800); // fuego, 40 de vida
    const dealt = sim.world.damageBody(e, 15, 'agua');
    expect(dealt).toBe(30);
    expect(e.dead).toBe(false);
    sim.world.damageBody(e, 15, 'agua');
    expect(e.dead).toBe(true);
    expect(sim.world.stats.superEffective).toBe(2);
  });
});

describe('elixir y mano', () => {
  it('se regenera con el tiempo sin pasar del máximo', () => {
    const sim = new CombatLoopController(setup());
    const start = sim.deck.elixir;
    sim.deck.update(2);
    expect(sim.deck.elixir).toBeCloseTo(start + 1, 5);
    sim.deck.update(100);
    expect(sim.deck.elixir).toBe(ELIXIR_MAX);
  });

  it('jugar una carta cobra su coste y la manda al final del ciclo', () => {
    const sim = new CombatLoopController(setup());
    sim.deck.addElixir(10);
    const id = sim.deck.hand[0];
    const before = sim.deck.elixir;
    const h = sim.world.hero;
    expect(sim.deck.play(0, h.x, h.y - 100)).toBe(true);
    expect(sim.deck.elixir).toBeCloseTo(before - sim.deck.costOf(id), 5);
    expect(sim.deck.queue[sim.deck.queue.length - 1]).toBe(id);
  });

  it('rechaza una carta sin elixir suficiente', () => {
    const sim = new CombatLoopController(setup());
    sim.deck.elixir = 0;
    const h = sim.world.hero;
    expect(sim.deck.play(0, h.x, h.y - 100)).toBe(false);
  });
});

describe('empuje', () => {
  it('un empujón fuerte contra el muro hace daño y avisa', () => {
    const sim = new CombatLoopController(setup());
    const e = sim.ai.spawnEnemy('bruto', BOUNDS.right - 40, 1800);
    let slams = 0;
    sim.bus.on('OnWallSlam', () => slams++);
    const hp = e.hp;
    sim.lanes.impulse(e, 900 * e.mass, 0);
    for (let i = 0; i < 30; i++) sim.lanes.move(e, 0, 0, 1 / 60);
    expect(slams).toBe(1);
    expect(e.hp).toBeLessThan(hp);
  });

  it('un empujón suave no cuenta como choque', () => {
    const sim = new CombatLoopController(setup());
    const e = sim.ai.spawnEnemy('bruto', BOUNDS.right - 40, 1800);
    let slams = 0;
    sim.bus.on('OnWallSlam', () => slams++);
    sim.lanes.impulse(e, 50 * e.mass, 0);
    for (let i = 0; i < 30; i++) sim.lanes.move(e, 0, 0, 1 / 60);
    expect(slams).toBe(0);
  });
});

describe('partida completa con un jugador automático', () => {
  for (const id of LEVEL_ORDER) {
    it(`${id}: corre 10 minutos de juego sin errores`, () => {
      // El bot es simple a propósito: solo comprueba que la simulación no se rompe.
      // Medir si el nivel se puede ganar es trabajo de la fase de balance.
      const r = playBot(setup(id), 600, 'habil');
      expect(r.time).toBeGreaterThan(0);
      expect(r.kills).toBeGreaterThan(0);
    });
  }
});

describe('línea de tiro', () => {
  it('un pilar delgado entre dos puntos lejanos tapa el tiro', async () => {
    const { segmentHitsRect } = await import('../src/core/math');
    // caso real del Abismo de Lava: un piromante detrás del pilar quedaba "con tiro" y la zona no terminaba
    expect(segmentHitsRect(432, 1356, 262, 1532, { x: 250, y: 1470, w: 40, h: 40 })).toBe(true);
    expect(segmentHitsRect(0, 0, 100, 0, { x: 40, y: 5, w: 10, h: 10 })).toBe(false);
    expect(segmentHitsRect(0, 0, 100, 0, { x: 40, y: 5, w: 10, h: 10 }, 6)).toBe(true);
  });
});
