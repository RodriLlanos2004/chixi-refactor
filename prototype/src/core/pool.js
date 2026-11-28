// PATRON CREACIONAL: Object Pool.
// Las ondas del agua y las chispas de la antorcha aparecen decenas de veces por
// segundo. Crear y desechar objetos en cada cuadro alimenta al recolector de
// basura, que puede pausar el juego varios milisegundos y romper el cuadro de
// 16.6 ms. El pool reserva los objetos una vez y los reutiliza.
export class ObjectPool {
  constructor(factory, reset, size) {
    this.factory = factory;
    this.reset = reset;
    this.free = [];
    this.active = [];
    this.created = 0;
    this.capacity = size;
    for (let i = 0; i < size; i++) { this.free.push(factory()); this.created++; }
  }

  // Si el pool esta lleno se recicla el objeto mas viejo en vez de crear otro:
  // el costo por cuadro queda acotado aunque haya una rafaga de efectos.
  acquire(...args) {
    const obj = this.free.length ? this.free.pop() : this.active.shift();
    this.reset(obj, ...args);
    this.active.push(obj);
    return obj;
  }

  update(dt, alive) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const o = this.active[i];
      if (!alive(o, dt)) { this.active.splice(i, 1); this.free.push(o); }
    }
  }

  get inUse() { return this.active.length; }
}
