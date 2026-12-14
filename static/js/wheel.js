/* LuckBox punishment wheel: 3D segmented wheel with a spinning centre arrow. */
(() => {
  'use strict';
  const { $, $$, rnd, shuffle, pop, esc, reduced } = LB;

  const DEFAULTS = window.LUCKBOX_DEFAULTS || [];
  const KEY = 'luckbox.punishments.v1';
  const MIN = 6;
  const MAX = 12;
  const PALETTE = [
    '#ff4d6d', '#ff8a1f', '#ffd60a', '#9ef01a', '#12d98a', '#12c9c0',
    '#00b8ff', '#3a6cff', '#8b4dff', '#c23cf0', '#ff2fb3', '#ff6b4a',
  ];

  const disc = $('#w-disc');
  const rim = $('#w-rim');
  const bezel = $('#w-bezel');
  const arrow = $('#w-arrow');
  const legend = $('#legend');
  const spinBtn = $('#spin-btn');
  const shuffleBtn = $('#shuffle-btn');
  const soundBtn = $('#sound-btn');
  const editBtn = $('#edit-btn');
  const resultCard = $('#result-card');
  const resultText = $('#result-text');

  /* ---------- storage ---------- */
  const valid = (a) =>
    Array.isArray(a) && a.length >= MIN && a.length <= MAX && a.every((s) => typeof s === 'string' && s.trim());
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (valid(saved)) return saved;
    } catch (_) { /* ignore */ }
    return DEFAULTS.slice();
  }
  function save(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch (_) { /* private mode etc. */ }
  }

  /* ---------- state ---------- */
  let list = load();
  let items = shuffle(list);
  let angle = 0;
  let spinning = false;
  let hot = -1;
  let soundOn = true;
  let audio = null;

  const colorAt = (i, n) => PALETTE[Math.floor((i * PALETTE.length) / n) % PALETTE.length];
  function lum(hex) {
    const c = [1, 3, 5].map((p) => parseInt(hex.slice(p, p + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  const useInk = (hex) => lum(hex) > 0.32;

  /* ---------- build the static 3D parts once ---------- */
  rim.innerHTML = Array.from({ length: 14 }, (_, i) => `<i style="--i:${i + 1}"></i>`).join('');
  arrow.innerHTML =
    Array.from({ length: 8 }, (_, i) => `<i class="a-layer${i === 7 ? ' top' : ''}" style="--i:${i}"></i>`).join('') +
    Array.from({ length: 9 }, (_, i) => `<i class="hub-layer${i === 8 ? ' top' : ''}" style="--i:${i}"></i>`).join('');

  /* ---------- render wheel + legend ---------- */
  function render() {
    const n = items.length;
    const s = 360 / n;
    disc.style.background = `conic-gradient(from 0deg, ${items.map((_, i) => `${colorAt(i, n)} ${i * s}deg ${(i + 1) * s}deg`).join(', ')})`;

    let html = '';
    items.forEach((t, i) => {
      const a = (i + 0.5) * s;
      const ink = useInk(colorAt(i, n));
      html += `<div class="div" style="--rot:${i * s - 90}deg"></div>`;
      html += `<div class="lab" style="--rot:${a - 90}deg;--fg:${ink ? '#1b1038' : '#fff'};--sh:${ink ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.45)'}">` +
        `<div class="txt${a > 180 ? ' flip' : ''}" data-i="${i}"><b>${i + 1}</b> ${esc(t)}</div></div>`;
    });
    html += '<div class="w-gloss"></div>';
    disc.innerHTML = html;

    bezel.innerHTML = items.map((_, i) => `<i class="peg" style="--rot:${i * s}deg"></i>`).join('');

    legend.innerHTML = items
      .map((t, i) => `<li data-i="${i}" style="--c:${colorAt(i, n)}"><span class="dot"></span><span class="n">${i + 1}</span><span>${esc(t)}</span></li>`)
      .join('');
    setHot(-1);
    setArrow();
  }

  function setArrow() {
    arrow.style.transform = `translateZ(0.5cqw) rotateZ(${angle}deg)`;
  }

  function setHot(i) {
    if (i === hot) return;
    hot = i;
    $$('.txt.hot', disc).forEach((e) => e.classList.remove('hot'));
    $$('li.hot', legend).forEach((e) => e.classList.remove('hot'));
    if (i < 0) return;
    const t = $(`.txt[data-i="${i}"]`, disc);
    const li = $(`li[data-i="${i}"]`, legend);
    if (t) t.classList.add('hot');
    if (li) li.classList.add('hot');
  }

  const sliceAt = (deg) => Math.floor((((deg % 360) + 360) % 360) / (360 / items.length));

  /* ---------- tick sound ---------- */
  function tick() {
    if (!soundOn || !audio) return;
    try {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'triangle';
      o.frequency.value = 900 + Math.random() * 200;
      g.gain.setValueAtTime(0.06, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.05);
      o.connect(g).connect(audio.destination);
      o.start();
      o.stop(audio.currentTime + 0.06);
    } catch (_) { /* optional */ }
  }

  /* ---------- spin ---------- */
  function setBusy(flag) {
    spinning = flag;
    spinBtn.disabled = shuffleBtn.disabled = editBtn.disabled = flag;
  }

  function spin() {
    if (spinning) return;
    if (!audio && (window.AudioContext || window.webkitAudioContext)) {
      try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { /* ignore */ }
    }
    setBusy(true);
    resultCard.classList.remove('shown');
    resultText.textContent = 'Spinning…';

    const n = items.length;
    const s = 360 / n;
    const win = rnd(n);
    const target = (win + 0.5) * s + (Math.random() - 0.5) * s * 0.7;
    const start = angle;
    const curMod = ((start % 360) + 360) % 360;
    const delta = (((target - curMod) % 360) + 360) % 360;
    const total = delta + 360 * (5 + rnd(4));
    const dur = reduced() ? 400 : 5200 + rnd(1800);
    const t0 = performance.now();
    let lastSlice = sliceAt(start);

    const frame = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - (1 - t) ** 4; // fast start, long friction-like slowdown
      angle = start + total * e;
      setArrow();
      const idx = sliceAt(angle);
      if (idx !== lastSlice) {
        lastSlice = idx;
        setHot(idx);
        tick();
      }
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        finish(sliceAt(angle));
      }
    };
    requestAnimationFrame(frame);
  }

  function finish(idx) {
    setHot(idx);
    const c = colorAt(idx, items.length);
    resultCard.style.setProperty('--c', c);
    resultText.textContent = `${idx + 1}. ${items[idx]}`;
    resultCard.classList.add('shown');
    pop(resultCard);
    setBusy(false);
  }

  function reshuffle() {
    items = shuffle(list);
    resultCard.classList.remove('shown');
    resultText.textContent = 'Spin the wheel to find out.';
    render();
  }

  spinBtn.addEventListener('click', spin);
  shuffleBtn.addEventListener('click', () => !spinning && reshuffle());
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? 'Sound on' : 'Sound off';
    soundBtn.setAttribute('aria-pressed', String(soundOn));
  });

  /* ---------- editor ---------- */
  const dlg = $('#editor');
  const edList = $('#ed-list');
  const edCount = $('#ed-count');
  const edError = $('#ed-error');
  const edAdd = $('#ed-add');
  let draft = [];

  function syncDraft() {
    const inputs = $$('input', edList);
    if (inputs.length) draft = inputs.map((i) => i.value);
  }

  function renderEditor(focusLast = false) {
    edList.innerHTML = draft
      .map(
        (t, i) =>
          `<li><span class="ed-n">${i + 1}</span>` +
          `<input class="input" maxlength="80" value="${esc(t)}" aria-label="Punishment ${i + 1}" autocomplete="off">` +
          `<button type="button" class="btn secondary ed-del" data-i="${i}" aria-label="Remove punishment ${i + 1}" ${draft.length <= MIN ? 'disabled' : ''}>✕</button></li>`
      )
      .join('');
    edCount.textContent = `${draft.length} of ${MAX} slots used (minimum ${MIN}).`;
    edAdd.disabled = draft.length >= MAX;
    if (focusLast) $$('input', edList).pop().focus();
  }

  function openEditor() {
    if (spinning) return;
    draft = list.slice();
    edError.hidden = true;
    renderEditor();
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  }
  const closeEditor = () => (dlg.close ? dlg.close() : dlg.removeAttribute('open'));

  edAdd.addEventListener('click', () => {
    syncDraft();
    if (draft.length < MAX) {
      draft.push('');
      renderEditor(true);
    }
  });
  edList.addEventListener('click', (e) => {
    const b = e.target.closest('.ed-del');
    if (!b || b.disabled) return;
    syncDraft();
    draft.splice(Number(b.dataset.i), 1);
    renderEditor();
  });
  $('#ed-reset').addEventListener('click', () => {
    draft = DEFAULTS.slice();
    edError.hidden = true;
    renderEditor();
  });
  $('#ed-cancel').addEventListener('click', closeEditor);
  $('#editor-form').addEventListener('submit', (e) => {
    e.preventDefault();
    syncDraft();
    const cleaned = draft.map((s) => s.trim());
    if (cleaned.some((s) => !s)) {
      edError.textContent = 'Fill in every punishment, or remove the empty ones.';
      edError.hidden = false;
      return;
    }
    if (cleaned.length < MIN || cleaned.length > MAX) {
      edError.textContent = `Use between ${MIN} and ${MAX} punishments.`;
      edError.hidden = false;
      return;
    }
    list = cleaned;
    save(list);
    closeEditor();
    reshuffle();
  });
  editBtn.addEventListener('click', openEditor);

  render();
})();
