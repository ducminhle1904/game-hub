declare module 'n8ao' {
  import type { Pass } from 'postprocessing';
  import type { Camera, Color, Scene, ShaderMaterial } from 'three';
  export class N8AOPostPass extends Pass {
    constructor(scene: Scene, camera: Camera, w?: number, h?: number);
    configuration: { aoRadius: number; distanceFalloff: number; intensity: number; color: Color; halfRes: boolean; gammaCorrection: boolean; screenSpaceRadius: boolean; aoSamples: number; denoiseSamples: number; denoiseRadius: number };
    /** nội bộ của n8ao, `ios.ts` vá shader ở đây */ depthMipAtlas?: { quad: { material: ShaderMaterial } };
    setQualityMode(m: 'Performance' | 'Low' | 'Medium' | 'High' | 'Ultra'): void;
  }
}
