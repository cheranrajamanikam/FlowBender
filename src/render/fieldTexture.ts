import * as THREE from 'three';
import { GRID_H, GRID_W } from '../engine/types';
import { VectorField } from '../engine/vectorField';

/**
 * Packs a 72x42 VectorField into a normalized RGBA Uint8Array for GPU shader sampling:
 *   R = vx mapped [-28, 28] -> [0, 255]
 *   G = vz mapped [-28, 28] -> [0, 255]
 *   B = speed energy mapped [0, 22] -> [0, 255]
 *   A = vortex energy mapped [0, 1] -> [0, 255]
 */
export function packVectorFieldToRGBA(field: VectorField, out?: Uint8Array): Uint8Array {
  const size = field.width * field.height;
  const buf = out && out.length === size * 4 ? out : new Uint8Array(size * 4);

  for (let i = 0; i < size; i++) {
    const vx = field.vx[i];
    const vz = field.vz[i];
    const mag = Math.hypot(vx, vz);
    const ve = field.vortexEnergy[i];

    const o = i * 4;
    buf[o] = Math.round(Math.max(0, Math.min(1, vx / 28 * 0.5 + 0.5)) * 255);
    buf[o + 1] = Math.round(Math.max(0, Math.min(1, vz / 28 * 0.5 + 0.5)) * 255);
    buf[o + 2] = Math.round(Math.max(0, Math.min(1, mag / 22)) * 255);
    buf[o + 3] = Math.round(Math.max(0, Math.min(1, ve)) * 255);
  }
  return buf;
}

export class FieldDataTexture {
  readonly data: Uint8Array;
  readonly texture: THREE.DataTexture;

  constructor(width = GRID_W, height = GRID_H) {
    this.data = new Uint8Array(width * height * 4);
    this.texture = new THREE.DataTexture(
      this.data,
      width,
      height,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.flipY = false;
    this.texture.needsUpdate = true;
  }

  update(field: VectorField): void {
    packVectorFieldToRGBA(field, this.data);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
