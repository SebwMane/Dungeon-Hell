using System;
using System.Linq;
using DungeonHell.Data;
using static DungeonHell.Core.GameMath;

namespace DungeonHell.Simulation
{
    /// <summary>Aparición de oleadas por zona y máquinas de estado de criaturas y jefes.</summary>
    public class WaveAndBossAI
    {
        static readonly BossState[] Pattern = { BossState.Charge, BossState.Volley, BossState.Charge, BossState.Summon };
        static bool IsBlocker(string t) => t == "escudero" || t == "golem" || t == "totem" || t == "muro";

        readonly World world;
        readonly LaneSystem lanes;
        readonly ProjectileSystem projectiles;
        WaveDef wave;
        float waveClock;
        int spawned;

        public WaveAndBossAI(World world, LaneSystem lanes, ProjectileSystem projectiles)
        {
            this.world = world; this.lanes = lanes; this.projectiles = projectiles;
        }

        public void StartWave(WaveDef def) { wave = def; waveClock = 0; spawned = 0; }
        public void StopWaves() => wave = null;

        public bool WaveDone()
        {
            if (wave == null) return true;
            return spawned >= wave.spawns.Length && world.enemies.All(e => e.dead);
        }

        public Enemy SpawnEnemy(string type, float x, float y)
        {
            var def = Enemies.All[type];
            float hp = (float)Math.Round(def.hp * (world.level.scaling?.hp ?? 1f));
            var e = new Enemy
            {
                id = world.NewId(), def = def, x = x, y = y, r = def.radius, mass = def.mass,
                hp = hp, maxHp = hp, element = def.element, fireCd = def.ranged != null ? Rand(0.8f, 1.6f) : 0,
            };
            lanes.Resolve(e);
            world.enemies.Add(e);
            return e;
        }

        public Boss SpawnBoss(string id)
        {
            var def = Enemies.Bosses[id];
            float hp = (float)Math.Round(def.hp * (world.level.scaling?.bossHp ?? 1f));
            var b = new Boss
            {
                id = world.NewId(), def = def, x = 270, y = -60, r = def.radius, mass = def.mass,
                hp = hp, maxHp = hp, element = def.element, chargeX = 270,
            };
            world.boss = b;
            return b;
        }

        public void Update(float dt)
        {
            var w = world;
            if (wave != null)
            {
                waveClock += dt;
                var spawns = wave.spawns;
                while (spawned < spawns.Length && spawns[spawned].t <= waveClock)
                {
                    var s = spawns[spawned++];
                    SpawnEnemy(s.type, s.x + Rand(-12, 12), s.y + Rand(-10, 10));
                }
            }
            foreach (var e in w.enemies.ToArray()) if (!e.dead) EnemyStep(e, dt);
            if (w.boss != null && !w.boss.dead) BossStep(w.boss, dt);
            lanes.Separate(w.enemies);
            w.enemies.RemoveAll(e => e.dead);
        }

        /// <summary>Quemadura, lentitud y congelamiento. Devuelve el factor de velocidad.</summary>
        float TickStatus(Body b, float dt)
        {
            var s = b.status;
            if (s.burnT > 0)
            {
                s.burnT -= dt;
                b.hp -= s.burnDps * dt;
                if (b.hp <= 0 && !b.dead) world.Kill(b);
                if (s.burnT <= 0) s.burnDps = 0;
            }
            if (s.slowT > 0) { s.slowT -= dt; if (s.slowT <= 0) s.slow = 1; }
            if (s.frozenT > 0) { s.frozenT -= dt; return 0; }
            return s.slow;
        }

        Ally BlockerTouching(Body e)
        {
            foreach (var a in world.allies)
            {
                if (a.dead || !IsBlocker(a.type)) continue;
                if (a.type == "muro")
                {
                    if (Math.Abs(e.x - a.x) < a.w / 2 + e.r + 4 && Math.Abs(e.y - a.y) < a.r + e.r + 4) return a;
                }
                else if (Dist2(a.x, a.y, e.x, e.y) < (a.r + e.r + 6) * (a.r + e.r + 6)) return a;
            }
            return null;
        }

        void PushOutOfWalls(Body e)
        {
            foreach (var a in world.allies)
            {
                if (a.type != "muro" || a.dead) continue;
                float hx = a.w / 2 + e.r, hy = a.r + e.r;
                float dx = e.x - a.x, dy = e.y - a.y;
                if (Math.Abs(dx) < hx && Math.Abs(dy) < hy)
                {
                    if (hx - Math.Abs(dx) < hy - Math.Abs(dy)) e.x = a.x + (dx >= 0 ? 1 : -1) * hx;
                    else e.y = a.y + (dy >= 0 ? 1 : -1) * hy;
                }
            }
        }

        void EnemyStep(Enemy e, float dt)
        {
            var w = world;
            var h = w.hero;
            if (e.flash > 0) e.flash -= dt;
            float speedK = TickStatus(e, dt);
            if (e.dead) return;
            bool knocked = lanes.KbSpeed(e) > 70;
            float mx = 0, my = 0;
            e.attacking = false;
            if (!knocked && e.pulledBy == 0 && speedK > 0)
            {
                var blocker = BlockerTouching(e);
                float dHero = Math.Max(0.001f, Sqrt(Dist2(h.x, h.y, e.x, e.y)));
                if (blocker != null)
                {
                    e.attacking = true;
                    w.DamageBody(blocker, e.def.meleeDps * dt, e.element, false, true);
                    blocker.flash = 0.05f;
                }
                else if (dHero < h.r + e.r + 4)
                {
                    e.attacking = true;
                    e.fireCd -= dt;
                    if (e.fireCd <= 0) { w.DamageHero((float)Math.Round(e.def.meleeDps * 0.6f)); e.fireCd = 0.7f; }
                }
                else
                {
                    var r = e.def.ranged;
                    float dirX = (h.x - e.x) / dHero, dirY = (h.y - e.y) / dHero;
                    float speed = e.def.speed;
                    if (r != null)
                    {
                        bool clear = !lanes.LineBlocked(e.x, e.y, h.x, h.y);
                        if (dHero < r.keep * 0.6f) { dirX = -dirX; dirY = -dirY; speed *= 0.6f; }
                        else if (dHero < r.keep && clear) speed = 0;
                        if (dHero < r.keep * 1.4f && clear)
                        {
                            e.fireCd -= dt;
                            if (e.fireCd <= 0)
                            {
                                e.fireCd = r.interval;
                                projectiles.SpawnBolt(e.x, e.y, Atan2(h.y - e.y, h.x - e.x), r.speed, r.damage, e.element);
                            }
                        }
                    }
                    if (e.sideT > 0)
                    {
                        // Rodeando un obstáculo
                        e.sideT -= dt;
                        float px = -dirY * e.sideDir, py = dirX * e.sideDir;
                        dirX = dirX * 0.35f + px; dirY = dirY * 0.35f + py;
                        float l = Hypot(dirX, dirY);
                        if (l < 0.001f) l = 1;
                        dirX /= l; dirY /= l;
                    }
                    // Las criaturas que no son de fuego esquivan la lava
                    if (e.element != Element.Fuego && speed > 0 && lanes.LavaAt(e.x + dirX * 30, e.y + dirY * 30))
                    {
                        float px = -dirY, py = dirX;
                        float side = lanes.LavaAt(e.x + px * 30, e.y + py * 30) ? -1 : 1;
                        dirX = px * side; dirY = py * side;
                    }
                    mx = dirX * speed * speedK;
                    my = dirY * speed * speedK;
                }
            }
            float ox = e.x, oy = e.y;
            lanes.Move(e, mx, my, dt);
            PushOutOfWalls(e);
            // Atascado contra un muro: rodea por un costado un momento
            float want = Hypot(mx, my) * dt;
            if (want > 0.5f && e.sideT <= 0 && Hypot(e.x - ox, e.y - oy) < want * 0.3f)
            {
                e.sideT = 0.7f;
                e.sideDir = Rand01() < 0.5f ? -1 : 1;
            }
        }

        void BossStep(Boss b, float dt)
        {
            var w = world;
            var h = w.hero;
            var def = b.def;
            var lv = w.level.boss;
            if (b.flash > 0) b.flash -= dt;
            float speedK = Math.Max(0.35f, TickStatus(b, dt));
            if (b.dead) return;
            b.timer -= dt;
            bool enraged = b.hp < b.maxHp * 0.5f;

            if (b.state != BossState.Enter)
            {
                b.addTimer += dt;
                if (b.addTimer > lv.addsEvery)
                {
                    b.addTimer = 0;
                    SpawnEnemy(lv.addsType, 151 + Rand(-25, 25), 40);
                    SpawnEnemy(lv.addsType, 389 + Rand(-25, 25), 40);
                }
            }

            float mx = 0, my = 0;
            float bottom = lv.arenaBottom - b.r * 0.6f;
            switch (b.state)
            {
                case BossState.Enter:
                    b.y += 90 * dt;
                    if (b.y >= lv.homeY) { b.state = BossState.Idle; b.timer = def.idle; }
                    return;
                case BossState.Idle:
                    mx = Clamp((h.x - b.x) * 1.5f, -120, 120);
                    my = Clamp((lv.homeY - b.y) * 3, -160, 160);
                    if (b.timer <= 0) NextAction(b);
                    break;
                case BossState.Telegraph:
                    mx = Clamp((b.chargeX - b.x) * 5, -320, 320);
                    my = Clamp((lv.homeY - b.y) * 3, -160, 160);
                    if (b.timer <= 0) { b.state = BossState.Charge; b.x = b.chargeX; b.hitHero = false; }
                    break;
                case BossState.Charge:
                {
                    my = def.chargeSpeed * speedK;
                    var blocker = BlockerTouching(b);
                    if (blocker != null && blocker.type != "totem")
                    {
                        w.DamageBody(blocker, 140);
                        w.DamageBody(b, 60 * blocker.mult, blocker.element, true);
                        b.state = BossState.Recover;
                        b.timer = 2.0f;
                        w.bus.Banner("¡Embestida frenada!", "Aturdido: ¡dispara!");
                        w.bus.WallSlam(b.x, b.y + b.r, 0);
                        break;
                    }
                    if (!b.hitHero && Dist2(h.x, h.y, b.x, b.y) < (h.r + b.r) * (h.r + b.r))
                    {
                        w.DamageHero(def.chargeDamage);
                        h.kbx = (h.x < b.x ? -1 : 1) * 520;
                        h.kby = 120;
                        b.hitHero = true;
                    }
                    if (b.y >= bottom) { b.state = BossState.Return; b.timer = 0; }
                    break;
                }
                case BossState.Recover:
                    if (b.timer <= 0) b.state = BossState.Return;
                    break;
                case BossState.Return:
                    my = -170 * speedK;
                    if (b.y <= lv.homeY) { b.y = lv.homeY; b.state = BossState.Idle; b.timer = def.idle * (enraged ? 0.6f : 1); }
                    break;
                case BossState.Volley:
                    if (b.timer <= 0)
                    {
                        int n = def.volleyBolts;
                        float baseA = Atan2(h.y - b.y, h.x - b.x);
                        for (int i = 0; i < n; i++)
                        {
                            float a = baseA + (i - (n - 1) / 2f) * (def.volleySpread / (n - 1)) * 2;
                            projectiles.SpawnBolt(b.x, b.y + b.r * 0.7f, a, def.volleySpeed, def.volleyDamage, b.element);
                        }
                        b.bursts--;
                        b.timer = def.volleyGap;
                        if (b.bursts <= 0) { b.state = BossState.Idle; b.timer = def.idle * (enraged ? 0.6f : 1); }
                    }
                    break;
                case BossState.Summon:
                    if (b.timer <= 0)
                    {
                        int count = def.summonCount + (enraged ? 1 : 0);
                        for (int i = 0; i < count; i++)
                            SpawnEnemy(def.summonType, Clamp(b.x + Rand(-90, 90), Layout.BoundLeft + 20, Layout.BoundRight - 20), b.y + Rand(20, 60));
                        b.state = BossState.Idle;
                        b.timer = def.idle;
                    }
                    break;
            }
            lanes.Move(b, mx, my, dt, false);
            b.y = Clamp(b.y, 30, bottom);
        }

        void NextAction(Boss b)
        {
            var w = world;
            var action = Pattern[b.step % Pattern.Length];
            b.step++;
            bool enraged = b.hp < b.maxHp * 0.5f;
            if (action == BossState.Charge)
            {
                b.chargeX = Clamp(w.hero.x, Layout.BoundLeft + b.r, Layout.BoundRight - b.r);
                b.state = BossState.Telegraph;
                b.timer = b.def.chargeTelegraph * (enraged ? 0.8f : 1);
                w.bus.BossTelegraph(b.chargeX, b.timer);
            }
            else if (action == BossState.Volley)
            {
                b.state = BossState.Volley;
                b.bursts = b.def.volleyBursts + (enraged ? 1 : 0);
                b.timer = 0.3f;
            }
            else
            {
                b.state = BossState.Summon;
                b.timer = 0.6f;
                w.bus.Banner(b.def.name + " invoca refuerzos");
            }
        }
    }
}
