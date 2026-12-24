import { MonitorX } from 'lucide-react';

export function WebGLFallback() {
  return (
    <main className="flex h-screen w-screen items-center justify-center bg-[#04060B] p-6 text-center text-white">
      <div className="glass-panel max-w-md rounded-3xl p-8">
        <MonitorX className="mx-auto mb-4 h-12 w-12 text-[#FF4D2E]" />
        <h1 className="text-2xl font-black tracking-wider">WebGL Required</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          FlowBender renders a real-time 3D fluid ember arena using WebGL. Please enable hardware
          acceleration or open this page in a modern browser.
        </p>
      </div>
    </main>
  );
}
