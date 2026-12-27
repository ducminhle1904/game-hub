import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { N8AOPostPass } from 'n8ao';
import { constLevels, fixAo, pickPower } from '../src/render/ios.ts';

describe('shader của n8ao trên iPhone', () => {
  it('bản n8ao đang cài vẫn vá được: không còn đọc levels bằng chỉ số biến', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const pass = new N8AOPostPass(new THREE.Scene(), new THREE.PerspectiveCamera(), 8, 8);
    fixAo(pass);
    const src = pass.depthMipAtlas!.quad.material.fragmentShader, n = Number(/#define DEPTH_MIP_LEVELS (\d+)/.exec(src)![1]);
    expect(warn).not.toHaveBeenCalled();
    expect(src).toContain('uniform vec4 levels[DEPTH_MIP_LEVELS]');
    expect([...src.matchAll(/levels\[(?!DEPTH_MIP_LEVELS\])([^\]]*)\]/g)].map((m) => m[1])).toEqual(Array.from({ length: n }, (_, i) => String(i)));
    warn.mockRestore();
  });
  it('shader lạ hoặc còn chỗ đọc bằng biến thì không vá nửa vời', () => {
    const src = '#define DEPTH_MIP_LEVELS 2\nuniform vec4 levels[DEPTH_MIP_LEVELS];\nvoid main() { levels[level]; }';
    expect(constLevels(src)).toContain('if (i == 0) return levels[0]; return levels[1];');
    expect(constLevels(src.replace('levels[level];', 'levels[level]; levels[k];'))).toBeNull();
    expect(constLevels('void main() {}')).toBeNull();
  });
});

describe('kiểu context', () => {
  const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/27.2 Safari/604.1';
  it('iOS: kiểu mạnh đã hỏng thì dùng default, còn sống thì giữ', () => {
    expect(pickPower(IOS, () => false)).toBe('default');
    expect(pickPower(IOS, () => true)).toBe('high-performance');
  });
  it('máy khác không thử gì', () => {
    const alive = vi.fn(() => false);
    expect(pickPower('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15', alive)).toBe('high-performance');
    expect(alive).not.toHaveBeenCalled();
  });
});
