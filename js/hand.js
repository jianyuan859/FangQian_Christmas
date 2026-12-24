/* ==========================================================================
   手势交互层（独立模块，可整块摘除）
   --------------------------------------------------------------------------
   右上角一块小面板：摄像头预览 + AI 状态 + 四个手势说明 + 开关按钮；
   左上角一个「净化」按钮：一键把所有控件收起来，只留画面。
   手势动作只通过消息 / window.__xmas 接口下发，不碰主时间轴。
   ========================================================================== */
(function () {
  'use strict';
  if (window.__handGestureOn) return;
  window.__handGestureOn = true;

  /* ---------- 路径 ---------- */
  var HERE = (function () {
    var s = document.currentScript;
    if (!s) {
      var all = document.getElementsByTagName('script');
      for (var i = all.length - 1; i >= 0; i--) if (/hand\.js/.test(all[i].src)) { s = all[i]; break; }
    }
    try { return new URL('../', s.src).href; } catch (e) { return location.href.replace(/[^/]*$/, ''); }
  })();

  /* ---------- 手势表 ---------- */
  var KNOWN = ['Open_Palm', 'Closed_Fist', 'Victory', 'Thumb_Up', 'Pointing_Up', 'ILoveYou', 'Thumb_Down'];
  var ZH = { Open_Palm: '散开', Closed_Fist: '聚拢', Victory: '换配色', Thumb_Up: '重绘生长' };
  var ICON = { Open_Palm: '🖐', Closed_Fist: '✊', Victory: '✌️', Thumb_Up: '👍' };

  /* ---------- 右上角面板 ---------- */
  var panel = document.createElement('div');
  panel.id = 'hgPanel';
  panel.innerHTML =
    '<div class="hg-head">' +
      '<video id="hgVid" muted playsinline autoplay></video>' +
      '<div class="hg-hd"><i class="hg-dot"></i><span id="hgName">手势未开启</span></div>' +
      '<button id="hgOff" type="button" title="关闭摄像头">×</button>' +
    '</div>' +
    '<ul class="hg-list">' +
      '<li><span>🖐</span><b>张开手掌</b><em>粒子散开</em></li>' +
      '<li><span>✊</span><b>握拳</b><em>聚成圣诞树</em></li>' +
      '<li><span>✌️</span><b>剪刀手</b><em>换一套配色</em></li>' +
      '<li><span>👍</span><b>竖大拇指</b><em>重新生长一遍</em></li>' +
    '</ul>' +
    '<button id="hgOn" type="button">开启摄像头</button>' +
    '<p class="hg-msg" id="hgMsg"></p>';
  document.body.appendChild(panel);

  /* 关掉手势之后，右上角留一个小胶囊重新打开 */
  var opener = document.createElement('button');
  opener.id = 'hgOpen';
  opener.type = 'button';
  opener.innerHTML = '✋ 手势';
  opener.style.display = 'none';
  document.body.appendChild(opener);

  /* 左上角：净化 */
  var cleanBtn = document.createElement('button');
  cleanBtn.id = 'hgClean';
  cleanBtn.type = 'button';
  cleanBtn.textContent = '净化';
  document.body.appendChild(cleanBtn);

  /* 净化状态下的极淡恢复钮（只有它不被隐藏） */
  var restoreBtn = document.createElement('button');
  restoreBtn.id = 'hgRestore';
  restoreBtn.type = 'button';
  restoreBtn.textContent = '显示控件';
  document.body.appendChild(restoreBtn);

  var video = document.getElementById('hgVid');
  var nameEl = document.getElementById('hgName');
  var dotEl = panel.querySelector('.hg-dot');
  var msgEl = document.getElementById('hgMsg');
  var onBtn = document.getElementById('hgOn');
  var offBtn = document.getElementById('hgOff');
  var stream = null, recognizer = null, closed = false, starting = false, camOn = false;

  /* 手机：面板默认收起成右上角小胶囊，免得一大块盖住画面；点一下才展开 */
  var MOBILE = (function () {
    try { return matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) <= 560; }
    catch (e) { return innerWidth <= 720; }
  })();
  if (MOBILE) { panel.style.display = 'none'; opener.style.display = ''; }
  function setOnBtn(txt, disabled) {
    if (!onBtn) return;
    onBtn.textContent = txt;
    onBtn.disabled = !!disabled;
  }

  function setStatus(txt, kind) {
    if (nameEl) nameEl.textContent = txt;
    if (dotEl) dotEl.className = 'hg-dot' + (kind ? ' ' + kind : '');
  }
  function setMsg(txt) { if (msgEl) msgEl.textContent = txt || ''; }

  /* ---------- 对外动作 ---------- */
  function demoWin() {
    var f = document.getElementById('demoLayer');
    return f && f.contentWindow ? f.contentWindow : null;
  }
  function post(msg) {
    var w = demoWin();
    if (w) { try { w.postMessage(msg, '*'); } catch (e) {} }
  }
  function treeReady() { return window.__demoCovered === true; }

  var flashTimer = null, base = 'AI 就绪 · 请举手';
  function flash(text) {
    setStatus(text, 'act');
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { setStatus(base, 'ok'); }, 1600);
  }
  function ready() { base = 'AI 就绪 · 请举手'; if (!flashTimer) setStatus(base, 'ok'); }

  function fire(name) {
    if (name === 'Victory') {
      if (window.__xmas && window.__xmas.theme) window.__xmas.theme();
      flash('✌️ 换一套配色');
      return;
    }
    if (!treeReady()) { flash('等圣诞树出现后再用这个手势'); return; }
    if (name === 'Open_Palm') { post({ xmasBurst: 1 }); flash('🖐 粒子散开'); }
    else if (name === 'Closed_Fist') { post({ xmasGather: 1 }); flash('✊ 聚成圣诞树'); }
    else if (name === 'Thumb_Up') { post({ xmasRegrow: 1 }); flash('👍 重新生长'); }
  }

  /* ---------- 识别循环 ---------- */
  var stable = null, lastFire = 0, lastSeenAt = 0, cand = null, candN = 0;
  var lastTs = 0, lastVideoTime = -1;

  function handle(res, now) {
    var hasHand = !!(res.landmarks && res.landmarks.length && res.landmarks[0] && res.landmarks[0].length);
    var g = (res.gestures && res.gestures[0] && res.gestures[0][0]) ? res.gestures[0][0] : null;
    var name = g && KNOWN.indexOf(g.categoryName) >= 0 ? g.categoryName : null;
    var score = name ? g.score : 0;

    if (!hasHand) {
      if (now - lastSeenAt > 420) {
        stable = null; cand = null; candN = 0;
        if (!flashTimer) setStatus('AI 就绪 · 未检测到手', 'ok');
      }
      return;
    }
    lastSeenAt = now;

    if (name && score >= 0.5) {
      if (name === stable) {
        if (now - lastFire > 1900) { lastFire = now; fire(name); }
      } else if (score >= 0.8) {
        stable = name; cand = null; candN = 0; lastFire = now; fire(name);
      } else {
        if (cand === name) candN++; else { cand = name; candN = 1; }
        if (candN >= 2) { stable = name; cand = null; candN = 0; lastFire = now; fire(name); }
      }
    }
  }

  function loop() {
    if (closed) return;
    requestAnimationFrame(loop);
    if (!recognizer || !video || video.readyState < 2) return;
    var now = performance.now();
    if (now - lastTs < 28) return;
    if (video.currentTime === lastVideoTime) return;   /* 同一帧不重复推理 */
    lastTs = now; lastVideoTime = video.currentTime;
    try {
      handle(recognizer.recognizeForVideo(video, now), now);
    } catch (e) {}
  }

  /* 模型有 8MB 左右，直接交给 MediaPipe 去拉会长时间没有任何反馈，
     这里先自己下载一遍（能报进度），再喂一个 blob 地址给它 */
  function fetchModel(url, onPct) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.responseType = 'blob';
      xhr.onprogress = function (e) {
        if (onPct && e.lengthComputable && e.total) onPct(e.loaded / e.total);
      };
      xhr.onload = function () {
        if (xhr.status === 200 || xhr.status === 0) {
          try { resolve(URL.createObjectURL(xhr.response)); } catch (err) { reject(err); }
        } else { reject(new Error('模型下载失败 HTTP ' + xhr.status)); }
      };
      xhr.onerror = function () { reject(new Error('模型下载失败（网络）')); };
      xhr.send();
    });
  }

  function startRecognizer() {
    var modelUrl = HERE + 'mediapipe/gesture_recognizer.task';
    setStatus('正在下载模型… 0%', '');
    fetchModel(modelUrl, function (p) {
      setStatus('正在下载模型… ' + Math.round(p * 100) + '%', '');
    }).catch(function () {
      /* 预取失败就退回让 MediaPipe 自己取，不阻断流程 */
      return modelUrl;
    }).then(function (modelPath) {
      setStatus('正在编译 AI…', '');
      return import(HERE + 'mediapipe/vision_bundle.mjs').then(function (V) {
        return V.FilesetResolver.forVisionTasks(HERE + 'mediapipe/wasm').then(function (fileset) {
          function make(delegate) {
            return V.GestureRecognizer.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: modelPath, delegate: delegate },
              runningMode: 'VIDEO',
              numHands: 1
            });
          }
          /* 手机上 GPU 初始化常常要等很久甚至直接失败，直接用 CPU 更稳更快 */
          if (MOBILE) return make('CPU');
          return make('GPU').catch(function () { return make('CPU'); });
        });
      });
    }).then(function (rec) {
      if (closed) { try { rec.close(); } catch (e) {} return; }
      recognizer = rec;
      starting = false;
      camOn = true;
      setOnBtn('关闭摄像头', false);
      ready();
      loop();
    }).catch(function (e) {
      starting = false;
      camOn = false;
      setOnBtn('开启摄像头', false);
      setStatus('手势识别没启动起来', 'bad');
      setMsg((e && e.message ? e.message : '模型加载失败'));
      stopCam(true);
    });
  }

  function openCamera() {
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) return Promise.reject(new Error('当前环境不支持摄像头'));
    return md.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      audio: true
    }).then(function (s) {
      /* 麦克风只要权限，不占用设备 */
      s.getAudioTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      return s;
    });
  }

  function startCam() {
    if (starting || recognizer) return;
    starting = true;
    setOnBtn('正在开启…', true);
    setMsg('');
    setStatus('正在请求权限…', '');
    openCamera().then(function (s) {
      if (closed) { s.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); return; }
      stream = s;
      video.srcObject = s;
      video.play().catch(function () {});
      panel.classList.add('live');
      setStatus('正在加载 AI…', '');
      startRecognizer();
    }).catch(function (e) {
      starting = false;
      camOn = false;
      setOnBtn('开启摄像头', false);
      var n = e && e.name;
      setStatus('摄像头未开启', 'bad');
      setMsg(n === 'NotAllowedError' ? '摄像头权限被拒绝了，可点地址栏的相机图标重新允许。'
        : n === 'NotFoundError' ? '没有找到可用的摄像头。'
        : n === 'NotReadableError' ? '摄像头被其他程序占用了。'
        : '摄像头不可用：' + (e && e.message ? e.message : '未知原因'));
    });
  }

  function stopCam(silent) {
    closed = true;
    camOn = false;
    if (stream) { stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); stream = null; }
    if (recognizer) { try { recognizer.close(); } catch (e) {} recognizer = null; }
    video.srcObject = null;
    panel.classList.remove('live');
    setOnBtn('开启摄像头', false);
    if (!silent) {
      setStatus('手势未开启', '');
      setMsg('');
    }
  }

  /* ---------- 按钮 ---------- */
  onBtn.addEventListener('click', function () {
    if (camOn) { offCam(); return; }
    closed = false;
    startCam();
  });
  /* 关闭摄像头（面板留在原地，随时可以再打开） */
  function offCam() {
    stopCam(false);
  }
  offBtn.addEventListener('click', function () {
    offCam();
    panel.style.display = 'none';
    opener.style.display = '';
  });
  opener.addEventListener('click', function () {
    opener.style.display = 'none';
    panel.style.display = '';
    closed = false;
    /* 手机上先展开面板给人看说明，摄像头由面板里的按钮手动开；桌面上保持原来的一键直开 */
    if (!MOBILE) startCam();
  });

  /* ---------- 净化 ---------- */
  function setClean(on) {
    document.body.classList.toggle('ui-clean', on);
  }
  cleanBtn.addEventListener('click', function () { setClean(true); });
  restoreBtn.addEventListener('click', function () { setClean(false); });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setClean(false);
  });

  /* 调试/外部调用：window.__hand.fire('Open_Palm') */
  window.__hand = {
    fire: fire,
    status: function () { return { ready: !!recognizer, tree: treeReady(), clean: document.body.classList.contains('ui-clean') }; }
  };
})();
