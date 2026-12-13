using System;

namespace DungeonHell.Core
{
    /// <summary>Rectángulo en coordenadas del juego (x a la derecha, y hacia abajo/inicio).</summary>
    [Serializable]
    public class Rect2
    {
        public float x, y, w, h;
        public Rect2(float x, float y, float w, float h) { this.x = x; this.y = y; this.w = w; this.h = h; }
    }

    public static class GameMath
    {
        public const float PI = (float)Math.PI;

        static Random rng = new Random();

        /// <summary>Fija la semilla (útil para pruebas reproducibles).</summary>
        public static void Seed(int seed) => rng = new Random(seed);

        public static float Clamp(float v, float a, float b) => v < a ? a : v > b ? b : v;
        public static float Lerp(float a, float b, float t) => a + (b - a) * t;
        public static float Dist2(float ax, float ay, float bx, float by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
        public static float Dist(float ax, float ay, float bx, float by) => (float)Math.Sqrt(Dist2(ax, ay, bx, by));
        public static float Hypot(float x, float y) => (float)Math.Sqrt(x * x + y * y);
        public static float Sqrt(float v) => (float)Math.Sqrt(v);
        public static float Exp(float v) => (float)Math.Exp(v);
        public static float Atan2(float y, float x) => (float)Math.Atan2(y, x);
        public static float Cos(float a) => (float)Math.Cos(a);
        public static float Sin(float a) => (float)Math.Sin(a);
        public static float Sign(float v) => v > 0 ? 1 : v < 0 ? -1 : 0;
        public static float Rand(float a, float b) => a + (float)rng.NextDouble() * (b - a);
        public static float Rand01() => (float)rng.NextDouble();

        public static bool CircleRect(float cx, float cy, float r, Rect2 rc)
        {
            float nx = Clamp(cx, rc.x, rc.x + rc.w);
            float ny = Clamp(cy, rc.y, rc.y + rc.h);
            return Dist2(cx, cy, nx, ny) < r * r;
        }

        /// <summary>Segmento contra rectángulo (para flechas que chocan con pilares).</summary>
        public static bool SegmentHitsRect(float x1, float y1, float x2, float y2, Rect2 rc)
        {
            const int steps = 8;
            for (int i = 0; i <= steps; i++)
            {
                float t = i / (float)steps;
                float x = Lerp(x1, x2, t), y = Lerp(y1, y2, t);
                if (x >= rc.x && x <= rc.x + rc.w && y >= rc.y && y <= rc.y + rc.h) return true;
            }
            return false;
        }

        public static void Shuffle<T>(System.Collections.Generic.IList<T> list)
        {
            for (int i = list.Count - 1; i > 0; i--)
            {
                int j = rng.Next(i + 1);
                (list[i], list[j]) = (list[j], list[i]);
            }
        }
    }

    /// <summary>Bucle de paso fijo: la simulación avanza en pasos iguales, sin importar los FPS.</summary>
    public class FixedStep
    {
        readonly float dt;
        readonly int maxSteps;
        float acc;

        public FixedStep(float dt, int maxSteps = 5) { this.dt = dt; this.maxSteps = maxSteps; }

        public void Advance(float deltaSeconds, Action<float> step)
        {
            acc += Math.Min(deltaSeconds, 0.25f);
            int n = 0;
            while (acc >= dt && n < maxSteps)
            {
                step(dt);
                acc -= dt;
                n++;
            }
            if (n == maxSteps) acc = 0;
        }
    }
}
