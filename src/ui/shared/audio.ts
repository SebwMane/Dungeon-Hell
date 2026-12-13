// Sonido sintetizado con WebAudio: no necesita archivos y pesa casi nada.
// El contexto se crea con el primer toque del jugador (los navegadores lo exigen).

export type Sfx =
  | 'click' | 'shot' | 'hit' | 'crit' | 'enemyDie' | 'heroHurt' | 'card' | 'reject'
  | 'slam' | 'hazard' | 'gate' | 'wave' | 'boss' | 'telegraph' | 'victory' | 'defeat' | 'coin' | 'upgrade';

const MUTE_KEY = 'umbral-audio-mute';

class AudioService {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private drone: { stop: () => void } | null = null;
  private last = new Map<Sfx, number>();
  muted = readMute();

  /** Se llama en el primer gesto del jugador. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try { localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0'); } catch { /* sin almacenamiento */ }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  play(name: Sfx): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    // Evita saturar con el mismo sonido en el mismo instante (muchas flechas o golpes).
    const now = ctx.currentTime;
    const minGap = name === 'shot' || name === 'hit' ? 0.05 : 0.03;
    if (now - (this.last.get(name) ?? -1) < minGap) return;
    this.last.set(name, now);
    const t = now + 0.005;
    switch (name) {
      case 'click': this.tone(t, 660, 880, 0.06, 'square', 0.12); break;
      case 'shot': this.noise(t, 0.06, 2400, 0.08, 'bandpass'); this.tone(t, 900, 500, 0.05, 'triangle', 0.05); break;
      case 'hit': this.noise(t, 0.05, 1200, 0.12, 'bandpass'); break;
      case 'crit': this.tone(t, 520, 1040, 0.12, 'square', 0.12); this.noise(t, 0.08, 1800, 0.12, 'bandpass'); break;
      case 'enemyDie': this.tone(t, 300, 80, 0.22, 'sawtooth', 0.12); this.noise(t, 0.18, 600, 0.12, 'lowpass'); break;
      case 'heroHurt': this.tone(t, 220, 110, 0.18, 'square', 0.18); break;
      case 'card': this.tone(t, 400, 800, 0.12, 'triangle', 0.16); this.tone(t + 0.06, 600, 1200, 0.12, 'triangle', 0.1); break;
      case 'reject': this.tone(t, 180, 160, 0.14, 'square', 0.12); break;
      case 'slam': this.noise(t, 0.25, 300, 0.35, 'lowpass'); this.tone(t, 90, 40, 0.25, 'sine', 0.35); break;
      case 'hazard': this.noise(t, 0.4, 900, 0.2, 'lowpass'); this.tone(t, 160, 60, 0.35, 'sawtooth', 0.12); break;
      case 'gate': this.tone(t, 110, 70, 0.6, 'sawtooth', 0.12); this.noise(t, 0.6, 400, 0.15, 'lowpass'); this.arp(t + 0.3, [523, 659, 784], 0.1, 0.12); break;
      case 'wave': this.tone(t, 196, 196, 0.25, 'sawtooth', 0.1); this.tone(t + 0.18, 262, 262, 0.3, 'sawtooth', 0.1); break;
      case 'boss': this.tone(t, 82, 55, 1.4, 'sawtooth', 0.22); this.noise(t, 1.2, 200, 0.2, 'lowpass'); break;
      case 'telegraph': this.tone(t, 300, 600, 0.35, 'square', 0.08); break;
      case 'victory': this.arp(t, [523, 659, 784, 1047], 0.13, 0.18); break;
      case 'defeat': this.arp(t, [392, 330, 262, 196], 0.2, 0.16, 'triangle'); break;
      case 'coin': this.arp(t, [988, 1319], 0.07, 0.12, 'square'); break;
      case 'upgrade': this.arp(t, [523, 784, 1047, 1568], 0.08, 0.14, 'triangle'); break;
    }
  }

  /** Bajo grave y continuo durante la batalla, para dar ambiente. */
  startDrone(theme: 'piedra' | 'lava' | 'torre'): void {
    this.stopDrone();
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const base = theme === 'lava' ? 55 : theme === 'torre' ? 61.7 : 49;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(0.05, ctx.currentTime, 1.5);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    const oscs = [base, base * 1.5, base * 2.01].map((f) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(lp);
      o.start();
      return o;
    });
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.frequency.value = 0.12;
    lfoG.gain.value = 160;
    lfo.connect(lfoG).connect(lp.frequency);
    lfo.start();
    lp.connect(g).connect(this.master);
    this.drone = {
      stop: () => {
        const n = ctx.currentTime;
        g.gain.setTargetAtTime(0, n, 0.3);
        for (const o of [...oscs, lfo]) o.stop(n + 1.5);
      },
    };
  }

  stopDrone(): void {
    this.drone?.stop();
    this.drone = null;
  }

  private tone(t: number, f0: number, f1: number, dur: number, type: OscillatorType, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(t: number, dur: number, freq: number, vol: number, type: BiquadFilterType): void {
    const ctx = this.ctx!;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t);
  }

  private arp(t: number, notes: number[], step: number, vol: number, type: OscillatorType = 'square'): void {
    notes.forEach((f, i) => this.tone(t + i * step, f, f, step * 1.6, type, vol));
  }
}

function readMute(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

export const audio = new AudioService();
