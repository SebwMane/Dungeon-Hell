// Bus de eventos tipado: desacopla simulación, progresión y UI.
export interface GameEvents {
  OnElixirChanged: { value: number; max: number };
  OnHandChanged: { hand: string[]; next: string };
  OnCardPlayed: { cardId: string; x: number; y: number };
  OnCardRejected: { cardId: string; reason: string };
  OnEnemyKnockedBack: { id: number; x: number; y: number; force: number };
  OnWallSlam: { x: number; y: number; damage: number };
  OnDamage: { x: number; y: number; amount: number; kind: 'enemy' | 'hero' | 'ally' | 'boss'; crit?: boolean; mult?: number; element?: string };
  OnHeroShot: { ice: boolean };
  OnEnemyDied: { id: number; type: string; x: number; y: number };
  OnHeroDamaged: { hp: number; max: number };
  OnHeroDied: {};
  OnZoneStarted: { zone: number; total: number; name: string };
  OnWaveStarted: { zone: number; wave: number; total: number };
  OnZoneCleared: { zone: number };
  OnGateOpened: { zone: number };
  OnBossStarted: { bossId: string };
  OnHazardKill: { x: number; y: number; kind: string };
  OnUpgradeGained: { id: string; name: string; desc: string };
  OnBossTelegraph: { x: number; duration: number };
  OnBossWindup: { kind: 'volley'; duration: number };
  OnBossDefeated: { bossId: string };
  OnBanner: { text: string; sub?: string };
  OnRewardsClaimed: { gold: number; essence: number; keys: number; xp: number };
  OnModeSelected: { mode: 'mazmorra' | 'torre' };
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private handlers = new Map<keyof GameEvents, Set<Handler<any>>>();

  on<K extends keyof GameEvents>(name: K, fn: Handler<GameEvents[K]>): () => void {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set());
    this.handlers.get(name)!.add(fn);
    return () => this.handlers.get(name)?.delete(fn);
  }

  emit<K extends keyof GameEvents>(name: K, payload: GameEvents[K]): void {
    this.handlers.get(name)?.forEach((fn) => fn(payload));
  }

  clear(): void {
    this.handlers.clear();
  }
}

// Bus global para eventos de metajuego (progresión, lobby).
export const metaBus = new EventBus();
