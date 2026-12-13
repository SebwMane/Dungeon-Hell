using System;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace DungeonHell.UI
{
    /// <summary>
    /// Ayudas para armar la interfaz por código (uGUI) mientras llega el kit pintado.
    /// Referencia de diseño: 1080 x 1920 en vertical.
    /// </summary>
    public static class UIKit
    {
        public static readonly Color Gold = new Color(0.95f, 0.78f, 0.38f);
        public static readonly Color Panel = new Color(0.08f, 0.06f, 0.1f, 0.88f);
        public static readonly Color Stone = new Color(0.22f, 0.2f, 0.26f, 0.95f);
        public static readonly Color Purple = new Color(0.55f, 0.32f, 0.85f);
        public static readonly Color Elixir = new Color(0.78f, 0.3f, 0.95f);

        static Font font;
        public static Font Font => font != null ? font : (font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"));

        public static Canvas CreateCanvas(string name, int order)
        {
            var go = new GameObject(name, typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            var c = go.GetComponent<Canvas>();
            c.renderMode = RenderMode.ScreenSpaceOverlay;
            c.sortingOrder = order;
            var s = go.GetComponent<CanvasScaler>();
            s.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            s.referenceResolution = new Vector2(1080, 1920);
            s.matchWidthOrHeight = 0.5f;
            EnsureEventSystem();
            return c;
        }

        public static void EnsureEventSystem()
        {
            if (EventSystem.current != null || UnityEngine.Object.FindFirstObjectByType<EventSystem>() != null) return;
            var es = new GameObject("EventSystem", typeof(EventSystem));
            // Con "Active Input Handling = Both" (lo deja así el menú de configuración) sirve el módulo clásico.
            es.AddComponent<StandaloneInputModule>();
        }

        public static RectTransform Rect(string name, Transform parent)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            return (RectTransform)go.transform;
        }

        /// <summary>Ancla un rectángulo con anclas normalizadas (0..1) y márgenes en píxeles de referencia.</summary>
        public static RectTransform Place(this RectTransform rt, Vector2 anchorMin, Vector2 anchorMax, Vector2 offMin = default, Vector2 offMax = default)
        {
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.offsetMin = offMin;
            rt.offsetMax = offMax;
            return rt;
        }

        /// <summary>Rectángulo de tamaño fijo centrado en un ancla.</summary>
        public static RectTransform At(this RectTransform rt, Vector2 anchor, Vector2 size, Vector2 pos = default)
        {
            rt.anchorMin = rt.anchorMax = anchor;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = size;
            rt.anchoredPosition = pos;
            return rt;
        }

        public static Image Image(string name, Transform parent, Color c, bool raycast = false)
        {
            var rt = Rect(name, parent);
            var img = rt.gameObject.AddComponent<Image>();
            img.color = c;
            img.raycastTarget = raycast;
            return img;
        }

        public static Text Text(string name, Transform parent, string text, int size, Color c, TextAnchor align = TextAnchor.MiddleCenter, bool bold = false)
        {
            var rt = Rect(name, parent);
            var t = rt.gameObject.AddComponent<Text>();
            t.font = Font;
            t.text = text;
            t.fontSize = size;
            t.color = c;
            t.alignment = align;
            t.fontStyle = bold ? FontStyle.Bold : FontStyle.Normal;
            t.raycastTarget = false;
            t.horizontalOverflow = HorizontalWrapMode.Wrap;
            t.verticalOverflow = VerticalWrapMode.Overflow;
            var sh = rt.gameObject.AddComponent<Shadow>();
            sh.effectColor = new Color(0, 0, 0, 0.8f);
            sh.effectDistance = new Vector2(2, -2);
            return t;
        }

        public static Button Button(string name, Transform parent, string label, Color bg, Action onClick, int fontSize = 44)
        {
            var img = Image(name, parent, bg, true);
            var b = img.gameObject.AddComponent<Button>();
            var colors = b.colors;
            colors.pressedColor = new Color(0.75f, 0.75f, 0.75f);
            colors.disabledColor = new Color(0.45f, 0.45f, 0.45f, 0.8f);
            b.colors = colors;
            if (onClick != null) b.onClick.AddListener(() => onClick());
            var outline = img.gameObject.AddComponent<Outline>();
            outline.effectColor = new Color(0, 0, 0, 0.6f);
            outline.effectDistance = new Vector2(3, -3);
            var t = Text("Label", img.transform, label, fontSize, Color.white, TextAnchor.MiddleCenter, true);
            t.rectTransform.Place(Vector2.zero, Vector2.one);
            return b;
        }

        public static void SetLabel(this Button b, string label) => b.GetComponentInChildren<Text>().text = label;
    }
}
