(function () {
  'use strict';

  if (window.__vgProtectedLoader) return;
  window.__vgProtectedLoader = 1;

  var API_GATEWAY = 'https://script.google.com/macros/s/AKfycbyMnuyWmRnZz8M-ip5PMwvtkS3l11JjQppbeFuTj-KdZ4RSSRxN-BCZMiQna55DwzzGNg/exec';

  var K_LIC = 'vg_lic_v4';
  var K_ENC = 'vg_blob_enc_v4';
  var K_TS  = 'vg_blob_ts_v4';
  var K_DEV = 'vg_dev_v4';
  var K_POSTBAD = 'vg_post_bad_v4';
  var K_EXP = 'vg_exp_v4';

  var TTL_MS = 24 * 60 * 60 * 1000;
  var REQ_TIMEOUT = 8000;

  var isMatchPage = /\/jogo|game\.html/.test(location.pathname);

  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function clearSession() { del(K_LIC); del(K_ENC); del(K_TS); del(K_EXP); }

  function cacheFresh() {
    var ts = parseInt(get(K_TS), 10) || 0;
    return ts > 0 && (Date.now() - ts) < TTL_MS;
  }

  function parseExpLabel(label) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(String(label || ''));
    if (!m) return 0;
    var t = Date.parse(m[3] + '-' + m[2] + '-' + m[1] + 'T' + m[4] + ':' + m[5] + ':00+07:00');
    return isNaN(t) ? 0 : t;
  }

  function notExpired() {
    var e = parseInt(get(K_EXP), 10) || 0;
    return e === 0 || Date.now() < e;
  }

  function hashHex(raw) {
    var h1 = 0x811c9dc5, h2 = 0x01000193, h3 = 0x9e3779b9, h4 = 0x85ebca6b;
    for (var i = 0; i < raw.length; i++) {
      var ch = raw.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 0x01000193);
      h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
      h3 = Math.imul(h3 ^ (ch * 3), 0xc2b2ae35);
      h4 = Math.imul(h4 ^ (ch ^ i), 0x27d4eb2f);
    }
    return (h1 >>> 0).toString(16).padStart(8, '0') +
           (h2 >>> 0).toString(16).padStart(8, '0') +
           (h3 >>> 0).toString(16).padStart(8, '0') +
           (h4 >>> 0).toString(16).padStart(8, '0');
  }

  function fingerprint() {
    var sig = [
      navigator.platform || '',
      navigator.hardwareConcurrency || 0,
      navigator.deviceMemory || 0,
      screen.width + 'x' + screen.height,
      screen.colorDepth || 0,
      window.devicePixelRatio || 1,
      (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })(),
      navigator.language || ''
    ];
    try {
      var c1 = document.createElement('canvas');
      var gl = c1.getContext('webgl') || c1.getContext('experimental-webgl');
      if (gl) {
        var dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          sig.push(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL));
          sig.push(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
        }
      }
    } catch (e) {}
    try {
      var c2 = document.createElement('canvas');
      c2.width = 220; c2.height = 40;
      var ctx = c2.getContext('2d');
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillStyle = '#f60';
      ctx.fillRect(10, 2, 60, 18);
      ctx.fillStyle = '#069';
      ctx.fillText('Vanguard_FP_Lock', 4, 14);
      sig.push(c2.toDataURL().slice(-64));
    } catch (e) {}

    return 'fp_' + hashHex(sig.join('|'));
  }

  function getDeviceId() {
    try {
      if (window.PBAndroid && PBAndroid.getHwid) {
        var h = String(PBAndroid.getHwid() || '');
        if (h && h !== 'ANDROID_UNKNOWN' && h.length >= 8) {
          var id = 'fp_' + hashHex(h).slice(0, 24);
          set(K_DEV, id);
          return id;
        }
      }
    } catch (e) {}

    var saved = get(K_DEV);
    if (saved && saved.length >= 8) return saved;

    if (isMatchPage) return '';

    var fp = fingerprint().slice(0, 27);
    set(K_DEV, fp);
    return fp;
  }

  var DEVICE_ID = getDeviceId();

  if (!DEVICE_ID) {
    clearSession();
    try { location.replace('/'); } catch (e) {}
    return;
  }

  function decryptPayload(b64, pass) {
    if (!b64 || !pass || !pass.length) return '';
    try {
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      var key = new TextEncoder().encode(pass);
      if (!key.length) return '';
      for (var i = 0; i < bin.length; i++) {
        bytes[i] = (bin.charCodeAt(i) ^ key[i % key.length]) & 0xff;
      }
      return new TextDecoder('utf-8').decode(bytes);
    } catch (e) {
      return '';
    }
  }

  function execDecrypted(code) {
    if (!code || code.length < 100 || window.__pb) return false;
    try {
      (new Function(code))();
      return true;
    } catch (e) {
      try {
        var sc = document.createElement('script');
        sc.textContent = code;
        (document.head || document.documentElement).appendChild(sc);
        return true;
      } catch (e2) {
        return false;
      }
    }
  }

  function parseResponse(text) {
    try {
      var o = JSON.parse(text);
      return (o && typeof o === 'object') ? o : null;
    } catch (e) {
      return null;
    }
  }

  function request(params, cb) {
    var done = false;
    function finish(ok, obj) { if (done) return; done = true; cb(ok, obj); }

    function legacyGet() {
      var x = new XMLHttpRequest();
      x.open('GET', API_GATEWAY +
        '?key=' + encodeURIComponent(params.key) +
        '&deviceId=' + encodeURIComponent(params.deviceId) +
        '&t=' + Date.now(), true);
      x.timeout = REQ_TIMEOUT;
      x.onload = function () {
        var o = x.status === 200 ? parseResponse(x.responseText) : null;
        finish(!!o, o);
      };
      x.onerror = function () { finish(false, null); };
      x.ontimeout = function () { finish(false, null); };
      x.send();
    }

    if (get(K_POSTBAD) === '1') { legacyGet(); return; }

    var r = new XMLHttpRequest();
    r.open('POST', API_GATEWAY, true);
    r.timeout = REQ_TIMEOUT;
    r.setRequestHeader('Content-Type', 'application/json');
    r.onload = function () {
      var o = r.status === 200 ? parseResponse(r.responseText) : null;
      if (o) { finish(true, o); return; }
      set(K_POSTBAD, '1');
      legacyGet();
    };
    r.onerror = function () { legacyGet(); };
    r.ontimeout = function () { legacyGet(); };
    r.send(JSON.stringify(params));
  }

  function verify(keyVal, onOk, onFail, silent) {
    var key = String(keyVal || '').trim().toUpperCase();
    if (!key) { if (onFail) onFail('Masukkan License Key.'); return; }

    request({ key: key, deviceId: DEVICE_ID, t: Date.now() }, function (ok, res) {
      if (!ok) {
        if (silent) return;
        if (onFail) onFail('Gagal terhubung ke server.');
        return;
      }

      if (res && res.ok && res.payload) {
        var pass = key + ':' + DEVICE_ID + ':VG2026_SEC';
        var code = decryptPayload(res.payload, pass);
        if (!code || code.length < 100) {
          if (!silent && onFail) onFail('Gagal mendekripsi payload.');
          return;
        }
        set(K_LIC, key);
        set(K_ENC, res.payload);
        set(K_TS, String(Date.now()));

        var expMs = parseInt(res.expMs, 10) || parseExpLabel(res.exp) || 0;
        if (expMs > 0 && Date.now() > expMs) {
          clearSession();
          if (isMatchPage) { try { location.replace('/'); } catch (e) {} return; }
          if (onFail) onFail('Key sudah kedaluwarsa.');
          return;
        }
        set(K_EXP, String(expMs));

        if (onOk) onOk();
        execDecrypted(code);
        return;
      }

      clearSession();
      if (isMatchPage) { try { location.replace('/'); } catch (e) {} return; }
      if (silent) { try { location.replace('/'); } catch (e) {} return; }
      if (onFail) onFail((res && res.msg) || 'Key ditolak.');
    });
  }

  function openGate(errText) {
    if (isMatchPage) { try { location.replace('/'); } catch (e) {} return; }

    var host = document.body || document.documentElement;
    if (!host) return setTimeout(function () { openGate(errText); }, 50);
    if (document.getElementById('vg-sec-gate')) return;

    var box = document.createElement('div');
    box.id = 'vg-sec-gate';
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(4,8,15,0.92);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;font-family:"Segoe UI",Roboto,sans-serif;color:#e2e8f0;';
    box.innerHTML =
      '<div style="width:295px;background:rgba(9,14,23,0.98);border:1px solid rgba(34,211,238,0.45);border-radius:14px;padding:18px;box-shadow:0 16px 40px rgba(0,0,0,0.85);text-align:center;">' +
        '<div style="font-size:13px;font-weight:800;color:#67e8f9;letter-spacing:.6px;margin-bottom:3px;">VANGUARD ELITE</div>' +
        '<div style="font-size:9px;color:#64748b;margin-bottom:10px;font-family:monospace;">' + DEVICE_ID + '</div>' +
        '<input id="vg-in" type="text" placeholder="Masukkan License Key..." style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid rgba(6,182,212,0.4);background:rgba(15,23,42,0.9);color:#fff;font-size:11px;font-weight:700;text-align:center;outline:none;margin-bottom:8px;" />' +
        '<div id="vg-msg" style="font-size:10px;color:#fb7185;min-height:14px;margin-bottom:8px;">' + (errText || '') + '</div>' +
        '<button id="vg-btn" style="width:100%;padding:8px;border:none;border-radius:8px;cursor:pointer;background:linear-gradient(135deg,#0891b2,#10b981);color:#fff;font-size:11px;font-weight:800;letter-spacing:.5px;">VERIFIKASI & MASUK</button>' +
      '</div>';
    host.appendChild(box);

    var inp = document.getElementById('vg-in');
    var msg = document.getElementById('vg-msg');
    var btn = document.getElementById('vg-btn');

    btn.onclick = function () {
      btn.disabled = true;
      btn.textContent = 'MEMERIKSA...';
      msg.style.color = '#38bdf8';
      msg.textContent = 'Memvalidasi lisensi...';

      verify(inp.value, function () {
        msg.style.color = '#10b981';
        msg.textContent = 'Berhasil!';
        setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 200);
      }, function (err) {
        btn.disabled = false;
        btn.textContent = 'VERIFIKASI & MASUK';
        msg.style.color = '#fb7185';
        msg.textContent = err;
      }, false);
    };
  }

  var savedKey = get(K_LIC);
  var cachedEnc = get(K_ENC);

  if (isMatchPage) {
    if (savedKey && cachedEnc && cacheFresh() && notExpired()) {
      var passM = savedKey + ':' + DEVICE_ID + ':VG2026_SEC';
      if (execDecrypted(decryptPayload(cachedEnc, passM))) {
        setTimeout(function () {
          verify(savedKey, null, function () { clearSession(); try { location.replace('/'); } catch (e) {} }, true);
        }, 3000);
        setInterval(function () {
          if (!notExpired()) {
            clearSession();
            try { location.replace('/'); } catch (e) {}
          }
        }, 60000);
        return;
      }
    }
    clearSession();
    try { location.replace('/'); } catch (e) {}
    return;
  }

  if (savedKey) {
    var fresh = cachedEnc && cacheFresh() && notExpired();
    if (fresh) {
      var passL = savedKey + ':' + DEVICE_ID + ':VG2026_SEC';
      execDecrypted(decryptPayload(cachedEnc, passL));
    }
    verify(savedKey, null, function (err) { clearSession(); openGate(err); }, fresh);
  } else {
    openGate('');
  }
})();

/* ===== VANGUARD BLOCK-KILLER ===== */

(function () {
  'use strict';
  if (window.__pbBlock) return;
  window.__pbBlock = true;
  var RE = /(Aplikasi tidak valid|tidak resmi|n\u00e3o oficial|nao oficial|inoficial|unofficial|not official|resmi\s*\(download|Main pakai aplikasi|use the official app|official app|baixe.*pbmobile\.app)/i;
  var BLOCK = 'Aplikasi ini versi mod. Pakai aplikasi resmi (download di pbmobile.app) atau lewat browser Chrome.';

  function scan(node) {
    try {
      if (!node) return;
      var txt = '';
      if (node.nodeType === 3) txt = node.nodeValue || '';
      else if (node.nodeType === 1) txt = node.innerText || node.textContent || '';
      if (!txt || !RE.test(txt)) return;
      var target = node.nodeType === 3 ? node.parentNode : node;
      if (!target || target.__pbCleared) return;
      target.__pbCleared = true;
      target.style.display = 'flex';
      target.style.alignItems = 'center';
      target.style.justifyContent = 'center';
      target.style.textAlign = 'center';
      target.innerHTML = '<div style="font:600 13px system-ui,sans-serif;color:#e8eef7;max-width:80vw;line-height:1.5">' + BLOCK + '</div>';
      var dlg = document.querySelector('[role="dialog"], .modal, .dialog, .swal2-container, .sweet-alert');
      if (dlg) { dlg.style.filter = 'none'; dlg.style.pointerEvents = 'none'; }
      try { console.log('[pbBlock] neutralized: ' + txt.slice(0, 100)); } catch (e) {}
    } catch (e) {}
  }
  function sweep() {
    try {
      var all = document.querySelectorAll('div, p, span, h1, h2, h3, h4, section, article, label, li');
      for (var i = 0; i < all.length; i++) scan(all[i]);
    } catch (e) {}
  }
  function start() {
    sweep();
    try {
      var mo = new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          var n = list[i];
          if (n.type === 'childList') { for (var j = 0; j < n.addedNodes.length; j++) scan(n.addedNodes[j]); }
          else if (n.type === 'characterData') scan(n.target);
        }
      });
      mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
    setInterval(sweep, 1200);
    try { setInterval(function () { document.documentElement.style.filter = 'none'; }, 800); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
