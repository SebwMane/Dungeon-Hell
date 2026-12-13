import type Phaser from 'phaser';
import { metaBus } from '../../core/EventBus';
import { LEVELS, LEVEL_ORDER } from '../../data/levels';
import { towerLevelId } from '../../data/tower';
import { progression } from '../progression/RewardAndProgressionService';

// Flujo desde "¡A la batalla!" hacia Mazmorra (elegir nivel y mazo) o Torre.
export const LobbyAndModeRouter = {
  isUnlocked(levelId: string): boolean {
    const i = LEVEL_ORDER.indexOf(levelId);
    return i <= 0 || progression.profile.roomsCleared.includes(LEVEL_ORDER[i - 1]);
  },

  /** El nivel más avanzado desbloqueado que aún no se completa (o el último). */
  nextRoom(): { id: string; label: string } {
    const cleared = progression.profile.roomsCleared;
    const id = LEVEL_ORDER.find((l) => !cleared.includes(l) && this.isUnlocked(l)) ?? LEVEL_ORDER[LEVEL_ORDER.length - 1];
    const lv = LEVELS[id];
    return { id, label: `${lv.name.toUpperCase()}: ${lv.subtitle.toUpperCase()}` };
  },

  enterMazmorra(scene: Phaser.Scene): void {
    metaBus.emit('OnModeSelected', { mode: 'mazmorra' });
    scene.scene.start('Prep', { levelId: this.nextRoom().id });
  },

  startLevel(scene: Phaser.Scene, levelId: string): void {
    const bonus = progression.blessingBonus();
    const p = progression.profile;
    const levels: Record<string, number> = {};
    for (const [id, c] of Object.entries(p.cards)) levels[id] = c.level;
    scene.scene.start('Battle', { levelId, deck: [...p.deck], levels, bonusElixir: bonus.elixir, bonusHp: bonus.hp });
  },

  /** El piso 1 siempre está abierto; los demás piden haber superado el anterior. */
  isTowerFloorUnlocked(n: number): boolean {
    return n <= 1 || progression.profile.roomsCleared.includes(towerLevelId(n - 1));
  },

  startTower(scene: Phaser.Scene, floor: number): void {
    metaBus.emit('OnModeSelected', { mode: 'torre' });
    this.startLevel(scene, towerLevelId(floor));
  },
};
