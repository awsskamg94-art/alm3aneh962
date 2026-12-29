/* ============================================================================
   emblem3d.js — شعار منظومة المعانيه ثلاثي الأبعاد (Three.js r170)
   شعار ذهبي واقعي (PBR + بيئة استوديو) يتفاعل مع حركة المؤشر:
   - يميل ويتبع المؤشر مع قصور حركي (نوابض)
   - إضاءة تتبع المؤشر فتتحرك اللمعات على الحواف المعدنية
   - حلقات مدارية تدور حول الشعار مع كُريات/جواهر مضيئة
   - يمكن سحبه بالفأرة أو الإصبع (رمي بقصور ذاتي)
   - جزيئات ذهبية (غبار + شرر) تلمع
   المصدر يُبنى إلى js/emblem3d.bundle.js (esbuild) — انظر tools/emblem3d/README.md
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Sprite, SpriteMaterial,
  Points, PointsMaterial, BufferGeometry, Float32BufferAttribute, CanvasTexture,
  Shape, Path, ExtrudeGeometry, CapsuleGeometry, TorusGeometry, SphereGeometry,
  OctahedronGeometry, MeshStandardMaterial, PMREMGenerator,
  EquirectangularReflectionMapping, SRGBColorSpace, ACESFilmicToneMapping,
  AdditiveBlending, DirectionalLight, PointLight,
} from 'three';

(() => {
  'use strict';
  const container = document.getElementById('heroEmblem');
  const canvas = document.getElementById('emblemCanvas');
  if (!container || !canvas) return;

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

  /* ------------------------------ Renderer ------------------------------ */
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    return; // يبقى الشعار الاحتياطي (SVG) ظاهراً
  }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = SRGBColorSpace;

  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const auto = reduceMotion ? 0 : 1;

  /* ------------------------------ Textures ------------------------------ */
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  }
  // بقعة ضوء بيضاوية ناعمة (لبّ ساطع + حواف متلاشية)
  function blob(ctx, cx, cy, rx, ry, rgb, a) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
    g.addColorStop(0.5, 'rgba(' + rgb + ',' + (a * 0.92) + ')');
    g.addColorStop(0.78, 'rgba(' + rgb + ',' + (a * 0.32) + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // خريطة بيئة استوديو (Equirectangular) — انعكاسات ذهبية واقعية
  const envTex = canvasTex(1024, 512, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#14110d');
    g.addColorStop(0.42, '#090807');
    g.addColorStop(0.6, '#060505');
    g.addColorStop(1, '#130d07');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // صناديق إضاءة ناعمة (softboxes)
    blob(ctx, 205, 145, 170, 78, '255,236,204', 0.95);
    blob(ctx, 205, 145, 80, 34, '255,250,238', 1);
    blob(ctx, 690, 175, 30, 150, '224,234,255', 0.9);
    blob(ctx, 690, 175, 11, 118, '255,255,255', 1);
    blob(ctx, 430, 150, 15, 138, '255,204,128', 0.85);
    blob(ctx, 560, 200, 8, 100, '255,255,255', 0.85);
    blob(ctx, 905, 210, 60, 120, '255,225,175', 0.5);
    // نقاط لمعان حادة
    blob(ctx, 120, 78, 20, 20, '255,255,255', 1);
    blob(ctx, 850, 92, 17, 17, '255,244,225', 1);
    blob(ctx, 318, 62, 13, 13, '255,255,255', 0.95);
    blob(ctx, 770, 56, 26, 14, '255,214,150', 0.9);
    blob(ctx, 500, 90, 10, 10, '255,255,255', 0.9);
    // انعكاس دافئ من الأسفل
    blob(ctx, 512, 448, 340, 72, '176,110,40', 0.5);
    blob(ctx, 140, 420, 190, 84, '120,72,26', 0.45);
    blob(ctx, 880, 430, 170, 70, '150,95,40', 0.4);
  });
  envTex.mapping = EquirectangularReflectionMapping;

  // هالة ذهبية
  const glowTex = canvasTex(256, 256, (ctx, W) => {
    const g = ctx.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
    g.addColorStop(0, 'rgba(255,222,150,0.9)');
    g.addColorStop(0.22, 'rgba(250,186,88,0.5)');
    g.addColorStop(0.5, 'rgba(215,140,45,0.14)');
    g.addColorStop(1, 'rgba(200,130,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, W);
  });

  // نقطة ناعمة للجزيئات
  const dotTex = canvasTex(64, 64, (ctx, W) => {
    const g = ctx.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,246,225,0.9)');
    g.addColorStop(0.62, 'rgba(255,214,140,0.28)');
    g.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, W);
  });

  // وميض نجمة رباعية على القمة
  const starTex = canvasTex(128, 128, (ctx, W) => {
    const c = W / 2;
    ctx.globalCompositeOperation = 'lighter';
    const streaks = [[2.4, 1.0, '255,240,205'], [1.2, 0.72, '255,255,245']];
    for (let s = 0; s < streaks.length; s++) {
      const w = streaks[s][0], len = streaks[s][1], col = streaks[s][2];
      for (let k = 0; k < 2; k++) {
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate(k * Math.PI / 2);
        const lg = ctx.createLinearGradient(-c * len, 0, c * len, 0);
        lg.addColorStop(0, 'rgba(' + col + ',0)');
        lg.addColorStop(0.5, 'rgba(' + col + ',0.95)');
        lg.addColorStop(1, 'rgba(' + col + ',0)');
        ctx.fillStyle = lg;
        ctx.fillRect(-c * len, -w / 2, c * len * 2, w);
        ctx.restore();
      }
    }
    const g = ctx.createRadialGradient(c, c, 0, c, c, c * 0.42);
    g.addColorStop(0, 'rgba(255,255,250,1)');
    g.addColorStop(0.35, 'rgba(255,232,180,0.55)');
    g.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, W);
  });

  /* ------------------------------ Scene --------------------------------- */
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 80);
  camera.position.set(0, 0, 20.5);
  camera.lookAt(0, 0.1, 0);

  const pmrem = new PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(envTex);
  scene.environment = envRT.texture;
  envTex.dispose();
  pmrem.dispose();

  /* ------------------------------ Materials ------------------------------ */
  const M = {
    outer: new MeshStandardMaterial({ color: 0xe0ad55, metalness: 1, roughness: 0.26, envMapIntensity: 1.25 }),
    inner: new MeshStandardMaterial({ color: 0xedbd62, metalness: 1, roughness: 0.2, envMapIntensity: 1.3 }),
    bright: new MeshStandardMaterial({ color: 0xf6cc74, metalness: 1, roughness: 0.13, envMapIntensity: 1.45 }),
    dim: new MeshStandardMaterial({ color: 0xb08344, metalness: 1, roughness: 0.34, envMapIntensity: 1.1 }),
    bead: new MeshStandardMaterial({ color: 0xffe3a8, metalness: 0.3, roughness: 0.25, emissive: 0xffa53a, emissiveIntensity: 1.5 }),
  };

  /* ------------------------------ Emblem --------------------------------- */
  const root = new Group();
  const baseY = 0.15;
  root.position.y = baseY;
  scene.add(root);

  // حلقة سداسية مفرّغة (إطار) بجوانب مشطوفة لامعة
  function hexRingGeometry(outerR, thickness, depth, bevel, bevelSegments) {
    const so = outerR - bevel;               // نصف قطر الشكل قبل التوسيع بالشطف
    const si = outerR - thickness + bevel;   // نصف قطر الفتحة الداخلية
    const pts = (radius) => {
      const arr = [];
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 2 + i * Math.PI / 3;
        arr.push([radius * Math.cos(a), radius * Math.sin(a)]);
      }
      return arr;
    };
    const shape = new Shape();
    pts(so).forEach((p, i) => (i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1])));
    shape.closePath();
    const hole = new Path();
    pts(si).forEach((p, i) => (i === 0 ? hole.moveTo(p[0], p[1]) : hole.lineTo(p[0], p[1])));
    hole.closePath();
    shape.holes.push(hole);
    const geo = new ExtrudeGeometry(shape, {
      depth, steps: 1, curveSegments: 1,
      bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments,
    });
    geo.translate(0, 0, -depth / 2);
    return geo;
  }

  // الإطار الخارجي
  root.add(new Mesh(hexRingGeometry(3.05, 0.3, 0.36, 0.085, 6), M.outer));
  // الإطار الداخلي (أمامي)
  const innerHex = new Mesh(hexRingGeometry(2.07, 0.15, 0.24, 0.045, 5), M.inner);
  innerHex.position.z = 0.3;
  root.add(innerHex);

  // قضيب كبسولي بين نقطتين (طرفان مستديران كخطوط الشعار الأصلية)
  function bar(x1, y1, x2, y2, radius, material, z) {
    const dx = x2 - x1, dy = y2 - y1;
    const m = new Mesh(new CapsuleGeometry(radius, Math.hypot(dx, dy), 8, 20), material);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, z);
    m.rotation.z = Math.atan2(-dx, dy);
    return m;
  }

  // حرف A / الجبل
  const zA = 0.46;
  root.add(bar(-1.02, -1.28, 0, 1.08, 0.115, M.bright, zA));
  root.add(bar(0, 1.08, 1.02, -1.28, 0.115, M.bright, zA));
  root.add(bar(-0.5, -0.44, 0.5, -0.44, 0.098, M.bright, zA + 0.03));

  // نقطة القمة + وميضها
  const dot = new Mesh(new SphereGeometry(0.2, 48, 32), M.bright);
  dot.position.set(0, 1.6, 0.5);
  root.add(dot);
  const dotStar = new Sprite(new SpriteMaterial({
    map: starTex, color: 0xffffff, blending: AdditiveBlending, transparent: true,
    opacity: 0.85, depthWrite: false,
  }));
  dotStar.position.set(0, 1.6, 0.76);
  dotStar.scale.set(1.1, 1.1, 1);
  root.add(dotStar);

  // ذيل السيف أسفل السداسي
  root.add(bar(0, -2.92, 0, -3.42, 0.05, M.inner, 0.08));
  root.add(bar(0, -3.84, -0.47, -3.28, 0.055, M.inner, 0.1));
  root.add(bar(0, -3.84, 0.47, -3.28, 0.055, M.inner, 0.1));

  // الحلقات المدارية
  function makeGlow(tex, size, opacity) {
    const s = new Sprite(new SpriteMaterial({
      map: tex, color: 0xffffff, blending: AdditiveBlending, transparent: true,
      opacity, depthWrite: false,
    }));
    s.scale.set(size, size, 1);
    return s;
  }
  function makeOrbit(o) {
    const roll = new Group();
    roll.rotation.z = o.roll;
    const tilt = new Group();
    tilt.rotation.x = o.tiltX;
    tilt.rotation.y = o.tiltY || 0;
    roll.add(tilt);
    tilt.add(new Mesh(new TorusGeometry(o.R, o.tube, 14, 260), o.mat));
    const spinner = new Group();
    spinner.rotation.z = o.phase || 0;
    tilt.add(spinner);
    const bead = o.octa
      ? new Mesh(new OctahedronGeometry(o.beadR, 0), M.bright)
      : new Mesh(new SphereGeometry(o.beadR, 32, 24), M.bead);
    bead.position.set(o.R, 0, 0);
    spinner.add(bead);
    const glow = makeGlow(glowTex, o.glowSize, o.glowOpacity);
    glow.position.set(o.R, 0, 0);
    spinner.add(glow);
    root.add(roll);
    return { spinner, bead, glow, speed: o.speed, baseGlow: o.glowOpacity, selfSpin: !!o.octa };
  }
  const orbits = [
    makeOrbit({ R: 4.1, tube: 0.042, mat: M.bright, roll: -0.46, tiltX: 0.88, tiltY: 0.12, phase: 2.1, speed: 0.62, beadR: 0.16, glowSize: 1.02, glowOpacity: 0.82 }),
    makeOrbit({ R: 4.4, tube: 0.02, mat: M.dim, roll: 0.92, tiltX: -0.58, tiltY: 0.16, phase: 0.6, speed: -0.38, beadR: 0.115, octa: true, glowSize: 0.62, glowOpacity: 0.5 }),
  ];

  // الهالة الخلفية
  const halo = makeGlow(glowTex, 9.3, 0.36);
  halo.position.set(0, 0.05, -1.8);
  scene.add(halo);

  /* ------------------------------ Particles ------------------------------ */
  const dustCount = 96, sparkCount = 22;
  const palette = [[1.0, 0.82, 0.5], [1.0, 0.93, 0.76], [0.95, 0.62, 0.26], [1.0, 0.74, 0.38]];
  let seed = 962;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  function makePointSet(count, cfg) {
    const set = {
      pos: new Float32Array(count * 3),
      col: new Float32Array(count * 3),
      meta: [],
      cfg,
    };
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const ang = rnd() * TAU;
      const rad = 2.0 + Math.pow(rnd(), 0.8) * 2.9;
      const col = palette[Math.floor(rnd() * palette.length)];
      set.pos[i3] = Math.cos(ang) * rad;
      set.pos[i3 + 1] = (rnd() * 2 - 1) * 4.6;
      set.pos[i3 + 2] = (rnd() * 2 - 1) * cfg.depth;
      set.col[i3] = col[0]; set.col[i3 + 1] = col[1]; set.col[i3 + 2] = col[2];
      set.meta.push({
        baseX: set.pos[i3],
        speed: cfg.speedMin + rnd() * (cfg.speedMax - cfg.speedMin),
        sway: 0.05 + rnd() * 0.11, phase: rnd() * TAU, tw: 1.2 + rnd() * 2.4, col,
      });
    }
    const geo = new BufferGeometry();
    set.posAttr = new Float32BufferAttribute(set.pos, 3);
    set.colAttr = new Float32BufferAttribute(set.col, 3);
    geo.setAttribute('position', set.posAttr);
    geo.setAttribute('color', set.colAttr);
    const pts = new Points(geo, new PointsMaterial({
      size: cfg.size, map: dotTex, vertexColors: true, transparent: true, opacity: cfg.opacity,
      depthWrite: false, blending: AdditiveBlending, sizeAttenuation: true,
    }));
    pts.frustumCulled = false;
    set.points = pts;
    return set;
  }

  // غبار ذهبي ناعم + شرر لامع يومض
  const dustSet = makePointSet(dustCount, { size: 0.3, opacity: 0.8, depth: 1.8, speedMin: 0.1, speedMax: 0.32, twinkle: false });
  const sparkSet = makePointSet(sparkCount, { size: 0.56, opacity: 0.95, depth: 1.4, speedMin: 0.36, speedMax: 0.78, twinkle: true });

  const dustGroup = new Group();
  scene.add(dustGroup);
  dustGroup.add(dustSet.points, sparkSet.points);

  function stepPointSet(set, dt) {
    const pos = set.pos, col = set.col, meta = set.meta, n = meta.length;
    for (let i = 0; i < n; i++) {
      const m = meta[i], i3 = i * 3;
      if (auto) {
        let y = pos[i3 + 1] + m.speed * dt;
        if (y > 4.9) y = -4.9;
        pos[i3 + 1] = y;
        pos[i3] = m.baseX + Math.sin(t * 0.5 + m.phase) * m.sway;
      }
      if (set.cfg.twinkle) {
        const b = auto ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * m.tw + m.phase)) : 0.8;
        col[i3] = m.col[0] * b; col[i3 + 1] = m.col[1] * b; col[i3 + 2] = m.col[2] * b;
      }
    }
    set.posAttr.needsUpdate = true;
    if (set.cfg.twinkle) set.colAttr.needsUpdate = true;
  }

  /* ------------------------------ Lights --------------------------------- */
  const keyLight = new DirectionalLight(0xfff0d8, 2.6);
  keyLight.position.set(-5, 6, 8);
  scene.add(keyLight);

  const rimLight = new DirectionalLight(0xffb04a, 2.0);
  rimLight.position.set(5.5, -2.5, -5);
  scene.add(rimLight);

  const coolLight = new DirectionalLight(0xbcd0ff, 0.9);
  coolLight.position.set(6, 3.5, 6);
  scene.add(coolLight);

  const ptrLight = new PointLight(0xffd8a0, 40, 30, 2);
  ptrLight.position.set(0, 0, 5.2);
  scene.add(ptrLight);

  /* ------------------------------ Interaction ------------------------------ */
  const P = {
    tx: 0, ty: 0,              // المؤشر -1..1
    inside: false, hover: 0,
    speed: 0, lastX: 0, lastY: 0, lastT: 0,
    dragging: false, dragId: -1,
  };
  const flick = { x: 0, y: 0, vx: 0, vy: 0 };   // ميل إضافي من السحب + قصوره
  const cam = { x: 0, y: 0 };

  function onMove(e) {
    const now = performance.now();
    if (P.lastT) {
      const dt = Math.max(8, now - P.lastT);
      const d = Math.hypot(e.clientX - P.lastX, e.clientY - P.lastY);
      P.speed = Math.min(3.2, P.speed + (d / dt) * 0.9);
    }
    const dx = e.clientX - P.lastX, dy = e.clientY - P.lastY;
    P.lastX = e.clientX; P.lastY = e.clientY; P.lastT = now;
    P.tx = clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1);
    P.ty = clamp(-((e.clientY / window.innerHeight) * 2 - 1), -1, 1);
    if (P.dragging && e.pointerId === P.dragId) {
      flick.x = clamp(flick.x + dx * 0.0055, -1.0, 1.0);
      flick.y = clamp(flick.y + dy * 0.0045, -0.85, 0.85);
      flick.vx = clamp(dx * 0.22, -3.5, 3.5);
      flick.vy = clamp(dy * 0.18, -3.0, 3.0);
    }
  }
  window.addEventListener('pointermove', onMove, { passive: true });

  container.addEventListener('pointerenter', () => { P.inside = true; });
  container.addEventListener('pointerleave', () => { P.inside = false; });

  container.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    P.dragging = true;
    P.dragId = e.pointerId;
    P.lastX = e.clientX; P.lastY = e.clientY; P.lastT = performance.now();
    flick.vx = 0; flick.vy = 0;
    if (e.pointerType === 'mouse') e.preventDefault();
    try { container.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    container.classList.add('is-dragging');
  });
  function endDrag(e) {
    if (!P.dragging) return;
    if (e && e.pointerId != null && e.pointerId !== P.dragId) return;
    P.dragging = false;
    P.dragId = -1;
    P.lastT = 0;
    try { if (e && e.pointerId != null) container.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    container.classList.remove('is-dragging');
  }
  container.addEventListener('pointerup', endDrag);
  container.addEventListener('pointercancel', endDrag);
  // عند مغادرة المؤشر للنافذة يعود الشعار لوضعه الهادئ
  document.documentElement.addEventListener('mouseleave', () => {
    if (!P.dragging) { P.tx = 0; P.ty = 0; P.lastT = 0; P.lastX = 0; P.lastY = 0; }
  });
  window.addEventListener('blur', () => {
    P.tx = 0; P.ty = 0; P.inside = false; P.lastT = 0;
    endDrag();
  });

  /* ------------------------------ Springs ------------------------------ */
  const spring = (x) => ({ x: x || 0, v: 0 });
  const sp = { rx: spring(), ry: spring(), rz: spring(), sc: spring(1) };
  function springTo(s, target, dt, k, c) {
    s.v += ((target - s.x) * k - s.v * c) * dt;
    s.x += s.v * dt;
  }

  /* ------------------------------ Resize / loop ------------------------------ */
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(container);
  else window.addEventListener('resize', resize);

  let raf = 0, last = 0, t = 0, onScreen = true, firstFrame = false;

  function update(dt) {
    // سرعة المؤشر (تزيد حماس المدارات) + حالة التحويم
    P.speed *= Math.exp(-2.2 * dt);
    const hover = damp(P.hover, (P.inside || P.dragging) ? 1 : 0, 8, dt);
    P.hover = hover;

    // قصور السحب (رمي الشعار ثم عودته بسلاسة)
    if (!P.dragging) {
      flick.x += flick.vx * dt;
      flick.y += flick.vy * dt;
      flick.vx += (-flick.x * 22 - flick.vx * 3.6) * dt;
      flick.vy += (-flick.y * 22 - flick.vy * 3.6) * dt;
      flick.x = clamp(flick.x, -1.05, 1.05);
      flick.y = clamp(flick.y, -0.9, 0.9);
    }

    // ميل مستمر هادئ + ميل يتبع المؤشر + ميل السحب
    const idleY = Math.sin(t * 0.42) * 0.075 * auto;
    const idleX = Math.sin(t * 0.31 + 1.3) * 0.045 * auto;
    const idleZ = Math.sin(t * 0.26 + 0.4) * 0.03 * auto;
    springTo(sp.ry, P.tx * 0.42 + flick.x + idleY, dt, 46, 11);
    springTo(sp.rx, -P.ty * 0.34 + flick.y + idleX, dt, 46, 11);
    springTo(sp.rz, -P.tx * 0.055 + idleZ, dt, 40, 10);
    springTo(sp.sc, 1 + hover * 0.03, dt, 60, 12);

    root.rotation.set(sp.rx.x, sp.ry.x, sp.rz.x);
    root.position.y = baseY + Math.sin(t * 0.9) * 0.055 * auto;
    root.scale.setScalar(sp.sc.x);

    // كاميرا تنزاح قليلاً مع المؤشر (parallax حقيقي)
    cam.x = damp(cam.x, P.tx * 0.85, 4.5, dt);
    cam.y = damp(cam.y, P.ty * 0.55, 4.5, dt);
    camera.position.set(cam.x, cam.y, 20.5);
    camera.lookAt(0, 0.1, 0);

    // الإضاءة: المصباح الرئيسي ونقطة الضوء يتبعان المؤشر فتتحرك اللمعات على الذهب
    keyLight.position.set(-5 + P.tx * 6.5, 6 + P.ty * 4.5, 8);
    coolLight.position.set(6 + P.tx * 3, 3.5 + P.ty * 3, 6);
    ptrLight.position.set(P.tx * 5.5, P.ty * 3.6, 5.2);
    ptrLight.intensity = 40 + hover * 32 + Math.sin(t * 2.1) * 4;

    // دوران المدارات (يتسارع مع حركة المؤشر والتحويم)
    const boost = 1 + Math.min(P.speed, 2.6) * 0.75 + hover * 0.45;
    for (let i = 0; i < orbits.length; i++) {
      const o = orbits[i];
      o.spinner.rotation.z += o.speed * boost * auto * dt;
      o.glow.material.opacity = o.baseGlow * (0.82 + 0.18 * Math.sin(t * 3.1 + i * 1.7) * auto);
      if (o.selfSpin) {
        o.bead.rotation.y += dt * 1.3 * auto;
        o.bead.rotation.x += dt * 0.8 * auto;
      }
    }

    // وميض القمة والهالة
    const starS = 1.05 + 0.18 * Math.sin(t * 2.4) * auto + hover * 0.28;
    dotStar.scale.set(starS, starS, 1);
    dotStar.material.rotation = t * 0.18 * auto + 0.3;
    dotStar.material.opacity = 0.78 + 0.14 * Math.sin(t * 3.3);
    halo.material.opacity = 0.34 + 0.05 * Math.sin(t * 1.1) * auto + hover * 0.16 + Math.min(P.speed, 1.5) * 0.05;
    const hs = 9.3 + Math.sin(t * 1.1) * 0.25 * auto;
    halo.scale.set(hs, hs, 1);

    // الجزيئات: صعود بطيء + تمايل + وميض الشرر
    stepPointSet(dustSet, dt);
    stepPointSet(sparkSet, dt);
    dustGroup.rotation.y = cam.x * 0.16;
    dustGroup.rotation.x = -cam.y * 0.11;
  }

  function frame(now) {
    raf = 0;
    if (!onScreen || document.hidden) return;
    const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
    last = now;
    t += dt;
    update(dt);
    renderer.render(scene, camera);
    if (!firstFrame) { firstFrame = true; container.classList.add('webgl-ready'); }
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (raf || document.hidden || !onScreen) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting;
      if (onScreen) start();
    }, { threshold: 0.01 }).observe(container);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    onScreen = false;
    container.classList.remove('webgl-ready');
  }, false);

  start();
})();
