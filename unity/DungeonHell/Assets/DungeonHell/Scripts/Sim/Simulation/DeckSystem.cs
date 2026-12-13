using System;
using System.Collections.Generic;
using DungeonHell.Data;
using static DungeonHell.Core.GameMath;

namespace DungeonHell.Simulation
{
    /// <summary>Regeneración de elixir, mano de 4 cartas con ciclo, y ejecución de invocaciones y hechizos.</summary>
    public class ElixirAndDeckSystem
    {
        public const float ElixirMax = 10;
        const float RegenPerSec = 0.5f;
        const float CastRange = 620; // distancia máxima del héroe a la que se puede jugar una carta

        readonly World world;
        readonly LaneSystem lanes;
        readonly Dictionary<string, int> levels;

        public float elixir;
        public readonly List<string> hand;
        readonly List<string> queue;

        public ElixirAndDeckSystem(World world, LaneSystem lanes, IList<string> deck, Dictionary<string, int> levels, float startElixir)
        {
            this.world = world;
            this.lanes = lanes;
            this.levels = levels ?? new Dictionary<string, int>();
            elixir = startElixir;
            var shuffled = new List<string>(deck);
            Shuffle(shuffled);
            hand = shuffled.GetRange(0, Math.Min(4, shuffled.Count));
            queue = shuffled.GetRange(hand.Count, shuffled.Count - hand.Count);
        }

        public string Next => queue.Count > 0 ? queue[0] : null;

        /// <summary>Coste con el modificador del terreno (la forja abarata el fuego).</summary>
        public int CostOf(string cardId)
        {
            var def = Cards.All[cardId];
            int delta = def.element == Element.Fuego ? world.level.fireCostDelta : 0;
            return Math.Max(1, def.cost + delta);
        }

        public void Update(float dt)
        {
            int before = (int)Math.Floor(elixir);
            elixir = Math.Min(ElixirMax, elixir + RegenPerSec * dt);
            if ((int)Math.Floor(elixir) != before) world.bus.ElixirChanged(elixir, ElixirMax);
        }

        public void AddElixir(float n)
        {
            elixir = Math.Min(ElixirMax, elixir + n);
            world.bus.ElixirChanged(elixir, ElixirMax);
        }

        public bool CanAfford(string cardId) => elixir >= CostOf(cardId);

        public bool Play(int slot, float x, float y)
        {
            var w = world;
            if (slot < 0 || slot >= hand.Count) return false;
            string id = hand[slot];
            if (!Cards.All.TryGetValue(id, out var def)) return false;
            int cost = CostOf(id);
            if (elixir < cost)
            {
                w.bus.CardRejected(id, "Falta elixir");
                return false;
            }
            if (y < 0 || y > w.level.length || Math.Abs(y - w.hero.y) > CastRange)
            {
                w.bus.CardRejected(id, "Suéltala más cerca del héroe");
                return false;
            }
            levels.TryGetValue(id, out int lvl);
            Apply(def, x, y, Cards.LevelMultiplier(Math.Max(1, lvl)));
            elixir -= cost;
            if (queue.Count > 0) { hand[slot] = queue[0]; queue.RemoveAt(0); }
            queue.Add(id);
            w.stats.cardsPlayed++;
            w.bus.CardPlayed(id, x, y);
            w.bus.ElixirChanged(elixir, ElixirMax);
            w.bus.HandChanged(hand, Next);
            return true;
        }

        void Apply(CardDef def, float x, float y, float mult)
        {
            var w = world;
            var h = w.hero;
            switch (def.effect)
            {
                case CardEffect.Tank:
                {
                    PlacePoint(ref x, ref y, def.S("radius"));
                    SpawnAlly("escudero", x, y, def.S("radius"), def.S("hp") * mult, def.S("life"), mult, 4);
                    break;
                }
                case CardEffect.Golem:
                {
                    PlacePoint(ref x, ref y, def.S("radius"));
                    SpawnAlly("golem", x, y, def.S("radius"), def.S("hp") * mult, def.S("life"), mult, 5);
                    break;
                }
                case CardEffect.Magnet:
                {
                    PlacePoint(ref x, ref y, def.S("radius"));
                    SpawnAlly("totem", x, y, def.S("radius"), def.S("hp") * mult, def.S("life"), mult, 99);
                    break;
                }
                case CardEffect.Wall:
                {
                    PlacePoint(ref x, ref y, def.S("radius"));
                    var a = SpawnAlly("muro", x, y, def.S("radius"), def.S("hp") * mult, def.S("life"), mult, 99);
                    a.w = def.S("width");
                    break;
                }
                case CardEffect.Trap:
                {
                    PlacePoint(ref x, ref y, def.S("radius"));
                    SpawnAlly("trampa", x, y, def.S("radius"), 999, def.S("life"), mult, 99);
                    break;
                }
                case CardEffect.Ram:
                {
                    // Sale desde el héroe hacia el punto elegido.
                    var a = SpawnAlly("ariete", h.x, h.y - 10, def.S("radius"), 999, 6, mult, 1);
                    float dx = x - h.x, dy = y - h.y;
                    float d = Hypot(dx, dy);
                    if (d < 0.001f) d = 1;
                    bool straight = dy > -20 && Math.Abs(dx) < 30;
                    a.dirX = straight ? 0 : dx / d;
                    a.dirY = straight ? -1 : dy / d;
                    break;
                }
                case CardEffect.Repulse:
                    Repulse(x, y, def.S("radius"), def.S("push") * mult, def.S("damage") * mult, def);
                    break;
                case CardEffect.Lateral:
                    Lateral(x, y, def.S("radius"), def.S("push") * mult, def.S("damage") * mult);
                    break;
                case CardEffect.Torrent:
                    Torrent(x, y, def, mult);
                    break;
                case CardEffect.Imbue:
                    h.imbueShots = (int)def.S("shots");
                    w.bus.Banner("Flechas heladas listas");
                    break;
                case CardEffect.Rain:
                    w.areas.Add(new AreaEffect { id = w.NewId(), kind = AreaKind.Rain, x = x, y = y, r = def.S("radius"), dur = def.S("duration"), mult = mult, element = Element.Agua });
                    break;
                case CardEffect.Meteor:
                    w.areas.Add(new AreaEffect { id = w.NewId(), kind = AreaKind.Meteor, x = x, y = y, r = def.S("radius"), dur = def.S("delay"), mult = mult, element = Element.Fuego });
                    break;
            }
        }

        void PlacePoint(ref float x, ref float y, float r)
        {
            x = Clamp(x, Layout.BoundLeft + r, Layout.BoundRight - r);
            lanes.ResolvePoint(ref x, ref y, r);
        }

        Ally SpawnAlly(string type, float x, float y, float r, float hp, float life, float mult, float mass)
        {
            var a = new Ally
            {
                id = world.NewId(), type = type, x = x, y = y, r = r, mass = mass, hp = hp, maxHp = hp,
                element = Cards.All[type].element, life = life, maxLife = life, mult = mult,
            };
            world.allies.Add(a);
            return a;
        }

        void Repulse(float x, float y, float radius, float push, float damage, CardDef def)
        {
            var w = world;
            var h = w.hero;
            foreach (var b in w.Hostiles())
            {
                float d = Hypot(b.x - x, b.y - y);
                if (d > radius + b.r) continue;
                // Lejos del héroe
                float ax = b.x - h.x, ay = b.y - h.y;
                float al = Hypot(ax, ay);
                if (al < 0.001f) al = 1;
                float falloff = 1 - Math.Min(1, d / (radius + b.r)) * 0.4f;
                lanes.Impulse(b, ax / al * push * falloff, ay / al * push * falloff);
                w.DamageBody(b, damage, def.element);
                if (b is Boss boss && (boss.state == BossState.Charge || boss.state == BossState.Telegraph))
                {
                    boss.state = BossState.Recover;
                    boss.timer = 1.0f;
                    w.bus.Banner("¡Embestida cortada!");
                }
            }
            foreach (var p in w.projectiles) if (!p.fromHero && Hypot(p.x - x, p.y - y) < radius) p.dead = true;
        }

        void Lateral(float x, float y, float radius, float push, float damage)
        {
            var w = world;
            foreach (var b in w.Hostiles())
            {
                float d = Hypot(b.x - x, b.y - y);
                if (d > radius + b.r) continue;
                float dir = lanes.OtherLaneDir(b.x);
                if (b is Boss boss)
                {
                    boss.chargeX = Clamp(boss.x + dir * 200, Layout.BoundLeft + boss.r, Layout.BoundRight - boss.r);
                    if (boss.state == BossState.Telegraph || boss.state == BossState.Charge)
                    {
                        boss.state = BossState.Recover;
                        boss.timer = 0.9f;
                        w.bus.Banner("¡Jefe desviado!");
                    }
                    w.DamageBody(boss, damage);
                    continue;
                }
                lanes.Impulse(b, dir * push, -push * 0.12f);
                w.DamageBody(b, damage);
            }
        }

        void Torrent(float x, float y, CardDef def, float mult)
        {
            // Ola en una columna, desde el punto hacia adelante (lejos del héroe).
            var w = world;
            float width = def.S("width"), length = def.S("length");
            foreach (var b in w.Hostiles())
            {
                if (Math.Abs(b.x - x) > width / 2 + b.r) continue;
                if (b.y > y + 60 || b.y < y - length) continue;
                lanes.Impulse(b, 0, -def.S("push") * mult);
                w.DamageBody(b, def.S("damage") * mult, Element.Agua);
                w.Slow(b, 0.6f, 1.5f);
                if (b is Boss boss && (boss.state == BossState.Charge || boss.state == BossState.Telegraph)) { boss.state = BossState.Recover; boss.timer = 1.0f; }
            }
            foreach (var p in w.projectiles)
                if (!p.fromHero && Math.Abs(p.x - x) < width / 2 && p.y < y + 60 && p.y > y - length) p.dead = true;
        }
    }
}
