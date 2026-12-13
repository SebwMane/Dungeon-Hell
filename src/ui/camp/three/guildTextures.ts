import * as THREE from 'three';

// Texturas procedurales del Gremio, dibujadas en canvas (sin imágenes externas).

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

let seed = 3;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const rgb = (r: number, g: number, b: number, v = 0) => `rgb(${Math.round(r + v)},${Math.round(g + v)},${Math.round(b + v)})`;

/** Tablones de madera con veta, juntas y clavos. */
export function planksTexture(base: [number, number, number], vertical = false, rows = 6): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  seed = 11 + base[0];
  const h = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -Math.floor(rnd() * 200);
    while (x < 512) {
      const len = 180 + Math.floor(rnd() * 220);
      const v = rnd() * 26 - 13;
      g.fillStyle = rgb(base[0], base[1], base[2], v);
      g.fillRect(x, r * h, len, h);
      // veta
      for (let k = 0; k < 7; k++) {
        g.strokeStyle = `rgba(30,16,8,${0.12 + rnd() * 0.14})`;
        g.lineWidth = 1 + rnd() * 1.5;
        const yy = r * h + 4 + rnd() * (h - 8);
        g.beginPath();
        g.moveTo(x, yy);
        for (let s = 1; s <= 6; s++) g.lineTo(x + (len * s) / 6, yy + (rnd() - 0.5) * 5);
        g.stroke();
      }
      if (rnd() < 0.35) {
        g.fillStyle = 'rgba(40,20,10,0.35)';
        g.beginPath();
        g.ellipse(x + len * (0.2 + rnd() * 0.6), r * h + h / 2, 7, 4, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(255,230,190,0.08)';
      g.fillRect(x, r * h + 2, len, 3);
      g.fillStyle = 'rgba(15,8,4,0.85)';
      g.fillRect(x, r * h, 3, h);
      g.fillStyle = 'rgba(25,14,8,0.9)';
      g.beginPath(); g.arc(x + 9, r * h + 10, 2.4, 0, Math.PI * 2); g.arc(x + 9, r * h + h - 10, 2.4, 0, Math.PI * 2); g.fill();
      x += len;
    }
    g.fillStyle = 'rgba(12,6,3,0.9)';
    g.fillRect(0, r * h, 512, 3);
  }
  if (vertical) {
    const [c2, g2] = canvas(512, 512);
    g2.translate(256, 256);
    g2.rotate(Math.PI / 2);
    g2.drawImage(c, -256, -256);
    return tex(c2);
  }
  return tex(c);
}

/** Bloques de piedra cálida para los muros. */
export function wallTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  seed = 17;
  g.fillStyle = '#2a2220';
  g.fillRect(0, 0, 512, 512);
  const rows = 8, h = 64;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -64 : 0;
    while (x < 512) {
      const w = 96 + Math.floor(rnd() * 64);
      const v = rnd() * 28 - 14;
      const grd = g.createLinearGradient(0, r * h, 0, r * h + h);
      grd.addColorStop(0, rgb(122, 104, 88, v + 10));
      grd.addColorStop(1, rgb(92, 76, 64, v));
      g.fillStyle = grd;
      g.beginPath();
      const x0 = x + 3, y0 = r * h + 3, ww = w - 6, hh = h - 6, rr = 7;
      g.moveTo(x0 + rr, y0);
      g.arcTo(x0 + ww, y0, x0 + ww, y0 + hh, rr);
      g.arcTo(x0 + ww, y0 + hh, x0, y0 + hh, rr);
      g.arcTo(x0, y0 + hh, x0, y0, rr);
      g.arcTo(x0, y0, x0 + ww, y0, rr);
      g.fill();
      // grietas y moteado
      for (let k = 0; k < 14; k++) {
        g.fillStyle = `rgba(${rnd() < 0.5 ? '40,30,24' : '170,150,130'},${0.08 + rnd() * 0.1})`;
        g.fillRect(x0 + rnd() * ww, y0 + rnd() * hh, 2 + rnd() * 6, 2 + rnd() * 4);
      }
      if (rnd() < 0.3) {
        g.strokeStyle = 'rgba(30,22,18,0.5)';
        g.lineWidth = 1.5;
        g.beginPath();
        let cx = x0 + rnd() * ww, cy = y0 + 4;
        g.moveTo(cx, cy);
        for (let s = 0; s < 4; s++) { cx += (rnd() - 0.5) * 16; cy += 8 + rnd() * 6; g.lineTo(cx, cy); }
        g.stroke();
      }
      g.fillStyle = 'rgba(255,235,200,0.07)';
      g.fillRect(x0 + 4, y0 + 2, ww - 8, 4);
      x += w;
    }
  }
  return tex(c);
}

/** Pergamino de aviso para el tablón. kind: dibujo central. */
export function noteTexture(kind: 'skull' | 'beast' | 'map' | 'wanted' | 'list', title: string): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  seed = 40 + kind.length * 7 + title.length;
  // borde rasgado
  g.beginPath();
  const pts: [number, number][] = [];
  for (let i = 0; i <= 16; i++) pts.push([8 + (240 * i) / 16, 6 + rnd() * 7]);
  for (let i = 0; i <= 16; i++) pts.push([248 - rnd() * 6, 8 + (240 * i) / 16]);
  for (let i = 16; i >= 0; i--) pts.push([8 + (240 * i) / 16, 250 - rnd() * 8]);
  for (let i = 16; i >= 0; i--) pts.push([6 + rnd() * 6, 8 + (240 * i) / 16]);
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  const grd = g.createRadialGradient(128, 120, 30, 128, 128, 190);
  grd.addColorStop(0, '#f1e2bc');
  grd.addColorStop(0.75, '#dcc597');
  grd.addColorStop(1, '#a8885a');
  g.fillStyle = grd;
  g.fill();
  g.save();
  g.clip();
  for (let k = 0; k < 40; k++) {
    g.fillStyle = `rgba(120,90,50,${rnd() * 0.08})`;
    g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 4 + rnd() * 18, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#4a2e18';
  g.font = 'bold 30px Georgia, serif';
  g.textAlign = 'center';
  g.fillText(title, 128, 50);
  g.strokeStyle = '#5a3a20';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.fillStyle = '#5a3a20';
  if (kind === 'skull') {
    g.beginPath(); g.arc(128, 118, 34, Math.PI, 0); g.lineTo(150, 150); g.lineTo(106, 150); g.closePath(); g.stroke();
    g.beginPath(); g.arc(114, 120, 8, 0, Math.PI * 2); g.arc(142, 120, 8, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(116, 150); g.lineTo(116, 160); g.moveTo(128, 150); g.lineTo(128, 160); g.moveTo(140, 150); g.lineTo(140, 160); g.stroke();
  } else if (kind === 'beast') {
    g.beginPath();
    g.moveTo(84, 160); g.quadraticCurveTo(96, 96, 128, 96); g.quadraticCurveTo(160, 96, 172, 160);
    g.moveTo(104, 104); g.lineTo(96, 78); g.lineTo(116, 98); g.moveTo(152, 104); g.lineTo(160, 78); g.lineTo(140, 98);
    g.stroke();
    g.beginPath(); g.arc(114, 126, 5, 0, Math.PI * 2); g.arc(142, 126, 5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(112, 146); g.lineTo(120, 140); g.lineTo(128, 148); g.lineTo(136, 140); g.lineTo(144, 146); g.stroke();
  } else if (kind === 'map') {
    g.setLineDash([8, 8]);
    g.beginPath(); g.moveTo(60, 170); g.bezierCurveTo(100, 90, 150, 190, 196, 96); g.stroke();
    g.setLineDash([]);
    g.lineWidth = 6; g.strokeStyle = '#8a2a1a';
    g.beginPath(); g.moveTo(186, 86); g.lineTo(206, 106); g.moveTo(206, 86); g.lineTo(186, 106); g.stroke();
    g.lineWidth = 3; g.strokeStyle = '#5a3a20';
    g.beginPath(); g.moveTo(70, 100); g.lineTo(84, 80); g.lineTo(98, 100); g.moveTo(90, 108); g.lineTo(104, 86); g.lineTo(118, 108); g.stroke();
  } else if (kind === 'wanted') {
    g.fillStyle = '#3a2414';
    g.beginPath(); g.arc(128, 104, 22, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(88, 168); g.quadraticCurveTo(128, 112, 168, 168); g.closePath(); g.fill();
    g.fillStyle = '#7a2a10';
    g.font = 'bold 22px Georgia, serif';
    g.fillText('500 ORO', 128, 196);
  }
  // líneas de texto
  g.strokeStyle = 'rgba(80,50,26,0.75)';
  g.lineWidth = 3;
  const startY = kind === 'list' ? 80 : kind === 'wanted' ? 214 : 186;
  const lines = kind === 'list' ? 6 : 2;
  for (let i = 0; i < lines; i++) {
    const y = startY + i * 22;
    let x = 40;
    g.beginPath();
    while (x < 210) {
      const w = 14 + rnd() * 34;
      g.moveTo(x, y);
      g.lineTo(Math.min(214, x + w), y + (rnd() - 0.5) * 2);
      x += w + 8;
    }
    g.stroke();
  }
  g.restore();
  return tex(c);
}

/** Estandarte morado con ribete dorado y emblema; punta inferior transparente. */
export function bannerTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 512);
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 420); g.lineTo(128, 506); g.lineTo(0, 420); g.closePath();
  const grd = g.createLinearGradient(0, 0, 256, 0);
  grd.addColorStop(0, '#2c1446');
  grd.addColorStop(0.5, '#4b2378');
  grd.addColorStop(1, '#2c1446');
  g.fillStyle = grd;
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < 18; i++) {
    g.fillStyle = `rgba(0,0,0,${0.06 + (i % 2) * 0.05})`;
    g.fillRect(i * 15, 0, 7, 512);
  }
  g.restore();
  // ribete dorado
  g.strokeStyle = '#d9a640';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(14, 0); g.lineTo(14, 412); g.lineTo(128, 488); g.lineTo(242, 412); g.lineTo(242, 0);
  g.stroke();
  g.strokeStyle = '#8a5a1a';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(26, 0); g.lineTo(26, 404); g.lineTo(128, 472); g.lineTo(230, 404); g.lineTo(230, 0);
  g.stroke();
  // emblema: escudo con hojas
  g.save();
  g.translate(128, 210);
  g.fillStyle = '#d9a640';
  g.beginPath();
  g.moveTo(0, -78); g.quadraticCurveTo(56, -70, 64, -50); g.quadraticCurveTo(64, 30, 0, 82); g.quadraticCurveTo(-64, 30, -64, -50); g.quadraticCurveTo(-56, -70, 0, -78);
  g.fill();
  g.fillStyle = '#3a1a5c';
  g.beginPath();
  g.moveTo(0, -62); g.quadraticCurveTo(44, -56, 50, -42); g.quadraticCurveTo(50, 22, 0, 64); g.quadraticCurveTo(-50, 22, -50, -42); g.quadraticCurveTo(-44, -56, 0, -62);
  g.fill();
  g.fillStyle = '#e8b850';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, 44); g.quadraticCurveTo(s * 44, 10, s * 30, -38); g.quadraticCurveTo(s * 10, -6, 0, 44);
    g.fill();
  }
  g.beginPath();
  g.moveTo(0, -46); g.lineTo(9, -14); g.lineTo(0, 30); g.lineTo(-9, -14); g.closePath();
  g.fill();
  g.restore();
  // borla
  g.fillStyle = '#d9a640';
  g.beginPath(); g.arc(128, 494, 9, 0, Math.PI * 2); g.fill();
  return tex(c);
}

/** Tapete redondo rojo con dibujos dorados. */
export function rugTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  g.translate(256, 256);
  const ring = (r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); };
  ring(254, '#6a1c1c');
  ring(236, '#c9902e');
  ring(226, '#8a2424');
  ring(150, '#6a1c1c');
  ring(140, '#9a2c2c');
  g.fillStyle = '#c9902e';
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate((i / 16) * Math.PI * 2);
    g.beginPath(); g.moveTo(0, -214); g.lineTo(12, -186); g.lineTo(0, -162); g.lineTo(-12, -186); g.closePath(); g.fill();
    g.restore();
  }
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * Math.PI * 2);
    g.beginPath(); g.moveTo(0, -120); g.quadraticCurveTo(30, -60, 0, -20); g.quadraticCurveTo(-30, -60, 0, -120); g.fill();
    g.restore();
  }
  ring(22, '#c9902e');
  // desgaste
  seed = 5;
  for (let k = 0; k < 300; k++) {
    g.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`;
    g.fillRect((rnd() - 0.5) * 500, (rnd() - 0.5) * 500, 3, 3);
  }
  return tex(c);
}

/** Letrero tallado "MISIONES". */
export function signTexture(text: string): THREE.CanvasTexture {
  const [c, g] = canvas(512, 128);
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, '#6a4428');
  grd.addColorStop(1, '#4a2e18');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = 'rgba(20,10,4,0.5)';
  for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, 14 + i * 14); g.lineTo(512, 18 + i * 13); g.stroke(); }
  g.font = 'bold 70px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#2a1608';
  g.fillText(text, 258, 70);
  g.fillStyle = '#e8b850';
  g.fillText(text, 256, 66);
  return tex(c);
}

/** Páginas con renglones para el libro de registro. */
export function pageTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#efe1bf';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(70,46,24,0.65)';
  g.lineWidth = 3;
  seed = 9;
  for (let y = 30; y < 236; y += 22) {
    let x = 20;
    g.beginPath();
    while (x < 230) { const w = 12 + rnd() * 30; g.moveTo(x, y); g.lineTo(Math.min(236, x + w), y); x += w + 7; }
    g.stroke();
  }
  return tex(c);
}

/** Resplandor suave para llamas y polvo. */
export function softGlow(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return tex(c);
}

/** Llama con núcleo claro (para sprites). */
export function flameTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 128);
  const grd = g.createRadialGradient(32, 92, 2, 32, 80, 60);
  grd.addColorStop(0, 'rgba(255,250,220,1)');
  grd.addColorStop(0.25, 'rgba(255,200,80,1)');
  grd.addColorStop(0.6, 'rgba(255,110,20,0.8)');
  grd.addColorStop(1, 'rgba(255,60,0,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(32, 4);
  g.bezierCurveTo(52, 50, 60, 80, 54, 100);
  g.bezierCurveTo(48, 124, 16, 124, 10, 100);
  g.bezierCurveTo(4, 80, 12, 50, 32, 4);
  g.fill();
  return tex(c);
}
