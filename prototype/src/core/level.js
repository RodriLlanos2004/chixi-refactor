// Zona 1: Orilla de Colchani. Datos puros, validados antes de construir el nivel.
export const WATER_Y = 400;
export const ISLAND_TOP = 392;

export const ZONE1 = Object.freeze({
  name: 'Orilla de Colchani',
  width: 3700,
  islands: [
    { x: 0, w: 420 }, { x: 520, w: 220 }, { x: 1060, w: 180 }, { x: 1700, w: 200 },
    { x: 2180, w: 70 }, { x: 2500, w: 220 }, { x: 3300, w: 400 },
  ],
  slabs: [
    { kind: 'bridge', x: 430, y: 382, w: 80 },
    { kind: 'step', x: 790, y: 370, w: 60 }, { kind: 'step', x: 890, y: 350, w: 60 }, { kind: 'step', x: 990, y: 370, w: 60 },
    { kind: 'bridge', x: 1290, y: 380, w: 90 }, { kind: 'monolith', x: 1430, y: 360, w: 60 }, { kind: 'bridge', x: 1540, y: 380, w: 100 },
    { kind: 'step', x: 1950, y: 372, w: 70 }, { kind: 'bridge', x: 2060, y: 366, w: 80 },
    { kind: 'monolith', x: 2300, y: 358, w: 60 }, { kind: 'step', x: 2410, y: 372, w: 60 },
    { kind: 'bridge', x: 2770, y: 378, w: 80 }, { kind: 'step', x: 2890, y: 352, w: 60 }, { kind: 'monolith', x: 3000, y: 336, w: 60 },
    { kind: 'step', x: 3110, y: 352, w: 60 }, { kind: 'bridge', x: 3220, y: 378, w: 60 },
  ],
  yaretas: [{ x: 1150 }, { x: 2205 }, { x: 2560 }],
  apachetas: [{ x: 60 }, { x: 650 }, { x: 1800 }, { x: 2620 }],
  goal: { x: 3520 },
  hints: [
    { x: 40, text: 'Abuela: Wara, el camino de vuelta está en el agua. Camina con ← → o A/D.' },
    { x: 300, text: 'Abuela: levanta la antorcha con E. Las losas solo existen en el reflejo.' },
    { x: 760, text: 'Abuela: salta con Espacio. Cuando la luz se apague, el camino también.' },
    { x: 1110, text: 'Abuela: la yareta guarda fuego. Tómala y tu resina crece.' },
    { x: 1700, text: 'Abuela: las apachetas recuerdan tu paso y reavivan la llama.' },
    { x: 1900, text: 'Abuela: el tramo es largo. Apaga la luz cuando pises tierra firme.' },
    { x: 2740, text: 'Abuela: ya ves la otra orilla. No mires atrás.' },
    { x: 3420, text: 'Abuela: llegaste, Wara. Aquí empieza el salar.' },
  ],
});

// Validacion del nivel: datos mal formados no deben llegar al motor.
export function validateLevel(lv) {
  const errors = [];
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  if (!num(lv.width) || lv.width <= 0) errors.push('ancho invalido');
  for (const i of lv.islands) if (!num(i.x) || !num(i.w) || i.w <= 0) errors.push(`isla invalida en ${i.x}`);
  for (const s of lv.slabs) {
    if (!num(s.x) || !num(s.y) || !num(s.w) || s.w <= 0) errors.push(`losa invalida en ${s.x}`);
    if (s.y >= WATER_Y) errors.push(`losa bajo el agua en ${s.x}`);
  }
  if (!lv.apachetas.length) errors.push('sin apacheta inicial');
  const xs = [...lv.islands.map((i) => [i.x, i.x + i.w]), ...lv.slabs.map((s) => [s.x, s.x + s.w])].sort((a, b) => a[0] - b[0]);
  let reach = xs[0][1];
  for (const [a, b] of xs.slice(1)) {
    if (a - reach > 95) errors.push(`hueco de ${a - reach}px en ${reach}: no se puede saltar`);
    reach = Math.max(reach, b);
  }
  return errors;
}
