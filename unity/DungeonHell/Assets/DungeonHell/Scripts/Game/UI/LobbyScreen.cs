using System;
using System.Linq;
using DungeonHell.Data;
using DungeonHell.Meta;
using UnityEngine;
using UnityEngine.UI;

namespace DungeonHell.UI
{
    /// <summary>
    /// Gremio provisional: recursos, misiones, Torre, mazo y cofre. Se reemplaza por el lobby pintado en el hito 4.
    /// </summary>
    public class LobbyScreen : MonoBehaviour
    {
        Progression prog;
        Action<string> onPlay;
        RectTransform root;
        Text resources, chestLabel;
        Button chestButton;
        RectTransform deckPanel;
        Text deckInfo;

        public void Init(Progression prog, Action<string> onPlay)
        {
            this.prog = prog;
            this.onPlay = onPlay;
            var canvas = UIKit.CreateCanvas("Gremio", 5);
            canvas.transform.SetParent(transform, false);
            root = (RectTransform)canvas.transform;
            Build();
        }

        void Build()
        {
            var bg = UIKit.Image("Fondo", root, new Color(0.07f, 0.05f, 0.09f), true);
            bg.rectTransform.Place(Vector2.zero, Vector2.one);

            var title = UIKit.Text("Titulo", root, "DUNGEON HELL", 96, UIKit.Gold, TextAnchor.MiddleCenter, true);
            title.rectTransform.Place(new Vector2(0, 0.88f), new Vector2(1, 0.96f));
            var sub = UIKit.Text("Sub", root, "Gremio de Aventureros", 40, new Color(0.8f, 0.75f, 0.85f));
            sub.rectTransform.Place(new Vector2(0, 0.84f), new Vector2(1, 0.88f));

            resources = UIKit.Text("Recursos", root, "", 36, Color.white);
            resources.rectTransform.Place(new Vector2(0.03f, 0.79f), new Vector2(0.97f, 0.84f));

            // Misiones
            var missions = UIKit.Text("Misiones", root, "Misiones", 48, UIKit.Gold, TextAnchor.MiddleLeft, true);
            missions.rectTransform.Place(new Vector2(0.06f, 0.73f), new Vector2(0.94f, 0.78f));
            float y = 0.72f;
            foreach (var id in Levels.Order)
            {
                AddLevelButton(id, y);
                y -= 0.085f;
            }

            var tower = UIKit.Text("Torre", root, Tower.Name, 48, UIKit.Gold, TextAnchor.MiddleLeft, true);
            tower.rectTransform.Place(new Vector2(0.06f, y - 0.05f), new Vector2(0.94f, y));
            y -= 0.055f;
            for (int n = 1; n <= Tower.FloorCount; n++)
            {
                AddLevelButton(Tower.LevelId(n), y, small: true);
                y -= 0.06f;
            }

            chestButton = UIKit.Button("Cofre", root, "", UIKit.Stone, ClaimChest, 36);
            ((RectTransform)chestButton.transform).Place(new Vector2(0.06f, 0.03f), new Vector2(0.48f, 0.1f));
            chestLabel = chestButton.GetComponentInChildren<Text>();

            var deckBtn = UIKit.Button("Mazo", root, "Preparar mazo", UIKit.Purple, ToggleDeck, 40);
            ((RectTransform)deckBtn.transform).Place(new Vector2(0.52f, 0.03f), new Vector2(0.94f, 0.1f));

            BuildDeckPanel();
            Refresh();
        }

        void AddLevelButton(string id, float y, bool small = false)
        {
            var lv = Levels.All[id];
            bool unlocked = prog.IsUnlocked(id);
            bool cleared = prog.profile.roomsCleared.Contains(id);
            string label = $"{lv.name} · {lv.subtitle}" + (cleared ? "  (superada)" : unlocked ? "" : "  (bloqueada)");
            var b = UIKit.Button("Nivel_" + id, root, label, unlocked ? (small ? UIKit.Stone : new Color(0.45f, 0.28f, 0.16f)) : new Color(0.15f, 0.14f, 0.17f), () => onPlay(id), small ? 34 : 40);
            b.interactable = unlocked;
            float h = small ? 0.05f : 0.075f;
            ((RectTransform)b.transform).Place(new Vector2(0.06f, y - h), new Vector2(0.94f, y));
        }

        void Refresh()
        {
            var p = prog.profile;
            resources.text = $"Nivel {p.level}  ·  Oro {p.gold}  ·  Esencia {p.essence}  ·  Llaves {p.keys}  ·  Trofeos {p.trophies}";
            long ms = prog.ChestRemainingMs();
            chestButton.interactable = ms <= 0;
            chestLabel.text = ms <= 0 ? "Cofre gratis: ¡abrir!" : $"Cofre en {TimeSpan.FromMilliseconds(ms):hh\\:mm\\:ss}";
            RefreshDeck();
        }

        float refreshT;
        void Update()
        {
            refreshT -= Time.deltaTime;
            if (refreshT <= 0) { refreshT = 1f; if (chestButton != null) Refresh(); }
        }

        void ClaimChest()
        {
            var loot = prog.ClaimChest();
            if (loot.HasValue) chestLabel.text = $"+{loot.Value.gold} oro, +{loot.Value.fragments} {Cards.All[loot.Value.card].shortName}";
            refreshT = 2.5f;
        }

        // ---------- Mazo ----------

        void BuildDeckPanel()
        {
            var p = UIKit.Image("PanelMazo", root, new Color(0.05f, 0.04f, 0.07f, 0.97f), true);
            deckPanel = p.rectTransform.Place(Vector2.zero, Vector2.one);
            var t = UIKit.Text("T", deckPanel, "Tu mazo (elige 5)", 56, UIKit.Gold, TextAnchor.MiddleCenter, true);
            t.rectTransform.Place(new Vector2(0, 0.9f), new Vector2(1, 0.96f));
            deckInfo = UIKit.Text("Info", deckPanel, "", 32, Color.white);
            deckInfo.rectTransform.Place(new Vector2(0.05f, 0.85f), new Vector2(0.95f, 0.9f));
            var ids = Cards.All.Keys.ToArray();
            for (int i = 0; i < ids.Length; i++)
            {
                string id = ids[i];
                int col = i % 2, row = i / 2;
                var b = UIKit.Button("C_" + id, deckPanel, "", UIKit.Stone, () => ToggleCard(id), 30);
                ((RectTransform)b.transform).Place(new Vector2(0.05f + col * 0.46f, 0.76f - row * 0.1f), new Vector2(0.49f + col * 0.46f, 0.84f - row * 0.1f));
                var up = UIKit.Button("U_" + id, b.transform, "Mejorar", UIKit.Purple, () => { prog.Upgrade(id); RefreshDeck(); }, 24);
                ((RectTransform)up.transform).Place(new Vector2(0.7f, 0.08f), new Vector2(0.98f, 0.45f));
            }
            var close = UIKit.Button("Cerrar", deckPanel, "Listo", UIKit.Purple, ToggleDeck, 44);
            ((RectTransform)close.transform).Place(new Vector2(0.25f, 0.04f), new Vector2(0.75f, 0.11f));
            deckPanel.gameObject.SetActive(false);
        }

        void ToggleDeck() { deckPanel.gameObject.SetActive(!deckPanel.gameObject.activeSelf); RefreshDeck(); }

        void ToggleCard(string id)
        {
            var deck = prog.profile.deck;
            if (deck.Contains(id)) { if (deck.Count > 1) deck.Remove(id); }
            else if (deck.Count < Cards.DeckSize) deck.Add(id);
            prog.Persist();
            RefreshDeck();
        }

        void RefreshDeck()
        {
            if (deckPanel == null) return;
            var p = prog.profile;
            deckInfo.text = p.deck.Count == Cards.DeckSize ? "Mazo completo" : $"Faltan {Cards.DeckSize - p.deck.Count} cartas para jugar";
            foreach (var kv in Cards.All)
            {
                var tr = deckPanel.Find("C_" + kv.Key);
                if (tr == null) continue;
                var c = p.Card(kv.Key);
                var cost = Progression.UpgradeCost(c.level);
                bool inDeck = p.deck.Contains(kv.Key);
                tr.GetComponent<Image>().color = inDeck ? new Color(0.42f, 0.3f, 0.6f) : UIKit.Stone;
                tr.Find("Label").GetComponent<Text>().text = $"{kv.Value.name}\nNv {c.level} · {c.fragments}/{cost.fragments} frag. · {kv.Value.cost} elixir";
                tr.Find("Label").GetComponent<Text>().alignment = TextAnchor.MiddleLeft;
                tr.Find("U_" + kv.Key).GetComponent<Button>().interactable = prog.CanUpgrade(kv.Key);
            }
        }

        public bool DeckReady => prog.profile.deck.Count == Cards.DeckSize;
    }
}
