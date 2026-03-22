# GameVault - AI Agent 指引文档

## 项目概述

GameVault 是一个原生桌面游戏库管理器，使用 Electron + React + TypeScript 构建。

### 核心功能
- 游戏库管理（添加、编辑、删除游戏）
- 直接启动游戏并监控进程
- 自动提取 EXE 图标
- 计算游戏占用空间
- 游戏时长追踪
- Markdown 笔记支持
- 配置导入/导出

### 技术栈
- **前端**: React 19, TypeScript, Tailwind CSS 4, Framer Motion
- **后端**: Electron 33 (Node.js)
- **构建**: Vite 6, electron-builder

---

## 项目结构

```
gamevault-launcher/
├── electron/                    # Electron 主进程
│   ├── main.js                 # 主进程入口，IPC 处理
│   └── preload.js              # 预加载脚本，暴露 API 给渲染进程
├── src/                        # React 前端
│   ├── App.tsx                 # 主组件，所有 UI 逻辑
│   ├── types.ts                # TypeScript 类型定义
│   ├── utils.ts                # 工具函数
│   ├── main.tsx                # React 入口
│   └── index.css               # 全局样式 + Tailwind
├── assets/                     # 静态资源
│   └── icon.ico                # 应用图标
├── dist/                       # Vite 构建输出
├── package.json                # 依赖配置
└── vite.config.ts              # Vite 配置
```

---

## 架构模式

### 1. Electron IPC 通信

**主进程 → 渲染进程**: 使用 `webContents.send()` 发送事件
```javascript
// 主进程
mainWindow.webContents.send('game-exited', { gameId, timestamp });

// 渲染进程 (preload.js)
onGameExited: (callback) => {
  ipcRenderer.on('game-exited', (event, data) => callback(data));
}
```

**渲染进程 → 主进程**: 使用 `ipcRenderer.invoke()` 调用
```javascript
// 渲染进程
const result = await window.electronAPI.launchGame(exePath, gameId);

// 主进程
ipcMain.handle('launch-game', async (event, { exePath, gameId }) => {
  // 处理逻辑
  return { success: true };
});
```

### 2. 进程监控模式

游戏启动后，主进程使用 `tasklist` 命令定时检查进程状态：

```javascript
// 每 3 秒检查一次
const interval = setInterval(async () => {
  const isRunning = await isProcessRunning(processName);
  if (!isRunning) {
    // 通知渲染进程
    mainWindow.webContents.send('game-exited', { gameId, timestamp });
  }
}, 3000);
```

### 3. 数据持久化

游戏数据存储在 Electron 的 `userData` 目录：

```javascript
const userDataPath = app.getPath('userData');
const gamesFile = path.join(userDataPath, 'games.json');
```

### 4. 样式规范

- 使用 Tailwind CSS 4 的 `@theme` 定义 CSS 变量
- 自定义 CSS 类放在 `index.css` 中（如 `.drag-region`）
- 颜色格式：`#121214` 或 `emerald-500`

---

## 关键实现细节

### 1. 无边框窗口拖拽

```css
/* index.css */
.drag-region {
  -webkit-app-region: drag;
}

.drag-region button {
  -webkit-app-region: no-drag;
}
```

```tsx
// App.tsx
<div className="drag-region">
  <button onClick={minimizeWindow}>...</button>
</div>
```

### 2. 游戏启动（无弹窗）

```javascript
// 使用 explorer.exe 启动，避免弹出命令行窗口
spawn('explorer.exe', [targetPath], {
  detached: true,
  windowsHide: true
});
```

### 3. 快捷方式解析

```javascript
// 使用 PowerShell 解析 .lnk 文件
spawn('powershell.exe', [
  '-WindowStyle', 'Hidden',
  '-Command',
  `$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('${lnkPath}'); Write-Output $s.TargetPath`
], { windowsHide: true });
```

### 4. EXE 图标提取

```javascript
// PowerShell + System.Drawing
const script = `
  Add-Type -AssemblyName System.Drawing
  $icon = [System.Drawing.Icon]::ExtractAssociatedIcon('${exePath}')
  $bitmap = $icon.ToBitmap()
  $bitmap.Save('${outputPath}', [System.Drawing.Imaging.ImageFormat]::Png)
`;
```

---

## IPC API 参考

### 窗口控制
| 方法 | 参数 | 返回值 |
|------|------|--------|
| `minimizeWindow()` | - | `Promise<void>` |
| `maximizeWindow()` | - | `Promise<void>` |
| `closeWindow()` | - | `Promise<void>` |

### 文件操作
| 方法 | 参数 | 返回值 |
|------|------|--------|
| `selectExe()` | - | `Promise<string \| null>` |
| `selectFolder()` | - | `Promise<string \| null>` |
| `getFolderSize(path)` | `string` | `Promise<number>` |
| `extractExeIcon(path)` | `string` | `Promise<string \| null>` |

### 游戏管理
| 方法 | 参数 | 返回值 |
|------|------|--------|
| `launchGame(exePath, gameId)` | `string, string` | `Promise<{success, error?, processName?}>` |
| `stopGameMonitor(gameId)` | `string` | `Promise<{success}>` |
| `getGames()` | - | `Promise<Game[]>` |
| `saveGames(games)` | `Game[]` | `Promise<{success, error?}>` |
| `openFolder(path)` | `string` | `Promise<{success, error?}>` |

### 事件监听
| 方法 | 参数 | 说明 |
|------|------|------|
| `onGameExited(callback)` | `(data) => void` | 监听游戏退出 |
| `removeGameExitedListener()` | - | 移除监听器 |

---

## 常见问题解决

### Q: IPC 调用不工作
检查 `preload.js` 和 `main.js` 是否使用 CommonJS (`require`)，而不是 ES Module (`import`)。

### Q: 窗口按钮不工作
1. 检查 `.drag-region` CSS 是否正确加载
2. 确保按钮有 `-webkit-app-region: no-drag`

### Q: PowerShell 窗口弹出
添加 `-WindowStyle Hidden` 和 `windowsHide: true` 参数。

### Q: 游戏进程无法监控
1. 确认 `gameId` 已传递给 `launchGame`
2. 检查进程名是否正确获取（通过 `path.basename(targetPath)`）

---

## 开发命令

```bash
# 开发模式（Vite + Electron）
npm run dev

# 仅构建前端
npm run build

# 运行构建后的 Electron
npm run electron:dev

# 打包 Windows 安装程序
npm run electron:build:win
```

---

## 修改指南

### 添加新的 IPC API

1. **主进程** (`electron/main.js`):
```javascript
ipcMain.handle('my-new-api', async (event, arg1, arg2) => {
  // 处理逻辑
  return { result: 'data' };
});
```

2. **预加载脚本** (`electron/preload.js`):
```javascript
myNewApi: (arg1, arg2) => ipcRenderer.invoke('my-new-api', arg1, arg2),
```

3. **类型定义** (`src/types.ts`):
```typescript
myNewApi: (arg1: string, arg2: number) => Promise<{ result: string }>;
```

### 添加新组件

建议将 `App.tsx` 中的大型组件拆分到 `src/components/` 目录：

```tsx
// src/components/GameCard.tsx
interface GameCardProps {
  game: Game;
  isActive: boolean;
  onLaunch: (id: string) => void;
}

export function GameCard({ game, isActive, onLaunch }: GameCardProps) {
  return (
    // JSX
  );
}
```

---

## 注意事项

1. **不要使用 ES Module** - Electron 主进程使用 CommonJS
2. **避免热重载问题** - `npm run dev` 会同时启动 Vite 和 Electron
3. **窗口透明** - 需要设置 `frame: false` 和 `transparent: true`
4. **进程名匹配** - 监控依赖 exe 文件名，区分大小写