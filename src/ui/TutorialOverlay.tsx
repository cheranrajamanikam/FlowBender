import { MoveRight, Orbit } from 'lucide-react';
import { TutorialStep } from '../engine/types';

interface TutorialOverlayProps {
  step: TutorialStep;
}

export function TutorialOverlay({ step }: TutorialOverlayProps) {
  if (step !== 'drag' && step !== 'swirl') return null;

  const isDrag = step === 'drag';
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 flex justify-center px-4">
      <div
        className={`glass-panel animate-pulse-ring inline-flex items-center gap-2.5 rounded-full border px-5 py-2.5 text-xs font-bold tracking-wide md:text-sm ${
          isDrag
            ? 'border-[#00F5D4]/60 text-[#00F5D4] shadow-[0_0_24px_rgba(0,245,212,0.28)]'
            : 'border-[#A855F7]/65 text-purple-200 shadow-[0_0_24px_rgba(168,85,247,0.34)]'
        }`}
      >
        {isDrag ? (
          <>
            <MoveRight className="h-4 w-4" />
            Drag across missiles to curve them back
          </>
        ) : (
          <>
            <Orbit className="h-4 w-4 text-[#A855F7]" />
            Swirl in a circle (or Right-Click / Space) for a Vortex
          </>
        )}
      </div>
    </div>
  );
}
