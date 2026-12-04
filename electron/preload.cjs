const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  openDesktopOverlay: (queryString) => ipcRenderer.invoke('overlay:open', queryString),
  closeDesktopOverlay: () => ipcRenderer.invoke('overlay:close'),
  setClickThrough: (enabled) => ipcRenderer.invoke('overlay:set-click-through', Boolean(enabled)),
  getOverlayState: () => ipcRenderer.invoke('overlay:get-state'),
  getHotkeys: () => ipcRenderer.invoke('overlay:get-hotkeys'),
  setHotkeys: (hotkeys) => ipcRenderer.invoke('overlay:set-hotkeys', hotkeys),
  onOverlayStateChanged: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('overlay:state', handler);
    return () => ipcRenderer.removeListener('overlay:state', handler);
  },
  openGoalOverlay: (queryString) => ipcRenderer.invoke('goal:open', queryString),
  closeGoalOverlay: () => ipcRenderer.invoke('goal:close'),
  getGoalState: () => ipcRenderer.invoke('goal:get-state'),
  onGoalStateChanged: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('goal:state', handler);
    return () => ipcRenderer.removeListener('goal:state', handler);
  },
  performance: {
    getMetrics: () => ipcRenderer.invoke('performance:get-metrics'),
  },
  updater: {
    getState: () => ipcRenderer.invoke('updater:get-state'),
    checkForUpdates: () => ipcRenderer.invoke('updater:check'),
    downloadUpdate: () => ipcRenderer.invoke('updater:download'),
    installUpdate: () => ipcRenderer.invoke('updater:install'),
    setFeedUrl: (url) => ipcRenderer.invoke('updater:set-feed-url', String(url || '')),
    onStateChanged: (callback) => {
      const handler = (_event, state) => callback(state);
      ipcRenderer.on('updater:state', handler);
      return () => ipcRenderer.removeListener('updater:state', handler);
    },
  },
});
