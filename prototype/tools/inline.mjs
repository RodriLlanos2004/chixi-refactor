// Junta index.html y dist/game.js en un solo archivo jugable sin servidor.
import { readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = readFileSync(new URL('../dist/game.js', import.meta.url), 'utf8').replace(/<\/script/g, '<\\/script');
writeFileSync(new URL('../dist/chixi.html', import.meta.url), html.replace('<script src="dist/game.js"></script>', `<script>${js}</script>`));
console.log('dist/chixi.html listo');
