import { useEffect, useRef, useState } from 'react';
import { Music, Pause, Radio, RotateCcw, Shield, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot, UserSettings } from '../engine/types';

interface HudOverlayProps {
  snapshot: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onTriggerPulse: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onUiHover?: () => void;
  onUiClick?: () => void;
}

export function HudOverlay({
  snapshot,
  onToggleMute,
  onTogglePause,
  onRestart,
  onTriggerPulse,
  onUpdateSettings,
  onUiHover,
  onUiClick,
}: HudOverlayProps) {
  const [displayScore, setDisplayScore] = useState(snapshot.score);
  const scoreRef = useRef(snapshot.score);
  const [scorePop, setScorePop] = useState(false);
  const [banner, setBanner] = useState<{ title: string; subtitle: string; color: string } | null>(
    null
  );
  const lastBannerKeyRef = useRef('');

  // Spring-animated rolling score counter
  useEffect(() => {
    let raf = 0;
    const target = snapshot.score;
    if (target > scoreRef.current) {
      setScorePop(true);
      window.setTimeout(() => setScorePop(false), 180);
    }
    const tick = () => {
      const diff = target - scoreRef.current;
      if (Math.abs(diff) <= 1) {
        scoreRef.current = target;
        setDisplayScore(target);
        return;
      }
      scoreRef.current += diff * 0.22;
      setDisplayScore(Math.round(scoreRef.current));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [snapshot.score]);

  // Biome / Sector transition title banner
  useEffect(() => {
    const key =
      snapshot.mode === 'endless'
        ? `endless-${snapshot.biome}`
        : `sector-${snapshot.levelId}`;
    if (key === lastBannerKeyRef.current) return;
    lastBannerKeyRef.current = key;
    const accent =
      snapshot.biome === 'solar_zenith'
        ? '#FFE066'
        : snapshot.biome === 'ultraviolet_forge'
          ? '#A855F7'
          : '#00F5D4';
    setBanner({
      title:
        snapshot.mode === 'endless'
          ? `ENDLESS · ${snapshot.biomeName.toUpperCase()}`
          : `SECTOR ${String(snapshot.levelId).padStart(2, '0')} · ${snapshot.biomeName.toUpperCase()}`,
      subtitle: snapshot.levelName,
      color: accent,
    });
    const timer = window.setTimeout(() => setBanner(null), 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.levelId, snapshot.biome, snapshot.biomeName, snapshot.levelName, snapshot.mode]);
  const comboPct =
    snapshot.comboMultiplier > 1
      ? Math.max(0, Math.min(100, (snapshot.comboTimer / snapshot.comboDuration) * 100))
      : 0;

  const comboColor =
    snapshot.comboMultiplier >= 8
      ? '#FFE066'
      : snapshot.comboMultiplier >= 4
        ? '#A855F7'
        : snapshot.comboMultiplier >= 2
          ? '#00F5D4'
          : '#94A3B8';

  return (
    <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-4 md:p-6">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Shields + Sector + Pulse */}
        <div className="flex flex-col gap-2">
          <div className="glass-panel flex items-center gap-3 rounded-2xl px-4 py-2.5">
            <div className="flex items-center gap-1.5">
              {Array.from({ length: snapshot.maxShields }).map((_, i) => (
                <Shield
                  key={i}
                  className={`h-4 w-4 transition-all ${
                    i < snapshot.shields
                      ? 'fill-[#00F5D4] text-[#00F5D4] drop-shadow-[0_0_8px_rgba(0,245,212,0.8)]'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
            <div className="h-4 w-px bg-white/15" />
            <div className="text-xs font-bold tracking-wider text-white">
              {snapshot.mode === 'endless'
                ? `ENDLESS · W${snapshot.waveIndex + 1}`
                : `S${String(snapshot.levelId).padStart(2, '0')} · ${snapshot.levelName}`}
            </div>
          </div>

          <button
            type="button"
            onMouseEnter={onUiHover}
            onClick={() => {
              onUiClick?.();
              onTriggerPulse();
            }}
            className="pointer-events-auto glass-panel flex w-fit cursor-pointer items-center gap-2 rounded-full px-3 py-1 text-[10px] font-mono uppercase tracking-wider transition hover:border-[#00F5D4]/50"
          >
            <Radio
              className={`h-3 w-3 ${
                snapshot.pulseReady ? 'text-[#00F5D4]' : 'text-slate-500'
              }`}
            />
            <span className={snapshot.pulseReady ? 'text-[#00F5D4]' : 'text-slate-400'}>
              {snapshot.pulseReady ? 'PULSE READY [SHIFT]' : 'RECHARGING'}
            </span>
            <div className="h-1 w-12 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[#00F5D4] transition-all duration-100"
                style={{ width: `${Math.round(snapshot.pulseCooldownRatio * 100)}%` }}
              />
            </div>
          </button>
        </div>

        {/* Top-Center: Boss Bar */}
        {snapshot.boss && (
          <div className="glass-panel hidden w-full max-w-md flex-col items-center rounded-2xl px-4 py-2.5 sm:flex">
            <div className="mb-1.5 flex w-full items-center justify-between text-[11px] font-black tracking-[0.18em]">
              <span className="text-[#FFE066]">{snapshot.boss.name}</span>
              <span className="font-mono text-slate-300">
                P{snapshot.boss.phase}/{snapshot.boss.totalPhases}
              </span>
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-black/50">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF4D2E] via-[#A855F7] to-[#FFE066] transition-all duration-150"
                style={{
                  width: `${Math.max(0, Math.min(100, (snapshot.boss.hp / snapshot.boss.maxHp) * 100))}%`,
                }}
              />
              {snapshot.boss.totalPhases === 2 && (
                <div className="absolute top-0 bottom-0 left-[55%] w-0.5 bg-white/60" />
              )}
              {snapshot.boss.totalPhases === 3 && (
                <>
                  <div className="absolute top-0 bottom-0 left-[33%] w-0.5 bg-white/60" />
                  <div className="absolute top-0 bottom-0 left-[66%] w-0.5 bg-white/60" />
                </>
              )}
            </div>
          </div>
        )}

        {/* Top-Right: Spring-Animated Score & Combo */}
        <div className="glass-panel flex min-w-[162px] flex-col items-end rounded-2xl px-4 py-2.5">
          <div
            className={`font-mono text-2xl font-black leading-none tabular-nums text-white transition-transform duration-150 ${
              scorePop ? 'scale-110' : 'scale-100'
            }`}
          >
            {displayScore.toLocaleString()}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span
              className={`font-mono text-[11px] font-black tracking-wider transition-transform duration-150 ${
                snapshot.comboMultiplier >= 8 ? 'glow-whitehot scale-105' : ''
              }`}
              style={{ color: comboColor }}
            >
              {snapshot.comboMultiplier}× {snapshot.comboTierLabel}
            </span>
          </div>
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full transition-all duration-75"
              style={{ width: `${comboPct}%`, backgroundColor: comboColor }}
            />
          </div>
        </div>
      </div>

      {/* Centered Biome / Sector Transition Banner */}
      {banner && (
        <div className="pointer-events-none fixed inset-x-0 top-24 flex justify-center px-4">
          <div
            className="glass-panel animate-float-slow flex flex-col items-center rounded-2xl border px-7 py-3 text-center"
            style={{ borderColor: `${banner.color}55` }}
          >
            <span
              className="font-mono text-[11px] font-bold tracking-[0.26em]"
              style={{ color: banner.color }}
            >
              {banner.title}
            </span>
            <span className="mt-0.5 text-lg font-black tracking-[0.12em] text-white">
              {banner.subtitle}
            </span>
          </div>
        </div>
      )}

      {/* Bottom-Center: Minimal Controls */}
      <div className="flex justify-center">
        <div className="pointer-events-auto glass-panel flex items-center gap-1.5 rounded-full px-2.5 py-1.5">
          <button
            type="button"
            onMouseEnter={onUiHover}
            onClick={() => {
              onUiClick?.();
              onToggleMute();
            }}
            aria-label="Toggle mute"
            className="cursor-pointer rounded-full p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            {snapshot.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onMouseEnter={onUiHover}
            onClick={() => {
              onUiClick?.();
              onUpdateSettings({ sfxEnabled: !snapshot.settings.sfxEnabled });
            }}
            aria-label="Toggle SFX"
            title="Toggle SFX"
            className={`cursor-pointer rounded-full p-2 transition hover:bg-white/10 ${
              snapshot.settings.sfxEnabled ? 'text-[#00F5D4]' : 'text-slate-600'
            }`}
          >
            <Sparkles className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseEnter={onUiHover}
            onClick={() => {
              onUiClick?.();
              onUpdateSettings({ musicEnabled: !snapshot.settings.musicEnabled });
            }}
            aria-label="Toggle music"
            title="Toggle music"
            className={`cursor-pointer rounded-full p-2 transition hover:bg-white/10 ${
              snapshot.settings.musicEnabled ? 'text-[#A855F7]' : 'text-slate-600'
            }`}
          >
            <Music className="h-4 w-4" />
          </button>
          <div className="mx-0.5 h-4 w-px bg-white/15" />
          <button
            type="button"
            onMouseEnter={onUiHover}
            onClick={() => {
              onUiClick?.();
              onTogglePause();
            }}
            aria-label="Pause game"
            className="cursor-pointer rounded-full p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <Pause className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseEnter={onUiHover}
            onClick={() => {
              onUiClick?.();
              onRestart();
            }}
            aria-label="Restart sector"
            className="cursor-pointer rounded-full p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
