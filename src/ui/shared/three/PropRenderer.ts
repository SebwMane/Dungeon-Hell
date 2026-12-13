import Phaser from 'phaser';
import * as THREE from 'three';
import { modelLibrary, type ModelInstance } from './ModelLibrary';

// Objetos 3D del lobby (cofre, torre, tienda...). Un solo renderizador Three fuera de pantalla dibuja
// cada objeto en su propio lienzo, que Phaser usa como una imagen más: así el orden de capas, los
// tweens y las ventanas modales siguen igual que con las imágenes 2D. Si no hay modelo, se usa la 2D.

const SIZE = 256;

let shared: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;

function three() {
  if (shared) return shared;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x2a1a10, 1.4));
  const key = new THREE.DirectionalLight(0xffd59a, 2.2);
  key.position.set(1.5, 2.5, 2);
  const rim = new THREE.DirectionalLight(0x8fb8ff, 1.1);
  rim.position.set(-2, 1.2, -1.5);
  scene.add(key, rim);
  // El modelo se normaliza a 1 de alto con la base en y=0; la cámara lo encuadra con algo de aire.
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0.95, 2.6);
  camera.lookAt(0, 0.5, 0);
  shared = { renderer, scene, camera };
  return shared;
}

interface Live { model: ModelInstance; tex: Phaser.Textures.CanvasTexture; spin: number }

let counter = 0;

/** Lleva los objetos 3D de una escena de Phaser. Se limpia solo al cerrar la escena. */
export class LobbyProps {
  private live: Live[] = [];
  private last = 0;

  constructor(private readonly scene: Phaser.Scene) {
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.dispose());
  }

  /**
   * Imagen del objeto `prop` en 3D, del tamaño `size` (lado mayor, en px de la vista).
   * Sin modelo, devuelve la imagen 2D `fallback` del mismo tamaño.
   * `spin` es la velocidad de giro lento en radianes por segundo (0 = quieto, solo su animación).
   */
  image(prop: string, fallback: string, x: number, y: number, size: number, spin = 0.35): Phaser.GameObjects.Image {
    const model = modelLibrary.prop(prop, 1);
    if (!model) {
      const im = this.scene.add.image(x, y, fallback);
      return im.setScale(size / Math.max(im.width, im.height));
    }
    const key = `prop3d_${prop}_${counter++}`;
    const tex = this.scene.textures.createCanvas(key, SIZE, SIZE)!;
    model.play('idle');
    const live: Live = { model, tex, spin };
    this.live.push(live);
    this.draw(live, 0);
    const im = this.scene.add.image(x, y, key).setDisplaySize(size, size);
    im.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.live = this.live.filter((l) => l !== live);
      model.dispose();
      if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    });
    return im;
  }

  private tick(time: number): void {
    const dt = this.last ? Math.min(0.05, (time - this.last) / 1000) : 0.016;
    this.last = time;
    for (const l of this.live) this.draw(l, dt);
  }

  private draw(l: Live, dt: number): void {
    const { renderer, scene, camera } = three();
    l.model.update(dt);
    l.model.root.rotation.y += l.spin * dt;
    scene.add(l.model.root);
    renderer.render(scene, camera);
    scene.remove(l.model.root);
    const ctx = l.tex.getContext();
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(renderer.domElement, 0, 0);
    l.tex.refresh();
  }

  private dispose(): void {
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this);
    for (const l of this.live) l.model.dispose();
    this.live = [];
  }
}
