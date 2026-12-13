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
            // El menú "Dungeon Hell > Configurar proyecto" crea estos materiales para que sus shaders entren en el APK.
            var m = Resources.Load<Material>(lit ? "Materials/DH_Lit" : "Materials/DH_Unlit");
            if (m == null)
            {
                var sh = lit
                    ? Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard")
                    : Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Unlit/Color");
                m = new Material(sh);
            }
            if (lit) litBase = m; else unlitBase = m;
            return m;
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
