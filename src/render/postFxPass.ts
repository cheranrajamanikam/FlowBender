import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const VignetteAberrationShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.34 },
    uAberration: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uAberration;
    varying vec2 vUv;
    void main() {
      vec2 centered = vUv - vec2(0.5);
      float dist = length(centered);
      vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);

      vec4 base;
      if (uAberration > 0.0001) {
        vec2 offset = dir * uAberration * dist * 1.4;
        float r = texture2D(tDiffuse, vUv + offset).r;
        vec4 g = texture2D(tDiffuse, vUv);
        float b = texture2D(tDiffuse, vUv - offset).b;
        base = vec4(r, g.g, b, g.a);
      } else {
        base = texture2D(tDiffuse, vUv);
      }

      // Subtle cinematic vignette keeping arena center razor-bright
      float vig = 1.0 - smoothstep(0.42, 0.92, dist) * uVignette;
      gl_FragColor = vec4(base.rgb * vig, base.a);
    }
  `,
};

export function createPostFxPass(): ShaderPass {
  return new ShaderPass(VignetteAberrationShader);
}
