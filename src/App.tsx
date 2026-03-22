/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, 
  Play, 
  Settings, 
  Download, 
  Upload, 
  Trash2, 
  Clock, 
  FolderOpen, 
  Gamepad2,
  X,
  Search,
  ExternalLink,
  Save,
  FileText,
  FileCode,
  FileSearch,
  FileUp,
  Tag,
  Info,
  HardDrive,
  ArrowLeft,
  Hash,
  Minus,
  Square,
  Minimize2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { Game } from './types';
import { formatPlayTime, formatDiskSize, generateId, getFileName } from './utils';

export default function App() {
  const [games, setGames] = useState<Game[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [viewingGameId, setViewingGameId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [isDraggingGlobal, setIsDraggingGlobal] = useState(false);
  
  // 表单状态
  const [formData, setFormData] = useState({
    name: '',
    exePath: '',
    savePath: '',
    rootPath: '',
    iconUrl: '',
    notes: '',
    tags: [] as string[],
    newTag: ''
  });

  // 从主进程加载游戏
  useEffect(() => {
    loadGames();
  }, []);

  // 保存游戏时自动同步
  useEffect(() => {
    if (window.electronAPI && games.length > 0) {
      window.electronAPI.saveGames(games);
    }
  }, [games]);

  // 全局拖拽处理
  useEffect(() => {
    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      setIsDraggingGlobal(true);
    };

    const handleDragLeave = (e: DragEvent) => {
      if (e.relatedTarget === null) {
        setIsDraggingGlobal(false);
      }
    };

    const handleDrop = async (e: DragEvent) => {
      e.preventDefault();
      setIsDraggingGlobal(false);
      
      const files = e.dataTransfer?.files;
      if (files && files.length > 0) {
        const file = files[0];
        const filePath = (file as any).path || file.name;
        
        // 检查是否是可执行文件或快捷方式
        const ext = filePath.toLowerCase();
        if (ext.endsWith('.exe') || ext.endsWith('.lnk')) {
          const name = getFileName(filePath);
          // 自动提取 exe 所在目录作为游戏根目录
          const rootDir = filePath.substring(0, filePath.lastIndexOf(/[\\/]/.test(filePath) ? (filePath.includes('\\') ? '\\' : '/') : '/'));
          
          // 预填充表单
          setFormData(prev => ({
            ...prev,
            name: name,
            exePath: filePath,
            rootPath: rootDir
          }));
          
          setIsAddModalOpen(true);
        }
      }
    };

    document.addEventListener('dragover', handleDragOver);
    document.addEventListener('dragleave', handleDragLeave);
    document.addEventListener('drop', handleDrop);

    return () => {
      document.removeEventListener('dragover', handleDragOver);
      document.removeEventListener('dragleave', handleDragLeave);
      document.removeEventListener('drop', handleDrop);
    };
  }, []);

  // 监听游戏退出事件
  useEffect(() => {
    if (!window.electronAPI) return;

    const handleGameExited = (data: { gameId: string; timestamp: number }) => {
      console.log('游戏退出事件:', data);
      
      if (activeGameId === data.gameId && startTime) {
        // 计算游戏时长
        const elapsed = Math.floor((data.timestamp - startTime) / 1000);
        
        setGames(prevGames => prevGames.map(g => {
          if (g.id === data.gameId) {
            return {
              ...g,
              totalPlayTime: g.totalPlayTime + elapsed,
              lastPlayed: data.timestamp
            };
          }
          return g;
        }));
        
        setActiveGameId(null);
        setStartTime(null);
      }
    };

    window.electronAPI.onGameExited(handleGameExited);

    return () => {
      window.electronAPI.removeGameExitedListener();
    };
  }, [activeGameId, startTime]);

  const loadGames = async () => {
    try {
      if (window.electronAPI) {
        const savedGames = await window.electronAPI.getGames();
        setGames(savedGames || []);
      }
    } catch (error) {
      console.error('加载游戏失败:', error);
    }
  };

  const handleAddGame = async () => {
    if (!formData.name || !formData.exePath) return;

    let diskSize = editingGame?.diskSize || 0;
    if (formData.rootPath && window.electronAPI) {
      try {
        diskSize = await window.electronAPI.getFolderSize(formData.rootPath);
      } catch (err) {
        console.error('获取文件夹大小失败:', err);
      }
    }

    let iconUrl = formData.iconUrl;
    if (!iconUrl && formData.exePath.toLowerCase().endsWith('.exe') && window.electronAPI) {
      try {
        const extractedIcon = await window.electronAPI.extractExeIcon(formData.exePath);
        if (extractedIcon) iconUrl = extractedIcon;
      } catch (err) {
        console.error('提取图标失败:', err);
      }
    }

    const newGame: Game = {
      id: editingGame?.id || generateId(),
      name: formData.name,
      exePath: formData.exePath,
      savePath: formData.savePath,
      rootPath: formData.rootPath,
      notes: formData.notes,
      tags: formData.tags,
      diskSize: diskSize,
      iconUrl: iconUrl || '',
      totalPlayTime: editingGame?.totalPlayTime || 0,
      addedAt: editingGame?.addedAt || Date.now(),
      lastPlayed: editingGame?.lastPlayed
    };

    if (editingGame) {
      setGames(games.map(g => g.id === editingGame.id ? newGame : g));
    } else {
      setGames([...games, newGame]);
    }

    closeModal();
  };

  const closeModal = () => {
    setIsAddModalOpen(false);
    setEditingGame(null);
    setFormData({ name: '', exePath: '', savePath: '', rootPath: '', iconUrl: '', notes: '', tags: [], newTag: '' });
  };

  const openEditModal = (e: React.MouseEvent, game: Game) => {
    e.stopPropagation();
    setEditingGame(game);
    setFormData({
      name: game.name,
      exePath: game.exePath,
      savePath: game.savePath,
      rootPath: game.rootPath || '',
      iconUrl: game.iconUrl || '',
      notes: game.notes || '',
      tags: game.tags || [],
      newTag: ''
    });
    setIsAddModalOpen(true);
  };

  const deleteGame = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm('确定要删除这个游戏吗？')) {
      setGames(games.filter(g => g.id !== id));
      if (viewingGameId === id) setViewingGameId(null);
    }
  };

  const toggleLaunch = async (e: React.MouseEvent, gameId: string) => {
    e.stopPropagation();
    const game = games.find(g => g.id === gameId);
    if (!game || !window.electronAPI) return;

    if (activeGameId === gameId) {
      // 手动停止计时
      const now = Date.now();
      const elapsed = Math.floor((now - (startTime || now)) / 1000);
      setGames(games.map(g => {
        if (g.id === gameId) {
          return {
            ...g,
            totalPlayTime: g.totalPlayTime + elapsed,
            lastPlayed: now
          };
        }
        return g;
      }));
      // 停止进程监控
      window.electronAPI.stopGameMonitor(gameId);
      setActiveGameId(null);
      setStartTime(null);
    } else {
      try {
        // 启动游戏并传递 gameId 用于进程监控
        const result = await window.electronAPI.launchGame(game.exePath, gameId);
        if (result.success) {
          setActiveGameId(gameId);
          setStartTime(Date.now());
        } else {
          alert(`启动游戏失败: ${result.error}`);
        }
      } catch (err) {
        alert(`启动游戏失败: ${err}`);
      }
    }
  };

  const exportConfig = async () => {
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.exportConfig(games);
        if (result.success) {
          alert('配置导出成功！');
        }
      }
    } catch (err) {
      alert('导出失败');
    }
  };

  const importConfig = async () => {
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.importConfig();
        if (result.success && result.data) {
          setGames(result.data);
          alert('配置导入成功！');
        }
      }
    } catch (err) {
      alert('导入失败');
    }
  };

  const handleFileSelect = async (type: 'exe' | 'save' | 'root') => {
    try {
      if (!window.electronAPI) return;
      
      let selected: string | null = null;
      if (type === 'exe') {
        selected = await window.electronAPI.selectExe();
      } else {
        selected = await window.electronAPI.selectFolder();
      }

      if (selected) {
        const filePath = selected;
        if (type === 'exe') {
          const name = getFileName(filePath);
          // 自动提取 exe 所在目录作为游戏根目录
          const rootDir = filePath.substring(0, filePath.lastIndexOf(/[\\/]/.test(filePath) ? (filePath.includes('\\') ? '\\' : '/') : '/'));
          setFormData(prev => ({ 
            ...prev, 
            exePath: filePath, 
            name: prev.name || name,
            rootPath: prev.rootPath || rootDir
          }));
        } else if (type === 'save') {
          setFormData(prev => ({ ...prev, savePath: filePath }));
        } else if (type === 'root') {
          setFormData(prev => ({ ...prev, rootPath: filePath }));
        }
      }
    } catch (err) {
      console.error('打开对话框失败:', err);
    }
  };

  const filteredGames = games.filter(g => 
    g.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
    (!selectedTag || g.tags?.includes(selectedTag))
  );

  const allTags = Array.from(new Set(games.flatMap(g => g.tags || [])));

  const viewingGame = games.find(g => g.id === viewingGameId);

  // 窗口控制
  const minimizeWindow = () => window.electronAPI?.minimizeWindow();
  const maximizeWindow = () => window.electronAPI?.maximizeWindow();
  const closeWindow = () => window.electronAPI?.closeWindow();

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-zinc-300 font-sans selection:bg-emerald-500/30">
      {/* 标题栏 */}
      <div className="h-10 bg-[#121214] border-b border-white/5 flex items-center justify-between px-4 select-none drag-region">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-emerald-500 rounded-md flex items-center justify-center text-black">
            <Gamepad2 size={14} />
          </div>
          <span className="font-bold text-white text-sm">GameVault</span>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={minimizeWindow} className="p-2 hover:bg-white/5 rounded transition-colors">
            <Minus size={14} />
          </button>
          <button onClick={maximizeWindow} className="p-2 hover:bg-white/5 rounded transition-colors">
            <Square size={14} />
          </button>
          <button onClick={closeWindow} className="p-2 hover:bg-red-500/20 hover:text-red-400 rounded transition-colors">
            <X size={14} />
          </button>
        </div>
      </div>

      {/* 全局拖拽覆盖层 */}
      <AnimatePresence>
        {isDraggingGlobal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-emerald-500/20 backdrop-blur-md border-4 border-dashed border-emerald-500 flex items-center justify-center pointer-events-none"
            style={{ top: '40px' }}
          >
            <div className="bg-[#121214] p-8 rounded-3xl shadow-2xl flex flex-col items-center gap-4">
              <FileUp size={64} className="text-emerald-500 animate-bounce" />
              <h2 className="text-2xl font-bold text-white">拖放添加游戏</h2>
              <p className="text-zinc-400">释放以导入可执行文件</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex h-[calc(100vh-40px)]">
        {/* 侧边栏 */}
        <nav className="w-16 md:w-64 bg-[#121214] border-r border-white/5 flex flex-col">
          <div className="p-6 flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-black">
              <Gamepad2 size={20} />
            </div>
            <span className="hidden md:block font-bold text-white tracking-tight text-lg">GameVault</span>
          </div>

          <div className="flex-1 px-3 py-4 space-y-2 overflow-y-auto">
            <button 
              onClick={() => setSelectedTag(null)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${!selectedTag ? 'bg-emerald-500/10 text-emerald-400 font-medium' : 'hover:bg-white/5'}`}
            >
              <Gamepad2 size={20} />
              <span className="hidden md:block text-sm">全部游戏</span>
            </button>
            
            <div className="hidden md:block pt-4 pb-2 px-3 text-[10px] uppercase tracking-widest text-zinc-500 font-bold">分类</div>
            {allTags.map(tag => (
              <button 
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${selectedTag === tag ? 'bg-emerald-500/10 text-emerald-400 font-medium' : 'hover:bg-white/5'}`}
              >
                <Tag size={18} />
                <span className="hidden md:block text-sm truncate">{tag}</span>
              </button>
            ))}

            <div className="hidden md:block pt-4 pb-2 px-3 text-[10px] uppercase tracking-widest text-zinc-500 font-bold">工具</div>
            <button 
              onClick={exportConfig}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors"
            >
              <Download size={20} />
              <span className="hidden md:block text-sm">导出配置</span>
            </button>
            <button 
              onClick={importConfig}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors"
            >
              <Upload size={20} />
              <span className="hidden md:block">导入配置</span>
            </button>
          </div>

          <div className="p-4 border-t border-white/5">
            <div className="hidden md:block text-[10px] uppercase tracking-widest text-zinc-500 font-bold mb-2">系统状态</div>
            <div className="flex items-center gap-2 text-xs text-emerald-500/80">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="hidden md:block">准备就绪</span>
            </div>
          </div>
        </nav>

        {/* 主内容 */}
        <main className="flex-1 overflow-hidden">
          <header className="sticky top-0 bg-[#0a0a0c]/80 backdrop-blur-md border-b border-white/5 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 z-30">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={18} />
              <input 
                type="text" 
                placeholder="搜索游戏库..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#121214] border border-white/5 rounded-xl py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all"
              />
            </div>
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="bg-emerald-500 hover:bg-emerald-400 text-black font-bold py-2 px-6 rounded-xl flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-emerald-500/10"
            >
              <Plus size={20} />
              添加游戏
            </button>
          </header>

          {/* 游戏详情视图 */}
          <AnimatePresence>
            {viewingGameId && viewingGame && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="fixed inset-0 z-50 bg-[#0a0a0c] flex flex-col"
                style={{ top: '40px' }}
              >
                <header className="p-6 border-b border-white/5 flex items-center justify-between bg-[#121214]/50 backdrop-blur-md">
                  <button 
                    onClick={() => setViewingGameId(null)}
                    className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                  >
                    <ArrowLeft size={20} />
                    返回游戏库
                  </button>
                  <div className="flex gap-3">
                    <button 
                      onClick={(e) => openEditModal(e, viewingGame)}
                      className="p-2 hover:bg-white/5 rounded-lg text-zinc-400 hover:text-white transition-colors"
                    >
                      <Settings size={20} />
                    </button>
                    <button 
                      onClick={(e) => deleteGame(e, viewingGame.id)}
                      className="p-2 hover:bg-red-500/10 rounded-lg text-zinc-400 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </header>

                <div className="flex-1 overflow-y-auto">
                  <div className="max-w-6xl mx-auto p-8">
                    <div className="flex flex-col lg:flex-row gap-12">
                      {/* 左侧：封面和操作 */}
                      <div className="w-full lg:w-80 shrink-0 space-y-6">
                        <div className="aspect-[3/4] rounded-3xl overflow-hidden shadow-2xl border border-white/5 bg-[#121214]">
                          {viewingGame.iconUrl ? (
                            <img 
                              src={viewingGame.iconUrl} 
                              alt={viewingGame.name} 
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-zinc-600">
                              <Gamepad2 size={64} />
                            </div>
                          )}
                        </div>
                        <button 
                          onClick={(e) => toggleLaunch(e, viewingGame.id)}
                          className={`w-full py-4 rounded-2xl font-bold text-lg flex items-center justify-center gap-3 transition-all active:scale-95 shadow-lg ${
                            activeGameId === viewingGame.id 
                              ? 'bg-red-500 text-white shadow-red-500/20' 
                              : 'bg-emerald-500 text-black hover:bg-emerald-400 shadow-emerald-500/20'
                          }`}
                        >
                          {activeGameId === viewingGame.id ? <X size={24} /> : <Play size={24} />}
                          {activeGameId === viewingGame.id ? '停止计时' : '启动游戏'}
                        </button>

                        <div className="bg-[#121214] border border-white/5 rounded-2xl p-6 space-y-4">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-zinc-500">游戏时长</span>
                            <span className="text-white font-medium">{formatPlayTime(viewingGame.totalPlayTime)}</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-zinc-500">占用空间</span>
                            <span className="text-white font-medium">{formatDiskSize(viewingGame.diskSize)}</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-zinc-500">上次游玩</span>
                            <span className="text-white font-medium">
                              {viewingGame.lastPlayed ? new Date(viewingGame.lastPlayed).toLocaleDateString('zh-CN') : '从未'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 右侧：信息和笔记 */}
                      <div className="flex-1 space-y-10">
                        <div>
                          <h1 className="text-5xl font-extrabold text-white tracking-tighter mb-4">{viewingGame.name}</h1>
                          <div className="flex flex-wrap gap-2">
                            {viewingGame.tags?.map(tag => (
                              <span key={tag} className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-medium border border-emerald-500/20">
                                <Hash size={12} />
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="bg-[#121214] border border-white/5 rounded-2xl p-6">
                            <div className="flex items-center gap-2 text-zinc-500 text-xs font-bold uppercase tracking-widest mb-3">
                              <FileCode size={16} />
                              可执行文件路径
                            </div>
                            <code className="text-xs text-emerald-500/80 break-all bg-black/30 p-2 rounded block">
                              {viewingGame.exePath}
                            </code>
                          </div>
                          <div className="bg-[#121214] border border-white/5 rounded-2xl p-6">
                            <div className="flex items-center gap-2 text-zinc-500 text-xs font-bold uppercase tracking-widest mb-3">
                              <FolderOpen size={16} />
                              存档目录
                            </div>
                            <code className="text-xs text-emerald-500/80 break-all bg-black/30 p-2 rounded block">
                              {viewingGame.savePath || '未配置'}
                            </code>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="flex items-center gap-2 text-zinc-500 text-xs font-bold uppercase tracking-widest">
                            <FileText size={16} />
                            笔记与攻略
                          </div>
                          <div className="bg-[#121214] border border-white/5 rounded-3xl p-8 min-h-[300px]">
                            <div className="prose prose-invert prose-emerald max-w-none">
                              <Markdown>{viewingGame.notes || '*暂无笔记*'}</Markdown>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="p-8 h-[calc(100%-88px)] overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
              <AnimatePresence mode="popLayout">
                {filteredGames.map((game) => (
                  <motion.div
                    key={game.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    onClick={() => setViewingGameId(game.id)}
                    className="group relative bg-[#121214] border border-white/5 rounded-2xl overflow-hidden hover:border-emerald-500/30 transition-all hover:shadow-2xl hover:shadow-emerald-500/5 cursor-pointer"
                  >
                    <div className="aspect-[3/4] relative overflow-hidden">
                      {game.iconUrl ? (
                        <img 
                          src={game.iconUrl} 
                          alt={game.name}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#1a1a1c] text-zinc-600">
                          <Gamepad2 size={48} />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#121214] via-transparent to-transparent opacity-60" />
                      
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-4 p-4">
                        <button 
                          onClick={(e) => toggleLaunch(e, game.id)}
                          className={`w-16 h-16 rounded-full flex items-center justify-center transition-all active:scale-90 ${
                            activeGameId === game.id 
                              ? 'bg-red-500 text-white animate-pulse' 
                              : 'bg-emerald-500 text-black hover:bg-emerald-400'
                          }`}
                        >
                          {activeGameId === game.id ? <X size={32} /> : <Play size={32} className="ml-1" />}
                        </button>
                        
                        <div className="flex flex-wrap justify-center gap-1">
                          {game.tags?.slice(0, 3).map(tag => (
                            <span key={tag} className="text-[8px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-500/20">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>

                      {activeGameId === game.id && (
                        <div className="absolute top-4 right-4 bg-red-500 text-white text-[10px] font-bold px-2 py-1 rounded uppercase tracking-tighter animate-pulse">
                          运行中
                        </div>
                      )}
                    </div>

                    <div className="p-5">
                      <h3 className="font-bold text-white text-lg truncate mb-1">{game.name}</h3>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-4 text-xs text-zinc-500">
                          <div className="flex items-center gap-1.5">
                            <Clock size={14} />
                            {formatPlayTime(game.totalPlayTime)}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <HardDrive size={14} />
                            {formatDiskSize(game.diskSize)}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-4 border-t border-white/5 flex items-center justify-between">
                        <div className="flex gap-2">
                          <button 
                            onClick={(e) => openEditModal(e, game)}
                            className="p-2 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-white transition-colors"
                            title="设置与笔记"
                          >
                            <Settings size={18} />
                          </button>
                          <button 
                            className="p-2 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-white transition-colors"
                            title="打开存档文件夹"
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (game.savePath && window.electronAPI) {
                                const result = await window.electronAPI.openFolder(game.savePath);
                                if (!result.success) {
                                  alert(`打开文件夹失败: ${result.error}`);
                                }
                              } else {
                                alert('存档文件夹未配置');
                              }
                            }}
                          >
                            <FolderOpen size={18} />
                          </button>
                        </div>
                        <button 
                          onClick={(e) => deleteGame(e, game.id)}
                          className="p-2 hover:bg-red-500/10 rounded-lg text-zinc-500 hover:text-red-400 transition-colors"
                          title="删除"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {filteredGames.length === 0 && (
                <div className="col-span-full py-20 flex flex-col items-center justify-center text-zinc-600">
                  <Gamepad2 size={64} className="mb-4 opacity-20" />
                  <p className="text-lg font-medium">游戏库为空</p>
                  <p className="text-sm text-zinc-500 mt-2">拖动 EXE 文件到此处，或点击"添加游戏"按钮</p>
                  <button 
                    onClick={() => setIsAddModalOpen(true)}
                    className="mt-4 text-emerald-500 hover:text-emerald-400 font-bold"
                  >
                    添加第一个游戏
                  </button>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* 添加/编辑弹窗 */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-4xl bg-[#121214] border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row max-h-[90vh]"
            >
              {/* 左侧：表单 */}
              <div className="flex-1 p-8 border-r border-white/5 overflow-y-auto">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-2xl font-bold text-white tracking-tight">
                    {editingGame ? '编辑游戏' : '添加新游戏'}
                  </h2>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">游戏名称</label>
                    <input 
                      type="text" 
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      placeholder="例如：艾尔登法环"
                      className="w-full bg-[#0a0a0c] border border-white/5 rounded-xl py-2.5 px-4 focus:outline-none focus:border-emerald-500/50 transition-all text-sm"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">可执行文件路径</label>
                    <div className="relative group">
                      <input 
                        type="text" 
                        value={formData.exePath}
                        onChange={(e) => setFormData({...formData, exePath: e.target.value})}
                        placeholder="拖放文件或点击浏览..."
                        className="w-full bg-[#0a0a0c] border border-white/5 rounded-xl py-2.5 pl-4 pr-10 focus:outline-none focus:border-emerald-500/50 transition-all text-sm"
                      />
                      <button 
                        onClick={() => handleFileSelect('exe')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-emerald-500 transition-colors"
                      >
                        <FileSearch size={18} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">存档目录</label>
                    <div className="relative group">
                      <input 
                        type="text" 
                        value={formData.savePath}
                        onChange={(e) => setFormData({...formData, savePath: e.target.value})}
                        placeholder="拖放文件夹或点击浏览..."
                        className="w-full bg-[#0a0a0c] border border-white/5 rounded-xl py-2.5 pl-4 pr-10 focus:outline-none focus:border-emerald-500/50 transition-all text-sm"
                      />
                      <button 
                        onClick={() => handleFileSelect('save')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-emerald-500 transition-colors"
                      >
                        <FolderOpen size={18} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">游戏根目录（用于计算占用空间）</label>
                    <div className="relative group">
                      <input 
                        type="text" 
                        value={formData.rootPath}
                        onChange={(e) => setFormData({...formData, rootPath: e.target.value})}
                        placeholder="拖放文件夹或点击浏览..."
                        className="w-full bg-[#0a0a0c] border border-white/5 rounded-xl py-2.5 pl-4 pr-10 focus:outline-none focus:border-emerald-500/50 transition-all text-sm"
                      />
                      <button 
                        onClick={() => handleFileSelect('root')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-emerald-500 transition-colors"
                      >
                        <FolderOpen size={18} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">图标 / 封面 URL</label>
                    <input 
                      type="text" 
                      value={formData.iconUrl}
                      onChange={(e) => setFormData({...formData, iconUrl: e.target.value})}
                      placeholder="https://example.com/poster.jpg"
                      className="w-full bg-[#0a0a0c] border border-white/5 rounded-xl py-2.5 px-4 focus:outline-none focus:border-emerald-500/50 transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">标签与分类</label>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {formData.tags.map(tag => (
                        <span key={tag} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 text-[10px] font-bold border border-emerald-500/20">
                          {tag}
                          <button 
                            onClick={() => setFormData({...formData, tags: formData.tags.filter(t => t !== tag)})}
                            className="hover:text-white"
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input 
                        type="text"
                        placeholder="添加标签..."
                        value={formData.newTag}
                        onChange={e => setFormData({...formData, newTag: e.target.value})}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && formData.newTag.trim()) {
                            e.preventDefault();
                            if (!formData.tags.includes(formData.newTag.trim())) {
                              setFormData({
                                ...formData, 
                                tags: [...formData.tags, formData.newTag.trim()],
                                newTag: ''
                              });
                            }
                          }
                        }}
                        className="flex-1 bg-[#0a0a0c] border border-white/5 rounded-xl px-4 py-2 text-white text-xs focus:outline-none focus:border-emerald-500/50"
                      />
                      <button 
                        onClick={() => {
                          if (formData.newTag.trim() && !formData.tags.includes(formData.newTag.trim())) {
                            setFormData({
                              ...formData, 
                              tags: [...formData.tags, formData.newTag.trim()],
                              newTag: ''
                            });
                          }
                        }}
                        className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-zinc-300 text-xs transition-colors"
                      >
                        添加
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-8 flex gap-3">
                  <button 
                    onClick={closeModal}
                    className="flex-1 py-3 px-6 rounded-xl border border-white/5 font-bold hover:bg-white/5 transition-all text-sm"
                  >
                    取消
                  </button>
                  <button 
                    onClick={handleAddGame}
                    className="flex-1 py-3 px-6 rounded-xl bg-emerald-500 text-black font-bold hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20 text-sm"
                  >
                    {editingGame ? '保存更改' : '添加到库'}
                  </button>
                </div>
              </div>

              {/* 右侧：笔记 */}
              <div className="flex-1 p-8 bg-[#0a0a0c]/50 flex flex-col">
                <div className="flex items-center gap-2 mb-4">
                  <FileText size={20} className="text-emerald-500" />
                  <h3 className="text-lg font-bold text-white">游戏笔记</h3>
                  <span className="text-[10px] text-zinc-500 bg-white/5 px-2 py-0.5 rounded uppercase tracking-widest ml-auto">支持 Markdown</span>
                </div>
                
                <div className="flex-1 flex flex-col gap-4">
                  <textarea 
                    value={formData.notes}
                    onChange={(e) => setFormData({...formData, notes: e.target.value})}
                    placeholder="# 我的笔记\n- BOSS攻略\n- 关键道具位置..."
                    className="flex-1 bg-[#0a0a0c] border border-white/5 rounded-2xl p-4 focus:outline-none focus:border-emerald-500/50 transition-all text-sm font-mono resize-none"
                  />
                  
                  <div className="h-32 overflow-y-auto bg-white/5 rounded-2xl p-4 border border-white/5">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">预览</div>
                    <div className="prose prose-invert prose-sm max-w-none">
                      <Markdown>{formData.notes || '*暂无笔记*'}</Markdown>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}