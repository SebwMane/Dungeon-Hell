import { CARDS, STARTING_DECK } from '../../data/cards';

// Guardado local del perfil. Si el navegador no permite localStorage, se juega sin guardar.
const KEY = 'umbral-demo-perfil-v1';

export interface Profile {
  level: number;
  xp: number;
  gold: number;
  essence: number;
  keys: number;
  /** Gemas: solo visuales por ahora (no se ganan ni se gastan). */
  gems?: number;
  deck: string[];
  cards: Record<string, { level: number; fragments: number }>;
  roomsCleared: string[];
  stats: Record<string, number>;
  contractsClaimed: string[];
  pendingBlessings: string[];
  trophies: number;
  chestReadyAt: number;
}

export const defaultProfile = (): Profile => ({
  level: 1, xp: 0, gold: 300, essence: 60, keys: 0,
  deck: [...STARTING_DECK],
  cards: Object.fromEntries(Object.keys(CARDS).map((id) => [id, { level: 1, fragments: 0 }])),
  roomsCleared: [], stats: {}, contractsClaimed: [], pendingBlessings: [], trophies: 0, chestReadyAt: 0,
});

export const SaveService = {
  load(): Profile {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = { ...defaultProfile(), ...JSON.parse(raw) } as Profile;
        // Migración: cartas nuevas y nombres de sala de la versión anterior
        for (const id of Object.keys(CARDS)) if (!p.cards[id]) p.cards[id] = { level: 1, fragments: 0 };
        p.roomsCleared = p.roomsCleared.map((r) => (r === 'sala1' ? 'umbral' : r));
        p.deck = p.deck.filter((id) => CARDS[id]);
        if (p.deck.length !== 5) p.deck = [...STARTING_DECK];
        return p;
      }
    } catch {
      /* sin almacenamiento disponible */
    }
    return defaultProfile();
  },
  save(p: Profile): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(p));
    } catch {
      /* sin almacenamiento disponible */
    }
  },
  reset(): Profile {
    const p = defaultProfile();
    this.save(p);
    return p;
  },
};
