import { Crown, Infinity as InfinityIcon, Star, Trophy, X } from 'lucide-react';
import { BIOME_PALETTES, LEVELS } from '../engine/levels';
import { BiomeId, HudSnapshot } from '../engine/types';

interface LevelSelectModalProps {
  snapshot: HudSnapshot;
  onClose: () => void;
  onSelectLevel: (levelId: number) => void;
  onStartEndless: () => void;
}

const BIOME_ORDER: BiomeId[] = ['obsidian_reef', 'ultraviolet_forge', 'solar_zenith'];

export function LevelSelectModal({
  snapshot,
  onClose,
  onSelectLevel,
  onStartEndless,
}: LevelSelectModalProps) {
  const totalStars = Object.values(snapshot.save.stars).reduce((acc, v) => acc + v, 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060B]/70 p-4 backdrop-blur-md">
      <div className="glass-panel relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl p-6 md:p-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black tracking-[0.12em] text-white">SECTOR SELECT</h2>
            <p className="mt-0.5 text-xs font-mono text-slate-400">
              {totalStars} / 36 STARS · 3 BIOMES · 3 BOSSES
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sector select"
            className="cursor-pointer rounded-full border border-white/15 bg-white/5 p-2 text-slate-300 transition hover:border-white/35 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6">
          {BIOME_ORDER.map((biomeId) => {
            const pal = BIOME_PALETTES[biomeId];
            const biomeLevels = LEVELS.filter((l) => l.biome === biomeId);
            return (
              <section key={biomeId}>
                <div className="mb-2.5 flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: pal.primary, boxShadow: `0 0 12px ${pal.primary}` }}
                  />
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-200">
                    {pal.name}
                  </h3>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {biomeLevels.map((lvl) => {
                    const earned = snapshot.save.stars[lvl.id] ?? 0;
                    const best = snapshot.save.highScores[lvl.id] ?? 0;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => onSelectLevel(lvl.id)}
                        className="group relative flex cursor-pointer flex-col items-start rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left transition hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.08]"
                      >
                        <div className="flex w-full items-center justify-between">
                          <span
                            className="font-mono text-xs font-bold"
                            style={{ color: pal.primary }}
                          >
                            S{String(lvl.id).padStart(2, '0')}
                          </span>
                          {lvl.isBoss && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                              style={{
                                backgroundColor: `${pal.accent}28`,
                                color: pal.accent,
                              }}
                            >
                              <Crown className="h-3 w-3" />
                              Boss
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 text-sm font-bold text-white">{lvl.name}</div>
                        <div className="mt-3 flex w-full items-center justify-between">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= earned
                                    ? 'fill-[#FFE066] text-[#FFE066]'
                                    : 'text-slate-600'
                                }`}
                              />
                            ))}
                          </div>
                          {best > 0 && (
                            <span className="font-mono text-[10px] tabular-nums text-slate-400">
                              {best.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Endless Flow Mode Card */}
        <div className="mt-7 rounded-2xl border border-[#A855F7]/35 bg-[#A855F7]/10 p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 text-sm font-black uppercase tracking-[0.16em] text-purple-200">
                <InfinityIcon className="h-4 w-4 text-[#A855F7]" />
                Endless Flow Mode
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Escalating waves cycling all 3 biomes with mini-bosses every 5 waves.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartEndless}
              className="cursor-pointer rounded-xl bg-[#A855F7] px-5 py-2.5 text-xs font-black uppercase tracking-[0.15em] text-white shadow-[0_0_24px_rgba(168,85,247,0.45)] transition hover:bg-[#b871fa]"
            >
              Launch Endless
            </button>
          </div>
          {snapshot.save.endlessLeaderboard.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3">
              {snapshot.save.endlessLeaderboard.slice(0, 5).map((entry, idx) => (
                <div
                  key={`${entry.date}-${idx}`}
                  className="inline-flex items-center gap-2 rounded-full bg-black/30 px-3 py-1 font-mono text-[11px] text-slate-200"
                >
                  <Trophy className="h-3 w-3 text-[#FFE066]" />
                  <span>#{idx + 1}</span>
                  <span className="font-bold tabular-nums text-white">
                    {entry.score.toLocaleString()}
                  </span>
                  <span className="text-slate-400">W{entry.wave}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
