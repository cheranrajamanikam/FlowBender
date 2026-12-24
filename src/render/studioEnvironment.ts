import * as THREE from 'three';

/**
 * Generates a procedural studio HDR-like environment map via PMREMGenerator
 * with angled obsidian-to-cyan, coral, violet, and cool-ivory softbox panels.
 * Zero external HDRI files required.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#040711');

  const disposables: Array<{ dispose: () => void }> = [];

  const domeGeo = new THREE.SphereGeometry(24, 24, 16);
  const domeMat = new THREE.MeshBasicMaterial({
    color: '#070b18',
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  disposables.push(domeGeo, domeMat);

  const panels: Array<{
    pos: [number, number, number];
    size: [number, number];
    color: string;
    intensity: number;
  }> = [
    // Cool ivory overhead softbox for crisp bevel & crystal speculars
    { pos: [0, 14, 2], size: [18, 9], color: '#D8F8FF', intensity: 1.9 },
    // Electric cyan rim panel (left-front)
    { pos: [-14, 7, -6], size: [14, 6], color: '#00F5D4', intensity: 3.1 },
    // Warm coral rim panel (right-front)
    { pos: [14, 6, 4], size: [12, 5.5], color: '#FF4D2E', intensity: 2.5 },
    // Ultraviolet rear kicker
    { pos: [0, 5, -14], size: [18, 4.5], color: '#A855F7', intensity: 2.4 },
    // Subtle gold low bounce
    { pos: [-8, -6, 10], size: [10, 4], color: '#FFE066', intensity: 0.9 },
  ];

  for (const p of panels) {
    const geo = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const col = new THREE.Color(p.color).multiplyScalar(p.intensity);
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    disposables.push(geo, mat);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  for (const d of disposables) {
    d.dispose();
  }

  return envRT;
}
