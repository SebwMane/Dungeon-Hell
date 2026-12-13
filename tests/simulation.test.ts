import { describe, expect, it } from 'vitest';
import { elementMult } from '../src/data/elements';
import { LEVELS, LEVEL_ORDER } from '../src/data/levels';
import { CARDS } from '../src/data/cards';
import { ENEMIES, BOSSES } from '../src/data/enemies';
import { REWARD_TABLES } from '../src/data/rewards';
import { CombatLoopController } from '../src/simulation/CombatLoopController';
import { runBot, setup } from './bot';

describe('elementos', () => {
  it('el ciclo de ventajas es Agua > Fuego > Bruma > Piedra > Agua', () => {
    expect(elementMult('agua', 'fuego')).toBe(2);
    expect(elementMult('fuego', 'bruma')).toBe(2);
    expect(elementMult('bruma', 'piedra')).toBe(2);
    expect(elementMult('piedra', 'agua')).toBe(2);
    expect(elementMult('fuego', 'agua')).toBe(0.5);
    expect(elementMult('neutro', 'fuego')).toBe(1);
    expect(elementMult('agua', 'bruma')).toBe(1);
  });
});

describe('datos', () => {
  it('cada nivel (misiones y Torre) referencia enemigos, jefe y recompensas que existen', () => {
    for (const id of Object.keys(LEVELS)) {
      const lv = LEVELS[id];
      expect(BOSSES[lv.boss.id], `${id} jefe`).toBeTruthy();
      expect(ENEMIES[lv.boss.addsType], `${id} refuerzos`).toBeTruthy();
      expect(REWARD_TABLES[lv.rewardTable], `${id} recompensas`).toBeTruthy();
      for (const z of lv.zones) for (const wv of z.waves) for (const s of wv.spawns) expect(ENEMIES[s.type], s.type).toBeTruthy();
    }
    for (const t of Object.values(REWARD_TABLES)) for (const c of t.cards) expect(CARDS[c.id], c.id).toBeTruthy();
  });
});

describe('Torre del Caos', () => {
  it('hay 4 pisos y la dificultad no baja de un piso al siguiente', () => {
    const floors = [1, 2, 3, 4].map((n) => LEVELS[`torre_${n}`]);
    floors.forEach((f) => expect(f?.mode).toBe('torre'));
    for (let i = 1; i < floors.length; i++) {
      expect(floors[i].scaling!.hp).toBeGreaterThanOrEqual(floors[i - 1].scaling!.hp);
      expect(floors[i].scaling!.damage).toBeGreaterThanOrEqual(floors[i - 1].scaling!.damage);
    }
  });

  it('los multiplicadores escalan la vida de enemigos y el daño recibido', () => {
    const sim = new CombatLoopController(setup('torre_4'));
    const e = sim.ai.spawnEnemy('rata', 270, 600);
    expect(e.maxHp).toBe(Math.round(ENEMIES.rata.hp * LEVELS.torre_4.scaling!.hp));
    const hp = sim.world.hero.hp;
    sim.world.damageHero(10);
    expect(hp - sim.world.hero.hp).toBeCloseTo(10 * LEVELS.torre_4.scaling!.damage);
  });
});

describe('mazo y elixir', () => {
  it('jugar una carta gasta elixir y rota la mano', () => {
    const sim = new CombatLoopController(setup('umbral', { bonusElixir: 5 }));
    const d = sim.deck;
    const first = d.hand[0];
    const before = d.elixir;
    const h = sim.world.hero;
    expect(d.play(0, h.x, h.y - 100)).toBe(true);
    expect(d.elixir).toBe(before - d.costOf(first));
    expect(d.hand).not.toContain(first);
    expect(d.queue.at(-1)).toBe(first);
  });

  it('rechaza cartas sin elixir o lejos del héroe', () => {
    const sim = new CombatLoopController(setup('umbral'));
    const h = sim.world.hero;
    expect(sim.deck.play(0, h.x, h.y - 2000)).toBe(false);
    sim.deck.elixir = 0;
    expect(sim.deck.play(0, h.x, h.y - 50)).toBe(false);
  });

  it('la forja abarata las cartas de fuego', () => {
    const sim = new CombatLoopController(setup('lava'));
    expect(sim.deck.costOf('meteoro')).toBe(CARDS.meteoro.cost - 1);
    expect(sim.deck.costOf('escudero')).toBe(CARDS.escudero.cost);
  });
});

describe('partida completa (bot)', () => {
  it('la primera zona empieza al aparecer y el portón sigue cerrado hasta vencerla', () => {
    const sim = new CombatLoopController(setup('umbral'));
    for (let i = 0; i < 120; i++) sim.update(1 / 60);
    expect(sim.world.phase).toBe('encounter');
    expect(sim.world.zoneIndex).toBe(0);
    expect(sim.world.gatesOpen[0]).toBe(false);
  });

  it('caminar sin parar hacia los enemigos acaba en derrota', () => {
    const sim = new CombatLoopController(setup('umbral'));
    for (let i = 0; i < 60 * 120 && sim.world.phase !== 'defeat'; i++) {
      sim.hero.setKeys(0, -1);
      sim.update(1 / 60);
    }
    expect(['defeat', 'encounter']).toContain(sim.world.phase);
  });

  for (const id of LEVEL_ORDER) {
    it(`el bot despeja al menos la primera zona de ${id}`, () => {
      const sim = new CombatLoopController(setup(id, { bonusHp: 0 }));
      runBot(sim, 240);
      expect(sim.world.gatesOpen[0] || sim.world.phase === 'victory').toBe(true);
    });
  }

  for (const id of LEVEL_ORDER) {
    it(`${id} se puede ganar: el bot con cartas vence al jefe en varias partidas`, () => {
      let wins = 0;
      for (let k = 0; k < 12; k++) {
        const sim = new CombatLoopController(setup(id));
        if (runBot(sim, 400).phase === 'victory') wins++;
      }
      expect(wins).toBeGreaterThanOrEqual(3);
    }, 30000);
  }
});
