import React from 'react';
import {
  Check,
  Coins,
  HelpCircle,
  Home,
  Lock,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Trophy,
  X,
} from 'lucide-react';
import {
  CharacterId,
  EXPLORER_PROFILES,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  SaveData,
} from '../game/types';

interface ModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<ModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-xl bg-[#0d1c14] border border-emerald-400/25 rounded-2xl p-6 shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold tracking-tight">How To Play</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close How To Play"
            className="h-9 w-9 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-stone-300 leading-relaxed">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white/5 rounded-xl p-4 border border-white/10">
              <h3 className="font-semibold text-amber-300 mb-2">Desktop Controls</h3>
              <ul className="space-y-1.5 text-xs sm:text-sm">
                <li className="flex justify-between"><span>Move Left</span><span className="font-mono-num text-white">A / Left Arrow</span></li>
                <li className="flex justify-between"><span>Move Right</span><span className="font-mono-num text-white">D / Right Arrow</span></li>
                <li className="flex justify-between"><span>Jump</span><span className="font-mono-num text-white">W / Up / Space</span></li>
                <li className="flex justify-between"><span>Slide / Fast Fall</span><span className="font-mono-num text-white">S / Down Arrow</span></li>
                <li className="flex justify-between"><span>Pause</span><span className="font-mono-num text-white">Esc</span></li>
              </ul>
            </div>

            <div className="bg-white/5 rounded-xl p-4 border border-white/10">
              <h3 className="font-semibold text-emerald-300 mb-2">Mobile & Touch</h3>
              <ul className="space-y-1.5 text-xs sm:text-sm">
                <li className="flex justify-between"><span>Switch Lanes</span><span className="text-white">Swipe Left / Right</span></li>
                <li className="flex justify-between"><span>Jump Over Hazards</span><span className="text-white">Swipe Up</span></li>
                <li className="flex justify-between"><span>Slide Under Barriers</span><span className="text-white">Swipe Down</span></li>
                <li className="pt-1 text-xs text-stone-400">Optional on-screen buttons can be toggled in Settings.</li>
              </ul>
            </div>
          </div>

          <div className="bg-white/5 rounded-xl p-4 border border-white/10">
            <h3 className="font-semibold text-white mb-2">Jungle Survival & Power-Ups</h3>
            <p className="text-xs sm:text-sm text-stone-300">
              Sprint through 5 interconnected biomes—from the Tropical Green Jungle and Waterfall Forest to Ancient Temple Ruins, Dark Mystery Jungle, and River Rapids. Jump over fallen logs, boulders, crocodiles, snakes, tigers, and broken bridges; slide beneath high wooden barriers and swooping eagles.
            </p>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="text-rose-300 font-medium">Magnet · Pulls coins</div>
              <div className="text-sky-300 font-medium">Shield · Blocks 1 hit</div>
              <div className="text-amber-300 font-medium">Speed · Sprint boost</div>
              <div className="text-yellow-300 font-medium">2x Coins · Double value</div>
              <div className="text-emerald-300 font-medium">Super Jump · High leap</div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm cursor-pointer transition-colors"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  saveData: SaveData;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onSelectOrUnlockCharacter: (id: CharacterId) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  saveData,
  onUpdateSettings,
  onSelectOrUnlockCharacter,
  onClose,
}) => {
  const { settings } = saveData;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-xl bg-[#0d1c14] border border-emerald-400/25 rounded-2xl p-6 shadow-2xl text-stone-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold tracking-tight">Settings & Explorers</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="h-9 w-9 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Audio & Controls */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300/80">
              Audio & Controls
            </h3>

            <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl px-4 py-3">
              <div>
                <div className="text-sm font-medium text-white">Sound Effects & Ambience</div>
                <div className="text-xs text-stone-400">Footsteps, jungle wildlife, coins & impacts</div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  settings.soundEnabled
                    ? 'bg-emerald-500 text-stone-950'
                    : 'bg-white/10 text-stone-300'
                }`}
              >
                {settings.soundEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl px-4 py-3">
              <div>
                <div className="text-sm font-medium text-white">Adventure Music</div>
                <div className="text-xs text-stone-400">Procedural marimba & percussion soundtrack</div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  settings.musicEnabled
                    ? 'bg-emerald-500 text-stone-950'
                    : 'bg-white/10 text-stone-300'
                }`}
              >
                {settings.musicEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl px-4 py-3">
              <div>
                <div className="text-sm font-medium text-white">On-Screen Touch Buttons</div>
                <div className="text-xs text-stone-400">Visible directional buttons in addition to swipes</div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ touchControls: !settings.touchControls })}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  settings.touchControls
                    ? 'bg-emerald-500 text-stone-950'
                    : 'bg-white/10 text-stone-300'
                }`}
              >
                {settings.touchControls ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl px-4 py-3">
              <div>
                <div className="text-sm font-medium text-white">Graphics Quality</div>
                <div className="text-xs text-stone-400">Adjust shadows and pixel density</div>
              </div>
              <div className="flex items-center gap-1 bg-black/30 p-1 rounded-lg">
                {(['auto', 'high', 'medium'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onUpdateSettings({ graphicsQuality: q })}
                    className={`px-3 py-1 rounded-md text-xs font-medium capitalize cursor-pointer transition-colors ${
                      settings.graphicsQuality === q
                        ? 'bg-amber-500 text-stone-950 font-semibold'
                        : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Explorer Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300/80">
                Select Explorer
              </h3>
              <span className="flex items-center gap-1.5 text-xs font-mono-num text-amber-300 font-semibold">
                <Coins className="w-3.5 h-3.5" />
                {saveData.totalCoins.toLocaleString()} Coins
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {EXPLORER_PROFILES.map((profile) => {
                const isUnlocked = saveData.unlockedCharacters.includes(profile.id);
                const isSelected = saveData.selectedCharacter === profile.id;
                const canAfford = saveData.totalCoins >= profile.cost;

                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => onSelectOrUnlockCharacter(profile.id)}
                    disabled={!isUnlocked && !canAfford}
                    className={`text-left rounded-xl p-3.5 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-900/50 border-emerald-400'
                        : isUnlocked || canAfford
                          ? 'bg-white/5 border-white/15 hover:border-amber-400/50'
                          : 'bg-white/[0.02] border-white/10 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className="w-4 h-4 rounded-full border border-white/30"
                        style={{ backgroundColor: `#${profile.jacketHex.toString(16).padStart(6, '0')}` }}
                      />
                      {isSelected ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : !isUnlocked ? (
                        <Lock className="w-3.5 h-3.5 text-amber-300" />
                      ) : null}
                    </div>
                    <div className="font-semibold text-sm text-white">{profile.name}</div>
                    <div className="text-xs text-stone-400">{profile.title}</div>
                    <div className="mt-2 text-xs font-medium">
                      {isSelected ? (
                        <span className="text-emerald-300">Equipped</span>
                      ) : isUnlocked ? (
                        <span className="text-stone-300">Select</span>
                      ) : (
                        <span className="text-amber-300 font-mono-num">
                          Unlock · {profile.cost} Coins
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm cursor-pointer transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onOpenSettings: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onMainMenu,
  onOpenSettings,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-sm bg-[#0d1c14] border border-emerald-400/25 rounded-2xl p-6 shadow-2xl text-center">
        <h2 className="font-display text-2xl font-bold text-white">Expedition Paused</h2>
        <p className="mt-1 text-xs text-stone-400">Catch your breath before diving back in.</p>

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume Run
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Restart
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Settings className="w-4 h-4" />
            Settings
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  onRestart,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/72">
      <div className="w-full max-w-md bg-[#0d1c14] border border-amber-400/30 rounded-2xl p-6 sm:p-7 shadow-2xl text-stone-100">
        <div className="text-center">
          {hud.isNewRecord && (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
              <Trophy className="w-4 h-4" />
              New High Score Record
            </div>
          )}
          <h2 className="font-display text-3xl font-extrabold text-white">Expedition Ended</h2>
          <p className="mt-1.5 text-sm text-rose-300/90">{hud.deathReason || 'Jungle hazard encountered'}</p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
            <div className="text-xs text-stone-400">Final Score</div>
            <div className="mt-0.5 text-2xl font-bold font-mono-num text-white">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
            <div className="text-xs text-stone-400">Best Score</div>
            <div className="mt-0.5 text-2xl font-bold font-mono-num text-amber-300">
              {hud.bestScore.toLocaleString()}
            </div>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
            <div className="text-xs text-stone-400">Total Distance</div>
            <div className="mt-0.5 text-xl font-bold font-mono-num text-emerald-300">
              {hud.distance.toLocaleString()} m
            </div>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
            <div className="text-xs text-stone-400">Coins Collected</div>
            <div className="mt-0.5 text-xl font-bold font-mono-num text-amber-400 flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              +{hud.runCoins.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="flex-1 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            RESTART
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex-1 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};

export const WebGlFallbackBanner: React.FC = () => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09140e] p-6 text-center">
    <div className="max-w-md bg-[#0f2218] border border-emerald-400/30 rounded-2xl p-6">
      <Shield className="w-10 h-10 text-amber-400 mx-auto mb-3" />
      <h2 className="font-display text-xl font-bold text-white">Graphics Context Interrupted</h2>
      <p className="mt-2 text-sm text-stone-300">
        The 3D WebGL context was suspended by your browser. Reload or restore the tab to continue your jungle adventure.
      </p>
    </div>
  </div>
);
