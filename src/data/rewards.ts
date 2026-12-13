export interface RewardTable {
  gold: number;
  essence: number;
  keys: number;
  xp: number;
  cards: { id: string; fragments: number; label: string }[];
}

export const REWARD_TABLES: Record<string, RewardTable> = {
  umbral_boss: {
    gold: 1250, essence: 150, keys: 1, xp: 350,
    cards: [
      { id: 'escudero', fragments: 20, label: '+20 fragmentos' },
      { id: 'meteoro', fragments: 10, label: '+10 fragmentos' },
      { id: 'ariete', fragments: 15, label: '+15 fragmentos' },
    ],
  },
  lava_boss: {
    gold: 1800, essence: 220, keys: 1, xp: 480,
    cards: [
      { id: 'lluvia', fragments: 15, label: '+15 fragmentos' },
      { id: 'golem', fragments: 10, label: '+10 fragmentos' },
      { id: 'torrente', fragments: 15, label: '+15 fragmentos' },
    ],
  },
  // Torre del Caos: un premio por piso, mayor cuanto más alto.
  torre_1: { gold: 600, essence: 80, keys: 0, xp: 200, cards: [{ id: 'flecha', fragments: 10, label: '+10 fragmentos' }, { id: 'trampa', fragments: 10, label: '+10 fragmentos' }, { id: 'rafaga', fragments: 10, label: '+10 fragmentos' }] },
  torre_2: { gold: 900, essence: 120, keys: 1, xp: 280, cards: [{ id: 'muro', fragments: 12, label: '+12 fragmentos' }, { id: 'empellon', fragments: 12, label: '+12 fragmentos' }, { id: 'totem', fragments: 12, label: '+12 fragmentos' }] },
  torre_3: { gold: 1300, essence: 170, keys: 1, xp: 380, cards: [{ id: 'meteoro', fragments: 15, label: '+15 fragmentos' }, { id: 'golem', fragments: 15, label: '+15 fragmentos' }, { id: 'escudero', fragments: 15, label: '+15 fragmentos' }] },
  torre_4: { gold: 2200, essence: 300, keys: 2, xp: 600, cards: [{ id: 'torrente', fragments: 20, label: '+20 fragmentos' }, { id: 'lluvia', fragments: 20, label: '+20 fragmentos' }, { id: 'ariete', fragments: 20, label: '+20 fragmentos' }] },
};
