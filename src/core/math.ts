export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist2 = (ax: number, ay: number, bx: number, by: number) => (ax - bx) ** 2 + (ay - by) ** 2;
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.sqrt(dist2(ax, ay, bx, by));
export const rand = (a: number, b: number) => a + Math.random() * (b - a);

export interface Rect { x: number; y: number; w: number; h: number }

export const circleRect = (cx: number, cy: number, r: number, rc: Rect) => {
  const nx = clamp(cx, rc.x, rc.x + rc.w);
  const ny = clamp(cy, rc.y, rc.y + rc.h);
  return dist2(cx, cy, nx, ny) < r * r;
};

// Segmento contra rectángulo (para flechas que chocan con pilares).
/**
 * ¿El segmento cruza el rectángulo (agrandado en pad)? Cálculo exacto (Liang-Barsky).
 * Antes se revisaban 9 puntos del segmento y un pilar delgado podía quedar entre dos puntos:
 * el tirador creía tener línea de tiro, disparaba contra el pilar y la zona no terminaba nunca.
 */
export const segmentHitsRect = (x1: number, y1: number, x2: number, y2: number, rc: Rect, pad = 0) => {
  const minX = rc.x - pad, maxX = rc.x + rc.w + pad, minY = rc.y - pad, maxY = rc.y + rc.h + pad;
  const dx = x2 - x1, dy = y2 - y1;
  let t0 = 0, t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
    return true;
  };
  return clip(-dx, x1 - minX) && clip(dx, maxX - x1) && clip(-dy, y1 - minY) && clip(dy, maxY - y1);
};
