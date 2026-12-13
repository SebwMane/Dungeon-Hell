using System.Collections.Generic;

namespace DungeonHell.Data
{
    public enum CreatureType { Bestia, Humanoide, Demonio, Elemental }

    public class RangedDef
    {
        public float interval, damage, speed, keep;
        public RangedDef(float interval, float damage, float speed, float keep) { this.interval = interval; this.damage = damage; this.speed = speed; this.keep = keep; }
    }

    public class EnemyDef
    {
        public string id, name;
        public Element element;
        public CreatureType type;
        public float hp, speed, radius, mass, meleeDps;
        public RangedDef ranged; // null = cuerpo a cuerpo
    }

    public class BossDef
    {
        public string id, name, title;
        public Element element;
        public CreatureType type;
        public float hp, radius, mass, idle;
        public float chargeTelegraph, chargeSpeed, chargeDamage;
        public int volleyBursts, volleyBolts;
        public float volleySpread, volleyDamage, volleySpeed, volleyGap;
        public string summonType;
        public int summonCount;
    }

    public static class Enemies
    {
        static EnemyDef E(string id, string name, Element el, CreatureType t, float hp, float speed, float radius, float mass, float melee, RangedDef ranged = null)
            => new EnemyDef { id = id, name = name, element = el, type = t, hp = hp, speed = speed, radius = radius, mass = mass, meleeDps = melee, ranged = ranged };

        public static readonly Dictionary<string, EnemyDef> All = new Dictionary<string, EnemyDef>
        {
            ["rata"] = E("rata", "Rata de cripta", Element.Bruma, CreatureType.Bestia, 30, 72, 16, 0.8f, 12),
            ["encapuchado"] = E("encapuchado", "Acólito de bruma", Element.Bruma, CreatureType.Humanoide, 48, 42, 18, 1, 5, new RangedDef(2.4f, 9, 260, 260)),
            ["bruto"] = E("bruto", "Bruto sombrío", Element.Bruma, CreatureType.Demonio, 160, 34, 25, 2.6f, 18),
            ["sabueso"] = E("sabueso", "Sabueso de magma", Element.Fuego, CreatureType.Bestia, 40, 90, 18, 1, 10),
            ["engendro"] = E("engendro", "Engendro de lava", Element.Fuego, CreatureType.Elemental, 70, 50, 19, 1.4f, 14),
            ["piromante"] = E("piromante", "Piromante caótico", Element.Fuego, CreatureType.Humanoide, 56, 40, 18, 1, 5, new RangedDef(2.2f, 11, 270, 250)),
            ["ballestero"] = E("ballestero", "Ballestero corrupto", Element.Bruma, CreatureType.Humanoide, 64, 38, 18, 1.1f, 5, new RangedDef(2.7f, 13, 330, 300)),
        };

        public static readonly Dictionary<string, BossDef> Bosses = new Dictionary<string, BossDef>
        {
            ["morak"] = new BossDef
            {
                id = "morak", name = "Morak", title = "Guardián del Umbral", element = Element.Bruma, type = CreatureType.Demonio,
                hp = 1350, radius = 46, mass = 6, idle = 1.3f,
                chargeTelegraph = 1.4f, chargeSpeed = 540, chargeDamage = 30,
                volleyBursts = 3, volleyBolts = 5, volleySpread = 0.55f, volleyDamage = 10, volleySpeed = 250, volleyGap = 0.6f,
                summonType = "rata", summonCount = 3,
            },
            ["forjador"] = new BossDef
            {
                id = "forjador", name = "Forjador Infernal", title = "Señor del Abismo", element = Element.Fuego, type = CreatureType.Demonio,
                hp = 2000, radius = 46, mass = 7, idle = 1.1f,
                chargeTelegraph = 1.2f, chargeSpeed = 560, chargeDamage = 34,
                volleyBursts = 3, volleyBolts = 6, volleySpread = 0.7f, volleyDamage = 11, volleySpeed = 270, volleyGap = 0.55f,
                summonType = "sabueso", summonCount = 2,
            },
        };
    }
}
