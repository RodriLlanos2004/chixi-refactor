// PATRON DE COMPORTAMIENTO: Observer.
// Los sistemas publican hechos (la luz cambio, se toco una apacheta) y los
// interesados se suscriben sin conocer a quien los emite. Un suscriptor que
// falla no detiene a los demas: el error se aisla y se reporta.
export class EventBus {
  constructor(onError = () => {}) {
    this.handlers = new Map();
    this.onError = onError;
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
    return () => this.handlers.get(type).delete(fn);
  }

  emit(type, payload) {
    const set = this.handlers.get(type);
    if (!set) return 0;
    let delivered = 0;
    for (const fn of set) {
      try { fn(payload); delivered++; } catch (err) { this.onError(err, type); }
    }
    return delivered;
  }
}

export const Events = Object.freeze({
  LIGHT_CHANGED: 'light:changed',
  RESIN_LOW: 'resin:low',
  RESIN_REFILL: 'resin:refill',
  CHECKPOINT: 'checkpoint:reached',
  SAVED: 'save:done',
  SAVE_RECOVERED: 'save:recovered',
  SAVE_REJECTED: 'save:rejected',
  PLAYER_DIED: 'player:died',
  ZONE_COMPLETE: 'zone:complete',
  QUALITY_CHANGED: 'quality:changed',
  FRAME_FAULT: 'frame:fault',
});
