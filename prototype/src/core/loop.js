import { Events } from './events.js';

// Bucle de tiempo real con paso fijo de 1/60 s.
// - La simulacion siempre avanza en pasos de 16.6 ms: mismo resultado en un
//   equipo rapido que en uno lento.
// - El tiempo acumulado se limita: si la pestana estuvo en segundo plano, no se
//   simulan cientos de pasos de golpe ("espiral de la muerte").
// - Un error dentro de un cuadro no tumba el juego: se reporta y el juego
//   regresa al ultimo punto seguro.
export const STEP = 1 / 60;
export const MAX_FRAME = 0.25;
export const MAX_STEPS = 5;

export class FixedStepLoop {
  constructor({ update, render, onFault, now = () => performance.now() }) {
    this.update = update;
    this.render = render;
    this.onFault = onFault;
    this.now = now;
    this.acc = 0;
    this.last = null;
    this.faults = 0;
    this.steps = 0;
  }

  frame(t = this.now()) {
    const start = this.now();
    let dt = this.last === null ? STEP : (t - this.last) / 1000;
    this.last = t;
    dt = Math.min(Math.max(dt, 0), MAX_FRAME);
    this.acc += dt;
    let n = 0;
    try {
      while (this.acc >= STEP && n < MAX_STEPS) { this.update(STEP); this.acc -= STEP; n++; this.steps++; }
      if (n === MAX_STEPS) this.acc = 0;
      this.render(this.acc / STEP);
    } catch (err) {
      this.faults++;
      this.acc = 0;
      this.onFault?.(err);
    }
    return { steps: n, cpuMs: this.now() - start };
  }
}

// Degradacion controlada: si el promedio del cuadro supera el presupuesto, baja
// la calidad del reflejo en lugar de perder fluidez; si sobra holgura, la sube.
// Usa histeresis para no oscilar entre niveles.
export const QUALITY = Object.freeze([
  { name: 'Alta', reflection: 1, particles: 1, blur: true },
  { name: 'Media', reflection: 0.5, particles: 0.5, blur: false },
  { name: 'Baja', reflection: 0, particles: 0.25, blur: false },
]);

export class QualityGovernor {
  constructor(bus, { budgetMs = 16.6, window = 90, start = 0 } = {}) {
    this.bus = bus;
    this.budgetMs = budgetMs;
    this.window = window;
    this.level = start;
    this.samples = [];
    this.sum = 0;
  }

  get settings() { return QUALITY[this.level]; }
  get average() { return this.samples.length ? this.sum / this.samples.length : 0; }

  sample(frameMs) {
    this.samples.push(frameMs);
    this.sum += frameMs;
    if (this.samples.length > this.window) this.sum -= this.samples.shift();
    if (this.samples.length < this.window) return this.level;
    const avg = this.average;
    if (avg > this.budgetMs && this.level < QUALITY.length - 1) this.#set(this.level + 1);
    else if (avg < this.budgetMs * 0.5 && this.level > 0) this.#set(this.level - 1);
    return this.level;
  }

  #set(level) {
    this.level = level;
    this.samples = [];
    this.sum = 0;
    this.bus?.emit(Events.QUALITY_CHANGED, QUALITY[level]);
  }
}
