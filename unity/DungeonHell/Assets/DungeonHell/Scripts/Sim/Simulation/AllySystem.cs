using System;
using DungeonHell.Data;
using static DungeonHell.Core.GameMath;

namespace DungeonHell.Simulation
{
    /// <summary>Comportamiento de esbirros, estructuras y trampas invocadas, y de las áreas de hechizo.</summary>
    public class AllySystem
    {
        readonly World world;
        readonly LaneSystem lanes;

        public AllySystem(World world, LaneSystem lanes) { this.world = world; this.lanes = lanes; }

        public void Update(float dt)
        {
            var w = world;
            foreach (var a in w.allies.ToArray())
            {
                if (a.dead) continue;
                a.life -= dt;
                if (a.flash > 0) a.flash -= dt;
                if (a.life <= 0 || a.hp <= 0) { a.dead = true; continue; }
                switch (a.type)
                {
                    case "escudero": Melee(a, dt, Cards.All["escudero"].S("dps"), 0); break;
                    case "golem": Melee(a, dt, Cards.All["golem"].S("dps"), Cards.All["golem"].S("freeze")); break;
                    case "ariete": Ariete(a, dt); break;
                    case "totem": Totem(a, dt); break;
                    case "muro": Muro(a); break;
                    case "trampa": Trampa(a); break;
                }
            }
            w.allies.RemoveAll(a => a.dead);
            Areas(dt);
        }

        void Melee(Ally a, float dt, float dps, float freeze)
        {
            var w = world;
            a.attackCd -= dt;
            if (a.attackCd > 0) return;
            foreach (var e in w.Hostiles())
            {
                float rr = a.r + e.r + 8;
                if (Dist2(a.x, a.y, e.x, e.y) < rr * rr)
                {
                    w.DamageBody(e, dps * 0.8f * a.mult, a.element);
                    if (freeze > 0) w.Freeze(e, freeze);
                    a.attackCd = 0.8f;
                    return;
                }
            }
        }

        void Ariete(Ally a, float dt)
        {
            var w = world;
            var s = Cards.All["ariete"];
            float step = s.S("speed") * dt;
            a.x += a.dirX * step;
            a.y += a.dirY * step;
            a.travelled += step;
            if (a.travelled > s.S("range") || lanes.PointInSolid(a.x + a.dirX * a.r, a.y + a.dirY * a.r) || a.x < 40 || a.x > 500) { a.dead = true; return; }
            float push = s.S("push");
            foreach (var e in w.Hostiles())
            {
                if (a.hitIds.Contains(e.id)) continue;
                float rr = a.r + e.r;
                if (Dist2(a.x, a.y, e.x, e.y) > rr * rr) continue;
                a.hitIds.Add(e.id);
                a.hits++;
                float sx = -a.dirY, sy = a.dirX; // perpendicular
                float side = Sign((e.x - a.x) * sx + (e.y - a.y) * sy);
                if (side == 0) side = 1;
                w.DamageBody(e, s.S("damage") * a.mult * (e is Boss ? 1.8f : 1f), a.element);
                lanes.Impulse(e, (a.dirX * push + sx * side * push * 0.3f) * a.mult, (a.dirY * push + sy * side * push * 0.3f) * a.mult);
                if (e is Boss boss)
                {
                    if (boss.state == BossState.Charge)
                    {
                        boss.state = BossState.Recover;
                        boss.timer = 1.2f;
                        w.bus.Banner("¡Choque de carneros!");
                    }
                    a.dead = true;
                    return;
                }
                if (a.hits >= s.S("hits")) { a.dead = true; return; }
            }
        }

        void Totem(Ally a, float dt)
        {
            var w = world;
            var s = Cards.All["totem"];
            float R = s.S("pullRadius");
            foreach (var e in w.enemies)
            {
                if (e.dead) continue;
                float dx = a.x - e.x, dy = a.y - e.y;
                float d = Hypot(dx, dy);
                if (d > R || d < a.r + e.r) { if (e.pulledBy == a.id) e.pulledBy = 0; continue; }
                e.pulledBy = a.id;
                float strength = s.S("pull") * a.mult * (1 - d / R * 0.5f) / Math.Max(1, e.mass * 0.7f);
                e.x += dx / d * strength * dt;
                e.y += dy / d * strength * dt;
                lanes.Resolve(e);
            }
        }

        /// <summary>Muro de escarcha: bloquea (la IA lo trata como sólido) y congela a quien lo toca.</summary>
        void Muro(Ally a)
        {
            foreach (var e in world.Hostiles())
                if (Math.Abs(e.x - a.x) < a.w / 2 + e.r && Math.Abs(e.y - a.y) < a.r + e.r && e.status.frozenT <= 0)
                    world.Freeze(e, 0.9f);
        }

        void Trampa(Ally a)
        {
            var w = world;
            var s = Cards.All["trampa"];
            bool triggered = false;
            foreach (var e in w.Hostiles())
                if (Dist2(a.x, a.y, e.x, e.y) < (a.r + e.r) * (a.r + e.r)) { triggered = true; break; }
            if (!triggered) return;
            a.dead = true;
            float blast = s.S("blast");
            foreach (var e in w.Hostiles())
            {
                if (Dist2(a.x, a.y, e.x, e.y) > (blast + e.r) * (blast + e.r)) continue;
                w.DamageBody(e, s.S("damage") * a.mult, Element.Fuego, true);
                w.Burn(e, 10 * a.mult, 3);
            }
            w.bus.WallSlam(a.x, a.y, 0);
            w.bus.Banner("¡Trampa ígnea!");
        }

        void Areas(float dt)
        {
            var w = world;
            foreach (var ar in w.areas)
            {
                ar.t += dt;
                if (ar.kind == AreaKind.Rain)
                {
                    var st = Cards.All["lluvia"];
                    foreach (var e in w.Hostiles())
                    {
                        if (Dist2(ar.x, ar.y, e.x, e.y) > (ar.r + e.r) * (ar.r + e.r)) continue;
                        w.DamageBody(e, st.S("dps") * ar.mult * dt, Element.Agua, false, true);
                        w.Slow(e, st.S("slow"), 0.3f);
                    }
                    if (ar.t >= ar.dur) ar.done = true;
                }
                else if (ar.kind == AreaKind.Meteor && ar.t >= ar.dur && !ar.done)
                {
                    ar.done = true;
                    var st = Cards.All["meteoro"];
                    foreach (var e in w.Hostiles())
                    {
                        float d = Hypot(e.x - ar.x, e.y - ar.y);
                        if (d > ar.r + e.r) continue;
                        w.DamageBody(e, st.S("damage") * ar.mult, Element.Fuego, true);
                        w.Burn(e, 12, 3);
                        float n = d > 1 ? 1 / d : 0;
                        lanes.Impulse(e, (e.x - ar.x) * n * st.S("push"), (e.y - ar.y) * n * st.S("push"));
                    }
                    w.bus.WallSlam(ar.x, ar.y, 0);
                }
            }
            w.areas.RemoveAll(a => a.done && !(a.kind == AreaKind.Meteor && a.t < a.dur + 0.4f));
        }
    }
}
