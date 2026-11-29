// Empaqueta el juego como aplicacion de Windows (x64) desde cualquier sistema.
// 1) copia el build del prototipo, 2) empaqueta con Electron, 3) pone icono y
// datos de version al .exe con resedit (no necesita Wine), 4) comprime en zip.
import { packager } from '@electron/packager';
import * as ResEdit from 'resedit';
import { cpSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
mkdirSync(path.join(here, 'game'), { recursive: true });
cpSync(path.join(here, '..', 'dist', 'chixi.html'), path.join(here, 'game', 'chixi.html'));

const [out] = await packager({
  dir: here,
  name: 'Chixi',
  executableName: 'Chixi',
  platform: 'win32',
  arch: 'x64',
  out: path.join(here, 'out'),
  overwrite: true,
  asar: true,
  prune: false,
  ignore: [/^\/node_modules($|\/)/, /^\/\.gitignore$/, /^\/package-lock\.json$/, /^\/out($|\/)/, /^\/build\.mjs$/, /^\/icon\.ico$/],
  appCopyright: '2026 Rodrigo Sebastian Llanos Yañez',
});

const exePath = path.join(out, 'Chixi.exe');
const exe = ResEdit.NtExecutable.from(readFileSync(exePath));
const res = ResEdit.NtExecutableResource.from(exe);
const ico = ResEdit.Data.IconFile.from(readFileSync(path.join(here, 'icon.ico')));
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033, ico.icons.map((i) => i.data));
const [vi] = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
vi.setStringValues({ lang: 1033, codepage: 1200 }, {
  FileDescription: "Ch'ixi - Zona 1",
  ProductName: "Ch'ixi",
  CompanyName: "Ch'ixi Studio",
  LegalCopyright: '2026 Rodrigo Sebastian Llanos Yañez',
  OriginalFilename: 'Chixi.exe',
});
vi.setFileVersion(2, 0, 0, 0, 1033);
vi.setProductVersion(2, 0, 0, 0, 1033);
vi.outputToResourceEntries(res.entries);
res.outputResource(exe);
writeFileSync(exePath, Buffer.from(exe.generate()));

execSync(`cd "${path.dirname(out)}" && rm -f Chixi-Windows.zip && zip -qr9 Chixi-Windows.zip "${path.basename(out)}"`);
console.log('Listo:', path.join(path.dirname(out), 'Chixi-Windows.zip'));
