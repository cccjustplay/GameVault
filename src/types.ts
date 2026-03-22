declare global {
  interface Window {
    electronAPI: {
      minimizeWindow: () => Promise<void>;
      maximizeWindow: () => Promise<void>;
      closeWindow: () => Promise<void>;
      selectExe: () => Promise<string | null>;
      selectFolder: () => Promise<string | null>;
      launchGame: (exePath: string, gameId: string) => Promise<{ success: boolean; error?: string; processName?: string }>;
      stopGameMonitor: (gameId: string) => Promise<{ success: boolean }>;
      openFolder: (path: string) => Promise<{ success: boolean; error?: string }>;
      getFolderSize: (path: string) => Promise<number>;
      extractExeIcon: (path: string) => Promise<string | null>;
      getGames: () => Promise<Game[]>;
      saveGames: (games: Game[]) => Promise<{ success: boolean; error?: string }>;
      exportConfig: (games: Game[]) => Promise<{ success: boolean; error?: string }>;
      importConfig: () => Promise<{ success: boolean; data?: Game[]; error?: string }>;
      onGameExited: (callback: (data: { gameId: string; timestamp: number }) => void) => void;
      removeGameExitedListener: () => void;
      onFileDrop: (callback: (event: any, filePath: string) => void) => void;
      removeFileDropListener: () => void;
    };
  }
}

export interface Game {
  id: string;
  name: string;
  exePath: string;
  savePath: string;
  rootPath?: string;
  diskSize?: number;
  tags: string[];
  notes?: string;
  iconUrl?: string;
  totalPlayTime: number;
  lastPlayed?: number;
  addedAt: number;
}