using System.Collections.Generic;

namespace DungeonHell.Data
{
    public enum Element { Neutro, Fuego, Agua, Piedra, Bruma }

    public struct ElementInfo
    {
        public string name;
        public uint color; // 0xRRGGBB
        public ElementInfo(string name, uint color) { this.name = name; this.color = color; }
    }

    /// <summary>Cada elemento hace doble daño al que vence y la mitad al que lo vence.</summary>
    public static class Elements
    {
        public static readonly Dictionary<Element, ElementInfo> Info = new Dictionary<Element, ElementInfo>
        {
            { Element.Neutro, new ElementInfo("Neutro", 0xb8b0c4) },
            { Element.Fuego, new ElementInfo("Fuego", 0xff7a2a) },
            { Element.Agua, new ElementInfo("Agua / Hielo", 0x5ab8ff) },
            { Element.Piedra, new ElementInfo("Piedra", 0xc8a878) },
            { Element.Bruma, new ElementInfo("Bruma", 0xb46cf2) },
        };

        // atacante -> elemento al que vence
        static readonly Dictionary<Element, Element> Beats = new Dictionary<Element, Element>
        {
            { Element.Agua, Element.Fuego },
            { Element.Fuego, Element.Bruma },
            { Element.Bruma, Element.Piedra },
            { Element.Piedra, Element.Agua },
        };

        public static readonly string[] BeatsText = { "Agua apaga Fuego", "Fuego disipa Bruma", "Bruma erosiona Piedra", "Piedra contiene Agua" };

        public static float Mult(Element attacker, Element defender)
        {
            if (attacker == Element.Neutro || defender == Element.Neutro) return 1f;
            if (Beats.TryGetValue(attacker, out var a) && a == defender) return 2f;
            if (Beats.TryGetValue(defender, out var d) && d == attacker) return 0.5f;
            return 1f;
        }

        public static string Id(Element e) => e.ToString().ToLowerInvariant();
    }

    /// <summary>Pantalla lógica y bordes laterales del nivel (coordenadas de la simulación).</summary>
    public static class Layout
    {
        public const float ViewW = 540, ViewH = 960;
        public const float BoundLeft = 40, BoundRight = 500;
        public const float Center = (BoundLeft + BoundRight) / 2f;
    }
}
