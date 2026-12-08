import React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Gem,
  Magnet,
  Pause,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { HudSnapshot, PlayerAction, PowerUpType } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  soundEnabled: boolean;
  touchControlsEnabled: boolean;
  onToggleSound: () => void;
  onPause: () => void;
  onAction: (action: PlayerAction) => void;
}

function PowerUpIcon({ type }: { type: PowerUpType }) {
  switch (type) {
    case 'magnet':
      return <Magnet className="w-4 h-4 text-rose-400" />;
    case 'shield':
      return <Shield className="w-4 h-4 text-sky-400" />;
    case 'speed':
      return <Zap className="w-4 h-4 text-amber-400" />;
    case 'multiplier':
      return <Sparkles className="w-4 h-4 text-yellow-300" />;
    case 'superjump':
      return <ArrowUp className="w-4 h-4 text-emerald-400" />;
  }
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  soundEnabled,
  touchControlsEnabled,
  onToggleSound,
  onPause,
  onAction,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Cluster */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Score, Distance & Active Zone */}
        <div className="bg-[#0b1912]/88 border border-emerald-300/20 rounded-xl px-4 py-2.5 shadow-lg">
          <div className="flex items-baseline gap-4">
            <div>
              <div className="text-[11px] font-medium tracking-wider text-emerald-300/75 uppercase">
                Score
              </div>
              <div className="text-2xl sm:text-3xl font-bold font-mono-num text-white leading-tight">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="h-7 w-px bg-white/15 self-center" />
            <div>
              <div className="text-[11px] font-medium tracking-wider text-emerald-300/75 uppercase">
                Distance
              </div>
              <div className="text-lg sm:text-xl font-semibold font-mono-num text-amber-200 leading-tight">
                {hud.distance} m
              </div>
            </div>
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-stone-300">
            <span className="font-medium text-emerald-200">{hud.zoneName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-stone-400">{hud.speedKmh} km/h</span>
          </div>
        </div>

        {/* Top-Right: Coins, Sound Toggle & Pause */}
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <div className="bg-[#0b1912]/88 border border-amber-400/25 rounded-xl px-3.5 py-2 flex items-center gap-3 shadow-lg">
            <div className="flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="font-mono-num font-bold text-base sm:text-lg text-amber-300">
                {hud.runCoins}
              </span>
            </div>
            {hud.diamonds > 0 && (
              <>
                <span className="text-white/20">/</span>
                <div className="flex items-center gap-1">
                  <Gem className="w-4 h-4 text-sky-400" />
                  <span className="font-mono-num font-bold text-sm text-sky-300">
                    {hud.diamonds}
                  </span>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute audio' : 'Unmute audio'}
            className="h-11 w-11 rounded-xl bg-[#0b1912]/88 border border-white/15 hover:border-emerald-300/40 text-stone-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-stone-400" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="h-11 px-3.5 rounded-xl bg-[#0b1912]/88 border border-white/15 hover:border-amber-300/50 text-stone-100 flex items-center gap-2 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Pause className="w-4 h-4" />
            <span className="hidden sm:inline">Pause</span>
          </button>
        </div>
      </div>

      {/* Bottom Area: Active Power-ups & Optional Touch Controls */}
      <div className="flex items-end justify-between gap-4">
        {/* Active Power-Up Timers */}
        <div className="flex flex-col gap-2 min-w-[165px]">
          {hud.activePowerUps.map((p) => {
            const pct = Math.max(0, Math.min(100, (p.remaining / p.duration) * 100));
            return (
              <div
                key={p.type}
                className="bg-[#0b1912]/90 border border-white/15 rounded-lg px-3 py-2 shadow-md"
              >
                <div className="flex items-center justify-between gap-3 text-xs font-medium text-stone-100">
                  <span className="flex items-center gap-1.5">
                    <PowerUpIcon type={p.type} />
                    {p.label}
                  </span>
                  <span className="font-mono-num text-stone-300">{p.remaining.toFixed(1)}s</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-75"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Optional On-Screen Mobile Touch Controls */}
        {touchControlsEnabled && (
          <div className="flex items-end justify-between w-full sm:w-auto sm:gap-8 pointer-events-auto pb-1">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Move Left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onAction('left');
                }}
                className="w-14 h-14 rounded-2xl bg-[#0b1912]/85 border border-white/25 active:bg-emerald-700/80 text-white flex items-center justify-center shadow-lg"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onAction('right');
                }}
                className="w-14 h-14 rounded-2xl bg-[#0b1912]/85 border border-white/25 active:bg-emerald-700/80 text-white flex items-center justify-center shadow-lg"
              >
                <ArrowRight className="w-6 h-6" />
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Slide"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onAction('slide');
                }}
                className="w-14 h-14 rounded-2xl bg-[#0b1912]/85 border border-amber-400/35 active:bg-amber-700/80 text-amber-200 flex items-center justify-center shadow-lg"
              >
                <ArrowDown className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="Jump"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onAction('jump');
                }}
                className="w-14 h-14 rounded-2xl bg-emerald-600/90 border border-emerald-300/50 active:bg-emerald-500 text-white flex items-center justify-center shadow-lg"
              >
                <ArrowUp className="w-6 h-6" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
