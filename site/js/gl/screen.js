// Pictures of a scene that hold exactly what the screen would show: the same tones, ready to be put
// back on the screen without any change.
import * as THREE from "../vendor/three.module.min.js";

export function picture(more = {}) {
  const t = new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, ...more });
  t.texture.internalFormat = "RGBA8";   // keep the finished values as they are
  t.isXRRenderTarget = true;            // three.js finishes the tones for the screen and for headsets only
  return t;
}

// draw a scene to the screen (null) or into a picture
export function paint(renderer, s, target = null) {
  if (s.draw) s.draw(target);
  else { renderer.setRenderTarget(target); renderer.render(s.scene, s.cam); }
  renderer.setRenderTarget(null);
}

// A photo of the screen, as it is now. It needs far less room than a picture to draw in.
const size = new THREE.Vector2();
export function photo(renderer, was = null) {
  renderer.getDrawingBufferSize(size);
  if (!was || was.image.width !== size.x || was.image.height !== size.y) {
    if (was) was.dispose();
    was = new THREE.FramebufferTexture(size.x, size.y);
    was.minFilter = was.magFilter = THREE.LinearFilter;
  }
  renderer.copyFramebufferToTexture(was);
  return was;
}

// The ball of a scene by itself, on nothing. It fills SHOWN of the picture, which is square.
export const SHOWN = 0.78;
const ALONE = 1, eye = new THREE.PerspectiveCamera(), at = new THREE.Vector3(), by = new THREE.Vector3(), flat = new THREE.Vector3(), clear = new THREE.Color();
eye.layers.set(ALONE);
export const portrait = () => { const t = picture({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); t.setSize(512, 512); return t; };
export function sit(renderer, { scene, cam, ball, alone }, target) {
  if (alone) alone();
  scene.traverse((o) => { if (o.isLight) o.layers.enable(ALONE); });
  ball.layers.enable(ALONE);
  const seen = ball.visible;
  ball.visible = true;
  flat.copy(ball.scale);
  ball.scale.setScalar(flat.z);          // round, even if it has just hit the ground
  const ground = scene.background, alpha = renderer.getClearAlpha(), far = ball.getWorldPosition(at).distanceTo(cam.position);
  eye.position.copy(cam.position);
  eye.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
  eye.lookAt(at);
  eye.fov = 360 / Math.PI * Math.asin(ball.r * ball.getWorldScale(by).z / far) / SHOWN;
  eye.updateProjectionMatrix();
  renderer.getClearColor(clear);
  renderer.setClearColor(0, 0);
  renderer.shadowMap.autoUpdate = false;
  scene.background = null;
  renderer.setRenderTarget(target);
  renderer.render(scene, eye);
  renderer.setRenderTarget(null);
  scene.background = ground;
  ball.scale.copy(flat);
  ball.visible = seen;
  renderer.shadowMap.autoUpdate = true;
  renderer.setClearColor(clear, alpha);
}
