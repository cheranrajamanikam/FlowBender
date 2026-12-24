import { ArrowRight, Grid3X3, Home, Play, RotateCcw, Star, Trophy } from 'lucide-react';
import { LEVELS } from '../engine/levels';
import { Difficulty, HudSnapshot, QualityTier, UserSettings } from '../engine/types';

interface VictoryOverlayProps {
  snapshot: HudSnapshot;
  onNext: () => void;
  onReplay: () => void;
  onOpenLevels: () => void;
}

export function VictoryOverlay({
  snapshot,
  onNext,
  onReplay,
  onOpenLevels,
}: VictoryOverlayProps) {
  const hasNext = snapshot.levelId < LEVELS.length;
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060B]/55 p-4 backdrop-blur-sm">
      <div className="glass-panel flex w-full max-w-md flex-col items-center rounded-3xl p-8 text-center">
        <div className="text-xs font-mono uppercase tracking-[0.22em] text-[#00F5D4]">
          Sector {String(snapshot.levelId).padStart(2, '0')} Cleared
        </div>
        <h2 className="mt-1 text-3xl font-black tracking-[0.1em] text-white">
          {snapshot.levelName}
        </h2>

        <div className="my-5 flex items-center gap-2">
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              className={`h-9 w-9 transition-all ${
                s <= snapshot.earnedStars
                  ? 'fill-[#FFE066] text-[#FFE066] drop-shadow-[0_0_16px_rgba(255,224,102,0.75)]'
                  : 'text-slate-700'
              }`}
            />
          ))}
        </div>

        <div className="grid w-full grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-black/25 p-3">
          <div>
            <div className="text-[10px] font-mono uppercase text-slate-400">Score</div>
            <div className="font-mono text-base font-black tabular-nums text-white">
              {snapshot.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase text-slate-400">Peak Chain</div>
            <div className="font-mono text-base font-black text-[#A855F7]">
              {snapshot.peakCombo}×
            </div>
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase text-slate-400">Max Bend</div>
            <div className="font-mono text-base font-black text-[#FFE066]">
              {snapshot.maxBendAchieved >= 3 ? 'HOT' : `${snapshot.maxBendAchieved}×`}
            </div>
          </div>
        </div>

        {snapshot.isNewBest && (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#FFE066]/15 px-3 py-1 text-[11px] font-bold text-[#FFE066]">
            <Trophy className="h-3.5 w-3.5" />
            New Sector Record!
          </div>
        )}

        <div className="mt-6 flex w-full flex-col gap-2.5">
          {hasNext && (
            <button
              type="button"
              onClick={onNext}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#00F5D4] py-3.5 text-sm font-black uppercase tracking-[0.14em] text-[#04060B] shadow-[0_0_28px_rgba(0,245,212,0.45)] transition hover:bg-[#38ffdf]"
            >
              Next Sector
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Replay
            </button>
            <button
              type="button"
              onClick={onOpenLevels}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              Sectors
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GameOverOverlayProps {
  snapshot: HudSnapshot;
  onRetry: () => void;
  onOpenLevels: () => void;
  onHome: () => void;
}

export function GameOverOverlay({
  snapshot,
  onRetry,
  onOpenLevels,
  onHome,
}: GameOverOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060B]/65 p-4 backdrop-blur-sm">
      <div className="glass-panel flex w-full max-w-md flex-col items-center rounded-3xl p-8 text-center">
        <div className="text-xs font-mono uppercase tracking-[0.22em] text-[#FF4D2E]">
          Core Breached
        </div>
        <h2 className="mt-1 text-3xl font-black tracking-[0.1em] text-white">
          {snapshot.mode === 'endless'
            ? `WAVE ${snapshot.waveIndex + 1}`
            : `SECTOR ${String(snapshot.levelId).padStart(2, '0')}`}
        </h2>

        <div className="my-5 font-mono text-4xl font-black tabular-nums text-white">
          {snapshot.score.toLocaleString()}
        </div>

        {snapshot.endlessRank !== null && (
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-[#FFE066]/15 px-3.5 py-1 text-xs font-bold text-[#FFE066]">
            <Trophy className="h-3.5 w-3.5" />
            Leaderboard Rank #{snapshot.endlessRank}
          </div>
        )}

        <div className="flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FF4D2E] py-3.5 text-sm font-black uppercase tracking-[0.14em] text-white shadow-[0_0_26px_rgba(255,77,46,0.45)] transition hover:brightness-110"
          >
            <RotateCcw className="h-4 w-4" />
            Instant Retry
          </button>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onOpenLevels}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              Sectors
            </button>
            <button
              type="button"
              onClick={onHome}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
            >
              <Home className="h-3.5 w-3.5" />
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PauseOverlayProps {
  snapshot: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
  onSelectDifficulty: (d: Difficulty) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
}

export function PauseOverlay({
  snapshot,
  onResume,
  onRestart,
  onHome,
  onSelectDifficulty,
  onUpdateSettings,
}: PauseOverlayProps) {
  const diffs: { id: Difficulty; label: string }[] = [
    { id: 'chill', label: 'Chill Flow' },
    { id: 'arcade', label: 'Arcade' },
    { id: 'overdrive', label: 'Overdrive' },
  ];
  const qualities: { id: QualityTier; label: string }[] = [
    { id: 'ultra', label: 'Ultra' },
    { id: 'balanced', label: 'Balanced' },
    { id: 'eco', label: 'Eco' },
  ];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060B]/60 p-4 backdrop-blur-sm">
      <div className="glass-panel flex w-full max-w-sm flex-col items-center rounded-3xl p-7 text-center">
        <h2 className="text-2xl font-black tracking-[0.18em] text-white">PAUSED</h2>

        <div className="mt-5 flex w-full justify-center gap-1.5">
          {diffs.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelectDifficulty(d.id)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                snapshot.difficulty === d.id
                  ? 'border-[#00F5D4] bg-[#00F5D4]/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        {/* Graphics Quality Tier */}
        <div className="mt-4 w-full rounded-2xl border border-white/10 bg-black/25 p-3">
          <div className="mb-2 text-[10px] font-mono uppercase tracking-[0.18em] text-slate-400">
            Graphics Tier
          </div>
          <div className="flex justify-center gap-1.5">
            {qualities.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => onUpdateSettings({ quality: q.id })}
                className={`flex-1 cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                  snapshot.settings.quality === q.id
                    ? 'border-[#A855F7] bg-[#A855F7]/25 text-white'
                    : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ reducedMotion: !snapshot.settings.reducedMotion })
              }
              className={`cursor-pointer rounded-xl border px-2 py-1.5 font-semibold transition ${
                snapshot.settings.reducedMotion
                  ? 'border-[#00F5D4]/70 bg-[#00F5D4]/20 text-[#00F5D4]'
                  : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              Reduced Motion
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ highContrast: !snapshot.settings.highContrast })
              }
              className={`cursor-pointer rounded-xl border px-2 py-1.5 font-semibold transition ${
                snapshot.settings.highContrast
                  ? 'border-[#FFE066]/70 bg-[#FFE066]/20 text-[#FFE066]'
                  : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              High-Contrast
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ sfxEnabled: !snapshot.settings.sfxEnabled })}
              className={`cursor-pointer rounded-xl border px-2 py-1.5 font-semibold transition ${
                snapshot.settings.sfxEnabled
                  ? 'border-[#00F5D4]/50 bg-[#00F5D4]/15 text-white'
                  : 'border-white/10 bg-white/5 text-slate-500'
              }`}
            >
              SFX: {snapshot.settings.sfxEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ musicEnabled: !snapshot.settings.musicEnabled })}
              className={`cursor-pointer rounded-xl border px-2 py-1.5 font-semibold transition ${
                snapshot.settings.musicEnabled
                  ? 'border-[#A855F7]/60 bg-[#A855F7]/15 text-white'
                  : 'border-white/10 bg-white/5 text-slate-500'
              }`}
            >
              Music: {snapshot.settings.musicEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="mt-6 flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#00F5D4] py-3 text-sm font-black uppercase tracking-[0.14em] text-[#04060B]"
          >
            <Play className="h-4 w-4 fill-current" />
            Resume
          </button>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart
            </button>
            <button
              type="button"
              onClick={onHome}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
            >
              <Home className="h-3.5 w-3.5" />
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
