import * as THREE from 'three';
import { DPR_3D } from '../../shared/hidpi';
import { modelLibrary, type ModelInstance } from '../../shared/three/ModelLibrary';
import { CARDS } from '../../../data/cards';
import { BOUNDS, VIEW } from '../../../data/layout';
import type { LevelDef } from '../../../data/levels';
import type { World } from '../../../simulation/World';
import type { Ally, Boss, Enemy } from '../../../simulation/types';
import { blobTexture, brickTexture, doorTexture, floorTexture, glowTexture, grateTexture, lavaTexture, stoneTexture } from './textures';

// Vista 2.5D del nivel: escenario 3D con luces y sombras, personajes como figuras 2D de pie,
// y una cámara que sigue al héroe por el nivel. Solo traduce el estado de la simulación.

const ZS = 1.4; // estiramiento de profundidad para que el pasillo llene la pantalla vertical
export const toX = (sx: number) => (sx - 270) / 10;
export const toZ = (sy: number) => (sy / 10) * ZS;
const CAM_OFFSET = new THREE.Vector3(0, 148, 115);
const WIDTH = (BOUNDS.right - BOUNDS.left) / 10;

// Alto (en unidades del mundo) de cada figura recortada.
const HEIGHTS: Record<string, number> = {
  hero: 8.8, morak: 16, forjador: 16, escudero: 8.5, ariete: 6.5, totem: 4.2, golem_hielo: 10,
  rata: 6.4, encapuchado: 7.2, bruto: 8, sabueso: 5.6, engendro: 5, piromante: 7.4, ballestero: 7.4,
};
// Figuras con una imagen por dirección (assets/dir_<clave>_<0..4>.png): abajo, abajo-derecha,
// derecha, arriba-derecha, arriba. Las direcciones hacia la izquierda se dibujan espejadas.
const DIRECTIONAL = ['hero', 'rata'];
// Animaciones cuadro a cuadro (assets/anim_<clave>_<nombre>_<n>.png), por dirección. Donde no hay,
// la figura usa la animación por código sobre su imagen fija.
/** faceLeft: los cuadros miran hacia la izquierda (se espejan al revés que las imágenes de dirección) */
interface FrameAnim { dir: number; frames: number; fps: number; faceLeft?: boolean }
const FRAME_ANIMS: Record<string, { walk?: FrameAnim; shoot?: FrameAnim }> = {
  hero: { walk: { dir: 4, frames: 8, fps: 12 }, shoot: { dir: 4, frames: 7, fps: 14, faceLeft: true } },
};
const ALLY_TEX: Record<string, string> = { escudero: 'escudero', ariete: 'ariete', totem: 'totem', golem: 'golem_hielo' };

export interface PreviewInfo { cardId: string; x: number; y: number; ok: boolean }

interface Figure {
  key: string; sprite: THREE.Sprite; shadow: THREE.Mesh; mat: THREE.SpriteMaterial; extra?: THREE.Object3D; seen: boolean; born: number;
  /** Modelo 3D animado (Meshy u otro), si existe para esta figura; la figura 2D queda oculta. */
  model?: ModelInstance; lastX?: number; lastZ?: number; yaw?: number;
  /** Animación 2D por código: dirección (0..4), espejo, fase de paso y temporizadores. */
  dir?: number; flip?: boolean; ang?: number; anim?: string; animT?: number; step?: number; atkT?: number; hitT?: number; wasHit?: boolean; seed?: number;
  /** Simulación: posición, radio y color de la muerte, para disolver la figura al desaparecer. */
  simX?: number; simY?: number; simR?: number;
}
interface Ghost { s: THREE.Sprite; t: number; dur: number; h: number }
const MAX_PARTICLES = 240;
interface Particle { s: THREE.Sprite; vx: number; vy: number; vz: number; life: number; max: number; grav: number }
interface RingFx { m: THREE.Mesh; r: number; t: number; dur: number }

export class BattleView3D {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private focus = 0;
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private textures: Record<string, THREE.Texture> = {};
  private figures = new Map<number, Figure>();
  private hero!: Figure;
  private heroRing!: THREE.Mesh;
  private arrows: THREE.Mesh[] = [];
  private bolts: THREE.Sprite[] = [];
  private dirTextures: Record<string, THREE.Texture[]> = {};
  private animTextures: Record<string, THREE.Texture[]> = {};
  private ghosts: Ghost[] = [];
  private particles: Particle[] = [];
  private rings: RingFx[] = [];
  private hazardMeshes: { kind: string; mesh: THREE.Object3D; mat?: THREE.Material; spikes?: THREE.InstancedMesh; base?: THREE.Vector3[]; level: number }[] = [];
  private gates: (THREE.Group | null)[] = [];
  private lavaTex: THREE.Texture | null = null;
  private telegraph!: THREE.Mesh;
  private preview!: { ring: THREE.Mesh; fill: THREE.Mesh; rect: THREE.Mesh };
  private areaMeshes = new Map<number, THREE.Object3D>();
  private torches: { flame: THREE.Sprite; phase: number }[] = [];
  private followLights: THREE.PointLight[] = [];
  private shakeTime = 0;
  private shakeAmp = 0;
  private lastT = 0;
  private frameDt = 0.016;
  private dummy = new THREE.Object3D();

  static create(level: LevelDef): BattleView3D | null {
    try {
      const probe = document.createElement('canvas');
      if (!probe.getContext('webgl2') && !probe.getContext('webgl')) return null;
      return new BattleView3D(level);
    } catch (e) {
      console.warn('Vista 3D no disponible', e);
      return null;
    }
  }

  private constructor(private readonly level: LevelDef) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(DPR_3D);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const lava = level.theme === 'lava';
    this.renderer.setClearColor(lava ? 0x120808 : 0x0d0b10, 1);
    this.canvas = this.renderer.domElement;
    Object.assign(this.canvas.style, { position: 'fixed', zIndex: '0', pointerEvents: 'none', left: '0', top: '0' });
    document.body.appendChild(this.canvas);

    this.camera = new THREE.PerspectiveCamera(32, VIEW.w / VIEW.h, 1, 700);
    this.focus = this.clampFocus(level.start.y - 140);
    this.placeCamera(0, 0);
    this.scene.fog = new THREE.Fog(lava ? 0x1a0a06 : 0x0d0b10, 215, 340);

    this.loadTextures();
    this.buildLights();
    this.buildLevel();
    this.buildDynamic();
  }

  // ---------- Construcción ----------

  private loadTextures(): void {
    const loader = new THREE.TextureLoader();
    for (const k of Object.keys(HEIGHTS)) {
      const t = loader.load(`assets/cut_${k}.png`);
      t.colorSpace = THREE.SRGBColorSpace;
      this.textures[k] = t;
    }
    for (const [k, anims] of Object.entries(FRAME_ANIMS)) {
      for (const [name, a] of Object.entries(anims)) {
        if (!a || !a.frames) continue;
        this.animTextures[`${k}_${name}`] = Array.from({ length: a.frames }, (_, i) => {
          const t = loader.load(`assets/anim_${k}_${name}_${i}.png`);
          t.colorSpace = THREE.SRGBColorSpace;
          return t;
        });
      }
    }
    for (const k of DIRECTIONAL) {
      this.dirTextures[k] = [0, 1, 2, 3, 4].map((i) => {
        const t = loader.load(`assets/dir_${k}_${i}.png`);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      });
    }
    this.textures.glow = glowTexture();
    this.textures.blob = blobTexture();
  }

  private buildLights(): void {
    const lava = this.level.theme === 'lava';
    this.scene.add(new THREE.AmbientLight(lava ? 0xa08070 : 0x8a82a8, 2.4));
    this.scene.add(new THREE.HemisphereLight(lava ? 0xffa070 : 0x9a90c0, 0x201820, 1.1));
    const key = new THREE.DirectionalLight(lava ? 0xffc8a0 : 0xc8c0ff, 2.3);
    key.position.set(-35, 90, 30);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera;
    sc.left = -40; sc.right = 40; sc.top = 70; sc.bottom = -70; sc.near = 10; sc.far = 220;
    key.shadow.bias = -0.0015;
    this.scene.add(key, key.target);
    this.followLights.push(key as unknown as THREE.PointLight);
    // Dos luces cálidas de antorcha que acompañan a la cámara
    if (!lava) {
      for (let k = 0; k < 2; k++) {
        const l = new THREE.PointLight(0xff9a3a, 90, 46, 1.4);
        this.scene.add(l);
        this.followLights.push(l);
      }
    }
  }

  private buildLevel(): void {
    const L = this.level.length;
    const depth = toZ(L);
    const lava = this.level.theme === 'lava';
    // Suelo de baldosas repetidas
    const ft = floorTexture(this.level.theme);
    ft.repeat.set(WIDTH / 9.2, depth / 12.88);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, depth), new THREE.MeshLambertMaterial({ map: ft }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, depth / 2);
    floor.receiveShadow = true;
    this.scene.add(floor);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(160, depth + 200), new THREE.MeshLambertMaterial({ color: lava ? 0x1a0c08 : 0x15121a }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(0, -0.05, depth / 2 + 40);
    this.scene.add(outer);

    // Muros laterales a lo largo de todo el nivel
    const brick = brickTexture();
    for (const side of [-1, 1]) {
      const t = brick.clone();
      t.repeat.set((depth + 20) / 10, 1);
      t.needsUpdate = true;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 9, depth + 20), new THREE.MeshLambertMaterial({ map: t, color: lava ? 0xb08878 : 0xffffff }));
      wall.position.set(side * (WIDTH / 2 + 2), 4.5, depth / 2 + 6);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.scene.add(wall);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(5, 1, depth + 20), new THREE.MeshLambertMaterial({ color: lava ? 0x3a2a26 : 0x4a4352 }));
      cap.position.set(side * (WIDTH / 2 + 2), 9.5, wall.position.z);
      this.scene.add(cap);
    }
    // Muro del fondo con la puerta del jefe
    const back = brick.clone();
    back.repeat.set(5, 1.4);
    back.needsUpdate = true;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(WIDTH + 8, 14, 3), new THREE.MeshLambertMaterial({ map: back }));
    backWall.position.set(0, 7, -1.5);
    this.scene.add(backWall);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(16, 13), new THREE.MeshBasicMaterial({ map: doorTexture(), transparent: true }));
    door.position.set(0, 6.5, 0.05);
    this.scene.add(door);

    // Muros bajos y pilares
    const stone = stoneTexture();
    for (const s of this.level.solids) {
      const height = s.tall ? 8 : 2.4;
      const m = new THREE.Mesh(new THREE.BoxGeometry(s.w / 10 + (s.tall ? 0 : 0.4), height, (s.h / 10) * ZS), new THREE.MeshLambertMaterial({ map: stone, color: s.tall ? 0xd8d0e0 : 0xb8b0c4 }));
      m.position.set(toX(s.x + s.w / 2), height / 2, toZ(s.y + s.h / 2));
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // Trampas del terreno
    for (const hz of this.level.hazards) {
      const cx = toX(hz.x + hz.w / 2), cz = toZ(hz.y + hz.h / 2), w = hz.w / 10, d = (hz.h / 10) * ZS;
      if (hz.kind === 'lava') {
        if (!this.lavaTex) this.lavaTex = lavaTexture();
        const t = this.lavaTex.clone();
        t.repeat.set(w / 8, d / 8);
        t.needsUpdate = true;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t }));
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(cx, 0.06, cz);
        this.scene.add(mesh);
        const rim = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, d + 2), new THREE.MeshBasicMaterial({ map: this.textures.glow, color: 0xff6a20, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
        rim.rotation.x = -Math.PI / 2;
        rim.position.set(cx, 0.08, cz);
        this.scene.add(rim);
        const light = new THREE.PointLight(0xff6a2a, 70, 40, 1.3);
        light.position.set(cx, 4, cz);
        this.scene.add(light);
        this.hazardMeshes.push({ kind: 'lava', mesh, mat: mesh.material, level: 1 });
      } else if (hz.kind === 'water') {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ color: 0x2a6fb0, transparent: true, opacity: 0.65 }));
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(cx, 0.06, cz);
        this.scene.add(mesh);
        this.hazardMeshes.push({ kind: 'water', mesh, level: 1 });
      } else if (hz.kind === 'grate') {
        const t = grateTexture();
        t.repeat.set(w / 3, d / 3);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        const mat = new THREE.MeshLambertMaterial({ map: t, emissive: new THREE.Color(0, 0, 0) });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(cx, 0.05, cz);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.hazardMeshes.push({ kind: 'grate', mesh, mat, level: 0 });
      } else {
        const base: THREE.Vector3[] = [];
        for (let x = hz.x + 10; x < hz.x + hz.w - 6; x += 18) for (let y = hz.y + 10; y < hz.y + hz.h; y += 16) base.push(new THREE.Vector3(toX(x), 0, toZ(y)));
        const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.45, 1.6, 6), new THREE.MeshLambertMaterial({ color: 0xd9d4dc }), base.length);
        spikes.castShadow = true;
        this.scene.add(spikes);
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ color: 0x2b2530 }));
        plate.rotation.x = -Math.PI / 2;
        plate.position.set(cx, 0.03, cz);
        this.scene.add(plate);
        this.hazardMeshes.push({ kind: 'spikes', mesh: plate, spikes, base, level: 0 });
      }
    }

    // Portones de cada zona
    for (const z of this.level.zones) {
      if (!z.gate) { this.gates.push(null); continue; }
      const g = new THREE.Group();
      const barMat = new THREE.MeshLambertMaterial({ color: 0x4a4450 });
      for (let x = z.gate.x + 8; x < z.gate.x + z.gate.w; x += 16) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8, 0.5), barMat);
        bar.position.set(toX(x), 4, 0);
        bar.castShadow = true;
        g.add(bar);
      }
      for (const y of [1.5, 5, 8]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(WIDTH, 0.5, 0.6), barMat);
        beam.position.set(0, y, 0);
        g.add(beam);
      }
      g.position.set(0, 0, toZ(z.gate.y + z.gate.h / 2));
      this.scene.add(g);
      this.gates.push(g);
    }

    // Antorchas sin luz propia (las luces siguen a la cámara)
    const flameMat = new THREE.SpriteMaterial({ map: this.textures.glow, color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    let i = 0;
    for (let sy = 150; sy < L; sy += 260) {
      for (const side of [-1, 1]) {
        const x = side * (WIDTH / 2 + 0.2), z = toZ(sy);
        const holder = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 0.6), new THREE.MeshLambertMaterial({ color: 0x5b3a1a }));
        holder.position.set(x, 5.2, z);
        this.scene.add(holder);
        const flame = new THREE.Sprite(flameMat.clone());
        flame.position.set(x - side * 0.2, 6.6, z);
        flame.scale.set(3.4, 4.4, 1);
        this.scene.add(flame);
        this.torches.push({ flame, phase: i++ * 1.7 });
      }
    }
  }

  private buildDynamic(): void {
    this.heroRing = this.flatRing(0xffc94a, 0.82, 1);
    this.scene.add(this.heroRing);
    this.telegraph = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.addMat(0xff2a2a, 0.2));
    this.telegraph.rotation.x = -Math.PI / 2;
    this.telegraph.visible = false;
    this.scene.add(this.telegraph);
    const ring = this.flatRing(0xffe08a, 0.9, 1);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 48), this.addMat(0xffe08a, 0.14));
    fill.rotation.x = -Math.PI / 2;
    const rect = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.addMat(0x7fe3ff, 0.18));
    rect.rotation.x = -Math.PI / 2;
    for (const m of [ring, fill, rect]) { m.visible = false; this.scene.add(m); }
    this.preview = { ring, fill, rect };
    this.hero = this.makeFigure('hero');
  }

  private addMat(color: number, opacity: number): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  }

  private flatRing(color: number, inner: number, opacity: number): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 56), this.addMat(color, opacity));
    m.rotation.x = -Math.PI / 2;
    return m;
  }

  private makeFigure(key: string): Figure {
    const mat = new THREE.SpriteMaterial({ map: this.textures[key], transparent: true, alphaTest: 0.25 });
    const sprite = new THREE.Sprite(mat);
    sprite.center.set(0.5, 0.03);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.textures.blob, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.05;
    this.scene.add(sprite, shadow);
    const model = modelLibrary.character(key, HEIGHTS[key] ?? 6) ?? undefined;
    if (model) {
      sprite.visible = false;
      model.play('idle');
      this.scene.add(model.root);
    }
    return { key, sprite, shadow, mat, seen: true, born: this.lastT, model, seed: Math.random() * 10 };
  }

  // ---------- Cámara y conversión ----------

  private clampFocus(y: number): number {
    return Math.max(380, Math.min(this.level.length - 240, y));
  }

  private placeCamera(sx: number, sy: number): void {
    const look = new THREE.Vector3(0, 0, toZ(this.focus));
    this.camera.position.copy(look).add(CAM_OFFSET);
    this.camera.position.x += sx;
    this.camera.position.y += sy;
    this.camera.lookAt(look);
    this.camera.updateMatrixWorld();
  }

  screenToSim(px: number, py: number): { x: number; y: number } | null {
    const ndc = new THREE.Vector2((px / VIEW.w) * 2 - 1, -((py / VIEW.h) * 2 - 1));
    this.ray.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.ground, hit)) return null;
    return { x: hit.x * 10 + 270, y: (hit.z / ZS) * 10 };
  }

  simToScreen(sx: number, sy: number, height = 0): { x: number; y: number } {
    const v = new THREE.Vector3(toX(sx), height, toZ(sy)).project(this.camera);
    return { x: ((v.x + 1) / 2) * VIEW.w, y: ((1 - v.y) / 2) * VIEW.h };
  }

  /** Altura para barras y nombres sobre la figura (compensa la inclinación de la cámara). */
  figureTop(key: string): number {
    return (HEIGHTS[key] ?? 6) * 1.25;
  }

  // ---------- Efectos ----------

  burst(sx: number, sy: number, color: number, n: number, spreadPx: number, height = 2): void {
    n = Math.min(n, MAX_PARTICLES - this.particles.length); // tope para no saturar teléfonos
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textures.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      const size = 0.8 + Math.random() * 1.2;
      s.scale.set(size, size, 1);
      s.position.set(toX(sx), height, toZ(sy));
      const a = Math.random() * Math.PI * 2;
      const sp = (spreadPx / 10) * (1.2 + Math.random() * 1.6);
      this.scene.add(s);
      this.particles.push({ s, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * ZS, vy: 3 + Math.random() * 7, life: 0, max: 0.45 + Math.random() * 0.3, grav: 22 });
    }
  }

  /** Estela corta detrás de un enemigo que sale disparado por un empujón. */
  trail(sx: number, sy: number, color: number): void {
    if (this.particles.length >= MAX_PARTICLES) return;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textures.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 }));
    const size = 1.1 + Math.random() * 0.6;
    s.scale.set(size, size, 1);
    s.position.set(toX(sx), 0.8 + Math.random(), toZ(sy));
    this.scene.add(s);
    this.particles.push({ s, vx: 0, vz: 0, vy: 0.5, life: 0, max: 0.28, grav: 0 });
  }

  ring(sx: number, sy: number, radiusPx: number, color: number): void {
    const m = this.flatRing(color, 0.82, 1);
    m.position.set(toX(sx), 0.12, toZ(sy));
    this.scene.add(m);
    this.rings.push({ m, r: radiusPx / 10, t: 0, dur: 0.45 });
  }

  shake(amp: number, dur: number): void {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  // ---------- Cuadro ----------

  syncRect(r: DOMRect): void {
    const c = this.canvas;
    const w = Math.round(r.width), h = Math.round(r.height);
    if (c.style.left !== `${r.left}px`) c.style.left = `${r.left}px`;
    if (c.style.top !== `${r.top}px`) c.style.top = `${r.top}px`;
    const size = this.renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) this.renderer.setSize(w, h, true);
  }

  render(w: World, t: number, preview: PreviewInfo | null): void {
    const dt = Math.min(0.05, this.lastT ? t - this.lastT : 0.016);
    this.lastT = t;
    this.frameDt = dt;
    const h = w.hero;

    // Cámara: sigue al héroe con suavidad; en el jefe mira la arena
    const target = this.clampFocus((w.phase === 'boss' || w.phase === 'bossIntro') && w.boss ? Math.min(h.y - 140, w.level.boss.arenaBottom - 150) : h.y - 140);
    this.focus += (target - this.focus) * Math.min(1, dt * 4);
    let sx = 0, sy = 0;
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const a = this.shakeAmp * Math.max(0, this.shakeTime) * 6;
      sx = (Math.random() - 0.5) * a;
      sy = (Math.random() - 0.5) * a;
      if (this.shakeTime <= 0) this.shakeAmp = 0;
    }
    this.placeCamera(sx, sy);
    const key = this.followLights[0] as unknown as THREE.DirectionalLight;
    key.position.set(-35, 90, toZ(this.focus) + 30);
    key.target.position.set(0, 0, toZ(this.focus));
    key.target.updateMatrixWorld();
    this.followLights.slice(1).forEach((l, i) => l.position.set((i ? 1 : -1) * (WIDTH / 2 - 1.5), 6.5, toZ(this.focus + (i ? 120 : -60))));

    // Héroe
    const hurt: [number, number, number] | null = h.hurtFlash > 0 ? [1.8, 0.55, 0.55] : h.inLava ? [1.6, 0.9, 0.6] : null;
    this.placeFigure(this.hero, h.x, h.y, h.r, hurt, 1);
    this.animate(this.hero, dt, { attacking: h.firing, hit: h.hurtFlash > 0, aim: h.firing ? h.aimAngle : undefined });
    const ramp = Math.min(1, h.stillTime / 2.5);
    const ringMat = this.heroRing.material as THREE.MeshBasicMaterial;
    this.heroRing.visible = h.firing;
    ringMat.color.setHex(h.imbueShots > 0 ? 0x7fd6ff : 0xffc94a);
    ringMat.opacity = 0.35 + ramp * 0.6;
    const rr = (h.r + 10) / 10 + Math.sin(t * 8) * 0.15 + ramp * 0.5;
    this.heroRing.scale.set(rr, rr * ZS, 1);
    this.heroRing.position.set(toX(h.x), 0.1, toZ(h.y));

    // Criaturas, esbirros y jefe
    for (const f of this.figures.values()) f.seen = false;
    for (const e of w.enemies) {
      const f = this.figure(e.id, e.def.token);
      this.placeFigure(f, e.x, e.y, e.r, this.tint(e, t), 1);
      this.animate(f, dt, { attacking: e.attacking, hit: e.flash > 0, faceX: h.x, faceY: h.y });
    }
    for (const a of w.allies) this.syncAlly(a, t);
    const b = w.boss;
    if (b && !b.dead) {
      const f = this.figure(b.id, b.def.token);
      this.placeFigure(f, b.x, b.y, b.r, b.state === 'recover' ? [0.7, 0.75, 1.6] : this.tint(b, t), 1);
      this.animate(f, dt, { attacking: b.state === 'charge' || b.state === 'telegraph', hit: b.flash > 0, faceX: h.x, faceY: h.y });
    }
    for (const [id, f] of this.figures) {
      if (!f.seen) {
        if (!f.model && f.sprite.visible && !f.extra) this.dissolve(f);
        this.scene.remove(f.sprite, f.shadow);
        f.mat.dispose();
        if (f.extra) this.scene.remove(f.extra);
        if (f.model) { this.scene.remove(f.model.root); f.model.dispose(); }
        this.figures.delete(id);
      }
    }

    // Embestida telegrafiada (columna desde el jefe hasta el fondo de la arena)
    if (b && !b.dead && (b.state === 'telegraph' || b.state === 'charge')) {
      const z0 = toZ(b.y), z1 = toZ(w.level.boss.arenaBottom);
      this.telegraph.visible = true;
      this.telegraph.scale.set((b.r * 2.4) / 10, Math.max(1, z1 - z0), 1);
      this.telegraph.position.set(toX(b.chargeX), 0.09, (z0 + z1) / 2);
      (this.telegraph.material as THREE.MeshBasicMaterial).opacity = b.state === 'charge' ? 0.38 : 0.12 + 0.16 * Math.abs(Math.sin(t * 9));
    } else this.telegraph.visible = false;

    this.syncHazards(w, dt, t);
    this.syncGates(w, dt);
    this.syncAreas(w, t, dt);
    this.syncProjectiles(w);
    this.updatePreview(preview, w);
    this.updateFx(dt, t);
    this.renderer.render(this.scene, this.camera);
  }

  private tint(b: Enemy | Boss, t: number): [number, number, number] | null {
    if (b.flash > 0) return [2.2, 2.2, 2.2];
    if (b.status.frozenT > 0) return [0.6, 0.95, 1.9];
    if (b.status.burnT > 0) { const k = 0.25 * Math.sin(t * 20); return [1.6 + k, 0.85, 0.55]; }
    if (b.status.slowT > 0) return [0.8, 0.95, 1.35];
    return null;
  }

  private syncAlly(a: Ally, t: number): void {
    if (a.type === 'muro' || a.type === 'trampa') {
      let f = this.figures.get(a.id);
      if (!f) {
        f = this.makeFigure('totem');
        f.sprite.visible = false;
        f.shadow.visible = false;
        f.extra = a.type === 'muro' ? this.makeWall(a.w) : this.makeTrap();
        this.scene.add(f.extra);
        this.figures.set(a.id, f);
      }
      f.seen = true;
      f.extra!.position.set(toX(a.x), 0, toZ(a.y));
      if (a.type === 'muro') {
        const k = Math.min(1, (this.lastT - f.born) / 0.25);
        f.extra!.scale.set(1, Math.max(0.05, k) * (a.life < 2 ? 0.5 + 0.5 * (a.life / 2) : 1), 1);
      } else {
        f.extra!.rotation.y = t * 0.8;
      }
      return;
    }
    const key = ALLY_TEX[a.type];
    const f = this.figure(a.id, key);
    const blink = (a.type === 'escudero' || a.type === 'golem') && a.life < 3 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 8)) : 1;
    this.placeFigure(f, a.x, a.y, a.r, a.flash > 0 ? [2, 2, 2] : null, blink);
    this.animate(f, this.frameDt, { attacking: false, hit: a.flash > 0 });
    if (a.type === 'totem') {
      f.sprite.position.y = 3 + Math.sin(t * 3) * 0.4;
      if (!f.extra) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 3.2, 8), new THREE.MeshLambertMaterial({ color: 0x8a5a2a }));
        base.castShadow = true;
        base.position.y = 1.6;
        const area = new THREE.Mesh(new THREE.CircleGeometry(CARDS.totem.stats.pullRadius / 10, 48), this.addMat(0x9d7cff, 0.1));
        area.rotation.x = -Math.PI / 2;
        area.scale.set(1, ZS, 1);
        area.position.y = 0.08;
        const g = new THREE.Group();
        g.add(base, area);
        this.scene.add(g);
        f.extra = g;
      }
      f.extra.position.set(toX(a.x), 0, toZ(a.y));
      ((f.extra.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.08 + 0.06 * Math.sin(t * 6);
    }
    if (a.type === 'ariete' && Math.random() < 0.6) this.burst(a.x, a.y + a.r, 0x7fe3ff, 1, 8, 1);
  }

  private makeWall(widthPx: number): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0xa8e4ff, emissive: new THREE.Color(0x1a4a70), transparent: true, opacity: 0.88 });
    const n = Math.max(4, Math.round(widthPx / 18));
    for (let i = 0; i < n; i++) {
      const h = 3.5 + Math.random() * 3.5;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.9 + Math.random() * 0.6, h, 5), mat);
      c.position.set(-widthPx / 20 + (i + 0.5) * (widthPx / 10 / n), h / 2, (Math.random() - 0.5) * 1.2);
      c.rotation.z = (Math.random() - 0.5) * 0.3;
      c.castShadow = true;
      g.add(c);
    }
    return g;
  }

  private makeTrap(): THREE.Group {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.35, 6, 18), new THREE.MeshLambertMaterial({ color: 0x5a3a2a, emissive: new THREE.Color(0x802000) }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.3;
    g.add(ring);
    const teeth = new THREE.MeshLambertMaterial({ color: 0xc8b0a0, emissive: new THREE.Color(0x601800) });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1, 4), teeth);
      c.position.set(Math.cos(a) * 1.8, 0.8, Math.sin(a) * 1.8);
      g.add(c);
    }
    const glow = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), this.addMat(0xff7a2a, 0.35));
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.1;
    g.add(glow);
    return g;
  }

  private syncHazards(w: World, dt: number, t: number): void {
    if (this.lavaTex) {
      // Todas las lavas comparten imagen; se mueven en conjunto
      for (const hm of this.hazardMeshes) {
        if (hm.kind !== 'lava') continue;
        const map = (hm.mat as THREE.MeshBasicMaterial).map!;
        map.offset.set(Math.sin(t * 0.2) * 0.1, (t * 0.04) % 1);
      }
    }
    this.hazardMeshes.forEach((hm, i) => {
      const on = w.hazardOn[i] ? 1 : 0;
      hm.level += (on - hm.level) * Math.min(1, dt * 14);
      if (hm.kind === 'spikes' && hm.spikes && hm.base) {
        const lift = -0.9 + hm.level * 1.7;
        hm.base.forEach((p, k) => {
          this.dummy.position.set(p.x, lift, p.z);
          this.dummy.updateMatrix();
          hm.spikes!.setMatrixAt(k, this.dummy.matrix);
        });
        hm.spikes.instanceMatrix.needsUpdate = true;
      } else if (hm.kind === 'grate') {
        (hm.mat as THREE.MeshLambertMaterial).emissive.setRGB(hm.level * 1.0, hm.level * 0.32, 0);
      }
    });
  }

  private syncGates(w: World, dt: number): void {
    this.gates.forEach((g, i) => {
      if (!g || !g.visible) return;
      if (w.gatesOpen[i]) {
        g.position.y += dt * 8;
        if (g.position.y > 10) g.visible = false;
      }
    });
  }

  private syncAreas(w: World, t: number, dt: number): void {
    const seen = new Set<number>();
    for (const ar of w.areas) {
      seen.add(ar.id);
      let m = this.areaMeshes.get(ar.id);
      if (!m) {
        if (ar.kind === 'rain') {
          m = new THREE.Mesh(new THREE.CircleGeometry(ar.r / 10, 40), this.addMat(0x7fd6ff, 0.16));
          m.rotation.x = -Math.PI / 2;
          m.scale.set(1, ZS, 1);
          m.position.set(toX(ar.x), 0.12, toZ(ar.y));
        } else {
          m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textures.glow, color: 0xff7a2a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
          m.scale.set(6, 6, 1);
          const mark = this.flatRing(0xff5a2a, 0.85, 0.7);
          mark.scale.set(ar.r / 10, (ar.r / 10) * ZS, 1);
          mark.position.set(toX(ar.x), 0.12, toZ(ar.y));
          this.scene.add(mark);
          m.userData.mark = mark;
        }
        this.scene.add(m);
        this.areaMeshes.set(ar.id, m);
      }
      if (ar.kind === 'rain') {
        // Granizo cayendo dentro del círculo
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * ar.r;
          const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textures.glow, color: 0xbfefff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
          s.scale.set(0.7, 1.6, 1);
          s.position.set(toX(ar.x + Math.cos(a) * d), 14, toZ(ar.y + Math.sin(a) * d));
          this.scene.add(s);
          this.particles.push({ s, vx: 0, vz: 0, vy: -40, life: 0, max: 0.33, grav: 0 });
        }
      } else if (!ar.done) {
        const k = ar.t / ar.dur;
        m.position.set(toX(ar.x) - 10 * (1 - k), 40 * (1 - k) + 1, toZ(ar.y));
      } else {
        m.visible = false;
        if (!m.userData.boom) {
          m.userData.boom = true;
          this.burst(ar.x, ar.y, 0xff8a3a, 26, ar.r);
          this.ring(ar.x, ar.y, ar.r, 0xffa04a);
          this.shake(1.6, 0.25);
        }
      }
    }
    void dt; void t;
    for (const [id, m] of this.areaMeshes) {
      if (seen.has(id)) continue;
      this.scene.remove(m);
      if (m.userData.mark) this.scene.remove(m.userData.mark as THREE.Object3D);
      this.areaMeshes.delete(id);
    }
  }

  private figure(id: number, key: string): Figure {
    let f = this.figures.get(id);
    if (!f) {
      f = this.makeFigure(key);
      f.born = this.lastT;
      this.figures.set(id, f);
    }
    f.seen = true;
    return f;
  }

  private placeFigure(f: Figure, sx: number, sy: number, r: number, tint: [number, number, number] | null, opacity: number): void {
    const x = toX(sx), z = toZ(sy);
    f.simX = sx; f.simY = sy; f.simR = r;
    f.sprite.position.set(x, 0, z);
    f.shadow.position.set(x, 0.05, z);
    const sr = (r / 10) * 2.6;
    f.shadow.scale.set(sr, sr * 0.75 * ZS, 1);
    if (tint) f.mat.color.setRGB(tint[0], tint[1], tint[2]); else f.mat.color.setRGB(1, 1, 1);
    f.mat.opacity = opacity;
    const age = this.lastT - f.born;
    const k = age < 0.25 ? 0.3 + 0.7 * Math.sin((age / 0.25) * Math.PI * 0.5) : 1;
    const img = (f.mat.map ?? this.textures[f.key]).image as HTMLImageElement | undefined;
    const aspect = img && img.width ? img.width / img.height : 0.9;
    // Los cuadros de animación pueden traer un lienzo más alto (p. ej. el arco sobresale) con la figura
    // a la misma escala de píxeles que la imagen de dirección: se compensa para que no encoja
    const ref = (this.dirTextures[f.key]?.[0]?.image as HTMLImageElement | undefined)?.height;
    const hk = ref && img && img.height ? img.height / ref : 1;
    const h = (HEIGHTS[f.key] ?? 6) * hk;
    f.sprite.scale.set(h * aspect * k, h * k, 1);
    if (f.model) {
      f.model.root.position.set(x, 0, z);
      f.model.root.scale.setScalar(k);
      f.model.tint(tint);
      f.model.setOpacity(opacity);
    }
  }

  /**
   * Animación y orientación de un modelo 3D: mira hacia donde se mueve (o hacia donde apunta el héroe
   * o hacia su objetivo) y elige quieto, caminar, atacar o recibir golpe.
   */
  private animate(f: Figure, dt: number, o: { attacking: boolean; hit: boolean; aim?: number; faceX?: number; faceY?: number }): void {
    const m = f.model;
    if (!m) { this.animate2D(f, dt, o); return; }
    const { x, z } = m.root.position;
    const dx = f.lastX === undefined ? 0 : x - f.lastX;
    const dz = f.lastZ === undefined ? 0 : z - f.lastZ;
    f.lastX = x; f.lastZ = z;
    const speed = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    let yaw = f.yaw ?? 0;
    if (o.aim !== undefined) yaw = Math.atan2(Math.cos(o.aim), Math.sin(o.aim) * ZS);
    else if (speed > 0.6) yaw = Math.atan2(dx, dz);
    else if (o.attacking && o.faceX !== undefined && o.faceY !== undefined) yaw = Math.atan2(toX(o.faceX) - x, toZ(o.faceY) - z);
    // Giro suave por el camino corto
    const cur = f.yaw ?? yaw;
    let d = yaw - cur;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    f.yaw = cur + d * Math.min(1, dt * 12);
    m.root.rotation.y = f.yaw;
    if (o.hit && m.has('hit')) m.play('hit');
    else if (o.attacking && m.has('attack')) m.play('attack');
    else m.play(speed > 0.6 ? 'walk' : 'idle');
    m.update(dt);
  }

  /**
   * Animación 2D por código sobre una sola imagen por dirección: respira quieto, rebota al caminar,
   * se echa atrás y embiste al atacar, y retrocede aplastado al recibir un golpe.
   */
  private animate2D(f: Figure, dt: number, o: { attacking: boolean; hit: boolean; aim?: number; faceX?: number; faceY?: number }): void {
    const sp = f.sprite;
    if (!sp.visible) return;
    const { x, z } = sp.position;
    const dx = f.lastX === undefined ? 0 : x - f.lastX;
    const dz = f.lastZ === undefined ? 0 : z - f.lastZ;
    f.lastX = x; f.lastZ = z;
    const speed = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    const moving = speed > 0.6 && speed < 200; // los saltos grandes (aparición, teletransporte) no cuentan

    // Hacia dónde mira, en el plano de la simulación (y crece hacia abajo en pantalla)
    let ang: number | undefined;
    if (o.aim !== undefined) ang = o.aim;
    else if (o.attacking && o.faceX !== undefined && o.faceY !== undefined && f.simX !== undefined && f.simY !== undefined) ang = Math.atan2(o.faceY - f.simY, o.faceX - f.simX);
    else if (moving) ang = Math.atan2(dz / ZS, dx);
    if (ang !== undefined) {
      f.ang = ang;
      // 0 = abajo, 2 = de lado, 4 = arriba; el lado izquierdo se espeja
      const fromDown = Math.acos(Math.max(-1, Math.min(1, Math.sin(ang)))); // 0 abajo .. PI arriba
      f.dir = Math.max(0, Math.min(4, Math.round((fromDown / Math.PI) * 4)));
      if (Math.abs(Math.cos(ang)) > 0.15) f.flip = Math.cos(ang) < 0;
    }
    // Cuadro a cuadro si la figura tiene esa animación para la dirección actual
    const anims = FRAME_ANIMS[f.key];
    const which = o.attacking && anims?.shoot ? 'shoot' : moving && anims?.walk ? 'walk' : null;
    const fa = which ? anims![which] : undefined;
    const frames = which ? this.animTextures[`${f.key}_${which}`] : undefined;
    let framed = false;
    if (fa && frames && (f.dir ?? 0) === fa.dir) {
      if (f.anim !== which) { f.anim = which!; f.animT = 0; }
      f.animT = (f.animT ?? 0) + dt;
      const tex = frames[Math.floor(f.animT * fa.fps) % frames.length];
      if (tex.image) {
        if (f.mat.map !== tex) { f.mat.map = tex; f.mat.needsUpdate = true; }
        framed = true;
      }
    } else f.anim = undefined;
    const dirs = this.dirTextures[f.key];
    if (dirs && !framed) {
      const tex = dirs[f.dir ?? 0];
      if (tex.image && f.mat.map !== tex) { f.mat.map = tex; f.mat.needsUpdate = true; }
    }

    const t = this.lastT + (f.seed ?? 0);
    let sx = 1, sy = 1, lift = 0, rot = 0, push = 0;
    if (framed) {
      // los cuadros ya traen el movimiento; solo un balanceo mínimo
    } else if (moving) {
      f.step = (f.step ?? 0) + dt * Math.min(16, 7 + speed * 0.25);
      lift = Math.abs(Math.sin(f.step)) * 0.45;
      rot = Math.sin(f.step) * 0.05;
      sy = 1 + Math.abs(Math.cos(f.step)) * 0.03;
    } else {
      const b = Math.sin(t * 2.4);
      sy = 1 + b * 0.022;
      sx = 1 - b * 0.012;
    }
    if (o.attacking && !framed) {
      f.atkT = (f.atkT ?? 0) + dt;
      const c = (f.atkT % 0.55) / 0.55; // ciclo: se echa atrás y embiste
      push = c < 0.6 ? -0.35 * (c / 0.6) : -0.35 + 1.25 * Math.sin(((c - 0.6) / 0.4) * Math.PI);
      sy *= c < 0.6 ? 1 - 0.06 * (c / 0.6) : 1.05;
    } else f.atkT = 0;
    if (o.hit && !f.wasHit) f.hitT = 0.2;
    f.wasHit = o.hit;
    if ((f.hitT ?? 0) > 0) {
      f.hitT! -= dt;
      const k = Math.max(0, f.hitT!) / 0.2;
      push -= 0.7 * k;
      sx *= 1 + 0.12 * k;
      sy *= 1 - 0.1 * k;
    }
    if (push && f.ang !== undefined) {
      sp.position.x += Math.cos(f.ang) * push;
      sp.position.z += Math.sin(f.ang) * push * ZS;
    }
    sp.position.y += lift;
    const flip = framed && fa?.faceLeft ? !f.flip : f.flip;
    sp.scale.x *= sx * (flip ? -1 : 1);
    sp.scale.y *= sy;
    f.mat.rotation = rot;
  }

  /** Al desaparecer una figura (muerte), deja una copia que se hunde y se deshace en chispas. */
  private dissolve(f: Figure): void {
    const mat = f.mat.clone();
    const s = new THREE.Sprite(mat);
    s.center.copy(f.sprite.center);
    s.position.copy(f.sprite.position);
    s.scale.copy(f.sprite.scale);
    this.scene.add(s);
    this.ghosts.push({ s, t: 0, dur: 0.45, h: s.scale.y });
    if (f.simX !== undefined && f.simY !== undefined) {
      const fire = f.key === 'sabueso' || f.key === 'engendro' || f.key === 'piromante' || f.key === 'forjador';
      this.burst(f.simX, f.simY, fire ? 0xff7a2a : 0xb65cff, 14, Math.max(6, (f.simR ?? 14) * 0.6), 2.5);
    }
  }

  private syncProjectiles(w: World): void {
    let ai = 0, bi = 0;
    for (const p of w.projectiles) {
      if (p.owner === 'hero') {
        let m = this.arrows[ai];
        if (!m) {
          m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 2.8), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }));
          const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textures.glow, color: 0xffc94a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
          glow.scale.set(2.4, 2.4, 1);
          glow.position.z = 1.2;
          m.add(glow);
          this.scene.add(m);
          this.arrows.push(m);
        }
        const ice = p.element === 'agua';
        (m.material as THREE.MeshBasicMaterial).color.setHex(ice ? 0xd8f4ff : 0xfff0b0);
        ((m.children[0] as THREE.Sprite).material as THREE.SpriteMaterial).color.setHex(ice ? 0x5ab8ff : 0xffc94a);
        m.visible = true;
        m.position.set(toX(p.x), 3, toZ(p.y));
        m.rotation.set(0, Math.atan2(p.vx, p.vy * ZS), 0);
        ai++;
      } else {
        let s = this.bolts[bi];
        if (!s) {
          s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textures.glow, color: 0xb65cff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
          s.scale.set(2.6, 2.6, 1);
          this.scene.add(s);
          this.bolts.push(s);
        }
        (s.material as THREE.SpriteMaterial).color.setHex(p.element === 'fuego' ? 0xff7a2a : 0xb65cff);
        s.visible = true;
        s.position.set(toX(p.x), 2.4, toZ(p.y));
        bi++;
      }
    }
    for (let i = ai; i < this.arrows.length; i++) this.arrows[i].visible = false;
    for (let i = bi; i < this.bolts.length; i++) this.bolts[i].visible = false;
  }

  private updatePreview(p: PreviewInfo | null, w: World): void {
    const { ring, fill, rect } = this.preview;
    ring.visible = fill.visible = rect.visible = false;
    if (!p) return;
    const def = CARDS[p.cardId];
    const color = p.ok ? 0xffe08a : 0xff6060;
    const x = toX(p.x), z = toZ(p.y);
    const rectMat = rect.material as THREE.MeshBasicMaterial;
    rectMat.color.setHex(p.ok ? 0x7fe3ff : 0xff6060);
    const h = w.hero;
    if (def.effect === 'ram') {
      const hx = toX(h.x), hz = toZ(h.y);
      const dx = x - hx, dz = z - hz;
      const len = Math.min(def.stats.range / 10 * ZS, Math.hypot(dx, dz) + 10);
      const ang = Math.atan2(dx, dz);
      rect.visible = true;
      rect.scale.set(def.stats.radius / 5, len, 1);
      rect.rotation.set(-Math.PI / 2, 0, ang + Math.PI);
      rect.position.set(hx + Math.sin(ang) * len / 2, 0.1, hz + Math.cos(ang) * len / 2);
      return;
    }
    if (def.effect === 'torrent') {
      const len = (def.stats.length / 10) * ZS;
      rect.visible = true;
      rect.rotation.set(-Math.PI / 2, 0, 0);
      rect.scale.set(def.stats.width / 10, len, 1);
      rect.position.set(x, 0.1, z - len / 2);
      return;
    }
    if (def.effect === 'wall') {
      rect.visible = true;
      rect.rotation.set(-Math.PI / 2, 0, 0);
      rect.scale.set(def.stats.width / 10, (def.stats.radius / 10) * 2 * ZS, 1);
      rect.position.set(x, 0.1, z);
      return;
    }
    if (def.effect === 'imbue') {
      ring.visible = true;
      (ring.material as THREE.MeshBasicMaterial).color.setHex(0x7fd6ff);
      ring.scale.set(4, 4 * ZS, 1);
      ring.position.set(toX(h.x), 0.14, toZ(h.y));
      return;
    }
    const r = (def.effect === 'magnet' ? def.stats.pullRadius : def.stats.radius + (def.kind === 'unit' ? 6 : 0)) / 10;
    ring.visible = fill.visible = true;
    (ring.material as THREE.MeshBasicMaterial).color.setHex(color);
    (fill.material as THREE.MeshBasicMaterial).color.setHex(color);
    ring.scale.set(r, r * ZS, 1);
    fill.scale.set(r, r * ZS, 1);
    ring.position.set(x, 0.14, z);
    fill.position.set(x, 0.13, z);
  }

  private updateFx(dt: number, t: number): void {
    for (const p of this.particles) {
      p.life += dt;
      p.s.position.x += p.vx * dt;
      p.s.position.z += p.vz * dt;
      p.s.position.y = Math.max(0.2, p.s.position.y + p.vy * dt);
      p.vy -= p.grav * dt;
      (p.s.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - p.life / p.max);
    }
    this.particles = this.particles.filter((p) => {
      if (p.life < p.max) return true;
      this.scene.remove(p.s);
      (p.s.material as THREE.SpriteMaterial).dispose();
      return false;
    });
    for (const r of this.rings) {
      r.t += dt;
      const k = Math.min(1, r.t / r.dur);
      const e = 1 - (1 - k) ** 3;
      const s = r.r * (0.3 + 0.7 * e);
      r.m.scale.set(s, s * ZS, 1);
      (r.m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    }
    this.rings = this.rings.filter((r) => {
      if (r.t < r.dur) return true;
      this.scene.remove(r.m);
      (r.m.material as THREE.Material).dispose();
      r.m.geometry.dispose();
      return false;
    });
    for (const g of this.ghosts) {
      g.t += dt;
      const k = Math.min(1, g.t / g.dur);
      g.s.scale.y = g.h * (1 - 0.6 * k);
      g.s.material.opacity = 1 - k;
      g.s.material.color.setRGB(1 + k * 0.6, 1 - k * 0.3, 1 + k * 0.8);
    }
    this.ghosts = this.ghosts.filter((g) => {
      if (g.t < g.dur) return true;
      this.scene.remove(g.s);
      g.s.material.dispose();
      return false;
    });
    for (const tc of this.torches) {
      const f = 0.85 + 0.15 * Math.sin(t * 11 + tc.phase) + 0.08 * Math.sin(t * 23 + tc.phase * 2);
      tc.flame.scale.set(3.4 * f, 4.4 * f, 1);
    }
  }

  destroy(): void {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose?.();
    });
    Object.values(this.textures).forEach((t) => t.dispose());
    Object.values(this.dirTextures).forEach((ts) => ts.forEach((t) => t.dispose()));
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
