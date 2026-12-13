using System;
using System.Collections.Generic;
using System.Linq;
using DungeonHell.Data;
using DungeonHell.Simulation;

namespace DungeonHell.Meta
{
    [Serializable] public class CardProgress { public string id; public int level = 1; public int fragments; }
    [Serializable] public class StatEntry { public string key; public int value; }

    /// <summary>Perfil guardado. Listas en vez de diccionarios para que JsonUtility de Unity lo pueda guardar.</summary>
    [Serializable]
    public class Profile
    {
        public int version = 1;
        public int level = 1, xp, gold = 300, essence = 60, keys, gems, trophies;
        public List<string> deck = new List<string>(Cards.StartingDeck);
        public List<CardProgress> cards = new List<CardProgress>();
        public List<string> roomsCleared = new List<string>();
        public List<StatEntry> stats = new List<StatEntry>();
        public List<string> contractsClaimed = new List<string>();
        public List<string> pendingBlessings = new List<string>();
        public long chestReadyAtMs;

        // Ajustes
        public bool sound = true, music = true, vibration = true, tutorialDone;

        public CardProgress Card(string id)
        {
            var c = cards.FirstOrDefault(x => x.id == id);
            if (c == null) { c = new CardProgress { id = id }; cards.Add(c); }
            return c;
        }

        public int Stat(string key) => stats.FirstOrDefault(s => s.key == key)?.value ?? 0;

        public void AddStat(string key, int n)
        {
            var s = stats.FirstOrDefault(x => x.key == key);
            if (s == null) stats.Add(new StatEntry { key = key, value = n });
            else s.value += n;
        }

        public Dictionary<string, int> CardLevels() => cards.ToDictionary(c => c.id, c => c.level);

        /// <summary>Completa cartas nuevas y corrige mazos inválidos tras cargar.</summary>
        public void Migrate()
        {
            foreach (var id in Cards.All.Keys) Card(id);
            deck = deck.Where(id => Cards.All.ContainsKey(id)).Distinct().ToList();
            if (deck.Count != Cards.DeckSize) deck = new List<string>(Cards.StartingDeck);
        }
    }

    public interface IProfileStore
    {
        Profile Load();
        void Save(Profile p);
    }

    public class RewardTable
    {
        public int gold, essence, keys, xp;
        public (string id, int fragments)[] cards;
    }

    public class BlessingDef { public string id, name, desc; public int goldCost, essenceCost; public float startElixir, heroHp; }
    public class ContractDef { public string id, name, stat; public int goal, gold, essence; }

    public static class MetaData
    {
        public static readonly Dictionary<string, RewardTable> Rewards = new Dictionary<string, RewardTable>
        {
            ["umbral_boss"] = new RewardTable { gold = 1250, essence = 150, keys = 1, xp = 350, cards = new[] { ("escudero", 20), ("meteoro", 10), ("ariete", 15) } },
            ["lava_boss"] = new RewardTable { gold = 1800, essence = 220, keys = 1, xp = 480, cards = new[] { ("lluvia", 15), ("golem", 10), ("torrente", 15) } },
            ["torre_1"] = new RewardTable { gold = 600, essence = 80, keys = 0, xp = 200, cards = new[] { ("flecha", 10), ("trampa", 10), ("rafaga", 10) } },
            ["torre_2"] = new RewardTable { gold = 900, essence = 120, keys = 1, xp = 280, cards = new[] { ("muro", 12), ("empellon", 12), ("totem", 12) } },
            ["torre_3"] = new RewardTable { gold = 1300, essence = 170, keys = 1, xp = 380, cards = new[] { ("meteoro", 15), ("golem", 15), ("escudero", 15) } },
            ["torre_4"] = new RewardTable { gold = 2200, essence = 300, keys = 2, xp = 600, cards = new[] { ("torrente", 20), ("lluvia", 20), ("ariete", 20) } },
        };

        public static readonly BlessingDef[] Blessings =
        {
            new BlessingDef { id = "brio", name = "Poción de Brío", desc = "Empiezas la próxima batalla con +2 de elixir.", essenceCost = 60, startElixir = 2 },
            new BlessingDef { id = "basalto", name = "Piel de Basalto", desc = "El héroe tiene +30 de vida en la próxima batalla.", goldCost = 200, heroHp = 30 },
        };

        public static readonly ContractDef[] Contracts =
        {
            new ContractDef { id = "ratas", name = "Limpia la cripta: derrota 30 ratas", stat = "kill_rata", goal = 30, gold = 300, essence = 40 },
            new ContractDef { id = "muros", name = "Contra la pared: 10 impactos de empuje", stat = "wall_slams", goal = 10, gold = 250, essence = 60 },
            new ContractDef { id = "morak", name = "Derrota a Morak", stat = "kill_morak", goal = 1, gold = 500, essence = 80 },
        };
    }

    /// <summary>Recompensas, mejoras de cartas y héroe, cofre, contratos. Guarda tras cada cambio.</summary>
    public class Progression
    {
        readonly IProfileStore store;
        public Profile profile;

        public Progression(IProfileStore store)
        {
            this.store = store;
            profile = store.Load() ?? new Profile();
            profile.Migrate();
        }

        public static int XpToNext(int level) => 400 + level * 150;
        public static (int fragments, int gold) UpgradeCost(int level) => (15 * level, 150 * level);

        public void Persist() => store.Save(profile);

        public void Reset()
        {
            profile = new Profile();
            profile.Migrate();
            Persist();
        }

        public BattleSetup SetupFor(string levelId)
        {
            var (elixir, hp) = BlessingBonus();
            return new BattleSetup { levelId = levelId, deck = new List<string>(profile.deck), levels = profile.CardLevels(), bonusElixir = elixir, bonusHp = hp };
        }

        public bool IsUnlocked(string levelId)
        {
            int i = Array.IndexOf(Levels.Order, levelId);
            if (i > 0) return profile.roomsCleared.Contains(Levels.Order[i - 1]);
            if (levelId.StartsWith("torre_") && int.TryParse(levelId.Substring(6), out int n) && n > 1)
                return profile.roomsCleared.Contains(Tower.LevelId(n - 1));
            return true;
        }

        /// <summary>Premio de consolación al perder: algo de oro y experiencia por enemigo derrotado.</summary>
        public static (int gold, int xp) Consolation(CombatStats s) => (Math.Min(400, s.kills * 10), Math.Min(150, s.kills * 6));

        /// <summary>Registra la partida. Al perder devuelve el consuelo entregado.</summary>
        public (int gold, int xp, bool leveledUp)? RecordBattle(CombatStats stats, bool won, string roomId)
        {
            foreach (var kv in stats.killsByType) profile.AddStat("kill_" + kv.Key, kv.Value);
            profile.AddStat("wall_slams", stats.wallSlams);
            profile.AddStat("battles", 1);
            (int, int, bool)? loss = null;
            if (won)
            {
                profile.AddStat("wins", 1);
                if (!profile.roomsCleared.Contains(roomId)) profile.roomsCleared.Add(roomId);
                profile.trophies += 30;
            }
            else
            {
                var c = Consolation(stats);
                profile.gold += c.gold;
                loss = (c.gold, c.xp, AddXp(c.xp));
            }
            profile.pendingBlessings.Clear();
            Persist();
            return loss;
        }

        public bool Claim(string table)
        {
            var r = MetaData.Rewards[table];
            profile.gold += r.gold;
            profile.essence += r.essence;
            profile.keys += r.keys;
            foreach (var (id, fr) in r.cards) profile.Card(id).fragments += fr;
            bool up = AddXp(r.xp);
            Persist();
            return up;
        }

        public bool AddXp(int amount)
        {
            profile.xp += amount;
            bool up = false;
            while (profile.xp >= XpToNext(profile.level))
            {
                profile.xp -= XpToNext(profile.level);
                profile.level++;
                up = true;
            }
            return up;
        }

        public bool CanUpgrade(string cardId)
        {
            var c = profile.Card(cardId);
            var cost = UpgradeCost(c.level);
            return c.fragments >= cost.fragments && profile.gold >= cost.gold;
        }

        public bool Upgrade(string cardId)
        {
            if (!CanUpgrade(cardId)) return false;
            var c = profile.Card(cardId);
            var cost = UpgradeCost(c.level);
            c.fragments -= cost.fragments;
            profile.gold -= cost.gold;
            c.level++;
            Persist();
            return true;
        }

        /// <summary>Devuelve null si se compró, o el motivo si no.</summary>
        public string BuyBlessing(string id)
        {
            var b = MetaData.Blessings.First(x => x.id == id);
            if (profile.pendingBlessings.Contains(id)) return "Ya está activa para la próxima batalla";
            if (b.goldCost > profile.gold) return "Te falta oro";
            if (b.essenceCost > profile.essence) return "Te falta esencia de elixir";
            profile.gold -= b.goldCost;
            profile.essence -= b.essenceCost;
            profile.pendingBlessings.Add(id);
            Persist();
            return null;
        }

        public (float elixir, float hp) BlessingBonus()
        {
            float elixir = 0, hp = 0;
            foreach (var id in profile.pendingBlessings)
            {
                var b = MetaData.Blessings.FirstOrDefault(x => x.id == id);
                if (b != null) { elixir += b.startElixir; hp += b.heroHp; }
            }
            return (elixir, hp);
        }

        static long NowMs => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

        /// <summary>Cofre gratis del Gremio: se abre cada 4 horas. Milisegundos que faltan.</summary>
        public long ChestRemainingMs() => Math.Max(0, profile.chestReadyAtMs - NowMs);

        public (int gold, int essence, string card, int fragments)? ClaimChest()
        {
            if (ChestRemainingMs() > 0) return null;
            var ids = Cards.All.Keys.ToArray();
            string card = ids[(int)(Core.GameMath.Rand01() * ids.Length) % ids.Length];
            profile.gold += 200;
            profile.essence += 30;
            profile.Card(card).fragments += 5;
            profile.chestReadyAtMs = NowMs + 4L * 3600 * 1000;
            Persist();
            return (200, 30, card, 5);
        }

        public (int value, int goal, bool done, bool claimed) ContractProgress(string id)
        {
            var c = MetaData.Contracts.First(x => x.id == id);
            int value = Math.Min(c.goal, profile.Stat(c.stat));
            return (value, c.goal, value >= c.goal, profile.contractsClaimed.Contains(id));
        }

        public bool ClaimContract(string id)
        {
            var c = MetaData.Contracts.First(x => x.id == id);
            var pr = ContractProgress(id);
            if (!pr.done || pr.claimed) return false;
            profile.gold += c.gold;
            profile.essence += c.essence;
            profile.contractsClaimed.Add(id);
            Persist();
            return true;
        }
    }
}
