import { settings } from '../../meta/settings/Settings';

// Sonido hecho por código con Web Audio: efectos sintetizados y dos músicas simples (Gremio y combate).
// No usa archivos, así no hay licencias que revisar; se pueden cambiar por grabaciones más adelante.

export type Sfx =
  | 'disparo' | 'golpe' | 'golpeX2' | 'golpeDebil' | 'choque' | 'muerte' | 'carta' | 'rechazo'
  | 'porton' | 'jefe' | 'aviso' | 'herido' | 'victoria' | 'derrota' | 'toque';

type Music = 'gremio' | 'combate';

const MIN_GAP: Partial<Record<Sfx, number>> = { disparo: 0.07, golpe: 0.045, golpeX2: 0.06, golpeDebil: 0.06, muerte: 0.05, herido: 0.15 };

class SoundImpl {
  private ctx: AudioContext | null = null;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private noiseBuf!: AudioBuffer;
  private last: Partial<Record<Sfx, number>> = {};
  private music: Music | null = null;
  private musicTimer = 0;
  private nextBeat = 0;
  private beat = 0;

  constructor() {
    settings.onChange((s) => {
      if (!this.ctx) return;
      this.sfxBus.gain.value = s.sound ? 0.9 : 0;
      this.musicBus.gain.value = s.music ? 0.32 : 0;
    });
  }

  /** Se llama en el primer toque: los navegadores solo dejan iniciar audio tras un gesto del usuario. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        this.ctx = ctx;
        const comp = ctx.createDynamicsCompressor();
        comp.connect(ctx.destination);
        this.sfxBus = ctx.createGain();
        this.musicBus = ctx.createGain();
        this.sfxBus.connect(comp);
        this.musicBus.connect(comp);
        const s = settings.get();
        this.sfxBus.gain.value = s.sound ? 0.9 : 0;
        this.musicBus.gain.value = s.music ? 0.32 : 0;
        const len = ctx.sampleRate;
        this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        // un sonido vacío dentro del gesto desbloquea iOS
        const src = ctx.createBufferSource();
        src.buffer = ctx.createBuffer(1, 1, 22050);
        src.connect(ctx.destination);
        src.start(0);
        if (this.music) this.startMusicLoop();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  vibrate(ms: number): void {
    if (!settings.get().vibration) return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* sin vibración (Safari en iPhone no la permite) */
    }
  }

  play(name: Sfx): void {
    const ctx = this.ctx;
    if (!ctx || !settings.get().sound) return;
    const now = ctx.currentTime;
    const gap = MIN_GAP[name];
    if (gap && now - (this.last[name] ?? -1) < gap) return;
    this.last[name] = now;
    switch (name) {
      case 'disparo': this.tone(now, 900, 620, 0.06, 'triangle', 0.05); break;
      case 'golpe': this.noise(now, 0.05, 0.1, 1800, 'bandpass'); this.tone(now, 230, 120, 0.06, 'sine', 0.12); break;
      case 'golpeX2':
        this.noise(now, 0.06, 0.13, 2600, 'bandpass');
        this.tone(now, 260, 130, 0.07, 'sine', 0.14);
        this.tone(now + 0.01, 1320, 1500, 0.09, 'square', 0.05);
        break;
      case 'golpeDebil': this.tone(now, 150, 100, 0.07, 'sine', 0.1); break;
      case 'choque':
        this.noise(now, 0.22, 0.32, 500, 'lowpass');
        this.tone(now, 95, 38, 0.24, 'sine', 0.4);
        this.noise(now + 0.03, 0.14, 0.12, 3000, 'highpass');
        break;
      case 'muerte': this.noise(now, 0.14, 0.12, 2200, 'highpass'); this.tone(now, 520, 160, 0.14, 'triangle', 0.1); break;
      case 'carta':
        this.noise(now, 0.22, 0.12, 600, 'bandpass', 2400);
        this.tone(now + 0.05, 660, 660, 0.18, 'sine', 0.08);
        this.tone(now + 0.11, 990, 990, 0.2, 'sine', 0.06);
        break;
      case 'rechazo': this.tone(now, 190, 170, 0.08, 'square', 0.05); this.tone(now + 0.1, 150, 130, 0.1, 'square', 0.05); break;
      case 'porton': this.noise(now, 0.7, 0.18, 260, 'lowpass'); this.tone(now, 110, 82, 0.7, 'sawtooth', 0.05); break;
      case 'jefe':
        this.tone(now, 95, 55, 1.1, 'sawtooth', 0.16, 500);
        this.tone(now, 72, 48, 1.1, 'sawtooth', 0.12, 400);
        this.noise(now, 0.9, 0.12, 400, 'lowpass');
        break;
      case 'aviso': this.tone(now, 420, 900, 0.35, 'square', 0.04); break;
      case 'herido': this.tone(now, 220, 80, 0.16, 'sawtooth', 0.12, 1200); break;
      case 'victoria': [523, 659, 784, 1047].forEach((f, i) => this.tone(now + i * 0.12, f, f, 0.35, 'triangle', 0.1)); break;
      case 'derrota': [440, 349, 294, 220].forEach((f, i) => this.tone(now + i * 0.18, f, f * 0.98, 0.4, 'triangle', 0.09)); break;
      case 'toque': this.tone(now, 760, 700, 0.035, 'sine', 0.05); break;
    }
  }

  setMusic(m: Music | null): void {
    if (this.music === m) return;
    this.music = m;
    window.clearInterval(this.musicTimer);
    this.musicTimer = 0;
    if (m && this.ctx) this.startMusicLoop();
  }

  // ---------- Síntesis ----------

  private tone(t: number, f0: number, f1: number, dur: number, type: OscillatorType, vol: number, lowpass = 0, bus = this.sfxBus): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out: AudioNode = g;
    if (lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      g.connect(f);
      out = f;
    }
    o.connect(g);
    out.connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(t: number, dur: number, vol: number, freq: number, type: BiquadFilterType, freqTo = 0): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  // ---------- Música ----------
  // La menor: i - VI - III - VII. El Gremio va lento con acordes suaves; el combate lleva un bajo pulsante.

  private startMusicLoop(): void {
    const ctx = this.ctx!;
    this.nextBeat = ctx.currentTime + 0.1;
    this.beat = 0;
    window.clearInterval(this.musicTimer);
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 100);
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.music) return;
    const combat = this.music === 'combate';
    const spb = combat ? 60 / 112 / 2 : 60 / 72; // segundos por pulso
    const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
    while (this.nextBeat < ctx.currentTime + 0.3) {
      const t = this.nextBeat;
      const perChord = combat ? 16 : 4;
      const chord = chords[Math.floor(this.beat / perChord) % chords.length];
      const inChord = this.beat % perChord;
      if (inChord === 0) {
        const len = spb * perChord;
        for (const f of chord) this.tone(t, f, f, len, 'triangle', combat ? 0.035 : 0.05, 900, this.musicBus);
      }
      if (combat) {
        const root = chord[0] / 2;
        this.tone(t, root, root, spb * 0.8, 'sawtooth', inChord % 4 === 0 ? 0.09 : 0.05, 420, this.musicBus);
        if (inChord % 8 === 6) this.tone(t, chord[2] * 2, chord[2] * 2, spb, 'sine', 0.03, 0, this.musicBus);
      } else {
        const note = chord[(this.beat * 2 + 1) % 3] * 2;
        this.tone(t + spb * 0.5, note, note, spb * 1.6, 'sine', 0.035, 0, this.musicBus);
      }
      this.nextBeat += spb;
      this.beat++;
    }
  }
}

export const sound = new SoundImpl();
