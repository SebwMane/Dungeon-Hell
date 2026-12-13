import type { Rect } from '../core/math';
import type { Element } from './elements';
import { TOWER_LEVELS } from './tower';

// Niveles recorribles, declarativos. Coordenadas: x de 40 a 500, y de 0 (salida, arriba) a length (inicio, abajo).
export interface Hazard { kind: 'lava' | 'water' | 'spikes' | 'grate'; x: number; y: number; w: number; h: number; dps: number; on?: number; off?: number }
export interface Solid extends Rect { tall: boolean }
export interface SpawnEvent { t: number; type: string; x: number; y: number }
export interface WaveDef { spawns: SpawnEvent[] }
export interface ZoneDef { name: string; top: number; bottom: number; waves: WaveDef[]; gate: Rect | null; upgradeOnClear?: string }
export interface LevelDef {
  id: string;
  order: number;
  name: string;
  subtitle: string;
  objective: string;
  theme: 'piedra' | 'lava';
  mainElement: Element;
  length: number;
  start: { x: number; y: number };
  solids: Solid[];
  hazards: Hazard[];
  zones: ZoneDef[];
  boss: { id: string; homeY: number; arenaBottom: number; addsEvery: number; addsType: string };
  ricochet: boolean;
  fireCostDelta: number;
  terrainText: string;
  creatures: string[];
  recommended: string;
  rewardTable: string;
  thumb: string;
  /** Multiplicadores de dificultad (la Torre los usa; las misiones no). */
  scaling?: { hp: number; damage: number; bossHp: number };
  mode?: 'mision' | 'torre';
}

const low = (x: number, y: number, w: number, h: number): Solid => ({ x, y, w, h, tall: false });
const tall = (x: number, y: number, w: number, h: number): Solid => ({ x, y, w, h, tall: true });
const gate = (y: number): Rect => ({ x: 40, y, w: 460, h: 26 });
const s = (t: number, type: string, x: number, y: number) => ({ t, type, x, y });

export const LEVELS: Record<string, LevelDef> = {
  umbral: {
    id: 'umbral', order: 1, name: 'Sala 1', subtitle: 'El Umbral de Piedra',
    objective: 'Atraviesa las tres galerías y derrota a Morak, Guardián del Umbral', theme: 'piedra', mainElement: 'bruma',
    length: 2000, start: { x: 151, y: 1935 }, ricochet: true, fireCostDelta: 0, thumb: 'level_umbral',
    terrainText: 'Muros bajos dividen los carriles. En el carril izquierdo tus flechas rebotan; a la derecha hay pinchos y pilares.',
    creatures: ['rata', 'encapuchado', 'bruto'], recommended: 'Criaturas de bruma: el fuego les hace el doble. La piedra les hace la mitad.',
    rewardTable: 'umbral_boss',
    solids: [
      low(261, 1560, 18, 130), low(261, 1780, 18, 100),
      low(261, 1180, 18, 150), tall(446, 1290, 54, 54), tall(278, 1060, 50, 46),
      low(261, 520, 18, 140), low(261, 760, 18, 110), tall(60, 820, 50, 50),
    ],
    hazards: [
      { kind: 'spikes', x: 300, y: 1150, w: 170, h: 60, dps: 30, on: 1.6, off: 1.8 },
      { kind: 'spikes', x: 60, y: 640, w: 170, h: 60, dps: 30, on: 1.5, off: 1.9 },
    ],
    zones: [
      {
        name: 'La entrada', top: 1450, bottom: 2000, gate: gate(1424),
        waves: [
          { spawns: [s(0.3, 'rata', 151, 1490), s(0.6, 'rata', 200, 1480), s(1.4, 'rata', 389, 1480), s(1.9, 'rata', 430, 1490), s(3.2, 'rata', 151, 1480), s(3.5, 'rata', 389, 1480)] },
          { spawns: [s(0.3, 'encapuchado', 270, 1500), s(0.8, 'rata', 120, 1480), s(1.0, 'rata', 180, 1480), s(1.6, 'rata', 360, 1480), s(1.8, 'rata', 420, 1480)] },
        ],
      },
      {
        name: 'Galería de pinchos', top: 950, bottom: 1424, gate: gate(924), upgradeOnClear: 'perforante',
        waves: [
          { spawns: [s(0.3, 'encapuchado', 151, 1000), s(0.8, 'bruto', 389, 990), s(1.5, 'rata', 360, 1010), s(1.7, 'rata', 430, 1000)] },
          { spawns: [s(0.3, 'encapuchado', 389, 985), s(0.6, 'bruto', 151, 985), s(1.5, 'rata', 120, 1000), s(1.7, 'rata', 200, 1000), s(2.2, 'rata', 389, 1000)] },
        ],
      },
      {
        name: 'Marea escalonada', top: 450, bottom: 924, gate: gate(424),
        waves: [
          { spawns: [s(0.3, 'rata', 130, 500), s(0.5, 'rata', 190, 500), s(0.7, 'rata', 360, 500), s(0.9, 'rata', 420, 500), s(1.8, 'encapuchado', 151, 480), s(2.0, 'encapuchado', 389, 480)] },
          { spawns: [s(0.3, 'bruto', 151, 490), s(0.6, 'bruto', 389, 490), s(1.4, 'rata', 120, 500), s(1.6, 'rata', 200, 500), s(1.8, 'rata', 360, 500), s(2.0, 'rata', 430, 500)] },
        ],
      },
    ],
    boss: { id: 'morak', homeY: 130, arenaBottom: 424, addsEvery: 11, addsType: 'rata' },
  },
  lava: {
    id: 'lava', order: 2, name: 'Sala 2', subtitle: 'El Abismo de Lava',
    objective: 'Cruza el río de magma y derrota al Forjador Infernal', theme: 'lava', mainElement: 'fuego',
    length: 2300, start: { x: 270, y: 2235 }, ricochet: false, fireCostDelta: -1, thumb: 'level_lava',
    terrainText: '¡Forja activa! Las cartas de fuego cuestan 1 menos. Las criaturas de fuego cruzan la lava sin daño; las demás arden en ella.',
    creatures: ['sabueso', 'engendro', 'piromante', 'ballestero', 'bruto'],
    recommended: 'Mayoría de fuego: el agua les hace el doble y el fuego la mitad. Empuja a los de bruma a la lava.',
    rewardTable: 'lava_boss',
    solids: [low(261, 880, 18, 120), tall(250, 1470, 40, 40)],
    hazards: [
      { kind: 'lava', x: 40, y: 1880, w: 330, h: 70, dps: 40 },
      { kind: 'lava', x: 150, y: 2060, w: 120, h: 60, dps: 40 },
      { kind: 'lava', x: 40, y: 1200, w: 100, h: 330, dps: 40 },
      { kind: 'lava', x: 420, y: 1250, w: 80, h: 300, dps: 40 },
      { kind: 'grate', x: 190, y: 1350, w: 160, h: 50, dps: 35, on: 1.4, off: 1.8 },
      { kind: 'lava', x: 140, y: 760, w: 360, h: 70, dps: 40 },
      { kind: 'grate', x: 300, y: 600, w: 160, h: 50, dps: 35, on: 1.5, off: 1.7 },
      { kind: 'lava', x: 40, y: 120, w: 80, h: 180, dps: 40 },
      { kind: 'lava', x: 420, y: 120, w: 80, h: 180, dps: 40 },
    ],
    zones: [
      {
        name: 'Río de magma', top: 1700, bottom: 2300, gate: gate(1674),
        waves: [
          { spawns: [s(0.3, 'sabueso', 150, 1740), s(0.6, 'sabueso', 270, 1730), s(0.9, 'sabueso', 390, 1745)] },
          { spawns: [s(0.3, 'engendro', 151, 1740), s(0.6, 'engendro', 389, 1740), s(1.5, 'sabueso', 200, 1730), s(1.8, 'sabueso', 340, 1730)] },
        ],
      },
      {
        name: 'Pozos ardientes', top: 1100, bottom: 1674, gate: gate(1074), upgradeOnClear: 'perforante',
        waves: [
          { spawns: [s(0.3, 'piromante', 180, 1140), s(0.6, 'piromante', 360, 1140), s(1.0, 'engendro', 270, 1160)] },
          { spawns: [s(0.3, 'ballestero', 270, 1130), s(0.8, 'bruto', 200, 1150), s(1.4, 'sabueso', 300, 1140), s(1.7, 'sabueso', 360, 1140)] },
        ],
      },
      {
        name: 'El puente roto', top: 500, bottom: 1074, gate: gate(474),
        waves: [
          { spawns: [s(0.3, 'bruto', 389, 560), s(0.6, 'bruto', 151, 560), s(1.2, 'ballestero', 270, 540)] },
          { spawns: [s(0.3, 'sabueso', 150, 540), s(0.5, 'sabueso', 270, 540), s(0.7, 'sabueso', 390, 540), s(1.5, 'piromante', 270, 520), s(2.0, 'engendro', 200, 540)] },
        ],
      },
    ],
    boss: { id: 'forjador', homeY: 150, arenaBottom: 474, addsEvery: 12, addsType: 'sabueso' },
  },
};

// Pisos de la Torre del Caos: se generan en tower.ts y se juegan con el mismo motor.
Object.assign(LEVELS, TOWER_LEVELS);

/** Misiones de la campaña, en orden de desbloqueo (la Torre va aparte). */
export const LEVEL_ORDER = ['umbral', 'lava'];
