using System.Collections.Generic;

namespace DungeonHell.Data
{
    public enum CardKind { Unit, Spell }
    public enum CardEffect { Tank, Ram, Repulse, Lateral, Magnet, Imbue, Wall, Torrent, Golem, Rain, Meteor, Trap }

    public class CardDef
    {
        public string id, name, shortName, role, desc;
        public CardKind kind;
        public int cost;
        public Element element;
        public CardEffect effect;
        public Dictionary<string, float> stats;

        public float S(string key) => stats.TryGetValue(key, out var v) ? v : 0f;
    }

    /// <summary>Definiciones de cartas: el balance se ajusta aquí, sin tocar sistemas. Mismos valores que el juego web.</summary>
    public static class Cards
    {
        static CardDef C(string id, string name, string shortName, CardKind kind, string role, Element el, int cost, CardEffect fx, string desc, Dictionary<string, float> stats)
            => new CardDef { id = id, name = name, shortName = shortName, kind = kind, role = role, element = el, cost = cost, effect = fx, desc = desc, stats = stats };

        public static readonly Dictionary<string, CardDef> All = new Dictionary<string, CardDef>
        {
            ["escudero"] = C("escudero", "Escudero de Basalto", "ESCUDERO", CardKind.Unit, "Esbirro / Tanque", Element.Piedra, 3, CardEffect.Tank,
                "Bloquea el paso y absorbe daño. Frena las embestidas de los jefes.",
                new Dictionary<string, float> { ["hp"] = 300, ["life"] = 20, ["dps"] = 12, ["radius"] = 26 }),
            ["ariete"] = C("ariete", "Ariete Errante", "ARIETE", CardKind.Unit, "Esbirro / Embiste", Element.Piedra, 2, CardEffect.Ram,
                "Corre hacia adelante desde el héroe y empuja a los enemigos que choca.",
                new Dictionary<string, float> { ["speed"] = 380, ["damage"] = 22, ["push"] = 560, ["hits"] = 4, ["radius"] = 22, ["range"] = 520 }),
            ["rafaga"] = C("rafaga", "Ráfaga Repulsora", "RÁFAGA", CardKind.Spell, "Hechizo / Empuje", Element.Bruma, 2, CardEffect.Repulse,
                "Empuja todo lo del área lejos del héroe y corta embestidas.",
                new Dictionary<string, float> { ["radius"] = 120, ["push"] = 620, ["damage"] = 8 }),
            ["empellon"] = C("empellon", "Empellón Lateral", "EMPELLÓN", CardKind.Spell, "Hechizo / Desvío", Element.Neutro, 3, CardEffect.Lateral,
                "Lanza a los enemigos de costado: contra un muro, a otro carril o a la lava.",
                new Dictionary<string, float> { ["radius"] = 110, ["push"] = 700, ["damage"] = 6 }),
            ["totem"] = C("totem", "Tótem Imán de Bruma", "TÓTEM", CardKind.Unit, "Estructura / Control", Element.Bruma, 3, CardEffect.Magnet,
                "Atrae y agrupa enemigos cercanos durante unos segundos.",
                new Dictionary<string, float> { ["hp"] = 150, ["life"] = 7, ["radius"] = 22, ["pullRadius"] = 165, ["pull"] = 230 }),
            ["flecha"] = C("flecha", "Flecha Helada", "FLECHA", CardKind.Spell, "Hechizo / Mejora del héroe", Element.Agua, 2, CardEffect.Imbue,
                "Tus próximas 12 flechas son de hielo: daño de agua y ralentizan.",
                new Dictionary<string, float> { ["shots"] = 12, ["slow"] = 0.4f, ["slowTime"] = 1.6f, ["bonus"] = 4 }),
            ["muro"] = C("muro", "Muro de Escarcha", "MURO", CardKind.Unit, "Estructura / Bloqueo", Element.Agua, 2, CardEffect.Wall,
                "Levanta un muro de hielo que bloquea el paso y congela a quien lo toca.",
                new Dictionary<string, float> { ["hp"] = 220, ["life"] = 9, ["radius"] = 24, ["width"] = 130 }),
            ["torrente"] = C("torrente", "Torrente", "TORRENTE", CardKind.Spell, "Hechizo / Ola", Element.Agua, 3, CardEffect.Torrent,
                "Una ola recorre la columna hacia adelante y arrastra a los enemigos.",
                new Dictionary<string, float> { ["width"] = 150, ["length"] = 420, ["push"] = 520, ["damage"] = 16 }),
            ["golem"] = C("golem", "Gólem de Hielo", "GÓLEM", CardKind.Unit, "Esbirro / Tanque congelante", Element.Agua, 4, CardEffect.Golem,
                "Tanque pesado que golpea y congela. Resiste mucho daño.",
                new Dictionary<string, float> { ["hp"] = 420, ["life"] = 22, ["dps"] = 18, ["radius"] = 28, ["freeze"] = 0.8f }),
            ["lluvia"] = C("lluvia", "Lluvia Gélida", "LLUVIA", CardKind.Spell, "Hechizo / Área lenta", Element.Agua, 3, CardEffect.Rain,
                "Granizo en un área: daño continuo y ralentiza mucho.",
                new Dictionary<string, float> { ["radius"] = 125, ["dps"] = 14, ["duration"] = 4.5f, ["slow"] = 0.5f }),
            ["meteoro"] = C("meteoro", "Meteoro", "METEORO", CardKind.Spell, "Hechizo / Explosión", Element.Fuego, 4, CardEffect.Meteor,
                "Cae tras un instante: gran daño de fuego en área y quemadura.",
                new Dictionary<string, float> { ["radius"] = 100, ["damage"] = 70, ["delay"] = 0.7f, ["push"] = 380 }),
            ["trampa"] = C("trampa", "Trampa Ígnea", "TRAMPA", CardKind.Unit, "Trampa / Fuego", Element.Fuego, 2, CardEffect.Trap,
                "Se activa al pisarla: explota en fuego y deja quemadura.",
                new Dictionary<string, float> { ["radius"] = 22, ["damage"] = 45, ["blast"] = 85, ["life"] = 18 }),
        };

        public static readonly string[] StartingDeck = { "escudero", "ariete", "rafaga", "empellon", "totem" };
        public const int DeckSize = 5;

        /// <summary>Cada nivel de carta suma un 10 % a sus valores principales.</summary>
        public static float LevelMultiplier(int level) => 1f + 0.1f * (level - 1);
    }

    public static class HeroData
    {
        public const float Hp = 110, Radius = 22, MoveSpeed = 330, StopDelay = 0.12f;
        public const float ArrowDamage = 11, ArrowSpeed = 720, ArrowRadius = 5;
        public const float FireIntervalStart = 0.55f, FireIntervalMin = 0.22f, RampTime = 2.5f;
        public const float RicochetRange = 130;

        public static readonly Dictionary<string, (string name, string desc)> Upgrades = new Dictionary<string, (string, string)>
        {
            ["perforante"] = ("Flechas perforantes", "Cada flecha atraviesa a un enemigo extra."),
        };
    }
}
