// The way from one page to the next: sheet behind sheet with a round hole cut in each, all in the colour of
// the page you are heading for, and hung with words from it. That page lies at the bottom and comes up
// until it is the screen. Colours here are final ones, as on the screen, so they meet those of the page.
import * as THREE from "../vendor/three.module.min.js";
import { clamp, hash, mod, smooth } from "../util.js";

const SHEETS = 13, GAP = 1.35;                  // how many are in sight, and how far apart
const BANDS = 7, EVERY = 2.3;                   // the words, and how far apart they hang
const ROWS = 8;                                 // words on one sheet of them
const STYLES = [["#efe8e4", "#17090b"], ["#17090b", "#f8f1ee"], ["#f2b8a8", "#17090b"], ["#17090b", "#f7a328"]];

// all the words for one page on one picture, a row each
function print(words) {
  const c = document.createElement("canvas"), x = c.getContext("2d"), wide = [];
  c.width = 1024; c.height = 1024;
  words.slice(0, ROWS).forEach((word, i) => {
    const [ground, ink] = STYLES[i % STYLES.length];
    x.fillStyle = ground;
    x.fillRect(0, i * 128, 1024, 128);
    x.fillStyle = ink;
    x.font = '900 104px "Inter Tight"';
    if ("letterSpacing" in x) x.letterSpacing = "-5px";
    const w = Math.min(960, x.measureText(word).width);
    x.fillText(word, 28, i * 128 + 100, 960);
    wide.push((w + 52) / 1024);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { t, wide, n: wide.length };
}

// a colour as the screen shows it
export const plainColour = (css, c = new THREE.Color()) => c.setStyle(css, THREE.LinearSRGBColorSpace);

export function tunnel() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 1, 0.05, 60);
  const look = { uGround: { value: new THREE.Color() }, uAccent: { value: new THREE.Color() } };

  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: look, depthTest: false, depthWrite: false,
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: "uniform vec3 uGround;void main(){gl_FragColor=vec4(uGround,1.);}"
  }));
  back.renderOrder = -1;

  /* one sheet: flat, with a rounded edge around the hole */
  const line = [new THREE.Vector2(9, 0), new THREE.Vector2(1.3, 0), new THREE.Vector2(1.06, 0)];
  for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI / 2; line.push(new THREE.Vector2(1.045 - Math.sin(a) * 0.045, Math.cos(a) * 0.045 - 0.045)); }
  line.push(new THREE.Vector2(1, -0.1));
  const cut = new THREE.LatheGeometry(line, 96).rotateX(Math.PI / 2), tone = new THREE.InstancedBufferAttribute(new Float32Array(SHEETS * 2), 2);
  cut.setAttribute("tone", tone);
  const sheets = new THREE.InstancedMesh(cut, new THREE.ShaderMaterial({
    uniforms: look, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 tone;varying vec2 vTone;varying float vR,vD;varying vec3 vN;
      void main(){ vR=length(position.xy); vTone=tone; vN=normalize(mat3(instanceMatrix)*normal);
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform vec3 uGround,uAccent;varying vec2 vTone;varying float vR,vD;varying vec3 vN;
      void main(){
        float lit=dot(uGround,vec3(.3,.6,.1));                                   // is it a light page or a dark one
        vec3 deep=uGround*mix(vec3(.34,.3,.32),vec3(.8,.7,.68),lit), high=mix(uGround*1.2+vec3(.018,.008,.01),mix(uGround,vec3(1.,.97,.95),.5),lit);
        vec3 c=mix(mix(uGround,high,vTone.x),uAccent,vTone.y*.8), n=normalize(vN); if(n.z<0.) n=-n;
        float seen=vD/max(vD-${GAP.toFixed(2)},.05), off=max(seen-vR,0.)/seen;               // how far in from the edge of the sheet in front
        c=mix(c,deep,(exp(-off*13.)*.62+exp(-off*3.5)*.22)*smoothstep(1.4,2.2,vD));
        float l=dot(n,normalize(vec3(-.42,.72,.62))), edge=1.-smoothstep(1.035,1.05,vR);
        c*=1.+(l-.55)*edge*mix(.9,.28,lit); c+=pow(max(l,0.),18.)*edge*mix(.2,.1,lit);
        gl_FragColor=vec4(mix(c,uGround,smoothstep(4.,14.,vD)),1.);
      }`
  }), SHEETS);
  sheets.frustumCulled = false;
  scene.add(back, sheets);

  const strips = new THREE.Group();
  const bands = Array.from({ length: BANDS }, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.125), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, toneMapped: false }));
    m.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(8, 2));
    strips.add(m);
    return m;
  });
  scene.add(strips);

  /* the page at the bottom: its picture, seen through the last hole */
  const u = {
    uPic: { value: null }, uShare: { value: 1 }, uColour: { value: new THREE.Color() }, uShow: { value: 0 }, uAt: { value: new THREE.Vector2() }, uS: { value: 1 },
    uTurn: { value: 0 }, uRes: { value: new THREE.Vector2() }, uHalf: { value: new THREE.Vector2() }, uRound: { value: 1 }, uDeep: { value: 1 }
  };
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `uniform sampler2D uPic;uniform vec3 uColour;uniform float uShare,uShow,uS,uTurn,uRound,uDeep;uniform vec2 uAt,uRes,uHalf;
      void main(){
        vec2 p=(gl_FragCoord.xy-uAt)/uS, b=uHalf-uRound; vec2 w=abs(p)-b;
        float d=length(max(w,0.))+min(max(w.x,w.y),0.)-uRound, m=min(uHalf.x,uHalf.y), aa=.9/uS;
        float inside=1.-smoothstep(-aa,aa,d), edge=exp(min(d,0.)/(m*.09))*uDeep;
        float c=cos(uTurn),s=sin(uTurn); vec2 q=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
        vec3 col=mix(uColour,texture2D(uPic,clamp(q/uRes+.5,0.,.999)*uShare).rgb,uShow);
        float halo=exp(-max(d,0.)/(m*.05))*uDeep;
        gl_FragColor=vec4(col*(1.-edge*.34),max(inside,0.));
        if(inside<1.) gl_FragColor=mix(vec4(uColour*.5,halo*.35),gl_FragColor,inside);
      }`
  }));
  mouth.frustumCulled = false;
  mouth.renderOrder = 20;
  scene.add(mouth);

  const o = new THREE.Object3D(), prints = {};
  return {
    scene, cam,
    get: (key, words) => (prints[key] = prints[key] || print(words)),

    // `travel` is how far down you are, `roll` how it is turned, `ground` and `accent` its colours. `end` is
    // the page at the bottom: { picture, share, size, colour, shown, scale, turn, open }; share is the
    // part of the picture that is used, size what this is drawn at in pixels, and open runs to 1 as its round edge goes.
    set(travel, roll, words, end, pointer, aspect, ground, accent) {
      cam.aspect = aspect;
      cam.fov = aspect < 1 ? 84 : 66;
      cam.updateProjectionMatrix();
      const px = pointer.x * 0.2 * (1 - end.open), py = pointer.y * 0.2 * (1 - end.open);
      cam.position.set(px, py, 0);
      look.uGround.value.copy(ground);
      look.uAccent.value.copy(accent);
      strips.rotation.z = roll;
      const first = Math.floor(travel / GAP);
      for (let k = 0; k < SHEETS; k++) {
        const n = first + k, z = -(n * GAP - travel), a = hash(n, 6) * 6.28, off = 0.075;
        o.position.set(Math.cos(a) * off, Math.sin(a) * off, z);
        o.rotation.set(0, 0, a + roll);
        o.scale.set(1 + (hash(n, 2) - 0.5) * 0.16, 1 + (hash(n, 3) - 0.5) * 0.16, 1);
        o.updateMatrix();
        sheets.setMatrixAt(k, o.matrix);
        tone.setXY(k, hash(n, 4), mod(n, 4) === 2 ? 1 : 0);
      }
      sheets.instanceMatrix.needsUpdate = tone.needsUpdate = true;
      const j0 = Math.ceil(travel / EVERY);
      bands.forEach((m, k) => {
        const j = j0 + k, depth = j * EVERY - travel, row = mod(j, words.n), side = Math.floor(hash(j, 1) * 4), w = words.wide[row] * 1.75;
        const uv = m.geometry.attributes.uv, top = 1 - row / ROWS, low = 1 - (row + 1) / ROWS, end1 = words.wide[row];
        uv.setXY(0, 0, top); uv.setXY(1, end1, top); uv.setXY(2, 0, low); uv.setXY(3, end1, low);
        uv.needsUpdate = true;
        m.scale.set(w, 1.75, 1);
        const a = [Math.PI / 2, -Math.PI / 2, Math.PI, 0][side], r = 0.78;
        m.position.set(Math.cos(a) * r + (side < 2 ? (hash(j, 4) - 0.5) * 0.5 : 0), Math.sin(a) * r + (side > 1 ? (hash(j, 4) - 0.5) * 0.5 : 0), -depth);
        m.rotation.set(side === 0 ? 0.5 : side === 1 ? -0.5 : 0, 0, side === 2 ? Math.PI / 2 : side === 3 ? -Math.PI / 2 : 0);
        if (m.material.map !== words.t) { const had = !!m.material.map; m.material.map = words.t; if (!had) m.material.needsUpdate = true; }
        m.material.opacity = smooth((depth - 0.35) / 0.7) * clamp((BANDS * EVERY - depth) / 6);
      });

      const r = end.size, low = Math.min(r.x, r.y) / 2 * 0.96, open = smooth(end.open);
      const f = r.y / 2 / Math.tan(cam.fov * Math.PI / 360) / 26;   // the far end drifts a little with the pointer
      u.uRes.value.copy(r);
      u.uAt.value.set(r.x / 2 - px * f, r.y / 2 - py * f);
      u.uS.value = end.scale;
      u.uTurn.value = end.turn;
      u.uHalf.value.set(low + (r.x / 2 + 1 - low) * open, low + (r.y / 2 + 1 - low) * open);
      u.uRound.value = Math.max(low * (1 - open), low * 0.12 * Math.min(1, (1 - end.open) * 7));
      u.uDeep.value = 1 - smooth((end.open - 0.6) / 0.4);
      u.uPic.value = end.picture;
      u.uShare.value = end.share;
      u.uShow.value = end.shown;
      u.uColour.value.copy(end.colour);
    }
  };
}
