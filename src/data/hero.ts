export const HERO = {
  hp: 110,
  radius: 22,
  moveSpeed: 330,
  stopDelay: 0.12,
  arrow: { damage: 11, speed: 720, radius: 5 },
  // Cadencia: intervalo entre disparos según el tiempo detenido.
  fireIntervalStart: 0.55,
  fireIntervalMin: 0.22,
  rampTime: 2.5,
  ricochetRange: 130,
};

export interface UpgradeDef { id: string; name: string; desc: string }
export const UPGRADES: Record<string, UpgradeDef> = {
  perforante: { id: 'perforante', name: 'Flechas perforantes', desc: 'Cada flecha atraviesa a un enemigo extra.' },
};
