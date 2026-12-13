using System;
using System.Collections.Generic;
using DungeonHell.Core;
using DungeonHell.Data;

namespace DungeonHell.Simulation
{
    /// <summary>Estado completo de la partida. Los sistemas lo leen y modifican; la vista solo lo lee.</summary>
    public class World
    {
        public readonly GameEvents bus;
        public readonly LevelDef level;
        public readonly Hero hero;

        int nextId = 1;
        public float time, phaseTimer;
        public Phase phase = Phase.Intro;
        public int zoneIndex, waveIndex;
        public readonly bool[] gatesOpen;
        public readonly bool[] hazardOn;
        public List<Enemy> enemies = new List<Enemy>();
        public List<Ally> allies = new List<Ally>();
        public List<Projectile> projectiles = new List<Projectile>();
        public List<AreaEffect> areas = new List<AreaEffect>();
        public Boss boss;
        public readonly CombatStats stats = new CombatStats();

        public World(GameEvents bus, LevelDef level, Hero hero)
        {
            this.bus = bus;
            this.level = level;
            this.hero = hero;
            gatesOpen = new bool[level.zones.Length];
            hazardOn = new bool[level.hazards.Length];
            for (int i = 0; i < level.hazards.Length; i++)
                hazardOn[i] = level.hazards[i].kind == HazardKind.Lava || level.hazards[i].kind == HazardKind.Water;
        }

        public int NewId() => nextId++;

        public void DamageHero(float amount, bool silent = false)
        {
            if (phase == Phase.Victory || phase == Phase.Defeat) return;
            amount *= level.scaling?.damage ?? 1f;
            hero.hp = Math.Max(0, hero.hp - amount);
            hero.hurtFlash = 0.25f;
            stats.damageTaken += amount;
            if (!silent) bus.Damage(new DamageEvent { x = hero.x, y = hero.y - 20, amount = (int)Math.Round(amount), kind = DamageKind.Hero, mult = 1 });
            bus.HeroDamaged(hero.hp, hero.maxHp);
        }

        /// <summary>Daño con ventaja elemental. Devuelve el daño final.</summary>
        public float DamageBody(Body b, float amount, Element element = Element.Neutro, bool crit = false, bool silent = false)
        {
            if (b.dead) return 0;
            float mult = b is Ally ? 1f : Elements.Mult(element, b.element);
            float dmg = amount * mult;
            b.hp -= dmg;
            b.flash = 0.12f;
            if (mult > 1) stats.superEffective++;
            var kind = b is Boss ? DamageKind.Boss : b is Ally ? DamageKind.Ally : DamageKind.Enemy;
            if (!silent) bus.Damage(new DamageEvent { x = b.x, y = b.y - b.r, amount = (int)Math.Round(dmg), kind = kind, crit = crit, mult = mult, element = Elements.Id(element) });
            if (b.hp <= 0) Kill(b);
            return dmg;
        }

        public void Kill(Body b, bool byHazard = false)
        {
            if (b.dead) return;
            b.dead = true;
            b.hp = Math.Min(b.hp, 0);
            if (b is Enemy e)
            {
                stats.kills++;
                if (byHazard) stats.hazardKills++;
                stats.killsByType.TryGetValue(e.def.id, out int n);
                stats.killsByType[e.def.id] = n + 1;
                bus.EnemyDied(e.id, e.def.id, e.x, e.y);
            }
            else if (b is Boss bo)
            {
                stats.killsByType.TryGetValue(bo.def.id, out int n);
                stats.killsByType[bo.def.id] = n + 1;
            }
        }

        public void Slow(Body b, float factor, float t)
        {
            var s = b.status;
            s.slow = Math.Min(s.slow, factor);
            s.slowT = Math.Max(s.slowT, t);
        }

        public void Burn(Body b, float dps, float t)
        {
            if (b.element == Element.Fuego) return;
            b.status.burnDps = Math.Max(b.status.burnDps, dps);
            b.status.burnT = Math.Max(b.status.burnT, t);
        }

        public void Freeze(Body b, float t)
        {
            b.status.frozenT = Math.Max(b.status.frozenT, b is Boss ? t * 0.4f : t);
        }

        /// <summary>Enemigos vivos y el jefe si ya entró (lista nueva: se puede dañar mientras se recorre).</summary>
        public List<Body> Hostiles()
        {
            var list = new List<Body>(enemies.Count + 1);
            foreach (var e in enemies) if (!e.dead) list.Add(e);
            if (boss != null && !boss.dead && boss.state != BossState.Enter) list.Add(boss);
            return list;
        }
    }
}
