using System;
using System.Collections.Generic;
using DungeonHell.Core;
using DungeonHell.Data;
using DungeonHell.Simulation;
using DungeonHell.View;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace DungeonHell.UI
{
    /// <summary>
    /// HUD del combate: vida, zona, pausa, avisos, números de daño, mano de 4 cartas y barra de elixir.
    /// También traduce el toque en el pasillo a movimiento del héroe y el arrastre de cartas a jugadas.
    /// </summary>
    public class BattleHud : MonoBehaviour
    {
        const float HandTop = 430; // alto de la zona de la mano, en píxeles de referencia

        CombatLoop loop;
        BattleView view;
        Canvas canvas;
        RectTransform root;
        Image hpFill;
        Text hpText, zoneText, bannerText, bannerSub, elixirText, nextText, hintText;
        Image[] elixirCells;
        CardSlot[] slots;
        RectTransform ghost;
        Text ghostText;
        GameObject pausePanel;
        float bannerT;
        readonly List<(Text t, float life, Vector2 game)> floaters = new List<(Text, float, Vector2)>();
        int selectedSlot = -1;
        float selectedT;
        int moveFinger = -999;

        public Action OnRestart, OnExit;

        public void Init(CombatLoop loop, BattleView view)
        {
            this.loop = loop;
            this.view = view;
            canvas = UIKit.CreateCanvas("HUD", 10);
            canvas.transform.SetParent(transform, false);
            root = (RectTransform)canvas.transform;
            BuildTop();
            BuildHand();
            BuildBanner();
            BuildPause();

            var bus = loop.bus;
            bus.OnBanner += (t, s) => Banner(t, s);
            bus.OnZoneStarted += (z, total, name) => { zoneText.text = $"Zona {z + 1}/{total} · {name}"; Banner(name, "¡Oleada!"); };
            bus.OnWaveStarted += (z, wv, total) => Banner($"Oleada {wv + 1} de {total}");
            bus.OnZoneCleared += z => Banner("Zona despejada", "+15 vida · +3 elixir · el portón se abre");
            bus.OnUpgradeGained += (id, name, desc) => Banner(name, desc);
            bus.OnBossStarted += id => { var b = Enemies.Bosses[id]; zoneText.text = b.name; Banner(b.name, b.title); };
            bus.OnCardRejected += (id, reason) => Hint(reason);
            bus.OnDamage += e => Floater(e);
            Banner(loop.world.level.subtitle, loop.world.level.objective);
            zoneText.text = loop.world.level.name;
        }

        // ---------- Construcción ----------

        void BuildTop()
        {
            var bar = UIKit.Image("Top", root, UIKit.Panel).rectTransform.Place(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, -150), Vector2.zero);
            var hpBack = UIKit.Image("HpBack", bar, new Color(0.2f, 0.05f, 0.08f)).rectTransform.Place(new Vector2(0, 0), new Vector2(0, 0), new Vector2(30, 40), new Vector2(430, 100));
            hpFill = UIKit.Image("HpFill", hpBack, new Color(0.85f, 0.2f, 0.25f));
            hpFill.rectTransform.Place(Vector2.zero, Vector2.one);
            hpFill.type = Image.Type.Filled;
            hpFill.fillMethod = Image.FillMethod.Horizontal;
            hpFill.sprite = WhiteSprite();
            hpText = UIKit.Text("HpText", hpBack, "", 36, Color.white, TextAnchor.MiddleCenter, true);
            hpText.rectTransform.Place(Vector2.zero, Vector2.one);
            zoneText = UIKit.Text("Zone", bar, "", 38, UIKit.Gold, TextAnchor.MiddleCenter, true);
            zoneText.rectTransform.Place(new Vector2(0.4f, 0), new Vector2(0.85f, 1));
            var pause = UIKit.Button("Pausa", bar, "II", UIKit.Stone, () => SetPaused(true), 48);
            ((RectTransform)pause.transform).Place(new Vector2(1, 0), new Vector2(1, 0), new Vector2(-140, 25), new Vector2(-25, 125));
            hintText = UIKit.Text("Hint", root, "", 40, new Color(1f, 0.6f, 0.55f), TextAnchor.MiddleCenter, true);
            hintText.rectTransform.Place(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, HandTop + 10), new Vector2(0, HandTop + 80));
        }

        static Sprite white;
        static Sprite WhiteSprite()
        {
            if (white != null) return white;
            var tex = Texture2D.whiteTexture;
            white = Sprite.Create(tex, new UnityEngine.Rect(0, 0, tex.width, tex.height), new Vector2(0.5f, 0.5f));
            return white;
        }

        void BuildHand()
        {
            var hand = UIKit.Image("Hand", root, UIKit.Panel, true).rectTransform.Place(Vector2.zero, new Vector2(1, 0), Vector2.zero, new Vector2(0, HandTop));

            // Elixir: 10 celdas
            var elixirBar = UIKit.Rect("Elixir", hand).Place(new Vector2(0, 0), new Vector2(1, 0), new Vector2(150, 25), new Vector2(-30, 85));
            elixirCells = new Image[10];
            for (int i = 0; i < 10; i++)
            {
                var cell = UIKit.Image("E" + i, elixirBar, UIKit.Elixir);
                cell.rectTransform.Place(new Vector2(i / 10f, 0), new Vector2((i + 1) / 10f, 1), new Vector2(3, 0), new Vector2(-3, 0));
                cell.type = Image.Type.Filled;
                cell.fillMethod = Image.FillMethod.Horizontal;
                cell.sprite = WhiteSprite();
                elixirCells[i] = cell;
            }
            elixirText = UIKit.Text("ElixirNum", hand, "5", 52, Color.white, TextAnchor.MiddleCenter, true);
            elixirText.rectTransform.Place(Vector2.zero, Vector2.zero, new Vector2(20, 15), new Vector2(140, 95));

            // Siguiente
            nextText = UIKit.Text("Next", hand, "", 24, new Color(0.85f, 0.8f, 0.9f), TextAnchor.MiddleCenter);
            nextText.rectTransform.Place(Vector2.zero, Vector2.zero, new Vector2(4, 110), new Vector2(164, 400));
            nextText.horizontalOverflow = HorizontalWrapMode.Overflow;


            slots = new CardSlot[4];
            for (int i = 0; i < 4; i++)
            {
                var img = UIKit.Image("Carta" + i, hand, UIKit.Stone, true);
                img.rectTransform.Place(Vector2.zero, Vector2.zero, new Vector2(170 + i * 225, 110), new Vector2(170 + i * 225 + 210, 405));
                var slot = img.gameObject.AddComponent<CardSlot>();
                slot.Init(this, i);
                slots[i] = slot;
            }

            ghost = UIKit.Image("Ghost", root, new Color(1, 1, 1, 0.35f)).rectTransform.At(Vector2.zero, new Vector2(180, 180));
            ghostText = UIKit.Text("GhostText", ghost, "", 30, Color.white, TextAnchor.MiddleCenter, true);
            ghostText.rectTransform.Place(Vector2.zero, Vector2.one);
            ghost.gameObject.SetActive(false);
        }

        void BuildBanner()
        {
            bannerText = UIKit.Text("Banner", root, "", 64, UIKit.Gold, TextAnchor.MiddleCenter, true);
            bannerText.rectTransform.Place(new Vector2(0, 0.62f), new Vector2(1, 0.7f));
            bannerSub = UIKit.Text("BannerSub", root, "", 38, Color.white, TextAnchor.UpperCenter);
            bannerSub.rectTransform.Place(new Vector2(0.05f, 0.56f), new Vector2(0.95f, 0.62f));
        }

        void BuildPause()
        {
            var p = UIKit.Image("Pausa", root, new Color(0, 0, 0, 0.75f), true);
            p.rectTransform.Place(Vector2.zero, Vector2.one);
            pausePanel = p.gameObject;
            var t = UIKit.Text("T", p.transform, "Pausa", 80, UIKit.Gold, TextAnchor.MiddleCenter, true);
            t.rectTransform.At(new Vector2(0.5f, 0.7f), new Vector2(800, 120));
            ((RectTransform)UIKit.Button("Continuar", p.transform, "Continuar", UIKit.Purple, () => SetPaused(false)).transform).At(new Vector2(0.5f, 0.55f), new Vector2(560, 130));
            ((RectTransform)UIKit.Button("Reiniciar", p.transform, "Reiniciar", UIKit.Stone, () => { SetPaused(false); OnRestart?.Invoke(); }).transform).At(new Vector2(0.5f, 0.45f), new Vector2(560, 130));
            ((RectTransform)UIKit.Button("Salir", p.transform, "Al Gremio", UIKit.Stone, () => { SetPaused(false); OnExit?.Invoke(); }).transform).At(new Vector2(0.5f, 0.35f), new Vector2(560, 130));
            pausePanel.SetActive(false);
        }

        public void SetPaused(bool on)
        {
            loop.paused = on;
            pausePanel.SetActive(on);
        }

        // ---------- Avisos ----------

        void Banner(string text, string sub = null)
        {
            bannerText.text = text;
            bannerSub.text = sub ?? "";
            bannerT = 2.2f;
        }

        float hintT;
        void Hint(string text) { hintText.text = text; hintT = 1.6f; }

        void Floater(DamageEvent e)
        {
            if (e.amount <= 0) return;
            var t = UIKit.Text("Dmg", root, e.amount.ToString(), e.mult > 1 ? 54 : 40, Color.white, TextAnchor.MiddleCenter, true);
            t.rectTransform.At(Vector2.zero, new Vector2(200, 70));
            if (e.kind == DamageKind.Hero) t.color = new Color(1f, 0.35f, 0.35f);
            else if (e.mult > 1) t.color = new Color(1f, 0.85f, 0.3f);
            else if (e.mult < 1) t.color = new Color(0.65f, 0.65f, 0.65f);
            floaters.Add((t, 0.9f, new Vector2(e.x, e.y)));
        }

        // ---------- Cada cuadro ----------

        void Update()
        {
            if (loop == null) return;
            var w = loop.world;
            var h = w.hero;
            hpFill.fillAmount = h.maxHp > 0 ? h.hp / h.maxHp : 0;
            hpText.text = $"{Mathf.CeilToInt(h.hp)} / {Mathf.CeilToInt(h.maxHp)}";

            float ex = loop.deck.elixir;
            for (int i = 0; i < 10; i++) elixirCells[i].fillAmount = Mathf.Clamp01(ex - i);
            elixirText.text = Mathf.FloorToInt(ex).ToString();
            var next = loop.deck.Next;
            nextText.text = next != null ? "Siguiente\n" + Cards.All[next].shortName : "";
            for (int i = 0; i < slots.Length; i++)
            {
                string id = i < loop.deck.hand.Count ? loop.deck.hand[i] : null;
                slots[i].Show(id, id != null ? loop.deck.CostOf(id) : 0, id != null && loop.deck.CanAfford(id), i == selectedSlot);
            }

            if (bannerT > 0)
            {
                bannerT -= Time.deltaTime;
                float a = Mathf.Clamp01(bannerT / 0.4f);
                bannerText.color = new Color(UIKit.Gold.r, UIKit.Gold.g, UIKit.Gold.b, a);
                bannerSub.color = new Color(1, 1, 1, a);
            }
            if (hintT > 0) { hintT -= Time.deltaTime; if (hintT <= 0) hintText.text = ""; }

            float scale = canvas.scaleFactor;
            for (int i = floaters.Count - 1; i >= 0; i--)
            {
                var (t, life, g) = floaters[i];
                life -= Time.deltaTime;
                if (life <= 0) { Destroy(t.gameObject); floaters.RemoveAt(i); continue; }
                var s = view.GameToScreen(g.x, g.y, 1.1f + (0.9f - life) * 0.8f);
                t.rectTransform.anchoredPosition = s / scale;
                var c = t.color; c.a = Mathf.Clamp01(life / 0.3f); t.color = c;
                floaters[i] = (t, life, g);
            }

            if (selectedSlot >= 0) { selectedT -= Time.deltaTime; if (selectedT <= 0) selectedSlot = -1; }
            if (!loop.paused && !loop.Finished) HandleFieldInput();
        }

        // ---------- Entrada en el pasillo ----------

        bool OverHand(Vector2 screen) => screen.y / canvas.scaleFactor < HandTop || screen.y / canvas.scaleFactor > (root.rect.height - 150);

        void HandleFieldInput()
        {
            // Tocar y arrastrar en el pasillo mueve al héroe; al soltar se detiene y dispara solo.
            bool down = false, held = false, up = false;
            Vector2 pos = default;
            if (Input.touchCount > 0)
            {
                Touch? found = null;
                foreach (var t in Input.touches)
                {
                    if (moveFinger == -999 && t.phase == TouchPhase.Began && !EventSystem.current.IsPointerOverGameObject(t.fingerId) && !OverHand(t.position)) { found = t; moveFinger = t.fingerId; break; }
                    if (t.fingerId == moveFinger) { found = t; break; }
                }
                if (found.HasValue)
                {
                    var t = found.Value;
                    pos = t.position;
                    down = t.phase == TouchPhase.Began;
                    up = t.phase == TouchPhase.Ended || t.phase == TouchPhase.Canceled;
                    held = !up;
                }
            }
            else
            {
                pos = Input.mousePosition;
                if (Input.GetMouseButtonDown(0) && !EventSystem.current.IsPointerOverGameObject() && !OverHand(pos)) { moveFinger = -1; down = true; }
                if (moveFinger == -1) { held = Input.GetMouseButton(0); up = Input.GetMouseButtonUp(0); }
            }

            // Una carta elegida con un toque se juega tocando el destino.
            if (down && selectedSlot >= 0)
            {
                TryPlay(selectedSlot, pos);
                selectedSlot = -1;
                moveFinger = -999;
                return;
            }

            if (held && moveFinger != -999 && view.ScreenToGame(pos, out var g))
                loop.hero.SetDragTarget(g.x, g.y);
            if (up)
            {
                loop.hero.ClearDragTarget();
                moveFinger = -999;
            }

            // Teclado en el editor: WASD o flechas.
            float kx = Input.GetAxisRaw("Horizontal"), ky = Input.GetAxisRaw("Vertical");
            loop.hero.SetKeys(kx, -ky);
            for (int i = 0; i < 4; i++) if (Input.GetKeyDown(KeyCode.Alpha1 + i)) Select(i);
            if (Input.GetKeyDown(KeyCode.Escape)) SetPaused(!loop.paused);
        }

        // ---------- Cartas ----------

        public void Select(int slot)
        {
            selectedSlot = selectedSlot == slot ? -1 : slot;
            selectedT = 6f;
        }

        public void DragCard(int slot, Vector2 screen)
        {
            string id = loop.deck.hand[slot];
            ghost.gameObject.SetActive(true);
            ghost.anchoredPosition = screen / canvas.scaleFactor;
            ghostText.text = Cards.All[id].shortName;
            bool cancel = OverHand(screen);
            var img = ghost.GetComponent<Image>();
            img.color = cancel ? new Color(0.6f, 0.6f, 0.6f, 0.35f) : loop.deck.CanAfford(id) ? new Color(0.7f, 0.5f, 1f, 0.45f) : new Color(1f, 0.3f, 0.3f, 0.45f);
            if (cancel) Hint("Suéltala aquí para cancelar");
        }

        public void DropCard(int slot, Vector2 screen)
        {
            ghost.gameObject.SetActive(false);
            hintText.text = "";
            if (OverHand(screen)) return;
            TryPlay(slot, screen);
        }

        void TryPlay(int slot, Vector2 screen)
        {
            if (OverHand(screen) || !view.ScreenToGame(screen, out var g)) return;
            if (loop.deck.Play(slot, g.x, g.y) && Vibration) Vibrate();
        }

        /// <summary>Vibración al jugar cartas (solo Android). Se toma de los ajustes del perfil.</summary>
        public static bool Vibration = true;
        static void Vibrate()
        {
#if UNITY_ANDROID && !UNITY_EDITOR
            Handheld.Vibrate();
#endif
        }
    }

    /// <summary>Una carta de la mano: tocar para elegir, o arrastrar al pasillo para jugarla.</summary>
    public class CardSlot : MonoBehaviour, IPointerClickHandler, IBeginDragHandler, IDragHandler, IEndDragHandler
    {
        BattleHud hud;
        int index;
        Image bg, stripe;
        Text title, cost, role;
        string shown;
        bool dragging;

        public void Init(BattleHud hud, int index)
        {
            this.hud = hud;
            this.index = index;
            bg = GetComponent<Image>();
            stripe = UIKit.Image("Elemento", transform, Color.white);
            stripe.rectTransform.Place(new Vector2(0, 1), new Vector2(1, 1), new Vector2(8, -60), new Vector2(-8, -8));
            title = UIKit.Text("Nombre", transform, "", 34, Color.white, TextAnchor.MiddleCenter, true);
            title.rectTransform.Place(new Vector2(0, 0.35f), new Vector2(1, 0.75f), new Vector2(6, 0), new Vector2(-6, 0));
            role = UIKit.Text("Rol", transform, "", 22, new Color(0.85f, 0.82f, 0.9f));
            role.rectTransform.Place(new Vector2(0, 0.08f), new Vector2(1, 0.35f), new Vector2(6, 0), new Vector2(-6, 0));
            var bubble = UIKit.Image("Coste", transform, UIKit.Elixir);
            bubble.rectTransform.At(new Vector2(0, 1), new Vector2(70, 70), new Vector2(20, -20));
            cost = UIKit.Text("CosteNum", bubble.transform, "", 40, Color.white, TextAnchor.MiddleCenter, true);
            cost.rectTransform.Place(Vector2.zero, Vector2.one);
        }

        public void Show(string id, int c, bool affordable, bool selected)
        {
            if (id != shown)
            {
                shown = id;
                if (id != null)
                {
                    var def = Cards.All[id];
                    title.text = def.shortName;
                    role.text = def.role;
                    stripe.color = Coords.Hex(Elements.Info[def.element].color);
                }
            }
            if (id == null) return;
            cost.text = c.ToString();
            var baseC = selected ? new Color(0.42f, 0.3f, 0.6f, 1f) : UIKit.Stone;
            bg.color = affordable ? baseC : new Color(baseC.r * 0.5f, baseC.g * 0.5f, baseC.b * 0.5f, 0.9f);
            transform.localScale = Vector3.one * (selected || dragging ? 1.06f : 1f);
        }

        public void OnPointerClick(PointerEventData e) { if (!dragging) hud.Select(index); }
        public void OnBeginDrag(PointerEventData e) { dragging = true; }
        public void OnDrag(PointerEventData e) => hud.DragCard(index, e.position);
        public void OnEndDrag(PointerEventData e) { dragging = false; hud.DropCard(index, e.position); }
    }
}
