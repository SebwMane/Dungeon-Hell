import { it } from 'vitest';
import { CombatLoopController } from '../src/simulation/CombatLoopController';
import { LEVELS } from '../src/data/levels';
import { runBot, setup } from './bot';

// Informe de balance: cuántas partidas gana el bot por nivel con el mazo inicial.
// Solo corre con `npm run balance` (tarda unos segundos).
it.skipIf(!process.env.BALANCE)('informe de balance', () => {
  const runs = Number(process.env.BALANCE_RUNS ?? 30);
  const rows: string[] = [];
  for (const id of Object.keys(LEVELS)) {
    let wins = 0, time = 0, hpLeft = 0;
    for (let k = 0; k < runs; k++) {
      const sim = new CombatLoopController(setup(id));
      const r = runBot(sim, 400);
      if (r.phase === 'victory') { wins++; time += r.time; hpLeft += sim.world.hero.hp / sim.world.hero.maxHp; }
    }
    const pct = Math.round((wins / runs) * 100);
    rows.push(`${id.padEnd(9)} gana ${String(pct).padStart(3)}%` + (wins ? `  ·  ${Math.round(time / wins)} s  ·  vida final ${Math.round((hpLeft / wins) * 100)}%` : ''));
  }
  console.log('\nBalance (bot, mazo inicial, cartas nivel 1)\n' + rows.join('\n'));
}, 300000);
