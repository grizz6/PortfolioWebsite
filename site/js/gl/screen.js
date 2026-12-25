// Pictures of a scene that hold exactly what the screen would show: the same tones, ready to be put
// back on the screen without any change. The way through from page to page is made of these.
import * as THREE from "../vendor/three.module.min.js";

export function picture() {
  const t = new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
  t.texture.internalFormat = "RGBA8";   // keep the finished values as they are
  t.isXRRenderTarget = true;            // three.js finishes the tones for the screen and for headsets only
  return t;
}

// use only a share of a picture, from its lower left corner: something small needs fewer pixels
export function portion(t, share, high = share) {
  t.viewport.set(0, 0, Math.ceil(t.width * share), Math.ceil(t.height * high));
  t.scissor.copy(t.viewport);
  t.scissorTest = true;
}

// draw a scene to the screen (null) or into a picture
export function paint(renderer, s, target = null) {
  if (s.draw) s.draw(target);
  else { renderer.setRenderTarget(target); renderer.render(s.scene, s.cam); }
  renderer.setRenderTarget(null);
}
