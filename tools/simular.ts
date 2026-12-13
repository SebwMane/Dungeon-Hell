// Simulador de balance: juega muchas partidas por nivel, mazo y perfil de jugador, y escribe una tabla.
// Uso: npx vite-node tools/simular.ts [partidas] [archivo.json]
import { writeFileSync } from 'node:fs';
import { playBot, type BotProfile, type BotResult } from '../tests/bot';

export const DECKS: Record<string, string[]> = {
  inicial: ['escudero', 'trampa', 'rafaga', 'empellon', 'meteoro'],
  inicial_v010: ['escudero', 'ariete', 'rafaga', 'empellon', 'totem'],
  agua: ['flecha', 'muro', 'torrente', 'golem', 'lluvia'],
  fuego: ['meteoro', 'trampa', 'ariete', 'rafaga', 'empellon'],
  mixto: ['flecha', 'meteoro', 'empellon', 'escudero', 'torrente'],
};

const N = Number(process.argv[2] ?? 150);
const out = process.argv[3] ?? 'sim.json';
const rows: Record<string, unknown>[] = [];
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

for (const level of ['umbral', 'lava']) {
  for (const profile of ['habil', 'novato'] as BotProfile[]) {
    for (const [deckName, deck] of Object.entries(DECKS)) {
      const rs: BotResult[] = [];
      for (let i = 0; i < N; i++) rs.push(playBot({ levelId: level, deck, levels: {}, bonusElixir: 0, bonusHp: 0 }, 900, profile));
      const wins = rs.filter((r) => r.win);
      const losses = rs.filter((r) => !r.win);
      const where = [1, 2, 3, 4].map((z) => losses.filter((r) => r.zone === z).length / N);
      rows.push({
        level, profile, deck: deckName, n: N,
        winRate: wins.length / N,
        minutes: avg(rs.map((r) => r.time)) / 60,
        minutesWin: avg(wins.map((r) => r.time)) / 60,
        hpLeftWin: avg(wins.map((r) => r.hpLeft / r.maxHp)),
        lossAt: { zona1: where[0], zona2: where[1], zona3: where[2], jefe: where[3] },
        bossHpLeftOnLoss: avg(losses.filter((r) => r.reachedBoss).map((r) => r.bossHpLeft)),
        cards: avg(rs.map((r) => r.cards)),
        slams: avg(rs.map((r) => r.wallSlams)),
        x2: avg(rs.map((r) => r.superEffective)),
        hazardKills: avg(rs.map((r) => r.hazardKills)),
        dmgShare: [0, 1, 2, 3].map((z) => avg(rs.map((r) => r.dmgByZone[z])) / Math.max(1, avg(rs.map((r) => r.damageTaken)))),
        timeout: rs.filter((r) => !r.win && r.phase !== 'defeat').length / N,
      });
      const r = rows[rows.length - 1] as { winRate: number; minutes: number };
      console.log(level.padEnd(7), profile.padEnd(7), deckName.padEnd(8), `victorias ${(r.winRate * 100).toFixed(0)}%`, `${r.minutes.toFixed(1)} min`, JSON.stringify((rows[rows.length - 1] as { lossAt: unknown }).lossAt));
    }
  }
}
writeFileSync(out, JSON.stringify(rows, null, 1));
