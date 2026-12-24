const { app, BrowserWindow, session, shell } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');

const DIST_DIR = path.join(__dirname, '..', '..', 'dist');
const LOOPBACK_HOST = '127.0.0.1';
// Firebase only trusts "localhost" (not raw IPs) as an authorized sign-in domain, and the
// origin must stay the same between launches so the saved Google session is kept.
const PREFERRED_PORT = 47291;
const APP_HOSTNAME = 'localhost';

// Hosts Google sign-in needs to open in a real sign-in window (Firebase popup flow).
const AUTH_HOST_SUFFIXES = ['.firebaseapp.com', '.web.app'];
const AUTH_HOSTS = new Set(['accounts.google.com', 'apis.google.com', 'oauth2.googleapis.com']);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

let staticServer = null;
let mainWindow = null;

function isAuthUrl(rawUrl) {
  try {
    const { protocol, hostname } = new URL(rawUrl);
    if (protocol !== 'https:') return false;
    return AUTH_HOSTS.has(hostname) || AUTH_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix));
  } catch {
    return false;
  }
}

function isExternalWebUrl(rawUrl) {
  return rawUrl.startsWith('http://') || rawUrl.startsWith('https://');
}

// Google refuses OAuth requests from embedded browsers whose user agent contains "Electron".
// Remove that marker so Google sign-in is treated like a normal Chrome browser.
function configureUserAgent() {
  const ua = session.defaultSession
    .getUserAgent()
    .replace(/\sElectron\/\S+/i, '')
    .replace(new RegExp(`\\s${app.getName().replace(/[^\w]/g, '\\$&')}\\/\\S+`, 'i'), '');
  session.defaultSession.setUserAgent(ua);
}

function requestHandler(req, res) {
  const rawPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const relative = (rawPath === '/' ? 'index.html' : rawPath).replace(/^[/\\]+/, '');
  let filePath = path.resolve(DIST_DIR, relative);

  if (
    !filePath.startsWith(DIST_DIR + path.sep) ||
    !fs.existsSync(filePath) ||
    fs.statSync(filePath).isDirectory()
  ) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      resolve(server.address().port);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, LOOPBACK_HOST);
  });
}

async function startLocalServer() {
  const server = http.createServer(requestHandler);
  let port;
  try {
    port = await listen(server, PREFERRED_PORT);
  } catch {
    // Preferred port is busy (another SyncBoard instance or other app): fall back to any free port.
    port = await listen(server, 0);
  }
  staticServer = server;
  return `http://${APP_HOSTNAME}:${port}`;
}

function openSignInOrExternal(url) {
  if (isExternalWebUrl(url)) void shell.openExternal(url);
}

function createMainWindow(targetOrigin) {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 420,
    minHeight: 620,
    title: 'SyncBoard — Shared Project Board',
    backgroundColor: '#040712',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', '..', 'public', 'pwa-512x512.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Keep the app window on its own origin; anything else opens in the default browser.
  win.webContents.on('will-navigate', (event, url) => {
    let sameOrigin = false;
    try {
      sameOrigin = new URL(url).origin === targetOrigin;
    } catch {
      sameOrigin = false;
    }
    if (sameOrigin) return;
    event.preventDefault();
    openSignInOrExternal(url);
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    // Google sign-in needs a real popup so Firebase can receive the result via window.opener.
    if (isAuthUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 720,
          title: 'Sign in with Google',
          autoHideMenuBar: true,
          parent: win,
          modal: false,
          backgroundColor: '#ffffff',
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    openSignInOrExternal(url);
    return { action: 'deny' };
  });

  return win;
}

async function createWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.focus();
    return;
  }

  const targetUrl = process.env.SYNCBOARD_URL || (await startLocalServer());
  const targetOrigin = new URL(targetUrl).origin;
  mainWindow = createMainWindow(targetOrigin);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  await mainWindow.loadURL(targetUrl);
}

// Only one SyncBoard window at a time; a second launch just focuses the existing one.
const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    configureUserAgent();
    void createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) void createWindow();
    });
  });
}

app.on('before-quit', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
