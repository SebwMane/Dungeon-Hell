import type { Element } from './elements';

// Definiciones declarativas de cartas: el balance se ajusta aquí, sin tocar sistemas.
export type CardKind = 'unit' | 'spell';
export type CardEffect =
  | 'tank' | 'ram' | 'repulse' | 'lateral' | 'magnet'
  | 'imbue' | 'wall' | 'torrent' | 'golem' | 'rain' | 'meteor' | 'trap';

export interface CardDef {
  id: string;
  name: string;
  short: string;
  kind: CardKind;
  role: string;
  cost: number;
  element: Element;
  effect: CardEffect;
  desc: string;
  texture: string;
  stats: Record<string, number>;
}

export const CARDS: Record<string, CardDef> = {
  escudero: {
    id: 'escudero', name: 'Escudero de Basalto', short: 'ESCUDERO', kind: 'unit', role: 'Esbirro / Tanque', element: 'piedra',
    cost: 3, effect: 'tank', texture: 'card_escudero',
    desc: 'Bloquea el paso y absorbe daño. Frena las embestidas de los jefes.',
    stats: { hp: 300, life: 20, dps: 12, radius: 26 },
  },
  ariete: {
    id: 'ariete', name: 'Ariete Errante', short: 'ARIETE', kind: 'unit', role: 'Esbirro / Embiste', element: 'piedra',
    cost: 2, effect: 'ram', texture: 'card_ariete',
    desc: 'Corre hacia adelante desde el héroe y empuja a los enemigos que choca.',
    stats: { speed: 380, damage: 22, push: 560, hits: 4, radius: 22, range: 520 },
  },
  rafaga: {
    id: 'rafaga', name: 'Ráfaga Repulsora', short: 'RÁFAGA', kind: 'spell', role: 'Hechizo / Empuje', element: 'bruma',
    cost: 2, effect: 'repulse', texture: 'card_rafaga',
    desc: 'Empuja todo lo del área lejos del héroe y corta embestidas.',
    stats: { radius: 120, push: 620, damage: 8 },
  },
  empellon: {
    id: 'empellon', name: 'Empellón Lateral', short: 'EMPELLÓN', kind: 'spell', role: 'Hechizo / Desvío', element: 'neutro',
    cost: 3, effect: 'lateral', texture: 'card_empellon',
    desc: 'Lanza a los enemigos de costado: contra un muro, a otro carril o a la lava.',
    stats: { radius: 110, push: 700, damage: 6 },
  },
  totem: {
    id: 'totem', name: 'Tótem Imán de Bruma', short: 'TÓTEM', kind: 'unit', role: 'Estructura / Control', element: 'bruma',
    cost: 3, effect: 'magnet', texture: 'card_totem',
    desc: 'Atrae y agrupa enemigos cercanos durante unos segundos.',
    stats: { hp: 150, life: 7, radius: 22, pullRadius: 165, pull: 230 },
  },
  // Agua / Hielo
  flecha: {
    id: 'flecha', name: 'Flecha Helada', short: 'FLECHA', kind: 'spell', role: 'Hechizo / Mejora del héroe', element: 'agua',
    cost: 2, effect: 'imbue', texture: 'card_flecha',
    desc: 'Tus próximas 8 flechas son de hielo: daño de agua y ralentizan.',
    stats: { shots: 8, slow: 0.6, slowTime: 1.6, bonus: 4 }, // v0.11: 12 -> 8 flechas y frena menos (velocidad x0,4 -> x0,6)
  },
  muro: {
    id: 'muro', name: 'Muro de Escarcha', short: 'MURO', kind: 'unit', role: 'Estructura / Bloqueo', element: 'agua',
    cost: 2, effect: 'wall', texture: 'card_muro',
    desc: 'Levanta un muro de hielo que bloquea el paso y congela a quien lo toca.',
    stats: { hp: 180, life: 7, radius: 24, width: 130 }, // v0.11: vida 220 -> 180, dura 9 -> 7 s
  },
  torrente: {
    id: 'torrente', name: 'Torrente', short: 'TORRENTE', kind: 'spell', role: 'Hechizo / Ola', element: 'agua',
    cost: 3, effect: 'torrent', texture: 'card_torrente',
    desc: 'Una ola recorre la columna hacia adelante y arrastra a los enemigos.',
    stats: { width: 150, length: 420, push: 520, damage: 16 },
  },
  golem: {
    id: 'golem', name: 'Gólem de Hielo', short: 'GÓLEM', kind: 'unit', role: 'Esbirro / Tanque congelante', element: 'agua',
    cost: 4, effect: 'golem', texture: 'card_golem',
    desc: 'Tanque pesado que golpea y congela. Resiste mucho daño.',
    stats: { hp: 340, life: 22, dps: 15, radius: 28, freeze: 0.8 }, // v0.11: vida 420 -> 340, daño 18 -> 15
  },
  lluvia: {
    id: 'lluvia', name: 'Lluvia Gélida', short: 'LLUVIA', kind: 'spell', role: 'Hechizo / Área lenta', element: 'agua',
    cost: 3, effect: 'rain', texture: 'card_lluvia',
    desc: 'Granizo en un área: daño continuo y ralentiza mucho.',
    stats: { radius: 125, dps: 14, duration: 4.5, slow: 0.5 },
  },
  // Fuego
  meteoro: {
    id: 'meteoro', name: 'Meteoro', short: 'METEORO', kind: 'spell', role: 'Hechizo / Explosión', element: 'fuego',
    cost: 4, effect: 'meteor', texture: 'card_meteoro',
    desc: 'Cae tras un instante: gran daño de fuego en área y quemadura.',
    stats: { radius: 100, damage: 80, delay: 0.7, push: 380 }, // v0.11: daño 70 -> 80
  },
  trampa: {
    id: 'trampa', name: 'Trampa Ígnea', short: 'TRAMPA', kind: 'unit', role: 'Trampa / Fuego', element: 'fuego',
    cost: 2, effect: 'trap', texture: 'card_trampa',
    desc: 'Se activa al pisarla: explota en fuego y deja quemadura.',
    stats: { radius: 22, damage: 55, blast: 90, life: 18 }, // v0.11: daño 45 -> 55, radio 85 -> 90
  },
};

// v0.11: el mazo inicial traía dos cartas de piedra, que hacen la mitad de daño a la bruma del Umbral (la
// primera sala). Ahora trae fuego, que le hace el doble. Solo afecta a partidas nuevas.
export const STARTING_DECK = ['escudero', 'trampa', 'rafaga', 'empellon', 'meteoro'];
export const DECK_SIZE = 5;

// Cada nivel de carta suma un 10 % a sus valores principales.
export const levelMultiplier = (level: number) => 1 + 0.1 * (level - 1);
