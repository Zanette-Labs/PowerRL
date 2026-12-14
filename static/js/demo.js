/* PowerRL project page: the interactive gradient decomposition, the copy buttons and math rendering.
 *
 * Three panels in a row, one per method. For two objectives with success rates p1, p2 and weights lam1 = lam, lam2 = 1 - lam,
 *   g_i = lam_i * h'(p_i),   g+ = g1 + g2,   g- = g1 - g2,
 * with h'(p) = 1 for RLOO and GRPO, 1 / sqrt(p (1 - p)) for GDPO and p^(r - 1) for PowerRL, as in the paper. The gradient
 * (g1, g2) splits into the joint component g+/2 (1, 1) and the preference component g-/2 (1, -1).
 * Each panel is drawn in the style of the paper's figure of the preference component (Figure 3, preference_simple.pdf): a
 * blue tint and blue arrows where the preference component favors objective 1, red where it favors objective 2, grey where
 * it is zero everywhere, and a solid black line where it is zero. At the pointer, each panel shows the gradient as an arrow of
 * fixed length (only its angle changes), split as in the paper's decomposition figure (Figure 2, left): the joint component
 * in grey from the pointer, then the preference component, in the colour of the objective it favors, up to the tip of the
 * gradient. These arrows are small and carry no labels; the legend under the panels names them. They are drawn on one
 * transparent canvas laid over the three panels, so that nothing clips them at the edge of a panel. The pointer position is
 * shared by the three panels.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------- math and copy buttons
  try {                                    // without KaTeX (e.g. the CDN is unreachable) the formulas stay as source, the rest still runs
    if (window.renderMathInElement) {
      window.renderMathInElement(document.body, {
        delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }],
        throwOnError: false,
      });
    }
  } catch (e) { /* math stays as source */ }
  document.querySelectorAll('.copy').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = document.getElementById(btn.dataset.copy).innerText;
      var done = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () {});
      } else {
        var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { /* no clipboard */ }
        document.body.removeChild(ta);
      }
    });
  });

  var root = document.getElementById('demo-root');
  if (!root) return;

  // ---------------------------------------------------------------- state shared by the three panels
  var S = { lam: 0.5, r: 0.5, p1: 0.18, p2: 0.8 };
  var SQ2 = Math.SQRT2, MINUS = '−';
  var C_TOTAL = '#1a1a1a', C_JOINT = '#6b6a66';                           // gradient, joint component (as in the paper's Figure 2)
  var TO_P1 = '#2a6fbb', TO_P2 = '#b8472a';                                // the preference component favors objective 1, objective 2
  var TINT_P1 = [221, 232, 245], TINT_P2 = [244, 225, 216], TINT_ZERO = [240, 239, 236];   // #dde8f5, #f4e1d8, #f0efec

  function hprime(method, p) {
    if (method === 'rloo') return 1;
    if (method === 'gdpo') return 1 / Math.sqrt(p * (1 - p));
    return Math.pow(p, S.r - 1);
  }
  function grad(method, p1, p2) {
    var g1 = S.lam * hprime(method, p1), g2 = (1 - S.lam) * hprime(method, p2);
    return { g1: g1, g2: g2, joint: g1 + g2, pref: g1 - g2 };
  }

  // ---------------------------------------------------------------- arrows of the preference component (as in Figure 3)
  var LEN = 0.115, REF = 0.35;                         // an arrow of size REF of the preference component is LEN of the axis long
  function fieldSize(v) { return Math.min(1.5, Math.max(0.45, Math.sqrt(Math.abs(v) / REF))); }

  function fmt(v, signed) {
    var a = Math.abs(v), s = a >= 100 ? a.toFixed(0) : a >= 10 ? a.toFixed(1) : a.toFixed(2);
    if (Number(s) === 0) return s;
    return (v < 0 ? MINUS : signed ? '+' : '') + s;
  }

  function arrow(ctx, x0, y0, x1, y1, width, color, halo) {
    var dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 1.5) return;
    dx /= len; dy /= len;
    var head = Math.min(len * 0.55, 3.5 + width * 2.3), half = head * 0.48, nx = -dy, ny = dx;
    var bx = x1 - dx * head, by = y1 - dy * head;                          // the shaft stops at the base of the head
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.setLineDash([]);
    for (var pass = halo ? 0 : 1; pass < 2; pass++) {
      var c = pass === 0 ? 'rgba(255,255,255,0.92)' : color, extra = pass === 0 ? 2.4 : 0;
      ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = width + extra;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(bx + dx * 0.5, by + dy * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(bx + nx * half, by + ny * half); ctx.lineTo(bx - nx * half, by - ny * half); ctx.closePath();
      if (pass === 0) { ctx.lineWidth = extra; ctx.stroke(); }
      ctx.fill();
    }
  }
  /* where the preference component is zero, as polylines in (p1, p2) */
  function zeroLines(method) {
    var a = S.lam, b = 1 - S.lam, lines = [], i, t, c, s;
    if (method === 'power') {
      var br = Math.pow(a / b, 1 / (1 - S.r));                             // p1 / p2 at the balance
      lines.push([[0, 0], [Math.min(1, br), Math.min(1, 1 / br)]]);
    } else if (method === 'gdpo') {
      if (Math.abs(a - b) < 1e-9) return [[[0, 0], [1, 1]], [[0, 1], [1, 0]]];   // equal weights: the two diagonals
      // a / sqrt(p1 (1 - p1)) = b / sqrt(p2 (1 - p2)); solve for the coordinate that always has a solution
      var solveP2 = a >= b, k = solveP2 ? (b / a) * (b / a) : (a / b) * (a / b), up = [], lo = [];
      for (i = 0; i <= 200; i++) {
        t = i / 200; c = k * t * (1 - t); s = Math.sqrt(Math.max(0, 1 - 4 * c));
        up.push(solveP2 ? [t, (1 + s) / 2] : [(1 + s) / 2, t]);
        lo.push(solveP2 ? [t, (1 - s) / 2] : [(1 - s) / 2, t]);
      }
      lines.push(up, lo);
    }
    return lines;
  }

  // ---------------------------------------------------------------- one panel: the background only
  var N = 200;                                                             // resolution of the tint
  function Panel(fig) {
    this.method = fig.dataset.method;
    this.canvas = fig.querySelector('canvas'); this.ctx = this.canvas.getContext('2d');
    this.heat = document.createElement('canvas'); this.heat.width = N; this.heat.height = N;
    this.read = fig.querySelector('.panel-read'); this.title = fig.querySelector('.panel-title');
    this.css = 300; this.box = { x: 0, y: 0, w: 1, h: 1 };
    this.heatKey = '';
  }
  Panel.prototype.layout = function () {
    var rect = this.canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    this.css = rect.width || 300;
    this.canvas.width = Math.round(this.css * dpr); this.canvas.height = Math.round(this.css * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var left = 46, bottom = 36, pad = 8;
    this.box = { x: left, y: pad, w: this.css - left - pad, h: this.css - bottom - pad };
  };
  Panel.prototype.px = function (p1) { return this.box.x + p1 * this.box.w; };
  Panel.prototype.py = function (p2) { return this.box.y + (1 - p2) * this.box.h; };

  Panel.prototype.drawHeat = function () {
    var key = this.method + '|' + S.lam + '|' + (this.method === 'power' ? S.r : '');
    if (key === this.heatKey) return;
    this.heatKey = key;
    var hctx = this.heat.getContext('2d'), img = hctx.createImageData(N, N), i, j, col, o, v;
    var flat = this.method === 'rloo' && Math.abs(S.lam - 0.5) < 1e-9;    // RLOO and GRPO with equal weights
    for (j = 0; j < N; j++) {
      for (i = 0; i < N; i++) {
        v = grad(this.method, (i + 0.5) / N, 1 - (j + 0.5) / N).pref;
        col = flat ? TINT_ZERO : v > 0 ? TINT_P1 : TINT_P2;
        o = 4 * (j * N + i); img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
      }
    }
    hctx.putImageData(img, 0, 0);
  };

  Panel.prototype.draw = function () {
    var ctx = this.ctx, b = this.box, self = this, i, j;
    ctx.clearRect(0, 0, this.css, this.css);
    this.drawHeat();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.heat, b.x, b.y, b.w, b.h);

    // arrows of the preference component, centred on a 5 x 5 grid and longer where it is larger; an arrow that would cross
    // the line where the component is zero is left out, as in the paper's figure
    var unit = b.w, f = function (x, y) { return grad(self.method, Math.min(0.997, Math.max(0.003, x)), Math.min(0.997, Math.max(0.003, y))).pref; };
    for (i = 0; i < 5; i++) {
      for (j = 0; j < 5; j++) {
        var q1 = 0.1 + 0.2 * i, q2 = 0.1 + 0.2 * j, v = f(q1, q2), d = Math.sign(v);
        if (Math.abs(v) < 1e-9) continue;
        var h = fieldSize(v) * LEN / 2 / SQ2;                              // half the arrow along each axis, in success rate
        if (Math.sign(f(q1 + d * h, q2 - d * h)) !== d || Math.sign(f(q1 - d * h, q2 + d * h)) !== d) continue;
        arrow(ctx, this.px(q1 - d * h), this.py(q2 + d * h), this.px(q1 + d * h), this.py(q2 - d * h), Math.max(1.6, 0.0085 * unit),
              d > 0 ? TO_P1 : TO_P2, false);
      }
    }
    ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.clip();
    ctx.setLineDash([]); ctx.lineWidth = this.method === 'power' ? 2.2 : 1.8; ctx.strokeStyle = '#1a1a1a'; ctx.lineCap = 'butt';
    zeroLines(this.method).forEach(function (line) {
      ctx.beginPath();
      line.forEach(function (pt, n) { if (n) ctx.lineTo(self.px(pt[0]), self.py(pt[1])); else ctx.moveTo(self.px(pt[0]), self.py(pt[1])); });
      ctx.stroke();
    });
    ctx.restore();
    if (this.method === 'rloo' && Math.abs(S.lam - 0.5) < 1e-9) {          // RLOO and GRPO with equal weights
      ctx.font = '500 13.5px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#5a5a60'; ctx.fillText('zero', this.px(0.5), this.py(0.5) - 9); ctx.fillText('everywhere', this.px(0.5), this.py(0.5) + 9);
    }

    // frame, ticks and axis labels
    ctx.setLineDash([]); ctx.lineWidth = 1.2; ctx.strokeStyle = '#3d3d44'; ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#48484d'; ctx.font = '11.5px -apple-system, "Segoe UI", sans-serif';
    [0, 0.5, 1].forEach(function (t) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(String(t), self.px(t), b.y + b.h + 5);
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(String(t), b.x - 6, self.py(t));
    });
    ctx.font = 'italic 13.5px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText('p₁', b.x + b.w / 2, this.css - 1);
    ctx.save(); ctx.translate(8, b.y + b.h / 2); ctx.rotate(-Math.PI / 2); ctx.textBaseline = 'middle'; ctx.fillText('p₂', 0, 0); ctx.restore();

    // numbers under the panel
    var gp = grad(this.method, S.p1, S.p2);
    this.read.innerHTML = '<span><i>g</i><sub>+</sub> = ' + fmt(gp.joint) + '</span><span><i>g</i><sub>' + MINUS + '</sub> = ' + fmt(gp.pref, true) + '</span>';
    if (this.method === 'power') this.title.textContent = 'PowerRL (r = ' + S.r.toFixed(2).replace(/0$/, '') + ')';
  };

  var panels = Array.prototype.map.call(root.querySelectorAll('.panel'), function (f) { return new Panel(f); });
  var el = function (id) { return document.getElementById(id); };

  // ---------------------------------------------------------------- the top layer: arrows at the pointer, over all panels
  var over = root.querySelector('.overlay'), octx = over.getContext('2d'), oRect = null;
  function layoutOverlay() {
    var rect = over.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    over.width = Math.round(rect.width * dpr); over.height = Math.round(rect.height * dpr);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    oRect = rect;
  }
  function drawOverlay() {
    if (!oRect) return;
    octx.clearRect(0, 0, oRect.width, oRect.height);
    var now = over.getBoundingClientRect();                                // positions change with scrolling, so read them at each draw
    panels.forEach(function (p) {
      var c = p.canvas.getBoundingClientRect(), ox = c.left - now.left, oy = c.top - now.top;       // panel origin in the overlay
      var gp = grad(p.method, S.p1, S.p2), X = ox + p.px(S.p1), Y = oy + p.py(S.p2);
      var norm = Math.hypot(gp.g1, gp.g2), Lg = Math.max(34, 0.22 * p.box.w), k = Lg / norm;          // fixed length of the gradient
      var tx = X + k * gp.g1, ty = Y - k * gp.g2;
      var jx = X + k * gp.joint / 2, jy = Y - k * gp.joint / 2;                                     // joint: g+/2 (1, 1)
      var pc = gp.pref > 0 ? TO_P1 : TO_P2;                                                        // preference: g-/2 (1, -1)
      arrow(octx, X, Y, jx, jy, 1.9, C_JOINT, true);
      arrow(octx, jx, jy, tx, ty, 2.0, pc, true);
      arrow(octx, X, Y, tx, ty, 2.5, C_TOTAL, true);
      octx.beginPath(); octx.arc(X, Y, 3.6, 0, 2 * Math.PI); octx.fillStyle = C_TOTAL; octx.fill();
      octx.lineWidth = 1.4; octx.strokeStyle = '#fff'; octx.stroke();
      // the arrows carry no labels (2026-12-06): the legend under the panels says which is which
    });
  }

  function drawAll() {
    panels.forEach(function (p) { p.draw(); });
    drawOverlay();
    el('ro-p').textContent = 'p₁ = ' + S.p1.toFixed(2) + ', p₂ = ' + S.p2.toFixed(2);
  }
  function labels() {
    el('lam-out').textContent = 'λ₁ = ' + S.lam.toFixed(2) + ', λ₂ = ' + (1 - S.lam).toFixed(2);
    el('r-out').textContent = 'r = ' + S.r.toFixed(2);
  }
  function layoutAll() { panels.forEach(function (p) { p.layout(); }); layoutOverlay(); drawAll(); }

  // ---------------------------------------------------------------- controls
  el('lam').addEventListener('input', function (e) { S.lam = Number(e.target.value); labels(); drawAll(); });
  el('rexp').addEventListener('input', function (e) { S.r = Number(e.target.value); labels(); drawAll(); });

  function clampP(v) { return Math.min(0.98, Math.max(0.02, v)); }
  panels.forEach(function (p) {
    function moveTo(ev) {
      var r = p.canvas.getBoundingClientRect();
      S.p1 = clampP((ev.clientX - r.left - p.box.x) / p.box.w);
      S.p2 = clampP(1 - (ev.clientY - r.top - p.box.y) / p.box.h);
      drawAll();
    }
    p.canvas.addEventListener('pointermove', moveTo);                      // hover with a mouse, tap with a finger
    p.canvas.addEventListener('pointerdown', moveTo);
    p.canvas.addEventListener('keydown', function (ev) {
      var step = ev.shiftKey ? 0.1 : 0.02, used = true;
      if (ev.key === 'ArrowLeft') S.p1 = clampP(S.p1 - step);
      else if (ev.key === 'ArrowRight') S.p1 = clampP(S.p1 + step);
      else if (ev.key === 'ArrowUp') S.p2 = clampP(S.p2 + step);
      else if (ev.key === 'ArrowDown') S.p2 = clampP(S.p2 - step);
      else used = false;
      if (used) { ev.preventDefault(); drawAll(); }
    });
  });

  if (window.ResizeObserver) new ResizeObserver(layoutAll).observe(root);
  window.addEventListener('resize', layoutAll);
  labels(); layoutAll();
})();
