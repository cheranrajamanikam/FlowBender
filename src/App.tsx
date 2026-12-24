import { useEffect, useMemo, useRef, useState } from 'react';
import { GameEngine } from './engine/gameEngine';
import { HudSnapshot } from './engine/types';
import { isWebGLAvailable } from './render/sceneManager';
import { GameViewport } from './ui/GameViewport';
import { HudOverlay } from './ui/HudOverlay';
import { LevelSelectModal } from './ui/LevelSelectModal';
import { GameOverOverlay, PauseOverlay, VictoryOverlay } from './ui/ResultOverlays';
import { TitleOverlay } from './ui/TitleOverlay';
import { TutorialOverlay } from './ui/TutorialOverlay';
import { WebGLFallback } from './ui/WebGLFallback';

export default function App() {
  const webglOk = useMemo(() => isWebGLAvailable(), []);
  const engineRef = useRef<GameEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new GameEngine();
  }
  const engine = engineRef.current;

  const [snapshot, setSnapshot] = useState<HudSnapshot>(() => engine.getSnapshot());
  const [showLevelSelect, setShowLevelSelect] = useState(false);

  useEffect(() => {
    return engine.subscribe(setSnapshot);
  }, [engine]);

  // Global keyboard shortcuts: Space vortex, Shift pulse, P/Esc pause, R restart, M mute
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        engine.triggerVortex(engine.cursorWorldX, engine.cursorWorldZ);
      } else if (e.key === 'Shift') {
        engine.triggerPulse();
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (showLevelSelect) {
          setShowLevelSelect(false);
        } else {
          engine.togglePause();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (engine.phase === 'playing' || engine.phase === 'paused' || engine.phase === 'gameover') {
          engine.restart();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        engine.toggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engine, showLevelSelect]);

  if (!webglOk) {
    return <WebGLFallback />;
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#04060B]">
      <GameViewport engine={engine} />

      {snapshot.phase === 'title' && !showLevelSelect && (
        <TitleOverlay
          snapshot={snapshot}
          onPlay={() => engine.startLevel(Math.max(1, snapshot.save.unlockedLevel))}
          onOpenLevels={() => setShowLevelSelect(true)}
          onStartEndless={() => engine.startEndless()}
          onSelectDifficulty={(d) => engine.setDifficulty(d)}
          onUpdateSettings={(patch) => engine.updateSettings(patch)}
          onUiHover={() => engine.audio.playUiHover()}
          onUiClick={() => engine.audio.playUiClick()}
        />
      )}

      {(snapshot.phase === 'playing' || snapshot.phase === 'paused') && (
        <>
          <HudOverlay
            snapshot={snapshot}
            onToggleMute={() => engine.toggleMute()}
            onTogglePause={() => engine.togglePause()}
            onRestart={() => engine.restart()}
            onTriggerPulse={() => engine.triggerPulse()}
            onUpdateSettings={(patch) => engine.updateSettings(patch)}
            onUiHover={() => engine.audio.playUiHover()}
            onUiClick={() => engine.audio.playUiClick()}
          />
          <TutorialOverlay step={snapshot.tutorialStep} />
        </>
      )}

      {snapshot.phase === 'paused' && (
        <PauseOverlay
          snapshot={snapshot}
          onResume={() => engine.togglePause()}
          onRestart={() => engine.restart()}
          onHome={() => engine.startTitle()}
          onSelectDifficulty={(d) => engine.setDifficulty(d)}
          onUpdateSettings={(patch) => engine.updateSettings(patch)}
          onUiHover={() => engine.audio.playUiHover()}
          onUiClick={() => engine.audio.playUiClick()}
        />
      )}

      {snapshot.phase === 'victory' && (
        <VictoryOverlay
          snapshot={snapshot}
          onNext={() => engine.startLevel(snapshot.levelId + 1)}
          onReplay={() => engine.restart()}
          onOpenLevels={() => {
            engine.startTitle();
            setShowLevelSelect(true);
          }}
        />
      )}

      {snapshot.phase === 'gameover' && (
        <GameOverOverlay
          snapshot={snapshot}
          onRetry={() => engine.restart()}
          onOpenLevels={() => {
            engine.startTitle();
            setShowLevelSelect(true);
          }}
          onHome={() => engine.startTitle()}
        />
      )}

      {showLevelSelect && (
        <LevelSelectModal
          snapshot={snapshot}
          onClose={() => setShowLevelSelect(false)}
          onSelectLevel={(id) => {
            setShowLevelSelect(false);
            engine.startLevel(id);
          }}
          onStartEndless={() => {
            setShowLevelSelect(false);
            engine.startEndless();
          }}
        />
      )}
    </div>
  );
}
