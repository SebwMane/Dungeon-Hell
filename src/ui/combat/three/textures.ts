import * as THREE from 'three';

// Texturas procedurales dibujadas en canvas (sin archivos extra).

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function tex(c: HTMLCanvasElement, repeat?: [number, number]): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Baldosas repetibles (2 x 2) del suelo según el tema del nivel. */
export function floorTexture(theme: 'piedra' | 'lava'): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  seed = theme === 'lava' ? 21 : 11;
  g.fillStyle = theme === 'lava' ? '#120c0c' : '#1d1a22';
  g.fillRect(0, 0, 256, 256);
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const v = Math.floor(rnd() * 22) - 11;
      const base = theme === 'lava' ? [58, 50, 50] : [78, 80, 92];
      g.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`;
      const px = tx * 128, py = ty * 128;
      g.fillRect(px + 4, py + 4, 120, 120);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(px + 6, py + 6, 116, 8);
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.fillRect(px + 6, py + 112, 116, 8);
      g.strokeStyle = theme === 'lava' ? 'rgba(255,110,40,0.5)' : 'rgba(30,26,34,0.9)';
      g.lineWidth = theme === 'lava' ? 2 : 3;
      for (let k = 0; k < 2; k++) {
        g.beginPath();
        const cx = px + 20 + rnd() * 88, cy = py + 20 + rnd() * 88;
        g.moveTo(cx, cy);
        g.lineTo(cx + (rnd() - 0.5) * 60, cy + rnd() * 40);
        g.lineTo(cx + (rnd() - 0.5) * 70, cy + 20 + rnd() * 40);
        g.stroke();
      }
    }
  }
  return tex(c, [1, 1]);
}

/** Lava animable (se desplaza su offset). */
export function lavaTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  seed = 9;
  g.fillStyle = '#c2360c';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * 128, y = rnd() * 128, r = 6 + rnd() * 18;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, rnd() < 0.5 ? 'rgba(255,220,90,0.9)' : 'rgba(255,140,40,0.8)');
    grad.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = grad;
    for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill(); }
  }
  g.strokeStyle = 'rgba(60,10,0,0.55)';
  g.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(rnd() * 128, rnd() * 128);
    g.lineTo(rnd() * 128, rnd() * 128);
    g.stroke();
  }
  return tex(c, [1, 1]);
}

/** Rejilla de hierro (se pone incandescente). */
export function grateTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  g.fillStyle = '#100808';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#8a8290';
  for (let i = 0; i < 4; i++) { g.fillRect(i * 16 + 1, 0, 5, 64); g.fillRect(0, i * 16 + 1, 64, 5); }
  return tex(c, [1, 1]);
}

/** Ladrillo de muro, repetible. */
export function brickTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#231f28';
  g.fillRect(0, 0, 256, 256);
  seed = 3;
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + (row % 2) * 32, y = row * 32;
      const v = Math.floor(rnd() * 18);
      g.fillStyle = `rgb(${62 + v},${56 + v},${70 + v})`;
      g.fillRect(x + 2, y + 2, 60, 28);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(x + 2, y + 2, 60, 4);
    }
  }
  return tex(c, [1, 1]);
}

/** Piedra labrada para muros bajos y pilares. */
export function stoneTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#5e5966';
  g.fillRect(0, 0, 128, 128);
  seed = 5;
  for (let i = 0; i < 4; i++) {
    const v = Math.floor(rnd() * 24) - 12;
    g.fillStyle = `rgb(${100 + v},${95 + v},${108 + v})`;
    g.fillRect(3, i * 32 + 3, 122, 26);
    g.fillStyle = 'rgba(255,255,255,0.1)';
    g.fillRect(3, i * 32 + 3, 122, 4);
  }
  return tex(c, [1, 1]);
}

/** Brillo radial blanco (para chispas, llamas y proyectiles con mezcla aditiva). */
export function glowTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return tex(c);
}

/** Sombra suave redonda para los pies de cada figura. */
export function blobTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.4)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return tex(c);
}

/** Puerta oscura con resplandor de bruma. */
export function doorTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#2a2430';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#07050a';
  g.beginPath();
  g.moveTo(14, 128);
  g.lineTo(14, 52);
  g.arc(64, 52, 50, Math.PI, 0);
  g.lineTo(114, 128);
  g.fill();
  const grad = g.createLinearGradient(0, 128, 0, 40);
  grad.addColorStop(0, 'rgba(150,80,220,0.55)');
  grad.addColorStop(1, 'rgba(150,80,220,0)');
  g.fillStyle = grad;
  g.fillRect(14, 40, 100, 88);
  return tex(c);
}
