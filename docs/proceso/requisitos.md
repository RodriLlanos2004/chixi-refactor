# Requisitos del nucleo de gameplay (REQM)

Linea base de requisitos: v1.1. Cada requisito se rastrea en ambos sentidos:
hacia el codigo que lo implementa y hacia la prueba que lo verifica.

| ID | Requisito | Implementacion | Verificacion |
|---|---|---|---|
| REQ-01 | El jugador esta siempre en uno solo de cinco estados: Idle, Walk, Jump, Probe o Attack, e inicia en Idle | `src/After/PlayerStates.cs` | T01, T06, T14 |
| REQ-02 | La transicion depende del estado actual y de la entrada; desde Probe o Attack, saltar regresa a Idle | `PlayerStates.cs` (`Handle`) | T02, T03, T04 |
| REQ-03 | El salto dura el primer multiplo de cuadro de 16 ms que supera 0.45 s: 29 cuadros | `JumpState` | T05 |
| REQ-04 | La antorcha inicia apagada; `torch` la enciende o apaga solo si hay combustible | `src/After/Lighting.cs` (`Torch`) | T07, T09 |
| REQ-05 | Encendida consume 0.5 de combustible por cuadro y se apaga sola al llegar a 0 | `Torch.ConsumeFuel` | T08 |
| REQ-06 | Las plataformas son visibles si y solo si la luz esta encendida | `EngineLightAdapter`, `Platform` | T10, T13 |
| REQ-07 | Si la luz no cambia, ninguna plataforma se actualiza: costo de una consulta por cuadro | `EngineLightAdapter.Poll` | T11, `metrics/bench.csv` |
| REQ-08 | Las plataformas se crean por tipo logico (bridge, step, monolith); un tipo desconocido es un error | `src/After/Platforms.cs` | T12 |
| REQ-09 | La actualizacion del nucleo por cuadro debe usar menos del 1 % del presupuesto de 16.6 ms (166 µs) con 400 plataformas | `GameSession.Tick` | `metrics/grafico-control.png` |

## Control de cambios de requisitos

| Fecha | Requisito | Cambio | Motivo |
|---|---|---|---|
| 2026-11-11 | REQ-03 | "dura 0.45 s" se precisa a "29 cuadros" | DEF-06: el valor no es multiplo del cuadro de 16 ms |
| 2026-11-11 | REQ-01 a REQ-09 | Primera linea base escrita | Antes los requisitos solo existian en el GDD y en el codigo |

## Requisitos del prototipo v2.0

| ID | Requisito | Implementacion | Verificacion |
|---|---|---|---|
| RF-01 | Wara esta siempre en un estado: Idle, Walk, Jump o Fall | `prototype/src/core/playerStates.js` | pruebas 1 a 3 |
| RF-02 | Las acciones son comandos reasignables, grabables y reproducibles | `commands.js` | pruebas 4 a 6 |
| RF-03 | La antorcha gasta 9 de resina por segundo, avisa en 25 y se apaga en 0 | `torch.js` | pruebas 8 y 9 |
| RF-04 | Las losas se crean por tipo y solo son solidas con luz; el monolito da 0.35 s de margen | `platforms.js` | pruebas 11 a 13 |
| RF-05 | La Zona 1 se puede completar; caer regresa a la ultima apacheta con al menos 40 de resina | `game.js`, `level.js` | pruebas 25 a 27 |
| RNF-01 | El guardado se firma con HMAC-SHA256 y se valida por lista blanca; lo alterado se rechaza | `save.js` | pruebas 15 a 18 y 28 |
| RNF-02 | El juego sigue disponible ante guardado corrupto, almacenamiento bloqueado o error en un cuadro | `save.js`, `loop.js`, `events.js` | pruebas 7, 19 a 21 |
| RNF-03 | Paso fijo de 16.6 ms, maximo 5 pasos por cuadro y calidad adaptativa con histeresis | `loop.js` | pruebas 22 a 24 |
| RNF-04 | Cero objetos nuevos por transicion de estado o efecto; un solo sondeo de luz por paso | `playerStates.js`, `pool.js`, `torch.js` | pruebas 3, 10 y 14 |
