import { useEffect, useRef } from 'react';
import { GameEngine } from '../engine/gameEngine';
import { ScreenPopup } from '../render/effectsRenderer';
import { RendererController } from '../render/rendererController';

interface GameViewportProps {
  engine: GameEngine;
}

export function GameViewport({ engine }: GameViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popupLayerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new RendererController(container);
    const popupNodes = new Map<number, HTMLDivElement>();
    const activePointers = new Map<number, { x: number; z: number }>();
    const worldPt = { x: 0, z: 0 };
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let lastTitleRipple = 0;
    let rafId = 0;
    let lastFrameTime = performance.now();

    const syncPopups = (popups: ScreenPopup[]) => {
      const layer = popupLayerRef.current;
      if (!layer) return;
      const alive = new Set<number>();

      for (const p of popups) {
        alive.add(p.id);
        let el = popupNodes.get(p.id);
        if (!el) {
          el = document.createElement('div');
          el.className =
            'absolute left-0 top-0 pointer-events-none font-black tracking-wider whitespace-nowrap font-mono will-change-transform';
          el.style.textShadow = '0 0 14px currentColor, 0 2px 6px rgba(0,0,0,0.8)';
          layer.appendChild(el);
          popupNodes.set(p.id, el);
        }
        el.textContent = p.text;
        el.style.color = p.color;
        el.style.opacity = String(p.opacity);
        el.style.fontSize = `${Math.round(14 * p.scale)}px`;
        el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%)`;
      }

      for (const [id, el] of popupNodes) {
        if (!alive.has(id)) {
          el.remove();
          popupNodes.delete(id);
        }
      }
    };

    const handleResize = () => {
      if (!containerRef.current) return;
      renderer.resize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current) return;
      engine.audio.unlock();
      const rect = containerRef.current.getBoundingClientRect();
      renderer.projectPointer(e.clientX, e.clientY, rect, worldPt);

      // Right-click spawns Neon Vortex immediately
      if (e.button === 2) {
        engine.triggerVortex(worldPt.x, worldPt.z);
        return;
      }

      // Two-finger touch spawns Vortex
      if (activePointers.size === 1 && !activePointers.has(e.pointerId)) {
        engine.triggerVortex(worldPt.x, worldPt.z);
      }

      // Double-tap triggers Radial Pulse
      const now = performance.now();
      if (
        e.button === 0 &&
        now - lastTapTime < 280 &&
        Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 28
      ) {
        engine.triggerPulse();
        lastTapTime = 0;
      } else {
        lastTapTime = now;
        lastTapX = e.clientX;
        lastTapY = e.clientY;
      }

      activePointers.set(e.pointerId, { x: worldPt.x, z: worldPt.z });
      engine.setCursorWorld(worldPt.x, worldPt.z);
      if (engine.phase === 'title') {
        engine.emitTitleRipple(worldPt.x, worldPt.z, 1.15);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      renderer.projectPointer(e.clientX, e.clientY, rect, worldPt);
      engine.setCursorWorld(worldPt.x, worldPt.z);

      const prev = activePointers.get(e.pointerId);
      const nowSec = performance.now() * 0.001;
      if (prev) {
        engine.pointerDrag(prev.x, prev.z, worldPt.x, worldPt.z, nowSec);
        prev.x = worldPt.x;
        prev.z = worldPt.z;
      } else if (engine.phase === 'title') {
        // Live interactive ember field on title screen without holding mouse button
        const hoverPrev = activePointers.get(-999);
        if (hoverPrev) {
          const moveDist = Math.hypot(worldPt.x - hoverPrev.x, worldPt.z - hoverPrev.z);
          engine.pointerDrag(hoverPrev.x, hoverPrev.z, worldPt.x, worldPt.z, nowSec);
          if (moveDist > 1.2 && nowSec - lastTitleRipple > 0.38) {
            lastTitleRipple = nowSec;
            engine.emitTitleRipple(worldPt.x, worldPt.z, 0.72);
          }
          hoverPrev.x = worldPt.x;
          hoverPrev.z = worldPt.z;
        } else {
          activePointers.set(-999, { x: worldPt.x, z: worldPt.z });
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    container.addEventListener('contextmenu', onContextMenu);

    const frame = (now: number) => {
      const dt = Math.min((now - lastFrameTime) * 0.001, 0.05);
      lastFrameTime = now;
      engine.update(dt);
      const popups = renderer.render(dt, engine);
      syncPopups(popups);
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      container.removeEventListener('contextmenu', onContextMenu);
      popupNodes.forEach((n) => n.remove());
      popupNodes.clear();
      renderer.dispose();
    };
  }, [engine]);

  return (
    <div className="fixed inset-0 h-screen w-screen overflow-hidden bg-[#04060B]">
      <div ref={containerRef} className="h-full w-full cursor-crosshair touch-none" />
      <div ref={popupLayerRef} className="pointer-events-none fixed inset-0 overflow-hidden" />
    </div>
  );
}
