// Registro local de partidas (fase 0 del plan): sirve para medir dificultad y balance.
export interface RunEntry {
  at: string; // fecha ISO
  level: string;
  result: 'victoria' | 'derrota' | 'abandono';
  seconds: number;
  deck: string[];
  cardsPlayed: Record<string, number>;
  damageTaken: number;
  hpLeft: number;
  maxHp: number;
  zoneReached: number; // 1 = primera zona
  reachedBoss: boolean;
  kills: number;
  superEffective: number;
  wallSlams: number;
  hazardKills: number;
  avgFps: number;
}

const KEY = 'dh_registro';
const MAX = 100;

class RunLogStore {
  list(): RunEntry[] {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  record(e: RunEntry): void {
    const all = [...this.list(), e].slice(-MAX);
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      /* sin almacenamiento */
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nada que borrar */
    }
  }

  /** Resumen corto para la ventana de Ajustes. */
  summary(): string {
    const all = this.list();
    if (!all.length) return 'Aún no hay partidas registradas.';
    const wins = all.filter((e) => e.result === 'victoria').length;
    const avg = Math.round(all.reduce((n, e) => n + e.seconds, 0) / all.length);
    const fps = Math.round(all.reduce((n, e) => n + (e.avgFps || 0), 0) / all.length);
    return `${all.length} partidas · ${wins} victorias · ${Math.floor(avg / 60)}:${String(avg % 60).padStart(2, '0')} min promedio · ${fps} FPS promedio`;
  }

  /**
   * Copia el registro al portapapeles y además intenta descargarlo como archivo JSON
   * (algunos navegadores o páginas incrustadas no permiten descargas).
   */
  async export(): Promise<string> {
    const all = this.list();
    if (!all.length) return 'Aún no hay partidas para exportar';
    const text = JSON.stringify(all, null, 1);
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      /* sin permiso de portapapeles */
    }
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `registro-partidas-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      /* sin descargas */
    }
    return copied ? `Registro de ${all.length} partidas copiado. Pégalo en el chat.` : `Registro de ${all.length} partidas descargado (si tu navegador lo permite).`;
  }
}

export const runLog = new RunLogStore();
