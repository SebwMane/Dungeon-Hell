using DungeonHell.Data;
using static DungeonHell.Core.GameMath;

namespace DungeonHell.Simulation
{
    /// <summary>Movimiento vs. inactividad, cadencia creciente al estar detenido y disparo automático.</summary>
    public class HeroController
    {
        const float Range = 560;
        readonly World world;
        readonly LaneSystem lanes;

        public HeroController(World world, LaneSystem lanes) { this.world = world; this.lanes = lanes; }

        public void SetDragTarget(float x, float y) { var h = world.hero; h.hasDragTarget = true; h.dragX = x; h.dragY = y; }
        public void ClearDragTarget() => world.hero.hasDragTarget = false;
        public void SetKeys(float x, float y) { world.hero.keyX = x; world.hero.keyY = y; }

        public float FireInterval() => Lerp(HeroData.FireIntervalStart, HeroData.FireIntervalMin, Clamp(world.hero.stillTime / HeroData.RampTime, 0, 1));

        public void Update(float dt)
        {
            var h = world.hero;
            float ox = h.x, oy = h.y;
            float mx = 0, my = 0;
            if (h.keyX != 0 || h.keyY != 0)
            {
                float l = Hypot(h.keyX, h.keyY);
                mx = h.keyX / l * HeroData.MoveSpeed;
                my = h.keyY / l * HeroData.MoveSpeed;
            }
            else if (h.hasDragTarget)
            {
                float dx = h.dragX - h.x, dy = h.dragY - h.y;
                float d = Hypot(dx, dy);
                if (d > 2)
                {
                    float sp = System.Math.Min(HeroData.MoveSpeed * 1.25f, d / dt);
                    mx = dx / d * sp;
                    my = dy / d * sp;
                }
            }
            h.x += (mx * h.speedMult + h.kbx) * dt;
            h.y += (my * h.speedMult + h.kby) * dt;
            float decay = Exp(-7 * dt);
            h.kbx *= decay;
            h.kby *= decay;
            lanes.ResolveHero(h);

            float moved = Hypot(h.x - ox, h.y - oy);
            h.moving = moved > 0.6f;
            if (h.moving)
            {
                h.sinceMove = 0;
                h.stillTime = 0;
                h.firing = false;
            }
            else
            {
                h.sinceMove += dt;
                if (h.sinceMove > HeroData.StopDelay)
                {
                    h.firing = true;
                    h.stillTime += dt;
                }
            }
            if (h.hurtFlash > 0) h.hurtFlash -= dt;

            h.fireCd -= dt;
            if (h.firing && h.fireCd <= 0)
            {
                var target = PickTarget();
                if (target != null)
                {
                    Shoot(target);
                    h.fireCd = FireInterval();
                }
            }
        }

        Body PickTarget()
        {
            var h = world.hero;
            Body best = null;
            float bestScore = float.MaxValue;
            foreach (var e in world.Hostiles())
            {
                float score = Dist2(h.x, h.y, e.x, e.y);
                if (score > Range * Range) continue;
                if (lanes.LineBlocked(h.x, h.y, e.x, e.y)) score *= 6; // prefiere tiros limpios
                if (score < bestScore) { bestScore = score; best = e; }
            }
            return best;
        }

        void Shoot(Body t)
        {
            var w = world;
            var h = w.hero;
            // Apunta adelantándose un poco al movimiento del objetivo.
            float lead = Sqrt(Dist2(h.x, h.y, t.x, t.y)) / HeroData.ArrowSpeed;
            float tx = t.x + t.vx * lead * 0.5f;
            float ty = t.y + t.vy * lead * 0.5f;
            float a = Atan2(ty - h.y, tx - h.x);
            h.aimAngle = a;
            bool ice = h.imbueShots > 0;
            if (ice) h.imbueShots--;
            w.bus.HeroShot(ice);
            var st = Cards.All["flecha"];
            w.projectiles.Add(new Projectile
            {
                id = w.NewId(), fromHero = true, x = h.x + Cos(a) * 18, y = h.y + Sin(a) * 18,
                vx = Cos(a) * HeroData.ArrowSpeed, vy = Sin(a) * HeroData.ArrowSpeed,
                r = HeroData.ArrowRadius, damage = HeroData.ArrowDamage + (ice ? st.S("bonus") : 0),
                element = ice ? Element.Agua : Element.Neutro, slow = ice ? st.S("slow") : 0,
                pierce = h.upgrades.Contains("perforante") ? 1 : 0,
            });
        }
    }

    /// <summary>Flechas del héroe (perforación y rebote en el carril izquierdo) y proyectiles enemigos.</summary>
    public class ProjectileSystem
    {
        readonly World world;
        readonly LaneSystem lanes;

        public ProjectileSystem(World world, LaneSystem lanes) { this.world = world; this.lanes = lanes; }

        public void Update(float dt)
        {
            var w = world;
            foreach (var p in w.projectiles.ToArray())
            {
                if (p.dead) continue;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                var h = w.hero;
                if (p.x < 20 || p.x > 520 || p.y < -20 || p.y > w.level.length + 20 || System.Math.Abs(p.y - h.y) > 900) { p.dead = true; continue; }
                if (lanes.ShotHitsSolid(p.x, p.y, p.r)) { p.dead = true; continue; }
                if (p.fromHero) HeroArrow(p);
                else EnemyBolt(p);
            }
            w.projectiles.RemoveAll(p => p.dead);
        }

        void HeroArrow(Projectile p)
        {
            var w = world;
            foreach (var e in w.Hostiles())
            {
                if (p.hitIds.Contains(e.id)) continue;
                float rr = e.r + p.r;
                if (Dist2(p.x, p.y, e.x, e.y) > rr * rr) continue;
                p.hitIds.Add(e.id);
                w.DamageBody(e, p.damage, p.element);
                if (p.slow > 0) w.Slow(e, 1 - p.slow, Cards.All["flecha"].S("slowTime"));
                if (p.hitIds.Count == 2) w.stats.multiHits++;
                // Carril izquierdo = carril de tiro limpio: la flecha rebota una vez.
                if (!p.bounced && w.level.ricochet && e.x < 270)
                {
                    var next = NearestOther(e, p);
                    if (next != null)
                    {
                        p.bounced = true;
                        float a = Atan2(next.y - e.y, next.x - e.x);
                        p.x = e.x; p.y = e.y;
                        p.vx = Cos(a) * HeroData.ArrowSpeed;
                        p.vy = Sin(a) * HeroData.ArrowSpeed;
                        return;
                    }
                }
                if (p.pierce > 0) { p.pierce--; continue; }
                p.dead = true;
                return;
            }
        }

        Body NearestOther(Body from, Projectile p)
        {
            Body best = null;
            float bd = HeroData.RicochetRange * HeroData.RicochetRange;
            foreach (var e in world.Hostiles())
            {
                if (e.id == from.id || p.hitIds.Contains(e.id)) continue;
                float d = Dist2(from.x, from.y, e.x, e.y);
                if (d < bd && !lanes.LineBlocked(from.x, from.y, e.x, e.y)) { bd = d; best = e; }
            }
            return best;
        }

        void EnemyBolt(Projectile p)
        {
            var w = world;
            // Los esbirros aliados bloquean los proyectiles enemigos.
            foreach (var a in w.allies)
            {
                if (a.dead || a.type == "ariete" || a.type == "trampa") continue;
                float rr = a.r + p.r;
                if (Dist2(p.x, p.y, a.x, a.y) < rr * rr)
                {
                    w.DamageBody(a, p.damage);
                    p.dead = true;
                    return;
                }
            }
            var h = w.hero;
            float hr = h.r * 0.8f + p.r;
            if (Dist2(p.x, p.y, h.x, h.y) < hr * hr)
            {
                w.DamageHero(p.damage);
                p.dead = true;
            }
        }

        public void SpawnBolt(float x, float y, float angle, float speed, float damage, Element element = Element.Bruma)
        {
            var w = world;
            w.projectiles.Add(new Projectile
            {
                id = w.NewId(), fromHero = false, x = x, y = y, vx = Cos(angle) * speed, vy = Sin(angle) * speed,
                r = 7, damage = damage, element = element,
            });
        }
    }
}
