/* galaxy.js —— 第一幕：左侧代码栏 + 光粒子盘旋汇聚成星海（按 xinghai 成品 1:1 复刻） */
(function () {
  var canvas = document.getElementById('stage');
  var ctx = canvas.getContext('2d');
  var TAU = Math.PI * 2;

  /* ---------- 星系形态（与成品一致） ---------- */
  var ARMS = 3;
  var ARM_STEP = TAU / ARMS;
  var ARM_WIND = 4.0;
  var ARM_OFFSET = 1.9;
  var ELLIPSE_Y = 0.62;
  var CAM_DIST = 3.2;

  /* ---------- 三套配色（每套都是多色混合，不是纯色） ---------- */
  var PALETTES = [
    { /* 流金翡翠：祖母绿针叶 + 暖金灯圈 */
      name: '流金翡翠',
      bg: '#05130c',
      colors: [[120, 222, 172], [196, 255, 218], [255, 214, 138], [255, 241, 202], [148, 238, 200], [255, 231, 168]],
      mist: [[120, 232, 178], [255, 200, 120]],
      core: ['255,250,232', '216,255,236', '150,236,190', '92,200,160', '50,150,120', '30,100,80'],
      star: '202,255,226',
      heart: [110, 232, 176],
      backdrop: ['20,60,42', '9,30,20', '3,10,7'],
      wreath: {
        colors: ['#0d3a24', '#1a6b3f', '#2f9d63', '#8ff0b6', '#0f4030', '#3fae74', '#8c2438', '#c8455a',
                 '#701a28', '#a63040', '#b84258', '#c9a24a', '#ffe6a8', '#b08a2e', '#fff0c8', '#ffd98e', '#fffbe8'],
        glow: '#9ef0bc', spark: '#d8ffe8', dust: '#fff3d0'
      }
    },
    { /* 粉雪玫瑰：玫瑰粉 + 雪白 */
      name: '粉雪玫瑰',
      bg: '#140610',
      colors: [[255, 190, 220], [255, 226, 240], [255, 170, 200], [255, 216, 228], [240, 172, 216], [255, 246, 252]],
      mist: [[255, 170, 205], [255, 206, 226]],
      core: ['255,250,252', '255,226,238', '255,190,215', '240,150,185', '205,110,150', '170,80,120'],
      star: '255,215,236',
      heart: [255, 142, 186],
      backdrop: ['70,30,50', '30,12,24', '10,4,10'],
      wreath: {
        colors: ['#3a1424', '#6b2340', '#a33a5e', '#ff9dbe', '#401528', '#c25277', '#7a1c2c', '#c2354a',
                 '#4a1020', '#a02a44', '#c4566e', '#c9a24a', '#ffe6b8', '#b08a3e', '#fff2e0', '#ffcfe2', '#fffafc'],
        glow: '#ff9ec4', spark: '#ffd4e6', dust: '#fff0f6'
      }
    },
    { /* 冰晶极光：冰蓝 + 极光青紫 */
      name: '冰晶极光',
      bg: '#04101a',
      colors: [[150, 240, 255], [200, 232, 255], [190, 255, 240], [130, 200, 255], [190, 176, 255], [240, 252, 255]],
      mist: [[130, 220, 255], [170, 160, 255]],
      core: ['250,254,255', '215,246,255', '160,226,255', '110,190,255', '70,140,225', '50,100,190'],
      star: '205,240,255',
      heart: [130, 202, 255],
      backdrop: ['24,44,78', '10,20,40', '3,7,16'],
      wreath: {
        colors: ['#0d2f46', '#175d84', '#2f9bc0', '#9ce8ff', '#0e3a52', '#3fb2d0', '#7d1f40', '#c0406a',
                 '#5a1440', '#a02a58', '#c05a78', '#b98a3e', '#ffe6b8', '#a8822e', '#eefcff', '#bdf0ff', '#ffffff'],
        glow: '#8fe0ff', spark: '#d6f6ff', dust: '#eaf6ff'
      }
    }
  ];
  var themeIdx = 0;
  function P() { return PALETTES[themeIdx]; }
  /* 三维树（demo iframe）里的配色索引：与 PALETTES 一一对应
     流金翡翠 -> 0，粉雪玫瑰 -> 4，冰晶极光 -> 1 */
  var DEMO_PAL = [0, 4, 1];

  /* ---------- 状态 ---------- */
  var W = 0, H = 0, DPR = 1;
  var particles = [], bgStars = [];
  var spinPhase = 0, gatherPhase = 0, freezeT = null;
  var glowA = null, glowB = null;
  var yaw = 0.35, pitch = -0.45, zoom = 1;
  var dragging = false, lastX = 0, lastY = 0, lastT = 0;
  var tOff = 0;
  var growF = 1;
  var revealT = 0;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function choose(a) { return a[Math.floor(Math.random() * a.length)]; }

  /* ---------- 心搏音（WebAudio）：首次交互后才允许发声 ---------- */
  var AC = null, bus = null, lastBeat = -1;
  function ensureAudio() {
    if (!AC) {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      AC = new Ctor();
      var comp = AC.createDynamicsCompressor();
      comp.threshold.value = -22; comp.ratio.value = 7;
      comp.attack.value = 0.002; comp.release.value = 0.2;
      bus = AC.createGain(); bus.gain.value = 0.9;
      bus.connect(comp); comp.connect(AC.destination);
    }
    if (AC.state === 'suspended') AC.resume();
  }
  function noiseBuf(dur) {
    var len = Math.max(1, Math.floor(AC.sampleRate * dur));
    var buf = AC.createBuffer(1, len, AC.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  function heartSound(when, lub) {
    if (!AC) return;
    var base = lub ? 36 : 50;                 /* 更低，更沉 */
    var peak = lub ? 2.1 : 1.15;
    var dec = lub ? 0.62 : 0.42;
    var hm = [1, 1.5, 2.2], hg = [1, 0.34, 0.1];
    for (var i = 0; i < 3; i++) {
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * hm[i], when);
      o.frequency.exponentialRampToValueAtTime(Math.max(16, base * hm[i] * 0.62), when + dec * 0.9);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(peak * hg[i], when + (lub ? 0.02 : 0.014));
      g.gain.exponentialRampToValueAtTime(0.0001, when + dec * (0.75 + i * 0.1));
      o.connect(g); g.connect(bus);
      o.start(when); o.stop(when + dec + 0.15);
    }
    /* 次低频垫底，给“胸口一闷”的那种沉 */
    var sub = AC.createOscillator(), sg = AC.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(lub ? 24 : 33, when);
    sub.frequency.exponentialRampToValueAtTime(lub ? 17 : 24, when + dec * 0.8);
    sg.gain.setValueAtTime(0.0001, when);
    sg.gain.exponentialRampToValueAtTime(peak * 0.55, when + 0.03);
    sg.gain.exponentialRampToValueAtTime(0.0001, when + dec * 0.85);
    sub.connect(sg); sg.connect(bus);
    sub.start(when); sub.stop(when + dec + 0.15);

    /* 低频噪声做“扑”的肉感 */
    var src = AC.createBufferSource();
    src.buffer = noiseBuf(0.26);
    var nf = AC.createBiquadFilter();
    nf.type = 'lowpass';
    nf.frequency.setValueAtTime(lub ? 150 : 210, when);
    nf.Q.value = 0.9;
    var ng = AC.createGain();
    ng.gain.setValueAtTime(peak * 0.55, when);
    ng.gain.exponentialRampToValueAtTime(0.0001, when + 0.24);
    src.connect(nf); nf.connect(ng); ng.connect(bus);
    src.start(when);
  }

  /* ---------- 第二幕：跳动爱心（几何/跳动参数取自 跳动爱心-v8） ---------- */
  var HEART = {
    scale: 0.66,
    depth: 8.8,
    unit: 0.028,
    morphStart: 6.4,      /* 多转一会儿 → 刹住静止约 0.35s → 化形 */
    morphSpan: 2.1,       /* 从第一颗粒子出发到最后一颗到位 */
    colorIn: 1500,        /* 心成形后由浅入深 */
    hold: 700,
    beatPeriod: 1600, beatRise: 250, beatFall: 470, beatDip: 250,
    swell: 0.10, twist: 0.07,
    lightGain: 1.5, deepGain: 1.2
  };
  var HS = HEART.unit;
  var PHI1 = 0.61803398875, PHI2 = 0.75487766625;
  function frac(x) { return x - Math.floor(x); }
  function smooth(x) { return x * x * (3 - 2 * x); }

  /* 心形轮廓 + 弧长重参数化（分布均匀，尖角处不堆积） */
  var ARCN = 1200, arcU = new Float32Array(ARCN + 1), arcL = new Float32Array(ARCN + 1), arcTotal = 0;
  function outlineAt(t) {
    var st = Math.sin(t);
    return {
      x: 16 * st * st * st,
      y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
    };
  }
  (function buildArc() {
    var prev = outlineAt(0), acc = 0;
    arcL[0] = 0;
    for (var i = 1; i <= ARCN; i++) {
      var tt = i / ARCN * TAU;
      var pt = outlineAt(tt);
      acc += Math.hypot(pt.x - prev.x, pt.y - prev.y);
      arcU[i] = tt; arcL[i] = acc; prev = pt;
    }
    arcTotal = acc;
  })();
  function tAtArc(sq) {
    sq = frac(sq) * arcTotal;
    var lo = 0, hi = ARCN;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (arcL[mid] < sq) lo = mid + 1; else hi = mid;
    }
    var i = Math.max(1, lo);
    var seg = arcL[i] - arcL[i - 1] || 1;
    var f = (sq - arcL[i - 1]) / seg;
    return arcU[i - 1] + (arcU[i] - arcU[i - 1]) * f;
  }

  /* 心跳包络：快速收缩 → 干脆回弹 → 静息 */
  function contractAt(el) {
    var u = el % HEART.beatPeriod;
    if (u < HEART.beatRise) return 0.5 - 0.5 * Math.cos(Math.PI * u / HEART.beatRise);   /* 缓起、稍慢的收缩 */
    u -= HEART.beatRise;
    if (u < HEART.beatFall) return 0.5 + 0.5 * Math.cos(Math.PI * u / HEART.beatFall);   /* 回弹 */
    u -= HEART.beatFall;
    if (u < HEART.beatDip) return -0.3 * Math.sin(Math.PI * u / HEART.beatDip);          /* 轻轻过冲扩张，像呼气 */
    return 0;
  }

  /* 爱心光斑：浅档 / 深档 / 白色芯 */
  var hSprLight = null, hSprDeep = null, hSprCore = null;
  function makeSpriteC(stops) {
    var sz = 32, cv = document.createElement('canvas');
    cv.width = cv.height = sz;
    var g = cv.getContext('2d');
    var gr = g.createRadialGradient(sz / 2, sz / 2, 0, sz / 2, sz / 2, sz / 2);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = gr;
    g.fillRect(0, 0, sz, sz);
    return cv;
  }
  function buildHeartSprites() {
    var m = P().heart;
    var wr = Math.round(200 + m[0] * 0.22), wg = Math.round(200 + m[1] * 0.22), wb = Math.round(220 + m[2] * 0.14);
    hSprLight = makeSpriteC([
      [0, 'rgba(255,255,255,1)'],
      [0.18, 'rgba(' + wr + ',' + wg + ',' + wb + ',0.85)'],
      [0.45, 'rgba(' + Math.round(m[0] * 0.8) + ',' + Math.round(m[1] * 0.7) + ',' + Math.round(m[2] * 0.9) + ',0.25)'],
      [1, 'rgba(' + Math.round(m[0] * 0.4) + ',' + Math.round(m[1] * 0.3) + ',' + Math.round(m[2] * 0.55) + ',0)']
    ]);
    hSprDeep = makeSpriteC([
      [0, 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',0.95)'],
      [0.2, 'rgba(' + Math.round(m[0] * 0.78) + ',' + Math.round(m[1] * 0.52) + ',' + Math.round(m[2] * 0.92) + ',0.85)'],
      [0.46, 'rgba(' + Math.round(m[0] * 0.42) + ',' + Math.round(m[1] * 0.24) + ',' + Math.round(m[2] * 0.6) + ',0.3)'],
      [1, 'rgba(' + Math.round(m[0] * 0.2) + ',' + Math.round(m[1] * 0.1) + ',' + Math.round(m[2] * 0.3) + ',0)']
    ]);
    hSprCore = makeSpriteC([
      [0, 'rgba(255,255,255,1)'],
      [0.2, 'rgba(240,240,255,0.8)'],
      [0.5, 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',0.2)'],
      [1, 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',0)']
    ]);
  }
  /* 给每颗粒子算一个心形体素目标：赤道轮廓按弧长均匀分布，沿 z 鼓出成体积 */
  function shapeHeart(p, k) {
    var cz = Math.max(-0.985, Math.min(0.985, frac(k * PHI1) * 2 - 1));
    var cw = Math.sqrt(Math.max(0, 1 - cz * cz));
    var tt = tAtArc(k * PHI2);
    var o = outlineAt(tt);
    var isShell = frac(k * 0.3719) < 0.7;
    var rv = isShell ? (0.955 + frac(k * 0.3117) * 0.045) : Math.pow(frac(k * 0.5173), 1 / 3) * 0.93;
    var onEdge = isShell && cw > 0.82;
    var cwp = Math.pow(cw, 0.55);
    /* 前后两端不要收成一根亮线：按收拢程度给一点体积抖动，鼓成圆润的腔体 */
    var jit = (1 - cwp) * 16 * HEART.scale * HS * 0.5;
    p.tx = o.x * cwp * rv * HEART.scale * HS + (frac(k * 0.3313) - 0.5) * jit;
    p.ty = -((o.y - 6) * cwp * rv * HEART.scale * HS + (frac(k * 0.7717) - 0.5) * jit);   /* 世界坐标 y 向上 */
    p.tz = HEART.depth * cz * rv * HEART.scale * HS;
    p.hSize = onEdge ? 1.05 + frac(k * 0.1907) * 0.5
      : (isShell ? 0.9 + frac(k * 0.1907) * 0.46 : 0.72 + frac(k * 0.1907) * 0.42);
    p.hBright = onEdge ? 0.72 + frac(k * 0.6607) * 0.4
      : (isShell ? 0.48 + frac(k * 0.6607) * 0.36 : 0.24 + frac(k * 0.6607) * 0.3);
    p.hct = frac(k * 0.6283);
    p.hSpark = frac(k * 0.9113) < (isShell ? 0.12 : 0.05);
    p.hDelay = 0.9 * Math.min(1, rv);   /* 由外向内扫的错峰，化形更连贯 */
    p.hDur = 0.95 + frac(k * 0.8371) * 0.25;
    p.hSwirl = (frac(k * 0.1731) < 0.5 ? -1 : 1) * (0.25 + frac(k * 0.5617) * 0.75);
    p.hArc = (0.5 - frac(k * 0.3299)) * 0.22;   /* 飞行途中带一点弧，避免直线平移的僵硬感 */
    p.hFlick = frac(k * 0.2819) * TAU;
    p.hFlickSp = 0.4 + frac(k * 0.9233) * 1.4;
  }

  function drawHeartGlow(cx, cy, scale, k, beat) {
    var pal = P(), m = pal.heart;
    var glow = scale * (0.42 + 0.05 * beat);
    var gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, glow);
    gr.addColorStop(0, 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',' + (0.085 * k + 0.05 * beat).toFixed(3) + ')');
    gr.addColorStop(0.5, 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',' + (0.03 * k).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
  }

  function makeGlow(c) {
    var size = 64, sp = document.createElement('canvas');
    sp.width = sp.height = size;
    var g = sp.getContext('2d');
    var gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0.85)');
    gr.addColorStop(0.35, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0.30)');
    gr.addColorStop(0.7, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0.08)');
    gr.addColorStop(1, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return sp;
  }

  function respawnRadius(coreMax) {
    return Math.random() < 0.35 ? rnd(0.16, 0.9) : rnd(0.005, coreMax);
  }

  function spawn(p, nearCore) {
    var type = Math.random();
    p.delay = -1;                 /* 重生的粒子立即可见 */
    p.phase = rnd(0, TAU);
    p.twinkleSpeed = rnd(0.4, 1.8);
    p.outwardSpeed = rnd(0.058, 0.128);   /* 汇聚起点推迟后，加快一点外扩，保证停住前三旋臂已长满 */
    p.converge = 0;
    p.convergeSpeed = rnd(0.75, 1.3);
    p.startAngle = rnd(0, TAU);

    if (type < 0.2) {
      p.arm = -1;
      p.radius = nearCore ? respawnRadius(0.08) : Math.pow(Math.random(), 2.6) * 0.34;
      p.baseAngle = rnd(0, TAU);
      p.spinSpeed = rnd(0.85, 1.15);
      p.angleOffset = 0;
    } else if (type < 0.7) {
      p.arm = Math.floor(Math.random() * ARMS);
      p.radius = nearCore ? respawnRadius(0.1) : 0.06 + Math.sqrt(Math.random()) * 0.88;
      var spread = 0.07 + p.radius * 0.11;
      p.angleOffset = rnd(-spread, spread);
      p.baseAngle = 0;
      p.spinSpeed = 1;
    } else {
      p.arm = -2;
      p.radius = nearCore ? respawnRadius(0.15) : Math.sqrt(Math.random());
      p.baseAngle = rnd(0, TAU);
      p.spinSpeed = rnd(0.5, 0.95);
      p.angleOffset = 0;
    }
    return p;
  }

  function applyTheme() {
    var pal = P();
    glowA = makeGlow(pal.mist[0]);
    glowB = makeGlow(pal.mist[1]);
    buildHeartSprites();
    for (var i = 0; i < particles.length; i++) particles[i].color = choose(pal.colors);
  }
  function build() {
    var pal = P();
    glowA = makeGlow(pal.mist[0]);
    glowB = makeGlow(pal.mist[1]);
    buildHeartSprites();

    var count = Math.min(16000, Math.max(6500, Math.floor((W * H) / 130)));
    particles = [];
    for (var i = 0; i < count; i++) {
      var p = spawn({}, false);
      p.size = Math.random() < 0.025 ? rnd(1.7, 2.7) : rnd(0.35, 1.15);
      p.alpha = rnd(0.35, 0.95);
      p.color = choose(pal.colors);
      p.depth = rnd(-0.035, 0.035);
      /* 出场时间：由慢到快 —— 前几秒只有零星星点，之后越来越密，约 8s 铺满 */
      p.delay = 2.0 + 2.4 * Math.pow((i + Math.random() * 0.8) / count, 0.36);   /* 代码先滚，滚到中途星海才聚 */
      shapeHeart(p, i + 0.5);
      particles.push(p);
    }

    var sc = Math.min(900, Math.max(320, Math.floor((W * H) / 2200)));
    bgStars = [];
    for (var s = 0; s < sc; s++) {
      bgStars.push({ x: Math.random(), y: Math.random(), size: rnd(0.4, 1.2), phase: rnd(0, TAU), speed: rnd(0.2, 0.8) });
    }
  }

  /* 手机/平板判定 + 像素比：触屏机型按物理像素渲染（否则高 DPI 屏上糊），
     但用总像素预算封顶，避免中低端机被 2x、3x 缓冲拖垮；桌面保持原来的 1 倍像素 */
  var TOUCH = (function () {
    try { return matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) <= 560; }
    catch (e) { return window.innerWidth <= 720; }
  })();
  function pickDPR() {
    if (!TOUCH) return 1;
    try {
      var d = window.devicePixelRatio || 1;
      /* 手机性能优先：像素比封到 1.5、总像素封到 60 万，
         再高在小屏上看不出差别，只会把帧率拖下去 */
      d = Math.min(d, 1.5, Math.sqrt(600000 / Math.max(1, window.innerWidth * window.innerHeight)));
      return Math.max(1, Math.round(d * 100) / 100);
    } catch (e) { return 1; }
  }

  function resize() {
    DPR = pickDPR();
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    resizeCode();
    build();
    buildWreath();
    buildSnow();
  }

  /* ================= 画面 ================= */
  /* 背景板：下雪前的夜空（星带 + 微光 + 金尘），cover 铺满；代码栏与前景粒子不受影响 */
  var skyImg = new Image();
  skyImg.src = 'assets/sky-demo.jpg?v=1';
  /* 花环开始下坠后，舞台画布转透明，夜空改由 #skyBg 独立层垫底，
     这样 demo 雪层（z1）在舞台（z2）之下，下落的花环粒子能和雪同框 */
  var skyHandedOff = false;

  function drawBackground(t) {
    var pal = P();
    /* 每帧先清成透明，再铺背景板 */
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    if (skyHandedOff) return;   /* 交接后背景交给 #skyBg，舞台只留粒子，花环/雪才能和 demo 同框 */

    if (skyImg.complete && skyImg.naturalWidth > 0) {
      var sc = Math.max(W / skyImg.naturalWidth, H / skyImg.naturalHeight);
      var dw = skyImg.naturalWidth * sc;
      var dh = skyImg.naturalHeight * sc;
      ctx.drawImage(skyImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else {
      /* 图片未加载完时的兜底底色，避免闪白 */
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1;

    /* 旧的程序化星点已由背景板取代，不再叠加（避免双重星带） */
  }

  function drawCore(cx, cy, scale, k) {
    var pal = P(), c = pal.core;
    var gf = growF;
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * (0.42 + 0.53 * gf));
    g.addColorStop(0, 'rgba(' + c[0] + ',0.42)');
    g.addColorStop(0.035, 'rgba(' + c[1] + ',0.32)');
    g.addColorStop(0.12, 'rgba(' + c[2] + ',0.30)');
    g.addColorStop(0.3, 'rgba(' + c[3] + ',0.135)');
    g.addColorStop(0.62, 'rgba(' + c[4] + ',0.04)');
    g.addColorStop(1, 'rgba(' + c[5] + ',0)');
    ctx.globalAlpha = (0.1 + 0.9 * gf) * (k === undefined ? 1 : k);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 0.12 * (0.35 + 0.65 * gf));
    g2.addColorStop(0, 'rgba(255,255,248,0.92)');
    g2.addColorStop(0.12, 'rgba(' + c[1] + ',0.65)');
    g2.addColorStop(0.42, 'rgba(' + c[2] + ',0.2)');
    g2.addColorStop(1, 'rgba(' + c[3] + ',0)');
    ctx.globalAlpha = (0.15 + 0.85 * gf) * (k === undefined ? 1 : k);
    ctx.fillStyle = g2;
    ctx.fillRect(cx - scale * 0.15, cy - scale * 0.15, scale * 0.3, scale * 0.3);
    ctx.globalAlpha = 1;
  }

  function drawArms(project, scale, k) {
    ctx.globalCompositeOperation = 'lighter';
    for (var arm = 0; arm < ARMS; arm++) {
      var sprite = arm % 2 === 0 ? glowA : glowB;
      var baseAngle = arm * ARM_STEP + ARM_OFFSET + spinPhase;
      for (var r = 0.1; r < 1.02; r += 0.025) {
        var theta = baseAngle + r * ARM_WIND;
        var wob = Math.sin(r * 7 + spinPhase * 1.5 + arm * 1.7) * 0.014;
        var wx = Math.cos(theta + wob) * r;
        var wy = Math.sin(theta + wob) * r * ELLIPSE_Y;
        var fade = Math.exp(-Math.pow(r / 0.86, 2.2) * 1.1);
        var alpha = 0.065 * fade * (0.15 + 0.85 * gatherPhase) * (0.2 + 0.8 * growF) * (k === undefined ? 1 : k);
        if (alpha < 0.003) continue;
        var pt = project(wx, wy, 0);
        var size = scale * (0.055 + r * 0.075) * pt.s;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, pt.x - size / 2, pt.y - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function frame(now) {
    if (window.__xmasPaused) { lastT = now; requestAnimationFrame(frame); return; }
    if (interOn) stepInter(now);
    var t = interOn ? intT : (freezeT !== null ? freezeT : now / 1000 + tOff);
    window.__xmasT = t;   /* final.js 读时间轴 */
    var dt = lastT ? Math.min((now - lastT) / 1000, 0.05) : 0.016;
    lastT = now;

    /* 交互阶段停在"树"这一形态时：树是 demo 那棵树，这里只把可控的雪画在它上面 */
    if (interOn && intShape === 'tree' && intMode === 'hold') {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      if (snowMul > 0.02) drawSnowFlakes(now / 1000, 1.05 * snowMul, 0);
      lastT = now;
      requestAnimationFrame(frame);
      return;
    }

    /* demo 已完全盖住、花环也掉完后，停掉重型粒子绘制；但代码栏仍要继续滚动直到淡出结束 */
    if (window.__demoCovered && !interOn) {
      if (!window.__codeDone) drawCode(dt);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      /* 烟花在全景站稳后开：优先用 demo 通报的进度（到顶后再等 2.4s 拉远缓动），
         收不到通报时退回按静态时长估算 */
      /* 祝福收尾已经把烟花收掉（fwDone），这里绝不能再把它点起来 */
      if (!fwOn && !fwDone && !interOn) {
        if (fwGAt > 0 && performance.now() - fwGAt > 2400) fwStart();
        else if (DEMO_FADE_T0 > 0 && t - DEMO_FADE_T0 > 20.2) fwStart();
      }
      requestAnimationFrame(frame);
      return;
    }

    /* 星海匀速转一会儿，在 0.5s 内刹住，随后完全静止一小下再化形 */
    var spinMul = 1 - smooth(Math.max(0, Math.min(1, (t - 5.6) / 0.45)));
    spinPhase += dt * 0.95 * spinMul;
    var tStill = Math.min(t, 6.05);   /* 停住后连星光闪烁一起定住，保证画面真的静止 */
    var dtG = dt * spinMul;           /* 停下后粒子也不再向外漂，画面真的停住 */
    if (gatherPhase < 1) gatherPhase = Math.min(1, gatherPhase + dt / 2.6);

    /* ---- 第二幕时间轴：银河 → 心 ---- */
    var gm = Math.max(0, Math.min(1, (t - HEART.morphStart) / HEART.morphSpan));
    var beatT = (t - (HEART.morphStart + HEART.morphSpan + HEART.hold / 1000)) * 1000;
    var beat = beatT > 0 ? contractAt(beatT) : 0;
    if (beatT > 0 && t < WR_T.boom && !interOn) {             /* 每一拍响一次心搏音（炸开后停） */
      var bi = Math.floor(beatT / HEART.beatPeriod);
      if (bi !== lastBeat) {
        lastBeat = bi;
        ensureAudio();
        if (AC && AC.state === 'suspended') AC.resume();
        heartSound(AC ? AC.currentTime + 0.01 : 0, bi % 2 === 0);
      }
    }
    var depthMix = beatT > 0 ? smooth(Math.min(1, beatT / HEART.colorIn)) : 0;

    /* 第三幕：爱心拍两下之后炸开，碎片朝四周飞出屏幕 */
    var boomT = t - WR_T.boom;
    var boom = boomT < 0 ? 0 : 1;      /* 炸开是瞬间事件，不再是慢速放大 */

    /* 变形期间把镜头缓缓转正（用户正在拖动时不干预） */
    if (gm > 0 && gm < 1.02 && !dragging && !interOn) {
      /* 不掰 yaw（画面不再突然转角度），只把俯仰极缓地抬到接近正视 */
      pitch += (0.10 - pitch) * Math.min(1, dt * 0.5);
    }

    /* 进了花环这一幕：镜头回正到正视（参考页就是正面圆环），用户自己拖过就不再抢镜 */
    if (t > WR_T.boom + 0.25 && !dragging && !wUserTurned && !interOn) {
      var ce = Math.min(1, dt * 1.6);
      yaw += (0 - yaw) * ce;
      pitch += (0 - pitch) * ce;
    }

    drawBackground(t);

    var cx = W * 0.5, cy = H * (0.56 - 0.05 * gm);
    /* 花环这一幕把环心挪到参考页的 CY（H*0.462），文字与花环的相对位置才和参考一致 */
    var cyWreath = H * (H < 560 ? 0.44 : 0.462);
    var wMix = (t - WR_T.boom) / 1.2;
    wMix = wMix < 0 ? 0 : (wMix > 1 ? 1 : wMix);
    wMix = wMix * wMix * (3 - 2 * wMix);
    if (wMix > 0) cy = cy + (cyWreath - cy) * wMix;
    var scale = Math.min(W * 0.48, H * 0.78) * zoom;
    var margin = 90;
    var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);

    /* 真正的相机运镜：相机站在以原点为球心、半径 CAM_DIST 的球面上，
       yaw/pitch 决定相机方位与仰角，朝向恒星；物体本身不动 */
    var dirX = -cp * syw, dirY = -sp, dirZ = -cp * cyw;      /* 视线方向 f */
    var rgtX = cyw, rgtY = 0, rgtZ = -syw;                    /* 相机右方向 */
    var upX = -syw * sp, upY = cp, upZ = -cyw * sp;            /* 相机上方向 */

    function project(wx, wy, wz) {
      var vx = wx * rgtX + wz * rgtZ;                          /* 相机空间 x */
      var vy = wx * upX + wy * upY + wz * upZ;                 /* 相机空间 y */
      var vz = wx * dirX + wy * dirY + wz * dirZ;              /* 沿视线的深度 */
      var persp = CAM_DIST / (CAM_DIST + vz);
      return { x: cx + vx * scale * persp, y: cy - vy * scale * persp, s: persp };
    }

    /* 已出场比例：亮核与星臂薄雾随粒子增多一起长起来 */
    var live = 0;
    for (var li = 0; li < particles.length; li++) if (t >= particles[li].delay) live++;
    growF = 0.1 + 0.9 * Math.pow(live / Math.max(1, particles.length), 0.55);

    var gk = 1 - gm;
    var gbC = Math.max(0, (galBurst > 0 ? 1 - galBurst * 0.8 : 1) * (1 - sprSpread * 0.96));   /* 散开时核心跟着淡掉 */
    if (gk > 0.01) {
      drawCore(cx, cy, scale, gk * gbC);
      drawArms(project, scale, gk * gbC);
    }
    if (gm > 0.01 && boomT < 0) drawHeartGlow(cx, cy, scale, gm, beat);
    ctx.globalCompositeOperation = gm > 0.35 ? 'lighter' : 'source-over';

    /* 炸开后整套粒子系统直接停工：只画一次性的碎片，避免掉帧 */
    for (var i = 0; i < (boomT < 0 ? particles.length : 0); i++) {
      var p = particles[i];
      if (t < p.delay) continue;                      /* 还没到出场时间：先不画 */
      var rise = Math.min(1, (t - p.delay) / 0.9);    /* 出场淡入 */

      p.radius += p.outwardSpeed * dtG;
      if (p.converge < 1) p.converge = Math.min(1, p.converge + dtG * p.convergeSpeed);
      var gather = 1 - Math.pow(1 - p.converge, 3);

      var target;
      if (p.arm >= 0) {
        target = p.arm * ARM_STEP + ARM_OFFSET + p.radius * ARM_WIND + spinPhase + p.angleOffset +
          Math.sin(t * 0.55 + p.phase) * 0.01;
      } else {
        target = p.baseAngle + spinPhase * p.spinSpeed;
      }
      var angle = p.startAngle + (target - p.startAngle) * gather;

      var rr = galBurst > 0 ? p.radius + galBurst : p.radius;
      var gx = Math.cos(angle) * rr;
      var gy = Math.sin(angle) * rr * ELLIPSE_Y;
      var gz = p.depth;

      /* 变形进度：每颗粒子错峰出发，越靠心中心越晚，边飞边绕 */
      var e = 0;
      if (gm > 0) {
        var hd = 0.9 * Math.min(1, p.radius / 1.1);   /* 按当前半径由外向内依次出发 */
        var q = (t - HEART.morphStart - hd) / p.hDur;
        /* smootherstep：起步慢、中段冲得快、收得干脆 */
        e = q <= 0 ? 0 : (q >= 1 ? 1 : q * q * q * (q * (q * 6 - 15) + 10));
      }

      var px3 = gx, py3 = gy, pz3 = gz;
      if (e > 0) {
        var hx = p.tx, hy = p.ty, hz = p.tz;

        if (beat > 0.001) {                            /* 心搏：立体收缩 + 扭转 */
          /* 心跳：整体等向放大 + z 略鼓 + 极轻扭转，避免形状被压扁 */
          var k2 = 1 + HEART.swell * beat;
          hx *= k2; hy *= k2; hz *= 1 + 0.55 * HEART.swell * beat;
          var tw = HEART.twist * beat * (0.4 + 0.6 * (hy / (17 * HEART.scale * HS) + 0.5));
          var ctw = Math.cos(tw), stw = Math.sin(tw);
          var nx = hx * ctw - hz * stw, nz = hx * stw + hz * ctw;
          hx = nx; hz = nz;
        }

        px3 = gx + (hx - gx) * e;
        py3 = gy + (hy - gy) * e + Math.sin(Math.PI * e) * p.hArc;   /* 轻微弧线，飞起来更顺 */
        pz3 = gz + (hz - gz) * e;


        var sw = (1 - e) * 0.16;                      /* 同向轻转，避免粒子互相穿插导致画面发乱 */
        var csw = Math.cos(sw), ssw = Math.sin(sw);
        var rx2 = px3 * csw - pz3 * ssw, rz2 = px3 * ssw + pz3 * csw;
        px3 = rx2; pz3 = rz2;
      }

      if (sprSpread > 0.001) {
        var ksp = 1 + sprSpread * 1.30;      /* 散开：整体以自己的中心向外飞 */
        px3 *= ksp; py3 *= ksp; pz3 *= ksp;
      }
      var pr = project(px3, py3, pz3);
      var sx = pr.x, sy = pr.y, persp = pr.s;

      /* —— 银河点状粒子（变形时淡出） —— */
      var dA = 1 - e * 2.2;      /* 银河点更早淡出，化形时少画一堆点 */
      if (dA > 0.02) {
        var fade = 0.1 + 0.9 * Math.exp(-Math.pow(p.radius / 0.82, 1.65) * 1.25);
        var flick = 0.78 + 0.22 * Math.sin(tStill * p.twinkleSpeed + p.phase);
        var gba = (galBurst > 0 ? Math.max(0, 1 - galBurst * 0.55) : 1) * Math.max(0, 1 - sprSpread * 0.70);   /* 散开时整体淡下去 */
        var alpha = p.alpha * fade * flick * (0.32 + 0.68 * gather) * rise * dA * (1 - boom) * gba;
        var size = p.size * persp * (0.45 + 0.55 * rise);

        ctx.beginPath();
        ctx.fillStyle = 'rgba(' + p.color[0] + ',' + p.color[1] + ',' + p.color[2] + ',' + alpha + ')';
        ctx.arc(sx, sy, size, 0, TAU);
        ctx.fill();

        if (p.size > 2 && dA > 0.4) {
          ctx.beginPath();
          ctx.fillStyle = 'rgba(' + p.color[0] + ',' + p.color[1] + ',' + p.color[2] + ',' + (alpha * 0.13) + ')';
          ctx.arc(sx, sy, size * 4, 0, TAU);
          ctx.fill();
        }
      }

      /* —— 爱心光斑（逐颗淡入，浅档先亮、成形后渐深） —— */
      if (e > 0.015 && boom < 0.99) {
        var deep = p.hct < depthMix;
        var gain = deep ? HEART.deepGain : HEART.lightGain;
        var hs = p.hSize * scale * HS * 0.26 * persp * (0.5 + 0.5 * e);
        var hzN = Math.max(-1, Math.min(1, p.tz / (HEART.depth * HEART.scale)));
        var ha = p.hBright * gain * (0.78 + 0.22 * Math.sin(t * p.hFlickSp + p.hFlick)) * e * (0.62 + 0.38 * hzN) * 1.15 * (1 + 0.5 * Math.max(0, beat)) * (1 - boom) * Math.max(0, 1 - sprSpread * 0.82);
        if (ha > 1) ha = 1; else if (ha < 0) ha = 0;
        ctx.globalAlpha = ha;
        ctx.drawImage(deep ? hSprDeep : hSprLight, sx - hs / 2, sy - hs / 2, hs, hs);
        if (p.hSpark) {
          var cs2 = hs * 0.46;
          ctx.globalAlpha = ha * (0.45 + 0.55 * Math.max(0, Math.sin(t * 1.7 + p.hFlick)));
          ctx.drawImage(hSprCore, sx - cs2 / 2, sy - cs2 / 2, cs2, cs2);
        }
        ctx.globalAlpha = 1;
      }

      /* 出屏重生只在银河阶段生效；心形位置是固定的 */
      if (gm < 0.02 && (sx < -margin || sx > W + margin || sy < -margin || sy > H + margin)) {
        var ks = p.size, ka = p.alpha, kc = p.color;
        spawn(p, true);
        p.size = ks; p.alpha = ka; p.color = kc;
      }
    }

    ctx.globalCompositeOperation = 'source-over';
    if (boomT >= 0) drawBoom(boomT, cx, cy, project);
    drawWreath(dt, t, project, cx, cy, scale);
    /* 花环散落 + 代码栏淡出 + 接入 demo-tree 完整流程 */
    drawWreathFall(dt, t);
    drawCode(dt);
    requestAnimationFrame(frame);
  }
  /* ================= 左侧代码栏（半屏宽、占满高） ================= */
  var codeCv = document.getElementById('codeCanvas');
  var cctx = codeCv.getContext('2d');
  var cw = 0, ch = 0, off = 0;
  var LH = 30, FS = 15.5;

  var CODE = [
    '// 无垠星海 · 粒子星系',
    'const ARMS = 3;',
    'const ARM_WIND = 4.0;',
    '',
    'function spawn(p) {',
    '  p.phase = rand(0, TAU);',
    '  p.converge = 0;',
    '  p.startAngle = rand(0, TAU);',
    '  if (rnd() < 0.2) {',
    '    // 核心：自由旋转的亮核球',
    '    p.arm = -1;',
    '    p.radius = pow(rand(), 2.6) * 0.34;',
    '  } else if (rnd() < 0.7) {',
    '    // 星臂：半径决定角度，沿臂向外滑行',
    '    p.arm = floor(rnd() * ARMS);',
    '    p.radius = 0.06 + sqrt(rand()) * 0.88;',
    '    p.angleOffset = rand(-spread, spread);',
    '  } else {',
    '    // 弥散星尘：柔化外缘',
    '    p.arm = -2;',
    '    p.radius = sqrt(rand());',
    '  }',
    '  return p;',
    '}',
    '',
    'function update(p, dt, t) {',
    '  p.radius += p.outwardSpeed * dt;',
    '  p.converge = min(1, p.converge + dt * p.convergeSpeed);',
    '  const gather = 1 - pow(1 - p.converge, 3);',
    '',
    '  let target;',
    '  if (p.arm >= 0) {',
    '    target = p.arm * ARM_STEP',
    '           + ARM_OFFSET',
    '           + p.radius * ARM_WIND',
    '           + spinPhase',
    '           + p.angleOffset;',
    '  } else {',
    '    target = p.baseAngle + spinPhase * p.spinSpeed;',
    '  }',
    '',
    '  // 从散乱角度盘旋归位',
    '  const a = lerp(p.startAngle, target, gather);',
    '  p.x = cos(a) * p.radius;',
    '  p.y = sin(a) * p.radius * ELLIPSE_Y;',
    '}',
    '',
    'function project(x, y, z) {',
    '  const x1 = x * cosYaw - z * sinYaw;',
    '  const z1 = x * sinYaw + z * cosYaw;',
    '  const y2 = y * cosPitch - z1 * sinPitch;',
    '  const z2 = y * sinPitch + z1 * cosPitch;',
    '  const s = CAM_DIST / (CAM_DIST - z2);',
    '  return { x: cx + x1 * scale * s,',
    '           y: cy + y2 * scale * s, s };',
    '}',
    '',
    'function draw(p) {',
    '  const fade = 0.1 + 0.9 * exp(-pow(p.radius / 0.82, 1.65) * 1.25);',
    '  const flick = 0.78 + 0.22 * sin(t * p.twinkleSpeed + p.phase);',
    '  const alpha = p.alpha * fade * flick;',
    '  ctx.fillStyle = rgba(p.color, alpha);',
    '  ctx.arc(sx, sy, p.size * s, 0, TAU);',
    '  ctx.fill();',
    '}',
    '',
    '// 汇聚完成后星海开始缓慢自转',
    'spinPhase += dt * 0.95;',
    'requestAnimationFrame(frame);'
  ];

  function resizeCode() {
    var r = codeCv.getBoundingClientRect();
    cw = r.width; ch = r.height;
    codeCv.width = Math.round(cw * DPR);
    codeCv.height = Math.round(ch * DPR);
    cctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function drawCode(dt) {
    if (!cw || !ch) return;
    revealT += dt;
    /* 开头 2.6s 内滚动由 45% 缓到全速，之后稳定 */
    off += dt * 330 * (0.45 + 0.55 * Math.min(1, revealT / 2.6));
    var total = CODE.length * LH;
    var scroll = off % total;
    var first = Math.floor(scroll / LH);
    var rows = Math.ceil(ch / LH) + 2;

    /* 开场：画面先是空的，代码从最底部一行行往上冒，约 3.2s 铺满 */
    var rv = Math.min(1, revealT / 3.2);
    var edgeY = ch * (1 - Math.pow(rv, 1.7));

    /* 淡出完全交给 #codebar 的 CSS opacity 过渡：滚动不中断，边滚边透明，直到消失 */
    cctx.clearRect(0, 0, cw, ch);
    cctx.font = FS + 'px "SF Mono",Menlo,Consolas,monospace';
    cctx.textBaseline = 'middle';

    for (var r = -1; r < rows; r++) {
      var idx = ((first + r) % CODE.length + CODE.length) % CODE.length;
      var line = CODE[idx];
      var y = r * LH - (scroll % LH) + LH * 0.5;

      var vf = Math.min(1, (y - edgeY) / LH * 1.6);
      if (vf <= 0) continue;              /* 还没从底部升上来的部分不画 */
      cctx.globalAlpha = vf;

      cctx.fillStyle = 'rgba(210,224,255,0.10)';
      cctx.textAlign = 'right';
      cctx.fillText(String(idx + 1), 34, y);

      if (!line) { cctx.globalAlpha = 1; continue; }
      cctx.textAlign = 'left';
      var col = line.indexOf('//') === 0 ? 'rgba(150,200,255,0.15)'
        : (/const|let|function|return|if|else/.test(line) ? 'rgba(198,216,255,0.21)'
          : 'rgba(228,238,255,0.17)');
      cctx.fillStyle = col;
      cctx.fillText(line, 58, y);
      cctx.globalAlpha = 1;
    }
  }

  /* ================= 第三幕：粒子圣诞花环（按 huahuan 成品 1:1 复刻） ================= */
  var WR_T = { boom: 12.4, boomDur: 0.95, gather: 13.36, title: 15.62, soft: 21.50 };
  /* 粒子节奏保持原样（约 16s 才完全落位）；亮灯只提前一点、并且用很长的渐强铺进去 */
  var WR_WISH = { at: 2.72, ramp: 1.05 };
  var wreath = [], wDust = [], wSparks = [], wPulses = [];
  var wreathRot = 0, wRpx = 289, wTitleEl = document.getElementById('wreathTitle');
  var wBellSwing = 0, wBellAmp = 0, wLightPulseDone = false;
  var wWishUntil = 0, wWishFrom = 0, wWishDone = false, wUserTurned = false;
  var wCx = 0, wCy = 0;
  var wMarkL = document.getElementById('markTL'), wMarkR = document.getElementById('markTR');
  var mouse = { x: -1e4, y: -1e4, active: false, down: false, moved: 0, downT: 0, lastA: 0 };
  var wSprCache = Object.create(null);

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function wSprite(color) {
    var c = wSprCache[color];
    if (c) return c;
    var S = 64;
    c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d');
    var n = parseInt(color.slice(1), 16);
    var r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    var grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(' + r + ',' + gg + ',' + b + ',1)');
    grd.addColorStop(0.18, 'rgba(' + r + ',' + gg + ',' + b + ',0.52)');
    grd.addColorStop(0.45, 'rgba(' + r + ',' + gg + ',' + b + ',0.12)');
    grd.addColorStop(1, 'rgba(' + r + ',' + gg + ',' + b + ',0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    wSprCache[color] = c;
    return c;
  }

  /* ---- 花环几何：完全照搬 huahuan「圣诞花环-v4」的构建方式 ---- */
  function buildWreath() {
    wreath = []; wDust = []; wSparks = []; wPulses.length = 0;
    wBellAmp = 0; wBellSwing = 0; wWishUntil = 0; wWishDone = false;
    wRpx = Math.min(W * 0.372, H * 0.350, 289);

    var R = 258, TH = R * 0.12;
    var SD = Math.max(0.42, Math.min(0.92, (W * H) / (1280 * 800)));

    function addP(hx, hy, role, size, alpha, kind) {
      wreath.push({
        hx: hx, hy: hy, sx: 0, sy: 0, ha: Math.atan2(hy, hx),
        role: role, size: size * (kind === 2 ? 1.2 : 1.0), alpha: alpha,
        delay: 0, dur: 1, ph: rnd(0, TAU), tw: rnd(0.7, 2.3),
        kind: kind || 0, pivot: null, prog: 1,
        z: rnd(-1, 1) * TH * 0.10
      });
    }
    var K_RING = 0, K_RIBBON = 1, K_BELL = 2, K_LIGHT = 3;

    var wob = function (a) { return 1 + 0.05 * Math.sin(a * 6 + 1.1) + 0.03 * Math.cos(a * 3.7 + 0.6); };

    /* 松枝环带 */
    (function buildRing() {
      var total = Math.round(4800 * SD);
      var sprigs = Math.max(240, Math.min(460, Math.round(R * 1.7)));
      var per = Math.max(8, Math.round(total / sprigs));
      for (var i = 0; i < sprigs; i++) {
        var baseA = (i / sprigs) * TAU;
        var rr = R * wob(baseA);
        var ax = Math.cos(baseA) * rr, ay = Math.sin(baseA) * rr;
        var outward = Math.random() < 0.58;
        var dir = baseA + (outward ? 1 : -1) * rnd(0.25, 1.0);
        var len = TH * rnd(1.35, 2.9) * (outward ? 1 : 0.8);
        var ux = Math.cos(dir), uy = Math.sin(dir);
        var nx = -uy, ny = ux;
        for (var k = 0; k < per; k++) {
          var u = k / (per - 1 || 1);
          var taper = 1 - u * 0.55;
          var spread = TH * 0.30 * taper * rnd(0.2, 1);
          var side = Math.random() < 0.5 ? -1 : 1;
          var px = ax + ux * len * u + nx * spread * side * rnd(0.5, 1.6);
          var py = ay + uy * len * u + ny * spread * side * rnd(0.5, 1.6);
          var sh = 0.28 + u * 0.55 + (outward ? 0.22 : -0.02) + Math.random() * 0.35 - 0.15;
          var role = Math.max(0, Math.min(3, Math.floor(sh * 4)));
          var sz = rnd(0.8, 1.9) * (role >= 2 ? 1.15 : 1);
          addP(px, py, role, sz, rnd(0.5, 0.95), K_RING);
        }
      }
      var fill = Math.round(2700 * SD);
      for (var j = 0; j < fill; j++) {
        var a2 = Math.random() * TAU;
        var g2 = ((Math.random() + Math.random() + Math.random()) / 3 * 2 - 1) * 1.25;
        var rr2 = R * wob(a2) + g2 * TH * 1.05;
        var ja = rnd(-0.03, 0.03);
        var px2 = Math.cos(a2 + ja) * rr2, py2 = Math.sin(a2 + ja) * rr2;
        var sh2 = 0.2 + (g2 + 1) / 2 * 0.6 + Math.random() * 0.34;
        var role2 = Math.max(0, Math.min(3, Math.floor(sh2 * 4)));
        addP(px2, py2, role2, rnd(0.8, 1.8), rnd(.42, .92), K_RING);
      }
    })();

    /* 冬青叶 + 浆果 */
    function addBerryCluster(cx0, cy0, rad, n) {
      for (var b = 0; b < n; b++) {
        var bx = cx0 + rnd(-rad, rad), by = cy0 + rnd(-rad, rad) * 0.7;
        var br = TH * rnd(0.34, 0.52);
        var cnt = Math.round(30 * SD);
        for (var i = 0; i < cnt; i++) {
          var t = Math.random() * TAU, d = Math.sqrt(Math.random()) * br;
          var px = bx + Math.cos(t) * d, py = by + Math.sin(t) * d;
          var near = d / br;
          var role = near > 0.82 ? 7 : (Math.random() < 0.22 ? 7 : 6);
          addP(px, py, role, rnd(1, 2.1), rnd(.7, 1), K_RING);
        }
        for (var m = 0; m < 7; m++) {
          addP(bx - br * 0.34 + rnd(-br * .16, br * .16), by - br * 0.38 + rnd(-br * .16, br * .16),
            12, rnd(1.1, 2.2), rnd(.7, 1), K_RING);
        }
      }
    }
    (function buildHolly() {
      var n = 4;
      for (var c = 0; c < n; c++) {
        var a = (c / n) * TAU + rnd(-0.2, 0.2) + Math.PI / 4;
        var rr = R * (1 + 0.05 * Math.sin(a * 6));
        var ox = Math.cos(a) * rr, oy = Math.sin(a) * rr;
        for (var sgn = -1; sgn <= 1; sgn += 2) {
          var dir = a + sgn * rnd(1.05, 1.5);
          var ux = Math.cos(dir), uy = Math.sin(dir);
          var nx = -uy, ny = ux;
          var L = TH * rnd(3.2, 4.4), Wd = TH * rnd(1.05, 1.5);
          var cnt = Math.round(56 * SD);
          var placed = 0, guard = 0;
          while (placed < cnt && guard++ < cnt * 8) {
            var u = Math.random();
            var half = Wd * Math.sin(Math.PI * Math.pow(u, 0.72)) * (1 - 0.18 * u);
            var v = (Math.random() * 2 - 1) * half;
            if (Math.abs(v) > half) continue;
            var px = ox + ux * L * u + nx * v;
            var py = oy + uy * L * u + ny * v;
            var edge = Math.abs(v) / (half || 1);
            var role = edge > 0.72 ? 5 : (u > 0.5 ? 5 : 4);
            addP(px, py, role, rnd(1, 2), rnd(.6, 1), K_RING);
            placed++;
          }
        }
        addBerryCluster(ox + Math.cos(a) * TH * 0.4, oy + Math.sin(a) * TH * 0.4, TH * 0.85, 3);
      }
      for (var e2 = 0; e2 < 5; e2++) {
        var a3 = rnd(0, TAU);
        if (Math.abs(angDist(a3, -Math.PI / 2)) < 0.3) continue;
        var rr3 = R * (0.96 + Math.random() * 0.09);
        addBerryCluster(Math.cos(a3) * rr3, Math.sin(a3) * rr3, TH * 0.7, 2 + Math.floor(Math.random() * 3));
      }
    })();

    /* 蝴蝶结（Bernoulli 双纽线，同参考） */
    (function buildBow() {
      var ca = -Math.PI / 2;
      var cx0 = Math.cos(ca) * R, cy0 = Math.sin(ca) * R;
      var upx = Math.cos(ca), upy = Math.sin(ca);
      var tgx = -upy, tgy = upx;
      var size = R * 0.34;
      function place(lx, ly) { return [cx0 + tgx * lx + upx * ly, cy0 + tgy * lx + upy * ly]; }
      for (var sgn = -1; sgn <= 1; sgn += 2) {
        var N = Math.round(400 * SD);
        for (var i = 0; i < N; i++) {
          var t = Math.random() * TAU;
          var d = 1 + Math.sin(t) * Math.sin(t);
          var fill = 0.16 + Math.pow(Math.random(), 0.75) * 0.86;
          var lx = sgn * (size * 0.95) * Math.cos(t) / d * fill;
          var ly = (size * 1.22) * Math.sin(t) * Math.cos(t) / d * fill + size * 0.05;
          var q = place(lx, ly);
          addP(q[0], q[1], Math.random() < 0.3 ? 10 : 9, rnd(1.1, 2.3), rnd(.75, 1), K_RIBBON);
        }
      }
      for (var sgn2 = -1; sgn2 <= 1; sgn2 += 2) {
        var N2 = Math.round(210 * SD);
        for (var i2 = 0; i2 < N2; i2++) {
          var u = Math.random();
          var wb = Math.sin(u * 3.6) * size * 0.14;
          var w = size * 0.2 * (0.7 + 0.5 * Math.sin(u * Math.PI));
          var lx2 = sgn2 * (size * 0.16 + u * size * 0.82) + rnd(-w, w) * 0.55;
          var ly2 = -u * size * 1.5 + wb + rnd(-w, w) * 0.5 + size * 0.06;
          var q2 = place(lx2, ly2);
          addP(q2[0], q2[1], Math.random() < 0.2 ? 10 : 9, rnd(1, 2.1), rnd(.7, 1), K_RIBBON);
        }
      }
      var kn = Math.round(120 * SD);
      for (var i3 = 0; i3 < kn; i3++) {
        var t3 = Math.random() * TAU, d3 = Math.pow(Math.random(), .55);
        var q3 = place(Math.cos(t3) * d3 * size * 0.19 * 1.3, Math.sin(t3) * d3 * size * 0.14 - size * 0.01);
        addP(q3[0], q3[1], i3 % 5 === 0 ? 10 : 9, rnd(1.1, 2.4), rnd(.8, 1), K_RIBBON);
      }
      for (var i4 = 0; i4 < 26; i4++) {
        var t4 = Math.random() * TAU, d4 = Math.pow(Math.random(), .5) * size * 0.09;
        var q4 = place(Math.cos(t4) * d4, Math.sin(t4) * d4 - size * 0.01);
        addP(q4[0], q4[1], 12, rnd(1.3, 2.6), rnd(.8, 1), K_RIBBON);
      }
    })();

    /* 铃铛（整体绕挂点摆动） */
    function buildBell(angleDeg, w, order) {
      var a = (angleDeg * Math.PI) / 180;
      var rr = R * 1.02;
      var px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      var hgt = w * 1.5;
      var cnt = Math.round((215 - 40 * order) * SD);
      var from = wreath.length;
      for (var i = 0; i < cnt; i++) {
        var u = Math.pow(Math.random(), 0.82);
        var half = w * (0.34 + 0.66 * Math.pow(u, 1.75));
        if (u > 0.84) half *= 1 + (u - 0.84) * 0.9;
        var v = (Math.random() * 2 - 1) * half;
        var y = u * hgt + (u > 0.8 ? Math.pow(Math.abs(v) / half, 2) * w * 0.10 : 0);
        var rim = Math.abs(v) > half * 0.90;
        var shine = v < -half * 0.15 && v > -half * 0.62 && u > 0.15 && u < 0.8;
        addP(px + v, py + y, shine ? 14 : (rim ? 12 : 13), rnd(1, 2), rnd(.85, 1), K_BELL);
      }
      var rimN = Math.round(62 * SD);
      for (var j = 0; j < rimN; j++) {
        var u2 = 0.95 + Math.random() * 0.06;
        var half2 = w * (0.34 + 0.66 * Math.pow(u2, 1.75)) * (1 + (u2 - 0.84) * 0.9) * 0.94;
        var v2 = (Math.random() * 2 - 1) * half2;
        addP(px + v2, py + u2 * hgt + Math.pow(Math.abs(v2) / half2, 2) * w * 0.16, Math.random() < 0.15 ? 12 : 13, rnd(1.1, 1.9), rnd(.6, .85), K_BELL);
      }
      var cl = Math.round(46 * SD);
      var ccx = px, ccy = py + hgt + w * 0.34;
      for (var k2 = 0; k2 < cl; k2++) {
        var tt = Math.random() * TAU, dd = Math.sqrt(Math.random()) * w * 0.26;
        addP(ccx + Math.cos(tt) * dd, ccy + Math.sin(tt) * dd, k2 % 4 === 0 ? 12 : 13, rnd(1, 1.9), rnd(.8, 1), K_BELL);
      }
      var rng = Math.round(34 * SD);
      for (var m2 = 0; m2 < rng; m2++) {
        var t5 = Math.random() * TAU;
        var d5 = w * (0.22 + Math.random() * 0.09);
        addP(px + Math.cos(t5) * d5, py - w * 0.16 + Math.sin(t5) * d5 * 0.9, 12, rnd(1, 1.9), rnd(.8, 1), K_BELL);
      }
      var piv = { x: px, y: py - w * 0.3, amp: 0.11 + 0.05 * (1 - order) };
      for (var n2 = from; n2 < wreath.length; n2++) wreath[n2].pivot = piv;
    }
    buildBell(88, R * 0.104, 0);
    buildBell(64, R * 0.074, 1);
    buildBell(116, R * 0.074, 1);

    /* 灯串 */
    (function buildLights() {
      var LN = Math.max(12, Math.min(20, Math.round(R / 16)));
      for (var i = 0; i < LN; i++) {
        var a = (i / LN) * TAU - Math.PI / 2 + rnd(-0.04, 0.04);
        var rr = R + TH * rnd(0.7, 1.35);
        var x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        addP(x, y, 15, rnd(3.2, 4.6), 1, K_LIGHT);
        for (var k = 0; k < 5; k++) {
          var t = Math.random() * TAU, d = Math.sqrt(Math.random()) * TH * 0.42;
          addP(x + Math.cos(t) * d, y + Math.sin(t) * d, 15, rnd(1.6, 3), rnd(.4, .8), K_LIGHT);
        }
        addP(x, y, 16, rnd(1.6, 2.4), 1, K_LIGHT);
      }
    })();

    /* 环周光尘 */
    var DN = Math.round(Math.max(50, Math.min(150, R * 0.5)));
    for (var i5 = 0; i5 < DN; i5++) {
      wDust.push({ a: rnd(0, TAU), r: R * rnd(0.5, 1.45), sp: rnd(-0.1, 0.1), ph: rnd(0, TAU), s: rnd(1.4, 4.4) });
    }

    /* 汇聚时序（同参考）：自顶部起顺时针依次落位，从远处飞入 */
    var far = Math.max(W, H) * rnd(0.42, 0.72);
    for (var i6 = 0; i6 < wreath.length; i6++) {
      var p6 = wreath[i6];
      var ha = Math.atan2(p6.hy, p6.hx);
      var seq = (angDist(ha, -Math.PI / 2) + Math.PI) / TAU;
      seq = (seq + 1) % 1;
      var dl = seq * 0.55 + rnd(0, 0.50);
      if (p6.kind === K_RIBBON) dl += 0.10;
      else if (p6.kind === K_LIGHT) dl += 0.18;
      p6.delay = dl;
      p6.dur = rnd(1.05, 1.60);
      var sa = Math.random() * TAU;
      var sr = far * rnd(0.55, 1.25);
      p6.sx = Math.cos(sa) * sr;
      p6.sy = Math.sin(sa) * sr;
      p6.prog = 0;
    }

    wreath.sort(function (a, b) { return a.role - b.role; });
    wreathRot = 0;
  }

  function angDist(a, b) {
    var d = (a - b) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  }

  /* 点亮：一圈光沿环扫过（同参考 tap / 点亮心愿 的脉冲） */
  function wreathPulse(pow, from) {
    wPulses.push({ a: (from === undefined ? -Math.PI / 2 : from) - wreathRot, t: 0, sp: rnd(4.4, 5.4), pow: pow || 1 });
    wBellAmp = 1;
  }
  function wreathBurst(x, y, n, color) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = rnd(40, 220);
      wSparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rnd(10, 60), life: 1, dec: rnd(.6, 1.3), s: rnd(1.2, 3.6), color: color });
      if (wSparks.length > 900) wSparks.shift();
    }
  }
  /* ---- 爱心炸开：一次性碎片，朝四周径向飞出屏幕 ---- */
  var WREATH_ON = true;
  var boomShards = [], boomReady = false;

  function buildBoomShards(project, cx, cy) {
    boomShards.length = 0;
    var step = Math.max(1, Math.round(particles.length / 1000));
    for (var i = 0; i < particles.length; i += step) {
      var p = particles[i];
      var pr = project(p.tx || 0, p.ty || 0, p.tz || 0);
      var dx = pr.x - cx, dy = pr.y - cy;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1.5) { var a0 = Math.random() * TAU; dx = Math.cos(a0) * 1.5; dy = Math.sin(a0) * 1.5; d = 1.5; }
      boomShards.push({
        ux: dx / d, uy: dy / d, d0: d,
        /* 每片自己要走的路程按屏幕尺寸给，保证内外圈一起飞、一起出屏；
           否则靠近环心的那批走得慢，动画中段看着像卡了一下 */
        run: Math.max(W, H) * rnd(0.55, 0.75),
        s: rnd(1.1, 2.6) * pr.s, dr: rnd(-1, 1),
        col: p.color, a: rnd(0.45, 1)
      });
    }
    boomReady = true;
  }

  var boomSprCache = Object.create(null);
  function boomSprite(col) {
    var key = col[0] + '_' + col[1] + '_' + col[2];
    var c = boomSprCache[key];
    if (c) return c;
    var S = 48;
    c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',1)');
    grd.addColorStop(0.34, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0.42)');
    grd.addColorStop(1, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    /* 亮芯直接烘进贴图：每颗碎片只 drawImage 一次，省掉每帧 1700 次 fillRect */
    var cs = S * 0.17;
    g.globalAlpha = 0.55;
    g.fillStyle = '#fffdf6';
    g.fillRect(S / 2 - cs / 2, S / 2 - cs / 2, cs, cs);
    g.globalAlpha = 1;
    boomSprCache[key] = c;
    return c;
  }

  function drawBoom(bt, cx, cy, project) {
    if (!boomReady) buildBoomShards(project, cx, cy);
    var DUR = 0.95;
    var e = bt / DUR; if (e > 1) e = 1;
    /* 起手快、末段收：前 0.25s 就冲出去大半，剩下匀速收尾，全程没有停顿感 */
    var ease = e;                                   /* 线性匀速：全程一个速度，不会出现忽快忽停 */
    var fade = 1 - e * e * 0.9;
    var flash = Math.max(0, 1 - bt / 0.24);
    if (e >= 1) return;

    ctx.globalCompositeOperation = 'lighter';

    if (flash > 0) {                                  /* 起点只留一层很轻的光 */
      var fr = Math.min(W, H) * (0.34 + 0.34 * (1 - flash));
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, fr);
      g.addColorStop(0, 'rgba(255,252,244,' + (0.26 * flash) + ')');
      g.addColorStop(0.45, 'rgba(196,218,255,' + (0.09 * flash) + ')');
      g.addColorStop(1, 'rgba(120,160,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    for (var i = 0; i < boomShards.length; i++) {
      var sh = boomShards[i];
      var dist = sh.d0 + sh.run * ease;
      var spread = sh.dr * (e * e) * 42;              /* 轻微散开，不做成规矩的射线 */
      var X = cx + sh.ux * dist - sh.uy * spread;
      var Y = cy + sh.uy * dist + sh.ux * spread;
      if (X < -60 || X > W + 60 || Y < -60 || Y > H + 60) continue;   /* 出屏即剔除 */
      var sz = sh.s * (1 + 0.35 * e) * 3.0;
      var a = sh.a * fade;
      if (a <= 0.01) continue;
      ctx.globalAlpha = a > 1 ? 1 : a;
      ctx.drawImage(boomSprite(sh.col), X - sz / 2, Y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  /* 画花环：结构与亮度完全按 huahuan「圣诞花环-v4」的 draw()，只把落点交给相机投影 */
  function drawWreath(dt, t, project, cx, cy, scale) {
    if (!WREATH_ON) return;
    if (t < WR_T.gather) return;
    if (fallOn) return;        /* 进入落幕：花环已交给坠落粒子，不再原地绘制 */
    var pal = P().wreath, col = pal.colors;
    wCx = cx; wCy = cy;
    var T = t - WR_T.gather;

    /* 极慢自转（同参考 0.028 rad/s）；拖动视角时暂停，避免抢镜 */
    if (!mouse.down) wreathRot += dt * 0.028;

    /* 「点亮心愿」——参数与触发方式完全照抄参考页 btnWish：
       wishUntil = now+4600 / bellAmp=1.6 / 3 束 pulses(sp 3.3, pow 1.5, 错开 0.16s) / 70 颗环上火花 */
    if (!wWishDone && T > WR_WISH.at) {
      wWishDone = true;
      wWishFrom = t;
      wWishUntil = t + 4.6;
      wBellAmp = 1.6;
      for (var wi = 0; wi < 3; wi++) wPulses.push({ a: -Math.PI / 2 + wi * 0.5, t: -wi * 0.16, sp: 3.3, pow: 1.5 });
      for (var wk = 0; wk < 70; wk++) {
        var wa = Math.random() * TAU, wrr = wRpx * (0.88 + Math.random() * 0.24);
        wreathBurst(cx + Math.cos(wa) * wrr, cy + Math.sin(wa) * wrr, 1, wk % 3 === 0 ? pal.spark : pal.dust);
      }
    }
    var wish = t < wWishUntil;
    /* 亮灯不要一下进来：后 1.05s 才慢慢加到全亮 */
    var wishK = wWishDone ? Math.min(1, Math.max(0, (T - WR_WISH.at) / WR_WISH.ramp)) : 0;
    wishK = wishK * wishK * (3 - 2 * wishK);

    var c = Math.cos(wreathRot), s = Math.sin(wreathRot);
    var wf = wRpx / (258 * scale);
    var PR = Math.max(70, Math.min(200, wRpx * 0.7));

    for (var pi = wPulses.length - 1; pi >= 0; pi--) {
      wPulses[pi].t += dt;
      if (wPulses[pi].t * wPulses[pi].sp > TAU + 1.4) wPulses.splice(pi, 1);
    }
    wBellAmp *= Math.pow(0.42, dt);
    if (wBellAmp < 0.002) wBellAmp = 0;
    wBellSwing += dt * (6.4 + wBellAmp * 3.2);

    /* 只在环心留一层很淡的柔光，绝不铺满整屏（保持原来的星海背景不变） */
    ctx.globalCompositeOperation = 'source-over';
    var wFade = Math.min(1, Math.max(0, T / 0.32));
    wFade = wFade * wFade * (3 - 2 * wFade);
    var gg = ctx.createRadialGradient(cx, cy, 0, cx, cy, wRpx * 1.05);
    gg.addColorStop(0, hexA(pal.glow, 0.055 * wFade));
    gg.addColorStop(0.55, hexA(pal.glow, 0.016 * wFade));
    gg.addColorStop(1, hexA(pal.glow, 0));
    ctx.fillStyle = gg;
    ctx.fillRect(cx - wRpx * 1.05, cy - wRpx * 1.05, wRpx * 2.1, wRpx * 2.1);

    var sw = Math.sin(wBellSwing) * (0.055 + wBellAmp * 0.42);
    var curRole = -1;

    for (var i = 0; i < wreath.length; i++) {
      var p = wreath[i];
      var pr = (T - p.delay) / p.dur;
      if (pr <= 0) continue;              /* 还没轮到的粒子不画，避免开场铺满一层浮动粒子 */
      if (pr > 1) pr = 1;
      p.prog = pr;

      var lx, ly;
      if (pr < 1) {
        var e = pr * pr * (3 - 2 * pr);            /* smoothstep：中段最快、落位干脆，避免临近目标时拖沓 */
        var k = 1 - e;
        var swirl = k * 0.55;
        var ca = Math.cos(swirl), sa = Math.sin(swirl);
        var dx = p.sx - p.hx, dy = p.sy - p.hy;
        lx = p.hx + (dx * ca - dy * sa) * k;
        ly = p.hy + (dx * sa + dy * ca) * k;
      } else {
        var dr = 0.0032;
        lx = p.hx + Math.sin(t * 0.8 + p.ph) * 258 * dr;
        ly = p.hy + Math.cos(t * 0.7 + p.ph * 1.3) * 258 * dr;
      }

      if (p.kind === 2 && p.pivot) {
        var bdx = lx - p.pivot.x, bdy = ly - p.pivot.y;
        var ang = sw * (p.pivot.amp / 0.11);
        var cc = Math.cos(ang), ss = Math.sin(ang);
        lx = p.pivot.x + bdx * cc - bdy * ss;
        ly = p.pivot.y + bdx * ss + bdy * cc;
      }

      /* 飞行中拖一小段尾迹：让“从远处飞来汇聚”看得见方向，不然一群小点像静态星空 */
      var trail = null;
      if (pr < 1 && pr > 0.02) {
        var pr0 = pr - 0.085;
        if (pr0 < 0) pr0 = 0;
        var e0 = pr0 * pr0 * (3 - 2 * pr0), k0 = 1 - e0, sw0 = k0 * 0.55;
        var ca0 = Math.cos(sw0), sa0 = Math.sin(sw0);
        var dx0 = p.sx - p.hx, dy0 = p.sy - p.hy;
        var lx0 = p.hx + (dx0 * ca0 - dy0 * sa0) * k0;
        var ly0 = p.hy + (dx0 * sa0 + dy0 * ca0) * k0;
        if (p.kind === 2 && p.pivot) {
          var b0x = lx0 - p.pivot.x, b0y = ly0 - p.pivot.y;
          var ang0 = sw * (p.pivot.amp / 0.11);
          var c0 = Math.cos(ang0), s0 = Math.sin(ang0);
          lx0 = p.pivot.x + b0x * c0 - b0y * s0;
          ly0 = p.pivot.y + b0x * s0 + b0y * c0;
        }
        var rx0 = lx0 * c - ly0 * s, ry0 = lx0 * s + ly0 * c;
        trail = project(rx0 * wf, -ry0 * wf, p.z * wf * 0.6);
      }

      var rx = lx * c - ly * s, ry = lx * s + ly * c;
      var pj = project(rx * wf, -ry * wf, p.z * wf * 0.6);
      var X = pj.x, Y = pj.y;

      var br;
      if (pr < 1) br = 0.55 + 0.9 * (1 - pr);
      else br = 0.86 + 0.2 * Math.sin(t * p.tw + p.ph);

      if (wish && p.kind === 3) br += 1.1 * wishK;
      br *= wFade;

      if (mouse.active) {
        var mdx = X - mouse.x, mdy = Y - mouse.y, md2 = mdx * mdx + mdy * mdy;
        if (md2 < PR * PR) {
          var md = Math.sqrt(md2), mf = 1 - md / PR;
          br += mf * mf * (p.role >= 10 ? 1.5 : 0.85);
        }
      }
      for (var q = 0; q < wPulses.length; q++) {
        var pu = wPulses[q];
        if (pu.t <= 0) continue;
        var head = pu.a + pu.t * pu.sp;
        var pd = Math.abs(angDist(p.ha, head));
        if (pd < 0.5) br += (1 - pd / 0.5) * pu.pow * Math.max(0, 1 - pu.t * 0.2) * (p.kind === 3 ? 2.4 : 1.15) * wishK;
      }

      if (br > 1.4) br = 1.4;
      var ps = p.size * wf * scale * pj.s;
      p.px = X; p.py = Y; p.ps = ps;      /* 记下屏幕坐标，落幕时从这里开始往下掉 */
      if (trail && (i & 1) === 0) {
        var tdx = X - trail.x, tdy = Y - trail.y;
        var tl = Math.sqrt(tdx * tdx + tdy * tdy);
        if (tl > 1.5) {
          var keep = Math.min(1, 17 / tl);        /* 尾迹限长，否则远处粒子拖出整屏长的线 */
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.4, 0.19 * br);
          ctx.strokeStyle = col[p.role];
          ctx.lineWidth = Math.max(1, ps * 0.7);
          ctx.beginPath();
          ctx.moveTo(X - tdx * keep, Y - tdy * keep);
          ctx.lineTo(X, Y);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
        }
      }
      if (p.role >= 10) {
        /* 柔光按参考页来（sz 约 2 倍、alpha 0.15），让点连成一片，不然会看成两个三角拼起来的 */
        var isBell = p.kind === 2;
        ctx.globalCompositeOperation = 'lighter';
        var sp = wSprite(col[p.role]);
        var sz = ps * (isBell ? 2.0 : (1.9 + (p.role === 15 ? 1.1 : 0)));
        ctx.globalAlpha = Math.min(1, (isBell ? 0.14 : 0.16) * br);
        ctx.drawImage(sp, X - sz * 2.0, Y - sz * 2.0, sz * 4.0, sz * 4.0);
        ctx.globalAlpha = Math.min(1, (isBell ? 0.7 : 0.62) * br);
        ctx.fillStyle = col[p.role];
        ctx.fillRect(X - ps / 2, Y - ps / 2, ps, ps);
        ctx.globalCompositeOperation = 'source-over';
        curRole = -1;
      } else {
        if (p.role !== curRole) { ctx.fillStyle = col[p.role]; curRole = p.role; }
        ctx.globalAlpha = Math.min(1, p.alpha * br);
        ctx.fillRect(X - ps / 2, Y - ps / 2, ps, ps);
      }
    }
    ctx.globalAlpha = 1;

    /* 光尘 */
    ctx.globalCompositeOperation = 'lighter';
    var dsp = wSprite(pal.dust);
    for (var di = 0; di < wDust.length; di++) {
      var d = wDust[di];
      d.a += d.sp * dt * 0.35;
      var rr = d.r + Math.sin(t * 0.7 + d.ph) * 12;
      var DX = cx + Math.cos(d.a + wreathRot) * rr * wf * scale;
      var DY = cy + Math.sin(d.a + wreathRot) * rr * wf * scale * 0.98;
      var al = (0.08 + 0.11 * Math.sin(t * 1.7 + d.ph)) * wFade;
      if (wish) al += 0.25 * wishK;
      ctx.globalAlpha = Math.max(0, Math.min(0.55, al));
      var dsz = d.s * wf * scale;
      ctx.drawImage(dsp, DX - dsz * 2.1, DY - dsz * 2.1, dsz * 4.2, dsz * 4.2);
    }
    /* 点击火花 */
    for (var si = wSparks.length - 1; si >= 0; si--) {
      var spk = wSparks[si];
      spk.life -= spk.dec * dt;
      if (spk.life <= 0) { wSparks.splice(si, 1); continue; }
      spk.vy -= 30 * dt;
      spk.vx *= Math.pow(0.35, dt);
      spk.vy *= Math.pow(0.45, dt);
      spk.x += spk.vx * dt; spk.y += spk.vy * dt;
      var ssp = wSprite(spk.color);
      var sr2 = spk.s * (1 + (1 - spk.life) * 1.8) * 4;
      ctx.globalAlpha = Math.max(0, spk.life) * 0.8;
      ctx.drawImage(ssp, spk.x - sr2, spk.y - sr2, sr2 * 2, sr2 * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    /* 标题：JS 直接驱动透明度，2.6s 平滑淡入；一旦进入落幕就交给坠落粒子，不再回写 */
    if (wTitleEl && !fallOn) {
      var tf = (t - WR_T.title) / 2.6;
      if (tf < 0) tf = 0; else if (tf > 1) tf = 1;
      tf = tf * tf * (3 - 2 * tf);
      wTitleEl.style.opacity = tf.toFixed(3);
    }

  }

  /* ================= 第四幕：暴雪 + 积雪 + 花环/标题瀑布坠落 =================
     雪从画面顶部外面开始下，一层层铺下来，不是凭空铺满；
     雪落到环顶那一刻花环才开始塌；地上积雪是一整片平缓的雪面，慢慢长到定高就不再变。 */
  var SN = { start: 19.4, ramp: 4.2, fall: -1 };
  var snowFlakes = [], pileCrest = null, pileCap = null, snowColW = 5, snowSimT = 0;
  var snowSprD = null, snowSpark = [], pileGrow = 0, snowLead = -1e9;
  var pileDots = [], pileCrestDots = [];
  var fallOn = false, fallParts = [], fallTitleParts = [], titleHidden = false;

  /* 圣诞树粒子的配色：深绿针叶 + 金 + 红 + 蓝 + 暖白 */
  var SNOW_TC = [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4];
  var SNOW_PAL = [
    [86, 158, 104],    /* 0 深绿 */
    [240, 193, 75],    /* 1 金   */
    [217, 74, 74],     /* 2 红   */
    [77, 127, 224],    /* 3 蓝   */
    [255, 228, 178]    /* 4 暖白 */
  ];
  var snowTintCache = {};
  /* 把"白"和"树上的颜色"按 k 混合，生成一片带该颜色的雪光精灵 */
  function snowTintSprite(ci, k) {
    var key = ci + '|' + Math.round(k * 14);
    if (snowTintCache[key]) return snowTintCache[key];
    var p = SNOW_PAL[ci];
    var r = Math.round(255 + (p[0] - 255) * k);
    var g = Math.round(255 + (p[1] - 255) * k);
    var b = Math.round(255 + (p[2] - 255) * k);
    var S = 64, c = document.createElement('canvas');
    c.width = c.height = S;
    var cx2 = c.getContext('2d');
    var gr = cx2.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)');
    gr.addColorStop(0.34, 'rgba(' + r + ',' + g + ',' + b + ',0.62)');
    gr.addColorStop(0.62, 'rgba(' + r + ',' + g + ',' + b + ',0.12)');
    gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    cx2.fillStyle = gr;
    cx2.fillRect(0, 0, S, S);
    snowTintCache[key] = c;
    return c;
  }
  function snowCoreColor(ci, k) {
    var p = SNOW_PAL[ci];
    var r = Math.round(255 + (p[0] - 255) * k);
    var g = Math.round(255 + (p[1] - 255) * k);
    var b = Math.round(255 + (p[2] - 255) * k);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function buildSnow() {
    snowFlakes.length = 0;
    var N = Math.round(Math.min(1100, Math.max(480, W * H / 1050)));
    for (var i = 0; i < N; i++) {
      var z = Math.pow(Math.random(), 0.62);            /* 0 远 · 1 近 */
      snowFlakes.push({
        x: Math.random() * (W + 160) - 80,
        y: -8 - Math.random() * H * 0.55,                /* 全部从屏幕上方开始下，逐层进入画面 */
        z: z,
        r: 0.55 + z * 1.35 + Math.random() * 0.45,
        vy: 42 + Math.pow(z, 1.1) * 168,
        sw: 10 + z * 44,                                 /* 自身摆动幅度 */
        swf: 0.45 + Math.random() * 1.6,
        ph: Math.random() * TAU,
        a: 0.20 + z * 0.46,
        gx: 0, gy: 0,
        /* 最后会变成圣诞树上哪种粒子：绿针叶为主，掺金/红/蓝彩灯和暖白 */
        tc: SNOW_TC[Math.floor(Math.random() * SNOW_TC.length)]
      });
    }
    var cols = Math.max(8, Math.ceil(W / snowColW) + 1);
    pileCrest = new Float32Array(cols);
    pileCap = new Float32Array(cols);
    /* 雪原轮廓：约 1/3 屏高的一大片起伏缓波，长波长、低幅度，起伏像被风堆出来的雪丘 */
    for (var c = 0; c < cols; c++) {
      var u = c / (cols - 1);
      var wv = 0.86
             + 0.13 * Math.sin(u * 6.283 * 1.15 + 0.55)
             + 0.075 * Math.sin(u * 6.283 * 2.65 - 1.85)
             + 0.040 * Math.sin(u * 6.283 * 5.10 + 2.30);
      pileCap[c] = H * 0.295 * wv;
    }
    /* 雪原上的雪粒：贴着雪面最密、越往下越疏，和参考页那片颗粒状雪地同一构造 */
    pileDots.length = 0;
    var ND = Math.round(Math.min(11000, Math.max(4200, W * H / 132)));
    for (var d0 = 0; d0 < ND; d0++) {
      var dx = Math.random() * W;
      var cap0 = capAt(dx);
      var dep = Math.pow(Math.random(), 1.30);
      pileDots.push({
        x: dx,
        y: (H - cap0) + dep * cap0,
        s: 0.7 + Math.pow(Math.random(), 2.2) * 2.4,
        a: 0.11 + Math.random() * 0.44,
        ph: Math.random() * TAU,
        rt: 0.7 + Math.random() * 2.3
      });
    }
    /* 雪脊：沿雪面上缘的一条密集亮雪粒，随波纹起伏 */
    pileCrestDots.length = 0;
    var NC = Math.round(W * 1.15);
    for (var c1 = 0; c1 < NC; c1++) {
      pileCrestDots.push({
        x: Math.random() * W,
        dy: (Math.random() - 0.60) * 17,
        s: 0.6 + Math.pow(Math.random(), 1.6) * 2.1,
        a: 0.26 + Math.random() * 0.62,
        ph: Math.random() * TAU,
        rt: 1.1 + Math.random() * 2.2
      });
    }
    snowSpark.length = 0;
    for (var s = 0; s < 90; s++) {
      snowSpark.push({ x: Math.random() * W, d: Math.random(), ph: Math.random() * TAU, s: 0.7 + Math.random() * 1.4 });
    }
    snowSimT = 0;
    pileGrow = 0;
    snowLead = -1e9;
  }

  function snowSprite() {
    if (snowSprD) return snowSprD;
    var S = 64;
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.34, 'rgba(246,251,255,0.62)');
    gr.addColorStop(0.62, 'rgba(220,238,255,0.12)');
    gr.addColorStop(1, 'rgba(198,224,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    snowSprD = c;
    return c;
  }

  function crestAt(x) {
    if (!pileCrest) return 0;
    var n = pileCrest.length;
    var f = x / snowColW;
    if (f <= 0) return pileCrest[0];
    if (f >= n - 1) return pileCrest[n - 1];
    var i0 = f | 0, t0 = f - i0;
    return pileCrest[i0] * (1 - t0) + pileCrest[i0 + 1] * t0;
  }

  function capAt(x) {
    if (!pileCap) return 0;
    var n = pileCap.length;
    var f = x / snowColW;
    if (f <= 0) return pileCap[0];
    if (f >= n - 1) return pileCap[n - 1];
    var i0 = f | 0, t0 = f - i0;
    return pileCap[i0] * (1 - t0) + pileCap[i0 + 1] * t0;
  }

  function simSnow(h, tt, inten, ramp) {
    var gust = Math.sin(tt * 0.37) * 0.55 + Math.sin(tt * 0.91 + 1.7) * 0.30 + Math.sin(tt * 2.13 + 0.6) * 0.15;
    var wind = (18 + (inten - 1) * 78) * (0.45 + 0.95 * Math.max(0, gust)) * (0.45 + 0.55 * ramp);
    var spdK = (0.52 + 0.42 * inten) * (0.62 + 0.38 * ramp);   /* 起手慢，慢慢刮成暴雪，不会一下糊满 */
    for (var i = 0; i < snowFlakes.length; i++) {
      var f = snowFlakes[i];
      f.gy = f.vy * spdK;
      f.gx = wind * (0.35 + 0.65 * f.z) + Math.sin(tt * f.swf + f.ph) * f.sw;
      f.y += f.gy * h;
      f.x += f.gx * h;
      if (f.x < -70) f.x += W + 140; else if (f.x > W + 70) f.x -= W + 140;
      if (f.y > snowLead) snowLead = f.y;                       /* 记录雪线推进到哪，用来判断“雪碰到花环” */
      if (f.y > H - crestAt(f.x)) {                             /* 落到雪面就化掉，重新从顶上再来 */
        f.y = -14 - Math.random() * 130;
        f.x = Math.random() * (W + 160) - 80;
      }
    }
  }

  /* 树阶段的细雪：同一批雪花，画得更小更淡，压在三维雪地上不抢戏 */
  function drawSnowFine(t, inten) {
    ctx.globalCompositeOperation = 'lighter';
    var spr = snowSprite();
    for (var i = 0; i < snowFlakes.length; i++) {
      var f = snowFlakes[i];
      var shim = 0.70 + 0.30 * Math.sin(t * (1.3 + f.z * 2.4) + f.ph);
      var r = f.r * (0.92 + 0.30 * inten);
      var a = f.a * (0.60 + 0.40 * shim);
      ctx.globalAlpha = Math.min(1, a * 0.55);
      var sz = r * 2.7;
      ctx.drawImage(spr, f.x - sz / 2, f.y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawSnowFlakes(t, inten, tint) {
    ctx.globalCompositeOperation = 'lighter';
    var whiteSpr = snowSprite();
    for (var i = 0; i < snowFlakes.length; i++) {
      var f = snowFlakes[i];
      var shim = 0.70 + 0.30 * Math.sin(t * (1.3 + f.z * 2.4) + f.ph);
      var r = f.r * (0.92 + 0.30 * inten);
      var a = f.a * (0.60 + 0.40 * shim);
      var ci = (f.tc === undefined ? 0 : f.tc);
      var spr = tint > 0.015 ? snowTintSprite(ci, tint) : whiteSpr;
      var core = tint > 0.015 ? snowCoreColor(ci, tint) : '#ffffff';
      if (f.z > 0.80) {                                   /* 只有最近那层极少的片带一点点速度余韵 */
        ctx.globalAlpha = Math.min(1, a * 0.11);
        ctx.strokeStyle = core;
        ctx.lineWidth = Math.max(1, r * 0.55);
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x - f.gx * 0.012, f.y - f.gy * 0.012);
        ctx.stroke();
      }
      ctx.globalAlpha = Math.min(1, a * 0.92);
      var sz = r * 5.2;
      ctx.drawImage(spr, f.x - sz / 2, f.y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawPile(t) {
    if (!pileCrest || !pileDots.length) return;
    var n = pileCrest.length, i, topH = 0, d, sY, fade, u, a, sz;
    for (i = 0; i < n; i++) if (pileCrest[i] > topH) topH = pileCrest[i];
    if (topH < 1.0) return;

    ctx.globalCompositeOperation = 'lighter';

    /* 雪原的“身子”：一层极淡的雪雾，只为了让颗粒有依托，绝不能糊成白块 */
    var seg = W / (n - 1);
    try {
      ctx.save();
      ctx.filter = 'blur(16px)';
      ctx.beginPath();
      ctx.moveTo(-6, H + 6);
      ctx.lineTo(-6, H - pileCrest[0] * 0.86);
      for (var k = 1; k < n - 1; k++) {
        var qx = k * seg, qy = H - pileCrest[k] * 0.86;
        var mx = (qx + (k + 1) * seg) * 0.5, my = (qy + (H - pileCrest[k + 1] * 0.86)) * 0.5;
        ctx.quadraticCurveTo(qx, qy, mx, my);
      }
      ctx.lineTo(W + 6, H - pileCrest[n - 1] * 0.86);
      ctx.lineTo(W + 6, H + 6);
      ctx.closePath();
      var hz = ctx.createLinearGradient(0, H - topH, 0, H);
      hz.addColorStop(0, 'rgba(206,229,255,0.20)');
      hz.addColorStop(0.45, 'rgba(198,223,255,0.11)');
      hz.addColorStop(1, 'rgba(190,216,250,0.05)');
      ctx.fillStyle = hz;
      ctx.fill();
      ctx.restore();
    } catch (e) {}

    /* 一粒一粒的雪点：贴着雪面最密，越往下越疏，被雪面扫过时逐粒亮起来（越堆越多） */
    for (i = 0; i < pileDots.length; i++) {
      d = pileDots[i];
      sY = H - crestAt(d.x);
      if (d.y < sY - 1) continue;
      fade = Math.min(1, (d.y - sY) / 26);
      u = (d.y - sY) / Math.max(1, H - sY);
      a = d.a * fade * (1.04 - 0.30 * u);
      if (a <= 0.004) continue;
      a *= 0.78 + 0.22 * Math.sin(t * d.rt + d.ph);
      ctx.globalAlpha = Math.min(1, a);
      ctx.fillStyle = '#eef6ff';
      sz = d.s * (0.82 + 0.32 * fade);
      ctx.fillRect(d.x, d.y, sz, sz);
    }

    /* 雪脊：上缘那条起伏的亮雪粒带，是参考页最显眼的结构 */
    for (i = 0; i < pileCrestDots.length; i++) {
      d = pileCrestDots[i];
      sY = H - crestAt(d.x);
      var cyd = sY + d.dy;
      var edge = 1;
      if (cyd < sY - 5) { edge = Math.max(0, 1 - (sY - 5 - cyd) / 16); }
      if (edge <= 0) continue;
      a = d.a * edge * (0.76 + 0.24 * Math.sin(t * d.rt + d.ph));
      ctx.globalAlpha = Math.min(1, a * 0.9);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(d.x, cyd, d.s, d.s);
      if (d.s > 1.75) {
        ctx.globalAlpha = Math.min(1, a * 0.13);
        var gs2 = d.s * 6.5;
        ctx.drawImage(snowSprite(), d.x - gs2 / 2, cyd - gs2 / 2, gs2, gs2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  /* 标题拆成粒子：按当时真实排版把字画进离屏画布，再逐点采样 */
  function sampleTitle() {
    fallTitleParts.length = 0;
    var el = wTitleEl;
    if (!el) return;
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return;
    var cs = getComputedStyle(el);
    var txt = el.textContent || 'Merry Christmas';
    /* 量 DOM 里这行字真正占的宽度，离屏画布按这个宽度等比定字号，采样出来的字才不会变形 */
    var tw = r.width * 0.82;
    try {
      var rg = document.createRange();
      rg.selectNodeContents(el);
      var rr2 = rg.getBoundingClientRect();
      if (rr2.width > 8) tw = rr2.width;
    } catch (e) {}
    var fs0 = parseFloat(cs.fontSize) || 96;
    var fam = cs.fontFamily || '"WreathScript", cursive';
    var styleStr = (cs.fontStyle && cs.fontStyle !== 'normal' ? cs.fontStyle + ' ' : '') +
      (cs.fontWeight && cs.fontWeight !== '400' ? cs.fontWeight + ' ' : '');
    var pad = Math.ceil(fs0 * 0.45);
    var cw3 = Math.ceil(tw) + pad * 2, ch3 = Math.ceil(r.height) + pad;
    var cvs = document.createElement('canvas');
    cvs.width = cw3; cvs.height = ch3;
    var g = cvs.getContext('2d');
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = styleStr + fs0 + 'px ' + fam;
    var mw = g.measureText(txt).width;
    if (mw > 1) g.font = styleStr + (fs0 * tw / mw).toFixed(2) + 'px ' + fam;
    g.fillText(txt, cw3 / 2, ch3 / 2 - pad * 0.15);
    var data = g.getImageData(0, 0, cw3, ch3).data;
    var left0 = r.left + (r.width - tw) / 2 - pad;
    for (var yy = 0; yy < ch3; yy += 2) {
      for (var xx = 0; xx < cw3; xx += 2) {
        if (data[(yy * cw3 + xx) * 4 + 3] > 60) {
          fallTitleParts.push({
            x0: left0 + xx, y0: r.top - pad * 0.15 + yy,
            dx: rnd(-3.5, 3.5), dy: rnd(-3, 3),
            vy0: rnd(125, 160), g: 80 + Math.random() * 40,
            s: 1.2 + Math.random() * 1.0, wob: Math.random() * TAU,
            t0: Math.random() * 0.12,
            life: 1.10 + Math.random() * 0.30,
            done: false
          });
        }
      }
    }
  }

  function startFall() {
    fallOn = true;
    SN.fall = WR_T.soft;
    fallParts.length = 0;
    var colr = P().wreath.colors, i, p;
    for (i = 0; i < wreath.length; i++) {
      p = wreath[i];
      if (p.py == null) continue;
      var rx = p.px - wCx, ry = p.py - wCy;
      var rl = Math.max(1, Math.sqrt(rx * rx + ry * ry));
      var sp = 5 + Math.random() * 20;              /* 沿环的径向散开：先化成一片散粒子，形状还在 */
      fallParts.push({
        x0: p.px, y0: p.py,
        dx: rx / rl * sp + rnd(-7, 7),
        dy: ry / rl * sp * 0.85 + rnd(-6, 6),
        vy0: rnd(120, 160), g: 85 + Math.random() * 45,
        s: p.ps || 1.6, kind: p.role >= 10 ? 1 : 0, col: colr[p.role],
        wob: Math.random() * TAU,
        t0: Math.random() * 0.18,                    /* 只错开一点点，整片一起掉，不成拖尾 */
        life: 1.05 + Math.random() * 0.30,
        done: false
      });
    }
    if (!fallTitleParts.length) sampleTitle();
    /* 夜空交给独立层垫底，舞台只画下坠的花环/标题粒子，才能和 demo 雪同框 */
    skyHandedOff = true;
    var skyEl = document.getElementById('skyBg');
    if (skyEl) skyEl.style.opacity = '1';
    var cb = document.getElementById('codebar');
    if (cb) {
      cb.style.transition = 'opacity 2.8s linear';
      cb.style.opacity = '0';
      /* 淡出期间代码始终在滚；过渡结束后再隐藏并停掉代码绘制 */
      setTimeout(function () {
        cb.style.display = 'none';
        window.__codeDone = true;
      }, 2900);
    }
  }

  /* 三段合成一条连续曲线：① 原地化成散粒子 → ② 雪压下来后慢慢往下淌 → ③ 一边淌一边化掉 */
  function drawFall(t) {
    var tt = t - SN.fall;
    var i, f, tau, X, Y, fd, sc, sf, k;
    ctx.globalCompositeOperation = 'lighter';
    var spr = snowSprite();

    for (i = 0; i < fallParts.length; i++) {
      f = fallParts[i];
      if (f.done) continue;
      tau = tt - f.t0;
      if (tau < 0) tau = 0;
      sc = 1 - Math.exp(-tau / 0.30);                /* 一下化开，随即下坠 */
      sf = Math.max(0, tau - 0.10);                  /* 散开的同时就开始掉 */
      X = f.x0 + f.dx * sc + Math.sin(t * 1.7 + f.wob) * 4 * sc;
      Y = f.y0 + f.dy * sc + f.vy0 * sf + 0.5 * f.g * sf * sf;
      if (Y > H + 30) { f.done = true; continue; }
      k = tau / f.life;
      fd = k >= 1 ? 0 : 1 - Math.pow(k, 1.5);        /* 干脆地淡下去，不留一层浮着的灰雾 */
      if (fd <= 0.004) { f.done = true; continue; }
      if (f.kind) {
        ctx.globalAlpha = Math.min(1, 0.42 * fd);
        var gs = f.s * 6.4;
        ctx.drawImage(spr, X - gs / 2, Y - gs / 2, gs, gs);
        ctx.globalAlpha = Math.min(1, 0.80 * fd);
      } else {
        ctx.globalAlpha = Math.min(1, 0.82 * fd);
      }
      ctx.fillStyle = f.col;
      ctx.fillRect(X - f.s / 2, Y - f.s / 2, f.s, f.s);
    }

    /* 花环先散，字保持清晰；等到该往下掉的时候，字才化成粒子接手，避免一眼看到一排散点 */
    if (!titleHidden && wTitleEl) { wTitleEl.style.transition = 'opacity 0.70s linear'; wTitleEl.style.opacity = 0; titleHidden = true; }
    for (i = 0; i < fallTitleParts.length; i++) {
      f = fallTitleParts[i];
      if (f.done) continue;
      tau = tt - f.t0;
      if (tau < 0) tau = 0;
      sc = 1 - Math.exp(-tau / 0.32);
      sf = Math.max(0, tau - 0.10);
      X = f.x0 + f.dx * sc + Math.sin(t * 1.5 + f.wob) * 5 * sc;
      Y = f.y0 + f.dy * sc + f.vy0 * sf + 0.5 * f.g * sf * sf;
      if (Y > H + 30) { f.done = true; continue; }
      k = tau / f.life;
      fd = k >= 1 ? 0 : 1 - Math.pow(k, 1.5);
      if (fd <= 0.004) { f.done = true; continue; }
      ctx.globalAlpha = Math.min(1, 0.80 * fd * Math.min(1, (tau + 0.25) / 0.85));
      ctx.fillStyle = '#fff6e2';
      ctx.fillRect(X, Y, f.s, f.s);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  /* 花环散落 → 代码栏边滚边淡出 → 花环下落到一半时 demo 雪从上方淡入，
     花环粒子在舞台层（z2）、雪在 demo 层（z1），两者同框融合；花环全部掉出后再完全接管。
     demo 在星海阶段 display:none 预载，交接前短暂预热编译着色器，避免卡顿。 */
  var SHOW_FINALE = true;    /* 烟花 + 打字机祝福：树停转几秒后登场，最后烟花与文字同步淡出 */
  var DEMO_PRELOAD_T = 8.5;   /* 爱心炸开那一瞬创建：编译抖动被炸开画面盖住，之后让它自己长 16 秒 */
  var DEMO_FADE_AT = WR_T.soft - 0.05;   /* 花环刚开始散就同时淡入：不留暗谷、不闪黑，且露出时树还在长 */
  var DEMO_FADE = 3.4;
  var DEMO_HOLD_UNTIL = 16.6;   /* iframe 由 display:none 转为显示的时刻：树从此时开始长 */
  var DEMO_VIS = false;
  var DEMO_IF = null, DEMO_READY = false, DEMO_WARMED = false, DEMO_FADE_T0 = -1, DEMO_SHOWN = false;
  var treeSpd = 0.35, treeSpdSent = null, stageIsDemo = false, DEMO_RELOAD_OK = false;
  /* 点一下树：给它一次旋转冲量，之后自己慢慢回到默认慢转 */
  var tapTreeBound = false;
  function bindTreeTap() {
    if (tapTreeBound || !DEMO_IF) return;
    var doc = null;
    try { doc = DEMO_IF.contentDocument; } catch (e) { return; }
    if (!doc) return;
    tapTreeBound = true;
    var st = null;
    function hit(e) {
      if (!stageIsDemo) return;
      var dx = Math.abs(e.clientX - st.x), dy = Math.abs(e.clientY - st.y);
      if (dx + dy < 10 && performance.now() - st.t < 460) {
        treeSpd = Math.max(-4, Math.min(4, treeSpd + 1.8));
        pushYawToDemo();
        /* 点一下树：粒子短暂散开再自己聚合回来（和手势「张开手掌」同一个通道） */
        try { DEMO_IF.contentWindow.postMessage({ xmasBurst: 1 }, '*'); } catch (e) {}
      }
      st = null;
    }
    doc.addEventListener('pointerdown', function (e) {
      st = { x: e.clientX, y: e.clientY, t: performance.now() };
    }, true);
    doc.addEventListener('pointerup', function (e) { if (st) hit(e); }, true);
  }
  function pushYawToDemo(force) {
    if (!DEMO_IF || !DEMO_IF.contentWindow) return;
    if (!force && treeSpdSent !== null && Math.abs(treeSpd - treeSpdSent) < 0.01) return;
    treeSpdSent = treeSpd;
    try { DEMO_IF.contentWindow.postMessage({ xmasYawSpd: treeSpd }, '*'); } catch (e) {}
  }
  /* 树长满之后：转速缓缓收干净（连雪地一起定住），给烟花留一个静止的全景 */
  var treeFreeze = false;
  function freezeTree() {
    if (treeFreeze) return;
    treeFreeze = true;
    treeSpdSent = null;
    pushYawToDemo(true);
    try { DEMO_IF.contentWindow.postMessage({ xmasSpin: 0 }, '*'); } catch (e) {}
  }
  /* 拖出来的转速会慢慢回到默认慢转，不会一直狂转；冻结后则一路收到 0 */
  setInterval(function () {    if (!stageIsDemo) return;
    var tgt = treeFreeze ? 0 : 0.35;
    var d = (tgt - treeSpd) * (treeFreeze ? 0.16 : 0.10);
    if (Math.abs(d) > 0.0008) { treeSpd += d; pushYawToDemo(); }
    else if (treeFreeze && treeSpd !== 0) { treeSpd = 0; pushYawToDemo(true); }
  }, 110);

  /* 交给交互层接管时，把圣诞树那层和二维舞台一起淡出，由粒子场无缝接上 */
  window.__fadeShowScene = function () {
    if (DEMO_IF) {
      DEMO_IF.style.transition = 'opacity .62s ease';
      DEMO_IF.style.opacity = '0';
      setTimeout(function () { if (DEMO_IF) DEMO_IF.style.display = 'none'; }, 800);
    }
    var st = document.getElementById('stage');
    if (st) { st.style.transition = 'opacity .62s ease'; st.style.opacity = '0'; }
  };
  var titlePreSampled = false;
  window.__demoCovered = false;
  function drawWreathFall(dt, t) {
    /* 提前在花环成形阶段把标题粒子采样好，避免 getImageData 回读卡在花环静止保持段；
       也避免散落那一帧同步采样造成卡顿 */
    if (!titlePreSampled && t >= WR_T.title + 0.5) {
      titlePreSampled = true;
      try { sampleTitle(); } catch (e) {}
    }

    if (!interOn && !fallOn && t >= WR_T.soft) {
      startFall();
      var stg = document.getElementById('stage');
      if (stg) stg.style.pointerEvents = 'none';
      /* 暗角不在交接段淡出：交接时保持恒定亮度，避免「先压暗、接管后亮回去」的光线变化；
         右上角的配色按钮全程常驻，不参与淡出 */
    }
    if (fallOn) drawFall(t);

    /* 花环粒子是否已全部掉出/化掉（含标题粒子）；超时也强制放行，避免个别粒子卡住交接 */
    var fallAllDone = false;
    if (fallOn && fallParts.length) {
      var allW = true, allT = true, i;
      for (i = 0; i < fallParts.length; i++) if (!fallParts[i].done) { allW = false; break; }
      if (fallTitleParts.length) {
        for (i = 0; i < fallTitleParts.length; i++) if (!fallTitleParts[i].done) { allT = false; break; }
      }
      fallAllDone = allW && allT;
      if (t > WR_T.soft + 3.2) fallAllDone = true;
    }

    /* 星海阶段就把 demo 加载好；display:none 时不渲染、rAF 暂停，不会拖卡代码滚动 */
    if (t >= DEMO_PRELOAD_T && !DEMO_IF) {
      DEMO_IF = document.createElement('iframe');
      DEMO_IF.id = 'demoLayer';
      DEMO_IF.src = 'demo-tree/index.html?v=3';
      DEMO_IF.setAttribute('scrolling', 'no');
      DEMO_IF.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;border:0;' +
        'z-index:1;pointer-events:none;background:transparent;opacity:0;display:block;mix-blend-mode:normal;';
      DEMO_IF.addEventListener('load', function () {
        DEMO_READY = true;
        /* 让圣诞树一上来就用当前这套配色 */
        setTimeout(pushThemeToDemo, 60);
        setTimeout(pushThemeToDemo, 600);
      });
      document.body.appendChild(DEMO_IF);
      DEMO_SHOWN = true;
    }

    if (!interOn && DEMO_IF && DEMO_READY) {
      /* iframe 先以 display:none 挂上（初始化已经跑完，不再卡炸开），
         到这一刻才真正显示，让"树慢慢长起来"落在观众能看见的时段 */
      if (DEMO_IF && DEMO_IF.contentWindow) DEMO_IF.contentWindow.__holdG = (t < DEMO_HOLD_UNTIL);
      /* 花环下落到一半：雪从上方淡入，与还在下落的花环同框 */
      if (t >= DEMO_FADE_AT) {
        if (DEMO_FADE_T0 < 0) DEMO_FADE_T0 = t;
        var a = DEMO_FADE_T0 < 0 ? 0 : smt(t, DEMO_FADE_T0, DEMO_FADE_T0 + DEMO_FADE);
        window.__demoA = a;
        DEMO_IF.style.opacity = a.toFixed(3);
        if (a > 0.5) DEMO_IF.style.pointerEvents = 'auto';
        /* 必须等 demo 完全不透明、且花环全部掉完，才停掉二维循环，避免花环被提前盖住；
           接管后切回普通混合，保证后面的树/雪地正常显示 */
        if (a >= 0.999 && fallAllDone) {
          var _sky = document.getElementById('skyBg');
          if (_sky) _sky.style.opacity = '0';
          window.__demoCovered = true;
          if (!stageIsDemo) {
            stageIsDemo = true;
            var _stg = document.getElementById('stage');
            /* 指针交回三维树自己：拖动 = 自由转视角（含俯仰，能看顶上），滚轮 = 远近；
               舞台层让开，别把事件吃掉 */
            if (_stg) _stg.style.pointerEvents = 'none';
            if (DEMO_IF) DEMO_IF.style.pointerEvents = 'auto';
                    pushYawToDemo(true);
          }
        }
      }
    }

    /* 花环开始散落之后到三维树完全接管之前：二维这场雪一直下着，画面不会突然发黑 */
    if (!window.__demoCovered && t >= SN.start) {
      var stS = t - SN.start;
      var _rs = Math.min(1, stS / 3.6);
      _rs = _rs * _rs * (3 - 2 * _rs);
      var intenS = (0.55 + 0.40 * _rs) * snowMul;
      /* 三维层渐渐不透明时，这场二维雪同步退场，两场雪交接不留跳变 */
      var _da = (window.__demoA === undefined ? 0 : window.__demoA);
      intenS *= (1 - Math.min(1, Math.max(0, (_da - 0.45) / 0.5)));
      /* 雪粒子池必须按舞台时间推进，否则池子是空的、一颗都画不出来 */
      if (stS - snowSimT > 0.0005) {
        var gapS = Math.min(12, stS - snowSimT);
        var stepsS = Math.max(1, Math.min(420, Math.round(gapS * 30)));
        var hS = gapS / stepsS;
        for (var qS = 0; qS < stepsS; qS++) simSnow(hS, t - gapS + qS * hS, intenS, _rs);
        snowSimT = stS;
      }
      if (intenS > 0.02) drawSnowFine(t, intenS * 1.35);   /* 细雪：小而疏，不铺满整屏 */
    }
  }

  /* 平滑插值：x 从 a 到 b 的 smoothstep */
  function smt(x, a, b) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  /* 三维圣诞树由 demo-tree iframe 渲染；以下状态供父页指针 / 滚轮 / 双指缩放使用 */
  var treeUser = false, treeYaw = 0, treePitch = 0.064, treeDist = 24;

  /* ================= 交互：360° 视角 + 缩放 + 配色 ================= */
  canvas.addEventListener('pointerdown', function (e) {
    ensureAudio();
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true;
    mouse.down = true; mouse.moved = 0; mouse.downT = performance.now();
    mouse.lastA = Math.atan2(e.clientY - H * 0.5, e.clientX - W * 0.5);
  });
  canvas.addEventListener('pointermove', function (e) {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true;
    if (!dragging) return;
    var dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    if (stageIsDemo || window.__demoCovered) {
      /* 圣诞树阶段：视角完全交给三维树自己（它能自由转、能抬头看顶上），这里不接管 */
      return;
    }
    if (treeUser) {
      treeYaw -= dx * 0.005;
      treePitch += dy * 0.004;
      treePitch = Math.max(-0.06, Math.min(1.40, treePitch));   /* 不能钻到地底，最低只到雪面 */
    }
    yaw += dx * 0.006;      /* 视角跟着鼠标转，主体不动 */
    pitch -= dy * 0.006;
    pitch = Math.max(-1.45, Math.min(1.45, pitch));
    mouse.moved += Math.abs(dx) + Math.abs(dy);
    wUserTurned = true;
  });
  function stop() { dragging = false; canvas.classList.remove('dragging'); mouse.down = false; }
  canvas.addEventListener('pointerup', function (e) {
    if (mouse.down && mouse.moved < 6 && performance.now() - mouse.downT < 450) {
      /* 轻点：花环沿环扫一圈灯，同时爆一点星火 */
      var ca2 = Math.atan2(e.clientY - wCy, e.clientX - wCx);
      wreathPulse(1, ca2);
      wreathBurst(e.clientX, e.clientY, 26, P().wreath.spark);
      if (wBellAmp < 1) wBellAmp = 1;
    }
    stop();
  });
  canvas.addEventListener('pointercancel', stop);
  canvas.addEventListener('pointerleave', function () { mouse.active = false; stop(); });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    zoom *= e.deltaY > 0 ? 0.92 : 1.08;
    zoom = Math.max(0.55, Math.min(1.8, zoom));
    if (treeUser) { treeDist *= e.deltaY > 0 ? 1.06 : 0.94; treeDist = Math.max(24, Math.min(130, treeDist)); }
  }, { passive: false });

  /* ===== 手机：双指捏合缩放（代替鼠标滚轮），两指时不旋转视角 ===== */
  (function pinchZoom() {
    var touches = {};
    var pinchD0 = 0, pinchZ0 = 1, pinchT0 = 0, pinching = false;
    function dist() {
      var k = Object.keys(touches);
      if (k.length < 2) return 0;
      var a = touches[k[0]], b = touches[k[1]];
      return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
    }
    canvas.addEventListener('pointerdown', function (e) {
      touches[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (Object.keys(touches).length === 2) {
        pinching = true;
        pinchD0 = dist();
        pinchZ0 = zoom;
        pinchT0 = treeDist;
        dragging = false;
        mouse.down = false;
        canvas.classList.remove('dragging');
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);
    canvas.addEventListener('pointermove', function (e) {
      if (touches[e.pointerId]) { touches[e.pointerId].x = e.clientX; touches[e.pointerId].y = e.clientY; }
      if (!pinching) return;
      var d = dist();
      if (pinchD0 > 0 && d > 0) {
        var k = d / pinchD0;
        zoom = Math.max(0.55, Math.min(1.8, pinchZ0 * k));
        if (treeUser) treeDist = Math.max(24, Math.min(130, pinchT0 / k));
      }
      e.stopImmediatePropagation();
      e.preventDefault();
    }, true);
    function end(e) {
      delete touches[e.pointerId];
      if (Object.keys(touches).length < 2) pinching = false;
    }
    canvas.addEventListener('pointerup', end, true);
    canvas.addEventListener('pointercancel', end, true);
  })();

  /* 配色按钮：始终固定在右上角，三套配色 流金翡翠 / 粉雪玫瑰 / 冰晶极光
     银河、跳动的心、花环、圣诞树（demo 内页）一起换，四者用的是同一套配色 */
  /* 把配色推给三维圣诞树。三维场景换色是重建材质，重建后需要一次 resize 才会重新出画面，
     所以推完色再补两次 resize，否则会停在黑场 */
  function pushThemeToDemo() {
    if (!DEMO_IF || !DEMO_IF.contentWindow) return;
    try { DEMO_IF.contentWindow.postMessage({ xmasPal: DEMO_PAL[themeIdx] }, '*'); } catch (e) {}
    var kick = function (d) {
      setTimeout(function () {
        if (!DEMO_IF || !DEMO_IF.contentWindow) return;
        try { DEMO_IF.contentWindow.dispatchEvent(new Event('resize')); } catch (e) {}
      }, d);
    };
    kick(260);
    kick(760);
  }
  var btn = document.getElementById('btnTheme');
  if (btn) btn.addEventListener('click', function () {
    themeIdx = (themeIdx + 1) % PALETTES.length;
    applyTheme();          /* 只换配色，不打断当前的形态与进度 */
    btn.textContent = '配色 · ' + P().name;
    pushThemeToDemo();
  });



  /* 音频：加载即尝试启动；若被浏览器自动播放策略挡住，之后每一次可能的用户手势都重试，
     并在未解锁期间每 200ms 再试一次，尽量做到不用点屏幕就出声 */
  ensureAudio();
  ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown', 'touchstart', 'touchend',
    'click', 'mouseover', 'visibilitychange', 'focus'].forEach(function (ev) {
    window.addEventListener(ev, function () { ensureAudio(); }, { passive: true });
  });
  var audioKick = setInterval(function () {
    if (AC && AC.state === 'running') { clearInterval(audioKick); return; }
    ensureAudio();
  }, 400);

  /* ================= 第五幕：全景之后 · 烟花升空 =================
     视觉沿用 yanhua 参考件（升空拖尾 / 球状爆开 / 金色垂柳 / 爆点闪白），
     但画在独立透明画布上、用 screen 混合叠加，只加光不压暗，能压在圣诞树与雪地之上；
     音效改用 烟花音效.wav（assets/firework.wav），不再用参考件的实时合成噪声。 */
  var fwCv = null, fwCtx = null, fwBuf = null, fwBufCtx = null, fwW = 0, fwH = 0;
  var fwOn = false, fwDone = false, fwRockets = [], fwParts = [], fwFlashes = [];
  var fwLastLaunch = 0, fwPrev = 0, fwGAt = -1, fwTreeG = 0;
  var FW_COLORS = ['#60a5fa', '#f87171', '#4ade80', '#c084fc', '#fbbf24', '#f472b6', '#22d3ee', '#fb7185'];
  var fwSnd = [], fwSndIdx = 0, fwSndWanted = false;
  var fwNoLaunch = false, fwSndFade = null;

  /* 音效池：同一个 wav 轮流复用，爆点多时也不会互相掐断 */
  function fwLoadSnd() {
    if (fwSnd.length) return;
    for (var i = 0; i < 3; i++) {
      var a = new Audio('assets/firework.wav');
      a.preload = 'auto';
      a.volume = 0.45;
      fwSnd.push(a);
    }
  }
  function fwBoomSound() {
    fwLoadSnd();
    fwSndWanted = true;
    var a = null, i, c;
    for (i = 0; i < fwSnd.length; i++) {
      c = fwSnd[(fwSndIdx + i) % fwSnd.length];
      if (c.paused || c.ended) { a = c; fwSndIdx = (fwSndIdx + i + 1) % fwSnd.length; break; }
    }
    if (!a) { a = fwSnd[fwSndIdx]; fwSndIdx = (fwSndIdx + 1) % fwSnd.length; }
    try {
      a.currentTime = 0;
      a.volume = Math.min(1, 0.30 + Math.random() * 0.22);
      a.playbackRate = 0.92 + Math.random() * 0.14;   /* 轻微变调，避免每一次都一模一样 */
      var pr = a.play();
      if (pr && pr.then) {
        pr.then(function () { window.__fwSoundOk = (window.__fwSoundOk || 0) + 1; })
          .catch(function () { window.__fwSoundFail = (window.__fwSoundFail || 0) + 1; });
      }
    } catch (e) {}
  }

  function fwFadeSnd(ms) {
    if (fwSndFade) { clearInterval(fwSndFade); fwSndFade = null; }
    var i, base = [];
    for (i = 0; i < fwSnd.length; i++) base.push(fwSnd[i].volume);
    var t0 = performance.now();
    fwSndFade = setInterval(function () {
      var k = (performance.now() - t0) / ms;
      if (k >= 1) {
        clearInterval(fwSndFade); fwSndFade = null;
        for (var j = 0; j < fwSnd.length; j++) {
          try { fwSnd[j].volume = 0; fwSnd[j].pause(); fwSnd[j].currentTime = 0; } catch (e) {}
        }
        return;
      }
      for (var j2 = 0; j2 < fwSnd.length; j2++) {
        try { fwSnd[j2].volume = Math.max(0, base[j2] * (1 - k)); } catch (e) {}
      }
    }, 60);
  }

  function fwResize() {
    if (!fwCv) return;
    fwW = window.innerWidth;
    fwH = window.innerHeight;
    fwCv.width = Math.round(fwW);  fwCv.height = Math.round(fwH);
    fwCv.style.width = fwW + 'px'; fwCv.style.height = fwH + 'px';
    fwBuf.width = Math.round(fwW); fwBuf.height = Math.round(fwH);
  }

  function fwInit() {
    if (fwCv) return;
    fwCv = document.createElement('canvas');
    fwCv.id = 'fw';
    document.body.appendChild(fwCv);
    fwCtx = fwCv.getContext('2d');
    fwBuf = document.createElement('canvas');
    fwBufCtx = fwBuf.getContext('2d');
    fwResize();
    window.addEventListener('resize', fwResize);
  }

  function fwScale() {
    return Math.max(0.55, Math.min(1.5, Math.min(fwW, fwH) / 900));
  }

  function fwLaunch(tx, ty) {
    if (fwNoLaunch) return;
    var S = fwScale();
    var speed = Math.max(8, Math.min(14, (fwH - ty) / 40)) * S;
    fwRockets.push({
      x: tx, y: fwH + 10 * S, vy: -speed,
      color: FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)],
      S: S
    });
  }

  function fwExplode(x, y, S) {
    var color = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
    fwFlashes.push({ x: x, y: y, r: 4 * S, alpha: 0.9 });
    fwBoomSound();
    var i, a, s;
    if (Math.random() < 0.58) {
      /* 球状爆开：一圈密集亮点，像参考件的第一种 */
      var n = Math.round(110 * Math.max(0.8, S));
      for (i = 0; i < n; i++) {
        a = Math.random() * Math.PI * 2;
        s = (1 + Math.pow(Math.random(), 1.6) * 5.6) * S;
        fwParts.push({
          x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          alpha: 1, decay: rnd(0.008, 0.016), color: color,
          size: rnd(1.4, 2.4) * S, grav: 0.05 * S, flick: false
        });
      }
    } else {
      /* 金色垂柳：慢衰减 + 闪烁，拖着长长的下垂光尾 */
      var m = Math.round(90 * Math.max(0.8, S));
      for (i = 0; i < m; i++) {
        a = Math.random() * Math.PI * 2;
        s = Math.pow(Math.random(), 0.6) * 3.4 * S;
        fwParts.push({
          x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          alpha: 1, decay: rnd(0.003, 0.007), color: '#fcd34d',
          size: rnd(1.2, 2) * S, grav: 0.055 * S, flick: true
        });
      }
    }
    /* 第一朵烟花绽开之后，屏幕正中开始用打字机效果显出祝福文字 */
    if (!blessOn) setTimeout(blessStart, 320);
  }

  function fwStep(now) {
    if (!fwOn) return;
    requestAnimationFrame(fwStep);
    var dt = fwPrev ? Math.min((now - fwPrev) / 1000, 0.05) : 0.016;
    fwPrev = now;
    var n = dt * 60;                       /* 参考件是逐帧常量，这里折算成 60fps 的步长 */
    var S = fwScale();

    /* 自动燃放：一阵一阵地放，不机械等间隔 */
    if (now - fwLastLaunch > 620 + Math.random() * 620) {
      fwLastLaunch = now;
      fwLaunch(rnd(fwW * 0.12, fwW * 0.88), rnd(fwH * 0.10, fwH * 0.42));
      if (Math.random() < 0.26) {          /* 偶尔连发两发，画面更有层次 */
        var tx2 = rnd(fwW * 0.12, fwW * 0.88), ty2 = rnd(fwH * 0.10, fwH * 0.40);
        setTimeout(function () { if (fwOn) fwLaunch(tx2, ty2); }, 180 + Math.random() * 260);
      }
    }

    /* 拖尾：每帧只擦掉一点旧光，画面外仍是全透明，所以不会把圣诞树压暗 */
    fwBufCtx.globalCompositeOperation = 'destination-out';
    fwBufCtx.fillStyle = 'rgba(0,0,0,0.20)';
    fwBufCtx.fillRect(0, 0, fwW, fwH);
    fwBufCtx.globalCompositeOperation = 'lighter';

    var i, r, p, f, fl;
    for (i = fwRockets.length - 1; i >= 0; i--) {
      r = fwRockets[i];
      r.y += r.vy * n; r.vy += 0.055 * r.S * n;
      fwParts.push({
        x: r.x + rnd(-1, 1) * r.S, y: r.y,
        vx: rnd(-0.3, 0.3) * r.S, vy: rnd(0.5, 1.2) * r.S,
        alpha: 0.9, decay: rnd(0.05, 0.1), color: r.color,
        size: rnd(0.8, 1.5) * r.S, grav: 0.02 * r.S, flick: true
      });
      if (r.y <= 60 * r.S + Math.random() * 40 * r.S || r.vy > -1) {
        fwExplode(r.x, r.y, r.S);
        fwRockets.splice(i, 1);
      }
    }

    for (i = fwFlashes.length - 1; i >= 0; i--) {
      fl = fwFlashes[i];
      fl.r += 4.5 * S * n; fl.alpha -= 0.07 * n;
      if (fl.alpha <= 0) { fwFlashes.splice(i, 1); continue; }
      var g = fwBufCtx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fl.r);
      g.addColorStop(0, 'rgba(255,255,255,' + fl.alpha.toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      fwBufCtx.fillStyle = g;
      fwBufCtx.beginPath(); fwBufCtx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2); fwBufCtx.fill();
    }

    for (i = fwParts.length - 1; i >= 0; i--) {
      p = fwParts[i];
      var dk = Math.pow(0.985, n);
      p.vx *= dk; p.vy = p.vy * dk + p.grav * n;
      p.x += p.vx * n; p.y += p.vy * n; p.alpha -= p.decay * n;
      if (p.alpha <= 0 || p.y > fwH + 40) { fwParts.splice(i, 1); continue; }
      fwBufCtx.globalAlpha = p.flick ? p.alpha * rnd(0.3, 1) : p.alpha;
      fwBufCtx.fillStyle = p.color;
      fwBufCtx.beginPath(); fwBufCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2); fwBufCtx.fill();
    }
    fwBufCtx.globalAlpha = 1;
    fwBufCtx.globalCompositeOperation = 'source-over';

    fwCtx.clearRect(0, 0, fwW, fwH);
    fwCtx.drawImage(fwBuf, 0, 0);
  }

  var fwStopTimer = null;
  function fwKill() {
    fwSndWanted = false;
    if (fwSndFade) { clearInterval(fwSndFade); fwSndFade = null; }
    for (var si = 0; si < fwSnd.length; si++) {
      try { fwSnd[si].pause(); fwSnd[si].currentTime = 0; fwSnd[si].volume = 0.45; } catch (e) {}
    }
    if (!fwOn) return;
    fwOn = false;
    fwRockets.length = 0; fwParts.length = 0; fwFlashes.length = 0;
    if (fwCv) {
      fwCv.style.transition = 'opacity .5s ease';
      fwCv.style.opacity = '0';
      var c = fwCv;
      setTimeout(function () { if (c && c.parentNode) c.parentNode.removeChild(c); if (fwCv === c) fwCv = null; }, 620);
    }
  }
  /* soft = 渐隐收尾：不再放新的，空中的放完，画布与声音一起淡出，不突兀 */
  function fwStop(soft) {
    window.__fwStopN = (window.__fwStopN || 0) + 1;
    fwNoLaunch = true;
    if (!soft) { fwKill(); return; }
    fwSndWanted = false;
    fwFadeSnd(2600);
    if (fwCv) {
      fwCv.style.transition = 'opacity 2.6s ease';
      fwCv.style.opacity = '0';
    }
    if (fwStopTimer) clearTimeout(fwStopTimer);
    fwStopTimer = setTimeout(fwKill, 2900);
  }
  window.__fwStop = fwStop;

  function fwStart() {
    if (!SHOW_FINALE) return;
    if (fwOn) return;
    window.__fwStartN = (window.__fwStartN || 0) + 1;
    window.__fwDbg = function () { return { on: fwOn, done: fwDone, g: fwTreeG, at: fwGAt } };
    fwOn = true;
    fwNoLaunch = false;
    freezeTree();                     /* 上烟花前，树和雪地停在原地不再转 */
    fwInit();
    fwLoadSnd();
    fwPrev = 0;
    fwLastLaunch = 0;
    /* 开场先送两发，避免全景刚站稳时画面太静 */
    fwLaunch(fwW * 0.32, fwH * 0.30);
    setTimeout(function () { if (fwOn) fwLaunch(fwW * 0.68, fwH * 0.26); }, 520);
    /* 第一朵绽开后，正中开始打字机祝福；打完后烟花与文字一起慢慢淡掉 */
    setTimeout(function () { if (fwOn) blessStart(); }, 1100);
    requestAnimationFrame(fwStep);
  }

  /* 树的长成进度由 demo 内页 postMessage 通报；G 到顶（缓动收敛到 0.998 左右）后，
     再等拉远揭示那 2.4s 缓动走完，全景站稳才开烟花 */
  window.addEventListener('message', function (ev) {
    var d = ev.data;
    if (!d) return;
    if (typeof d.xmasTreeG !== 'number') return;
    fwTreeG = d.xmasTreeG;
    if (fwTreeG >= 0.995) {
      if (fwGAt < 0) { fwGAt = performance.now(); freezeTree(); }   /* 先让树和雪地停住 */
      /* fwDone 之后不再自动复燃：祝福收尾已经把烟花收掉，不能又被生长进度顶起来 */
      if (!fwOn && !fwDone && performance.now() - fwGAt > 2800) fwStart();
    } else {
      fwGAt = -1;
    }
  });
  /* 音频策略：烟花的 wav 若被自动播放挡住，用户第一次点/滚之后立刻补一声，之后就能正常放 */
  ['pointerdown', 'pointerup', 'click', 'wheel', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () {
      if (fwOn) fwLoadSnd();
    }, { passive: true });
  });

  /* ================= 烟花之后的祝福：整屏居中的打字机文字 =================
     第一朵烟花绽开后开始，压在最上层（#bless z-index 12），
     颜色半透明 + 柔和描边光，既能看清字，也能看到后面的树、雪和烟花。 */
  var blessEl = null, blessOn = false;
  var BLESS_LINES = [
    { cls: 'bl-hi',   text: '亲爱的好朋友：' },
    { cls: 'bl-gap',  text: '' },
    { cls: 'bl-p',    text: '时序向晚，这个冬天比以往都更冷，要注意保暖呀！' },
        { cls: 'bl-p',    text: '愿我们都身体健康，万事称心，岁岁常有好运相伴。' },
        { cls: 'bl-p',    text: '未来的日子要天天开心！' },
    { cls: 'bl-sign', text: '——6+1' }
  ];

  function blessStart() {
    if (blessOn) return;
    blessOn = true;
    blessEl = document.createElement('div');
    blessEl.id = 'bless';
    var html = '';
    for (var i = 0; i < BLESS_LINES.length; i++) {
      html += '<p class="bl-line ' + BLESS_LINES[i].cls + '"><span class="bl-t"></span></p>';
    }
    blessEl.innerHTML = '<div class="bl-wrap">' + html + '</div>';
    document.body.appendChild(blessEl);
    requestAnimationFrame(function () { blessEl.classList.add('on'); });

    var lines = blessEl.querySelectorAll('.bl-line');
    var caret = document.createElement('i');
    caret.className = 'bl-caret';
    var li = 0, ci = 0;

    function step() {
      if (li >= BLESS_LINES.length) {
        if (caret.parentNode) caret.parentNode.removeChild(caret);
        blessEl.classList.add('done');
        /* 打完之后停两三秒，整块毛玻璃文字慢慢透明消失，烟花同步收掉，只留圣诞树与雪 */
        fwDone = true;
        /* 文字停两三秒后开始淡出，烟花与音效在同一刻收掉，两者同步消失 */
        setTimeout(function () {
          if (blessEl) blessEl.classList.add('out');
          fwStop(true);
        }, 2800);
        setTimeout(function () {
          if (blessEl && blessEl.parentNode) blessEl.parentNode.removeChild(blessEl);
        }, 5500);
        return;
      }
      var L = BLESS_LINES[li], p = lines[li], span = p.querySelector('.bl-t');
      if (!L.text) { li++; return setTimeout(step, 150); }
      if (caret.parentNode !== p) p.appendChild(caret);
      ci++;
      span.textContent = L.text.substr(0, ci);
      if (ci >= L.text.length) { li++; ci = 0; return setTimeout(step, 210); }
      var ch = L.text.charAt(ci - 1);
      setTimeout(step, /[，。！：、；]/.test(ch) ? 210 : 52);
    }
    setTimeout(step, 520);
  }


  /* ================= 交互模式：形态就是原动画时间轴上的那几段 =================
     星海 / 跳动爱心 / 圣诞花环 都是这条时间轴上原本就有的段落，
     换形态 = 把时间轴滑到那一段，再让它自己慢慢播，所以画面永远是原片那套；
     "树"这一形态是 demo 那棵 3D 圣诞树。 */
  var interOn = false, intShape = 'tree', intT = 19.2;
  var galBurst = 0;                 /* 星海"散开"：粒子额外向外推的距离，0 = 原地 */
  var sprSpread = 0, sprTarget = 0;  /* 散开/聚拢：整体粒子径向外扩的进度（任何形态通用） */
  var seekA = null, seekB = null, seekP = 0, seekDur = 1, breathPh = 0, intMode = 'hold';
  var snowMul = 1;
  var INT = {
    galaxy: { from: 3.2, hold: 5.4, span: 1.6 },
    heart:  { from: 8.2, hold: 10.6, span: 0.9 },
    wreath: { from: 15.0, hold: 17.8, span: 1.1 },
    tree:   { hold: 19.2 }
  };
  var INT_ORDER = ['galaxy', 'heart', 'wreath', 'tree'];

  /* 全屏"碎片"锚点：爱心炸开后的那一小段，粒子正好铺满画面，
     换形态时先滑到这里，再往目标形态汇聚，观感就是粒子在变形、重组，而不是换页面 */
  var SCATTER_T = WR_T.boom + 0.42;

  function stepInter(now) {
    var dt = lastT ? Math.min((now - lastT) / 1000, 0.05) : 0.016;
    breathPh += dt;
    sprSpread += (sprTarget - sprSpread) * Math.min(1, dt * 5.0);
    if (Math.abs(sprTarget - sprSpread) < 0.002) sprSpread = sprTarget;
    if (seekA !== null) {
      seekP += dt / seekDur;
      var u = seekP > 1 ? 1 : seekP;
      var e = u * u * (3 - 2 * u);
      intT = seekA + (seekB - seekA) * e;
      if (u >= 1) { intT = seekB; seekA = null; }
      return;
    }
    if (intMode === 'scatter') {
      /* 散开之后让碎片继续往外飘，不要定格成一张静止的图 */
      intT += dt * 0.5;
      if (intT > SCATTER_T + 1.5) intT = SCATTER_T + 1.5;
      return;
    }
    if (intMode === 'boom') {           /* 爱心散开：原片炸开后让碎片继续飞，停在汇聚之前 */
      intT += dt * 0.30;
      if (intT > WR_T.boom + 0.52) intT = WR_T.boom + 0.52;
      return;
    }
    if (intMode === 'burst') {          /* 星海散开：粒子一圈圈向外飞 */
      if (galBurst < 1.5) galBurst += dt * 0.85;
      return;
    }
    if (intMode === 'fall') {           /* 花环散开：原片的花环散落，时间照常走 */
      intT += dt * 0.85;
      if (intT > WR_T.soft + 3.6) intT = WR_T.soft + 3.6;
      return;
    }
    if (intShape === 'tree') return;
    if (intShape === 'galaxy') { intT = 5.20; return; }                 /* 粒子自己一直在转 */
    if (intShape === 'heart') {                                          /* 心跳一个周期一个周期地走 */
      intT = 10.62 + (breathPh % 1.62);
      return;
    }
    if (intShape === 'wreath') { intT = 17.75 + Math.sin(breathPh * 0.8) * 0.03; return; }
  }
  function interSeek(to, dur) { seekA = intT; seekB = to; seekP = 0; seekDur = Math.max(0.2, dur || 1.2); }

  /* 每个形态在"重画/重新汇聚"前的复位：花环要把下落状态清掉，才能重新生长 */
  function resetShape(name) {
    if (name === 'wreath') {
      fallOn = false;
      fallParts.length = 0;
      fallTitleParts.length = 0;
      titleHidden = false;
      wWishDone = false;
      wWishUntil = 0;
      wPulses.length = 0;
      wBellAmp = 0;
      wreathRot = 0;
      buildWreath();
    }
  }

  function stageFade(on, dur) {
    var st = document.getElementById('stage');
    if (!st) return;
    st.style.transition = 'opacity ' + (dur || 0.9) + 's ease';
    st.style.opacity = on ? '1' : '0';
  }
  function ensureDemo(cb) {
    if (DEMO_IF) {
      if (DEMO_READY) { cb(); return; }
      DEMO_IF.addEventListener('load', function () { cb(); }, { once: true });
      return;
    }
    DEMO_IF = document.createElement('iframe');
    DEMO_IF.id = 'demoLayer';
    DEMO_IF.src = 'demo-tree/index.html';
    DEMO_IF.setAttribute('scrolling', 'no');
    DEMO_IF.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;border:0;' +
      'z-index:1;pointer-events:none;background:transparent;opacity:0;display:block;mix-blend-mode:normal;';
    DEMO_IF.addEventListener('load', function () {
      DEMO_READY = true;
      DEMO_SHOWN = true;
      pushThemeToDemo();
      setTimeout(pushThemeToDemo, 600);
      setTimeout(function () { pushYawToDemo(true); }, 900);
      cb();
    });
    document.body.appendChild(DEMO_IF);
    pushThemeToDemo();
  }

  function demoFade(on, dur) {
    if (!DEMO_IF) return;
    DEMO_IF.style.display = 'block';
    DEMO_IF.style.transition = 'opacity ' + (dur || 0.9) + 's ease';
    DEMO_IF.style.opacity = on ? '1' : '0';
    if (on) DEMO_IF.style.mixBlendMode = 'normal';
    else {
      var dl = dur || 0.9;
      setTimeout(function () {
        if (DEMO_IF && DEMO_IF.style.opacity === '0') DEMO_IF.style.display = 'none';
      }, dl * 1000 + 120);
    }
  }

  function interEnter() {
    if (interOn) return;
    interOn = true;
    intShape = 'tree';
    intT = INT.tree.hold;
    intMode = 'hold';
    ensureDemo(function () {
      var t0 = performance.now();
      (function waitTree() {
        if (fwTreeG > 0.96 || performance.now() - t0 > 22000) { demoFade(true, 0.9); return; }
        setTimeout(waitTree, 150);
      })();
    });
    stageFade(true, 0.01);
    var cb = document.getElementById('codebar');
    if (cb) { cb.style.transition = 'opacity .9s ease'; cb.style.opacity = '0'; }
    var stg = document.getElementById('stage');
    if (stg) stg.style.pointerEvents = 'auto';
  }

  /* 每个形态的"入场"：都是粒子自己长出来，不是换一张图
       · 星海：粒子从中心一圈圈铺开
       · 爱心：星海卷成心形（就是原片那段 morph）
       · 花环：碎片散落后聚成花环，再点亮
       fast=true 是"聚拢"，同一套路径跑快一点 */
  function shapeEntrance(name, fast) {
    intMode = 'hold';
    sprTarget = 0; sprSpread = 0;
    if (fallOn) { fallOn = false; fallParts.length = 0; fallTitleParts.length = 0; }
    titleHidden = false;
    if (name !== 'tree' && DEMO_IF) demoFade(false, 0.28);
    breathPh = 0;
    galBurst = 0;
    if (name === 'galaxy') {
      intShape = 'galaxy';
      seekA = null;
      interSeek(5.20, fast ? 0.7 : 1.05);
      return;
    }
    if (name === 'heart') {
      intShape = 'heart';
      seekA = null;
      interSeek(10.62, fast ? 0.7 : 1.05);
      return;
    }
    if (name === 'wreath') {
      resetShape('wreath');
      intShape = 'wreath';
      seekA = null;
      interSeek(17.75, fast ? 0.9 : 1.3);
      return;
    }
  }

  /* 换形态：粒子先炸散成满天碎片，再从碎片里汇成新的形态；
     去圣诞树时碎片散开的同时那棵树从碎片里浮出来，离开树时碎片先盖住树的消失。 */
  function applyShape(name) {
    if (!INT[name] || name === intShape) return;
    var fromTree = intShape === 'tree';

    if (name === 'tree') {
      intMode = 'scatter';
      breathPh = 0;
      intT = SCATTER_T - 0.5;
      seekA = null;
      interSeek(SCATTER_T, 0.42);
      demoFade(true, 0.95);
      stageFade(true, 0.01);
      setTimeout(function () { stageFade(false, 0.5); }, 520);
      setTimeout(function () {
        intShape = 'tree';
        intT = INT.tree.hold;
        intMode = 'hold';
        seekA = null;
        stageFade(true, 0.12);
      }, 1120);
      return;
    }

    if (fromTree) {
      stageFade(false, 0.02);
      demoFade(false, 0.5);
      setTimeout(function () { stageFade(true, 0.3); }, 70);
    }
    shapeEntrance(name, false);
  }
  function nextShape() {
    var i = INT_ORDER.indexOf(intShape);
    applyShape(INT_ORDER[(i + 1) % INT_ORDER.length]);
  }
  /* 散开：用原片自己的散开动作 —— 爱心炸开、花环散落、星海一圈圈向外飞 */
  function interScatter() {
    if (intShape === 'tree') {
      /* 三维树没法真的拆成粒子，就让它化掉、粒子从它身上炸开 */
      demoFade(false, 0.42);
      stageFade(true, 0.15);
      intMode = 'scatter';
      intT = SCATTER_T - 0.55;
      seekA = null;
      interSeek(SCATTER_T, 0.42);
      return;
    }
    if (intShape === 'galaxy' || intShape === 'heart') {
      galBurst = 0; seekA = null; intMode = 'hold'; sprTarget = 1;
      return;
    }
    if (intShape === 'wreath') {
      /* 原片的花环散落：直接进到散落那一刻，粒子就往下掉 */
      seekA = null;
      intT = WR_T.soft + 0.02;
      if (!fallOn) startFall();
      intMode = 'fall';
      return;
    }
  }
  /* 聚拢：把散开的粒子收回形状上 */
  function interGather() {
    if (intShape === 'tree') {
      demoFade(true, 0.75);
      setTimeout(function () { if (intShape === 'tree') intMode = 'hold'; }, 240);
      return;
    }
    if (intShape === 'galaxy' || intShape === 'heart') { intMode = 'hold'; galBurst = 0; sprTarget = 0; return; }
    if (intShape === 'wreath' && intMode === 'fall') { shapeEntrance('wreath', true); return; }
    shapeEntrance(intShape, true);
  }
  /* 重绘：把"从无到有"的生长过程重走一遍（慢，带过程） */
  function interRedraw() {
    if (intShape === 'tree') { redrawTree(); return; }
    sprTarget = 0; sprSpread = 0;
    resetShape(intShape);
    intMode = 'hold';
    intT = 0.12;
    seekA = null;
    interSeek(INT[intShape].hold, intShape === 'wreath' ? 3.0 : 2.6);
  }
  /* 圣诞树的重绘 = 让三维树重新长一遍 */
  function redrawTree() {
    if (!DEMO_IF) { ensureDemo(function () { demoFade(true, 0.6); }); return; }
    demoFade(false, 0.25);
    setTimeout(function () {
      if (!DEMO_IF) return;
      var done = function () {
        DEMO_IF.removeEventListener('load', done);
        pushThemeToDemo();
        setTimeout(pushThemeToDemo, 700);
        demoFade(true, 0.7);
        pushYawToDemo(true);
      };
      DEMO_IF.addEventListener('load', done);
      DEMO_IF.src = 'demo-tree/index.html?r=' + Date.now();
    }, 180);
  }
  function interLight() {
    if (intShape !== 'wreath') return;
    wreathPulse(2.2, -1);
    wBellAmp = 1.6;
    for (var wi = 0; wi < 3; wi++) wPulses.push({ a: -Math.PI / 2 + wi * 0.5, t: -wi * 0.16, sp: 3.3, pow: 1.5 });
  }
  function interSnow(mul) { snowMul = mul; }
  function interSetTheme(i) {
    themeIdx = ((i % PALETTES.length) + PALETTES.length) % PALETTES.length;
    applyTheme();
    pushThemeToDemo();
    if (btn) btn.textContent = '配色 · ' + P().name;
  }
  function interTheme() { interSetTheme(themeIdx + 1); }

  window.__xmas = {
    enter: interEnter,
    shape: function (n) { if (INT[n]) applyShape(n); },
    nextShape: nextShape,
    scatter: interScatter,
    gather: interGather,
    redraw: interRedraw,
    light: interLight,
    snow: interSnow,
    theme: interTheme,
    setTheme: interSetTheme,
    rotate: function (d) { yaw += d; },
    state: function () { return { on: interOn, shape: intShape, t: intT, theme: themeIdx, snow: snowMul }; }
  };

  window.addEventListener('resize', resize);
  var tp = (location.search.match(/[?&]theme=(\d)/) || [])[1];
  var yp = (location.search.match(/[?&]yaw=(-?[\d.]+)/) || [])[1];
  if (yp) yaw = parseFloat(yp);
  if (tp) themeIdx = Math.min(PALETTES.length - 1, parseInt(tp, 10));
  resize();
  if (tp && btn) btn.textContent = '配色 · ' + P().name;

  /* 调试后门：?ff=秒 —— 快进模拟，便于截静止帧 */
  var ff = (location.search.match(/[?&](?:ff|t)=([\d.]+)/) || [])[1];
  if (ff) {
    tOff = parseFloat(ff);
    if (/[?&]t=/.test(location.search)) freezeT = tOff;
    revealT = tOff;
    var steps = Math.round(tOff / 0.016);
    for (var k = 0; k < steps; k++) {
      var tk = k * 0.016;
      var mk = 1 - smooth(Math.max(0, Math.min(1, (tk - 5.6) / 0.45)));
      spinPhase += 0.016 * 0.95 * mk;
      if (gatherPhase < 1) gatherPhase = Math.min(1, gatherPhase + 0.016 / 2.6);
      for (var q = 0; q < particles.length; q++) {
        var pp = particles[q];
        if (tk < pp.delay) continue;
        pp.radius += pp.outwardSpeed * 0.016 * mk;
        if (pp.converge < 1) pp.converge = Math.min(1, pp.converge + 0.016 * mk * pp.convergeSpeed);
        if (pp.radius > 1.35) pp.radius = 0.02;
      }
    }
  }

  if (tOff > HEART.morphStart + HEART.morphSpan) { pitch = 0.10; }

  if (window.Tree5) Tree5.init();
  requestAnimationFrame(frame);
})();
