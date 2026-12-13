// Bucle de paso fijo: la simulación avanza siempre en pasos iguales,
// independiente de los FPS del dispositivo.
export class FixedStep {
  private acc = 0;
  constructor(private readonly dt: number, private readonly maxSteps = 5) {}

  advance(deltaSeconds: number, step: (dt: number) => void): void {
    this.acc += Math.min(deltaSeconds, 0.25);
    let n = 0;
    while (this.acc >= this.dt && n < this.maxSteps) {
      step(this.dt);
      this.acc -= this.dt;
      n++;
    }
    if (n === this.maxSteps) this.acc = 0;
  }
}
