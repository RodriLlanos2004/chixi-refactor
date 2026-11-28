// PATRON DE COMPORTAMIENTO: State (misma estructura que src/After/PlayerStates.cs).
// handle() decide la transicion segun el estado actual y la intencion;
// execute() aplica el movimiento del cuadro. Los estados no guardan datos,
// asi que son instancias unicas: cero asignaciones por transicion.
export const PHYS = Object.freeze({
  SPEED: 150,          // px por segundo
  JUMP_SPEED: 390,     // px por segundo hacia arriba
  GRAVITY: 1150,       // px por segundo al cuadrado
  COYOTE: 0.08,        // margen en segundos para saltar justo al salir del borde
});

const Idle = {
  name: 'Idle',
  enter() {},
  handle(intent, p) {
    if (!p.grounded) return Fall;
    if (intent.jump) return Jump;
    if (intent.dir !== 0) return Walk;
    return Idle;
  },
  execute(intent, p) { p.vx = 0; },
};

const Walk = {
  name: 'Walk',
  enter() {},
  handle(intent, p) {
    if (!p.grounded && p.coyote <= 0) return Fall;
    if (intent.jump) return Jump;
    if (intent.dir === 0) return Idle;
    return Walk;
  },
  execute(intent, p) { p.vx = intent.dir * PHYS.SPEED; if (intent.dir) p.facing = intent.dir; },
};

const Jump = {
  name: 'Jump',
  enter(p) { p.vy = -PHYS.JUMP_SPEED; p.grounded = false; p.coyote = 0; },
  handle(intent, p) { return p.vy >= 0 ? Fall : Jump; },
  execute(intent, p) { p.vx = intent.dir * PHYS.SPEED; if (intent.dir) p.facing = intent.dir; },
};

const Fall = {
  name: 'Fall',
  enter() {},
  handle(intent, p) {
    if (p.grounded) return intent.dir !== 0 ? Walk : Idle;
    if (intent.jump && p.coyote > 0) return Jump;
    return Fall;
  },
  execute(intent, p) { p.vx = intent.dir * PHYS.SPEED; if (intent.dir) p.facing = intent.dir; },
};

export const PlayerStates = Object.freeze({ Idle, Walk, Jump, Fall });

export class PlayerStateMachine {
  constructor(player) {
    this.player = player;
    this.current = Idle;
    this.transitions = 0;
  }

  update(intent) {
    const next = this.current.handle(intent, this.player);
    if (next !== this.current) {
      this.current = next;
      this.transitions++;
      next.enter(this.player);
    }
    this.current.execute(intent, this.player);
    return this.current.name;
  }

  reset() { this.current = Idle; }
}

export function createPlayer(x = 0, y = 0) {
  return { x, y, vx: 0, vy: 0, w: 18, h: 34, grounded: false, coyote: 0, facing: 1 };
}
