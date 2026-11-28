// PATRON DE COMPORTAMIENTO: Command.
// Cada accion del jugador es un objeto con execute(game). El manejador de
// entrada solo traduce teclas a comandos, asi que:
//  - las teclas se pueden reasignar sin tocar la logica de juego,
//  - el mismo comando sirve para teclado, pantalla tactil o una prueba,
//  - una secuencia de comandos se puede grabar y reproducir (pruebas y demo).
export class MoveCommand {
  constructor(dir) { this.dir = dir; this.name = dir < 0 ? 'moveLeft' : 'moveRight'; }
  execute(intent) { intent.dir += this.dir; }
}

export class JumpCommand {
  constructor() { this.name = 'jump'; }
  execute(intent) { intent.jump = true; }
}

export class ToggleTorchCommand {
  constructor() { this.name = 'torch'; }
  execute(intent) { intent.torch = true; }
}

export const COMMANDS = Object.freeze({
  moveLeft: new MoveCommand(-1),
  moveRight: new MoveCommand(1),
  jump: new JumpCommand(),
  torch: new ToggleTorchCommand(),
});

export const DEFAULT_BINDINGS = Object.freeze({
  ArrowLeft: 'moveLeft', KeyA: 'moveLeft',
  ArrowRight: 'moveRight', KeyD: 'moveRight',
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump',
  KeyE: 'torch', ShiftLeft: 'torch', KeyJ: 'torch',
});

// Teclas mantenidas producen comandos continuos (moverse); las de un solo
// golpe (saltar, antorcha) se disparan solo en el cuadro en que se presionan.
const CONTINUOUS = new Set(['moveLeft', 'moveRight']);

export class InputHandler {
  constructor(bindings = DEFAULT_BINDINGS) {
    this.bindings = { ...bindings };
    this.held = new Set();
    this.pressed = new Set();
    this.recording = null;
  }

  rebind(code, commandName) {
    if (!COMMANDS[commandName]) throw new Error(`Comando desconocido: ${commandName}`);
    this.bindings[code] = commandName;
  }

  keyDown(code) {
    const name = this.bindings[code];
    if (!name) return false;
    if (!this.held.has(name)) this.pressed.add(name);
    this.held.add(name);
    return true;
  }

  keyUp(code) {
    const name = this.bindings[code];
    if (name) this.held.delete(name);
  }

  releaseAll() { this.held.clear(); this.pressed.clear(); }

  // Devuelve la intencion del cuadro aplicando cada comando activo.
  poll() {
    const names = [];
    for (const n of this.held) if (CONTINUOUS.has(n)) names.push(n);
    for (const n of this.pressed) if (!CONTINUOUS.has(n)) names.push(n);
    this.pressed.clear();
    if (this.recording) this.recording.push(names.slice());
    return buildIntent(names);
  }

  startRecording() { this.recording = []; }
  stopRecording() { const r = this.recording; this.recording = null; return r; }
}

export function buildIntent(names) {
  const intent = { dir: 0, jump: false, torch: false };
  for (const n of names) COMMANDS[n].execute(intent);
  intent.dir = Math.max(-1, Math.min(1, intent.dir));
  return intent;
}

// Reproduce una grabacion: util para pruebas deterministas y para la demo.
export function* replay(recording) {
  for (const names of recording) yield buildIntent(names);
}
