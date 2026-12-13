// Elementos y ventajas: cada elemento hace doble daño al que vence y la mitad al que lo vence.
export type Element = 'neutro' | 'fuego' | 'agua' | 'piedra' | 'bruma';

export const ELEMENTS: Record<Element, { name: string; color: number; css: string }> = {
  neutro: { name: 'Neutro', color: 0xb8b0c4, css: '#d8d0e0' },
  fuego: { name: 'Fuego', color: 0xff7a2a, css: '#ff9a4a' },
  agua: { name: 'Agua / Hielo', color: 0x5ab8ff, css: '#8fd0ff' },
  piedra: { name: 'Piedra', color: 0xc8a878, css: '#e0c898' },
  bruma: { name: 'Bruma', color: 0xb46cf2, css: '#d0a0ff' },
};

// atacante -> elemento al que vence
const BEATS: Partial<Record<Element, Element>> = { agua: 'fuego', fuego: 'bruma', bruma: 'piedra', piedra: 'agua' };

export const BEATS_TEXT = ['Agua apaga Fuego', 'Fuego disipa Bruma', 'Bruma erosiona Piedra', 'Piedra contiene Agua'];

export function elementMult(attacker: Element, defender: Element): number {
  if (attacker === 'neutro' || defender === 'neutro') return 1;
  if (BEATS[attacker] === defender) return 2;
  if (BEATS[defender] === attacker) return 0.5;
  return 1;
}
