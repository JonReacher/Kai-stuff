const { app, BrowserWindow, Menu, session } = require('electron');
const path = require('node:path');

let main;
function launch() {
  main = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 740,
    minHeight: 520,
    title: 'Bayline',
    backgroundColor: '#f7f3e6',
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  main.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  main.webContents.on('will-navigate', (e) => e.preventDefault());
  main.webContents.on('before-input-event', (e, key) => {
    if (key.type === 'keyDown' && key.key === 'F11' && !key.isAutoRepeat) {
      e.preventDefault();
      main.setFullScreen(!main.isFullScreen());
    }
  });
  main.once('ready-to-show', () => main.show());
  main.loadFile(path.join(__dirname, 'index.html'));
}
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  launch();
});
app.on('window-all-closed', () => app.quit());
