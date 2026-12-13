// Estaciones del campamento: bendiciones del Alquimista y contratos.
export interface BlessingDef {
  id: string; name: string; desc: string; cost: { gold?: number; essence?: number };
  effect: { startElixir?: number; heroHp?: number };
}
export const BLESSINGS: BlessingDef[] = [
  { id: 'brio', name: 'Poción de Brío', desc: 'Empiezas la próxima batalla con +2 de elixir.', cost: { essence: 60 }, effect: { startElixir: 2 } },
  { id: 'basalto', name: 'Piel de Basalto', desc: 'El héroe tiene +30 de vida en la próxima batalla.', cost: { gold: 200 }, effect: { heroHp: 30 } },
];

export interface ContractDef { id: string; name: string; stat: string; goal: number; reward: { gold: number; essence: number } }
export const CONTRACTS: ContractDef[] = [
  { id: 'ratas', name: 'Limpia la cripta: derrota 30 ratas', stat: 'kill_rata', goal: 30, reward: { gold: 300, essence: 40 } },
  { id: 'muros', name: 'Contra la pared: 10 impactos de empuje', stat: 'wall_slams', goal: 10, reward: { gold: 250, essence: 60 } },
  { id: 'morak', name: 'Derrota a Morak', stat: 'kill_morak', goal: 1, reward: { gold: 500, essence: 80 } },
];
