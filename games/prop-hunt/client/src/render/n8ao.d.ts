declare module 'n8ao' {
  import type { Pass } from 'postprocessing';
  import type { Camera, Color, Scene } from 'three';
  export class N8AOPostPass extends Pass {
    constructor(scene: Scene, camera: Camera, w?: number, h?: number);
    configuration: { aoRadius: number; distanceFalloff: number; intensity: number; color: Color; halfRes: boolean; gammaCorrection: boolean; screenSpaceRadius: boolean; aoSamples: number; denoiseSamples: number; denoiseRadius: number };
    setQualityMode(m: 'Performance' | 'Low' | 'Medium' | 'High' | 'Ultra'): void;
  }
}
