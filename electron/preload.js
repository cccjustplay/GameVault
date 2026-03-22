const { contextBridge, ipcRenderer } = require('electron');

// 暴露给渲染进程的 API
contextBridge.exposeInMainWorld('electronAPI', {
  // 窗口控制
  minimizeWindow: () => ipcRenderer.invoke('window-minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window-maximize'),
  closeWindow: () => ipcRenderer.invoke('window-close'),

  // 文件对话框
  selectExe: () => ipcRenderer.invoke('dialog-select-exe'),
  selectFolder: () => ipcRenderer.invoke('dialog-select-folder'),

  // 游戏操作
  launchGame: (exePath, gameId) => ipcRenderer.invoke('launch-game', { exePath, gameId }),
  stopGameMonitor: (gameId) => ipcRenderer.invoke('stop-game-monitor', gameId),
  openFolder: (folderPath) => ipcRenderer.invoke('open-folder', folderPath),
  getFolderSize: (folderPath) => ipcRenderer.invoke('get-folder-size', folderPath),
  extractExeIcon: (exePath) => ipcRenderer.invoke('extract-exe-icon', exePath),

  // 数据存储
  getGames: () => ipcRenderer.invoke('get-games'),
  saveGames: (games) => ipcRenderer.invoke('save-games', games),

  // 配置导入导出
  exportConfig: (games) => ipcRenderer.invoke('export-config', games),
  importConfig: () => ipcRenderer.invoke('import-config'),

  // 游戏退出事件监听
  onGameExited: (callback) => {
    ipcRenderer.on('game-exited', (event, data) => callback(data));
  },
  removeGameExitedListener: () => {
    ipcRenderer.removeAllListeners('game-exited');
  },

  // 事件监听
  onFileDrop: (callback) => ipcRenderer.on('file-drop', callback),
  removeFileDropListener: () => ipcRenderer.removeAllListeners('file-drop'),
});

console.log('Preload script loaded');