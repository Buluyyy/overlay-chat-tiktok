const { app, BrowserWindow, globalShortcut, ipcMain } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function resolveAppIcon() {
  const pngIcon = path.join(__dirname, 'icon.png');
  if (fs.existsSync(pngIcon)) return pngIcon;
  const icoIcon = path.join(__dirname, 'icon.ico');
  if (fs.existsSync(icoIcon)) return icoIcon;
  return undefined;
}

function resolveDistDir() {
  const packagedDist = path.join(__dirname, 'dist');
  if (fs.existsSync(packagedDist)) return packagedDist;
  return path.resolve(__dirname, '..', 'dist');
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 262144) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function startEmbeddedServer(distDir) {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');

      if (req.method === 'GET' && reqUrl.pathname === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          runtime: 'electron',
          uptimeSec: Math.round(process.uptime()),
          ts: Date.now(),
        });
      }

      if (req.method === 'POST' && reqUrl.pathname === '/api/tiktok/resolve') {
        try {
          const body = await readJsonBody(req);
          const cleanUsername = String(body.username || '')
            .trim()
            .replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, '')
            .replace(/\/live.*$/i, '')
            .replace(/^@/, '')
            .replace(/[^a-zA-Z0-9._]/g, '');
          if (!cleanUsername) {
            return sendJson(res, 400, { error: 'Username TikTok tidak valid.' });
          }
          const resp = await fetch(`https://www.tiktok.com/@${encodeURIComponent(cleanUsername)}/live`, {
            headers: { 'User-Agent': DESKTOP_UA },
          });
          const html = resp.ok ? await resp.text() : '';
          const roomMatch = html.match(/"roomId":"(\d+)"/) || html.match(/room_id=(\d+)/);
          const roomId = (roomMatch && roomMatch[1]) || '';
          return sendJson(res, 200, {
            username: cleanUsername,
            roomId,
            isLive: Boolean(roomId),
          });
        } catch (err) {
          return sendJson(res, 500, { error: err.message || 'Gagal memeriksa room TikTok.' });
        }
      }

      if (req.method === 'GET' && reqUrl.pathname === '/api/tiktok/stream') {
        const rawUser = reqUrl.searchParams.get('username') || '';
        const cleanUsername = String(rawUser)
          .trim()
          .replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, '')
          .replace(/\/live.*$/i, '')
          .replace(/^@/, '')
          .replace(/[^a-zA-Z0-9._]/g, '');

        if (!cleanUsername) {
          return sendJson(res, 400, { error: 'Username TikTok tidak valid.' });
        }

        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        });

        const sendEvent = (event, data) => {
          if (res.writableEnded) return;
          res.write(`data: ${JSON.stringify({ event, data })}\n\n`);
        };

        let closed = false;
        let clientRef = null;
        const heartbeat = setInterval(() => {
          if (!closed && !res.writableEnded) {
            res.write(': ping\n\n');
          }
        }, 20000);

        const cleanup = () => {
          if (closed) return;
          closed = true;
          clearInterval(heartbeat);
          try {
            if (clientRef) {
              if (typeof clientRef.removeAllListeners === 'function') {
                clientRef.removeAllListeners();
              }
              clientRef.disconnect();
              clientRef = null;
            }
          } catch {
            // Ignore disconnect error
          }
        };

        req.on('close', cleanup);

        try {
          const { TikTokLiveConnection, WebcastEvent, ControlEvent } = await import(
            'tiktok-live-connector'
          );
          if (closed) return;

          const client = new TikTokLiveConnection(cleanUsername, {
            processInitialData: true,
            enableExtendedGiftInfo: false,
            fetchRoomInfoOnConnect: false,
          });
          clientRef = client;

          const extractAvatar = (user) =>
            (user && user.avatarThumb && user.avatarThumb.urlList && user.avatarThumb.urlList[0]) ||
            (user && user.avatarMedium && user.avatarMedium.urlList && user.avatarMedium.urlList[0]) ||
            undefined;

          client.on(ControlEvent.CONNECTED, (state) => {
            sendEvent('connected', {
              username: cleanUsername,
              roomId: (state && state.roomId) || '',
            });
          });

          client.on(ControlEvent.DISCONNECTED, (ev) => {
            sendEvent('disconnected', { reason: (ev && ev.reason) || 'Koneksi terputus' });
          });

          client.on(ControlEvent.ERROR, (err) => {
            if (client.isConnected) return;
            const msg =
              err instanceof Error
                ? err.message
                : err && typeof err === 'object' && err.info
                  ? String(err.info)
                  : 'Gagal terhubung ke TikTok Live.';
            sendEvent('error', { message: msg });
          });

          client.on(WebcastEvent.ROOM_USER, (ev) => {
            sendEvent('roomUser', { viewerCount: Number((ev && ev.total) || 0) });
          });

          client.on(WebcastEvent.LIKE, (ev) => {
            const totalNum = Number((ev && ev.total) || 0);
            sendEvent('like', {
              likeCount: Number((ev && ev.count) || 1),
              ...(totalNum > 0 ? { totalLikeCount: totalNum } : {}),
            });
          });

          client.on(WebcastEvent.FOLLOW, (ev) => {
            const u = ev && ev.user;
            const handle = (u && (u.uniqueId || u.displayId)) || '';
            sendEvent('follow', {
              nickname: (u && u.nickname) || handle || 'Follower',
              uniqueId: handle,
              profilePictureUrl: extractAvatar(u),
            });
          });

          client.on(WebcastEvent.SHARE, (ev) => {
            const u = ev && ev.user;
            const handle = (u && (u.uniqueId || u.displayId)) || '';
            sendEvent('share', {
              nickname: (u && u.nickname) || handle || 'Penonton',
              uniqueId: handle,
              profilePictureUrl: extractAvatar(u),
            });
          });

          client.on(WebcastEvent.MEMBER, (ev) => {
            const u = ev && ev.user;
            const handle = (u && (u.uniqueId || u.displayId)) || '';
            sendEvent('member', {
              nickname: (u && u.nickname) || handle || 'Penonton',
              uniqueId: handle,
              profilePictureUrl: extractAvatar(u),
            });
          });

          client.on(WebcastEvent.CHAT, (ev) => {
            if (!ev || !ev.content) return;
            const rawUser = ev.user || {};
            const rawId = ev.userIdentity || {};
            const followStatus = Number((rawUser.followInfo && rawUser.followInfo.followStatus) || 0);
            const teamLevel = Number(
              (rawUser.fansClub && rawUser.fansClub.data && rawUser.fansClub.data.level) ||
                rawId.fansLevel ||
                0,
            );
            const topGifterRank = Number(rawUser.topGifterRank || 0);
            sendEvent('chat', {
              nickname: (ev.user && (ev.user.nickname || ev.user.displayId)) || 'Penonton',
              uniqueId: (ev.user && ev.user.displayId) || '',
              comment: ev.content,
              isOwner: Boolean(ev.userIdentity && ev.userIdentity.isAnchor),
              isModerator: Boolean(ev.userIdentity && ev.userIdentity.isModeratorOfAnchor),
              isSubscriber: Boolean(ev.userIdentity && ev.userIdentity.isSubscriberOfAnchor),
              isFollower: Boolean(rawId.isFollowerOfAnchor || followStatus >= 1),
              isFriend: Boolean(rawId.isMutualFollowingWithAnchor || followStatus === 2),
              teamLevel: Number.isFinite(teamLevel) ? teamLevel : 0,
              isTopGifter: topGifterRank > 0 || Boolean(rawId.isGiftTop),
              profilePictureUrl: extractAvatar(ev.user),
            });
          });

          client.on(WebcastEvent.GIFT, (ev) => {
            const giftName = (ev && ev.gift && ev.gift.name) || `Gift #${(ev && ev.giftId) || ''}`;
            const giftType = Number((ev && ev.gift && ev.gift.type) || 0);
            sendEvent('gift', {
              msgId: (ev && ev.common && ev.common.msgId) || '',
              giftId: String((ev && ev.giftId) || ''),
              groupId: String((ev && ev.groupId) || ''),
              giftName,
              repeatCount: Number((ev && ev.repeatCount) || 1),
              diamondCount: Number((ev && ev.gift && ev.gift.diamondCount) || 0),
              giftType: giftType === 1 ? 1 : 0,
              repeatEnd: Boolean(ev && ev.repeatEnd),
              nickname: (ev && ev.user && (ev.user.nickname || ev.user.displayId)) || 'Supporter',
              uniqueId: (ev && ev.user && ev.user.displayId) || '',
              profilePictureUrl: extractAvatar(ev && ev.user),
            });
          });

          await client.connect();
        } catch (err) {
          const rawMsg = (err && err.message) || String(err || 'Gagal terhubung ke room TikTok.');
          const friendly = /offline|not found|LIVE has ended/i.test(rawMsg)
            ? `Akun @${cleanUsername} sedang tidak Live saat ini.`
            : /Sign|rate|Euler|429/i.test(rawMsg)
              ? `TikTok membatasi koneksi langsung (${rawMsg}). Coba lagi nanti atau gunakan mode WebSocket IndoFinity.`
              : rawMsg;
          sendEvent('error', { message: friendly });
          cleanup();
          if (!res.writableEnded) res.end();
        }
        return;
      }

      let relPath = reqUrl.pathname === '/' ? '/index.html' : decodeURIComponent(reqUrl.pathname);
      let filePath = path.join(distDir, relPath);
      if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.once('error', () => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        resolve({ server, port: addr.port });
      });
    });

    server.listen(34567, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

let mainWindow = null;
let overlayWindow = null;
let goalWindow = null;
let serverPort = 0;
let clickThroughEnabled = false;

const DEFAULT_HOTKEYS = {
  clickThroughKey: 'Alt+Shift+L',
  toggleKey: 'Alt+Shift+O',
};

let hotkeyConfig = { ...DEFAULT_HOTKEYS };
let hotkeyStatus = {
  clickThroughRegistered: false,
  toggleRegistered: false,
};

function getHotkeysFilePath() {
  return path.join(app.getPath('userData'), 'hotkeys.json');
}

function loadHotkeysFromDisk() {
  try {
    const file = getHotkeysFilePath();
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
      if (parsed && typeof parsed.clickThroughKey === 'string' && typeof parsed.toggleKey === 'string') {
        hotkeyConfig = {
          clickThroughKey: parsed.clickThroughKey || DEFAULT_HOTKEYS.clickThroughKey,
          toggleKey: parsed.toggleKey || DEFAULT_HOTKEYS.toggleKey,
        };
      }
    }
  } catch {
    hotkeyConfig = { ...DEFAULT_HOTKEYS };
  }
}

function saveHotkeysToDisk() {
  try {
    fs.writeFileSync(getHotkeysFilePath(), JSON.stringify(hotkeyConfig, null, 2), 'utf-8');
  } catch {
    // Ignore disk write error
  }
}

function broadcastOverlayState() {
  const state = {
    open: Boolean(overlayWindow && !overlayWindow.isDestroyed()),
    clickThrough: clickThroughEnabled,
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('overlay:state', state);
  }
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('overlay:state', state);
  }
}

function broadcastGoalState() {
  const open = Boolean(goalWindow && !goalWindow.isDestroyed());
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('goal:state', { open });
  }
}

function setOverlayClickThrough(enabled) {
  clickThroughEnabled = Boolean(enabled);
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    if (clickThroughEnabled) {
      overlayWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
      overlayWindow.setIgnoreMouseEvents(false);
    }
  }
  broadcastOverlayState();
}

function registerGlobalHotkeys() {
  globalShortcut.unregisterAll();

  let clickOk = false;
  let toggleOk = false;

  if (hotkeyConfig.clickThroughKey) {
    try {
      clickOk = globalShortcut.register(hotkeyConfig.clickThroughKey, () => {
        if (overlayWindow && !overlayWindow.isDestroyed()) {
          setOverlayClickThrough(!clickThroughEnabled);
        }
      });
    } catch {
      clickOk = false;
    }
  }

  if (hotkeyConfig.toggleKey && hotkeyConfig.toggleKey !== hotkeyConfig.clickThroughKey) {
    try {
      toggleOk = globalShortcut.register(hotkeyConfig.toggleKey, () => {
        if (!overlayWindow || overlayWindow.isDestroyed()) {
          openOverlayWindow('?mode=overlay&electron=1');
          return;
        }
        if (overlayWindow.isVisible()) {
          overlayWindow.hide();
        } else {
          overlayWindow.showInactive();
        }
      });
    } catch {
      toggleOk = false;
    }
  }

  hotkeyStatus = {
    clickThroughRegistered: clickOk,
    toggleRegistered: toggleOk,
  };
}

function createMainWindow() {
  const iconPath = resolveAppIcon();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#09090B',
    title: 'LayarChat Studio',
    ...(iconPath ? { icon: iconPath } : {}),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true,
    },
  });

  mainWindow.loadURL(`http://127.0.0.1:${serverPort}/`);
  mainWindow.on('closed', () => {
    mainWindow = null;
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.close();
    }
    if (goalWindow && !goalWindow.isDestroyed()) {
      goalWindow.close();
    }
  });
}

function openOverlayWindow(queryString) {
  const cleanQuery = String(queryString || '?mode=overlay&electron=1');
  const url = `http://127.0.0.1:${serverPort}/${cleanQuery.startsWith('?') ? cleanQuery : `?${cleanQuery}`}`;

  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.loadURL(url);
    overlayWindow.showInactive();
    broadcastOverlayState();
    return;
  }

  const iconPath = resolveAppIcon();
  overlayWindow = new BrowserWindow({
    width: 380,
    height: 640,
    minWidth: 320,
    minHeight: 460,
    x: 40,
    y: 100,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    resizable: true,
    hasShadow: false,
    skipTaskbar: false,
    backgroundColor: '#00000000',
    title: 'LayarChat',
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true,
    },
  });

  overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWindow.loadURL(url);

  overlayWindow.on('closed', () => {
    overlayWindow = null;
    clickThroughEnabled = false;
    broadcastOverlayState();
  });

  broadcastOverlayState();
}

function openGoalWindow(queryString) {
  const cleanQuery = String(queryString || '?mode=goal&electron=1');
  const url = `http://127.0.0.1:${serverPort}/${cleanQuery.startsWith('?') ? cleanQuery : `?${cleanQuery}`}`;

  if (goalWindow && !goalWindow.isDestroyed()) {
    goalWindow.loadURL(url);
    goalWindow.showInactive();
    broadcastGoalState();
    return;
  }

  const iconPath = resolveAppIcon();
  goalWindow = new BrowserWindow({
    width: 520,
    height: 112,
    minWidth: 320,
    minHeight: 84,
    x: 40,
    y: 28,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    resizable: true,
    hasShadow: false,
    skipTaskbar: false,
    backgroundColor: '#00000000',
    title: 'LayarChat',
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true,
    },
  });

  goalWindow.setAlwaysOnTop(true, 'screen-saver');
  goalWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  goalWindow.loadURL(url);

  goalWindow.on('closed', () => {
    goalWindow = null;
    broadcastGoalState();
  });

  broadcastGoalState();
}

/* =========================================================
   AUTO UPDATE SYSTEM (electron-updater)
   ========================================================= */
let autoUpdater = null;
try {
  autoUpdater = require('electron-updater').autoUpdater;
} catch {
  autoUpdater = null;
}

let updaterState = {
  supported: Boolean(autoUpdater),
  isPackaged: app.isPackaged,
  currentVersion: app.getVersion() || '1.0.0',
  latestVersion: null,
  status: 'idle',
  progressPercent: 0,
  bytesPerSecond: 0,
  transferredBytes: 0,
  totalBytes: 0,
  releaseNotes: '',
  feedUrl: '',
  providerConfigured: false,
  lastCheckedAt: null,
  error: null,
};

function getUpdateConfigFilePath() {
  return path.join(app.getPath('userData'), 'update-config.json');
}

function isValidHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function readBundledPublishConfig() {
  try {
    const pkgPath = path.join(__dirname, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      if (pkg && pkg.build && pkg.build.publish) {
        return true;
      }
    }
  } catch {
    // Ignore read error
  }
  return false;
}

function loadUpdateConfigFromDisk() {
  let savedFeedUrl = '';
  try {
    const file = getUpdateConfigFilePath();
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
      if (parsed && isValidHttpsUrl(parsed.feedUrl)) {
        savedFeedUrl = parsed.feedUrl.trim();
      }
    }
  } catch {
    savedFeedUrl = '';
  }
  const hasBundled = readBundledPublishConfig();
  updaterState.feedUrl = savedFeedUrl;
  updaterState.providerConfigured = Boolean(savedFeedUrl || hasBundled);
  updaterState.isPackaged = app.isPackaged;
  updaterState.currentVersion = app.getVersion() || '1.0.0';
  if (!updaterState.providerConfigured) {
    updaterState.status = 'unconfigured';
  }
}

function saveUpdateConfigToDisk(feedUrl) {
  try {
    fs.writeFileSync(
      getUpdateConfigFilePath(),
      JSON.stringify({ feedUrl }, null, 2),
      'utf-8',
    );
  } catch {
    // Ignore disk write errors
  }
}

function broadcastUpdaterState() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:state', updaterState);
  }
}

function patchUpdaterState(partial) {
  updaterState = {
    ...updaterState,
    ...partial,
    currentVersion: app.getVersion() || updaterState.currentVersion,
    isPackaged: app.isPackaged,
  };
  broadcastUpdaterState();
}

function normalizeReleaseNotes(notes) {
  if (!notes) return '';
  if (typeof notes === 'string') {
    return notes.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  if (Array.isArray(notes)) {
    return notes
      .map((item) => (item && item.note ? String(item.note).replace(/<[^>]+>/g, ' ') : ''))
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

function setupAutoUpdater() {
  loadUpdateConfigFromDisk();
  if (!autoUpdater) {
    patchUpdaterState({
      supported: false,
      status: 'unconfigured',
      error: 'Paket electron-updater belum tersedia pada runtime ini.',
    });
    return;
  }

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  if (updaterState.feedUrl && isValidHttpsUrl(updaterState.feedUrl)) {
    try {
      autoUpdater.setFeedURL({
        provider: 'generic',
        url: updaterState.feedUrl,
      });
    } catch {
      // Ignore feed init errors until explicit check
    }
  }

  autoUpdater.on('checking-for-update', () => {
    patchUpdaterState({
      status: 'checking',
      error: null,
      lastCheckedAt: Date.now(),
    });
  });

  autoUpdater.on('update-available', (info) => {
    patchUpdaterState({
      status: 'available',
      latestVersion: (info && info.version) || null,
      releaseNotes: normalizeReleaseNotes(info && info.releaseNotes),
      progressPercent: 0,
      error: null,
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    patchUpdaterState({
      status: 'not-available',
      latestVersion: (info && info.version) || updaterState.currentVersion,
      releaseNotes: normalizeReleaseNotes(info && info.releaseNotes),
      progressPercent: 0,
      error: null,
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    patchUpdaterState({
      status: 'downloading',
      progressPercent: Math.round((progress && progress.percent) || 0),
      bytesPerSecond: Number((progress && progress.bytesPerSecond) || 0),
      transferredBytes: Number((progress && progress.transferred) || 0),
      totalBytes: Number((progress && progress.total) || 0),
      error: null,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    patchUpdaterState({
      status: 'downloaded',
      latestVersion: (info && info.version) || updaterState.latestVersion,
      progressPercent: 100,
      error: null,
    });
  });

  autoUpdater.on('error', (err) => {
    const rawMsg = (err && err.message) || String(err || 'Gagal memeriksa pembaruan.');
    patchUpdaterState({
      status: 'error',
      error: rawMsg,
    });
  });
}

app.whenReady().then(async () => {
  loadHotkeysFromDisk();
  setupAutoUpdater();
  const distDir = resolveDistDir();
  const started = await startEmbeddedServer(distDir);
  serverPort = started.port;

  createMainWindow();
  registerGlobalHotkeys();

  ipcMain.handle('overlay:open', (_ev, queryString) => {
    openOverlayWindow(queryString);
    return true;
  });

  ipcMain.handle('overlay:close', () => {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.close();
    }
    return true;
  });

  ipcMain.handle('goal:open', (_ev, queryString) => {
    openGoalWindow(queryString);
    return true;
  });

  ipcMain.handle('goal:close', () => {
    if (goalWindow && !goalWindow.isDestroyed()) {
      goalWindow.close();
    }
    return true;
  });

  ipcMain.handle('goal:get-state', () => ({
    open: Boolean(goalWindow && !goalWindow.isDestroyed()),
  }));

  ipcMain.handle('overlay:set-click-through', (_ev, enabled) => {
    setOverlayClickThrough(enabled);
    return clickThroughEnabled;
  });

  ipcMain.handle('overlay:get-state', () => ({
    open: Boolean(overlayWindow && !overlayWindow.isDestroyed()),
    clickThrough: clickThroughEnabled,
  }));

  ipcMain.handle('overlay:get-hotkeys', () => ({
    ...hotkeyConfig,
    ...hotkeyStatus,
  }));

  ipcMain.handle('overlay:set-hotkeys', (_ev, next) => {
    if (next && typeof next.clickThroughKey === 'string') {
      hotkeyConfig.clickThroughKey = next.clickThroughKey.trim() || DEFAULT_HOTKEYS.clickThroughKey;
    }
    if (next && typeof next.toggleKey === 'string') {
      hotkeyConfig.toggleKey = next.toggleKey.trim() || DEFAULT_HOTKEYS.toggleKey;
    }
    registerGlobalHotkeys();
    saveHotkeysToDisk();
    return {
      ...hotkeyConfig,
      ...hotkeyStatus,
    };
  });

  ipcMain.handle('performance:get-metrics', () => {
    const mem = process.memoryUsage();
    const metrics = typeof app.getAppMetrics === 'function' ? app.getAppMetrics() : [];
    let cpuPercentSystem = 0;
    let totalWorkingSetKb = 0;
    for (const m of metrics) {
      if (m.cpu && typeof m.cpu.percentCPUUsage === 'number') {
        cpuPercentSystem += m.cpu.percentCPUUsage;
      }
      if (m.memory && typeof m.memory.workingSetSize === 'number') {
        totalWorkingSetKb += m.memory.workingSetSize;
      }
    }
    return {
      rssBytes: mem.rss,
      heapUsedBytes: mem.heapUsed,
      heapTotalBytes: mem.heapTotal,
      cpuPercentSystem: Number(cpuPercentSystem.toFixed(1)),
      totalWorkingSetKb,
      processCount: metrics.length,
      windowCount: BrowserWindow.getAllWindows().length,
      uptimeSec: Math.round(process.uptime()),
    };
  });

  ipcMain.handle('updater:get-state', () => updaterState);

  ipcMain.handle('updater:set-feed-url', (_ev, rawUrl) => {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) {
      saveUpdateConfigToDisk('');
      const hasBundled = readBundledPublishConfig();
      patchUpdaterState({
        feedUrl: '',
        providerConfigured: hasBundled,
        status: hasBundled ? 'idle' : 'unconfigured',
        error: null,
      });
      return updaterState;
    }
    if (!isValidHttpsUrl(trimmed)) {
      patchUpdaterState({
        status: 'error',
        error: 'URL server update wajib menggunakan protokol HTTPS yang valid (contoh: https://updates.domainanda.com).',
      });
      return updaterState;
    }
    saveUpdateConfigToDisk(trimmed);
    if (autoUpdater) {
      autoUpdater.setFeedURL({
        provider: 'generic',
        url: trimmed,
      });
    }
    patchUpdaterState({
      feedUrl: trimmed,
      providerConfigured: true,
      status: 'idle',
      error: null,
    });
    return updaterState;
  });

  ipcMain.handle('updater:check', async () => {
    if (!autoUpdater) {
      patchUpdaterState({
        status: 'unconfigured',
        error: 'electron-updater tidak tersedia di lingkungan ini.',
      });
      return updaterState;
    }
    if (!updaterState.providerConfigured) {
      patchUpdaterState({
        status: 'unconfigured',
        lastCheckedAt: Date.now(),
        error: 'Server update HTTPS / build.publish belum dikonfigurasi. Masukkan URL feed HTTPS atau lihat RELEASE_GUIDE.md.',
      });
      return updaterState;
    }
    if (!app.isPackaged) {
      patchUpdaterState({
        status: 'unconfigured',
        lastCheckedAt: Date.now(),
        error: 'Pemeriksaan auto-update aktif setelah aplikasi dibuild menjadi .exe (packaged build).',
      });
      return updaterState;
    }
    try {
      patchUpdaterState({ status: 'checking', error: null, lastCheckedAt: Date.now() });
      await autoUpdater.checkForUpdates();
    } catch (err) {
      patchUpdaterState({
        status: 'error',
        error: (err && err.message) || 'Gagal menghubungi server pembaruan.',
      });
    }
    return updaterState;
  });

  ipcMain.handle('updater:download', async () => {
    if (!autoUpdater || !app.isPackaged || !updaterState.providerConfigured) {
      patchUpdaterState({
        status: 'unconfigured',
        error: 'Download update hanya dapat dijalankan pada build .exe terkemas dengan feed HTTPS aktif.',
      });
      return updaterState;
    }
    try {
      patchUpdaterState({ status: 'downloading', progressPercent: 0, error: null });
      await autoUpdater.downloadUpdate();
    } catch (err) {
      patchUpdaterState({
        status: 'error',
        error: (err && err.message) || 'Gagal mengunduh file pembaruan.',
      });
    }
    return updaterState;
  });

  ipcMain.handle('updater:install', () => {
    if (!autoUpdater || updaterState.status !== 'downloaded') {
      return false;
    }
    autoUpdater.quitAndInstall(false, true);
    return true;
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
