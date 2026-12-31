// Live 3D: the original scene, driven entirely by the shared timeline and demonstration state.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as S from './scene';
import * as demo from './demo';
import * as D from './demos';

const C = (h: string | number) => new THREE.Color(h);
const V = (p: S.V3) => new THREE.Vector3(...p);

export type Live = S.Renderer & { quality(level: number): void; gpu: string };

export async function createEnhanced(canvas: HTMLCanvasElement, width: number, height: number): Promise<Live> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 400);
  const U = { uTime: { value: 3 }, uUnder: { value: 0 }, uLine: { value: 0 }, uFade: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) } };

  /* sky above, open water below: one dome, split by the waterline */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `uniform float uTime,uLine; uniform vec2 uRes; varying vec3 vD;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
    vec3 lin(vec3 c){return pow(c,vec3(2.2));}
    void main(){ vec3 d=normalize(vD); vec3 col;
     float x=gl_FragCoord.x/uRes.x, sy=gl_FragCoord.y/uRes.y;
     float edge=uLine+.012*sin(x*11.+uTime*1.7)+.007*sin(x*29.-uTime*2.3);
     if(uLine<.001||(uLine<.999&&sy>edge)){
       float y=max(d.y,0.);
       col=mix(lin(vec3(1.,.66,.44)),lin(vec3(.80,.43,.48)),smoothstep(0.,.07,y));
       col=mix(col,lin(vec3(.33,.28,.49)),smoothstep(.05,.18,y));
       col=mix(col,lin(vec3(.075,.11,.25)),smoothstep(.16,.42,y));
       vec3 sun=normalize(vec3(.30,.045,-1.)); float s=max(dot(d,sun),0.);
       col=mix(col,vec3(.0025,.020,.032),smoothstep(0.,.11,-d.y));
       col+=lin(vec3(1.,.72,.42))*step(-.004,d.y)*(pow(s,18.)*.5+pow(s,220.)*.7)+vec3(2.2,1.35,.7)*smoothstep(.99955,.99975,s);
       float cl=fbm(vec2(d.x/(d.y+.09)*.9,d.y*34.));
       col=mix(col,lin(vec3(.34,.21,.37)),smoothstep(.5,.78,cl)*smoothstep(.015,.05,y)*(1.-smoothstep(.12,.25,y))*.75);
       float ridge=.003+fbm(vec2(d.x*5.,2.))*.016*smoothstep(.05,.6,abs(d.x-.3));
       col=mix(col,lin(vec3(.36,.22,.36)),(1.-smoothstep(ridge-.0015,ridge+.0015,d.y))*step(-.02,d.y)*.85);
     } else {
       col=mix(lin(vec3(.012,.045,.075)),lin(vec3(.03,.17,.21)),smoothstep(-.5,.25,d.y));
       col=mix(col,lin(vec3(.13,.40,.42)),smoothstep(.2,.8,d.y));
       float a=d.x/max(-d.z,.2);
       float r=fbm(vec2(a*9.-d.y*2.2+uTime*.09,uTime*.08))*fbm(vec2(a*23.-d.y*5.-uTime*.13,3.+uTime*.03));
       col+=lin(vec3(.45,.75,.68))*smoothstep(.2,.55,r)*smoothstep(-.35,.35,d.y)*.55;
     }
     if(uLine>.001&&uLine<.999) col+=lin(vec3(.95,.9,.78))*(1.-smoothstep(0.,.006,abs(sy-edge)))*.8;
     gl_FragColor=vec4(col,1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); envScene.add(sky.clone());
  const envTarget = pm.fromScene(envScene);
  scene.environment = envTarget.texture;

  const hemi = new THREE.HemisphereLight(0xbfd6ff, 0x1b2a33, .9);
  const sun = new THREE.DirectionalLight(0xffc08a, 2.4); sun.position.set(8, 4, -10);
  const key = new THREE.DirectionalLight(0xcfe0ff, 1); key.position.set(-5, 6, 9);
  for (const l of [hemi, sun, key]) { l.layers.enableAll(); scene.add(l); }

  /* underwater absorption and caustics, added to every solid material */
  function wet<T extends THREE.Material>(mat: T) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'varying vec3 vW; uniform float uTime,uUnder;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
        if(vW.y<0.){
          vec2 p=vW.xz*1.7+vec2(vW.y*.9,vW.y*.4);
          float c=sin(p.x*2.1+uTime*.9+sin(p.y*1.7+uTime*.6))+sin(p.y*2.4-uTime*.7+sin(p.x*1.3));
          c=pow(max(0.,1.-abs(c)),5.);
          gl_FragColor.rgb+=vec3(.10,.22,.2)*c*exp(vW.y*.16)*.7;
          float far=uUnder>.5?1.-exp(-max(0.,length(vW-cameraPosition)-13.)*.09):1.-exp(vW.y*.13);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.0035,.028,.040),clamp(far,0.,.93));
        }`);
    };
    return mat;
  }

  /* water */
  const reflRT = new THREE.WebGLRenderTarget(1024, 640, { type: THREE.HalfFloatType });
  const mirrorCam = new THREE.PerspectiveCamera();
  mirrorCam.layers.enable(1);
  mirrorCam.matrixWorldAutoUpdate = false;
  const waterMat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uUnder: U.uUnder, uFade: U.uFade, uRes: U.uRes, tRefl: { value: reflRT.texture } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime,uUnder,uFade; uniform sampler2D tRefl; uniform vec2 uRes; varying vec3 vW;
    vec2 slope(vec2 p){ vec2 g=vec2(0.); float a=.035,f=.9;
      vec2 dirs[5]=vec2[](vec2(.2,1.),vec2(-.7,.7),vec2(.9,.5),vec2(-.3,1.),vec2(.6,-.8));
      for(int i=0;i<5;i++){ vec2 d=normalize(dirs[i]); g+=d*a*cos(dot(p,d)*f+uTime*(.6+.23*float(i))+float(i)*1.9); a*=.7; f*=1.75; } return g; }
    void main(){ vec3 V=normalize(cameraPosition-vW); float dist=length(cameraPosition-vW);
      vec2 g=slope(vW.xz)/(1.+dist*.025);
      if(uUnder<.5){
        vec3 N=normalize(vec3(-g.x,1.,-g.y));
        vec2 uv=gl_FragCoord.xy/uRes; uv.y=1.-uv.y; float rip=sin(vW.z*5.3+uTime*1.3+sin(vW.x*1.9))*sin(vW.z*2.1-uTime*.8+vW.x*.7); uv+=vec2(g.x*.3+rip*.006,g.y*1.1+rip*.014)*(.35+2.6/(dist+3.));
        vec3 r=texture2D(tRefl,clamp(uv,.002,.998)).rgb;
        float F=.05+.95*pow(1.-max(dot(N,V),0.),4.2);
        vec3 col=mix(vec3(.003,.030,.048),r*(.78-.16*rip)*vec3(.86,.88,1.),F);
        col+=vec3(1.,.55,.28)*pow(max(0.,1.-abs(vW.x-.30*(16.-vW.z))/(1.6+dist*.04)),2.)*smoothstep(.02,.09,g.y)*.5;
        float fog=smoothstep(60.,240.,dist); col=mix(col,vec3(.42,.20,.19),fog*.6);
        gl_FragColor=vec4(col,clamp(.36+F*.85,0.,1.)*uFade);
      } else {
        float w=.5+.5*sin(g.x*60.+g.y*45.+uTime);
        float win=exp(-dist*.09);
        gl_FragColor=vec4(mix(vec3(.02,.12,.15),vec3(.35,.62,.6),w*win),(.75*win+.12*exp(-dist*.03))*uFade);
      }
    }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), waterMat);
  water.rotation.x = -Math.PI / 2; water.renderOrder = 2; scene.add(water);

  /* helpers */
  function rr(w: number, h: number, r: number) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  function plate(w: number, h: number, r: number) {
    const g = new THREE.ShapeGeometry(rr(w, h, r), 12), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
    return g;
  }
  const painted: (() => void)[] = [];
  const aniso = renderer.capabilities.getMaxAnisotropy();
  function paintTex(w: number, h: number, draw: Parameters<typeof S.face>[2]) {
    const c = S.face(w, h, draw);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    painted.push(() => { S.face(w, h, draw, c); t.needsUpdate = true; });
    return t;
  }
  const tube3 = (pts: S.V3[], color: string, r: number) =>
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), 40, r, 8), new THREE.MeshBasicMaterial({ color: C(color) }));

  /* the screens belong to the air: the waterline sweeping up the glass wipes them, along the sky's own edge */
  function dry<T extends THREE.Material>(mat: T) {
    const before = mat.onBeforeCompile.bind(mat);
    mat.onBeforeCompile = (s, r) => {
      before(s, r);
      Object.assign(s.uniforms, { uTime: U.uTime, uLine: U.uLine, uRes: U.uRes });
      const declare = (s.fragmentShader.includes('float uTime') ? '' : 'uniform float uTime;\n') + 'uniform float uLine; uniform vec2 uRes;\n';
      s.fragmentShader = declare + s.fragmentShader.replace('void main() {', `void main() {
        if(uLine>.001){ float x=gl_FragCoord.x/uRes.x;
          if(uLine>.999||gl_FragCoord.y/uRes.y<uLine+.012*sin(x*11.+uTime*1.7)+.007*sin(x*29.-uTime*2.3)) discard; }`);
    };
    return mat;
  }

  /* screens standing in the water: layer 1, drawn after the post-processing so they stay untoned and sharp */
  const loader = new THREE.TextureLoader();
  const frameMat = dry(wet(new THREE.MeshStandardMaterial({ color: 0x1b2230, metalness: .85, roughness: .28 })));
  const waterClip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
  const screens = {} as Record<S.Id, THREE.Group>;
  const faces = {} as Record<S.Id, THREE.MeshBasicMaterial>;
  for (const id of S.IDS) {
    const { w, h, r, src } = S.SCREENS[id];
    const tex = await loader.loadAsync(src);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(w + .14, h + .14, r + .07), { depth: .16, bevelEnabled: true, bevelSize: .025, bevelThickness: .03, bevelSegments: 4, curveSegments: 12 }), frameMat);
    body.position.z = -.2;
    const mat = dry(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const front = new THREE.Mesh(plate(w, h, r), mat); front.position.z = .001;
    faces[id] = mat;
    g.add(body, front); g.traverse((o) => o.layers.set(1));
    screens[id] = g; scene.add(g);
  }

  /* beneath: shared parts */
  const glows: THREE.Sprite[] = [], captions: THREE.Object3D[] = [];
  const glowTex = paintTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  function sprite(color: string, w: number, h: number, op: number) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: C(color), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(w, h, 1); return s;
  }
  function glow(group: THREE.Group, color: string, x: number, y: number, w: number, h: number, op: number) {
    const s = sprite(color, w, h, op); s.position.set(x, y, .4); group.add(s); glows.push(s);
  }
  /* each structure fades as one, so remember what every material's own opacity is */
  const prepare = (o: THREE.Object3D) => o.traverse((n) => {
    const m = (n as THREE.Mesh).material as THREE.Material | undefined;
    if (m && m.userData.base === undefined) { m.userData.base = m.opacity; m.transparent = true; }
  });
  const unders = {} as Record<S.Id, THREE.Group>;
  for (const id of S.IDS) { unders[id] = new THREE.Group(); scene.add(unders[id]); }
  type Cell = { key: string; tex: THREE.CanvasTexture; canvas: HTMLCanvasElement; mesh: THREE.Mesh };
  const stacks = {} as Record<S.OtherId, { hot: THREE.Sprite[]; cells: Cell[]; signal: THREE.Group; dot: THREE.MeshBasicMaterial }>;
  for (const id of S.OTHERS) {
    const g = unders[id];
    const hot = S.strata(id).map((row, i) => {
      const s = new THREE.Group(), w = 3.1, h = .82;
      const tex = paintTex(1024, Math.round(1024 * h / w), S.paintSlab(row.label, row.sub, row.tone));
      const box = new THREE.Mesh(new RoundedBoxGeometry(w, h, .34, 4, .12), wet(new THREE.MeshStandardMaterial({ color: [0x123641, 0x9a6a2c, 0x1f6a6e][row.tone], roughness: .3, metalness: .5, emissive: [0x03141a, 0x6a3f0c, 0x0b3b3e][row.tone] })));
      const f = new THREE.Mesh(plate(w - .12, h - .12, .09), new THREE.MeshBasicMaterial({ map: tex, color: C(row.tone ? '#f2f2f2' : '#cccccc') }));
      f.position.z = .173; s.add(box, f); captions.push(f);
      s.position.set(...row.p); s.rotation.y = row.ry;
      if (row.tone === 1 && (i === 1 || i === 2)) glow(g, '#ffb04a', row.p[0], row.p[1], 3.4, .9, .28);
      g.add(s);
      if (row.linked) g.add(tube3(S.bend(row.from, row.to), row.tone === 1 ? S.GOLD : row.tone === 2 ? '#4fb6b2' : S.DIM, row.tone ? .03 : .018));
      const lamp = sprite('#ffe2aa', 4.6, 1.9, .4); lamp.position.set(row.p[0], row.p[1], -.3); lamp.visible = false; g.add(lamp);
      return lamp;
    });
    const cells = D.look(id, Infinity).cells.map((c, i, all) => {
      const canvas = S.face(256, 160, S.paintCell(c)), tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(S.CELL.w, S.CELL.h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      mesh.position.set(...S.cellAt(i, all.length)); g.add(mesh);
      return { key: '', tex, canvas, mesh };
    });
    const signal = new THREE.Group(), dot = new THREE.MeshBasicMaterial({ color: C(S.GOLD) });
    signal.add(new THREE.Mesh(new THREE.SphereGeometry(.14, 20, 14), dot), sprite('#ffd696', 1, 1, .75));
    signal.visible = false; g.add(signal);
    stacks[id] = { hot, cells, signal, dot };
  }

  /* beneath ChoTime: one connection */
  const col = unders.chotime;
  const glass = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: C('#7fe0da') }, o: { value: .55 } },
    vertexShader: `varying vec3 n,v; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-m.xyz; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform vec3 c; uniform float o; varying vec3 n,v; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.5); gl_FragColor=vec4(c*(f+.035)*o,1.); }`,
  });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 5.7, 48, 1, true), glass); tube.position.y = -6.4; col.add(tube);
  const ring = (r: number, t: number, y: number, color: string) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 96), new THREE.MeshBasicMaterial({ color: C(color) })); m.rotation.x = Math.PI / 2; m.position.y = y; col.add(m); };
  ring(1.12, .03, -3.55, '#6fc9c6'); ring(1.12, .03, -9.25, '#6fc9c6');
  glow(col, '#ffb04a', -.9, -2.55, 1.3, .7, .5); glow(col, '#ff6a55', .9, -2.55, 1.3, .7, .45); glow(col, '#46d5cc', 0, -3.6, 3.6, 1.2, .35);
  for (const l of S.LINES) col.add(tube3(S.bend(l.a, l.b), l.color, l.r));
  for (const p of S.PILLS) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.45, .36), new THREE.MeshBasicMaterial({ map: paintTex(512, 128, S.paintPill(p.text, p.color)), transparent: true }));
    m.position.set(...p.p); col.add(m); captions.push(m);
  }
  const metal = wet(new THREE.MeshStandardMaterial({ color: 0x16404a, metalness: .75, roughness: .3, emissive: 0x04161b }));
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, .36, 64), metal); m.position.y = -9.6 - i * .46; col.add(m);
    ring(1.555, .014, m.position.y + .18, '#3f9a9c');
  }
  const slotState: S.SlotState[] = S.ROWS.map(() => ({ on: 0, lost: false }));
  const slots = S.ROWS.map((name, i) => {
    const t = paintTex(256, 160, S.paintSlot(name, slotState[i])), redraw = painted[painted.length - 1];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.84, .54), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    const { p, a } = S.slotAt(i); m.position.set(...p); m.rotation.y = a; col.add(m);
    return redraw;
  });
  let blocks: THREE.Group[] = [], builtFor = -1, slotKey = '';
  function buildBlocks() {
    for (const b of blocks) {
      col.remove(b);
      b.traverse((o) => { const m = o as THREE.Mesh; if (!m.geometry) return; m.geometry.dispose(); const mat = m.material as THREE.MeshBasicMaterial; mat.map?.dispose(); mat.dispose(); });
    }
    blocks = demo.demo.frames.map((f) => {
      const g = new THREE.Group(), color = f.who === 'meal' ? S.CORAL : S.GOLD;
      const t = new THREE.CanvasTexture(S.face(768, 176, S.paintBlock(f))); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
      const box = new THREE.Mesh(new RoundedBoxGeometry(1.74, .42, .42, 3, .07), new THREE.MeshStandardMaterial({ color: C(f.error ? '#57202a' : color), roughness: .35, metalness: .3, emissive: C(f.error ? '#3a0a10' : color).multiplyScalar(f.error ? 1 : .22) }));
      const front = new THREE.Mesh(plate(1.66, .36, .05), new THREE.MeshBasicMaterial({ map: t }));
      front.position.z = .214; g.add(box, front); col.add(g); return g;
    });
    builtFor = demo.demo.version;
  }

  /* drifting particles */
  const N = 1400, pos = new Float32Array(N * 3);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) pos.set([rnd() * 36 - 14, -rnd() * 14 - .4, rnd() * 20 - 12], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0x9fe0d8, size: .06, map: glowTex, alphaTest: .02, transparent: true, opacity: .5, depthWrite: false });
  const dust = new THREE.Points(dg, dustMat); scene.add(dust);

  /* render */
  const composer = new EffectComposer(renderer);
  composer.renderTarget1.samples = composer.renderTarget2.samples = 4;
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .55, .9);
  composer.addPass(bloom); composer.addPass(new OutputPass());
  const flip = new THREE.Matrix4().makeScale(1, -1, 1);
  let W = width, H = height, cap = 2;
  function resize(w: number, h: number) {
    W = w; H = h;
    const dpr = Math.min(window.devicePixelRatio, cap);
    // the canvas stays sharp for the app screens, which are drawn straight onto it; only the scenery behind them is
    // rendered smaller when the device is slow
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr); composer.setSize(w, h);
    reflRT.setSize(Math.round(w * dpr * .75), Math.round(h * dpr * .75));
  }
  resize(width, height);
  // drawn with whatever faces are there, and painted again when ours arrive: the scene never waits for a font
  void S.fontsReady().then(() => {
    painted.forEach((f) => f()); builtFor = -1;
    for (const id of S.OTHERS) stacks[id].cells.forEach((c) => (c.key = ''));
  });

  for (const id of S.IDS) prepare(unders[id]);
  const fadeTo = (g: THREE.Group, seen: number) => {
    g.visible = seen > .002;
    g.traverse((n) => {
      const m = (n as THREE.Mesh).material as (THREE.Material & { uniforms?: Record<string, { value: number }> }) | undefined;
      if (!m) return;
      if (m.uniforms?.o) m.uniforms.o.value = .55 * seen; else m.opacity = m.userData.base * seen;
    });
  };

  function travel({ d, r, k, w, h, time, calm, carried }: S.Frame) {
    if (w !== W || h !== H) resize(w, h);
    const c = S.camera(d, w, h, k), under = c.eye[1] < 0;
    camera.fov = c.fov; camera.aspect = w / h; camera.position.set(...c.eye); camera.lookAt(...c.aim); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    for (const id of S.IDS) {
      const s = S.spot(id, w);
      screens[id].position.set(s.x, s.y, s.z); screens[id].rotation.y = s.ry;
      const [ux, uy, uz] = S.under(id, w);
      unders[id].position.set(ux, uy - S.sunk(r[id]), uz);
      faces[id].color.setScalar(1 - .65 * S.dimmed(d, k[id]));
    }
    const t = calm ? 3 : time;
    U.uTime.value = t; U.uUnder.value = under ? 1 : 0;
    U.uFade.value = S.span(Math.abs(c.eye[1]), 0, 1.2);
    sun.intensity = under ? .5 : 2.4;
    const air = S.submerged(c.eye[1]) < .999;
    for (const id of S.IDS) screens[id].visible = air;
    glows.forEach((g) => (g.visible = !under));
    captions.forEach((o) => (o.visible = under));
    dust.visible = c.eye[1] < 1;
    dustMat.opacity = .5 * S.span(-c.eye[1], -1, 1.5);
    dust.position.set(calm ? 0 : Math.sin(t * .11) * .7, calm ? 0 : Math.sin(t * .17) * .35, 0);

    if (builtFor !== demo.demo.version) buildBlocks();
    const v = demo.view(calm ? Infinity : performance.now());
    v.blocks.forEach((b, i) => { blocks[i].visible = b.visible; blocks[i].position.set(...b.p); });
    const now = calm ? Infinity : performance.now();
    for (const id of S.OTHERS) {
      const st = stacks[id], at = D.look(id, now);
      st.hot.forEach((lamp, i) => (lamp.visible = at.hot === i));
      st.signal.visible = at.at !== null;
      if (at.at !== null) { st.signal.position.set(...S.along(id, at.at)); st.dot.color.set(at.color); }
      st.cells.forEach((cell, i) => {
        const c = at.cells[i], key = `${c.title} ${c.note} ${c.on}`;
        cell.mesh.visible = under;
        if (cell.key !== key) { cell.key = key; S.face(256, 160, S.paintCell(c), cell.canvas); cell.tex.needsUpdate = true; }
      });
    }
    if (slotKey !== v.key) { slotKey = v.key; v.slots.forEach((s, i) => { Object.assign(slotState[i], s); slots[i](); }); }

    for (const id of S.IDS) { if (id === 'chotime') prepare(unders[id]); fadeTo(unders[id], S.presence(id, d, r)); }

    if (!under) {
      // planar mirror of the camera; the water flips the sample back vertically
      mirrorCam.matrixWorld.copy(flip).multiply(camera.matrixWorld).multiply(flip);
      mirrorCam.matrixWorldInverse.copy(mirrorCam.matrixWorld).invert();
      mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
      U.uLine.value = 0;
      water.visible = false; renderer.clippingPlanes = waterClip;
      renderer.setRenderTarget(reflRT); renderer.clear();
      renderer.render(scene, mirrorCam);
      renderer.setRenderTarget(null); renderer.clippingPlanes = []; water.visible = true;
    }
    U.uLine.value = S.submerged(c.eye[1]);
    // shaders place the waterline by pixel position, so they are told the size of whatever they are drawing into
    U.uRes.value.set(composer.renderTarget1.width, composer.renderTarget1.height);
    composer.render();
    if (air) {
      // after the mirror pass, so a screen the page is carrying keeps its reflection
      for (const id of S.IDS) screens[id].visible = !carried?.[id];
      renderer.getDrawingBufferSize(U.uRes.value);
      renderer.setRenderTarget(null); renderer.autoClear = false; renderer.clearDepth(); renderer.clippingPlanes = waterClip;
      camera.layers.set(1); renderer.render(scene, camera); camera.layers.set(0);
      renderer.clippingPlanes = []; renderer.autoClear = true;
    }
  }

  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    gpu: String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown'),
    travel,
    resize,
    quality(level) { cap = [2, 1.5, 1][level]; bloom.enabled = level < 2; resize(W, H); },
    dispose() { envTarget.dispose(); reflRT.dispose(); composer.dispose(); pm.dispose(); renderer.dispose(); },
  };
}
