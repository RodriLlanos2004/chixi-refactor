# Chixi: refactorizacion y patrones de diseno (v2.0)

[![CI](https://github.com/RodriLlanos2004/chixi-refactor/actions/workflows/ci.yml/badge.svg)](https://github.com/RodriLlanos2004/chixi-refactor/actions/workflows/ci.yml)

Nucleo de gameplay de Chixi, vertical slice de accion y aventura en el Salar de
Uyuni. El repositorio conserva la version original y la refactorizada para que
la comparativa sea verificable.

| Ruta | Contenido |
|---|---|
| `src/Before/Legacy.cs` | Version v0, funcional pero acoplada |
| `src/After/PlayerStates.cs` | State |
| `src/After/Lighting.cs` | Adapter |
| `src/After/Platforms.cs` | Factory Method |
| `src/After/GameSession.cs` | Coordinador del cuadro |
| `Program.cs` | Ejecuta ambas versiones y compara |
| `prototype/` | Prototipo jugable v2.0 en el navegador ([ver README](prototype/README.md)) |

## Ejecutar

Requiere .NET 8. Sin dependencias externas.

    dotnet build
    dotnet run

## Patrones

| Categoria | Patron | Deuda que resuelve |
|---|---|---|
| Comportamiento | State | Objeto Dios, metodo largo, tres banderas booleanas |
| Estructural | Adapter | Envidia de atributos y sondeo O(n) por cuadro |
| Creacional | Factory Method | Instanciacion directa de clases concretas |

## Prototipo jugable (v2.0)

`prototype/dist/chixi.html` es la Zona 1 jugable sin instalar nada. Agrega cuatro
patrones al catalogo y los mecanismos de seguridad y disponibilidad del proyecto final:

| Categoria | Patron | Para que |
|---|---|---|
| Creacional | Object Pool | Chispas y ondas sin crear objetos por cuadro |
| Estructural | Facade | Guardado: firma, validacion, respaldo y recuperacion detras de save() y load() |
| Comportamiento | Command | Entrada reasignable, grabable y reproducible |
| Comportamiento | Observer | Bus de eventos que aisla los errores de cada suscriptor |

    cd prototype && npm ci && npm test

## Resultado medido

Secuencia de 44 cuadros con 40 plataformas:

- Operaciones de actualizacion de plataformas: 1760 en v0, 164 en v1.0.
- Plataformas visibles identicas en los 44 cuadros y misma posicion final.
- Tres diferencias en el estado reportado, todas en el cuadro de salida de un
  estado gobernado por bandera: v0 reporta el estado nuevo al entrar y el viejo
  al salir. Es un defecto de la version original, corregido por State.

## Historial

Lineas base: `v0` (version original), `v1.0` (refactorizacion) y `v1.1`
(proceso, pruebas sobre el codigo real e integracion continua). Ver
[CHANGELOG.md](CHANGELOG.md) y [docs/proceso](docs/proceso/README.md).

## Pruebas

La puerta de calidad es la suite C#, que ejecuta las clases reales de `src/After`
y cita el requisito que verifica cada prueba:

    dotnet run --project tests/Chixi.Tests/Chixi.Tests.csproj

La integracion continua la corre en cada push.

## Medicion

    dotnet run -- --bench metrics/bench.csv
    python3 tools/metricas.py

Genera el grafico de control, el histograma de tiempos, el Pareto de defectos y
el volumen de cambio por commit en `metrics/`.

## Pruebas Jest (referencia historica, fuera de la puerta de calidad)

Estas pruebas validan una copia en JavaScript cuyas reglas difieren del codigo C#
(ver [DEF-02 y DEF-03](docs/proceso/rca-pruebas-falsas.md)). Se conservan como
evidencia del analisis de causa raiz, pero ya no cuentan como verificacion.

Jest solo ejecuta JavaScript, asi que la carpeta `tests/` contiene una version en
JS de las dos piezas probadas: la maquina de estados del jugador
(`src/playerStates.js`) y la antorcha (`src/torch.js`). Las pruebas estan en
`tests/test.js`.

Requiere Node.js.

    cd tests
    npm install
    npm test
