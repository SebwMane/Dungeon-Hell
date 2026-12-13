import Phaser from 'phaser';
import { sound } from './Sound';
import { DPR } from './hidpi';

export const FONT_TITLE = '"Lilita One", "Arial Black", Impact, sans-serif';
export const FONT_BODY = '"Nunito", "Segoe UI", Roboto, Arial, sans-serif';
/** Letra con remates para títulos y botones del Gremio (como en la maqueta). */
export const FONT_SERIF = '"Cinzel", Georgia, "Times New Roman", serif';

export const C = {
  gold: 0xf4c04e,
  goldDark: 0xa86a12,
  purple: 0xa24ee0,
  purpleDark: 0x4b1d73,
  panel: 0x1c1824,
  panelEdge: 0x7a5a2c,
  green: 0x3fae4a,
  red: 0xd8413a,
  ink: 0x0d0b10,
};

export interface TextOpts {
  color?: string;
  stroke?: string;
  strokeThickness?: number;
  align?: 'left' | 'center' | 'right';
  origin?: [number, number];
  body?: boolean;
  wrap?: number;
  bold?: boolean;
  serif?: boolean;
}

export function txt(scene: Phaser.Scene, x: number, y: number, s: string, size: number, o: TextOpts = {}): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, s, {
    fontFamily: o.serif ? FONT_SERIF : o.body ? FONT_BODY : FONT_TITLE,
    fontSize: `${size}px`,
    fontStyle: o.serif ? '900' : o.body ? (o.bold === false ? 'normal' : 'bold') : 'normal',
    color: o.color ?? '#ffffff',
    stroke: o.stroke ?? '#120c06',
    strokeThickness: o.strokeThickness ?? Math.max(2, Math.round(size / 7)),
    align: o.align ?? 'center',
    wordWrap: o.wrap ? { width: o.wrap, useAdvancedWrap: true } : undefined,
    resolution: DPR,
  });
  const [ox, oy] = o.origin ?? [0.5, 0.5];
  t.setOrigin(ox, oy);
  return t;
}

/** Panel con borde dorado y esquinas redondeadas. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill = C.panel, edge = C.panelEdge, alpha = 0.96) {
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.45);
  g.fillRoundedRect(x + 3, y + 5, w, h, 14);
  g.fillStyle(fill, alpha);
  g.fillRoundedRect(x, y, w, h, 14);
  g.lineStyle(3, edge, 1);
  g.strokeRoundedRect(x, y, w, h, 14);
  g.lineStyle(1, 0xffffff, 0.08);
  g.strokeRoundedRect(x + 5, y + 5, w - 10, h - 10, 10);
  return g;
}

export type ButtonStyle = 'gold' | 'green' | 'purple' | 'dark';
const STYLES: Record<ButtonStyle, { top: number; bottom: number; edge: number; text: string }> = {
  gold: { top: 0xffd766, bottom: 0xe38a1c, edge: 0x6b3d08, text: '#fff8e6' },
  green: { top: 0x6fd65a, bottom: 0x2b8d2f, edge: 0x15461a, text: '#ffffff' },
  purple: { top: 0xb57af0, bottom: 0x6a2fb2, edge: 0x2c1250, text: '#ffffff' },
  dark: { top: 0x3a3346, bottom: 0x221d2b, edge: 0x6d6078, text: '#e8e0f0' },
};

/** Botón con degradado, sombra y respuesta al toque. */
export function button(
  scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onClick: () => void,
  style: ButtonStyle = 'gold', size = 22,
): Phaser.GameObjects.Container {
  const s = STYLES[style];
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const draw = (pressed: boolean) => {
    g.clear();
    const dy = pressed ? 3 : 0;
    g.fillStyle(0x000000, 0.5);
    g.fillRoundedRect(-w / 2 + 2, -h / 2 + 6, w, h, 12);
    g.fillStyle(s.edge, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + dy, w, h, 12);
    g.fillStyle(s.bottom, 1);
    g.fillRoundedRect(-w / 2 + 3, -h / 2 + 3 + dy, w - 6, h - 7, 10);
    g.fillStyle(s.top, 1);
    g.fillRoundedRect(-w / 2 + 3, -h / 2 + 3 + dy, w - 6, (h - 7) * 0.55, { tl: 10, tr: 10, bl: 4, br: 4 });
    g.fillStyle(0xffffff, 0.22);
    g.fillRoundedRect(-w / 2 + 7, -h / 2 + 5 + dy, w - 14, h * 0.32, 8);
    t.y = dy;
  };
  const t = txt(scene, 0, 0, label, size, { color: s.text });
  c.add([g, t]);
  draw(false);
  c.setSize(w, h);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => draw(true));
  c.on('pointerout', () => draw(false));
  c.on('pointerup', () => {
    draw(false);
    sound.play('toque');
    onClick();
  });
  return c;
}

export function toast(scene: Phaser.Scene, message: string, y = 480): void {
  const w = Math.min(460, 40 + message.length * 10);
  const c = scene.add.container(270, y).setDepth(1000);
  const g = scene.add.graphics();
  g.fillStyle(0x0d0b10, 0.88);
  g.fillRoundedRect(-w / 2, -24, w, 48, 14);
  g.lineStyle(2, C.gold, 0.8);
  g.strokeRoundedRect(-w / 2, -24, w, 48, 14);
  c.add([g, txt(scene, 0, 0, message, 17, { body: true, wrap: w - 24 })]);
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, y: y - 10, duration: 180 });
  scene.tweens.add({ targets: c, alpha: 0, delay: 1600, duration: 300, onComplete: () => c.destroy() });
}

/** Iconos de recursos dibujados con formas simples. */
const ICON_TEX: Record<string, string> = { gold: 'ic_oro', essence: 'ic_esencia', key: 'ic_llave' };

export function resourceIcon(scene: Phaser.Scene, kind: 'gold' | 'essence' | 'key' | 'xp' | 'trophy', x: number, y: number, s = 1): Phaser.GameObjects.Graphics | Phaser.GameObjects.Image {
  const tk = ICON_TEX[kind];
  if (tk && scene.textures.exists(tk)) {
    const im = scene.add.image(x, y, tk);
    im.setScale((28 * s) / Math.max(im.width, im.height));
    return im;
  }
  const g = scene.add.graphics({ x, y });
  if (kind === 'gold') {
    g.fillStyle(0x8a5a0a, 1).fillCircle(1 * s, 2 * s, 12 * s);
    g.fillStyle(0xf6c445, 1).fillCircle(0, 0, 12 * s);
    g.fillStyle(0xffe08a, 1).fillCircle(-2 * s, -2 * s, 7 * s);
    g.lineStyle(2 * s, 0xb47a12, 1).strokeCircle(0, 0, 8 * s);
  } else if (kind === 'essence') {
    g.fillStyle(0x5a1d8f, 1);
    g.fillTriangle(0, -15 * s, -9 * s, 1 * s, 9 * s, 1 * s);
    g.fillCircle(0, 4 * s, 10 * s);
    g.fillStyle(0xb46cf2, 1);
    g.fillTriangle(0, -12 * s, -7 * s, 1 * s, 7 * s, 1 * s);
    g.fillCircle(0, 4 * s, 8 * s);
    g.fillStyle(0xffffff, 0.6).fillCircle(-3 * s, 1 * s, 2.5 * s);
  } else if (kind === 'key') {
    g.lineStyle(4 * s, 0x2a6fb0, 1).strokeCircle(-6 * s, -4 * s, 6 * s);
    g.lineStyle(4 * s, 0x6ab8f0, 1).strokeCircle(-6 * s, -4 * s, 5 * s);
    g.fillStyle(0x6ab8f0, 1).fillRect(-1 * s, -3 * s, 15 * s, 4 * s).fillRect(9 * s, 0, 3 * s, 6 * s).fillRect(4 * s, 0, 3 * s, 4 * s);
  } else if (kind === 'trophy') {
    g.fillStyle(0xf6c445, 1).fillRect(-8 * s, -10 * s, 16 * s, 10 * s).fillTriangle(-8 * s, 0, 8 * s, 0, 0, 7 * s);
    g.fillRect(-2 * s, 5 * s, 4 * s, 5 * s).fillRect(-7 * s, 9 * s, 14 * s, 4 * s);
  } else {
    g.fillStyle(0x3b3247, 1).fillCircle(0, 0, 12 * s);
    g.lineStyle(2 * s, 0xf4c04e, 1).strokeCircle(0, 0, 12 * s);
  }
  return g;
}

export function shortNum(n: number): string {
  return n.toLocaleString('es-CL');
}

/** Retrato vectorial de la arquera encapuchada (nítido a cualquier tamaño). */
export function heroBadge(scene: Phaser.Scene, x: number, y: number, s = 1): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0x1e4a28, 1).fillTriangle(-4 * s, -20 * s, 14 * s, -24 * s, 10 * s, -8 * s);
  g.fillStyle(0x2f6e3c, 1).fillCircle(0, 0, 20 * s);
  g.fillStyle(0x285f34, 1).fillTriangle(-20 * s, 4 * s, 20 * s, 4 * s, 0, 24 * s);
  g.fillStyle(0x1a2a1a, 1).fillEllipse(0, 3 * s, 26 * s, 28 * s);
  g.fillStyle(0xf0c8a8, 1).fillEllipse(0, 6 * s, 20 * s, 22 * s);
  g.fillStyle(0x3a2416, 1).fillEllipse(0, -3 * s, 22 * s, 8 * s);
  g.fillStyle(0x2a1a12, 1).fillCircle(-4 * s, 6 * s, 1.8 * s).fillCircle(4 * s, 6 * s, 1.8 * s);
  g.lineStyle(1.5 * s, 0x8a3424, 1).beginPath().arc(0, 10 * s, 3 * s, 0.3, Math.PI - 0.3).strokePath();
  g.lineStyle(2 * s, 0x12301a, 1).strokeCircle(0, 0, 20 * s);
  return g;
}

/** Ícono de la Torre del Caos: torre oscura con rayos sobre cielo morado. */
export function towerIcon(scene: Phaser.Scene, x: number, y: number, s = 1): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0x2a1648, 1).fillCircle(0, 0, 32 * s);
  g.fillStyle(0x4b2378, 0.8).fillCircle(-8 * s, -10 * s, 20 * s);
  g.fillStyle(0x1c1626, 1).fillRect(-10 * s, -14 * s, 20 * s, 42 * s);
  g.fillRect(-14 * s, -22 * s, 28 * s, 10 * s);
  for (const cx of [-14, -4, 6]) g.fillRect(cx * s, -27 * s, 7 * s, 6 * s);
  g.fillStyle(0xc77dff, 1).fillRect(-3 * s, -8 * s, 6 * s, 8 * s).fillRect(-3 * s, 8 * s, 6 * s, 7 * s);
  g.fillStyle(0xc77dff, 0.35).fillCircle(0, -4 * s, 9 * s);
  g.lineStyle(2.5 * s, 0xffe08a, 1).beginPath();
  g.moveTo(18 * s, -26 * s).lineTo(12 * s, -12 * s).lineTo(19 * s, -12 * s).lineTo(13 * s, 2 * s).strokePath();
  g.lineStyle(2 * s, 0xd8b0ff, 1).beginPath();
  g.moveTo(-20 * s, -24 * s).lineTo(-16 * s, -14 * s).lineTo(-22 * s, -12 * s).lineTo(-18 * s, -2 * s).strokePath();
  return g;
}

/** Cofre vectorial con remaches dorados; glow=true añade un resplandor detrás. */
export function chestIcon(scene: Phaser.Scene, x: number, y: number, s = 1, glow = false): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  if (glow) {
    g.fillStyle(0xffd060, 0.18).fillCircle(0, -4 * s, 52 * s);
    g.fillStyle(0xffe08a, 0.25).fillCircle(0, -6 * s, 34 * s);
  }
  g.fillStyle(0x000000, 0.35).fillEllipse(2 * s, 30 * s, 92 * s, 14 * s);
  // cuerpo
  g.fillStyle(0x4b2378, 1).fillRoundedRect(-42 * s, -4 * s, 84 * s, 34 * s, 4 * s);
  g.fillStyle(0x6a34a0, 1).fillRect(-36 * s, 2 * s, 72 * s, 10 * s);
  // tapa
  g.fillStyle(0x3a1a5c, 1).fillRoundedRect(-44 * s, -30 * s, 88 * s, 28 * s, { tl: 18 * s, tr: 18 * s, bl: 2 * s, br: 2 * s });
  g.fillStyle(0x5a2a8a, 1).fillRoundedRect(-38 * s, -26 * s, 76 * s, 12 * s, { tl: 12 * s, tr: 12 * s, bl: 0, br: 0 });
  // herrajes
  g.fillStyle(0xd9a640, 1);
  for (const bx of [-44, -10, 28]) g.fillRect(bx * s, -30 * s, 6 * s, 60 * s);
  g.fillRect(-44 * s, -6 * s, 88 * s, 5 * s);
  g.fillRect(-44 * s, 26 * s, 88 * s, 4 * s);
  g.fillStyle(0xffe08a, 1).fillRoundedRect(-8 * s, -10 * s, 16 * s, 18 * s, 3 * s);
  g.fillStyle(0x3a1a5c, 1).fillCircle(0, -2 * s, 3 * s).fillRect(-1.2 * s, -2 * s, 2.4 * s, 6 * s);
  g.fillStyle(0xffffff, 0.8);
  for (const [px, py] of [[-41, -24], [-41, 22], [41, -24], [41, 22]]) g.fillCircle(px * s, py * s, 1.8 * s);
  g.lineStyle(2 * s, 0x1c0e2a, 1).strokeRoundedRect(-44 * s, -30 * s, 88 * s, 60 * s, 6 * s);
  return g;
}
