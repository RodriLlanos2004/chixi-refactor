import { EventBus, Events } from './events.js';
import { PlayerStateMachine, createPlayer, PHYS } from './playerStates.js';
import { EngineLight, Torch, LightAdapter, RESIN } from './torch.js';
import { ReflectedSlabFactory } from './platforms.js';
import { ObjectPool } from './pool.js';
import { SaveSystem } from './save.js';
import { ZONE1, WATER_Y, ISLAND_TOP, validateLevel } from './level.js';

const RESPAWN_RESIN = 40;
const APACHETA_RESIN = 60;

// Sesion de juego: coordina a los responsables en el mismo orden cada paso.
// No decide reglas de estado, luz ni guardado: las delega en sus patrones.
export class Game {
  constructor({ storage, bus = new EventBus(), level = ZONE1, factory = new ReflectedSlabFactory() }) {
    const errors = validateLevel(level);
    if (errors.length) throw new Error(`Nivel invalido: ${errors.join('; ')}`);
    this.level = level;
    this.bus = bus;
    this.engineLight = new EngineLight();
    this.torch = new Torch(this.engineLight, bus);
    this.light = new LightAdapter(this.engineLight, bus);
    this.slabs = level.slabs.map((d, i) => factory.spawn({ ...d, id: `s${i}` }, bus, this.light.isLit));
    this.player = createPlayer();
    this.fsm = new PlayerStateMachine(this.player);
    this.saves = new SaveSystem({ storage, bus, maxCheckpoint: level.apachetas.length - 1 });
    this.ripples = new ObjectPool(() => ({ x: 0, r: 0, life: 0 }), (o, x) => { o.x = x; o.r = 2; o.life = 1; }, 24);
    this.embers = new ObjectPool(() => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0 }), (o, x, y) => {
      o.x = x; o.y = y; o.vx = (Math.random() - 0.5) * 30; o.vy = -30 - Math.random() * 40; o.life = 0.6 + Math.random() * 0.5;
    }, 64);
    this.newGame();
  }

  newGame() {
    this.checkpoint = 0;
    this.deaths = 0;
    this.time = 0;
    this.best = this.best ?? null;
    this.complete = false;
    this.taken = new Set();
    this.hintIndex = -1;
    this.torch.resin = RESIN.MAX;
    this.spawnAt(0);
  }

  async init() {
    await this.saves.init();
    const p = await this.saves.load();
    if (p) this.restore(p);
    return p;
  }

  restore(p) {
    this.checkpoint = p.checkpoint;
    this.deaths = p.deaths;
    this.time = p.time;
    this.best = p.best ?? null;
    this.complete = false;
    this.torch.resin = p.resin;
    this.spawnAt(p.checkpoint);
  }

  progress() {
    return { checkpoint: this.checkpoint, resin: Math.round(this.torch.resin * 10) / 10, deaths: this.deaths, time: Math.round(this.time * 100) / 100, best: this.best };
  }

  save() { return this.saves.save(this.progress()).catch((e) => this.bus.emit(Events.FRAME_FAULT, e)); }

  spawnAt(index) {
    const a = this.level.apachetas[index];
    Object.assign(this.player, { x: a.x + 30, y: ISLAND_TOP - this.player.h, vx: 0, vy: 0, grounded: true, coyote: 0, facing: 1 });
    this.fsm.reset();
    if (this.engineLight.enabled) this.torch.toggle();
    this.light.poll();
  }

  // Recuperacion ante un fallo dentro del cuadro: volver al ultimo punto seguro.
  recover() {
    this.torch.resin = Math.max(this.torch.resin, RESPAWN_RESIN);
    this.spawnAt(this.checkpoint);
  }

  update(dt, intent) {
    if (this.complete) return;
    this.time += dt;
    const p = this.player;

    // 1. Luz: comando de antorcha, consumo y un solo sondeo por paso (Adapter).
    if (intent.torch) this.torch.toggle();
    this.torch.consume(dt);
    this.light.poll();
    for (const s of this.slabs) s.update(dt);

    // 2. Estado del jugador (State) y fisica.
    this.fsm.update(intent);
    p.vy = Math.min(p.vy + PHYS.GRAVITY * dt, 900);
    p.x = Math.max(0, Math.min(this.level.width - p.w, p.x + p.vx * dt));
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    const wasGrounded = p.grounded;
    p.grounded = false;
    if (p.vy >= 0) {
      for (const s of this.surfaces()) {
        if (p.x + p.w > s.x + 2 && p.x < s.x + s.w - 2 && prevBottom <= s.top + 0.5 && p.y + p.h >= s.top) {
          p.y = s.top - p.h; p.vy = 0; p.grounded = true; break;
        }
      }
    }
    p.coyote = p.grounded ? PHYS.COYOTE : (wasGrounded ? PHYS.COYOTE : Math.max(0, p.coyote - dt));

    // 3. Efectos con Object Pool.
    if (this.engineLight.enabled && Math.random() < 0.6) this.embers.acquire(p.x + p.w / 2 + p.facing * 10, p.y + 4);
    this.embers.update(dt, (o, d) => { o.x += o.vx * d; o.y += o.vy * d; o.life -= d; return o.life > 0; });
    this.ripples.update(dt, (o, d) => { o.r += 40 * d; o.life -= d * 0.9; return o.life > 0; });

    // 4. Reglas del nivel.
    if (p.y > WATER_Y + 40) this.die();
    this.collect();
    this.checkApachetas();
    this.checkHints();
    if (p.x >= this.level.goal.x) this.finish();
  }

  *surfaces() {
    for (const i of this.level.islands) yield { x: i.x, w: i.w, top: ISLAND_TOP };
    for (const s of this.slabs) if (s.solid) yield { x: s.x, w: s.w, top: s.y };
  }

  die() {
    this.ripples.acquire(this.player.x + this.player.w / 2);
    this.ripples.acquire(this.player.x + this.player.w / 2 + 12);
    this.deaths++;
    this.bus.emit(Events.PLAYER_DIED, this.deaths);
    this.torch.resin = Math.max(this.torch.resin, RESPAWN_RESIN);
    this.spawnAt(this.checkpoint);
  }

  collect() {
    const p = this.player;
    this.level.yaretas.forEach((y, i) => {
      if (this.taken.has(i)) return;
      if (Math.abs(p.x + p.w / 2 - y.x) < 18 && p.y + p.h > ISLAND_TOP - 30) {
        this.taken.add(i);
        this.torch.refill(RESIN.YARETA);
      }
    });
  }

  checkApachetas() {
    const p = this.player;
    for (let i = this.checkpoint + 1; i < this.level.apachetas.length; i++) {
      if (p.x >= this.level.apachetas[i].x && p.grounded) {
        this.checkpoint = i;
        if (this.torch.resin < APACHETA_RESIN) this.torch.refill(APACHETA_RESIN - this.torch.resin);
        this.bus.emit(Events.CHECKPOINT, i);
        this.save();
      }
    }
  }

  checkHints() {
    const hs = this.level.hints;
    while (this.hintIndex + 1 < hs.length && this.player.x >= hs[this.hintIndex + 1].x) {
      this.hintIndex++;
      this.bus.emit('hint', hs[this.hintIndex].text);
    }
  }

  finish() {
    this.complete = true;
    if (this.best === null || this.time < this.best) this.best = Math.round(this.time * 100) / 100;
    this.bus.emit(Events.ZONE_COMPLETE, { time: this.time, deaths: this.deaths, best: this.best });
    this.save();
  }
}
