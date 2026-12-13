import Phaser from 'phaser';
import { button, panel, txt } from './theme';

/** Ventana modal con fondo oscurecido, título y botón de cierre. */
export type Modal = Phaser.GameObjects.Container & { close: () => void };

export function modal(scene: Phaser.Scene, title: string, y: number, h: number, onClose?: () => void): Modal {
  const c = scene.add.container(0, 0).setDepth(200) as Modal;
  const dim = scene.add.rectangle(270, 480, 540, 960, 0x000000, 0.62).setInteractive();
  c.add(dim);
  c.add(panel(scene, 24, y, 492, h, 0x241d2c, 0xc98d28));
  // Cinta del título
  const ribbon = scene.add.graphics();
  ribbon.fillStyle(0x6b3d08, 1).fillRoundedRect(130, y - 26, 280, 52, 14);
  ribbon.fillStyle(0xe38a1c, 1).fillRoundedRect(134, y - 23, 272, 44, 12);
  ribbon.fillStyle(0xffd766, 1).fillRoundedRect(134, y - 23, 272, 24, { tl: 12, tr: 12, bl: 4, br: 4 });
  c.add(ribbon);
  c.add(txt(scene, 270, y - 1, title, 22, { color: '#fff8e6', stroke: '#6b3d08' }));
  const close = () => {
    c.destroy();
    onClose?.();
  };
  c.add(button(scene, 482, y + 6, 44, 44, 'X', close, 'dark', 18));
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: 160 });
  c.close = close;
  return c;
}
