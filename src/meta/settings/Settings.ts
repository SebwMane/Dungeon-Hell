// Ajustes del jugador guardados en el navegador: sonido, música, vibración y medidor de FPS.
export interface PlayerSettings {
  sound: boolean;
  music: boolean;
  vibration: boolean;
  fps: boolean;
}

const KEY = 'dh_ajustes';
const DEFAULTS: PlayerSettings = { sound: true, music: true, vibration: true, fps: false };
type Listener = (s: PlayerSettings) => void;

class SettingsStore {
  private data: PlayerSettings;
  private listeners = new Set<Listener>();

  constructor() {
    let saved: Partial<PlayerSettings> = {};
    try {
      saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    } catch {
      /* ajustes por defecto */
    }
    this.data = { ...DEFAULTS, ...saved };
  }

  get(): Readonly<PlayerSettings> {
    return this.data;
  }

  set<K extends keyof PlayerSettings>(key: K, value: PlayerSettings[K]): void {
    this.data = { ...this.data, [key]: value };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* sin almacenamiento: queda solo en esta sesión */
    }
    this.listeners.forEach((fn) => fn(this.data));
  }

  toggle(key: keyof PlayerSettings): boolean {
    this.set(key, !this.data[key]);
    return this.data[key];
  }

  onChange(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const settings = new SettingsStore();
