import { Events } from './events.js';

// Logica de dominio de la antorcha: resina de 0 a 100 y encendido.
// Gobierna una "luz de motor" igual que un componente de Unity gobierna su Light.
export const RESIN = Object.freeze({ MAX: 100, PER_SECOND: 9, LOW: 25, YARETA: 45 });

export class EngineLight {
  // Simula el tipo del motor: no emite eventos, solo expone campos.
  constructor() { this.enabled = false; this.intensity = 1.2; }
}

export class Torch {
  constructor(light, bus, resin = RESIN.MAX) {
    this.light = light;
    this.bus = bus;
    this.resin = resin;
    this.lowWarned = false;
  }

  toggle() {
    this.light.enabled = !this.light.enabled && this.resin > 0;
    return this.light.enabled;
  }

  consume(dt) {
    if (!this.light.enabled) return;
    this.resin = Math.max(0, this.resin - RESIN.PER_SECOND * dt);
    if (this.resin <= RESIN.LOW && !this.lowWarned) {
      this.lowWarned = true;
      this.bus?.emit(Events.RESIN_LOW, this.resin);
    }
    if (this.resin === 0) this.light.enabled = false;
  }

  refill(amount) {
    this.resin = Math.min(RESIN.MAX, this.resin + amount);
    if (this.resin > RESIN.LOW) this.lowWarned = false;
    this.bus?.emit(Events.RESIN_REFILL, this.resin);
  }
}

// PATRON ESTRUCTURAL: Adapter.
// Traduce la luz del motor (campos sin eventos) a la interfaz que el dominio
// necesita: isLit y un evento cuando cambia. Es el unico punto que consulta la
// luz por cuadro; las losas reciben la notificacion y no sondean nada.
export class LightAdapter {
  static THRESHOLD = 0.1;

  constructor(light, bus) {
    this.light = light;
    this.bus = bus;
    this.last = this.isLit;
    this.polls = 0;
  }

  get isLit() { return this.light.enabled && this.light.intensity > LightAdapter.THRESHOLD; }

  poll() {
    this.polls++;
    const now = this.isLit;
    if (now === this.last) return false;
    this.last = now;
    this.bus.emit(Events.LIGHT_CHANGED, now);
    return true;
  }
}
