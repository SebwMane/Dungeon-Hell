import { beforeEach, describe, expect, it } from 'vitest';
import { progression, upgradeCost, xpToNext } from '../src/meta/progression/RewardAndProgressionService';
import { REWARD_TABLES } from '../src/data/rewards';
import { defaultProfile } from '../src/meta/save/SaveService';

const emptyStats = () => ({ time: 0, kills: 0, killsByType: {}, damageTaken: 0, wallSlams: 0, multiHits: 0, cardsPlayed: 0, superEffective: 0, hazardKills: 0 });

describe('progresión', () => {
  beforeEach(() => { progression.profile = defaultProfile(); });

  it('ganar marca la sala como superada y suma trofeos', () => {
    progression.recordBattle(emptyStats(), true, 'umbral');
    expect(progression.profile.roomsCleared).toContain('umbral');
    expect(progression.profile.trophies).toBe(30);
  });

  it('reclamar recompensas suma oro, esencia, llaves y fragmentos', () => {
    const r = REWARD_TABLES.umbral_boss;
    const gold = progression.profile.gold;
    progression.claim('umbral_boss');
    expect(progression.profile.gold).toBe(gold + r.gold);
    expect(progression.profile.keys).toBe(r.keys);
    expect(progression.profile.cards.escudero.fragments).toBe(20);
  });

  it('la experiencia sube de nivel y guarda el sobrante', () => {
    expect(progression.addXp(xpToNext(1) + 10)).toBe(true);
    expect(progression.profile.level).toBe(2);
    expect(progression.profile.xp).toBe(10);
  });

  it('mejorar una carta cobra fragmentos y oro', () => {
    const cost = upgradeCost(1);
    expect(progression.upgrade('escudero')).toBe(false);
    progression.profile.cards.escudero.fragments = cost.fragments;
    progression.profile.gold = cost.gold;
    expect(progression.upgrade('escudero')).toBe(true);
    expect(progression.profile.cards.escudero.level).toBe(2);
    expect(progression.profile.gold).toBe(0);
  });

  it('los contratos se cobran una sola vez', () => {
    progression.recordBattle({ ...emptyStats(), killsByType: { morak: 1 } }, true, 'umbral');
    expect(progression.claimContract('morak')).toBe(true);
    expect(progression.claimContract('morak')).toBe(false);
  });
});

describe('derrota', () => {
  beforeEach(() => { progression.profile = defaultProfile(); });

  it('perder da oro y experiencia según los enemigos derrotados, con tope', () => {
    const gold = progression.profile.gold;
    const r = progression.recordBattle({ ...emptyStats(), kills: 12 }, false, 'umbral');
    expect(r).toEqual({ gold: 120, xp: 72, leveledUp: false });
    expect(progression.profile.gold).toBe(gold + 120);
    expect(progression.profile.roomsCleared).not.toContain('umbral');
    expect(progression.consolation({ ...emptyStats(), kills: 999 })).toEqual({ gold: 400, xp: 150 });
  });

  it('ganar no da premio de consolación', () => {
    expect(progression.recordBattle(emptyStats(), true, 'umbral')).toBeNull();
  });
});
