import type { BossDef, EnemyDef } from '../data/enemies';
import type { Element } from '../data/elements';

export interface Status {
  slow: number; // factor de velocidad (1 = normal)
  slowT: number;
  burnDps: number;
  burnT: number;
  frozenT: number;
}

export const newStatus = (): Status => ({ slow: 1, slowT: 0, burnDps: 0, burnT: 0, frozenT: 0 });

export interface Body {
  id: number;
  x: number;
  y: number;
  vx: number; // velocidad de empuje (knockback), decae con el tiempo
  vy: number;
  r: number;
  mass: number;
  hp: number;
  maxHp: number;
  dead: boolean;
  flash: number;
  element: Element;
  status: Status;
}

export interface Enemy extends Body {
  kind: 'enemy';
  def: EnemyDef;
  fireCd: number;
  attacking: boolean;
  pulledBy: number;
  sideT: number; // tiempo esquivando un obstáculo
  sideDir: number;
}

export type BossState = 'enter' | 'idle' | 'telegraph' | 'charge' | 'recover' | 'return' | 'volley' | 'summon';

export interface Boss extends Body {
  kind: 'boss';
  def: BossDef;
  state: BossState;
  timer: number;
  chargeX: number;
  step: number;
  bursts: number;
  addTimer: number;
  hitHero: boolean;
}

export type AllyType = 'escudero' | 'ariete' | 'totem' | 'muro' | 'golem' | 'trampa';

export interface Ally extends Body {
  kind: 'ally';
  type: AllyType;
  life: number;
  maxLife: number;
  mult: number;
  hits: number;
  attackCd: number;
  hitIds: Set<number>;
  dirX: number; // dirección de avance del Ariete
  dirY: number;
  travelled: number;
  w: number; // ancho del muro
}

export interface AreaEffect {
  id: number;
  kind: 'rain' | 'meteor';
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  mult: number;
  element: Element;
  done: boolean;
}

export interface Projectile {
  id: number;
  owner: 'hero' | 'enemy';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  element: Element;
  slow: number;
  pierce: number;
  bounced: boolean;
  hitIds: Set<number>;
  dead: boolean;
}

export interface Hero {
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  dragTarget: { x: number; y: number } | null;
  keyX: number;
  keyY: number;
  kbx: number;
  kby: number;
  moving: boolean;
  sinceMove: number;
  stillTime: number;
  firing: boolean;
  fireCd: number;
  aimAngle: number;
  upgrades: Set<string>;
  hurtFlash: number;
  imbueShots: number;
  speedMult: number;
  inLava: boolean;
}

export interface CombatStats {
  time: number;
  kills: number;
  killsByType: Record<string, number>;
  damageTaken: number;
  wallSlams: number;
  multiHits: number;
  cardsPlayed: number;
  superEffective: number;
  hazardKills: number;
}

export type Phase = 'intro' | 'explore' | 'encounter' | 'bossIntro' | 'boss' | 'victory' | 'defeat';
