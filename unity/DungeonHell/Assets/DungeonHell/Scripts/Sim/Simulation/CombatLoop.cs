using System;
using System.Collections.Generic;
using DungeonHell.Core;
using DungeonHell.Data;

namespace DungeonHell.Simulation
{
    public class BattleSetup
    {
        public string levelId = "umbral";
        public List<string> deck = new List<string>(Cards.StartingDeck);
        public Dictionary<string, int> levels = new Dictionary<string, int>();
        public float bonusElixir, bonusHp;
    }

    /// <summary>Coordina el nivel: exploración, encuentros por zona (con portones), jefe, victoria o derrota.</summary>
    public class CombatLoop
    {
        public readonly GameEvents bus = new GameEvents();
        public readonly World world;
        public readonly LaneSystem lanes;
        public readonly HeroController hero;
        public readonly ProjectileSystem projectiles;
        public readonly ElixirAndDeckSystem deck;
        public readonly AllySystem allies;
        public readonly WaveAndBossAI ai;
        readonly FixedStep stepper = new FixedStep(1f / 60f);
        public bool paused;

        public CombatLoop(BattleSetup setup)
        {
            var level = Levels.All[setup.levelId];
            float maxHp = HeroData.Hp + setup.bonusHp;
            var h = new Hero { x = level.startX, y = level.startY, r = HeroData.Radius, hp = maxHp, maxHp = maxHp };
            world = new World(bus, level, h);
            lanes = new LaneSystem(world);
            hero = new HeroController(world, lanes);
            projectiles = new ProjectileSystem(world, lanes);
            deck = new ElixirAndDeckSystem(world, lanes, setup.deck, setup.levels, 5 + setup.bonusElixir);
            allies = new AllySystem(world, lanes);
            ai = new WaveAndBossAI(world, lanes, projectiles);
            world.phase = Phase.Intro;
            world.phaseTimer = 1.2f;
            world.zoneIndex = -1;
        }

        public int TotalZones => world.level.zones.Length;
        public bool Finished => world.phase == Phase.Victory || world.phase == Phase.Defeat;

        public void Update(float deltaSeconds)
        {
            if (paused) return;
            stepper.Advance(deltaSeconds, Step);
        }

        /// <summary>Un paso fijo de simulación (público para pruebas y el bot de balance).</summary>
        public void Step(float dt)
        {
            var w = world;
            if (Finished) return;
            w.time += dt;
            w.stats.time += dt;
            w.phaseTimer -= dt;

            hero.Update(dt);
            deck.Update(dt);
            ai.Update(dt);
            allies.Update(dt);
            projectiles.Update(dt);
            lanes.UpdateHazards(dt);
            w.enemies.RemoveAll(e => e.dead);

            if (w.hero.hp <= 0)
            {
                w.phase = Phase.Defeat;
                bus.HeroDied();
                return;
            }

            var zones = w.level.zones;
            var h = w.hero;
            switch (w.phase)
            {
                case Phase.Intro:
                    if (w.phaseTimer <= 0) w.phase = Phase.Explore;
                    break;
                case Phase.Explore:
                {
                    int next = w.zoneIndex + 1;
                    if (next < zones.Length)
                    {
                        if (h.y < zones[next].bottom - 50) BeginZone(next);
                    }
                    else if (h.y < w.level.boss.arenaBottom - 40)
                    {
                        w.phase = Phase.BossIntro;
                        w.phaseTimer = 2.0f;
                        ai.SpawnBoss(w.level.boss.id);
                        bus.BossStarted(w.level.boss.id);
                    }
                    break;
                }
                case Phase.Encounter:
                    if (ai.WaveDone())
                    {
                        var zone = zones[w.zoneIndex];
                        if (w.waveIndex + 1 < zone.waves.Length)
                        {
                            w.waveIndex++;
                            ai.StartWave(zone.waves[w.waveIndex]);
                            bus.WaveStarted(w.zoneIndex, w.waveIndex, zone.waves.Length);
                        }
                        else ClearZone(w.zoneIndex);
                    }
                    break;
                case Phase.BossIntro:
                    if (w.phaseTimer <= 0) w.phase = Phase.Boss;
                    break;
                case Phase.Boss:
                    if (w.boss != null && w.boss.dead)
                    {
                        w.phase = Phase.Victory;
                        foreach (var e in w.enemies) e.dead = true;
                        w.projectiles.Clear();
                        bus.BossDefeated(w.boss.def.id);
                    }
                    break;
            }
        }

        void BeginZone(int i)
        {
            var w = world;
            var zone = w.level.zones[i];
            w.zoneIndex = i;
            w.waveIndex = 0;
            w.phase = Phase.Encounter;
            ai.StartWave(zone.waves[0]);
            bus.ZoneStarted(i, w.level.zones.Length, zone.name);
        }

        void ClearZone(int i)
        {
            var w = world;
            var zone = w.level.zones[i];
            ai.StopWaves();
            w.gatesOpen[i] = true;
            w.phase = Phase.Explore;
            w.hero.hp = Math.Min(w.hero.maxHp, w.hero.hp + 15);
            deck.AddElixir(3);
            bus.ZoneCleared(i);
            bus.GateOpened(i);
            bus.HeroDamaged(w.hero.hp, w.hero.maxHp);
            if (!string.IsNullOrEmpty(zone.upgradeOnClear) && HeroData.Upgrades.TryGetValue(zone.upgradeOnClear, out var up))
            {
                w.hero.upgrades.Add(zone.upgradeOnClear);
                bus.UpgradeGained(zone.upgradeOnClear, up.name, up.desc);
            }
        }
    }
}
