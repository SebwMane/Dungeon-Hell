import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

// Modelos 3D opcionales (por ejemplo, generados con Meshy). `public/models/manifest.json` dice cuáles
// existen; lo que no está ahí se sigue dibujando con las figuras 2D. Ver docs/meshy-modelos.md.

export type ClipName = 'idle' | 'walk' | 'attack' | 'hit';

/**
 * Entrada del manifiesto. Cada animación puede venir:
 * - en el mismo archivo, por nombre: "#Walking"
 * - en otro archivo con el mismo esqueleto (así entrega Meshy cada animación): "rata@walk.glb"
 * Si falta `idle`, se usa la primera animación del archivo principal.
 */
export interface ModelEntry {
  file: string;
  clips?: Partial<Record<ClipName, string>>;
  /** Giro extra en grados si el modelo no mira hacia +Z (Meshy suele mirar a +Z). */
  yaw?: number;
}

export interface Manifest {
  version: number;
  characters: Record<string, ModelEntry>;
  props: Record<string, ModelEntry>;
}

interface Loaded {
  scene: THREE.Object3D;
  clips: Partial<Record<ClipName, THREE.AnimationClip>>;
  /** Alto y base del modelo sin escalar, para ajustarlo al tamaño del juego. */
  height: number;
  minY: number;
  yaw: number;
}

/** Un modelo colocado en una escena, con su propio esqueleto y animaciones. */
export class ModelInstance {
  readonly root = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Partial<Record<ClipName, THREE.AnimationAction>> = {};
  private current: ClipName | null = null;
  private readonly materials: THREE.MeshStandardMaterial[] = [];

  constructor(src: Loaded, targetHeight: number) {
    const body = cloneSkinned(src.scene);
    const k = targetHeight / (src.height || 1);
    body.scale.setScalar(k);
    body.position.y = -src.minY * k;
    body.rotation.y = THREE.MathUtils.degToRad(src.yaw);
    body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      // Material propio por instancia para poder teñir un golpe sin afectar a las demás.
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => x.clone());
      m.material = Array.isArray(m.material) ? mats : mats[0];
      for (const x of mats) if ((x as THREE.MeshStandardMaterial).emissive) this.materials.push(x as THREE.MeshStandardMaterial);
    });
    this.root.add(body);
    this.mixer = new THREE.AnimationMixer(body);
    for (const [name, clip] of Object.entries(src.clips) as [ClipName, THREE.AnimationClip][]) {
      const a = this.mixer.clipAction(clip);
      if (name === 'hit' || name === 'attack') a.setLoop(THREE.LoopOnce, 1).clampWhenFinished = false;
      this.actions[name] = a;
    }
    this.mixer.addEventListener('finished', () => { this.current = null; });
  }

  has(name: ClipName): boolean {
    return !!this.actions[name];
  }

  /** Cambia de animación con un fundido corto. Las de un solo golpe se pueden repetir con `restart`. */
  play(name: ClipName, restart = false): void {
    const next = this.actions[name] ?? this.actions.idle;
    if (!next) return;
    const target = this.actions[name] ? name : 'idle';
    if (this.current === target && !restart) return;
    const prev = this.current ? this.actions[this.current] : undefined;
    next.reset().setEffectiveWeight(1).play();
    if (prev && prev !== next) next.crossFadeFrom(prev, 0.15, false);
    this.current = target;
  }

  /** Destello de color al recibir daño o al estar en la lava. */
  tint(rgb: [number, number, number] | null): void {
    for (const m of this.materials) {
      if (rgb) m.emissive.setRGB(Math.max(0, rgb[0] - 1) * 0.6, Math.max(0, rgb[1] - 1) * 0.6, Math.max(0, rgb[2] - 1) * 0.6);
      else m.emissive.setRGB(0, 0, 0);
    }
  }

  setOpacity(a: number): void {
    for (const m of this.materials) { m.transparent = a < 1; m.opacity = a; }
  }

  update(dt: number): void {
    this.mixer.update(dt);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    for (const m of this.materials) m.dispose();
  }
}

/**
 * Carga un GLB. Acepta también `archivo.glb.json` ({"glb": "<base64>"}): sirve donde no se pueden
 * publicar archivos .glb (por ejemplo, una página de Claude para probar en el teléfono).
 */
async function loadGltf(loader: GLTFLoader, url: string) {
  if (!url.endsWith('.glb.json')) return loader.loadAsync(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const { glb } = (await res.json()) as { glb: string };
  const bin = atob(glb);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return loader.parseAsync(bytes.buffer, url.slice(0, url.lastIndexOf('/') + 1));
}

class ModelLibraryImpl {
  private manifest: Manifest = { version: 1, characters: {}, props: {} };
  private loaded = new Map<string, Loaded>();
  private ready: Promise<void> | null = null;

  /** Carga el manifiesto y todos los modelos que lista. Nunca falla: lo que no carga queda en 2D. */
  preload(base = 'models/'): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      try {
        const res = await fetch(`${base}manifest.json`, { cache: 'no-cache' });
        if (!res.ok) return;
        this.manifest = { ...this.manifest, ...(await res.json()) };
      } catch {
        return;
      }
      const loader = new GLTFLoader();
      const jobs: Promise<void>[] = [];
      const add = (group: 'characters' | 'props') => {
        for (const [key, entry] of Object.entries(this.manifest[group] ?? {})) {
          jobs.push(this.loadEntry(loader, base, entry).then((l) => {
            if (l) this.loaded.set(`${group}:${key}`, l);
          }));
        }
      };
      add('characters');
      add('props');
      await Promise.all(jobs);
    })();
    return this.ready;
  }

  private async loadEntry(loader: GLTFLoader, base: string, e: ModelEntry): Promise<Loaded | null> {
    try {
      const main = await loadGltf(loader, base + e.file);
      const clips: Partial<Record<ClipName, THREE.AnimationClip>> = {};
      for (const [name, ref] of Object.entries(e.clips ?? {}) as [ClipName, string][]) {
        if (ref.startsWith('#')) {
          const c = main.animations.find((a) => a.name === ref.slice(1));
          if (c) clips[name] = c;
        } else {
          try {
            const g = await loadGltf(loader, base + ref);
            if (g.animations[0]) clips[name] = g.animations[0];
          } catch (err) {
            console.warn(`Animación ${ref} no disponible`, err);
          }
        }
      }
      if (!clips.idle && main.animations[0]) clips.idle = main.animations[0];
      const box = new THREE.Box3().setFromObject(main.scene);
      return { scene: main.scene, clips, height: box.max.y - box.min.y, minY: box.min.y, yaw: e.yaw ?? 0 };
    } catch (err) {
      console.warn(`Modelo ${e.file} no disponible; se usa la figura 2D`, err);
      return null;
    }
  }

  hasCharacter(key: string): boolean {
    return this.loaded.has(`characters:${key}`);
  }

  hasProp(key: string): boolean {
    return this.loaded.has(`props:${key}`);
  }

  character(key: string, height: number): ModelInstance | null {
    const l = this.loaded.get(`characters:${key}`);
    return l ? new ModelInstance(l, height) : null;
  }

  prop(key: string, height: number): ModelInstance | null {
    const l = this.loaded.get(`props:${key}`);
    return l ? new ModelInstance(l, height) : null;
  }
}

export const modelLibrary = new ModelLibraryImpl();
