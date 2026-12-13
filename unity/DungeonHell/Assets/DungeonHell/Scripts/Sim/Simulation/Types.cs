using System.Collections.Generic;
using DungeonHell.Data;

namespace DungeonHell.Simulation
{
    public class Status
    {
        public float slow = 1, slowT, burnDps, burnT, frozenT;
    }

    /// <summary>Algo que se mueve, choca y recibe daño. Coordenadas del juego web.</summary>
    public class Body
    {
        public int id;
        public float x, y, vx, vy, r, mass, hp, maxHp, flash;
        public bool dead;
        public Element element;
        public Status status = new Status();
    }

    public class Enemy : Body
    {
        public EnemyDef def;
        public float fireCd, sideT, sideDir = 1;
        public bool attacking;
        public int pulledBy;
    }

    public enum BossState { Enter, Idle, Telegraph, Charge, Recover, Return, Volley, Summon }

    public class Boss : Body
    {
        public BossDef def;
        public BossState state = BossState.Enter;
        public float timer, chargeX, addTimer;
        public int step, bursts;
        public bool hitHero;
    }

    public class Ally : Body
    {
        public string type; // escudero, ariete, totem, muro, golem, trampa
        public float life, maxLife, mult, attackCd, dirX, dirY = -1, travelled, w;
        public int hits;
        public HashSet<int> hitIds = new HashSet<int>();
    }

    public enum AreaKind { Rain, Meteor }

    public class AreaEffect
    {
        public int id;
        public AreaKind kind;
        public float x, y, r, t, dur, mult;
        public Element element;
        public bool done;
    }

    public class Projectile
    {
        public int id;
        public bool fromHero;
        public float x, y, vx, vy, r, damage, slow;
        public Element element;
        public int pierce;
        public bool bounced, dead;
        public HashSet<int> hitIds = new HashSet<int>();
    }

    public class Hero
    {
        public float x, y, r, hp, maxHp;
        public bool hasDragTarget;
        public float dragX, dragY;
        public float keyX, keyY, kbx, kby;
        public bool moving, firing, inLava;
        public float sinceMove, stillTime, fireCd = 0.3f, aimAngle = -GameMathPI.Half, hurtFlash;
        public int imbueShots;
        public float speedMult = 1;
        public HashSet<string> upgrades = new HashSet<string>();
    }

    static class GameMathPI { public const float Half = 1.5707963f; }

    public class CombatStats
    {
        public float time, damageTaken;
        public int kills, wallSlams, multiHits, cardsPlayed, superEffective, hazardKills;
        public Dictionary<string, int> killsByType = new Dictionary<string, int>();
    }

    public enum Phase { Intro, Explore, Encounter, BossIntro, Boss, Victory, Defeat }
}
