import type { Rect } from '../core/math';
import type { LevelDef, Solid, WaveDef } from './levels';

// Torre del Caos: pisos cortos con oleadas mezcladas de ambos mundos y un guardián al final.
// La dificultad sube por piso con los multiplicadores de `scaling`.

const low = (x: number, y: number, w: number, h: number): Solid => ({ x, y, w, h, tall: false });
const tall = (x: number, y: number, w: number, h: number): Solid => ({ x, y, w, h, tall: true });
const gate = (y: number): Rect => ({ x: 40, y, w: 460, h: 26 });
const s = (t: number, type: string, x: number, y: number) => ({ t, type, x, y });

const LENGTH = 1300;
const ZONE_TOP = 450;
const GATE_Y = 424;

interface FloorSpec {
  n: number;
  name: string;
  theme: 'piedra' | 'lava';
  boss: 'morak' | 'forjador';
  scaling: { hp: number; damage: number; bossHp: number };
  solids: Solid[];
  hazards: LevelDef['hazards'];
  waves: WaveDef[];
  terrainText: string;
  creatures: string[];
  recommended: string;
}

const FLOORS: FloorSpec[] = [
  {
    n: 1, name: 'El Primer Peldaño', theme: 'piedra', boss: 'morak',
    scaling: { hp: 1.1, damage: 1, bossHp: 0.6 },
    solids: [low(261, 640, 18, 140), low(261, 960, 18, 120)],
    hazards: [],
    waves: [
      { spawns: [s(0.3, 'rata', 151, 500), s(0.6, 'rata', 389, 500), s(1.2, 'sabueso', 270, 490), s(1.8, 'rata', 200, 500), s(2.1, 'rata', 340, 500)] },
      { spawns: [s(0.3, 'encapuchado', 151, 480), s(0.6, 'piromante', 389, 480), s(1.4, 'sabueso', 200, 500), s(1.7, 'sabueso', 340, 500)] },
      { spawns: [s(0.3, 'bruto', 151, 490), s(0.8, 'engendro', 389, 490), s(1.5, 'rata', 120, 500), s(1.7, 'rata', 420, 500)] },
    ],
    terrainText: 'Mezcla de bruma y fuego: lleva cartas de agua y de fuego. El guardián del piso es un eco débil de Morak.',
    creatures: ['rata', 'sabueso', 'encapuchado', 'piromante', 'bruto', 'engendro'],
    recommended: 'Mazo mixto: el agua vence al fuego y el fuego a la bruma.',
  },
  {
    n: 2, name: 'Balcón del Viento', theme: 'piedra', boss: 'forjador',
    scaling: { hp: 1.2, damage: 1.05, bossHp: 0.55 },
    solids: [low(261, 640, 18, 140), tall(446, 860, 54, 54), tall(40, 1000, 54, 54)],
    hazards: [
      { kind: 'spikes', x: 60, y: 760, w: 170, h: 60, dps: 30, on: 1.5, off: 1.8 },
      { kind: 'spikes', x: 310, y: 1040, w: 170, h: 60, dps: 30, on: 1.6, off: 1.7 },
    ],
    waves: [
      { spawns: [s(0.3, 'sabueso', 151, 500), s(0.5, 'sabueso', 389, 500), s(0.9, 'sabueso', 270, 490), s(1.6, 'encapuchado', 270, 470)] },
      { spawns: [s(0.3, 'ballestero', 151, 470), s(0.6, 'ballestero', 389, 470), s(1.2, 'bruto', 270, 500), s(1.8, 'rata', 150, 500), s(2.0, 'rata', 390, 500)] },
      { spawns: [s(0.3, 'engendro', 151, 490), s(0.5, 'engendro', 389, 490), s(1.2, 'piromante', 270, 470), s(1.8, 'sabueso', 200, 500), s(2.0, 'sabueso', 340, 500)] },
    ],
    terrainText: 'Pinchos cíclicos a ambos lados: empuja a los enemigos sobre ellos cuando se activan.',
    creatures: ['sabueso', 'encapuchado', 'ballestero', 'bruto', 'rata', 'engendro', 'piromante'],
    recommended: 'Ballesteros a distancia: usa muros o el Escudero para taparles el tiro.',
  },
  {
    n: 3, name: 'La Cornisa', theme: 'lava', boss: 'morak',
    scaling: { hp: 1.25, damage: 1.05, bossHp: 0.5 },
    solids: [tall(250, 1120, 40, 40)],
    hazards: [
      { kind: 'lava', x: 40, y: 560, w: 75, h: 480, dps: 40 },
      { kind: 'lava', x: 425, y: 560, w: 75, h: 480, dps: 40 },
      { kind: 'grate', x: 190, y: 700, w: 160, h: 50, dps: 35, on: 1.4, off: 1.8 },
    ],
    waves: [
      { spawns: [s(0.3, 'bruto', 200, 500), s(0.6, 'bruto', 340, 500), s(1.4, 'rata', 220, 500), s(1.6, 'rata', 320, 500), s(1.8, 'rata', 270, 490)] },
      { spawns: [s(0.3, 'piromante', 200, 480), s(0.6, 'encapuchado', 340, 480), s(1.2, 'engendro', 270, 500), s(1.8, 'sabueso', 220, 500), s(2.0, 'sabueso', 320, 500)] },
      { spawns: [s(0.3, 'ballestero', 270, 470), s(0.8, 'bruto', 200, 500), s(1.0, 'bruto', 340, 500), s(1.8, 'engendro', 270, 500)] },
    ],
    terrainText: 'Una cornisa entre dos ríos de lava: los empujones laterales tiran a los enemigos al fuego.',
    creatures: ['bruto', 'rata', 'piromante', 'encapuchado', 'engendro', 'sabueso', 'ballestero'],
    recommended: 'Empellón Lateral brilla aquí: la lava hace el trabajo por ti.',
  },
  {
    n: 4, name: 'El Tormento', theme: 'lava', boss: 'forjador',
    scaling: { hp: 1.6, damage: 1.25, bossHp: 1.1 },
    solids: [low(261, 640, 18, 120), tall(250, 1000, 40, 40)],
    hazards: [
      { kind: 'lava', x: 40, y: 760, w: 150, h: 70, dps: 40 },
      { kind: 'lava', x: 350, y: 760, w: 150, h: 70, dps: 40 },
      { kind: 'grate', x: 60, y: 1080, w: 160, h: 50, dps: 35, on: 1.5, off: 1.7 },
      { kind: 'grate', x: 320, y: 1080, w: 160, h: 50, dps: 35, on: 1.7, off: 1.5 },
      { kind: 'lava', x: 40, y: 120, w: 80, h: 180, dps: 40 },
      { kind: 'lava', x: 420, y: 120, w: 80, h: 180, dps: 40 },
    ],
    waves: [
      { spawns: [s(0.3, 'sabueso', 150, 500), s(0.4, 'sabueso', 270, 500), s(0.5, 'sabueso', 390, 500), s(1.2, 'bruto', 270, 480), s(1.8, 'rata', 150, 500), s(2.0, 'rata', 390, 500)] },
      { spawns: [s(0.3, 'piromante', 151, 470), s(0.5, 'ballestero', 389, 470), s(1.0, 'engendro', 200, 500), s(1.2, 'engendro', 340, 500), s(2.0, 'encapuchado', 270, 480)] },
      { spawns: [s(0.3, 'bruto', 151, 490), s(0.5, 'bruto', 389, 490), s(1.0, 'engendro', 270, 500), s(1.6, 'sabueso', 200, 500), s(1.8, 'sabueso', 340, 500), s(2.4, 'piromante', 270, 470)] },
    ],
    terrainText: 'La cima del caos: rejillas alternas y lava. Los enemigos pegan más fuerte y aguantan más.',
    creatures: ['sabueso', 'bruto', 'rata', 'piromante', 'ballestero', 'engendro', 'encapuchado'],
    recommended: 'Mejora tus cartas antes de subir. El Forjador aquí está completo.',
  },
];

export const towerLevelId = (n: number) => `torre_${n}`;

function buildFloor(f: FloorSpec): LevelDef {
  return {
    id: towerLevelId(f.n), order: 100 + f.n, name: `Torre, piso ${f.n}`, subtitle: f.name,
    objective: `Sobrevive a tres oleadas y derrota al guardián del piso ${f.n}`,
    theme: f.theme, mainElement: f.theme === 'lava' ? 'fuego' : 'bruma',
    length: LENGTH, start: { x: 270, y: LENGTH - 65 }, ricochet: false, fireCostDelta: f.theme === 'lava' ? -1 : 0,
    thumb: f.theme === 'lava' ? 'level_lava' : 'level_umbral',
    terrainText: f.terrainText, creatures: f.creatures, recommended: f.recommended,
    rewardTable: towerLevelId(f.n),
    solids: f.solids, hazards: f.hazards,
    zones: [{ name: f.name, top: ZONE_TOP, bottom: LENGTH, gate: gate(GATE_Y), waves: f.waves }],
    boss: { id: f.boss, homeY: 130, arenaBottom: GATE_Y, addsEvery: 12, addsType: f.theme === 'lava' ? 'sabueso' : 'rata' },
    scaling: f.scaling,
    mode: 'torre',
  };
}

export const TOWER = {
  name: 'Torre del Caos',
  floors: FLOORS.map((f) => ({ n: f.n, name: f.name, levelId: towerLevelId(f.n) })),
};

export const TOWER_LEVELS: Record<string, LevelDef> = Object.fromEntries(FLOORS.map((f) => [towerLevelId(f.n), buildFloor(f)]));
