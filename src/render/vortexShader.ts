import * as THREE from 'three';

const VORTEX_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const VORTEX_FRAGMENT = `
uniform float uTime;
uniform float uSpin;
uniform float uFade;
uniform vec3 uCoreColor;
uniform vec3 uOuterColor;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);

  // Event-horizon dark interior + incandescent photon ring
  float horizon = smoothstep(0.14, 0.24, r);
  float photonRing = exp(-pow((r - 0.22) * 14.0, 2.0)) * 1.65;

  // Logarithmic multi-arm spiral plasma arcs
  float spiralPhase = ang * 3.0 - log(max(r, 0.08)) * 5.2 + uTime * 5.6 * uSpin;
  float spiral = pow(sin(spiralPhase) * 0.5 + 0.5, 2.6);
  float spiralMask = smoothstep(0.16, 0.34, r) * smoothstep(1.0, 0.42, r);

  // Inward-pulling orbital dust streaks
  float streaksPhase = ang * 7.0 + r * 9.0 + uTime * 8.2 * uSpin;
  float streaks = pow(sin(streaksPhase) * 0.5 + 0.5, 5.0) * smoothstep(0.22, 0.85, r) * (1.0 - r);

  // Fading outer harmonic ripple
  float outerRipple = exp(-pow((r - 0.84) * 12.0, 2.0)) * (0.55 + 0.45 * sin(uTime * 9.0));

  vec3 col = mix(uOuterColor, uCoreColor, smoothstep(0.9, 0.2, r));
  col = mix(col, vec3(1.0, 0.99, 0.95), photonRing * 0.5);

  float intensity = photonRing + spiral * spiralMask * 1.05 + streaks * 0.85 + outerRipple * 0.7;
  float alpha = min(1.0, intensity) * mix(0.28, 1.0, horizon) * uFade;

  gl_FragColor = vec4(col * (0.95 + photonRing * 0.65), alpha * 0.86);
}
`;

export function createVortexAccretionMaterial(
  coreHex: string,
  outerHex: string,
  spin: 1 | -1 = 1
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VORTEX_VERTEX,
    fragmentShader: VORTEX_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uSpin: { value: spin },
      uFade: { value: 1 },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uOuterColor: { value: new THREE.Color(outerHex) },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}
