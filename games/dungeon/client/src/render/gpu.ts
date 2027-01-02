// Phần của Hầm Ngục chỉ chạy trên WebGPU: trời, và trăng có bóng lá cùng vũng trăng. Nạp động khi trang mở với `?gpu`, nên bản WebGL2 không phải tải thêm gì.
// Sàn, tường, nhân vật, nước, lửa dùng chính vật liệu GLSL của game qua bộ dịch của core (`webgpu-material.ts`), nên sửa một chỗ là đổi cả hai bản.
import * as THREE from 'three/webgpu';
import { positionView, uniform } from 'three/tsl';
import { CLOUD, CLOUD_PARS } from '@hub/core/render/shadow.ts';
import { glsl } from '@hub/core/render/webgpu-material.ts';
import { MOON, MOON_PARS } from './moon.ts';
export { gpuSkyProbe } from '@hub/core/render/webgpu-env.ts';

/** Nhân bóng lá và vũng trăng vào đèn trăng. Ở WebGL2 việc này do `moonLit` và `patchSun` vá vào vòng lặp đèn của three. */
export function moonOnGpu(moon: THREE.DirectionalLight, camera: THREE.Camera): void {
  const to = new THREE.Vector3(), at = new THREE.Vector3(), c = new THREE.Color();
  const dir = (uniform(to) as unknown as { onRenderUpdate(f: () => unknown): THREE.Node }).onRenderUpdate(() => to.setFromMatrixPosition(moon.matrixWorld).sub(at.setFromMatrixPosition(moon.target.matrixWorld)).transformDirection(camera.matrixWorldInverse));
  const color = (uniform(c) as unknown as { onRenderUpdate(f: () => unknown): THREE.Node<'vec3'> }).onRenderUpdate(() => c.copy(moon.color).multiplyScalar(moon.intensity));
  const k = glsl({
    pars: `uniform mat4 viewMatrix; uniform vec3 cameraPosition;\n${CLOUD_PARS}${MOON_PARS}`, body: 'k = cloudShade(at, toSun) * moonPool(at, toSun);', out: ['k', 'float'],
    uniforms: { ...MOON, uCloud: { value: CLOUD }, viewMatrix: { value: camera.matrixWorldInverse }, cameraPosition: { value: camera.position } }, take: { at: { type: 'vec3', node: positionView as never }, toSun: { type: 'vec3', node: dir } },
  }) as unknown as THREE.Node<'float'>;
  (moon as unknown as { colorNode: THREE.Node }).colorNode = color.mul(k);
}
