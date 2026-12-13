using UnityEngine;

namespace DungeonHell.View
{
    /// <summary>
    /// Conversión entre coordenadas del juego (x 40..500, y 0 = salida arriba, y = length = inicio abajo)
    /// y el mundo de Unity: 1 unidad = 100 del juego, x centrado en 0, el héroe avanza hacia +Z.
    /// </summary>
    public static class Coords
    {
        public const float Scale = 0.01f;
        public const float CenterX = 270f;
        public static float Length = 2000f;

        public static Vector3 ToWorld(float x, float y, float height = 0f)
            => new Vector3((x - CenterX) * Scale, height, (Length - y) * Scale);

        public static Vector2 ToGame(Vector3 p)
            => new Vector2(p.x / Scale + CenterX, Length - p.z / Scale);

        public static float Size(float gameUnits) => gameUnits * Scale;

        /// <summary>Punto del pasillo bajo una posición de pantalla (rayo contra el suelo y = 0).</summary>
        public static bool ScreenToGame(Camera cam, Vector2 screen, out Vector2 game)
        {
            var ray = cam.ScreenPointToRay(screen);
            var ground = new Plane(Vector3.up, Vector3.zero);
            if (ground.Raycast(ray, out float t))
            {
                game = ToGame(ray.GetPoint(t));
                return true;
            }
            game = default;
            return false;
        }

        public static Color Hex(uint rgb, float a = 1f)
            => new Color(((rgb >> 16) & 0xff) / 255f, ((rgb >> 8) & 0xff) / 255f, (rgb & 0xff) / 255f, a);
    }

    /// <summary>Materiales simples que funcionan con URP o con el render integrado.</summary>
    public static class Mats
    {
        static Material litBase, unlitBase;

        static Material Base(bool lit)
        {
            if (lit && litBase != null) return litBase;
            if (!lit && unlitBase != null) return unlitBase;
            // Los shaders de URP solo funcionan si URP está activo; con el pipeline integrado salen magenta,
            // y al revés pasa lo mismo con Standard. Elegimos según el pipeline que esté corriendo.
            bool urp = UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline != null;
            // El menú "Dungeon Hell > Configurar proyecto" crea estos materiales para que sus shaders entren en el APK.
            var m = Resources.Load<Material>(lit ? "Materials/DH_Lit" : "Materials/DH_Unlit");
            if (m != null && !Fits(m.shader, urp)) m = null;
            if (m == null)
            {
                Shader sh = urp
                    ? Shader.Find(lit ? "Universal Render Pipeline/Lit" : "Universal Render Pipeline/Unlit")
                    : Shader.Find(lit ? "Standard" : "Unlit/Color");
                if (sh == null) sh = Shader.Find(lit ? "Standard" : "Unlit/Color");
                m = new Material(sh);
                if (!urp && WarnOnce())
                    Debug.LogWarning("[Dungeon Hell] URP no está activo: usando materiales básicos. Corre 'Dungeon Hell > Configurar proyecto' para activar URP.");
            }
            if (lit) litBase = m; else unlitBase = m;
            return m;
        }

        static bool warned;
        static bool WarnOnce() { if (warned) return false; warned = true; return true; }

        static bool Fits(Shader sh, bool urp)
        {
            if (sh == null || !sh.isSupported) return false;
            bool isUrpShader = sh.name.StartsWith("Universal Render Pipeline");
            return urp == isUrpShader;
        }

        public static Material Lit(Color c, float smooth = 0.15f)
        {
            var m = new Material(Base(true));
            SetColor(m, c);
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smooth);
            if (m.HasProperty("_Glossiness")) m.SetFloat("_Glossiness", smooth);
            return m;
        }

        public static Material Unlit(Color c)
        {
            var m = new Material(Base(false));
            SetColor(m, c);
            return m;
        }

        public static void SetColor(Material m, Color c)
        {
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", c);
            if (m.HasProperty("_Color")) m.SetColor("_Color", c);
        }

        public static void SetEmission(Material m, Color c)
        {
            if (!m.HasProperty("_EmissionColor")) return;
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", c);
        }
    }
}
