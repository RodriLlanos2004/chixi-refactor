// Pruebas del prototipo. Cada prueba cita el requisito que verifica (RF/RNF del
// documento final) para mantener la trazabilidad que pide REQM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus, Events } from '../src/core/events.js';
import { InputHandler, buildIntent, replay } from '../src/core/commands.js';
import { PlayerStateMachine, PlayerStates, createPlayer } from '../src/core/playerStates.js';
import { EngineLight, Torch, LightAdapter, RESIN } from '../src/core/torch.js';
import { ReflectedSlabFactory, MonolithSlab } from '../src/core/platforms.js';
import { ObjectPool } from '../src/core/pool.js';
import { SaveSystem, MemoryStorage, createStorage, validateProgress } from '../src/core/save.js';
import { FixedStepLoop, QualityGovernor, STEP, MAX_STEPS } from '../src/core/loop.js';
import { Game } from '../src/core/game.js';
import { ZONE1, ISLAND_TOP, validateLevel } from '../src/core/level.js';

const still = { dir: 0, jump: false, torch: false };

// ---------- State ----------
test('RF-01 el jugador inicia en Idle y camina con una direccion', () => {
  const p = createPlayer(); p.grounded = true;
  const fsm = new PlayerStateMachine(p);
  assert.equal(fsm.current, PlayerStates.Idle);
  assert.equal(fsm.update({ ...still, dir: 1 }), 'Walk');
  assert.equal(p.vx > 0, true);
});

test('RF-01 saltar desde el suelo pasa a Jump y luego a Fall al bajar', () => {
  const p = createPlayer(); p.grounded = true;
  const fsm = new PlayerStateMachine(p);
  assert.equal(fsm.update({ ...still, jump: true }), 'Jump');
  assert.ok(p.vy < 0);
  p.vy = 10; p.grounded = false;
  assert.equal(fsm.update(still), 'Fall');
  p.grounded = true;
  assert.equal(fsm.update(still), 'Idle');
});

test('RNF-04 los estados son instancias unicas: ninguna transicion crea objetos', () => {
  const p = createPlayer(); p.grounded = true;
  const fsm = new PlayerStateMachine(p);
  fsm.update({ ...still, dir: 1 });
  const walk = fsm.current;
  fsm.update(still); fsm.update({ ...still, dir: 1 });
  assert.equal(fsm.current, walk);
});

// ---------- Command ----------
test('RF-02 las teclas se traducen a comandos y se pueden reasignar', () => {
  const input = new InputHandler();
  input.keyDown('ArrowRight');
  assert.deepEqual(input.poll(), { dir: 1, jump: false, torch: false });
  input.rebind('KeyL', 'torch');
  input.keyDown('KeyL');
  assert.equal(input.poll().torch, true);
  assert.throws(() => input.rebind('KeyX', 'volar'), /desconocido/);
});

test('RF-02 saltar y antorcha se disparan una sola vez aunque la tecla siga presionada', () => {
  const input = new InputHandler();
  input.keyDown('Space');
  assert.equal(input.poll().jump, true);
  input.keyDown('Space');
  assert.equal(input.poll().jump, false);
});

test('RF-02 una partida grabada se reproduce igual (determinismo)', () => {
  const input = new InputHandler();
  input.startRecording();
  input.keyDown('KeyD'); input.poll(); input.keyDown('KeyE'); input.poll(); input.keyUp('KeyD'); input.poll();
  const rec = input.stopRecording();
  const intents = [...replay(rec)];
  assert.deepEqual(intents.map((i) => i.dir), [1, 1, 0]);
  assert.equal(intents[1].torch, true);
  assert.deepEqual(buildIntent(['moveLeft', 'moveRight']).dir, 0);
});

// ---------- Observer ----------
test('RNF-02 un suscriptor que falla no impide que los demas reciban el evento', () => {
  const errors = [];
  const bus = new EventBus((e) => errors.push(e.message));
  let got = 0;
  bus.on('x', () => { throw new Error('boom'); });
  bus.on('x', () => got++);
  assert.equal(bus.emit('x'), 1);
  assert.equal(got, 1);
  assert.deepEqual(errors, ['boom']);
});

// ---------- Adapter y antorcha ----------
test('RF-03 la antorcha gasta resina solo encendida y se apaga en 0', () => {
  const light = new EngineLight();
  const torch = new Torch(light, new EventBus(), 1);
  torch.consume(1);
  assert.equal(torch.resin, 1);
  torch.toggle();
  torch.consume(1);
  assert.equal(torch.resin, 0);
  assert.equal(light.enabled, false);
  assert.equal(torch.toggle(), false, 'sin resina no enciende');
});

test('RF-03 la alerta de resina baja se emite una sola vez', () => {
  const bus = new EventBus();
  let n = 0; bus.on(Events.RESIN_LOW, () => n++);
  const torch = new Torch(new EngineLight(), bus, RESIN.LOW + 1);
  torch.toggle();
  for (let i = 0; i < 10; i++) torch.consume(0.1);
  assert.equal(n, 1);
});

test('RNF-04 el Adapter notifica solo cuando la luz cambia', () => {
  const bus = new EventBus();
  const light = new EngineLight();
  const adapter = new LightAdapter(light, bus);
  let n = 0; bus.on(Events.LIGHT_CHANGED, () => n++);
  for (let i = 0; i < 100; i++) adapter.poll();
  assert.equal(n, 0);
  light.enabled = true; adapter.poll(); adapter.poll();
  assert.equal(n, 1);
  light.intensity = 0.05; adapter.poll();
  assert.equal(adapter.isLit, false);
  assert.equal(n, 2);
});

// ---------- Factory Method ----------
test('RF-04 la fabrica crea cada tipo de losa y rechaza tipos desconocidos', () => {
  const f = new ReflectedSlabFactory();
  for (const kind of ['bridge', 'step', 'monolith']) assert.equal(f.create({ kind, x: 0, y: 0, w: 10 }).kind, kind);
  assert.throws(() => f.create({ kind: 'lava', x: 0, y: 0, w: 10 }), /desconocido/);
});

test('RF-04 las losas creadas quedan suscritas a la luz', () => {
  const bus = new EventBus();
  const slab = new ReflectedSlabFactory().spawn({ kind: 'bridge', x: 0, y: 0, w: 10 }, bus, false);
  assert.equal(slab.solid, false);
  bus.emit(Events.LIGHT_CHANGED, true);
  assert.equal(slab.solid, true);
});

test('RF-04 el monolito da 0.35 s de margen al apagarse la luz', () => {
  const m = new MonolithSlab({ x: 0, y: 0, w: 10 });
  m.onLight(true); m.onLight(false);
  m.update(0.2); assert.equal(m.solid, true);
  m.update(0.2); assert.equal(m.solid, false);
});

// ---------- Object Pool ----------
test('RNF-04 el pool no crea objetos nuevos aunque se pidan mas de su capacidad', () => {
  const pool = new ObjectPool(() => ({ v: 0 }), (o, v) => { o.v = v; }, 8);
  for (let i = 0; i < 1000; i++) pool.acquire(i);
  assert.equal(pool.created, 8);
  assert.equal(pool.inUse, 8);
  pool.update(0, () => false);
  assert.equal(pool.inUse, 0);
  assert.equal(pool.free.length, 8);
});

// ---------- Facade de guardado: seguridad ----------
async function freshSaves(storage = new MemoryStorage(), bus = new EventBus()) {
  const s = new SaveSystem({ storage, bus, maxCheckpoint: 3 });
  await s.init();
  return s;
}
const good = { checkpoint: 2, resin: 55.5, deaths: 1, time: 40.2, best: null };

test('RNF-01 guardar y cargar devuelve el mismo progreso', async () => {
  const s = await freshSaves();
  await s.save(good);
  assert.deepEqual(await s.load(), good);
});

test('RNF-01 un archivo editado a mano se rechaza por la firma HMAC', async () => {
  const storage = new MemoryStorage();
  const bus = new EventBus();
  let rejected = 0; bus.on(Events.SAVE_REJECTED, () => rejected++);
  const s = await freshSaves(storage, bus);
  await s.save(good);
  const rec = JSON.parse(storage.get(SaveSystem.MAIN));
  rec.body = rec.body.replace('"resin":55.5', '"resin":100');
  storage.set(SaveSystem.MAIN, JSON.stringify(rec));
  storage.remove(SaveSystem.BACKUP);
  assert.equal(await s.load(), null);
  assert.equal(rejected, 1);
});

test('RNF-01 datos fuera de rango no entran aunque esten bien formados', () => {
  assert.match(validateProgress({ ...good, checkpoint: 9 }, 3), /apacheta/);
  assert.match(validateProgress({ ...good, resin: 999 }, 3), /resina/);
  assert.match(validateProgress({ ...good, admin: true }, 3), /no permitido/);
  assert.match(validateProgress([], 3), /objeto/);
  assert.equal(validateProgress(good, 3), null);
});

test('RNF-01 save rechaza progreso invalido en lugar de escribirlo', async () => {
  const s = await freshSaves();
  await assert.rejects(() => s.save({ ...good, resin: -5 }), /invalido/);
});

// ---------- Disponibilidad ----------
test('RNF-02 si la partida principal se corrompe, se recupera el respaldo', async () => {
  const storage = new MemoryStorage();
  const bus = new EventBus();
  let recovered = null; bus.on(Events.SAVE_RECOVERED, (p) => { recovered = p; });
  const s = await freshSaves(storage, bus);
  await s.save({ ...good, checkpoint: 1 });
  await s.save({ ...good, checkpoint: 2 });
  storage.set(SaveSystem.MAIN, '{"body":"basura');
  const p = await s.load();
  assert.equal(p.checkpoint, 1);
  assert.equal(recovered.checkpoint, 1);
  assert.equal((await s.load()).checkpoint, 1, 'el respaldo se restaura como principal');
});

test('RNF-02 sin localStorage el juego usa memoria y sigue funcionando', async () => {
  const broken = { setItem() { throw new Error('QuotaExceeded'); }, getItem() { throw new Error('denied'); }, removeItem() {} };
  const storage = createStorage(broken);
  assert.equal(storage.persistent, false);
  const s = await freshSaves(storage);
  assert.equal(await s.save(good), true);
  assert.deepEqual(await s.load(), good);
});

test('RNF-02 un error dentro del cuadro se aisla y el bucle sigue', () => {
  let t = 0; const faults = [];
  let n = 0;
  const loop = new FixedStepLoop({
    update: () => { n++; if (n === 3) throw new Error('fallo'); },
    render: () => {},
    onFault: (e) => faults.push(e.message),
    now: () => t,
  });
  for (let i = 0; i < 6; i++) { t += 1000 / 60; loop.frame(t); }
  assert.deepEqual(faults, ['fallo']);
  assert.ok(n >= 5, 'siguio actualizando despues del fallo');
});

// ---------- Tiempo real ----------
test('RNF-03 el paso fijo limita la recuperacion tras una pausa larga', () => {
  let t = 0; let steps = 0;
  const loop = new FixedStepLoop({ update: () => steps++, render: () => {}, now: () => t });
  loop.frame(0);
  t = 5000; const r = loop.frame(t);
  assert.equal(r.steps, MAX_STEPS);
  assert.equal(loop.acc, 0);
});

test('RNF-03 la calidad baja si el cuadro supera 16.6 ms y sube con holgura', () => {
  const bus = new EventBus();
  const changes = []; bus.on(Events.QUALITY_CHANGED, (q) => changes.push(q.name));
  const g = new QualityGovernor(bus, { window: 10 });
  for (let i = 0; i < 10; i++) g.sample(22);
  assert.equal(g.settings.name, 'Media');
  for (let i = 0; i < 10; i++) g.sample(12);
  assert.equal(g.settings.name, 'Media', 'histeresis: entre 8.3 y 16.6 ms no cambia');
  for (let i = 0; i < 10; i++) g.sample(3);
  assert.deepEqual(changes, ['Media', 'Alta']);
});

test('RNF-03 un paso completo del juego cabe con holgura en el presupuesto', () => {
  const game = new Game({ storage: new MemoryStorage() });
  const intent = { dir: 1, jump: false, torch: false };
  const t0 = performance.now();
  for (let i = 0; i < 6000; i++) game.update(STEP, intent);
  const perStep = (performance.now() - t0) / 6000;
  assert.ok(perStep < 0.5, `paso promedio ${perStep.toFixed(4)} ms`);
});

// ---------- Nivel y partida completa ----------
test('RF-05 el nivel de la Zona 1 es valido y todos los huecos se pueden saltar', () => {
  assert.deepEqual(validateLevel(ZONE1), []);
  const bad = { ...ZONE1, slabs: [...ZONE1.slabs, { kind: 'bridge', x: 10, y: 420, w: 20 }] };
  assert.ok(validateLevel(bad).some((e) => /bajo el agua/.test(e)));
});

test('RF-05 caer al agua regresa a la ultima apacheta con resina minima', async () => {
  const game = new Game({ storage: new MemoryStorage() });
  await game.init();
  game.torch.resin = 0;
  game.player.y = 600;
  game.update(STEP, still);
  assert.equal(game.deaths, 1);
  assert.equal(game.player.y, ISLAND_TOP - game.player.h);
  assert.ok(game.torch.resin >= 40);
});

test('RF-05 un jugador automatico completa la zona y el progreso queda guardado', async () => {
  const storage = new MemoryStorage();
  const game = new Game({ storage });
  await game.init();
  const checkpoints = [];
  game.bus.on(Events.CHECKPOINT, (i) => checkpoints.push(i));
  for (let i = 0; i < 60 * 120 && !game.complete; i++) {
    const p = game.player;
    let edge = null;
    for (const s of game.surfaces()) if (p.x + p.w / 2 >= s.x && p.x + p.w / 2 <= s.x + s.w && Math.abs(p.y + p.h - s.top) < 1) edge = s.x + s.w;
    const wantLit = !ZONE1.islands.some((is) => p.x >= is.x && p.x + p.w + 70 <= is.x + is.w);
    game.update(STEP, { dir: 1, jump: p.grounded && edge !== null && edge - (p.x + p.w) < 8, torch: wantLit !== game.engineLight.enabled });
  }
  assert.equal(game.complete, true);
  assert.deepEqual(checkpoints, [1, 2, 3]);
  await new Promise((r) => setTimeout(r, 20));
  const again = new Game({ storage });
  const p = await again.init();
  assert.equal(p.checkpoint, 3);
  assert.ok(p.best > 0);
});

test('RNF-01 un archivo de guardado gigante se descarta sin procesarlo', async () => {
  const storage = new MemoryStorage();
  const s = await freshSaves(storage);
  await s.save(good);
  storage.set(SaveSystem.MAIN, JSON.stringify({ body: 'x'.repeat(5_000_000), sig: '0'.repeat(64) }));
  const t0 = performance.now();
  const p = await s.load();
  assert.ok(performance.now() - t0 < 50, 'se rechaza sin parsear megabytes');
  assert.equal(p, null, 'sin respaldo previo no hay progreso que recuperar');
});
