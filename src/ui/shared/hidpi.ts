import Phaser from 'phaser';

// El juego se diseña en 540 x 960 unidades, pero el lienzo se dibuja a la densidad real de la
// pantalla (hasta 2x) para que textos, bordes y botones salgan nítidos en el teléfono.
export const DPR = Math.min(2, Math.max(1, Math.round((window.devicePixelRatio || 1) * 4) / 4));
/** Densidad de las vistas 3D: más baja que la de la interfaz para no agotar la memoria del teléfono. */
export const DPR_3D = Math.min(1.5, window.devicePixelRatio || 1);

/** Ajusta la cámara de la escena para que 1 unidad de diseño = DPR píxeles reales. */
export function hiDpi(scene: Phaser.Scene): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(DPR);
}

/** Puntero convertido a unidades de diseño. */
export interface DesignPointer { id: number; x: number; y: number }
export function designPointer(p: { id: number; x: number; y: number }): DesignPointer {
  return { id: p.id, x: p.x / DPR, y: p.y / DPR };
}
