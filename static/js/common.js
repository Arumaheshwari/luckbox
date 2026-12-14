/* LuckBox shared helpers (loaded on every page). */
(() => {
  'use strict';
  const LB = (window.LB = {});

  LB.$ = (sel, root = document) => root.querySelector(sel);
  LB.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /** Uniform random integer in [0, n) using the browser's crypto source. */
  LB.rnd = (n) => {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / n) * n;
    let x;
    do {
      crypto.getRandomValues(buf);
      x = buf[0];
    } while (x >= limit);
    return x % n;
  };

  /** Fisher–Yates shuffle (returns a new array). */
  LB.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = LB.rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  LB.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  LB.reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Re-trigger the celebratory pop animation on an element. */
  LB.pop = (el) => {
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  };

  LB.esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** Promise-based confirmation dialog. Resolves true when confirmed. */
  LB.confirm = (message, { ok = 'OK', cancel = 'Cancel' } = {}) =>
    new Promise((resolve) => {
      const dlg = LB.$('#confirm-dialog');
      if (!dlg || typeof dlg.showModal !== 'function') {
        resolve(window.confirm(message));
        return;
      }
      LB.$('#confirm-text').textContent = message;
      LB.$('#confirm-ok').textContent = ok;
      LB.$('#confirm-cancel').textContent = cancel;
      const done = () => {
        dlg.removeEventListener('close', done);
        resolve(dlg.returnValue === 'ok');
      };
      dlg.returnValue = 'cancel';
      dlg.addEventListener('close', done);
      dlg.showModal();
    });

  /**
   * +/- stepper. Markup: <div class="stepper"><button data-dir="-1">…
   * <output>3</output><button data-dir="1">…</div>
   */
  LB.stepper = (root, { min, max, value, onChange }) => {
    const out = LB.$('output', root);
    const [minus, plus] = LB.$$('button', root);
    let v = value;
    const sync = () => {
      out.textContent = v;
      minus.disabled = v <= min;
      plus.disabled = v >= max;
    };
    const bump = (d) => {
      const nv = Math.min(max, Math.max(min, v + d));
      if (nv === v) return;
      v = nv;
      sync();
      onChange(v);
    };
    minus.addEventListener('click', () => bump(-1));
    plus.addEventListener('click', () => bump(1));
    sync();
    return {
      get: () => v,
      disable(flag) {
        if (flag) {
          minus.disabled = plus.disabled = true;
        } else {
          sync();
        }
      },
    };
  };
})();
