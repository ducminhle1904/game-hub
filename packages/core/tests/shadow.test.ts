// Bản vá bóng nắng dựa vào mã nguồn của three: nâng three mà file này đỏ thì sửa `patchSun`, không thì game mất bóng mềm và bóng mây mà không báo lỗi gì.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CLOUD, patchSun } from '../src/render/shadow.ts';

const copy = () => ({ shadowmap_pars_fragment: THREE.ShaderChunk.shadowmap_pars_fragment, lights_pars_begin: THREE.ShaderChunk.lights_pars_begin, lights_fragment_begin: THREE.ShaderChunk.lights_fragment_begin });

describe('vá bóng nắng của three', () => {
  it('bản three đang cài vẫn vá được: bóng mềm, bóng mây, lá xuyên sáng, bỏ đèn ngoài tầm', () => {
    const c = copy();
    expect(patchSun(c)).toBe(true);
    expect(c.shadowmap_pars_fragment.match(/softShadow\(/g)).toHaveLength(2); // khai báo và một chỗ gọi
    expect(c.lights_fragment_begin.match(/directLight\.color \*= shade/g)).toHaveLength(1);
    expect(c.lights_fragment_begin.indexOf('directLight.color *= shade')).toBeGreaterThan(c.lights_fragment_begin.indexOf('getShadow( directionalShadowMap'));
    expect(c.lights_fragment_begin).toMatch(/getPointLightInfo\([\s\S]*?if \( directLight\.visible \) \{ RE_Direct/);
    expect(THREE.ShaderLib.standard.uniforms.uCloud.value).toBe(CLOUD);
  });
  it('vá lần hai không chèn thêm gì', () => {
    const c = copy(); patchSun(c); const once = { ...c };
    expect([patchSun(c), c]).toEqual([true, once]);
  });
  it.each(['shadowmap_pars_fragment', 'lights_pars_begin', 'lights_fragment_begin'] as const)('three đổi %s: báo không vá được, không vá nửa vời', (k) => {
    const c = { ...copy(), [k]: 'void main() {}' }, was = { ...c };
    expect([patchSun(c), c]).toEqual([false, was]);
  });
});
