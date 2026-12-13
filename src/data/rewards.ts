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
};
