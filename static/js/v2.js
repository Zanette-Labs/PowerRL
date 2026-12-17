/* PowerRL project page, second version (v2.html): math, copy buttons and the interactive preference panels. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  try {
    if (window.renderMathInElement) {
      window.renderMathInElement(document.body, {
        delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false });
    }
  } catch (e) { /* math stays as source */ }
  document.querySelectorAll('.copy').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = $(btn.dataset.copy).innerText;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1500); }, function () {});
      }
    });
  });

  // ================================================================ preference panels
  var root = $('pref-demo'); if (!root) return;
  var SCEN = { short: [0.3, 0.9], correct: [0.9, 0.3], equal: [0.6, 0.6] }, LO = 0.005, HI = 0.995;
  var S = { lam: 0.5, r: 0.5,                                              // r is fixed
            p: SCEN.short.slice() };
  var BLUE = '#2a6fbb', RED = '#b8472a', TB = [221, 232, 245], TR = [244, 225, 216], T0 = [240, 239, 236], NAMES = ['correctness', 'brevity'];
  function value(m, p) { return m === 'rloo' ? 1 : m === 'gdpo' ? 1 / Math.sqrt(p * (1 - p)) : Math.pow(p, S.r - 1); }
  function pref(m, a, b) { return S.lam * value(m, a) - (1 - S.lam) * value(m, b); }          // > 0 favours correctness, < 0 brevity
  var clamp = function (v) { return Math.min(HI, Math.max(LO, v)); };

  function arrow(ctx, x0, y0, x1, y1, w, color, halo) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy); if (n < 2) return; dx /= n; dy /= n;
    var h = Math.min(n * 0.6, 3.5 + w * 2.3), half = h * 0.5, bx = x1 - dx * h, by = y1 - dy * h;
    for (var k = halo ? 0 : 1; k < 2; k++) {
      ctx.strokeStyle = ctx.fillStyle = k ? color : '#fff'; ctx.lineWidth = w + (k ? 0 : 3); ctx.lineJoin = 'miter';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(bx + dx, by + dy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(bx - dy * half, by + dx * half); ctx.lineTo(bx + dy * half, by - dx * half); ctx.closePath();
      if (!k) { ctx.lineWidth = 3; ctx.stroke(); } ctx.fill();
    }
  }
  function balanceLines(m) {
    var a = S.lam, b = 1 - S.lam, out = [], i, t, s;
    if (m === 'power') { var br = Math.pow(a / b, 1 / (1 - S.r)); return [[[0, 0], [Math.min(1, br), Math.min(1, 1 / br)]]]; }
    if (m === 'gdpo') {
      if (Math.abs(a - b) < 1e-9) return [[[0, 0], [1, 1]], [[0, 1], [1, 0]]];
      var k = a > b ? b * b / (a * a) : a * a / (b * b), up = [], lo = [];
      for (i = 0; i <= 160; i++) { t = i / 160; s = Math.sqrt(Math.max(0, 1 - 4 * k * t * (1 - t))); up.push(a > b ? [t, (1 + s) / 2] : [(1 + s) / 2, t]); lo.push(a > b ? [t, (1 - s) / 2] : [(1 - s) / 2, t]); }
      out.push(up, lo);
    }
    return out;
  }
  function Panel(f) {
    this.m = f.dataset.method; this.cv = f.querySelector('canvas'); this.ctx = this.cv.getContext('2d'); this.say = f.querySelector('.verdict');
    this.tint = document.createElement('canvas'); this.tint.width = this.tint.height = 160; this.key = '';
  }
  Panel.prototype.layout = function () {
    var w = this.cv.getBoundingClientRect().width || 280, d = window.devicePixelRatio || 1; this.w = w;
    this.cv.width = this.cv.height = Math.round(w * d); this.ctx.setTransform(d, 0, 0, d, 0, 0); this.small = w < 190;                  // phones: no tick labels, short axis names, fewer arrows
    this.b = this.small ? { x: 17, y: 5, s: w - 17 - 4 } : { x: 46, y: 14, s: w - 60 };
  };
  Panel.prototype.X = function (v) { return this.b.x + v * this.b.s; };
  Panel.prototype.Y = function (v) { return this.b.y + (1 - v) * this.b.s; };
  Panel.prototype.draw = function () {
    var c = this.ctx, b = this.b, me = this, i, j, N = 160, key = String(S.lam);
    if (key !== this.key) {
      this.key = key; var t = this.tint.getContext('2d'), im = t.createImageData(N, N);
      for (j = 0; j < N; j++) for (i = 0; i < N; i++) { var v = pref(this.m, (i + 0.5) / N, 1 - (j + 0.5) / N), q = Math.abs(v) < 1e-9 ? T0 : v > 0 ? TB : TR, o = 4 * (j * N + i); im.data[o] = q[0]; im.data[o + 1] = q[1]; im.data[o + 2] = q[2]; im.data[o + 3] = 255; }
      t.putImageData(im, 0, 0);
    }
    c.clearRect(0, 0, this.w, this.w); c.drawImage(this.tint, b.x, b.y, b.s, b.s);
    c.globalAlpha = 0.42;
    var K = this.small ? 4 : 5;
    for (i = 0; i < K; i++) for (j = 0; j < K; j++) {
      var x = (i + 0.5) / K, y = (j + 0.5) / K, g = pref(this.m, x, y), d = Math.sign(g); if (Math.abs(g) < 1e-9) continue;
      var h = Math.min(1.4, Math.max(0.5, Math.sqrt(Math.abs(g) / 0.35))) * (this.small ? 0.055 : 0.04);
      if (Math.sign(pref(this.m, clamp(x + d * h), clamp(y - d * h))) !== d || Math.sign(pref(this.m, clamp(x - d * h), clamp(y + d * h))) !== d) continue;
      arrow(c, this.X(x - d * h), this.Y(y + d * h), this.X(x + d * h), this.Y(y - d * h), this.small ? 1.1 : 1.6, d > 0 ? BLUE : RED);
    }
    c.globalAlpha = 1; c.strokeStyle = '#1a1a1a'; c.lineWidth = this.small ? 1.5 : 2;
    balanceLines(this.m).forEach(function (l) { c.beginPath(); l.forEach(function (q, n) { c[n ? 'lineTo' : 'moveTo'](me.X(q[0]), me.Y(q[1])); }); c.stroke(); });
    c.strokeStyle = '#3d3d44'; c.lineWidth = 1.2; c.strokeRect(b.x, b.y, b.s, b.s);
    if (!this.small) { c.fillStyle = '#48484d'; c.font = '11.5px -apple-system, "Segoe UI", sans-serif';
    [0, 0.5, 1].forEach(function (t) { var s = Math.round(100 * t) + (t === 1 ? '%' : ''); c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(s, me.X(t), b.y + b.s + 5); c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(s, b.x - 5, me.Y(t)); }); }
    c.font = '600 ' + (this.small ? 11 : 12.5) + 'px -apple-system, "Segoe UI", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillStyle = BLUE; c.fillText(this.small ? 'Correctness' : 'Correctness (p₁)', b.x + b.s / 2, b.y + b.s + (this.small ? 16 : 38));
    c.save(); c.translate(8, b.y + b.s / 2); c.rotate(-Math.PI / 2); c.textBaseline = 'middle'; c.fillStyle = RED; c.fillText(this.small ? 'Brevity' : 'Brevity (p₂)', 0, 0); c.restore();
    this.speak(pref(this.m, S.p[0], S.p[1]));
  };
  // the model and the arrow of its push are drawn on one transparent canvas above the three panels (class overlay), so that the
  // white margin of a panel does not cut the arrow when the model is close to an edge
  var top = document.createElement('canvas'), tctx = top.getContext('2d');
  top.className = 'overlay'; top.setAttribute('aria-hidden', 'true'); root.querySelector('.panels').appendChild(top);
  function layoutTop() {
    var q = top.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    top.width = Math.round(q.width * d); top.height = Math.round(q.height * d); tctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function drawTop() {
    var o = top.getBoundingClientRect(); tctx.clearRect(0, 0, o.width, o.height);
    panels.forEach(function (p) {
      var q = p.cv.getBoundingClientRect(), X = q.left - o.left + p.X(S.p[0]), Y = q.top - o.top + p.Y(S.p[1]), v = pref(p.m, S.p[0], S.p[1]);
      if (Math.abs(v) > 0.012) { var L = (p.small ? 21 : 30) * Math.min(1, 0.6 + Math.abs(v)), e = Math.sign(v) * L / Math.SQRT2; arrow(tctx, X, Y, X + e, Y + e, p.small ? 2.4 : 3.4, v > 0 ? BLUE : RED, true); }
      tctx.beginPath(); tctx.arc(X, Y, p.small ? 4.5 : 6, 0, 7); tctx.fillStyle = '#1a1a1a'; tctx.fill(); tctx.lineWidth = 2; tctx.strokeStyle = '#fff'; tctx.stroke();
    });
  }
  Panel.prototype.speak = function (v) {
    var k = v > 0 ? 0 : 1, gap = S.p[k] - S.p[1 - k];
    this.say.innerHTML = Math.abs(v) <= 0.012 ? '<b>No push either way</b>' :
      '<b class="' + (k ? 'to-b' : 'to-c') + '">Pushes toward ' + NAMES[k] + '</b>' + (Math.abs(gap) < 0.03 ? '' : gap > 0 ? ',<br>already ahead' : ',<br>which is behind');
  };
  var panels = Array.prototype.map.call(root.querySelectorAll('.panel'), function (f) { return new Panel(f); });
  var drawAll = function () { panels.forEach(function (p) { p.draw(); }); drawTop(); };
  var chips = root.querySelectorAll('[data-scenario]');
  function mark(k) { chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.scenario === k)); }); }
  chips.forEach(function (b) { b.addEventListener('click', function () { S.p = SCEN[b.dataset.scenario].slice(); mark(b.dataset.scenario); drawAll(); }); });
  function labels() { $('w-out').textContent = 'correctness ' + S.lam.toFixed(2) + ', brevity ' + (1 - S.lam).toFixed(2); }
  $('w-brev').addEventListener('input', function (e) { S.lam = 1 - Number(e.target.value); labels(); drawAll(); });
  panels.forEach(function (p) {
    function at(ev) { var q = p.cv.getBoundingClientRect(); S.p = [clamp((ev.clientX - q.left - p.b.x) / p.b.s), clamp(1 - (ev.clientY - q.top - p.b.y) / p.b.s)]; mark(''); drawAll(); }
    p.cv.addEventListener('pointerdown', function (ev) { at(ev); try { p.cv.setPointerCapture(ev.pointerId); } catch (e) { /* not captured */ } });
    p.cv.addEventListener('pointermove', function (ev) { if (ev.buttons) at(ev); });
    p.cv.addEventListener('keydown', function (ev) {
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key]; if (!d) return;
      ev.preventDefault(); S.p = [clamp(S.p[0] + 0.02 * d[0]), clamp(S.p[1] + 0.02 * d[1])]; mark(''); drawAll();
    });
  });
  function layout() { panels.forEach(function (p) { p.layout(); }); layoutTop(); drawAll(); }
  if (window.ResizeObserver) new ResizeObserver(layout).observe(root); window.addEventListener('resize', layout);
  labels(); layout(); mark('short');
})();
