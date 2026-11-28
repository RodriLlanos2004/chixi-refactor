import { Events } from './events.js';

// Producto abstracto: una losa que solo existe cuando la antorcha la revela.
export class Slab {
  constructor({ id, x, y, w }) {
    this.id = id; this.x = x; this.y = y; this.w = w; this.h = 10;
    this.solid = false;
    this.reveal = 0; // 0 a 1, para el desvanecimiento visual
  }
  get kind() { return 'abstract'; }
  onLight(lit) { this.solid = lit; }
  update(dt) {
    const target = this.solid ? 1 : 0;
    this.reveal += Math.sign(target - this.reveal) * Math.min(Math.abs(target - this.reveal), dt * 5);
  }
}

// Productos concretos.
export class BridgeSlab extends Slab { get kind() { return 'bridge'; } }
export class StepSlab extends Slab {
  constructor(d) { super(d); this.h = 14; }
  get kind() { return 'step'; }
}
export class MonolithSlab extends Slab {
  constructor(d) { super(d); this.h = 26; }
  get kind() { return 'monolith'; }
  // El monolito tarda mas en desaparecer: da margen al jugador al quedarse sin luz.
  onLight(lit) { if (lit) { this.solid = true; this.fadeTimer = 0; } else this.fadeTimer = 0.35; }
  update(dt) {
    if (this.fadeTimer > 0) { this.fadeTimer -= dt; if (this.fadeTimer <= 0) this.solid = false; }
    super.update(dt);
  }
}

// PATRON CREACIONAL: Factory Method.
// create() es el metodo fabrica: la subclase decide la clase concreta.
// spawn() es la operacion que lo usa y deja la losa suscrita a la luz.
export class SlabFactory {
  create() { throw new Error('SlabFactory.create es abstracto'); }

  spawn(data, bus, isLit) {
    const slab = this.create(data);
    bus.on(Events.LIGHT_CHANGED, (lit) => slab.onLight(lit));
    slab.onLight(isLit);
    return slab;
  }
}

export class ReflectedSlabFactory extends SlabFactory {
  static KINDS = { bridge: BridgeSlab, step: StepSlab, monolith: MonolithSlab };

  create(data) {
    const Cls = ReflectedSlabFactory.KINDS[data.kind];
    if (!Cls) throw new Error(`Tipo de losa desconocido: ${data.kind}`);
    return new Cls(data);
  }
}
