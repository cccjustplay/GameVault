const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn, exec } = require('child_process');

// 获取数据目录路径（运行路径下的 data 目录）
function getDataDir() {
  const isDev = !app.isPackaged;
  const dataDir = isDev 
    ? path.join(__dirname, '../data')  // 开发模式：项目根目录
    : path.join(path.dirname(process.execPath), 'data');  // 生产模式：exe 所在目录
  
  // 确保目录存在
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  
  return dataDir;
}

// 计算文件夹大小
async function getFolderSize(folderPath) {
  let totalSize = 0;
  
  async function calculateSize(dirPath) {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      
      if (entry.isDirectory()) {
        await calculateSize(fullPath);
      } else if (entry.isFile()) {
        try {
          const stats = await fs.promises.stat(fullPath);
          totalSize += stats.size;
        } catch (e) {
          // 忽略无法访问的文件
        }
      }
    }
  }
  
  try {
    await calculateSize(folderPath);
  } catch (e) {
    console.error('计算文件夹大小失败:', e);
  }
  
  return totalSize;
}

let mainWindow;

// 游戏进程监控
const runningGames = new Map(); // gameId -> { processName, interval }

// 检查进程是否在运行
function isProcessRunning(processName) {
  return new Promise((resolve) => {
    exec(`tasklist /FI "IMAGENAME eq ${processName}" /NH`, (error, stdout) => {
      if (error) {
        resolve(false);
        return;
      }
      // 检查输出中是否包含进程名
      resolve(stdout.toLowerCase().includes(processName.toLowerCase()));
    });
  });
}

// 开始监控游戏进程
function startMonitoringGame(gameId, processName) {
  // 如果已经在监控，先停止
  if (runningGames.has(gameId)) {
    stopMonitoringGame(gameId);
  }
  
  // 每3秒检查一次进程
  const interval = setInterval(async () => {
    const isRunning = await isProcessRunning(processName);
    
    if (!isRunning) {
      console.log(`游戏进程 ${processName} 已退出`);
      stopMonitoringGame(gameId);
      
      // 通知渲染进程游戏已退出
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('game-exited', { gameId, timestamp: Date.now() });
      }
    }
  }, 3000);
  
  runningGames.set(gameId, { processName, interval });
  console.log(`开始监控游戏进程: ${processName}`);
}

// 停止监控游戏进程
function stopMonitoringGame(gameId) {
  const game = runningGames.get(gameId);
  if (game) {
    clearInterval(game.interval);
    runningGames.delete(gameId);
    console.log(`停止监控游戏: ${gameId}`);
  }
}

// 窗口控制
ipcMain.handle('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.handle('window-close', () => {
  if (mainWindow) mainWindow.close();
});

// 文件选择对话框
ipcMain.handle('dialog-select-exe', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: '可执行文件', extensions: ['exe', 'lnk'] },
      { name: '所有文件', extensions: ['*'] }
    ]
  });
  return result.filePaths[0] || null;
});

ipcMain.handle('dialog-select-folder', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  return result.filePaths[0] || null;
});

// 启动游戏
ipcMain.handle('launch-game', async (event, { exePath, gameId }) => {
  try {
    if (!fs.existsSync(exePath)) {
      throw new Error('可执行文件不存在');
    }

    const ext = path.extname(exePath).toLowerCase();
    let targetPath = exePath;

    // 如果是快捷方式，解析目标路径
    if (ext === '.lnk') {
      const stdout = await new Promise((resolve, reject) => {
        const ps = spawn('powershell.exe', [
          '-WindowStyle', 'Hidden',
          '-NoProfile',
          '-Command',
          `$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('${exePath.replace(/'/g, "''")}'); Write-Output $s.TargetPath`
        ], {
          windowsHide: true
        });
        let output = '';
        ps.stdout.on('data', (data) => output += data);
        ps.stderr.on('data', (data) => console.error('PowerShell error:', data.toString()));
        ps.on('close', (code) => {
          if (code === 0) resolve(output.trim());
          else reject(new Error('无法解析快捷方式'));
        });
      });
      targetPath = stdout;
      console.log('快捷方式目标:', targetPath);
    }

    // 获取进程名（exe文件名）
    const processName = path.basename(targetPath);
    
    // 使用 explorer 启动，不会弹出额外窗口
    spawn('explorer.exe', [targetPath], {
      detached: true,
      windowsHide: true
    });

    // 等待一下让进程启动
    setTimeout(() => {
      // 开始监控游戏进程
      if (gameId && processName) {
        startMonitoringGame(gameId, processName);
      }
    }, 2000);

    return { success: true, processName };
  } catch (error) {
    console.error('启动游戏失败:', error);
    return { success: false, error: error.message };
  }
});

// 停止游戏监控
ipcMain.handle('stop-game-monitor', async (event, gameId) => {
  stopMonitoringGame(gameId);
  return { success: true };
});

// 打开文件夹
ipcMain.handle('open-folder', async (event, folderPath) => {
  try {
    if (fs.existsSync(folderPath)) {
      shell.openPath(folderPath);
      return { success: true };
    }
    return { success: false, error: '文件夹不存在' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 获取文件夹大小
ipcMain.handle('get-folder-size', async (event, folderPath) => {
  try {
    if (!fs.existsSync(folderPath)) return 0;
    const stats = fs.statSync(folderPath);
    if (stats.isFile()) return stats.size;
    return await getFolderSize(folderPath);
  } catch (error) {
    console.error('获取文件夹大小失败:', error);
    return 0;
  }
});

// 提取 EXE 图标
ipcMain.handle('extract-exe-icon', async (event, exePath) => {
  try {
    if (!fs.existsSync(exePath)) return null;

    const tempDir = app.getPath('temp');
    const iconPath = path.join(tempDir, `game_icon_${Date.now()}.png`);

    const script = `
      Add-Type -AssemblyName System.Drawing
      $icon = [System.Drawing.Icon]::ExtractAssociatedIcon('${exePath.replace(/'/g, "''")}')
      $bitmap = $icon.ToBitmap()
      $bitmap.Save('${iconPath.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png)
      $bitmap.Dispose()
      $icon.Dispose()
    `;

    await new Promise((resolve, reject) => {
      const ps = spawn('powershell', ['-WindowStyle', 'Hidden', '-Command', script], {
        windowsHide: true
      });
      ps.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error('图标提取失败'));
      });
    });

    if (fs.existsSync(iconPath)) {
      const iconData = fs.readFileSync(iconPath);
      fs.unlinkSync(iconPath);
      return `data:image/png;base64,${iconData.toString('base64')}`;
    }
    return null;
  } catch (error) {
    console.error('提取图标失败:', error);
    return null;
  }
});

// 获取游戏列表
ipcMain.handle('get-games', async () => {
  try {
    const gamesFile = path.join(getDataDir(), 'games.json');
    if (fs.existsSync(gamesFile)) {
      const data = fs.readFileSync(gamesFile, 'utf8');
      return JSON.parse(data);
    }
    return [];
  } catch (error) {
    console.error('读取游戏列表失败:', error);
    return [];
  }
});

// 保存游戏列表
ipcMain.handle('save-games', async (event, games) => {
  try {
    const gamesFile = path.join(getDataDir(), 'games.json');
    fs.writeFileSync(gamesFile, JSON.stringify(games, null, 2));
    return { success: true };
  } catch (error) {
    console.error('保存游戏列表失败:', error);
    return { success: false, error: error.message };
  }
});

// 导出配置
ipcMain.handle('export-config', async (event, games) => {
  if (!mainWindow) return { success: false, error: '窗口未就绪' };
  try {
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: 'gamevault_backup.json',
      filters: [{ name: 'JSON 文件', extensions: ['json'] }]
    });
    if (!result.canceled && result.filePath) {
      fs.writeFileSync(result.filePath, JSON.stringify(games, null, 2));
      return { success: true };
    }
    return { success: false, error: '用户取消' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 导入配置
ipcMain.handle('import-config', async () => {
  if (!mainWindow) return { success: false, error: '窗口未就绪' };
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: [{ name: 'JSON 文件', extensions: ['json'] }]
    });
    if (!result.canceled && result.filePaths.length > 0) {
      const data = fs.readFileSync(result.filePaths[0], 'utf8');
      return { success: true, data: JSON.parse(data) };
    }
    return { success: false, error: '用户取消' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    frame: false,
    transparent: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    icon: path.join(__dirname, '../assets/icon.ico'),
  });

  // 开发模式检测
  const isDev = !fs.existsSync(path.join(__dirname, '../dist/index.html'));
  
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
    // 停止所有游戏监控
    for (const gameId of runningGames.keys()) {
      stopMonitoringGame(gameId);
    }
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});