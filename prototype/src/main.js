import { EventBus, Events } from './core/events.js';
import { InputHandler } from './core/commands.js';
import { Game } from './core/game.js';
import { createStorage } from './core/save.js';
import { FixedStepLoop, QualityGovernor, STEP } from './core/loop.js';
import { RESIN } from './core/torch.js';
import { Renderer } from './render/renderer.js';

const $ = (id) => document.getElementById(id);
const ui = {
  resin: $('resin'), resinVal: $('resinVal'), torchTag: $('torchTag'), apa: $('apa'), clock: $('clock'),
  toast: $('toast'), hint: $('hint'), telemetry: $('telemetry'), title: $('title'), pause: $('pause'), end: $('end'),
  endStats: $('endStats'), cont: $('btnContinue'), saveTag: $('saveTag'),
};

let toastTimer = 0;
function toast(text, kind = '') {
  ui.toast.textContent = text;
  ui.toast.className = `show ${kind}`;
  toastTimer = 3.2;
}

const log = [];
const bus = new EventBus((err, type) => log.push(`[${type}] ${err.message}`));
const storage = createStorage();
const game = new Game({ storage, bus });
const input = new InputHandler();
const renderer = new Renderer($('game'));
const governor = new QualityGovernor(bus);
let mode = 'title';
let stress = false;
let injectFault = false;
let showTelemetry = false;
let lastCpu = 0;

bus.on(Events.CHECKPOINT, (i) => toast(`Apacheta ${i} de ${game.level.apachetas.length - 1}: progreso guardado`));
bus.on(Events.PLAYER_DIED, () => toast('El agua te devolvió a la última apacheta'));
bus.on(Events.RESIN_LOW, () => toast('La resina se agota: busca yareta o pisa tierra firme', 'warn'));
bus.on(Events.RESIN_REFILL, () => toast('La llama crece'));
bus.on(Events.SAVE_RECOVERED, () => toast('La partida principal estaba dañada: se recuperó el respaldo', 'warn'));
bus.on(Events.SAVE_REJECTED, () => toast('La partida guardada no pasó la verificación: se inicia una nueva', 'warn'));
bus.on(Events.SAVED, (r) => { ui.saveTag.textContent = r.persistent ? 'Guardado firmado' : 'Guardado en memoria'; });
bus.on(Events.QUALITY_CHANGED, (q) => toast(`Calidad del reflejo: ${q.name} (para mantener 60 fps)`, 'info'));
bus.on(Events.FRAME_FAULT, (e) => log.push(e?.message ?? String(e)));
bus.on('hint', (t) => { ui.hint.textContent = t; ui.hint.classList.add('show'); });
bus.on(Events.ZONE_COMPLETE, (r) => {
  mode = 'end';
  ui.endStats.innerHTML = `Tiempo: <b>${r.time.toFixed(1)} s</b> · Caídas: <b>${r.deaths}</b> · Mejor tiempo: <b>${r.best.toFixed(1)} s</b>`;
  show(ui.end);
});

function show(el) { for (const e of [ui.title, ui.pause, ui.end]) e.classList.toggle('on', e === el); }

const loop = new FixedStepLoop({
  update: (dt) => {
    if (mode !== 'play') return;
    if (injectFault) { injectFault = false; throw new Error('Fallo inyectado para la demostración'); }
    game.update(dt, input.poll());
  },
  render: () => renderer.draw(game, governor.settings, STEP),
  onFault: (err) => {
    log.push(err.message);
    game.recover();
    toast('Se detectó un error en el cuadro: el juego regresó a la última apacheta', 'warn');
  },
});

function hud(dt) {
  const r = game.torch.resin;
  ui.resin.style.width = `${r}%`;
  ui.resin.classList.toggle('low', r <= RESIN.LOW);
  ui.resinVal.textContent = Math.ceil(r);
  ui.torchTag.textContent = game.engineLight.enabled ? 'Antorcha encendida' : 'Antorcha apagada';
  ui.torchTag.classList.toggle('lit', game.engineLight.enabled);
  ui.apa.textContent = `${game.checkpoint} / ${game.level.apachetas.length - 1}`;
  ui.clock.textContent = `${game.time.toFixed(1)} s`;
  if (toastTimer > 0 && (toastTimer -= dt) <= 0) ui.toast.className = '';
  if (showTelemetry) {
    ui.telemetry.textContent = [
      `CPU por cuadro: ${lastCpu.toFixed(2)} ms (presupuesto 16.6)`,
      `Promedio: ${governor.average.toFixed(2)} ms · Calidad: ${governor.settings.name}`,
      `Estado: ${game.fsm.current.name} · Transiciones: ${game.fsm.transitions}`,
      `Sondeos de luz: ${game.light.polls} · Losas sólidas: ${game.slabs.filter((s) => s.solid).length}/${game.slabs.length}`,
      `Pool chispas: ${game.embers.inUse}/${game.embers.capacity} · creadas: ${game.embers.created}`,
      `Fallos recuperados: ${loop.faults} · Almacenamiento: ${storage.persistent ? 'local' : 'memoria'}`,
      `Carga simulada (F4): ${stress ? 'sí' : 'no'}`,
    ].join('\n');
  }
}

let prev = performance.now();
function frame(t) {
  const { cpuMs } = loop.frame(t);
  let cost = cpuMs;
  if (stress && mode === 'play') { const s = performance.now(); while (performance.now() - s < 14); cost += 14 + (governor.level === 0 ? 8 : 0); }
  lastCpu = cost;
  if (mode === 'play') governor.sample(cost);
  hud((t - prev) / 1000);
  prev = t;
  requestAnimationFrame(frame);
}

const GAME_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
addEventListener('keydown', (e) => {
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (e.code === 'F3') { e.preventDefault(); showTelemetry = !showTelemetry; ui.telemetry.classList.toggle('on', showTelemetry); return; }
  if (e.code === 'F4') { e.preventDefault(); stress = !stress; toast(stress ? 'Carga simulada activada' : 'Carga simulada desactivada', 'info'); return; }
  if (e.code === 'F8') { e.preventDefault(); injectFault = true; return; }
  if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
  if (mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) { start(false); return; }
  if (mode === 'play') input.keyDown(e.code);
});
addEventListener('keyup', (e) => input.keyUp(e.code));
addEventListener('blur', () => input.releaseAll());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'play') { togglePause(); game.save(); }
});

// Controles tactiles: los mismos comandos que el teclado.
for (const b of document.querySelectorAll('[data-key]')) {
  const code = b.dataset.key;
  const down = (e) => { e.preventDefault(); if (mode === 'play') input.keyDown(code); };
  const up = (e) => { e.preventDefault(); input.keyUp(code); };
  b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
}

function togglePause() {
  if (mode === 'play') { mode = 'pause'; input.releaseAll(); show(ui.pause); }
  else if (mode === 'pause') { mode = 'play'; show(null); }
}

function start(fresh) {
  if (fresh) { game.saves.clear(); game.newGame(); }
  input.releaseAll();
  mode = 'play';
  show(null);
  $('game').focus();
}

$('btnNew').onclick = () => start(true);
ui.cont.onclick = () => start(false);
$('btnResume').onclick = () => togglePause();
$('btnRestart').onclick = () => { game.recover(); togglePause(); };
$('btnAgain').onclick = () => start(true);
$('btnTitle').onclick = () => { mode = 'title'; show(ui.title); };

game.init().then((p) => {
  ui.cont.disabled = !p;
  ui.cont.textContent = p ? `Continuar (apacheta ${p.checkpoint})` : 'Continuar';
  if (!storage.persistent) toast('Este navegador no permite guardar: el progreso vive en memoria', 'warn');
}).catch((e) => { log.push(e.message); ui.cont.disabled = true; });

requestAnimationFrame(frame);
window.__chixi = { game, governor, loop, log };
