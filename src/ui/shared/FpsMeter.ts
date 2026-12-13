import type Phaser from 'phaser';
import { settings } from '../../meta/settings/Settings';
import { DPR } from './hidpi';

// Medidor de FPS sobre el juego (se activa en Ajustes). Es un elemento HTML aparte, así no pesa en el lienzo.
// También lleva el promedio de FPS de la partida en curso para el registro.
class FpsMeterImpl {
  private el: HTMLDivElement | null = null;
  private game: Phaser.Game | null = null;
  private sum = 0;
  private samples = 0;

  attach(game: Phaser.Game): void {
    this.game = game;
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:6px;top:6px;z-index:50;padding:3px 7px;border-radius:6px;background:rgba(0,0,0,.65);color:#9be38f;font:12px/1.3 monospace;pointer-events:none;white-space:pre';
    document.body.appendChild(el);
    this.el = el;
    const apply = () => { el.style.display = settings.get().fps ? 'block' : 'none'; };
    apply();
    settings.onChange(apply);
    window.setInterval(() => this.tick(), 500);
  }

  /** Reinicia el promedio al empezar una partida. */
  resetAverage(): void {
    this.sum = 0;
    this.samples = 0;
  }

  average(): number {
    return this.samples ? Math.round(this.sum / this.samples) : 0;
  }

  private tick(): void {
    if (!this.game || !this.el) return;
    const fps = this.game.loop.actualFps;
    this.sum += fps;
    this.samples++;
    if (!settings.get().fps) return;
    const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    const memText = mem ? ` · ${Math.round(mem.usedJSHeapSize / 1048576)} MB` : '';
    const scene = this.game.scene.getScenes(true)[0]?.scene.key ?? '';
    this.el.textContent = `${Math.round(fps)} FPS · ${DPR}x${memText}\n${scene}`;
  }
}

export const fpsMeter = new FpsMeterImpl();
