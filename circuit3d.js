/* مشهد ثلاثي الأبعاد مع واقع معزز عبر المتصفح (WebXR) — دائرة كهربائية تفاعلية
   يُستخدم في «محطة التيار» (المسار الثاني) وفي «غرفة طوارئ المنامة» (واجهة الهدف) */
import * as THREE from 'three';
import { OrbitControls } from './OrbitControls.js';

export { THREE };

/* نص عربي على لوحة (Sprite) */
export function label(text, opts = {}) {
  const c = document.createElement('canvas'), s = 4;
  const fs = (opts.size || 34) * s;
  const ctx = c.getContext('2d');
  ctx.font = `800 ${fs}px Taj, Tahoma, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 40 * s, h = fs + 26 * s;
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = opts.bg || 'rgba(10,26,51,.88)';
  const r = 18 * s; g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill();
  g.font = `800 ${fs}px Taj, Tahoma, sans-serif`; g.fillStyle = opts.color || '#fff';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.fillText(text, w / 2, h / 2 + 2 * s);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  const k = (opts.scale || 0.00012);
  sp.scale.set(w * k, h * k, 1); sp.renderOrder = 10;
  return sp;
}

/* صورة (أيقونة مادة) كلوحة واقفة */
export function picture(url, width = 0.07) {
  const tex = new THREE.TextureLoader().load(url, t => { sp.scale.set(width, width * t.image.height / t.image.width, 1); });
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sp.scale.set(width, width, 1);
  return sp;
}

/* المشهد: يعمل في وضع 3D (تدوير بالإصبع) أو في وضع الواقع المعزز */
export function makeStage(container, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.xr.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  if (opts.bg) scene.background = new THREE.Color(opts.bg);
  const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.01, 50);
  camera.position.set(0, 0.5, 0.72);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334466, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(0.4, 1, 0.6); scene.add(sun);
  const root = new THREE.Group(); scene.add(root);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.05, 0.02); controls.enableDamping = true; controls.minDistance = 0.25; controls.maxDistance = 1.4;
  controls.maxPolarAngle = Math.PI * 0.48;

  const pickables = []; let tapCb = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(origin, dir) {
    ray.set(origin, dir);
    const hits = ray.intersectObjects(pickables, true);
    if (hits.length) { let o = hits[0].object; while (o && !o.userData.pick) o = o.parent; if (o && tapCb) tapCb(o.userData.pick, o); }
  }
  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8 || renderer.xr.isPresenting) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    pick(ray.ray.origin.clone(), ray.ray.direction.clone());
  });

  /* الواقع المعزز: كشف الأسطح ووضع المشهد على الطاولة */
  let hitSource = null, placed = false, reticle = null, refSpace = null;
  reticle = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.08, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc83d }));
  reticle.matrixAutoUpdate = false; reticle.visible = false; scene.add(reticle);
  const ctrl = renderer.xr.getController(0); scene.add(ctrl);
  ctrl.addEventListener('select', () => {
    if (!placed && reticle.visible) {
      root.position.setFromMatrixPosition(reticle.matrix); root.visible = true; placed = true; reticle.visible = false;
      opts.onPlaced && opts.onPlaced(); return;
    }
    if (placed) {
      const m = new THREE.Matrix4().identity().extractRotation(ctrl.matrixWorld);
      const o = new THREE.Vector3().setFromMatrixPosition(ctrl.matrixWorld);
      const d = new THREE.Vector3(0, 0, -1).applyMatrix4(m);
      pick(o, d);
    }
  });
  async function arSupported() { try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-ar')); } catch (e) { return false; } }
  async function startAR(overlayEl) {
    const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'local-floor'], domOverlay: overlayEl ? { root: overlayEl } : undefined });
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    scene.background = null; root.visible = false; placed = false;
    const viewer = await session.requestReferenceSpace('viewer');
    hitSource = await session.requestHitTestSource({ space: viewer });
    refSpace = renderer.xr.getReferenceSpace();
    session.addEventListener('end', () => { hitSource = null; root.visible = true; root.position.set(0, 0, 0); if (opts.bg) scene.background = new THREE.Color(opts.bg); opts.onARend && opts.onARend(); });
    return session;
  }

  const tickers = [];
  const clock = new THREE.Clock();
  renderer.setAnimationLoop((t, frame) => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (frame && hitSource && !placed) {
      const res = frame.getHitTestResults(hitSource);
      if (res.length) { const p = res[0].getPose(refSpace); reticle.visible = true; reticle.matrix.fromArray(p.transform.matrix); } else reticle.visible = false;
    }
    tickers.forEach(f => f(dt, clock.elapsedTime));
    if (!renderer.xr.isPresenting) controls.update();
    renderer.render(scene, camera);
  });
  addEventListener('resize', () => {
    renderer.setSize(container.clientWidth, container.clientHeight);
    camera.aspect = container.clientWidth / container.clientHeight; camera.updateProjectionMatrix();
  });
  return { THREE, renderer, scene, camera, root, controls, pickables, onTap: f => tapCb = f, _fire: n => tapCb && tapCb(n), tick: f => tickers.push(f), arSupported, startAR };
}

/* بناء الدائرة: بطارية + مصباح + سلكان. mode: 'free' (طرف حر) أو 'gap' (فجوة لاختبار المواد) */
export function buildCircuit(stage, mode = 'free') {
  const g = new THREE.Group(); stage.root.add(g);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .5, metalness: .1 }, o));
  // لوح خشبي
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.012, 0.42), M(0xc8925a, { roughness: .8 }));
  board.position.y = -0.006; g.add(board);
  // البطارية (أفقية) الطرف الموجب يمينًا
  const bat = new THREE.Group(); bat.position.set(0, 0.036, 0.1); g.add(bat);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.15, 40).rotateZ(Math.PI / 2), M(0x1f2937, { metalness: .3 }));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0345, 0.0345, 0.05, 40).rotateZ(Math.PI / 2), M(0xd9a33a, { metalness: .6, roughness: .3 }));
  cap.position.x = 0.05; const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 24).rotateZ(Math.PI / 2), M(0xc0c6cf, { metalness: .8 }));
  nub.position.x = 0.081; bat.add(body, cap, nub); bat.userData.pick = 'battery';
  stage.pickables.push(bat);
  const lp = label('+', { size: 40, bg: '#d0392b' }); lp.position.set(0.09, 0.09, 0.1); g.add(lp);
  const lm = label('−', { size: 40, bg: '#2563eb' }); lm.position.set(-0.09, 0.09, 0.1); g.add(lm);
  const lb = label('البطارية'); lb.position.set(0, 0.105, 0.1); g.add(lb);
  // المصباح على قاعدة
  const bulb = new THREE.Group(); bulb.position.set(0, 0, -0.1); g.add(bulb);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.06), M(0x3b4252)); base.position.y = 0.01;
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.03, 32), M(0xb8bec8, { metalness: .8, roughness: .25 })); sock.position.y = 0.035;
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xf5f7fb, transparent: true, opacity: .55, emissive: 0x000000, roughness: .1 });
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.035, 40, 30), glassMat); glass.position.y = 0.083;
  const fil = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0015, 8, 30, Math.PI), M(0x6b7280, { emissive: 0x000000 })); fil.position.y = 0.08;
  const light = new THREE.PointLight(0xffd36b, 0, 0.9); light.position.y = 0.09;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd76a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(0.2, 0.2, 1); halo.position.y = 0.085;
  bulb.add(base, sock, glass, fil, light, halo); bulb.userData.pick = 'bulb'; stage.pickables.push(bulb);
  const lbl = label('المصباح'); lbl.position.set(0, 0.16, -0.1); g.add(lbl);
  // نقاط التوصيل
  const P = {
    plus: new THREE.Vector3(0.088, 0.036, 0.1), minus: new THREE.Vector3(-0.088, 0.036, 0.1),
    bR: new THREE.Vector3(0.04, 0.012, -0.1), bL: new THREE.Vector3(-0.04, 0.012, -0.1),
    clipA: new THREE.Vector3(-0.045, 0.012, 0.2), clipB: new THREE.Vector3(0.045, 0.012, 0.2),
    free: new THREE.Vector3(-0.15, 0.008, -0.03)
  };
  function wire(a, b, color, lift = 0.05, name) {
    const mid1 = a.clone().lerp(b, .33); mid1.y += lift; const mid2 = a.clone().lerp(b, .66); mid2.y += lift;
    const curve = new THREE.CatmullRomCurve3([a, mid1, mid2, b]);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.0045, 10), M(color, { roughness: .4 }));
    mesh.userData.pick = name; stage.pickables.push(mesh); g.add(mesh);
    return { mesh, curve };
  }
  const W = {};
  W.red = wire(P.plus, P.bR, 0xd0392b, 0.06, 'red');
  let blueEnd;
  if (mode === 'free') {
    W.blue = wire(P.bL, P.free, 0x2563eb, 0.05, 'blue');
    blueEnd = new THREE.Mesh(new THREE.SphereGeometry(0.012, 20, 16), M(0x2563eb, { emissive: 0x1d4ed8, emissiveIntensity: .6 }));
    blueEnd.position.copy(P.free); blueEnd.userData.pick = 'end'; stage.pickables.push(blueEnd); g.add(blueEnd);
    const le = label('طرف السلك الحر', { size: 28 }); le.position.set(P.free.x - 0.03, 0.075, P.free.z - 0.02); g.add(le); blueEnd.userData.label = le;
  } else {
    W.blue = wire(P.bL, P.clipB, 0x2563eb, 0.05, 'blue');
    W.blue2 = wire(P.minus, P.clipA, 0x2563eb, 0.04, 'blue2');
    [P.clipA, P.clipB].forEach(p => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.012, 0.018), M(0x9ca3af, { metalness: .9, roughness: .3 }));
      c.position.copy(p); g.add(c);
    });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.004, 0.06), M(0xffffff, { roughness: .9 }));
    pad.position.set(0, 0.002, 0.2); g.add(pad);
    const lg = label('ضع المادة هنا', { size: 26, bg: '#ff8a1f' }); lg.position.set(0, 0.045, 0.235); g.add(lg); g.userData.gapLabel = lg;
  }
  // جسيمات التيار
  const N = 26; const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe066 }), N);
  dots.visible = false; g.add(dots);
  let loop = null, phase = 0;
  function setLoop(curves) {
    const pts = []; curves.forEach(c => { for (let i = 0; i <= 30; i++) pts.push(c.getPoint(i / 30)); });
    loop = new THREE.CatmullRomCurve3(pts, true);
  }
  const m4 = new THREE.Matrix4();
  stage.tick(dt => {
    if (dots.visible && loop) {
      phase = (phase + dt * 0.12) % 1;
      for (let i = 0; i < N; i++) { const p = loop.getPointAt((phase + i / N) % 1); m4.makeTranslation(p.x, p.y + 0.004, p.z); dots.setMatrixAt(i, m4); }
      dots.instanceMatrix.needsUpdate = true;
    }
  });
  function setLit(on) {
    glassMat.emissive.setHex(on ? 0xffd34d : 0x000000); glassMat.emissiveIntensity = on ? 1.6 : 0; glassMat.opacity = on ? .9 : .55;
    fil.material.emissive.setHex(on ? 0xfff2a8 : 0); light.intensity = on ? 0.9 : 0; halo.material.opacity = on ? .75 : 0;
    dots.visible = on;
  }
  /* توصيل الطرف الحر بالطرف السالب للبطارية */
  function connectFree() {
    g.remove(W.blue.mesh); const i = stage.pickables.indexOf(W.blue.mesh); if (i >= 0) stage.pickables.splice(i, 1);
    W.blue = wire(P.bL, P.minus, 0x2563eb, 0.07, 'blue');
    if (blueEnd) { g.remove(blueEnd); blueEnd.userData.label && g.remove(blueEnd.userData.label); }
    // مسار الجسيمات: + → المصباح → − (يعود عبر البطارية)
    const back = new THREE.CatmullRomCurve3([P.minus, P.minus.clone().add(new THREE.Vector3(0.02, 0.0, 0)), P.plus.clone().add(new THREE.Vector3(-0.02, 0, 0)), P.plus]);
    setLoop([W.red.curve, new THREE.LineCurve3(P.bR, P.bL), reverse(W.blue.curve), back]);
    setLit(true);
  }
  function reverse(c) { return new THREE.CatmullRomCurve3(c.points.slice().reverse()); }
  /* وضع مادة في الفجوة (نشاط الهدف) */
  function testMaterial(conducts) {
    const back = new THREE.CatmullRomCurve3([P.minus, P.plus]);
    setLoop([W.red.curve, new THREE.LineCurve3(P.bR, P.bL), W.blue.curve, new THREE.LineCurve3(P.clipB, P.clipA), reverse(W.blue2.curve), back]);
    setLit(!!conducts);
  }
  return { group: g, P, setLit, connectFree, testMaterial, bulb, battery: bat };
}

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,230,140,.6)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
