import * as THREE from 'three';
import { DPR_3D } from '../../shared/hidpi';
import { flameTexture, noteTexture, pageTexture, planksTexture, rugTexture, signTexture, softGlow, wallTexture } from './guildTextures';

// Sala del Gremio en 3D: muro de piedra, tablón de misiones, estandarte, antorchas y mostrador.
// Elena (tras el mostrador) y el héroe (en primer plano) son ilustraciones recortadas puestas de
// pie dentro de la sala. Solo decora: la interfaz va encima, en Phaser.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Flicker { light: THREE.PointLight; base: number; sprite?: THREE.Sprite; phase: number }

export class GuildView3D {
  /** Encuadre de la cámara (ajustado para dejar la sala arriba y la interfaz abajo). */
  static cam = { x: -0.5, y: 24, z: 58, lx: 0, ly: 8.5, lz: -4, fov: 31 };
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private gradient: THREE.DataTexture;
  private owned: { dispose(): void }[] = [];
  private flickers: Flicker[] = [];
  private banner!: { mesh: THREE.Mesh; base: Float32Array };
  private elena!: { root: THREE.Group; fig: THREE.Object3D };
  private hero!: { root: THREE.Group; fig: THREE.Object3D };
  private loadTex: (name: string) => THREE.Texture;
  private dust!: THREE.Points;
  private dustBase!: Float32Array;
  private talkT = -10;
  private lastT = 0;

  static create(): GuildView3D | null {
    try {
      const probe = document.createElement('canvas');
      if (!probe.getContext('webgl2') && !probe.getContext('webgl')) return null;
      return new GuildView3D();
    } catch (e) {
      console.warn('Gremio 3D no disponible', e);
      return null;
    }
  }

  /** renderer opcional: permite dibujar la sala fuera del navegador para revisarla. */
  constructor(renderer?: THREE.WebGLRenderer, aspect = 540 / 960, loadTex?: (name: string) => THREE.Texture) {
    this.loadTex = loadTex ?? ((name) => {
      const t = new THREE.TextureLoader().load(`assets/${name}.webp`, () => this.pendingFits.forEach((f) => f()));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
    if (renderer) {
      this.renderer = renderer;
    } else {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(DPR_3D);
      const c = this.renderer.domElement;
      Object.assign(c.style, { position: 'fixed', zIndex: '0', pointerEvents: 'none', left: '0', top: '0' });
      document.body.appendChild(c);
    }
    this.canvas = this.renderer.domElement;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x120c0a, 1);

    this.camera = new THREE.PerspectiveCamera(36, aspect, 1, 220);
    this.placeCamera(0);
    this.scene.fog = new THREE.Fog(0x140d0a, 55, 110);

    const g = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]);
    this.gradient = new THREE.DataTexture(g, 4, 1, THREE.RGBAFormat);
    this.gradient.minFilter = this.gradient.magFilter = THREE.NearestFilter;
    this.gradient.needsUpdate = true;
    this.owned.push(this.gradient);

    this.buildLights();
    this.buildRoom();
    this.buildBoard();
    this.buildBanner();
    this.buildDesk();
    this.buildElena();
    this.buildHero();
    this.buildDust();
  }

  // ---------- Utilidades ----------

  private keep<T extends { dispose(): void }>(o: T): T {
    this.owned.push(o);
    return o;
  }

  private toon(color: number, opts: { side?: THREE.Side; emissive?: number; map?: THREE.Texture; transparent?: boolean; opacity?: number } = {}): THREE.MeshToonMaterial {
    return this.keep(new THREE.MeshToonMaterial({ color, gradientMap: this.gradient, side: opts.side ?? THREE.FrontSide, emissive: opts.emissive ?? 0x000000, map: opts.map ?? null, transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1 }));
  }

  private std(color: number, rough = 0.85, map?: THREE.Texture): THREE.MeshStandardMaterial {
    return this.keep(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, map: map ?? null }));
  }

  private box(parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, pos: THREE.Vector3, shadow = true): THREE.Mesh {
    const m = new THREE.Mesh(this.keep(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.copy(pos);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // ---------- Cámara y luces ----------

  private placeCamera(t: number): void {
    const c = GuildView3D.cam;
    const sway = Math.sin(t * 0.25) * 0.35;
    if (this.camera.fov !== c.fov) { this.camera.fov = c.fov; this.camera.updateProjectionMatrix(); }
    this.camera.position.set(c.x + sway, c.y, c.z);
    this.camera.lookAt(c.lx + sway * 0.5, c.ly, c.lz);
  }

  private buildLights(): void {
    this.scene.add(new THREE.HemisphereLight(0xffe2c0, 0x2a1810, 0.9));
    this.scene.add(new THREE.AmbientLight(0x4a3a50, 0.35));
    const key = new THREE.DirectionalLight(0xffd6a0, 1.9);
    key.position.set(-16, 36, 26);
    key.target.position.set(0, 8, -4);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    const sc = key.shadow.camera as THREE.OrthographicCamera;
    sc.left = -24; sc.right = 24; sc.top = 26; sc.bottom = -16; sc.near = 5; sc.far = 90;
    key.shadow.bias = -0.0008;
    this.scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0x9aa8ff, 0.55);
    rim.position.set(18, 22, -14);
    this.scene.add(rim);
  }

  private torch(x: number, y: number, z: number): void {
    const brass = this.std(0x8a6a2a, 0.5);
    this.box(this.scene, 0.6, 2.2, 0.8, this.std(0x2a1a10), V(x, y - 1.2, z));
    const cup = new THREE.Mesh(this.keep(new THREE.CylinderGeometry(0.9, 0.45, 1.2, 12)), brass);
    cup.position.set(x, y + 0.3, z + 0.5);
    this.scene.add(cup);
    const fl = new THREE.Sprite(this.keep(new THREE.SpriteMaterial({ map: this.keep(flameTexture()), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })));
    fl.scale.set(1.8, 3.6, 1);
    fl.position.set(x, y + 2.1, z + 0.5);
    this.scene.add(fl);
    const halo = new THREE.Sprite(this.keep(new THREE.SpriteMaterial({ map: this.keep(softGlow()), color: 0xff8a30, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })));
    halo.scale.set(9, 9, 1);
    halo.position.copy(fl.position);
    this.scene.add(halo);
    const light = new THREE.PointLight(0xff9a48, 140, 40, 1.7);
    light.position.set(x, y + 2.4, z + 2);
    this.scene.add(light);
    this.flickers.push({ light, base: 140, sprite: fl, phase: x });
  }

  // ---------- Sala ----------

  private buildRoom(): void {
    const floorTex = planksTexture([96, 62, 38], false, 6);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(4, 4);
    this.keep(floorTex);
    const floor = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(60, 60)), this.std(0xffffff, 0.9, floorTex));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 4);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wt = this.keep(wallTexture());
    wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
    wt.repeat.set(5, 4.5);
    const wall = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(56, 44)), this.std(0xffffff, 0.95, wt));
    wall.position.set(0, 22, -14);
    wall.receiveShadow = true;
    this.scene.add(wall);

    // zócalo de madera
    const wain = this.keep(planksTexture([70, 44, 28], true, 8));
    wain.wrapS = wain.wrapT = THREE.RepeatWrapping;
    wain.repeat.set(6, 0.5);
    this.box(this.scene, 56, 5, 0.6, this.std(0xffffff, 0.85, wain), V(0, 2.5, -13.6), false);
    this.box(this.scene, 56, 0.6, 1, this.std(0x3a2414), V(0, 5.2, -13.4), false);

    // pilares y viga
    const st = this.keep(wallTexture());
    st.wrapS = st.wrapT = THREE.RepeatWrapping;
    st.repeat.set(0.5, 3.5);
    const pillarMat = this.std(0xe8dcd0, 0.95, st);
    for (const x of [-13.5, 13.5]) {
      this.box(this.scene, 4, 34, 3.2, pillarMat, V(x, 17, -12.4));
      this.box(this.scene, 4.8, 1.2, 4, this.std(0x5a4a40), V(x, 0.6, -12.2));
      this.torch(x, 15, -10.6);
    }
    const beamMat = this.std(0x3a2414, 0.8);
    this.box(this.scene, 60, 2.6, 3.4, beamMat, V(0, 31.5, -12.2));

    // tapete
    const rug = new THREE.Mesh(this.keep(new THREE.CircleGeometry(7.5, 48)), this.std(0xffffff, 1, this.keep(rugTexture())));
    rug.rotation.x = -Math.PI / 2;
    rug.scale.set(1.3, 1, 1);
    rug.position.set(-1, 0.03, 9);
    rug.receiveShadow = true;
    this.scene.add(rug);

    // estantería baja, tras el mostrador a la derecha
    const shelf = new THREE.Group();
    shelf.position.set(9.5, 0, -12.2);
    this.scene.add(shelf);
    const wood = this.std(0x4a2e1a, 0.8);
    this.box(shelf, 0.6, 12, 2.6, wood, V(-4, 6, 0));
    this.box(shelf, 0.6, 12, 2.6, wood, V(4, 6, 0));
    this.box(shelf, 8.6, 0.6, 2.8, wood, V(0, 12, 0));
    let s = 21;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const bookCols = [0x7a2a2a, 0x2a4a6a, 0x5a3a6a, 0x3a5a2a, 0x8a6a2a, 0x6a3a1a];
    for (const y of [0.6, 4.4, 8.2]) {
      this.box(shelf, 8, 0.4, 2.6, wood, V(0, y, 0), false);
      let x = -3.5;
      while (x < 3.4) {
        const w = 0.45 + r() * 0.4, h = 2.2 + r() * 1.1;
        const b = this.box(shelf, w, h, 1.9, this.toon(bookCols[Math.floor(r() * bookCols.length)]), V(x + w / 2, y + 0.2 + h / 2, 0.2), false);
        if (r() < 0.12) b.rotation.z = 0.2;
        x += w + 0.05;
      }
    }
  }

  private buildBoard(): void {
    const g = new THREE.Group();
    g.position.set(5.6, 17.0, -13.5);
    this.scene.add(g);
    const back = this.keep(planksTexture([82, 54, 32], true, 5));
    this.box(g, 12, 9.6, 0.4, this.std(0xffffff, 0.9, back), V(0, 0, 0), false);
    const frame = this.std(0x2e1a0e, 0.7);
    this.box(g, 13.2, 0.8, 0.9, frame, V(0, 5.1, 0.2));
    this.box(g, 13.2, 0.8, 0.9, frame, V(0, -5.1, 0.2));
    this.box(g, 0.8, 11, 0.9, frame, V(-6.3, 0, 0.2));
    this.box(g, 0.8, 11, 0.9, frame, V(6.3, 0, 0.2));
    // letrero
    const sign = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(7, 1.75)), this.std(0xffffff, 0.8, this.keep(signTexture('MISIONES'))));
    sign.position.set(0, 6.6, 0.75);
    g.add(sign);
    this.box(g, 7.3, 2.05, 0.3, frame, V(0, 6.6, 0.55), false);
    // avisos
    const notes: [Parameters<typeof noteTexture>[0], string, number, number, number, number][] = [
      ['wanted', 'SE BUSCA', -3.6, 1.6, 3.4, -0.06],
      ['skull', 'PELIGRO', 0.2, 2.2, 3.0, 0.05],
      ['list', 'ENCARGOS', 3.9, 1.3, 3.2, 0.08],
      ['map', 'RUTA', -2.0, -2.6, 3.1, 0.1],
      ['beast', 'BESTIA', 2.1, -2.4, 3.0, -0.07],
    ];
    const pinMats = [this.std(0xc03030, 0.4), this.std(0xd0a040, 0.3)];
    notes.forEach(([kind, title, x, y, size, rot], i) => {
      const m = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(size, size * 1.15)), this.keep(new THREE.MeshStandardMaterial({ map: this.keep(noteTexture(kind, title)), roughness: 0.95, transparent: true, alphaTest: 0.4 })));
      m.position.set(x, y, 0.3 + i * 0.02);
      m.rotation.z = rot;
      m.receiveShadow = true;
      g.add(m);
      const pin = new THREE.Mesh(this.keep(new THREE.SphereGeometry(0.22, 10, 8)), pinMats[i % 2]);
      pin.position.set(x + Math.sin(rot) * -size * 0.5, y + size * 0.5, 0.45);
      g.add(pin);
    });
    // sello de cera
    const seal = new THREE.Mesh(this.keep(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16)), this.std(0x9a1a1a, 0.4));
    seal.rotation.x = Math.PI / 2;
    seal.position.set(4.9, -0.7, 0.5);
    g.add(seal);
  }

  private buildBanner(): void {
    const tex = this.keep(this.loadTex('obj_estandarte'));
    const W = 6.6, H = W * (283 / 211);
    const geo = this.keep(new THREE.PlaneGeometry(W, H, 8, 16));
    geo.translate(0, -H / 2, 0);
    const mesh = new THREE.Mesh(geo, this.keep(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, alphaTest: 0.1, color: 0xd8c8b8 })));
    mesh.position.set(-5.8, 25.2, -13.1);
    this.scene.add(mesh);
    this.banner = { mesh, base: Float32Array.from(geo.attributes.position.array as Float32Array) };
  }

  // ---------- Mostrador ----------

  private buildDesk(): void {
    const d = new THREE.Group();
    d.position.set(0, 0, 0.4);
    this.scene.add(d);
    const front = this.keep(planksTexture([108, 70, 42], true, 7));
    front.wrapS = front.wrapT = THREE.RepeatWrapping;
    front.repeat.set(2.4, 1);
    const body = this.std(0xffffff, 0.8, front);
    this.box(d, 22, 9, 4.2, body, V(0, 4.5, 0));
    const dark = this.std(0x3a2212, 0.7);
    const top = this.std(0x6a4024, 0.6);
    this.box(d, 23.4, 0.8, 5.2, top, V(0, 9.4, 0.1));
    this.box(d, 23.2, 0.5, 5, dark, V(0, 8.8, 0.1));
    this.box(d, 22.8, 1, 4.8, dark, V(0, 0.5, 0.1));
    for (const x of [-7.4, 0, 7.4]) this.box(d, 6, 5.6, 0.3, this.std(0x5a3418, 0.75), V(x, 4.6, 2.2), false);
    for (const x of [-11, -3.7, 3.7, 11]) this.box(d, 0.7, 9, 0.5, dark, V(x, 4.5, 2.25), false);
    // emblema dorado
    const em = new THREE.Mesh(this.keep(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 24)), this.keep(new THREE.MeshStandardMaterial({ color: 0xd9a640, metalness: 0.6, roughness: 0.35, emissive: 0x3a2400 })));
    em.rotation.x = Math.PI / 2;
    em.position.set(0, 4.6, 2.5);
    d.add(em);
    const em2 = new THREE.Mesh(this.keep(new THREE.CylinderGeometry(0.9, 0.9, 0.34, 6)), this.std(0x4b2378, 0.5));
    em2.rotation.x = Math.PI / 2;
    em2.position.set(0, 4.6, 2.55);
    d.add(em2);

    const topY = 9.8;
    // objetos ilustrados sobre el mostrador
    const z = 1.9;
    this.prop('obj_libros', 3.2, V(-7.4, topY - 0.15, z));
    this.prop('obj_vela', 4.4, V(-10.2, topY - 0.15, z + 0.3));
    this.prop('obj_campana', 1.9, V(3.6, topY - 0.1, z + 0.4));
    this.prop('obj_tintero', 3.9, V(6.9, topY - 0.15, z));
    this.prop('obj_pergamino', 2.7, V(9.6, topY - 0.15, z - 0.2));
    // libro de registro abierto (3D, plano sobre la mesa)
    const pt = this.keep(pageTexture());
    const pm = this.std(0xffffff, 0.95, pt);
    for (const s of [-1, 1]) {
      const p = this.box(d, 2.4, 0.12, 3, pm, V(-2.6 + s * 1.2, topY + 0.15, 1.6), false);
      p.rotation.z = -s * 0.08;
    }
    this.box(d, 5.2, 0.12, 3.3, this.toon(0x5a2a1a), V(-2.6, topY + 0.02, 1.6), false);
    // luz de la vela
    const halo = new THREE.Sprite(this.keep(new THREE.SpriteMaterial({ map: this.keep(softGlow()), color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 })));
    halo.scale.set(4, 4, 1);
    halo.position.set(-10.2, topY + 3.9, z + 1.0);
    this.scene.add(halo);
    const cl = new THREE.PointLight(0xffb060, 30, 16, 1.8);
    cl.position.set(-10.2, topY + 4.2, z + 1.4);
    this.scene.add(cl);
    this.flickers.push({ light: cl, base: 30, sprite: halo, phase: 3.3 });
  }

  /** Objeto ilustrado de pie (vela, libros...). */
  private prop(name: string, height: number, pos: THREE.Vector3): void {
    const g = this.standee(name, height, pos, false);
    this.facing.push(g);
  }

  private facing: THREE.Object3D[] = [];

  // ---------- Personajes (ilustraciones sobre planos dentro de la sala) ----------

  /** Figura ilustrada de pie en la sala: plano con la imagen recortada, anclado por los pies. */
  private standee(name: string, height: number, pos: THREE.Vector3, shadow: boolean): THREE.Group {
    const g = new THREE.Group();
    g.position.copy(pos);
    this.scene.add(g);
    const tex = this.keep(this.loadTex(name));
    const mat = this.keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.08, color: 0xeadccc, depthWrite: true }));
    const geo = this.keep(new THREE.PlaneGeometry(1, 1));
    geo.translate(0, 0.5, 0);
    const m = new THREE.Mesh(geo, mat);
    m.name = 'figure';
    const fit = () => {
      const img = tex.image as { width?: number; height?: number } | undefined;
      const ar = img && img.width && img.height ? img.width / img.height : 0.7;
      m.scale.set(height * ar, height, 1);
    };
    fit();
    this.pendingFits.push(fit);
    g.add(m);
    if (shadow) {
      const sh = new THREE.Mesh(this.keep(new THREE.CircleGeometry(1, 24)), this.keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })));
      sh.rotation.x = -Math.PI / 2;
      sh.scale.set(4.2, 1.8, 1);
      sh.position.y = 0.06;
      g.add(sh);
    }
    return g;
  }

  private pendingFits: (() => void)[] = [];

  private buildElena(): void {
    // detrás del mostrador: el borde inferior (manos) queda justo bajo la tabla
    const root = this.standee('elena', 9.6, V(3.0, 9.35, -0.6), false);
    this.elena = { root, fig: root.getObjectByName('figure')! };
  }

  private buildHero(): void {
    const root = this.standee('heroe_espalda', 15.6, V(-3.4, 0, 5.0), true);
    this.hero = { root, fig: root.getObjectByName('figure')! };
  }

  private buildDust(): void {
    const n = 70;
    const pos = new Float32Array(n * 3);
    let s = 77;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * 30;
      pos[i * 3 + 1] = 2 + r() * 26;
      pos[i * 3 + 2] = -12 + r() * 20;
    }
    this.dustBase = pos.slice();
    const geo = this.keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(geo, this.keep(new THREE.PointsMaterial({ size: 0.35, map: this.keep(softGlow()), color: 0xffd9a0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));
    this.scene.add(this.dust);
  }

  // ---------- Cuadro ----------

  /** Elena asiente y saluda (al tocarla o cambiar de diálogo). */
  talk(): void {
    this.talkT = this.lastT;
  }

  syncRect(r: DOMRect): void {
    const c = this.canvas;
    const w = Math.round(r.width), h = Math.round(r.height);
    if (c.style.left !== `${r.left}px`) c.style.left = `${r.left}px`;
    if (c.style.top !== `${r.top}px`) c.style.top = `${r.top}px`;
    const size = this.renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) this.renderer.setSize(w, h, true);
  }

  update(t: number): void {
    this.lastT = t;
    this.placeCamera(t);
    // Elena respira y, al hablar, da un pequeño salto; el héroe respira y se mece
    const tk = t - this.talkT;
    const hop = tk < 0.5 ? Math.sin((tk / 0.5) * Math.PI) * 0.35 : 0;
    const ef = this.elena.fig;
    ef.position.y = hop;
    ef.rotation.z = Math.sin(t * 0.7) * 0.01 + (tk < 0.9 ? Math.sin((tk / 0.9) * Math.PI * 2) * 0.025 : 0);
    this.elena.root.scale.set(1 + Math.sin(t * 1.6) * 0.004, 1 + Math.sin(t * 1.6) * 0.008, 1);
    this.hero.root.scale.set(1, 1 + Math.sin(t * 1.4 + 1) * 0.006, 1);
    this.hero.fig.rotation.z = Math.sin(t * 0.6) * 0.008;
    // las figuras miran siempre a la cámara (solo giro horizontal)
    for (const r of [this.elena.root, this.hero.root, ...this.facing]) r.rotation.y = Math.atan2(this.camera.position.x - r.position.x, this.camera.position.z - r.position.z) * 0.6;
    // estandarte ondea
    const p = this.banner.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const b0 = this.banner.base;
    for (let i = 0; i < p.count; i++) {
      const x = b0[i * 3], y = b0[i * 3 + 1];
      const k = Math.min(1, -y / 11);
      p.setZ(i, Math.sin(t * 1.6 + y * 0.6 + x * 0.4) * 0.35 * k);
    }
    p.needsUpdate = true;
    // fuego
    for (const f of this.flickers) {
      const n = Math.sin(t * 9 + f.phase) * 0.5 + Math.sin(t * 13.7 + f.phase * 2) * 0.3 + Math.sin(t * 23 + f.phase) * 0.2;
      f.light.intensity = f.base * (0.85 + n * 0.12);
      if (f.sprite) f.sprite.material.opacity = 0.55 + n * 0.12;
    }
    // polvo en el aire
    const dp = this.dust.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dp.count; i++) {
      const by = this.dustBase[i * 3 + 1];
      dp.setY(i, 2 + ((by - 2 + t * 0.6) % 26));
      dp.setX(i, this.dustBase[i * 3] + Math.sin(t * 0.4 + i) * 0.6);
    }
    dp.needsUpdate = true;
  }

  render(t: number): void {
    this.update(t);
    this.renderer.render(this.scene, this.camera);
  }

  destroy(): void {
    this.owned.forEach((o) => o.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
