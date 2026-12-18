const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');

const APP_URL = process.env.TALKY_APP_URL || '__TALKY_APP_URL__';

let mainWindow = null;

function isSameAppOrigin(targetUrl) {
  try {
    const appOrigin = new URL(APP_URL).origin;
    const candidateOrigin = new URL(targetUrl).origin;
    return appOrigin === candidateOrigin;
  } catch {
    return false;
  }
}

function createWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#050505',
    title: 'Talky v3',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      partition: 'persist:talkyv3',
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSameAppOrigin(url)) {
      return { action: 'allow' };
    }
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _desc, _url, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    mainWindow.loadURL(
      'data:text/html;charset=utf-8,' +
        encodeURIComponent(`<!doctype html>
<html>
<head><meta charset="utf-8"><title>Talky v3</title>
<style>
  body { margin:0; height:100vh; display:flex; align-items:center; justify-content:center;
    background:#050505; color:#fff; font-family:system-ui,-apple-system,sans-serif; text-align:center; }
  .card { max-width:380px; padding:32px; border-radius:20px; background:#0f1014; border:1px solid rgba(255,255,255,0.1); }
  h1 { margin:0 0 8px; font-size:20px; }
  p { margin:0 0 20px; color:rgba(255,255,255,0.6); font-size:13px; line-height:1.5; }
  button { background:#fff; color:#000; border:0; padding:10px 20px; border-radius:10px; font-weight:600; cursor:pointer; }
</style></head>
<body><div class="card"><h1>Can't reach Talky v3</h1><p>Check your internet connection or make sure the server is online, then try again.</p><button onclick="location.href='${APP_URL.replace(/'/g, '')}'">Retry</button></div></body>
</html>`),
    );
  });

  mainWindow.loadURL(APP_URL);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.setAppUserModelId('com.talkyv3.desktop');

const singleLock = app.requestSingleInstanceLock();
if (!singleLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
