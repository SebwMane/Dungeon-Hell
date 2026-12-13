using System.Collections.Generic;
using DungeonHell.Core;

namespace DungeonHell.Data
{
    public enum HazardKind { Lava, Water, Spikes, Grate }
    public enum Theme { Piedra, Lava }

    public class Hazard
    {
        public HazardKind kind;
        public float x, y, w, h, dps;
        public float on = -1, off = -1; // cíclico si ambos son >= 0
        public bool Cyclic => on >= 0 && off >= 0;
    }

    /// <summary>Muro del nivel. Los bajos frenan el paso pero no el tiro; los altos tapan ambos.</summary>
    public class Solid : Rect2
    {
        public bool tall;
        public Solid(float x, float y, float w, float h, bool tall) : base(x, y, w, h) { this.tall = tall; }
    }

    public struct SpawnEvent
    {
        public float t, x, y;
        public string type;
        public SpawnEvent(float t, string type, float x, float y) { this.t = t; this.type = type; this.x = x; this.y = y; }
    }

    public class WaveDef { public SpawnEvent[] spawns; }

    public class ZoneDef
    {
        public string name;
        public float top, bottom;
        public WaveDef[] waves;
        public Rect2 gate; // null = sin portón
        public string upgradeOnClear;
    }

    public class LevelBoss { public string id, addsType; public float homeY, arenaBottom, addsEvery; }

    public class Scaling { public float hp = 1, damage = 1, bossHp = 1; }

    public class LevelDef
    {
        public string id, name, subtitle, objective, terrainText, recommended, rewardTable;
        public int order;
        public Theme theme;
        public Element mainElement;
        public float length, startX, startY;
        public Solid[] solids;
        public Hazard[] hazards;
        public ZoneDef[] zones;
        public LevelBoss boss;
        public bool ricochet;
        public int fireCostDelta;
        public string[] creatures;
        public Scaling scaling; // null en misiones; la Torre lo usa
        public bool isTower;
    }

    /// <summary>Niveles recorribles. Coordenadas: x de 40 a 500, y de 0 (salida, arriba) a length (inicio, abajo).</summary>
    public static class Levels
    {
        internal static Solid Low(float x, float y, float w, float h) => new Solid(x, y, w, h, false);
        internal static Solid Tall(float x, float y, float w, float h) => new Solid(x, y, w, h, true);
        internal static Rect2 Gate(float y) => new Rect2(40, y, 460, 26);
        internal static SpawnEvent S(float t, string type, float x, float y) => new SpawnEvent(t, type, x, y);
        internal static WaveDef W(params SpawnEvent[] s) => new WaveDef { spawns = s };
        internal static Hazard Hz(HazardKind k, float x, float y, float w, float h, float dps, float on = -1, float off = -1)
            => new Hazard { kind = k, x = x, y = y, w = w, h = h, dps = dps, on = on, off = off };

        public static readonly Dictionary<string, LevelDef> All = new Dictionary<string, LevelDef>();

        /// <summary>Misiones de la campaña, en orden de desbloqueo (la Torre va aparte).</summary>
        public static readonly string[] Order = { "umbral", "lava" };

        static Levels()
        {
            All["umbral"] = new LevelDef
            {
                id = "umbral", order = 1, name = "Sala 1", subtitle = "El Umbral de Piedra",
                objective = "Atraviesa las tres galerías y derrota a Morak, Guardián del Umbral",
                theme = Theme.Piedra, mainElement = Element.Bruma, length = 2000, startX = 151, startY = 1935, ricochet = true, fireCostDelta = 0,
                terrainText = "Muros bajos dividen los carriles. En el carril izquierdo tus flechas rebotan; a la derecha hay pinchos y pilares.",
                creatures = new[] { "rata", "encapuchado", "bruto" },
                recommended = "Criaturas de bruma: el fuego les hace el doble. La piedra les hace la mitad.",
                rewardTable = "umbral_boss",
                solids = new[]
                {
                    Low(261, 1560, 18, 130), Low(261, 1780, 18, 100),
                    Low(261, 1180, 18, 150), Tall(446, 1290, 54, 54), Tall(278, 1060, 50, 46),
                    Low(261, 520, 18, 140), Low(261, 760, 18, 110), Tall(60, 820, 50, 50),
                },
                hazards = new[]
                {
                    Hz(HazardKind.Spikes, 300, 1150, 170, 60, 30, 1.6f, 1.8f),
                    Hz(HazardKind.Spikes, 60, 640, 170, 60, 30, 1.5f, 1.9f),
                },
                zones = new[]
                {
                    new ZoneDef
                    {
                        name = "La entrada", top = 1450, bottom = 2000, gate = Gate(1424),
                        waves = new[]
                        {
                            W(S(0.3f, "rata", 151, 1490), S(0.6f, "rata", 200, 1480), S(1.4f, "rata", 389, 1480), S(1.9f, "rata", 430, 1490), S(3.2f, "rata", 151, 1480), S(3.5f, "rata", 389, 1480)),
                            W(S(0.3f, "encapuchado", 270, 1500), S(0.8f, "rata", 120, 1480), S(1.0f, "rata", 180, 1480), S(1.6f, "rata", 360, 1480), S(1.8f, "rata", 420, 1480)),
                        },
                    },
                    new ZoneDef
                    {
                        name = "Galería de pinchos", top = 950, bottom = 1424, gate = Gate(924), upgradeOnClear = "perforante",
                        waves = new[]
                        {
                            W(S(0.3f, "encapuchado", 151, 1000), S(0.8f, "bruto", 389, 990), S(1.5f, "rata", 360, 1010), S(1.7f, "rata", 430, 1000)),
                            W(S(0.3f, "encapuchado", 389, 985), S(0.6f, "bruto", 151, 985), S(1.5f, "rata", 120, 1000), S(1.7f, "rata", 200, 1000), S(2.2f, "rata", 389, 1000)),
                        },
                    },
                    new ZoneDef
                    {
                        name = "Marea escalonada", top = 450, bottom = 924, gate = Gate(424),
                        waves = new[]
                        {
                            W(S(0.3f, "rata", 130, 500), S(0.5f, "rata", 190, 500), S(0.7f, "rata", 360, 500), S(0.9f, "rata", 420, 500), S(1.8f, "encapuchado", 151, 480), S(2.0f, "encapuchado", 389, 480)),
                            W(S(0.3f, "bruto", 151, 490), S(0.6f, "bruto", 389, 490), S(1.4f, "rata", 120, 500), S(1.6f, "rata", 200, 500), S(1.8f, "rata", 360, 500), S(2.0f, "rata", 430, 500)),
                        },
                    },
                },
                boss = new LevelBoss { id = "morak", homeY = 130, arenaBottom = 424, addsEvery = 11, addsType = "rata" },
            };

            All["lava"] = new LevelDef
            {
                id = "lava", order = 2, name = "Sala 2", subtitle = "El Abismo de Lava",
                objective = "Cruza el río de magma y derrota al Forjador Infernal",
                theme = Theme.Lava, mainElement = Element.Fuego, length = 2300, startX = 270, startY = 2235, ricochet = false, fireCostDelta = -1,
                terrainText = "¡Forja activa! Las cartas de fuego cuestan 1 menos. Las criaturas de fuego cruzan la lava sin daño; las demás arden en ella.",
                creatures = new[] { "sabueso", "engendro", "piromante", "ballestero", "bruto" },
                recommended = "Mayoría de fuego: el agua les hace el doble y el fuego la mitad. Empuja a los de bruma a la lava.",
                rewardTable = "lava_boss",
                solids = new[] { Low(261, 880, 18, 120), Tall(250, 1470, 40, 40) },
                hazards = new[]
                {
                    Hz(HazardKind.Lava, 40, 1880, 330, 70, 40),
                    Hz(HazardKind.Lava, 150, 2060, 120, 60, 40),
                    Hz(HazardKind.Lava, 40, 1200, 100, 330, 40),
                    Hz(HazardKind.Lava, 420, 1250, 80, 300, 40),
                    Hz(HazardKind.Grate, 190, 1350, 160, 50, 35, 1.4f, 1.8f),
                    Hz(HazardKind.Lava, 140, 760, 360, 70, 40),
                    Hz(HazardKind.Grate, 300, 600, 160, 50, 35, 1.5f, 1.7f),
                    Hz(HazardKind.Lava, 40, 120, 80, 180, 40),
                    Hz(HazardKind.Lava, 420, 120, 80, 180, 40),
                },
                zones = new[]
                {
                    new ZoneDef
                    {
                        name = "Río de magma", top = 1700, bottom = 2300, gate = Gate(1674),
                        waves = new[]
                        {
                            W(S(0.3f, "sabueso", 150, 1740), S(0.6f, "sabueso", 270, 1730), S(0.9f, "sabueso", 390, 1745)),
                            W(S(0.3f, "engendro", 151, 1740), S(0.6f, "engendro", 389, 1740), S(1.5f, "sabueso", 200, 1730), S(1.8f, "sabueso", 340, 1730)),
                        },
                    },
                    new ZoneDef
                    {
                        name = "Pozos ardientes", top = 1100, bottom = 1674, gate = Gate(1074), upgradeOnClear = "perforante",
                        waves = new[]
                        {
                            W(S(0.3f, "piromante", 180, 1140), S(0.6f, "piromante", 360, 1140), S(1.0f, "engendro", 270, 1160)),
                            W(S(0.3f, "ballestero", 270, 1130), S(0.8f, "bruto", 200, 1150), S(1.4f, "sabueso", 300, 1140), S(1.7f, "sabueso", 360, 1140)),
                        },
                    },
                    new ZoneDef
                    {
                        name = "El puente roto", top = 500, bottom = 1074, gate = Gate(474),
                        waves = new[]
                        {
                            W(S(0.3f, "bruto", 389, 560), S(0.6f, "bruto", 151, 560), S(1.2f, "ballestero", 270, 540)),
                            W(S(0.3f, "sabueso", 150, 540), S(0.5f, "sabueso", 270, 540), S(0.7f, "sabueso", 390, 540), S(1.5f, "piromante", 270, 520), S(2.0f, "engendro", 200, 540)),
                        },
                    },
                },
                boss = new LevelBoss { id = "forjador", homeY = 150, arenaBottom = 474, addsEvery = 12, addsType = "sabueso" },
            };

            foreach (var kv in Tower.BuildLevels()) All[kv.id] = kv;
        }
    }
}
