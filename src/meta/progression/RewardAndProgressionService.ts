import { metaBus } from '../../core/EventBus';
import { BLESSINGS, CONTRACTS } from '../../data/camp';
import { REWARD_TABLES, type RewardTable } from '../../data/rewards';
import type { CombatStats } from '../../simulation/types';
import { SaveService, type Profile } from '../save/SaveService';

export const xpToNext = (level: number) => 400 + level * 150;
export const upgradeCost = (level: number) => ({ fragments: 15 * level, gold: 150 * level });

// Calcula recompensas, aplica mejoras de cartas y héroe, y persiste el perfil.
class RewardAndProgression {
  profile: Profile = SaveService.load();

  persist(): void {
    SaveService.save(this.profile);
  }

  reset(): void {
    this.profile = SaveService.reset();
  }

  rewardsFor(table: string): RewardTable {
    return REWARD_TABLES[table];
  }

  /** Premio de consolación al perder: algo de oro y experiencia por cada enemigo derrotado. */
  consolation(stats: CombatStats): { gold: number; xp: number } {
    return { gold: Math.min(400, stats.kills * 10), xp: Math.min(150, stats.kills * 6) };
  }

  recordBattle(stats: CombatStats, won: boolean, roomId: string): { gold: number; xp: number; leveledUp: boolean } | null {
    const s = this.profile.stats;
    for (const [type, n] of Object.entries(stats.killsByType)) s['kill_' + type] = (s['kill_' + type] ?? 0) + n;
    s.wall_slams = (s.wall_slams ?? 0) + stats.wallSlams;
    s.battles = (s.battles ?? 0) + 1;
    if (won) {
      s.wins = (s.wins ?? 0) + 1;
      if (!this.profile.roomsCleared.includes(roomId)) this.profile.roomsCleared.push(roomId);
      this.profile.trophies += 30;
    }
    let loss: { gold: number; xp: number; leveledUp: boolean } | null = null;
    if (!won) {
      const c = this.consolation(stats);
      this.profile.gold += c.gold;
      loss = { ...c, leveledUp: this.addXp(c.xp) };
    }
    this.profile.pendingBlessings = [];
    this.persist();
    return loss;
  }

  claim(table: string): { leveledUp: boolean } {
    const r = REWARD_TABLES[table];
    const p = this.profile;
    p.gold += r.gold;
    p.essence += r.essence;
    p.keys += r.keys;
    for (const c of r.cards) p.cards[c.id].fragments += c.fragments;
    const leveledUp = this.addXp(r.xp);
    this.persist();
    metaBus.emit('OnRewardsClaimed', { gold: r.gold, essence: r.essence, keys: r.keys, xp: r.xp });
    return { leveledUp };
  }

  addXp(amount: number): boolean {
    const p = this.profile;
    p.xp += amount;
    let up = false;
    while (p.xp >= xpToNext(p.level)) {
      p.xp -= xpToNext(p.level);
      p.level++;
      up = true;
    }
    return up;
  }

  canUpgrade(cardId: string): boolean {
    const c = this.profile.cards[cardId];
    const cost = upgradeCost(c.level);
    return c.fragments >= cost.fragments && this.profile.gold >= cost.gold;
  }

  upgrade(cardId: string): boolean {
    if (!this.canUpgrade(cardId)) return false;
    const c = this.profile.cards[cardId];
    const cost = upgradeCost(c.level);
    c.fragments -= cost.fragments;
    this.profile.gold -= cost.gold;
    c.level++;
    this.persist();
    return true;
  }

  buyBlessing(id: string): string | null {
    const b = BLESSINGS.find((x) => x.id === id)!;
    const p = this.profile;
    if (p.pendingBlessings.includes(id)) return 'Ya está activa para la próxima batalla';
    if ((b.cost.gold ?? 0) > p.gold) return 'Te falta oro';
    if ((b.cost.essence ?? 0) > p.essence) return 'Te falta esencia de elixir';
    p.gold -= b.cost.gold ?? 0;
    p.essence -= b.cost.essence ?? 0;
    p.pendingBlessings.push(id);
    this.persist();
    return null;
  }

  blessingBonus(): { elixir: number; hp: number } {
    let elixir = 0, hp = 0;
    for (const id of this.profile.pendingBlessings) {
      const b = BLESSINGS.find((x) => x.id === id);
      if (b) { elixir += b.effect.startElixir ?? 0; hp += b.effect.heroHp ?? 0; }
    }
    return { elixir, hp };
  }

  /** Cofre gratis del Gremio: se abre cada 4 horas. */
  chestRemaining(): number {
    return Math.max(0, (this.profile.chestReadyAt ?? 0) - Date.now());
  }

  claimChest(): { gold: number; essence: number; card: string; fragments: number } | null {
    if (this.chestRemaining() > 0) return null;
    const ids = Object.keys(this.profile.cards);
    const card = ids[Math.floor(Math.random() * ids.length)];
    const loot = { gold: 200, essence: 30, card, fragments: 5 };
    this.profile.gold += loot.gold;
    this.profile.essence += loot.essence;
    this.profile.cards[card].fragments += loot.fragments;
    this.profile.chestReadyAt = Date.now() + 4 * 3600 * 1000;
    this.persist();
    return loot;
  }

  contractProgress(id: string): { value: number; goal: number; done: boolean; claimed: boolean } {
    const c = CONTRACTS.find((x) => x.id === id)!;
    const value = Math.min(c.goal, this.profile.stats[c.stat] ?? 0);
    return { value, goal: c.goal, done: value >= c.goal, claimed: this.profile.contractsClaimed.includes(id) };
  }

  claimContract(id: string): boolean {
    const c = CONTRACTS.find((x) => x.id === id)!;
    const pr = this.contractProgress(id);
    if (!pr.done || pr.claimed) return false;
    this.profile.gold += c.reward.gold;
    this.profile.essence += c.reward.essence;
    this.profile.contractsClaimed.push(id);
    this.persist();
    return true;
  }
}

export const progression = new RewardAndProgression();
