// Glass. The scene is drawn once the way it looks inside the glass, then again with the glass bending
// that picture, and the light that comes through it lands on the paper.
import * as THREE from "../vendor/three.module.min.js";

const SHARE = 0.6;   // what is seen through glass needs fewer pixels

export class Lens {
  // `web`: a picture that hangs in the middle of the glass
  constructor(renderer, { magnify, edge, tint = "#ffd9d4", rim = "#a01826", web = null }) {
    this.renderer = renderer;
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const u = this.u = {
      uIn: { value: this.target.texture }, uRes: { value: new THREE.Vector2() }, uSize: { value: 0.3 }, uPart: { value: new THREE.Vector2(1, 1) },
      uMag: { value: 1 - 1 / magnify }, uEdge: { value: edge }, uTint: { value: new THREE.Color(tint) }, uRim: { value: new THREE.Color(rim) }
    };
    this.mat = new THREE.MeshPhysicalMaterial({ color: "#000", roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.5, depthTest: !!web, map: web });
    this.mat.userData.kind = web ? "web" : "clear";
    this.mat.customProgramCacheKey = () => this.mat.userData.kind;
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = "uniform sampler2D uIn;uniform vec2 uRes,uPart;uniform float uSize,uMag,uEdge;uniform vec3 uTint,uRim;\nvec4 through(vec2 q){return texture2D(uIn,clamp(q,0.,.999)*uPart);}\n"
        + s.fragmentShader.replace("#include <emissivemap_fragment>", `
        { vec2 q=gl_FragCoord.xy/uRes; vec3 V=normalize(vViewPosition); float nv=clamp(dot(normal,V),0.,1.);
          vec2 d=vec2(normal.x*uRes.y/uRes.x,normal.y)*uSize; float e=pow(1.-nv,3.)*uEdge, k=uMag+e;
          vec3 c=vec3(through(q-d*(k-.006-e*.03)).r,through(q-d*k).g,through(q-d*(k+.006+e*.03)).b);
          float f=.04+.96*pow(1.-nv,5.);
          totalEmissiveRadiance+=c*mix(uRim,uTint,smoothstep(.02,.62,nv))*(1.-f);
          /* the sun comes in at the top left and gathers on the other side, inside the glass */
          float in1=max(0.,dot(normal.xy,vec2(.62,-.62))+.12); totalEmissiveRadiance+=vec3(1.,.2,.1)*in1*in1*(.16+.5*smoothstep(.75,.25,nv)*smoothstep(0.,.2,nv));
          ${web ? "totalEmissiveRadiance+=max(texture2D(map,vMapUv).rgb-.02,0.)*.85+vec3(1.,.74,.64)*pow(1.-nv,3.)*.6;" : ""} }`);
    };
    this.size = new THREE.Vector2();
    this.at = new THREE.Vector3();
  }

  // how large the glass looks, as a share of the height of the picture
  measure(cam, at, radius) {
    this.u.uSize.value = radius / cam.position.distanceTo(at) * cam.projectionMatrix.elements[5] / 2;
    cam.updateMatrixWorld();
    this.at.copy(at).project(cam);
  }

  // inside(true) dresses the scene for the view through the glass, inside(false) puts it back
  draw(scene, cam, glass, inside, to = null) {
    const r = this.renderer, w = to ? this.size.set(to.viewport.z, to.viewport.w) : r.getDrawingBufferSize(this.size), x = Math.ceil(w.x * SHARE), y = Math.ceil(w.y * SHARE);
    const wide = to ? Math.ceil(to.width * SHARE) : x, high = to ? Math.ceil(to.height * SHARE) : y;     // a picture may be drawn in part
    if (this.target.width !== wide || this.target.height !== high) this.target.setSize(wide, high);
    this.target.viewport.set(0, 0, x, y);
    /* what is seen through it lies behind it, so nothing else is drawn; a little more than that, for it is seen from the side */
    const { scissor } = this.target, a = this.at, r1 = this.u.uSize.value * y * 1.16 + 6, left = Math.max(0, Math.floor((a.x + 1) / 2 * x - r1)), low = Math.max(0, Math.floor((a.y + 1) / 2 * y - r1));
    this.target.scissorTest = true;
    scissor.set(left, low, Math.max(1, Math.min(x, Math.ceil((a.x + 1) / 2 * x + r1)) - left), Math.max(1, Math.min(y, Math.ceil((a.y + 1) / 2 * y + r1)) - low));
    this.u.uPart.value.set(x / this.target.width, y / this.target.height);
    this.u.uRes.value.copy(w);
    glass.visible = false;
    inside(true);
    r.setRenderTarget(this.target);
    r.render(scene, cam);
    r.setRenderTarget(to);
    inside(false);
    glass.visible = true;
    r.shadowMap.autoUpdate = false;      // the shadows are the same in both
    r.render(scene, cam);
    r.shadowMap.autoUpdate = true;
  }
}

// the light through the glass
export function glow(radius, colour, hot, power) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 3, radius * 3), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { a: { value: new THREE.Color(colour) }, b: { value: new THREE.Color(hot) }, k: { value: power } },
    vertexShader: "varying vec2 v;void main(){v=uv*3.-1.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v;uniform vec3 a,b;uniform float k;
      void main(){float r=length(v),s=smoothstep(1.12,.8,r),h=exp(-dot(v-vec2(.38,-.42),v-vec2(.38,-.42))*7.);
      vec2 d=normalize(v+1e-4); float w=max(0.,dot(d,vec2(.67,-.74))),c=exp(-pow((r-.99-.07*w)*(16.-7.*w),2.))*w*w*w;       // a thin bright line where the edge bends the light together
      gl_FragColor=vec4(mix(mix(a,b,h*.8),vec3(1.,.62,.42),c*.75),max(s*k*(.75+h*.5),c*.8));
      #include <colorspace_fragment>
      }`
  }));
  m.renderOrder = 1;
  return m;
}
