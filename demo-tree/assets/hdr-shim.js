/* 让 file:// 环境下也能读到 hdri/night.hdr：用内联 base64 冒充该请求 */
(function () {
  function bytesOf(b64) {
    var bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
    for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }
  function isHdr(u) { return /hdri\/night\.hdr/i.test(u || ''); }
  function b64Of() { return window.__HDR_B64 || ''; }

  var of = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (isHdr(url) && b64Of()) {
      var buf = bytesOf(b64Of());
      return Promise.resolve(new Response(buf, {
        status: 200,
        headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(buf.length) }
      }));
    }
    return of.apply(this, arguments);
  };

  var open = XMLHttpRequest.prototype.open;
  var send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) {
    this.__hdrUrl = u;
    if (isHdr(u) && b64Of()) { this.__hdrFake = true; return; }
    return open.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    if (!this.__hdrFake) return send.apply(this, arguments);
    var xhr = this, buf = bytesOf(b64Of());
    setTimeout(function () {
      try {
        Object.defineProperty(xhr, 'response', { value: buf.buffer, configurable: true });
        Object.defineProperty(xhr, 'status', { value: 200, configurable: true });
        Object.defineProperty(xhr, 'readyState', { value: 4, configurable: true });
        Object.defineProperty(xhr, 'responseURL', { value: xhr.__hdrUrl, configurable: true });
        if (xhr.onreadystatechange) xhr.onreadystatechange();
        if (xhr.onprogress) xhr.onprogress({ lengthComputable: true, loaded: buf.length, total: buf.length });
        if (xhr.onload) xhr.onload();
        if (xhr.onloadend) xhr.onloadend();
      } catch (e) {}
    }, 0);
  };
})();
