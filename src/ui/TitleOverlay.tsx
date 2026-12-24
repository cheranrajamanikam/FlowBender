import { useState } from 'react';
import {
  Flame,
  Grid3X3,
  Infinity as InfinityIcon,
  Play,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Difficulty, HudSnapshot, QualityTier, UserSettings } from '../engine/types';

interface TitleOverlayProps {
  snapshot: HudSnapshot;
  onPlay: () => void;
  onOpenLevels: () => void;
  onStartEndless: () => void;
  onSelectDifficulty: (d: Difficulty) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onUiHover?: () => void;
  onUiClick?: () => void;
}

const DIFF_OPTIONS: { id: Difficulty; label: string; note: string; icon: typeof Shield }[] = [
  { id: 'chill', label: 'Chill Flow', note: '5 shields · gentle pace', icon: Shield },
  { id: 'arcade', label: 'Arcade', note: 'Balanced flow & chaos', icon: Sparkles },
  { id: 'overdrive', label: 'Overdrive', note: 'High speed · 2× score', icon: Flame },
];

export function TitleOverlay({
  snapshot,
  onPlay,
  onOpenLevels,
  onStartEndless,
  onSelectDifficulty,
  onUpdateSettings,
  onUiHover,
  onUiClick,
}: TitleOverlayProps) {
  const [showSettings, setShowSettings] = useState(false);
  const qualities: QualityTier[] = ['ultra', 'balanced', 'eco'];

  return (
    <div className="pointer-events-none fixed inset-0 flex flex-col items-center justify-between p-6 md:p-10">
      <div className="flex w-full items-center justify-between">
        <div className="glass-panel rounded-full px-4 py-1.5 text-[11px] font-mono uppercase tracking-[0.22em] text-[#00F5D4]/90">
          3D Fluid Deflection Arcade
        </div>
        <div className="pointer-events-auto relative flex items-center gap-2">
          <div className="glass-panel hidden rounded-full px-4 py-1.5 text-[11px] font-mono text-slate-300 sm:block">
            Move cursor to swirl embers
          </div>
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-label="Open graphics and accessibility settings"
            className="glass-panel inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-200 transition hover:border-[#00F5D4]/60"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#00F5D4]" />
            {snapshot.settings.quality}
          </button>
          {showSettings && (
            <div className="glass-panel absolute top-11 right-0 z-30 w-64 rounded-2xl p-4 text-left">
              <div className="mb-2 text-[10px] font-mono uppercase tracking-[0.18em] text-slate-400">
                Graphics Quality
              </div>
              <div className="flex gap-1.5">
                {qualities.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onUpdateSettings({ quality: q })}
                    className={`flex-1 cursor-pointer rounded-full border py-1 text-[11px] font-bold capitalize transition ${
                      snapshot.settings.quality === q
                        ? 'border-[#A855F7] bg-[#A855F7]/25 text-white'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <div className="mt-3 space-y-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ reducedMotion: !snapshot.settings.reducedMotion })
                  }
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-slate-200 hover:bg-white/10"
                >
                  <span>Reduced Motion</span>
                  <span className={snapshot.settings.reducedMotion ? 'text-[#00F5D4]' : 'text-slate-500'}>
                    {snapshot.settings.reducedMotion ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ highContrast: !snapshot.settings.highContrast })
                  }
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-slate-200 hover:bg-white/10"
                >
                  <span>High-Contrast Shots</span>
                  <span className={snapshot.settings.highContrast ? 'text-[#FFE066]' : 'text-slate-500'}>
                    {snapshot.settings.highContrast ? 'ON' : 'OFF'}
                  </span>
                </button>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ sfxEnabled: !snapshot.settings.sfxEnabled })}
                    className="flex-1 cursor-pointer rounded-xl border border-white/10 bg-white/5 py-1.5 font-semibold text-slate-200 hover:bg-white/10"
                  >
                    SFX {snapshot.settings.sfxEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ musicEnabled: !snapshot.settings.musicEnabled })
                    }
                    className="flex-1 cursor-pointer rounded-xl border border-white/10 bg-white/5 py-1.5 font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Music {snapshot.settings.musicEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="pointer-events-auto glass-panel animate-float-slow flex max-w-xl flex-col items-center rounded-3xl px-8 py-9 text-center md:px-12 md:py-10">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#00F5D4]/30 bg-[#00F5D4]/10 px-3.5 py-1 text-[11px] font-mono uppercase tracking-[0.2em] text-[#00F5D4]">
          <Zap className="h-3.5 w-3.5" />
          Zero Weapons. Pure Current.
        </div>

        <h1 className="glow-turquoise text-5xl font-black tracking-[0.12em] text-white md:text-6xl">
          FLOW<span className="text-[#00F5D4]">BENDER</span>
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300 md:text-base">
          Paint glowing force currents to bend enemy missiles back in White-Hot chains.
        </p>

        {/* Difficulty pills */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {DIFF_OPTIONS.map((opt) => {
            const active = snapshot.difficulty === opt.id;
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                title={opt.note}
                onClick={() => onSelectDifficulty(opt.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#00F5D4] bg-[#00F5D4]/20 text-white shadow-[0_0_20px_rgba(0,245,212,0.3)]'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div className="mt-7 flex w-full flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onMouseEnter={onUiHover}
            onClick={() => {
              onUiClick?.();
              onPlay();
            }}
            className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#00F5D4] px-7 py-3.5 text-sm font-black uppercase tracking-[0.16em] text-[#04060B] shadow-[0_0_32px_rgba(0,245,212,0.5)] transition hover:scale-[1.02] hover:bg-[#38ffdf] active:scale-[0.99]"
          >
            <Play className="h-4 w-4 fill-current" />
            Play
          </button>
          <button
            type="button"
            onMouseEnter={onUiHover}
            onClick={() => {
              onUiClick?.();
              onOpenLevels();
            }}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:border-[#00F5D4]/60 hover:bg-white/10"
          >
            <Grid3X3 className="h-4 w-4 text-[#00F5D4]" />
            12 Sectors
          </button>
          <button
            type="button"
            onMouseEnter={onUiHover}
            onClick={() => {
              onUiClick?.();
              onStartEndless();
            }}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#A855F7]/40 bg-[#A855F7]/15 px-5 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-purple-100 transition hover:border-[#A855F7] hover:bg-[#A855F7]/25"
          >
            <InfinityIcon className="h-4 w-4 text-[#A855F7]" />
            Endless
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-full px-5 py-2 text-[11px] font-mono tracking-wide text-slate-300">
        <span className="text-[#00F5D4]">Drag</span> Jetstream ·{' '}
        <span className="text-[#A855F7]">Swirl / Right-Click / Space</span> Vortex ·{' '}
        <span className="text-[#FFE066]">Shift / Double-Tap</span> Pulse
      </div>
    </div>
  );
}
