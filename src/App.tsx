import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  HelpCircle,
  Play,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameHud } from './components/GameHud';
import {
  GameOverModal,
  HowToPlayModal,
  PauseModal,
  SettingsModal,
  WebGlFallbackBanner,
} from './components/GameModals';
import { JungleEngine } from './game/JungleEngine';
import { loadSaveData, persistSaveData } from './game/storage';
import {
  CharacterId,
  EXPLORER_PROFILES,
  GameSettings,
  HudSnapshot,
  PlayerAction,
  SaveData,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<JungleEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(saveData);
  saveRef.current = saveData;

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    phase: 'menu',
    score: 0,
    distance: 0,
    runCoins: 0,
    diamonds: 0,
    speedKmh: 30,
    zoneName: 'Tropical Green Jungle',
    zoneId: 'tropical',
    activePowerUps: [],
    shieldActive: false,
    bestScore: saveData.bestScore,
    totalCoins: saveData.totalCoins,
    isNewRecord: false,
    deathReason: '',
  }));

  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Initialize Three.js Engine once inside isolated container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialSave = saveRef.current;
    const engine = new JungleEngine(
      container,
      initialSave.selectedCharacter,
      initialSave.bestScore,
      initialSave.totalCoins,
      initialSave.settings.graphicsQuality,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onRunFinished: (result) => {
          setSaveData((prev) => {
            const next: SaveData = {
              ...prev,
              bestScore: Math.max(prev.bestScore, result.score),
              bestDistance: Math.max(prev.bestDistance, result.distance),
              totalCoins: prev.totalCoins + result.runCoins,
            };
            persistSaveData(next);
            return next;
          });
        },
        onContextLost: (lost) => setContextLost(lost),
      },
    );

    engine.audio.setPreferences(
      initialSave.settings.soundEnabled,
      initialSave.settings.musicEnabled,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep engine synced with settings & character changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.setPreferences(saveData.settings.soundEnabled, saveData.settings.musicEnabled);
    engine.applyGraphicsQuality(saveData.settings.graphicsQuality);
    engine.setCharacter(saveData.selectedCharacter);
    engine.syncSavedStats(saveData.bestScore, saveData.totalCoins);
  }, [saveData]);

  const handleStartGame = useCallback(() => {
    setShowHowToPlay(false);
    setShowSettings(false);
    engineRef.current?.audio.playUiClick();
    engineRef.current?.startNewRun();
  }, []);

  const handlePauseToggle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.playUiClick();
    if (hud.phase === 'playing') engine.setPaused(true);
    else if (hud.phase === 'paused') engine.setPaused(false);
  }, [hud.phase]);

  const handleMainMenu = useCallback(() => {
    engineRef.current?.audio.playUiClick();
    engineRef.current?.returnToMenu();
  }, []);

  const handleAction = useCallback((action: PlayerAction) => {
    engineRef.current?.triggerAction(action);
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    engineRef.current?.audio.playUiClick();
    setSaveData((prev) => {
      const next: SaveData = {
        ...prev,
        settings: { ...prev.settings, ...patch },
      };
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleSelectOrUnlockCharacter = useCallback((id: CharacterId) => {
    const profile = EXPLORER_PROFILES.find((p) => p.id === id);
    if (!profile) return;

    engineRef.current?.audio.playUiClick();
    setSaveData((prev) => {
      const isUnlocked = prev.unlockedCharacters.includes(id);
      if (isUnlocked) {
        const next = { ...prev, selectedCharacter: id };
        persistSaveData(next);
        return next;
      }
      if (prev.totalCoins >= profile.cost) {
        const next: SaveData = {
          ...prev,
          totalCoins: prev.totalCoins - profile.cost,
          unlockedCharacters: [...prev.unlockedCharacters, id],
          selectedCharacter: id,
        };
        persistSaveData(next);
        return next;
      }
      return prev;
    });
  }, []);

  // Keyboard Controls (edge-triggered for instant runner responsiveness)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.code === 'Escape') {
        if (showHowToPlay) {
          setShowHowToPlay(false);
          return;
        }
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        if (hud.phase === 'playing' || hud.phase === 'paused') {
          e.preventDefault();
          handlePauseToggle();
        }
        return;
      }

      if (hud.phase === 'menu' && !showHowToPlay && !showSettings) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartGame();
        }
        return;
      }

      if (hud.phase === 'gameover') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartGame();
        }
        return;
      }

      if (hud.phase !== 'playing') return;

      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          handleAction('left');
          break;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          handleAction('right');
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          e.preventDefault();
          handleAction('jump');
          break;
        case 'ArrowDown':
        case 'KeyS':
          e.preventDefault();
          handleAction('slide');
          break;
      }
    };

    const onWindowBlur = () => {
      if (hud.phase === 'playing') {
        engineRef.current?.setPaused(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [hud.phase, showHowToPlay, showSettings, handleAction, handlePauseToggle, handleStartGame]);

  // Immediate Mobile Swipe Controls on the viewport
  const touchStartRef = useRef<{ x: number; y: number; handled: boolean } | null>(null);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (hud.phase !== 'playing' || e.touches.length === 0) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, handled: false };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (hud.phase !== 'playing' || !touchStartRef.current || touchStartRef.current.handled) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    const threshold = 26;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    touchStartRef.current.handled = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      handleAction(dx < 0 ? 'left' : 'right');
    } else {
      handleAction(dy < 0 ? 'jump' : 'slide');
    }
  };

  const handleTouchEnd = () => {
    touchStartRef.current = null;
  };

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-[#09140e]"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Isolated WebGL Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {contextLost && <WebGlFallbackBanner />}

      {/* MAIN MENU OVERLAY */}
      {hud.phase === 'menu' && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 pointer-events-none">
          {/* Top Stats Strip */}
          <div className="flex items-center justify-between gap-4">
            <div className="bg-[#0b1912]/88 border border-emerald-300/20 rounded-xl px-4 py-2 flex items-center gap-4 text-sm pointer-events-auto">
              <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                <Trophy className="w-4 h-4" />
                <span>High Score</span>
                <span className="font-mono-num text-white ml-1">
                  {saveData.bestScore.toLocaleString()}
                </span>
              </div>
              <span className="text-white/20">/</span>
              <div className="flex items-center gap-1.5 text-amber-400 font-semibold">
                <Coins className="w-4 h-4" />
                <span>Coins</span>
                <span className="font-mono-num text-white ml-1">
                  {saveData.totalCoins.toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({ soundEnabled: !saveData.settings.soundEnabled })
              }
              aria-label={saveData.settings.soundEnabled ? 'Mute audio' : 'Unmute audio'}
              className="pointer-events-auto h-11 w-11 rounded-xl bg-[#0b1912]/88 border border-white/15 hover:border-emerald-300/40 text-stone-100 flex items-center justify-center cursor-pointer transition-colors"
            >
              {saveData.settings.soundEnabled ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5 text-stone-400" />
              )}
            </button>
          </div>

          {/* Center Title Lockup & Action Cluster */}
          <div className="my-auto flex flex-col items-center text-center max-w-2xl mx-auto">
            {/* Bespoke Inline SVG Jungle Crest & Title */}
            <div className="pointer-events-none flex flex-col items-center">
              <svg
                viewBox="0 0 88 88"
                className="w-16 h-16 sm:w-20 sm:h-20 mb-3 drop-shadow-lg"
                aria-hidden="true"
              >
                <circle cx="44" cy="44" r="40" fill="#0d2117" stroke="#f59e0b" strokeWidth="2.5" />
                <path
                  d="M44 16 C32 28 24 40 24 52 C24 62 33 70 44 70 C55 70 64 62 64 52 C64 40 56 28 44 16 Z"
                  fill="#10b981"
                  fillOpacity="0.22"
                  stroke="#34d399"
                  strokeWidth="2"
                />
                <polygon points="44,24 52,44 44,64 36,44" fill="#fbbf24" />
                <circle cx="44" cy="44" r="4.5" fill="#0d2117" />
              </svg>

              <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] text-balance">
                WILD JUNGLE
              </h1>
              <p className="mt-1.5 font-display text-base sm:text-xl font-semibold tracking-[0.22em] text-amber-300 uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                The Lost Adventure
              </p>
            </div>

            {/* Menu Buttons */}
            <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto pointer-events-auto">
              <button
                type="button"
                onClick={handleStartGame}
                className="w-full sm:w-auto px-10 py-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-stone-950 font-display font-extrabold text-lg tracking-wide flex items-center justify-center gap-2.5 shadow-xl cursor-pointer transition-all whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                PLAY
              </button>

              <button
                type="button"
                onClick={() => {
                  engineRef.current?.audio.playUiClick();
                  setShowHowToPlay(true);
                }}
                className="w-full sm:w-auto px-6 py-4 rounded-xl bg-[#0b1912]/90 hover:bg-[#13291e] border border-emerald-300/25 text-stone-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
              >
                <HelpCircle className="w-4 h-4 text-emerald-300" />
                HOW TO PLAY
              </button>

              <button
                type="button"
                onClick={() => {
                  engineRef.current?.audio.playUiClick();
                  setShowSettings(true);
                }}
                className="w-full sm:w-auto px-6 py-4 rounded-xl bg-[#0b1912]/90 hover:bg-[#13291e] border border-emerald-300/25 text-stone-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Settings className="w-4 h-4 text-amber-300" />
                SETTINGS
              </button>
            </div>
          </div>

          {/* Single Flat Control Hint Line */}
          <div className="text-center text-xs sm:text-sm text-stone-200/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            A / D or Arrows Move · Space / W Jump · S Slide · Esc Pause · Swipe on Mobile
          </div>
        </div>
      )}

      {/* ACTIVE GAMEPLAY HUD */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          soundEnabled={saveData.settings.soundEnabled}
          touchControlsEnabled={saveData.settings.touchControls}
          onToggleSound={() =>
            handleUpdateSettings({ soundEnabled: !saveData.settings.soundEnabled })
          }
          onPause={handlePauseToggle}
          onAction={handleAction}
        />
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'paused' && !showSettings && (
        <PauseModal
          onResume={() => handlePauseToggle()}
          onRestart={handleStartGame}
          onMainMenu={handleMainMenu}
          onOpenSettings={() => {
            engineRef.current?.audio.playUiClick();
            setShowSettings(true);
          }}
        />
      )}

      {/* GAME OVER MODAL */}
      {hud.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRestart={handleStartGame}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* HOW TO PLAY & SETTINGS MODALS */}
      {showHowToPlay && (
        <HowToPlayModal
          onClose={() => {
            engineRef.current?.audio.playUiClick();
            setShowHowToPlay(false);
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          saveData={saveData}
          onUpdateSettings={handleUpdateSettings}
          onSelectOrUnlockCharacter={handleSelectOrUnlockCharacter}
          onClose={() => {
            engineRef.current?.audio.playUiClick();
            setShowSettings(false);
          }}
        />
      )}
    </div>
  );
}
