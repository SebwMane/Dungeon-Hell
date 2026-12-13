import type { Element } from './elements';

export type CreatureType = 'bestia' | 'humanoide' | 'demonio' | 'elemental';

export const TYPE_NAMES: Record<CreatureType, string> = {
  bestia: 'Bestia', humanoide: 'Humanoide', demonio: 'Demonio', elemental: 'Elemental',
};

export interface EnemyDef {
  id: string;
  name: string;
  token: string;
  element: Element;
  type: CreatureType;
  hp: number;
  speed: number;
  radius: number;
  mass: number;
  meleeDps: number;
  ranged?: { interval: number; damage: number; speed: number; keep: number };
}

export const ENEMIES: Record<string, EnemyDef> = {
  rata: { id: 'rata', name: 'Rata de cripta', token: 'rata', element: 'bruma', type: 'bestia', hp: 30, speed: 72, radius: 16, mass: 0.8, meleeDps: 12 },
  encapuchado: {
    id: 'encapuchado', name: 'Acólito de bruma', token: 'encapuchado', element: 'bruma', type: 'humanoide', hp: 48, speed: 42, radius: 18, mass: 1, meleeDps: 5,
    ranged: { interval: 2.4, damage: 9, speed: 260, keep: 260 },
  },
  bruto: { id: 'bruto', name: 'Bruto sombrío', token: 'bruto', element: 'bruma', type: 'demonio', hp: 160, speed: 34, radius: 25, mass: 2.6, meleeDps: 15 }, // v0.11: golpe 18 -> 15
  sabueso: { id: 'sabueso', name: 'Sabueso de magma', token: 'sabueso', element: 'fuego', type: 'bestia', hp: 40, speed: 90, radius: 18, mass: 1, meleeDps: 10 },
  engendro: { id: 'engendro', name: 'Engendro de lava', token: 'engendro', element: 'fuego', type: 'elemental', hp: 70, speed: 50, radius: 19, mass: 1.4, meleeDps: 14 },
  piromante: {
    id: 'piromante', name: 'Piromante caótico', token: 'piromante', element: 'fuego', type: 'humanoide', hp: 56, speed: 40, radius: 18, mass: 1, meleeDps: 5,
    ranged: { interval: 2.2, damage: 11, speed: 270, keep: 250 },
  },
  ballestero: {
    id: 'ballestero', name: 'Ballestero corrupto', token: 'ballestero', element: 'bruma', type: 'humanoide', hp: 64, speed: 38, radius: 18, mass: 1.1, meleeDps: 5,
    ranged: { interval: 2.7, damage: 13, speed: 330, keep: 300 },
  },
};

export interface BossDef {
  id: string;
  name: string;
  title: string;
  token: string;
  icon: string;
  element: Element;
  type: CreatureType;
  hp: number;
  radius: number;
  mass: number;
  charge: { telegraph: number; speed: number; damage: number };
  volley: { bursts: number; bolts: number; spread: number; damage: number; speed: number; gap: number; windup: number };
  summon: { type: string; count: number };
  idle: number;
  /** Daño que recibe de lo que no es su debilidad (flechas normales, choques, elementos neutrales). Obliga a llevar el elemento correcto. */
  neutralTaken: number;
}

export const BOSSES: Record<string, BossDef> = {
  morak: {
    id: 'morak', name: 'Morak', title: 'Guardián del Umbral', token: 'morak', icon: 'morak_icon', element: 'bruma', type: 'demonio',
    // v0.11: vida 1350 -> 1250, embestida 30 -> 26 y aviso 1.4 -> 1.6 s; la ráfaga ahora avisa 0.8 s antes
    hp: 1250, radius: 46, mass: 6,
    charge: { telegraph: 1.6, speed: 540, damage: 26 },
    volley: { bursts: 3, bolts: 5, spread: 0.55, damage: 10, speed: 250, gap: 0.6, windup: 0.8 },
    summon: { type: 'rata', count: 3 },
    idle: 1.3,
    neutralTaken: 0.65,
  },
  forjador: {
    id: 'forjador', name: 'Forjador Infernal', title: 'Señor del Abismo', token: 'forjador', icon: 'forjador_icon', element: 'fuego', type: 'demonio',
    // v0.11: vida 2000 -> 1850, embestida 34 -> 30 y aviso 1.2 -> 1.4 s; la ráfaga avisa 0.7 s antes
    hp: 1850, radius: 46, mass: 7,
    charge: { telegraph: 1.4, speed: 560, damage: 30 },
    volley: { bursts: 3, bolts: 6, spread: 0.7, damage: 11, speed: 270, gap: 0.55, windup: 0.7 },
    summon: { type: 'sabueso', count: 2 },
    idle: 1.1,
    neutralTaken: 0.65,
  },
};
