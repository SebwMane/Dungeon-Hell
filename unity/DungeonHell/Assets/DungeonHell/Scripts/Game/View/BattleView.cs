using System.Collections.Generic;
using DungeonHell.Data;
using DungeonHell.Simulation;
using UnityEngine;

namespace DungeonHell.View
{
    /// <summary>
    /// Dibuja el combate en 3D: arma el pasillo a partir de los datos de la sala y mantiene una figura
    /// por cada cuerpo de la simulación. Solo lee el estado; nunca lo cambia.
    /// </summary>
    public class BattleView : MonoBehaviour
    {
        public Camera cam;
        CombatLoop loop;
        Transform arena, units, fx;
        UnitView heroView, bossView;
        readonly Dictionary<int, UnitView> enemyViews = new Dictionary<int, UnitView>();
        readonly Dictionary<int, UnitView> allyViews = new Dictionary<int, UnitView>();
        readonly List<GameObject> gateObjs = new List<GameObject>();
        readonly List<(Hazard hz, Renderer r, Color on, Color off)> hazardObjs = new List<(Hazard, Renderer, Color, Color)>();
        readonly List<Transform> shotPool = new List<Transform>();
        readonly List<Transform> areaPool = new List<Transform>();
        Material arrowMat, iceMat, boltMat, rainMat, meteorMat;
        Transform telegraph;
        float telegraphT;
        float camZ;
        float shake;

        public void Init(CombatLoop loop, Camera cam)
        {
            this.loop = loop;
            this.cam = cam;
            var level = loop.world.level;
            Coords.Length = level.length;
            arena = new GameObject("Arena").transform; arena.SetParent(transform, false);
            units = new GameObject("Units").transform; units.SetParent(transform, false);
            fx = new GameObject("Fx").transform; fx.SetParent(transform, false);
            arrowMat = Mats.Unlit(new Color(1f, 0.92f, 0.7f));
            iceMat = Mats.Unlit(new Color(0.6f, 0.9f, 1f));
            boltMat = Mats.Unlit(new Color(0.8f, 0.45f, 1f));
            rainMat = Mats.Unlit(new Color(0.4f, 0.7f, 1f, 0.5f));
            meteorMat = Mats.Unlit(new Color(1f, 0.45f, 0.1f, 0.6f));
            BuildArena(level);
            heroView = UnitView.Create("heroe", HeroData.Radius, Element.Neutro, false, units);
            camZ = Coords.ToWorld(level.startX, level.startY).z;
            PlaceCamera(true);

            var bus = loop.bus;
            bus.OnEnemyDied += (id, type, x, y) => { if (enemyViews.TryGetValue(id, out var v)) { v.Die(); enemyViews.Remove(id); } };
            bus.OnHeroDamaged += (hp, max) => shake = Mathf.Max(shake, 0.12f);
            bus.OnWallSlam += (x, y, d) => shake = Mathf.Max(shake, 0.08f);
            bus.OnBossTelegraph += (x, dur) => ShowTelegraph(x, dur);
        }

        // ---------- Escenario ----------

        void BuildArena(LevelDef level)
        {
            bool lava = level.theme == Theme.Lava;
            Color floorA = lava ? new Color(0.22f, 0.15f, 0.13f) : new Color(0.24f, 0.22f, 0.26f);
            Color floorB = lava ? new Color(0.27f, 0.18f, 0.15f) : new Color(0.28f, 0.26f, 0.3f);
            Color wallC = lava ? new Color(0.25f, 0.16f, 0.13f) : new Color(0.33f, 0.31f, 0.36f);
            Color pillarC = lava ? new Color(0.35f, 0.2f, 0.15f) : new Color(0.42f, 0.4f, 0.46f);

            // Suelo en losas alternas (ayuda a leer el avance).
            float slab = 150;
            int n = Mathf.CeilToInt(level.length / slab);
            for (int i = 0; i < n; i++)
            {
                float y0 = i * slab, y1 = Mathf.Min(level.length, y0 + slab);
                Box(arena, Layout.BoundLeft, y0, Layout.BoundRight - Layout.BoundLeft, y1 - y0, -0.1f, 0.1f, i % 2 == 0 ? floorA : floorB);
            }
            // Muros laterales.
            Box(arena, Layout.BoundLeft - 40, 0, 40, level.length, 0, 0.9f, wallC);
            Box(arena, Layout.BoundRight, 0, 40, level.length, 0, 0.9f, wallC);
            // Muro del fondo (salida).
            Box(arena, Layout.BoundLeft - 40, -40, Layout.BoundRight - Layout.BoundLeft + 80, 40, 0, 1.6f, wallC);

            foreach (var s in level.solids)
                Box(arena, s.x, s.y, s.w, s.h, 0, s.tall ? 1.1f : 0.32f, s.tall ? pillarC : wallC);

            foreach (var z in level.zones)
            {
                if (z.gate == null) { gateObjs.Add(null); continue; }
                var g = Box(arena, z.gate.x, z.gate.y, z.gate.w, z.gate.h, 0, 0.8f, new Color(0.35f, 0.3f, 0.28f));
                g.name = "Porton";
                gateObjs.Add(g);
            }

            foreach (var hz in level.hazards)
            {
                Color on, off;
                switch (hz.kind)
                {
                    case HazardKind.Lava: on = off = new Color(1f, 0.42f, 0.08f); break;
                    case HazardKind.Water: on = off = new Color(0.2f, 0.45f, 0.75f); break;
                    case HazardKind.Grate: on = new Color(1f, 0.35f, 0.1f); off = new Color(0.25f, 0.12f, 0.1f); break;
                    default: on = new Color(0.8f, 0.78f, 0.75f); off = new Color(0.32f, 0.3f, 0.3f); break; // pinchos
                }
                var go = Box(arena, hz.x, hz.y, hz.w, hz.h, 0, 0.012f, off, lit: false);
                go.name = "Trampa_" + hz.kind;
                hazardObjs.Add((hz, go.GetComponent<Renderer>(), on, off));
            }

            // Antorchas: pocas luces para que rinda en celulares.
            for (float y = level.length - 200; y > 0; y -= 600)
            {
                Torch(Layout.BoundLeft - 5, y);
                Torch(Layout.BoundRight + 5, y - 300);
            }

            // Marca de la arena del jefe.
            var mark = Box(arena, Layout.BoundLeft, level.boss.arenaBottom - 6, Layout.BoundRight - Layout.BoundLeft, 6, 0, 0.015f, new Color(0.55f, 0.2f, 0.65f), lit: false);
            mark.name = "LineaJefe";

            telegraph = Box(fx, 0, 0, 1, 1, 0, 0.02f, new Color(1f, 0.2f, 0.2f, 0.5f), lit: false).transform;
            telegraph.gameObject.SetActive(false);
        }

        GameObject Box(Transform parent, float x, float y, float w, float h, float bottom, float height, Color c, bool lit = true)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            Destroy(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            var center = Coords.ToWorld(x + w / 2, y + h / 2);
            go.transform.position = new Vector3(center.x, bottom + height / 2, center.z);
            go.transform.localScale = new Vector3(Coords.Size(w), height, Coords.Size(h));
            go.GetComponent<Renderer>().sharedMaterial = lit ? Mats.Lit(c) : Mats.Unlit(c);
            return go;
        }

        void Torch(float x, float y)
        {
            var go = new GameObject("Antorcha");
            go.transform.SetParent(arena, false);
            go.transform.position = Coords.ToWorld(x, y, 1.1f);
            var l = go.AddComponent<Light>();
            l.type = LightType.Point;
            l.color = new Color(1f, 0.65f, 0.35f);
            l.range = 4.5f;
            l.intensity = 2.2f;
            var flame = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            Destroy(flame.GetComponent<Collider>());
            flame.transform.SetParent(go.transform, false);
            flame.transform.localScale = Vector3.one * 0.14f;
            flame.GetComponent<Renderer>().sharedMaterial = Mats.Unlit(new Color(1f, 0.7f, 0.3f));
        }

        void ShowTelegraph(float x, float dur)
        {
            var lv = loop.world.level;
            var c = Coords.ToWorld(x, (lv.boss.homeY + lv.boss.arenaBottom) / 2);
            telegraph.position = new Vector3(c.x, 0.03f, c.z);
            float w = loop.world.boss != null ? loop.world.boss.r * 2 : 90;
            telegraph.localScale = new Vector3(Coords.Size(w), 0.02f, Coords.Size(lv.boss.arenaBottom - lv.boss.homeY + 60));
            telegraph.gameObject.SetActive(true);
            telegraphT = dur;
        }

        // ---------- Cada cuadro ----------

        void LateUpdate()
        {
            if (loop == null) return;
            var w = loop.world;

            // Héroe
            var h = w.hero;
            var hb = new Body { x = h.x, y = h.y, r = h.r, hp = h.hp, maxHp = h.maxHp };
            heroView.Sync(hb, h.hurtFlash, h.firing, cam);
            if (h.firing) heroView.FaceAngle(h.aimAngle);

            // Enemigos
            foreach (var e in w.enemies)
            {
                if (e.dead) continue;
                if (!enemyViews.TryGetValue(e.id, out var v))
                {
                    v = UnitView.Create(e.def.id, e.r, e.element, false, units);
                    v.transform.position = Coords.ToWorld(e.x, e.y);
                    enemyViews[e.id] = v;
                }
                v.Sync(e, e.flash, e.attacking, cam);
            }
            Prune(enemyViews, w.enemies);

            // Jefe
            if (w.boss != null)
            {
                if (bossView == null)
                {
                    bossView = UnitView.Create(w.boss.def.id, w.boss.r, w.boss.element, true, units);
                    bossView.transform.position = Coords.ToWorld(w.boss.x, w.boss.y);
                }
                if (w.boss.dead) bossView.Die();
                else bossView.Sync(w.boss, w.boss.flash, w.boss.state == BossState.Charge, cam, false);
            }

            // Aliados
            foreach (var a in w.allies)
            {
                if (a.dead) continue;
                if (!allyViews.TryGetValue(a.id, out var v))
                {
                    v = UnitView.Create(a.type, a.type == "muro" ? a.w / 2 : a.r, a.element, false, units);
                    v.transform.position = Coords.ToWorld(a.x, a.y);
                    allyViews[a.id] = v;
                }
                v.Sync(a, a.flash, false, cam);
            }
            Prune(allyViews, w.allies);

            // Portones y trampas
            for (int i = 0; i < gateObjs.Count; i++)
            {
                var g = gateObjs[i];
                if (g == null || !w.gatesOpen[i] || !g.activeSelf) continue;
                var p = g.transform.position;
                p.y -= Time.deltaTime * 1.5f;
                g.transform.position = p;
                if (p.y < -0.6f) g.SetActive(false);
            }
            for (int i = 0; i < hazardObjs.Count; i++)
            {
                var (hz, r, on, off) = hazardObjs[i];
                var c = w.hazardOn[i] ? on : off;
                if (hz.kind == HazardKind.Lava) c *= 0.85f + 0.15f * Mathf.Sin(Time.time * 3f + i);
                Mats.SetColor(r.material, c);
            }

            SyncShots(w);
            SyncAreas(w);

            if (telegraphT > 0)
            {
                telegraphT -= Time.deltaTime;
                if (telegraphT <= 0) telegraph.gameObject.SetActive(false);
            }

            PlaceCamera(false);
        }

        void Prune<T>(Dictionary<int, UnitView> views, List<T> alive) where T : Body
        {
            if (views.Count == 0) return;
            var ids = new HashSet<int>();
            foreach (var b in alive) if (!b.dead) ids.Add(b.id);
            var gone = new List<int>();
            foreach (var kv in views) if (!ids.Contains(kv.Key)) gone.Add(kv.Key);
            foreach (var id in gone) { views[id].Die(); views.Remove(id); }
        }

        void SyncShots(World w)
        {
            int i = 0;
            foreach (var p in w.projectiles)
            {
                if (p.dead) continue;
                var t = Pooled(shotPool, i++, PrimitiveType.Capsule);
                t.position = Coords.ToWorld(p.x, p.y, 0.55f);
                if (p.fromHero)
                {
                    t.localScale = new Vector3(0.05f, 0.14f, 0.05f);
                    t.rotation = Quaternion.LookRotation(new Vector3(p.vx, 0, -p.vy)) * Quaternion.Euler(90, 0, 0);
                    t.GetComponent<Renderer>().sharedMaterial = p.element == Element.Agua ? iceMat : arrowMat;
                }
                else
                {
                    t.localScale = Vector3.one * 0.14f;
                    t.rotation = Quaternion.identity;
                    t.GetComponent<Renderer>().sharedMaterial = boltMat;
                }
            }
            for (; i < shotPool.Count; i++) shotPool[i].gameObject.SetActive(false);
        }

        void SyncAreas(World w)
        {
            int i = 0;
            foreach (var a in w.areas)
            {
                var t = Pooled(areaPool, i++, PrimitiveType.Cylinder);
                t.position = Coords.ToWorld(a.x, a.y, 0.02f);
                float d = Coords.Size(a.r * 2);
                float k = a.kind == AreaKind.Meteor ? Mathf.Clamp01(a.t / Mathf.Max(0.01f, a.dur)) : 1f;
                t.localScale = new Vector3(d * k, 0.01f, d * k);
                t.GetComponent<Renderer>().sharedMaterial = a.kind == AreaKind.Rain ? rainMat : meteorMat;
            }
            for (; i < areaPool.Count; i++) areaPool[i].gameObject.SetActive(false);
        }

        Transform Pooled(List<Transform> pool, int i, PrimitiveType type)
        {
            if (i >= pool.Count)
            {
                var go = GameObject.CreatePrimitive(type);
                Destroy(go.GetComponent<Collider>());
                go.transform.SetParent(fx, false);
                pool.Add(go.transform);
            }
            var t = pool[i];
            t.gameObject.SetActive(true);
            return t;
        }

        // ---------- Cámara ----------

        /// <summary>Cámara inclinada detrás del héroe, fija en X para leer el tablero completo.</summary>
        void PlaceCamera(bool snap)
        {
            if (cam == null) return;
            var h = loop.world.hero;
            float targetZ = Coords.ToWorld(h.x, h.y).z + 2.4f;
            camZ = snap ? targetZ : Mathf.Lerp(camZ, targetZ, 1f - Mathf.Exp(-6f * Time.deltaTime));
            var look = new Vector3(0, 0, camZ);
            var pos = look + new Vector3(0, 9.0f, -6.2f);
            if (shake > 0)
            {
                shake -= Time.deltaTime;
                pos += Random.insideUnitSphere * shake * 0.6f;
            }
            cam.transform.position = pos;
            cam.transform.LookAt(look);
        }

        /// <summary>Pantalla a punto del pasillo (para jugar cartas y mover al héroe).</summary>
        public bool ScreenToGame(Vector2 screen, out Vector2 game) => Coords.ScreenToGame(cam, screen, out game);

        public Vector2 GameToScreen(float x, float y, float height = 0.9f)
        {
            var p = cam.WorldToScreenPoint(Coords.ToWorld(x, y, height));
            return new Vector2(p.x, p.y);
        }
    }
}
