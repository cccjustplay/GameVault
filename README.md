# GameVault

A native desktop game library manager built with Electron, React, and TypeScript.

## Features

- **Unified Game Library**: Manage games from Steam, Epic, GOG, and standalone titles in one place
- **Native System Integration**: Direct executable launching, file system access, and icon extraction
- **Automatic Tracking**: Playtime tracking with process monitoring, disk space calculation
- **Modern UI**: Glassmorphism design with smooth animations, fully localized in Chinese
- **Drag & Drop**: Drag EXE files directly into the window to add games
- **Customizable**: Markdown notes, tags, and flexible path configuration
- **Privacy First**: All data stored locally, no cloud required

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS 4, Framer Motion
- **Backend**: Electron 33 (Node.js)
- **Build**: Vite 6, electron-builder

## Prerequisites

- Node.js 18+
- Windows 10/11 (primary target)

## Development

```bash
# Install dependencies
npm install

# Run in development mode (starts Vite + Electron)
npm run dev
```

## Build

```bash
# Build for production (creates .exe installer)
npm run electron:build:win
```

The built application will be in `release/` directory.

## Project Structure

```
gamevault-launcher/
├── electron/                # Electron main process
│   ├── main.js             # Main process, IPC handlers
│   └── preload.js          # Preload script, exposes APIs
├── src/                    # React frontend
│   ├── App.tsx             # Main application component
│   ├── types.ts            # TypeScript interfaces
│   ├── utils.ts            # Utility functions
│   ├── main.tsx            # Entry point
│   └── index.css           # Global styles + Tailwind
├── assets/                 # Static assets
│   └── icon.ico            # Application icon
├── index.html              # HTML entry
├── vite.config.ts          # Vite configuration
├── package.json            # Node dependencies
└── AGENTS.md               # AI Agent guidelines
```

## Key Features

### Game Process Monitoring
- Automatically detects when a game exits (using `tasklist` polling)
- Updates playtime without user intervention
- Works with any Windows executable

### EXE Icon Extraction
- Automatically extracts icons from game executables
- Uses PowerShell with System.Drawing

### Smart Defaults
- Root directory defaults to EXE location
- Game name extracted from filename
- Icon extracted automatically

## License

Apache-2.0