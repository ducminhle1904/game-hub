// Bỏ những món mà bóng không thể rơi vào chỗ đang nhìn. Hình không đổi.
// Khung chiếu bóng rộng hơn màn hình nhiều để bóng không đổi nét khi camera đi. Nhìn theo hướng nắng thì vật và bóng của nó nằm cùng một chỗ, nên chỉ giữ món trùng với phần đang nhìn thấy.
import * as THREE from 'three';

/** vật nhận bóng nằm trong khoảng cao này, m; PAD: bề rộng viền mềm của bóng */
const LOW = -2, HIGH = 9, PAD = 1, CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const tight = new THREE.OrthographicCamera(), eye = new THREE.Vector3(), p = new THREE.Vector3(), box = new THREE.Box3(), roll = new THREE.Matrix4();
let frame = -1, view: THREE.Camera = tight;
function fit(cam: THREE.Camera, sun: THREE.Camera): void {
  let seen = true;
  // xoay khung quanh hướng nắng cho cạnh của nó theo cạnh màn hình: để chéo thì ôm thừa gần gấp đôi
  p.setFromMatrixColumn(cam.matrixWorld, 0).transformDirection(sun.matrixWorldInverse);
  tight.matrixWorldInverse.multiplyMatrices(roll.makeRotationZ(-Math.atan2(p.y, p.x)), sun.matrixWorldInverse);
  eye.setFromMatrixPosition(cam.matrixWorld); box.makeEmpty();
  for (const [x, y] of CORNERS) for (const h of [LOW, HIGH]) {
    p.set(x, y, 0.5).unproject(cam).sub(eye);
    seen &&= p.y < -0.05 * p.length();
    box.expandByPoint(p.multiplyScalar((h - eye.y) / p.y).add(eye).applyMatrix4(tight.matrixWorldInverse));
  }
  // tia không đi xuống hay camera nằm thấp: giữ nguyên khung chiếu
  if (!seen || eye.y <= HIGH) { view = sun; return; }
  const { near, far } = sun as THREE.OrthographicCamera;
  Object.assign(tight, { left: box.min.x - PAD, right: box.max.x + PAD, bottom: box.min.y - PAD, top: box.max.y + PAD, near, far });
  tight.coordinateSystem = sun.coordinateSystem; tight.updateProjectionMatrix(); view = tight;
}
export function cullShadow(m: THREE.BatchedMesh): void {
  const draw = THREE.BatchedMesh.prototype.onBeforeShadow;
  m.onBeforeShadow = (r, o, cam, sun, g, mat, group) => {
    // bản đồ bóng của đuốc (`lampmap.ts` của core) nhìn từ trên xuống, khung của nó hẹp sẵn: cắt theo khung của trăng là mất bóng của món ngay ngoài màn hình
    if (!(sun as THREE.OrthographicCamera).isOrthographicCamera) { draw.call(m, r, o, cam, sun, g, mat, group); return; }
    if (frame !== r.info.render.frame) { frame = r.info.render.frame; fit(cam, sun); }
    draw.call(m, r, o, cam, view, g, mat, group);
  };
}
