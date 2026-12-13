import { EventBus } from '../core/EventBus';
import { FixedStep } from '../core/FixedStep';
import { HERO, UPGRADES } from '../data/hero';
import { LEVELS } from '../data/levels';
import { AllySystem } from './cards/AllySystem';
import { ElixirAndDeckSystem } from './cards/ElixirAndDeckSystem';
import { WaveAndBossAI } from './enemies/WaveAndBossAI';
import { HeroController } from './hero/HeroController';
import { ProjectileSystem } from './hero/ProjectileSystem';
import { KnockbackAndLaneSystem } from './lanes/KnockbackAndLaneSystem';
import { World } from './World';
import type { Hero } from './types';

export interface BattleSetup {
  levelId: string;
  deck: string[];
  levels: Record<string, number>;
  bonusElixir: number;
  bonusHp: number;
}

// Coordina el nivel: exploración, encuentros por zona (con portones), jefe, victoria o derrota.
export class CombatLoopController {
  readonly bus = new EventBus();
  readonly world: World;
  readonly lanes: KnockbackAndLaneSystem;
  readonly hero: HeroController;
  readonly projectiles: ProjectileSystem;
  readonly deck: ElixirAndDeckSystem;
  readonly allies: AllySystem;
  readonly ai: WaveAndBossAI;
  private readonly stepper = new FixedStep(1 / 60);
  paused = false;

  constructor(setup: BattleSetup) {
    const level = LEVELS[setup.levelId];
    const maxHp = HERO.hp + setup.bonusHp;
    const hero: Hero = {
      x: level.start.x, y: level.start.y, r: HERO.radius, hp: maxHp, maxHp,
      dragTarget: null, keyX: 0, keyY: 0, kbx: 0, kby: 0, moving: false, sinceMove: 0, stillTime: 0,
      firing: false, fireCd: 0.3, aimAngle: -Math.PI / 2, upgrades: new Set(), hurtFlash: 0,
      imbueShots: 0, speedMult: 1, inLava: false,
    };
    this.world = new World(this.bus, level, hero);
    this.lanes = new KnockbackAndLaneSystem(this.world);
    this.hero = new HeroController(this.world, this.lanes);
    this.projectiles = new ProjectileSystem(this.world, this.lanes);
    this.deck = new ElixirAndDeckSystem(this.world, this.lanes, setup.deck, setup.levels, 5 + setup.bonusElixir);
    this.allies = new AllySystem(this.world, this.lanes);
    this.ai = new WaveAndBossAI(this.world, this.lanes, this.projectiles);
    this.world.phase = 'intro';
    this.world.phaseTimer = 1.2;
    this.world.zoneIndex = -1;
  }

  get totalZones(): number {
    return this.world.level.zones.length;
  }

  update(deltaSeconds: number): void {
    if (this.paused) return;
    this.stepper.advance(deltaSeconds, (dt) => this.step(dt));
  }

  private step(dt: number): void {
    const w = this.world;
    if (w.phase === 'victory' || w.phase === 'defeat') return;
    w.time += dt;
    w.stats.time += dt;
    w.phaseTimer -= dt;

    this.hero.update(dt);
    this.deck.update(dt);
    this.ai.update(dt);
    this.allies.update(dt);
    this.projectiles.update(dt);
    this.lanes.updateHazards(dt);
    w.enemies = w.enemies.filter((e) => !e.dead);

    if (w.hero.hp <= 0) {
      w.phase = 'defeat';
      this.bus.emit('OnHeroDied', {});
      return;
    }

    const zones = w.level.zones;
    const h = w.hero;
    switch (w.phase) {
      case 'intro':
        if (w.phaseTimer <= 0) w.phase = 'explore';
        break;
      case 'explore': {
        const next = w.zoneIndex + 1;
        if (next < zones.length) {
          if (h.y < zones[next].bottom - 50) this.beginZone(next);
        } else if (h.y < w.level.boss.arenaBottom - 40) {
          w.phase = 'bossIntro';
          w.phaseTimer = 2.0;
          this.ai.spawnBoss(w.level.boss.id);
          this.bus.emit('OnBossStarted', { bossId: w.level.boss.id });
        }
        break;
      }
      case 'encounter':
        if (this.ai.waveDone()) {
          const zone = zones[w.zoneIndex];
          if (w.waveIndex + 1 < zone.waves.length) {
            w.waveIndex++;
            this.ai.startWave(zone.waves[w.waveIndex]);
            this.bus.emit('OnWaveStarted', { zone: w.zoneIndex, wave: w.waveIndex, total: zone.waves.length });
          } else {
            this.clearZone(w.zoneIndex);
          }
        }
        break;
      case 'bossIntro':
        if (w.phaseTimer <= 0) w.phase = 'boss';
        break;
      case 'boss':
        if (w.boss && w.boss.dead) {
          w.phase = 'victory';
          for (const e of w.enemies) e.dead = true;
          w.projectiles = [];
          this.bus.emit('OnBossDefeated', { bossId: w.boss.def.id });
        }
        break;
    }
  }

  private beginZone(i: number): void {
    const w = this.world;
    const zone = w.level.zones[i];
    w.zoneIndex = i;
    w.waveIndex = 0;
    w.phase = 'encounter';
    this.ai.startWave(zone.waves[0]);
    this.bus.emit('OnZoneStarted', { zone: i, total: w.level.zones.length, name: zone.name });
  }

  private clearZone(i: number): void {
    const w = this.world;
    const zone = w.level.zones[i];
    this.ai.stopWaves();
    w.gatesOpen[i] = true;
    w.phase = 'explore';
    w.hero.hp = Math.min(w.hero.maxHp, w.hero.hp + HERO.zoneHeal);
    this.deck.addElixir(3);
    this.bus.emit('OnZoneCleared', { zone: i });
    this.bus.emit('OnGateOpened', { zone: i });
    this.bus.emit('OnHeroDamaged', { hp: w.hero.hp, max: w.hero.maxHp });
    if (zone.upgradeOnClear) {
      const up = UPGRADES[zone.upgradeOnClear];
      w.hero.upgrades.add(up.id);
      this.bus.emit('OnUpgradeGained', { id: up.id, name: up.name, desc: up.desc });
    }
  }
}
