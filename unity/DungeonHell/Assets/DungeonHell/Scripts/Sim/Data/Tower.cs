using System.Collections.Generic;
using static DungeonHell.Data.Levels;

namespace DungeonHell.Data
{
    /// <summary>Torre Oscura: pisos cortos con oleadas mezcladas y un guardián; la dificultad sube con `scaling`.</summary>
    public static class Tower
    {
        public const string Name = "Torre Oscura";
        const float Length = 1300, ZoneTop = 450, GateY = 424;

        class FloorSpec
        {
            public int n;
            public string name, boss, terrainText, recommended;
            public Theme theme;
            public Scaling scaling;
            public Solid[] solids;
            public Hazard[] hazards;
            public WaveDef[] waves;
            public string[] creatures;
        }

        public static string LevelId(int n) => "torre_" + n;

        static FloorSpec[] floors;
        static FloorSpec[] Floors => floors ??= MakeFloors();

        static FloorSpec[] MakeFloors() => new[]
        {
            new FloorSpec
            {
                n = 1, name = "El Primer Peldaño", theme = Theme.Piedra, boss = "morak",
                scaling = new Scaling { hp = 1.1f, damage = 1, bossHp = 0.6f },
                solids = new[] { Low(261, 640, 18, 140), Low(261, 960, 18, 120) },
                hazards = new Hazard[0],
                waves = new[]
                {
                    W(S(0.3f, "rata", 151, 500), S(0.6f, "rata", 389, 500), S(1.2f, "sabueso", 270, 490), S(1.8f, "rata", 200, 500), S(2.1f, "rata", 340, 500)),
                    W(S(0.3f, "encapuchado", 151, 480), S(0.6f, "piromante", 389, 480), S(1.4f, "sabueso", 200, 500), S(1.7f, "sabueso", 340, 500)),
                    W(S(0.3f, "bruto", 151, 490), S(0.8f, "engendro", 389, 490), S(1.5f, "rata", 120, 500), S(1.7f, "rata", 420, 500)),
                },
                terrainText = "Mezcla de bruma y fuego: lleva cartas de agua y de fuego. El guardián del piso es un eco débil de Morak.",
                creatures = new[] { "rata", "sabueso", "encapuchado", "piromante", "bruto", "engendro" },
                recommended = "Mazo mixto: el agua vence al fuego y el fuego a la bruma.",
            },
            new FloorSpec
            {
                n = 2, name = "Balcón del Viento", theme = Theme.Piedra, boss = "forjador",
                scaling = new Scaling { hp = 1.2f, damage = 1.05f, bossHp = 0.55f },
                solids = new[] { Low(261, 640, 18, 140), Tall(446, 860, 54, 54), Tall(40, 1000, 54, 54) },
                hazards = new[]
                {
                    Hz(HazardKind.Spikes, 60, 760, 170, 60, 30, 1.5f, 1.8f),
                    Hz(HazardKind.Spikes, 310, 1040, 170, 60, 30, 1.6f, 1.7f),
                },
                waves = new[]
                {
                    W(S(0.3f, "sabueso", 151, 500), S(0.5f, "sabueso", 389, 500), S(0.9f, "sabueso", 270, 490), S(1.6f, "encapuchado", 270, 470)),
                    W(S(0.3f, "ballestero", 151, 470), S(0.6f, "ballestero", 389, 470), S(1.2f, "bruto", 270, 500), S(1.8f, "rata", 150, 500), S(2.0f, "rata", 390, 500)),
                    W(S(0.3f, "engendro", 151, 490), S(0.5f, "engendro", 389, 490), S(1.2f, "piromante", 270, 470), S(1.8f, "sabueso", 200, 500), S(2.0f, "sabueso", 340, 500)),
                },
                terrainText = "Pinchos cíclicos a ambos lados: empuja a los enemigos sobre ellos cuando se activan.",
                creatures = new[] { "sabueso", "encapuchado", "ballestero", "bruto", "rata", "engendro", "piromante" },
                recommended = "Ballesteros a distancia: usa muros o el Escudero para taparles el tiro.",
            },
            new FloorSpec
            {
                n = 3, name = "La Cornisa", theme = Theme.Lava, boss = "morak",
                scaling = new Scaling { hp = 1.25f, damage = 1.05f, bossHp = 0.5f },
                solids = new[] { Tall(250, 1120, 40, 40) },
                hazards = new[]
                {
                    Hz(HazardKind.Lava, 40, 560, 75, 480, 40),
                    Hz(HazardKind.Lava, 425, 560, 75, 480, 40),
                    Hz(HazardKind.Grate, 190, 700, 160, 50, 35, 1.4f, 1.8f),
                },
                waves = new[]
                {
                    W(S(0.3f, "bruto", 200, 500), S(0.6f, "bruto", 340, 500), S(1.4f, "rata", 220, 500), S(1.6f, "rata", 320, 500), S(1.8f, "rata", 270, 490)),
                    W(S(0.3f, "piromante", 200, 480), S(0.6f, "encapuchado", 340, 480), S(1.2f, "engendro", 270, 500), S(1.8f, "sabueso", 220, 500), S(2.0f, "sabueso", 320, 500)),
                    W(S(0.3f, "ballestero", 270, 470), S(0.8f, "bruto", 200, 500), S(1.0f, "bruto", 340, 500), S(1.8f, "engendro", 270, 500)),
                },
                terrainText = "Una cornisa entre dos ríos de lava: los empujones laterales tiran a los enemigos al fuego.",
                creatures = new[] { "bruto", "rata", "piromante", "encapuchado", "engendro", "sabueso", "ballestero" },
                recommended = "Empellón Lateral brilla aquí: la lava hace el trabajo por ti.",
            },
            new FloorSpec
            {
                n = 4, name = "El Tormento", theme = Theme.Lava, boss = "forjador",
                scaling = new Scaling { hp = 1.6f, damage = 1.25f, bossHp = 1.1f },
                solids = new[] { Low(261, 640, 18, 120), Tall(250, 1000, 40, 40) },
                hazards = new[]
                {
                    Hz(HazardKind.Lava, 40, 760, 150, 70, 40),
                    Hz(HazardKind.Lava, 350, 760, 150, 70, 40),
                    Hz(HazardKind.Grate, 60, 1080, 160, 50, 35, 1.5f, 1.7f),
                    Hz(HazardKind.Grate, 320, 1080, 160, 50, 35, 1.7f, 1.5f),
                    Hz(HazardKind.Lava, 40, 120, 80, 180, 40),
                    Hz(HazardKind.Lava, 420, 120, 80, 180, 40),
                },
                waves = new[]
                {
                    W(S(0.3f, "sabueso", 150, 500), S(0.4f, "sabueso", 270, 500), S(0.5f, "sabueso", 390, 500), S(1.2f, "bruto", 270, 480), S(1.8f, "rata", 150, 500), S(2.0f, "rata", 390, 500)),
                    W(S(0.3f, "piromante", 151, 470), S(0.5f, "ballestero", 389, 470), S(1.0f, "engendro", 200, 500), S(1.2f, "engendro", 340, 500), S(2.0f, "encapuchado", 270, 480)),
                    W(S(0.3f, "bruto", 151, 490), S(0.5f, "bruto", 389, 490), S(1.0f, "engendro", 270, 500), S(1.6f, "sabueso", 200, 500), S(1.8f, "sabueso", 340, 500), S(2.4f, "piromante", 270, 470)),
                },
                terrainText = "La cima del caos: rejillas alternas y lava. Los enemigos pegan más fuerte y aguantan más.",
                creatures = new[] { "sabueso", "bruto", "rata", "piromante", "ballestero", "engendro", "encapuchado" },
                recommended = "Mejora tus cartas antes de subir. El Forjador aquí está completo.",
            },
        };

        public static int FloorCount => Floors.Length;
        public static string FloorName(int n) => Floors[n - 1].name;

        internal static IEnumerable<LevelDef> BuildLevels()
        {
            foreach (var f in Floors)
            {
                bool lava = f.theme == Theme.Lava;
                yield return new LevelDef
                {
                    id = LevelId(f.n), order = 100 + f.n, name = "Torre, piso " + f.n, subtitle = f.name,
                    objective = "Sobrevive a tres oleadas y derrota al guardián del piso " + f.n,
                    theme = f.theme, mainElement = lava ? Element.Fuego : Element.Bruma,
                    length = Length, startX = 270, startY = Length - 65, ricochet = false, fireCostDelta = lava ? -1 : 0,
                    terrainText = f.terrainText, creatures = f.creatures, recommended = f.recommended,
                    rewardTable = LevelId(f.n), solids = f.solids, hazards = f.hazards,
                    zones = new[] { new ZoneDef { name = f.name, top = ZoneTop, bottom = Length, gate = Gate(GateY), waves = f.waves } },
                    boss = new LevelBoss { id = f.boss, homeY = 130, arenaBottom = GateY, addsEvery = 12, addsType = lava ? "sabueso" : "rata" },
                    scaling = f.scaling, isTower = true,
                };
            }
        }
    }
}
