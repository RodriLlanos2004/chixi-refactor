# Prototipo jugable de Ch'ixi (v2.0)

Zona 1, Orilla de Colchani, jugable en el navegador. Implementa los patrones del
nucleo C# (State, Adapter, Factory Method) y agrega Command, Observer, Object Pool
y Facade, mas guardado firmado, recuperacion ante fallos y calidad adaptativa.

## Jugar

Abrir `dist/chixi.html` en cualquier navegador moderno. No necesita servidor ni instalacion.

| Tecla | Accion |
|---|---|
| ← → o A D | Caminar |
| Espacio o W | Saltar |
| E | Levantar o bajar la antorcha |
| P o Esc | Pausa |
| F3 | Telemetria de tiempo real |
| F4 | Carga simulada (demuestra la degradacion de calidad) |
| F8 | Inyectar un fallo (demuestra la recuperacion) |

## Desarrollar

Requiere Node.js 22.

    npm ci
    npm test        # 28 pruebas con node:test
    npm run build   # genera dist/chixi.html

## Estructura

| Archivo | Patron o responsabilidad |
|---|---|
| `src/core/playerStates.js` | State: Idle, Walk, Jump, Fall |
| `src/core/commands.js` | Command: entrada reasignable, grabable y reproducible |
| `src/core/events.js` | Observer: bus de eventos con aislamiento de errores |
| `src/core/torch.js` | Adapter: luz del motor a evento de dominio; logica de resina |
| `src/core/platforms.js` | Factory Method: losas por tipo, suscritas a la luz |
| `src/core/pool.js` | Object Pool: chispas y ondas sin presion sobre el recolector |
| `src/core/save.js` | Facade: guardado firmado con HMAC, validacion, respaldo A/B |
| `src/core/loop.js` | Paso fijo de 1/60 s, aislamiento de fallos, calidad adaptativa |
| `src/core/game.js` | Coordinador de la sesion |
| `src/core/level.js` | Datos y validacion de la Zona 1 |
| `src/render/renderer.js` | Dibujo del mundo y su reflejo |
