using System;
using System.Collections.Generic;
using DungeonHell.Core;
using DungeonHell.Data;
using static DungeonHell.Core.GameMath;

namespace DungeonHell.Simulation
{
    /// <summary>Terreno: muros, portones, trampas del suelo y física de empuje (KnockbackAndLaneSystem del juego web).</summary>
    public class LaneSystem
    {
        const float Friction = 5.5f;
        const float SlamSpeed = 230;

        readonly World world;
        readonly float[] clocks;
        float heroAcc, heroAccT;

        public LaneSystem(World world)
        {
            this.world = world;
            clocks = new float[world.level.hazards.Length];
            for (int i = 0; i < clocks.Length; i++) clocks[i] = i * 0.37f;
        }

        /// <summary>Sólidos activos: muros del nivel y portones aún cerrados.</summary>
        public List<Rect2> Solids()
        {
            var w = world;
            var list = new List<Rect2>(w.level.solids);
            for (int i = 0; i < w.level.zones.Length; i++)
                if (w.level.zones[i].gate != null && !w.gatesOpen[i]) list.Add(w.level.zones[i].gate);
            return list;
        }

        /// <summary>Muros altos y portones: tapan el tiro. Los muros bajos no.</summary>
        static bool BlocksShots(Rect2 r) => !(r is Solid s) || s.tall;

        public void Impulse(Body b, float ix, float iy)
        {
            b.vx += ix / b.mass;
            b.vy += iy / b.mass;
            float force = Hypot(ix, iy) / b.mass;
            if (force > 80) world.bus.EnemyKnockedBack(b.id, b.x, b.y, force);
        }

        public float KbSpeed(Body b) => Hypot(b.vx, b.vy);

        /// <summary>Integra empuje + movimiento propio y resuelve choques; un empujón fuerte contra un muro hace daño.</summary>
        public void Move(Body b, float mx, float my, float dt, bool solids = true)
        {
            float preSpeed = KbSpeed(b);
            b.x += (b.vx + mx) * dt;
            b.y += (b.vy + my) * dt;
            float decay = Exp(-Friction * dt);
            b.vx *= decay;
            b.vy *= decay;
            bool hit = Resolve(b, solids);
            if (hit && preSpeed > SlamSpeed)
            {
                int damage = (int)Math.Round(10 + preSpeed * 0.035f);
                world.stats.wallSlams++;
                world.bus.WallSlam(b.x, b.y, damage);
                if (b is Enemy || b is Boss) world.DamageBody(b, damage, Element.Neutro, true);
                b.vx *= 0.2f;
                b.vy *= 0.2f;
            }
        }

        public bool Resolve(Body b, bool solids = true)
        {
            float x = b.x, y = b.y, vx = b.vx, vy = b.vy;
            bool hit = ResolveRaw(ref x, ref y, b.r, ref vx, ref vy, true, solids);
            b.x = x; b.y = y; b.vx = vx; b.vy = vy;
            return hit;
        }

        public void ResolvePoint(ref float x, ref float y, float r)
        {
            float vx = 0, vy = 0;
            ResolveRaw(ref x, ref y, r, ref vx, ref vy, false, true);
        }

        public void ResolveHero(Hero h)
        {
            float vx = h.kbx, vy = h.kby;
            ResolveRaw(ref h.x, ref h.y, h.r, ref vx, ref vy, false, true);
        }

        bool ResolveRaw(ref float x, ref float y, float r, ref float vx, ref float vy, bool hasVel, bool solids)
        {
            bool hit = false;
            float L = world.level.length;
            float minX = Layout.BoundLeft + r, maxX = Layout.BoundRight - r;
            if (x < minX) { x = minX; hit = true; if (hasVel && vx < 0) vx = 0; }
            if (x > maxX) { x = maxX; hit = true; if (hasVel && vx > 0) vx = 0; }
            if (y < r * 0.5f) { y = r * 0.5f; hit = true; if (hasVel && vy < 0) vy = 0; }
            if (y > L - r * 0.5f) { y = L - r * 0.5f; hit = true; if (hasVel && vy > 0) vy = 0; }
            if (!solids) return hit;
            foreach (var rc in Solids())
            {
                float nx = Clamp(x, rc.x, rc.x + rc.w);
                float ny = Clamp(y, rc.y, rc.y + rc.h);
                float dx = x - nx, dy = y - ny;
                float d2 = dx * dx + dy * dy;
                if (d2 >= r * r) continue;
                hit = true;
                if (d2 > 0.0001f)
                {
                    float d = Sqrt(d2);
                    x = nx + dx / d * r;
                    y = ny + dy / d * r;
                    dx /= d; dy /= d;
                }
                else
                {
                    float left = x - rc.x, right = rc.x + rc.w - x, top = y - rc.y, bottom = rc.y + rc.h - y;
                    float m = Math.Min(Math.Min(left, right), Math.Min(top, bottom));
                    if (m == left) { x = rc.x - r; dx = -1; dy = 0; }
                    else if (m == right) { x = rc.x + rc.w + r; dx = 1; dy = 0; }
                    else if (m == top) { y = rc.y - r; dx = 0; dy = -1; }
                    else { y = rc.y + rc.h + r; dx = 0; dy = 1; }
                }
                if (hasVel)
                {
                    float vn = vx * dx + vy * dy;
                    if (vn < 0) { vx -= vn * dx; vy -= vn * dy; }
                }
            }
            return hit;
        }

        /// <summary>¿Un muro alto o un portón cerrado tapa la línea de tiro?</summary>
        public bool LineBlocked(float x1, float y1, float x2, float y2)
        {
            foreach (var r in Solids()) if (BlocksShots(r) && SegmentHitsRect(x1, y1, x2, y2, r)) return true;
            return false;
        }

        public bool ShotHitsSolid(float x, float y, float r)
        {
            foreach (var rc in Solids()) if (BlocksShots(rc) && CircleRect(x, y, r, rc)) return true;
            return false;
        }

        public bool PointInSolid(float x, float y)
        {
            foreach (var r in Solids()) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
            return false;
        }

        public float OtherLaneDir(float x) => x < Layout.Center ? 1 : -1;

        public void Separate(List<Enemy> bodies)
        {
            for (int i = 0; i < bodies.Count; i++)
            {
                var a = bodies[i];
                if (a.dead) continue;
                for (int j = i + 1; j < bodies.Count; j++)
                {
                    var b = bodies[j];
                    if (b.dead) continue;
                    float dx = b.x - a.x, dy = b.y - a.y;
                    float min = (a.r + b.r) * 0.85f;
                    float d2 = dx * dx + dy * dy;
                    if (d2 >= min * min || d2 < 0.0001f) continue;
                    float d = Sqrt(d2);
                    float push = (min - d) * 0.5f;
                    float wa = b.mass / (a.mass + b.mass), wb = a.mass / (a.mass + b.mass);
                    a.x -= dx / d * push * wa; a.y -= dy / d * push * wa;
                    b.x += dx / d * push * wb; b.y += dy / d * push * wb;
                }
            }
        }

        static bool Inside(Hazard hz, float x, float y, float pad = 0)
            => x > hz.x - pad && x < hz.x + hz.w + pad && y > hz.y - pad && y < hz.y + hz.h + pad;

        /// <summary>¿Hay lava en este punto? (para que la IA evite pisarla)</summary>
        public bool LavaAt(float x, float y)
        {
            foreach (var hz in world.level.hazards) if (hz.kind == HazardKind.Lava && Inside(hz, x, y)) return true;
            return false;
        }

        /// <summary>Trampas del terreno: lava, agua, pinchos y rejillas incandescentes.</summary>
        public void UpdateHazards(float dt)
        {
            var w = world;
            var h = w.hero;
            h.speedMult = 1;
            h.inLava = false;
            float heroDmg = 0;
            var hazards = w.level.hazards;
            for (int i = 0; i < hazards.Length; i++)
            {
                var hz = hazards[i];
                if (hz.Cyclic)
                {
                    clocks[i] = (clocks[i] + dt) % (hz.on + hz.off);
                    w.hazardOn[i] = clocks[i] < hz.on;
                }
                if (!w.hazardOn[i]) continue;
                if (Inside(hz, h.x, h.y))
                {
                    if (hz.kind == HazardKind.Water) h.speedMult = 0.55f;
                    else if (hz.kind == HazardKind.Lava) { h.inLava = true; h.speedMult = 0.7f; heroDmg += 28 * dt; }
                    else heroDmg += 22 * dt;
                }
                foreach (var b in w.Hostiles())
                {
                    if (!Inside(hz, b.x, b.y, -b.r * 0.2f)) continue;
                    if (hz.kind == HazardKind.Water) { if (b.element != Element.Agua) w.Slow(b, 0.6f, 0.2f); continue; }
                    if ((hz.kind == HazardKind.Lava || hz.kind == HazardKind.Grate) && b.element == Element.Fuego) continue;
                    b.hp -= hz.dps * dt * (b is Boss ? 0.4f : 1f);
                    b.flash = 0.06f;
                    if (hz.kind != HazardKind.Spikes) w.Burn(b, 8, 1.5f);
                    if (b.hp <= 0 && !b.dead)
                    {
                        w.Kill(b, true);
                        w.bus.HazardKill(b.x, b.y, hz.kind.ToString().ToLowerInvariant());
                    }
                }
            }
            if (heroDmg > 0)
            {
                w.DamageHero(heroDmg, true);
                heroAcc += heroDmg;
            }
            heroAccT += dt;
            if (heroAccT > 0.5f)
            {
                if (heroAcc >= 1) w.bus.Damage(new DamageEvent { x = h.x, y = h.y - 20, amount = (int)Math.Round(heroAcc), kind = DamageKind.Hero, mult = 1 });
                heroAcc = 0;
                heroAccT = 0;
            }
        }
    }
}
