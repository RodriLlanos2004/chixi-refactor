import { Events } from './events.js';

// ---------------------------------------------------------------------------
// Almacenamiento. El juego no depende de localStorage directamente: si el
// navegador lo bloquea (modo privado, cuota llena), se usa memoria y el juego
// sigue funcionando. Disponibilidad antes que persistencia.
// ---------------------------------------------------------------------------
export class MemoryStorage {
  constructor() { this.map = new Map(); }
  get(k) { return this.map.has(k) ? this.map.get(k) : null; }
  set(k, v) { this.map.set(k, String(v)); return true; }
  remove(k) { this.map.delete(k); }
  get persistent() { return false; }
}

export class WebStorage {
  constructor(ls) { this.ls = ls; }
  get(k) { try { return this.ls.getItem(k); } catch { return null; } }
  set(k, v) { try { this.ls.setItem(k, v); return true; } catch { return false; } }
  remove(k) { try { this.ls.removeItem(k); } catch { /* sin acceso */ } }
  get persistent() { return true; }
}

export function createStorage(ls = globalThis.localStorage) {
  try {
    ls.setItem('__chixi_probe', '1');
    ls.removeItem('__chixi_probe');
    return new WebStorage(ls);
  } catch {
    return new MemoryStorage();
  }
}

// ---------------------------------------------------------------------------
// Firma HMAC-SHA256: detecta si el archivo de guardado fue alterado o se
// corrompio. La llave se genera al azar en la primera ejecucion.
// Limite conocido: en un juego que corre en el equipo del jugador la llave
// vive en el mismo equipo, asi que la firma protege contra corrupcion y
// edicion casual, no contra un atacante decidido (ver manual tecnico).
// ---------------------------------------------------------------------------
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s) => new Uint8Array(s.match(/.{2}/g).map((h) => parseInt(h, 16)));

export class Signer {
  constructor(storage, crypto = globalThis.crypto) {
    this.storage = storage;
    this.crypto = crypto;
    this.key = null;
  }

  async init() {
    let raw = this.storage.get('chixi.k');
    if (!raw || !/^[0-9a-f]{64}$/.test(raw)) {
      raw = hex(this.crypto.getRandomValues(new Uint8Array(32)));
      this.storage.set('chixi.k', raw);
    }
    this.key = await this.crypto.subtle.importKey('raw', unhex(raw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  }

  async sign(text) { return hex(await this.crypto.subtle.sign('HMAC', this.key, enc.encode(text))); }

  async verify(text, sigHex) {
    if (typeof sigHex !== 'string' || !/^[0-9a-f]{64}$/.test(sigHex)) return false;
    return this.crypto.subtle.verify('HMAC', this.key, unhex(sigHex), enc.encode(text));
  }
}

// ---------------------------------------------------------------------------
// Validacion por lista blanca: un dato firmado pero fuera de rango tampoco
// entra al juego. Nunca se usa eval ni se copian campos desconocidos.
// ---------------------------------------------------------------------------
export const SAVE_VERSION = 1;

export function validateProgress(p, maxCheckpoint) {
  const allowed = ['checkpoint', 'resin', 'deaths', 'time', 'best'];
  if (!p || typeof p !== 'object' || Array.isArray(p)) return 'no es un objeto';
  for (const k of Object.keys(p)) if (!allowed.includes(k)) return `campo no permitido: ${k}`;
  if (!Number.isInteger(p.checkpoint) || p.checkpoint < 0 || p.checkpoint > maxCheckpoint) return 'apacheta fuera de rango';
  if (typeof p.resin !== 'number' || !(p.resin >= 0 && p.resin <= 100)) return 'resina fuera de rango';
  if (!Number.isInteger(p.deaths) || p.deaths < 0 || p.deaths > 1e6) return 'caidas fuera de rango';
  if (typeof p.time !== 'number' || !Number.isFinite(p.time) || p.time < 0) return 'tiempo invalido';
  if (p.best !== null && p.best !== undefined && (typeof p.best !== 'number' || !Number.isFinite(p.best) || p.best <= 0)) return 'mejor tiempo invalido';
  return null;
}

// ---------------------------------------------------------------------------
// PATRON ESTRUCTURAL: Facade.
// El juego solo llama save(progreso) y load(). Detras quedan la serializacion,
// la firma, la validacion, las dos ranuras (principal y respaldo) y la
// recuperacion. Si cualquiera de esas piezas cambia, el juego no se entera.
// ---------------------------------------------------------------------------
export class SaveSystem {
  static MAIN = 'chixi.save.a';
  static BACKUP = 'chixi.save.b';

  constructor({ storage, bus, maxCheckpoint, signer }) {
    this.storage = storage;
    this.bus = bus;
    this.maxCheckpoint = maxCheckpoint;
    this.signer = signer ?? new Signer(storage);
    this.ready = false;
    this.lastGood = null;
  }

  async init() { await this.signer.init(); this.ready = true; }

  async save(progress) {
    const err = validateProgress(progress, this.maxCheckpoint);
    if (err) throw new Error(`Progreso invalido: ${err}`);
    const body = JSON.stringify({ v: SAVE_VERSION, p: progress });
    const record = JSON.stringify({ body, sig: await this.signer.sign(body) });
    // Rotacion: la partida principal vigente pasa a respaldo antes de escribir.
    const current = this.storage.get(SaveSystem.MAIN);
    if (current && (await this.#read(current))) this.storage.set(SaveSystem.BACKUP, current);
    const ok = this.storage.set(SaveSystem.MAIN, record);
    this.lastGood = progress;
    this.bus?.emit(Events.SAVED, { ok, persistent: this.storage.persistent && ok });
    return ok;
  }

  // Devuelve el progreso valido mas reciente, o null para partida nueva.
  async load() {
    const main = await this.#read(this.storage.get(SaveSystem.MAIN));
    if (main) return (this.lastGood = main);
    const backup = await this.#read(this.storage.get(SaveSystem.BACKUP));
    const hadMain = this.storage.get(SaveSystem.MAIN) !== null;
    if (backup) {
      if (hadMain) this.bus?.emit(Events.SAVE_RECOVERED, backup);
      this.storage.set(SaveSystem.MAIN, this.storage.get(SaveSystem.BACKUP));
      return (this.lastGood = backup);
    }
    if (hadMain) this.bus?.emit(Events.SAVE_REJECTED, 'principal y respaldo invalidos');
    return null;
  }

  clear() { this.storage.remove(SaveSystem.MAIN); this.storage.remove(SaveSystem.BACKUP); this.lastGood = null; }

  async #read(raw) {
    if (typeof raw !== 'string' || raw.length > 4096) return null;
    let rec;
    try { rec = JSON.parse(raw); } catch { return null; }
    if (!rec || typeof rec.body !== 'string') return null;
    if (!(await this.signer.verify(rec.body, rec.sig))) return null;
    let data;
    try { data = JSON.parse(rec.body); } catch { return null; }
    if (data?.v !== SAVE_VERSION) return null;
    return validateProgress(data.p, this.maxCheckpoint) ? null : data.p;
  }
}
