// Envoltura de escritorio de Ch'ixi. Abre el mismo chixi.html del prototipo en
// una ventana propia, sin navegador ni conexion a internet.
// Seguridad: el juego no tiene acceso a Node ni al sistema de archivos
// (contextIsolation, sandbox y sin nodeIntegration) y no puede navegar a otro sitio.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');

const GAME = path.join(__dirname, 'game', 'chixi.html');

// Una sola instancia: si el jugador abre el juego dos veces, se enfoca la ventana existente
// y no hay dos procesos escribiendo la misma partida.
if (!app.requestSingleInstanceLock()) app.quit();

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 800,
    minHeight: 450,
    backgroundColor: '#070b18',
    title: "Ch'ixi",
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  });

  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (url !== win.webContents.getURL()) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  // Si el renderizador se cae, se recarga: la partida vuelve desde la ultima apacheta guardada.
  win.webContents.on('render-process-gone', () => { if (!win.isDestroyed()) win.loadFile(GAME); });
  win.loadFile(GAME);
  return win;
}

app.on('second-instance', () => {
  const [w] = BrowserWindow.getAllWindows();
  if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();
});

app.on('window-all-closed', () => app.quit());
