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
export const segmentHitsRect = (x1: number, y1: number, x2: number, y2: number, rc: Rect) => {
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = lerp(x1, x2, t), y = lerp(y1, y2, t);
    if (x >= rc.x && x <= rc.x + rc.w && y >= rc.y && y <= rc.y + rc.h) return true;
  }
  return false;
};
