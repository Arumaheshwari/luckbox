/* LuckBox games hub: dice, picker, tambola, spin the bottle, coin flip, word guess. */
(() => {
  'use strict';
  const { $, $$, rnd, shuffle, sleep, pop, esc, reduced, stepper } = LB;
  const ask = LB.confirm;

  /* ------------------------------------------------------------------ *
   * 1. 3D DICE
   * ------------------------------------------------------------------ */
  function initDice() {
    const stage = $('#dice-stage');
    const totalEl = $('#dice-total');
    const histEl = $('#dice-history');
    const rollBtn = $('#dice-roll');

    const COLORS = [
      ['#fff0a6', '#ffb300'], ['#b9f7ff', '#12c7e8'], ['#e3ffa8', '#8bd600'],
      ['#ffd0ea', '#ff4fa8'], ['#ffd9b8', '#ff7a1a'], ['#e5d6ff', '#9b6bff'],
    ];
    // Rotation [x, y] that brings each value to the front face.
    const BASE = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
    const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

    let count = 2;
    let dice = [];
    let history = [];
    let rolling = false;

    const st = stepper($('#dice-stepper'), { min: 1, max: 6, value: count, onChange: (v) => { count = v; build(); } });

    const face = (n) =>
      `<div class="face f${n}">${Array.from({ length: 9 }, (_, i) => `<i class="pip${PIPS[n].includes(i) ? ' on' : ''}"></i>`).join('')}</div>`;

    function place(d, value, spin) {
      const [bx, by] = BASE[value];
      if (spin) {
        d.tx += 2 + rnd(2);
        d.ty += 2 + rnd(2);
        d.tz += 1 + rnd(2);
      }
      d.cube.style.transform = `rotateX(${bx + 360 * d.tx}deg) rotateY(${by + 360 * d.ty}deg) rotateZ(${360 * d.tz}deg)`;
      d.value = value;
    }

    function build() {
      stage.dataset.n = count;
      stage.innerHTML = '';
      dice = [];
      for (let i = 0; i < count; i++) {
        const [c1, c2] = COLORS[i % COLORS.length];
        const el = document.createElement('div');
        el.className = 'die';
        el.style.setProperty('--c1', c1);
        el.style.setProperty('--c2', c2);
        el.innerHTML = `<div class="cube">${[1, 2, 3, 4, 5, 6].map(face).join('')}</div><div class="die-shadow"></div>`;
        stage.appendChild(el);
        const d = { el, cube: el.firstElementChild, tx: 0, ty: 0, tz: 0, value: 1 };
        d.cube.style.transitionDuration = '0s';
        place(d, 1 + rnd(6), false);
        dice.push(d);
      }
      totalEl.textContent = '–';
    }

    function renderHistory() {
      if (!history.length) {
        histEl.innerHTML = '<span class="muted">No rolls yet</span>';
        return;
      }
      histEl.innerHTML = history
        .map((h, i) => {
          const txt = h.vals.length > 1 ? `${h.vals.join(' + ')} = ${h.total}` : `${h.total}`;
          return `<span class="chip${i === 0 ? ' new' : ''}">${txt}</span>`;
        })
        .join('');
    }

    async function roll() {
      if (rolling) return;
      rolling = true;
      rollBtn.disabled = true;
      st.disable(true);
      totalEl.textContent = '…';
      const vals = dice.map(() => 1 + rnd(6));
      let longest = 0;
      dice.forEach((d, i) => {
        const dur = reduced() ? 0.01 : 1.5 + Math.random() * 0.7;
        longest = Math.max(longest, dur);
        d.cube.style.transitionDuration = `${dur}s`;
        d.el.classList.add('rolling');
        place(d, vals[i], true);
      });
      await sleep(longest * 1000 + 100);
      dice.forEach((d) => d.el.classList.remove('rolling'));
      const total = vals.reduce((a, b) => a + b, 0);
      totalEl.textContent = total;
      pop(totalEl);
      history.unshift({ vals, total });
      history = history.slice(0, 10);
      renderHistory();
      rolling = false;
      rollBtn.disabled = false;
      st.disable(false);
    }

    rollBtn.addEventListener('click', roll);
    build();
  }

  /* ------------------------------------------------------------------ *
   * 2. RANDOM NUMBER PICKER
   * ------------------------------------------------------------------ */
  function initPicker() {
    const minI = $('#pick-min');
    const maxI = $('#pick-max');
    const noRep = $('#pick-norepeat');
    const btn = $('#pick-btn');
    const numEl = $('#pick-number');
    const msg = $('#pick-msg');
    const histEl = $('#pick-history');

    let pool = null;
    let poolKey = '';
    let recent = [];
    let busy = false;

    const setMsg = (t, bad = false) => {
      msg.textContent = t;
      msg.classList.toggle('bad', bad);
    };

    function readRange() {
      const min = Number.parseInt(minI.value, 10);
      const max = Number.parseInt(maxI.value, 10);
      if (!Number.isFinite(min) || !Number.isFinite(max)) return { error: 'Enter a whole number for both Min and Max.' };
      if (min > max) return { error: 'Min can’t be bigger than Max.' };
      if (Math.abs(min) > 1e9 || Math.abs(max) > 1e9) return { error: 'Keep numbers between −1,000,000,000 and 1,000,000,000.' };
      if (max - min >= 1e6) return { error: 'Keep the range under 1,000,000 numbers.' };
      return { min, max };
    }

    function show(value) {
      numEl.textContent = value;
      numEl.style.setProperty('--len', String(String(value).length));
    }

    function renderRecent() {
      histEl.innerHTML = recent.length
        ? recent.map((n, i) => `<span class="chip${i === 0 ? ' new' : ''}">${n}</span>`).join('')
        : '<span class="muted">Nothing picked yet</span>';
    }

    function resetPool() {
      pool = null;
      poolKey = '';
    }

    async function pick() {
      if (busy) return;
      const r = readRange();
      if (r.error) return setMsg(r.error, true);

      let value;
      if (noRep.checked) {
        const key = `${r.min}:${r.max}`;
        if (key !== poolKey) {
          poolKey = key;
          pool = shuffle(Array.from({ length: r.max - r.min + 1 }, (_, i) => r.min + i));
        }
        if (pool.length === 0) {
          return setMsg(`All ${r.max - r.min + 1} numbers have been picked. Press Reset to start again.`, true);
        }
        value = pool.pop();
      } else {
        value = r.min + rnd(r.max - r.min + 1);
      }

      busy = true;
      btn.disabled = true;
      if (!reduced()) {
        const end = performance.now() + 700;
        while (performance.now() < end) {
          show(r.min + rnd(r.max - r.min + 1));
          await sleep(55);
        }
      }
      show(value);
      pop(numEl);
      recent.unshift(value);
      recent = recent.slice(0, 10);
      renderRecent();
      setMsg(noRep.checked ? `${pool.length} number${pool.length === 1 ? '' : 's'} left in this range.` : `Picked from ${r.min} to ${r.max}.`);
      busy = false;
      btn.disabled = false;
    }

    btn.addEventListener('click', pick);
    $('#pick-reset').addEventListener('click', () => {
      resetPool();
      recent = [];
      renderRecent();
      numEl.textContent = '?';
      numEl.style.setProperty('--len', '1');
      setMsg('Reset. Every number in the range is available again.');
    });
    [minI, maxI].forEach((i) => {
      i.addEventListener('input', resetPool);
      i.addEventListener('keydown', (e) => e.key === 'Enter' && pick());
    });
    noRep.addEventListener('change', () => {
      resetPool();
      setMsg(noRep.checked ? 'No repeats is on. Each number appears once.' : 'Repeats are allowed.');
    });
  }

  /* ------------------------------------------------------------------ *
   * 3. TAMBOLA AUTO-CALLER
   * ------------------------------------------------------------------ */
  /* ------------------------------------------------------------------ *
   * 3. TAMBOLA AUTO-CALLER
   * ------------------------------------------------------------------ */
  function initTambola() {
    const INTERVAL = 5000;
    const grid = $('#tb-grid');
    const currentEl = $('#tb-current');
    const ball = $('#tb-ball');
    const lastEl = $('#tb-last');
    const statusEl = $('#tb-status');
    const countEl = $('#tb-count');
    const ring = $('#tb-ring');
    const lineEl = $('#tb-count-line');
    const startBtn = $('#tb-start');
    const nextBtn = $('#tb-next');
    const muteBtn = $('#tb-mute');
    const shuffleBtn = $('#tb-shuffle');
    const segBtns = $$('.seg button', $('#tambola'));
    const C = 2 * Math.PI * 26;
    ring.style.strokeDasharray = C;

    const hasVoice = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
    let size = 90;
    let pool = [];
    let called = [];
    let running = false;
    let muted = false;
    let remaining = INTERVAL;
    let nextAt = 0;
    let timer = null;

    if (!hasVoice) {
      muteBtn.disabled = true;
      muteBtn.textContent = 'No voice';
      muteBtn.title = 'This browser does not support speech synthesis.';
    }

    const hue = (n) => Math.floor((n - 1) / 10) * 36;
    const finished = () => pool.length === 0;

    const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
    const TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
    const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

    function numberToWords(n) {
      if (n < 10) return ONES[n];
      if (n < 20) return TEENS[n - 10];
      if (n < 100) {
        const t = TENS[Math.floor(n / 10)];
        const o = ONES[n % 10];
        return o ? `${t} ${o}` : t;
      }
      if (n === 100) return 'one hundred';
      return String(n);
    }

    function speak(text) {
      if (!hasVoice || muted) return;
      try {
        if (speechSynthesis.paused) speechSynthesis.resume();
        if (speechSynthesis.speaking) speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 0.9;
        u.lang = 'en-IN';
        setTimeout(() => speechSynthesis.speak(u), 30);
      } catch (_) { /* speech is best-effort */ }
    }

    const say = (n) => {
      if (n < 10) return numberToWords(n);
      const digits = String(n)
        .split('')
        .map((d) => (d === '0' ? 'zero' : ONES[Number(d)]))
        .join(', ');
      return `${digits}, ${numberToWords(n)}`;
    };

    function buildGrid() {
      grid.innerHTML = Array.from({ length: size }, (_, i) => {
        const n = i + 1;
        return `<span class="tb-cell" data-n="${n}" style="--h:${hue(n)}">${n}</span>`;
      }).join('');
    }

    function renderCalled(latest) {
      $$('.tb-cell', grid).forEach((c) => c.classList.remove('called', 'latest'));
      called.forEach((n) => grid.children[n - 1].classList.add('called'));
      if (latest) grid.children[latest - 1].classList.add('latest');
      const cur = called[called.length - 1];
      currentEl.textContent = cur ?? '–';
      ball.style.setProperty('--h', cur ? hue(cur) : 280);
      ball.classList.toggle('empty', !cur);
      if (latest) pop(ball);
      const last3 = called.slice(-3).reverse();
      lastEl.innerHTML = last3.length
        ? last3.map((n, i) => `<span class="chip${i === 0 ? ' new' : ''}" style="--h:${hue(n)}">${n}</span>`).join('')
        : '<span class="muted">None yet</span>';
      lineEl.textContent = `${called.length} called · ${pool.length} left`;
    }

    function updateCountdown(ms) {
      const frac = Math.max(0, Math.min(1, ms / INTERVAL));
      ring.style.strokeDashoffset = C * (1 - frac);
      countEl.textContent = Math.ceil(ms / 1000);
    }

    function stopTimer() {
      clearInterval(timer);
      timer = null;
    }

    function setRunning(flag) {
      running = flag;
      startBtn.textContent = flag ? 'Pause' : called.length && !finished() ? 'Resume' : 'Start';
    }

    function draw() {
      if (finished()) return;
      const n = pool.pop();
      called.push(n);
      renderCalled(n);
      speak(say(n));
      statusEl.textContent = `Number ${n} called.`;
      if (finished()) finish();
    }

    function finish() {
      stopTimer();
      setRunning(false);
      startBtn.disabled = nextBtn.disabled = true;
      startBtn.textContent = 'Done';
      statusEl.textContent = `All ${size} numbers have been called. Press Reshuffle for a new game.`;
      updateCountdown(0);
      setTimeout(() => speak('All numbers called'), 2200);
    }

    function tick() {
      if (!running) return;
      const now = performance.now();
      if (now >= nextAt) {
        draw();
        if (!running) return;
        nextAt = now + INTERVAL;
      }
      updateCountdown(nextAt - performance.now());
    }

    function start() {
      if (finished()) return;
      setRunning(true);
      const now = performance.now();
      if (called.length === 0 && remaining === INTERVAL) {
        draw();
        nextAt = now + INTERVAL;
      } else {
        nextAt = now + remaining;
      }
      statusEl.textContent = 'Calling a number every 5 seconds.';
      updateCountdown(nextAt - now);
      stopTimer();
      timer = setInterval(tick, 100);
    }

    function pause() {
      remaining = Math.max(0, nextAt - performance.now());
      stopTimer();
      setRunning(false);
      updateCountdown(remaining);
      statusEl.textContent = 'Paused.';
      if (hasVoice) speechSynthesis.cancel();
    }

    function newBoard(sz) {
      stopTimer();
      if (hasVoice) speechSynthesis.cancel();
      size = sz;
      pool = shuffle(Array.from({ length: size }, (_, i) => i + 1));
      called = [];
      remaining = INTERVAL;
      running = false;
      startBtn.disabled = nextBtn.disabled = false;
      startBtn.textContent = 'Start';
      buildGrid();
      renderCalled(null);
      updateCountdown(INTERVAL);
      statusEl.textContent = `Numbers 1–${size} are shuffled. Press Start to call one every 5 seconds.`;
    }

    /** Ask before wiping a game that is in progress. */
    async function confirmReset(message, okLabel) {
      if (called.length === 0 || finished()) return true;
      const wasRunning = running;
      if (wasRunning) pause();
      const ok = await ask(message, { ok: okLabel, cancel: 'Keep playing' });
      if (!ok && wasRunning) start();
      return ok;
    }

    startBtn.addEventListener('click', () => (running ? pause() : start()));
    nextBtn.addEventListener('click', () => {
      if (finished()) return;
      draw();
      if (finished()) return;
      remaining = INTERVAL;
      if (running) nextAt = performance.now() + INTERVAL;
      updateCountdown(INTERVAL);
    });
    muteBtn.addEventListener('click', () => {
      muted = !muted;
      muteBtn.textContent = muted ? 'Voice off' : 'Voice on';
      muteBtn.setAttribute('aria-pressed', String(muted));
      if (muted && hasVoice) speechSynthesis.cancel();
    });
    shuffleBtn.addEventListener('click', async () => {
      if (await confirmReset('Reshuffle and start over? Every number called so far will be cleared.', 'Reshuffle')) newBoard(size);
    });
    segBtns.forEach((b) =>
      b.addEventListener('click', async () => {
        const sz = Number(b.dataset.size);
        if (sz === size) return;
        if (!(await confirmReset(`Switch to a 1–${sz} board? This ends the current game.`, 'Switch board'))) return;
        segBtns.forEach((x) => {
          const on = x === b;
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', String(on));
        });
        newBoard(sz);
      })
    );
    window.addEventListener('pagehide', () => hasVoice && speechSynthesis.cancel());

    newBoard(90);
  }

  /* ------------------------------------------------------------------ *
   * 4. 3D SPIN THE BOTTLE (clock layout)
   * ------------------------------------------------------------------ */
  function initBottle() {
    const nodesEl = $('#sb-nodes');
    const bottle = $('#sb-bottle');
    const result = $('#sb-result');
    const spinBtn = $('#sb-spin');
    let players = 6;
    let angle = 0;
    let spinning = false;

    const st = stepper($('#sb-stepper'), { min: 2, max: 15, value: players, onChange: (v) => { players = v; build(); } });

    function build() {
      const step = 360 / players;
      const nd = players <= 8 ? 14 : players <= 12 ? 11.5 : 9.8; // node size in % of dial
      nodesEl.style.setProperty('--nd', nd);
      nodesEl.innerHTML = Array.from({ length: players }, (_, i) => {
        const a = (i * step * Math.PI) / 180;
        const x = 50 + 38 * Math.sin(a);
        const y = 50 - 38 * Math.cos(a);
        return `<span class="pnode" data-i="${i}" style="left:${x}%;top:${y}%;--h:${Math.round((i / players) * 360)}">${i + 1}</span>`;
      }).join('');
      result.textContent = 'Press Start / Spin';
      result.classList.remove('hit');
    }

    async function spin() {
      if (spinning) return;
      spinning = true;
      spinBtn.disabled = true;
      st.disable(true);
      $$('.pnode', nodesEl).forEach((n) => n.classList.remove('win'));
      result.classList.remove('hit');
      result.textContent = 'Spinning…';

      const step = 360 / players;
      const win = rnd(players);
      const curMod = ((angle % 360) + 360) % 360;
      const delta = (((win * step - curMod) % 360) + 360) % 360;
      angle += delta + 360 * (4 + rnd(4));
      const dur = reduced() ? 0.01 : 4.2 + Math.random() * 1.6;
      bottle.style.transitionDuration = `${dur}s`;
      bottle.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
      await sleep(dur * 1000 + 120);

      const node = nodesEl.children[win];
      node.classList.add('win');
      result.textContent = `Player ${win + 1}!`;
      result.classList.add('hit');
      pop(result);
      spinning = false;
      spinBtn.disabled = false;
      st.disable(false);
    }

    spinBtn.addEventListener('click', spin);
    build();
  }

  /* ------------------------------------------------------------------ *
   * 5. 3D COIN FLIP
   * ------------------------------------------------------------------ */
  function initCoin() {
    const coin = $('#coin-el');
    const hop = $('#coin-hop');
    const resultEl = $('#coin-result');
    const flipBtn = $('#coin-flip');
    const bo3 = $('#coin-bo3');
    const custom = $('#coin-custom');
    const labelsRow = $('#coin-labels');
    const inA = $('#coin-la');
    const inB = $('#coin-lb');
    const tallyEl = $('#coin-tally');

    let labels = ['Heads', 'Tails'];
    let tally = [0, 0];
    let series = [0, 0];
    let seriesWins = [0, 0];
    let seriesDone = false;
    let turns = 0;
    let busy = false;

    // thick coin: stacked rim discs + two faces
    const rim = Array.from({ length: 12 }, (_, i) => `<i class="edge" style="transform:translateZ(${-11 + i * 2}px)"></i>`).join('');
    coin.innerHTML =
      rim +
      '<span class="cface heads"><span class="sym" aria-hidden="true">👑</span><span class="clab" data-side="0"></span></span>' +
      '<span class="cface tails"><span class="sym" aria-hidden="true">⭐</span><span class="clab" data-side="1"></span></span>';
    coin.style.transform = 'rotateY(-16deg) rotateX(0deg)';

    function paintLabels() {
      $$('.clab', coin).forEach((el) => {
        const t = labels[Number(el.dataset.side)];
        el.textContent = t;
        el.style.setProperty('--k', t.length <= 6 ? 0.2 : t.length <= 9 ? 0.15 : 0.115);
      });
      coin.classList.toggle('custom', custom.checked);
      coin.setAttribute('aria-label', `Flip the coin: ${labels[0]} or ${labels[1]}`);
    }

    function renderTally() {
      let html = `<div class="t-row"><span>${esc(labels[0])}</span><b>${tally[0]}</b><span class="dash">–</span><b>${tally[1]}</b><span>${esc(labels[1])}</span></div>`;
      if (bo3.checked) {
        const done = seriesDone ? ' done' : '';
        html += `<div class="t-row series${done}"><span class="t-cap">Best of 3</span><b>${series[0]}</b><span class="dash">–</span><b>${series[1]}</b><span class="t-cap">first to 2</span></div>`;
        if (seriesWins[0] + seriesWins[1] > 0) {
          html += `<div class="t-note">Series won: ${esc(labels[0])} ${seriesWins[0]} · ${esc(labels[1])} ${seriesWins[1]}</div>`;
        }
      }
      tallyEl.innerHTML = html;
    }

    function resetAll(message) {
      tally = [0, 0];
      series = [0, 0];
      seriesWins = [0, 0];
      seriesDone = false;
      resultEl.classList.remove('hit');
      resultEl.textContent = message || 'Tap the coin or press Flip';
      renderTally();
    }

    function readLabels() {
      if (custom.checked) {
        const a = inA.value.trim() || 'Option 1';
        let b = inB.value.trim() || 'Option 2';
        if (a.toLowerCase() === b.toLowerCase()) b += ' (2)';
        labels = [a, b];
      } else {
        labels = ['Heads', 'Tails'];
      }
      paintLabels();
    }

    async function flip() {
      if (busy) return;
      busy = true;
      flipBtn.disabled = true;
      if (bo3.checked && seriesDone) {
        series = [0, 0];
        seriesDone = false;
      }
      resultEl.classList.remove('hit');
      resultEl.textContent = 'Flipping…';

      const side = rnd(2);
      turns += 4 + rnd(3);
      const dur = reduced() ? 0.01 : 1.7 + Math.random() * 0.4;
      coin.style.transitionDuration = `${dur}s`;
      coin.style.transform = `rotateY(-16deg) rotateX(${turns * 360 + (side ? 180 : 0)}deg)`;
      if (!reduced()) {
        hop.style.animation = 'none';
        void hop.offsetWidth;
        hop.style.animation = `coinHop ${dur}s cubic-bezier(.3,.7,.4,1)`;
      }
      await sleep(dur * 1000 + 100);

      tally[side]++;
      let text = `${labels[side]}!`;
      if (bo3.checked) {
        series[side]++;
        if (series[side] === 2) {
          seriesDone = true;
          seriesWins[side]++;
          text = `${labels[side]} wins the series ${series[side]}–${series[1 - side]}!`;
        }
      }
      resultEl.textContent = text;
      resultEl.classList.add('hit');
      pop(resultEl);
      renderTally();
      busy = false;
      flipBtn.disabled = false;
    }

    flipBtn.addEventListener('click', flip);
    coin.addEventListener('click', flip);
    $('#coin-reset').addEventListener('click', () => resetAll());
    bo3.addEventListener('change', () => {
      series = [0, 0];
      seriesDone = false;
      renderTally();
    });
    custom.addEventListener('change', () => {
      labelsRow.hidden = !custom.checked;
      readLabels();
      resetAll('Labels changed. Tally reset.');
    });
    [inA, inB].forEach((i) => {
      i.addEventListener('input', readLabels);
      i.addEventListener('change', () => resetAll('Labels changed. Tally reset.'));
    });

    paintLabels();
    renderTally();
  }

  /* ------------------------------------------------------------------ *
   * 6. VOWEL-CLUE WORD GUESS
   * ------------------------------------------------------------------ */
  function initWord() {
    const VOWELS = 'AEIOU';
    const MAX_LIVES = 5;
    const setup = $('#wg-setup');
    const play = $('#wg-play');
    const secretIn = $('#wg-secret');
    const peek = $('#wg-peek');
    const errEl = $('#wg-error');
    const tilesEl = $('#wg-tiles');
    const kbdEl = $('#wg-kbd');
    const livesEl = $('#wg-lives');
    const msgEl = $('#wg-msg');
    const banner = $('#wg-banner');
    const solveIn = $('#wg-solve');
    const solveBtn = $('#wg-solve-btn');
    const solveRow = $('#wg-solve-row');

    let words = [];
    let letters = new Set();
    let guessed = new Set();
    let lives = MAX_LIVES;
    let state = 'idle'; // idle | playing | won | lost

    function parse(raw) {
      const t = raw.replace(/’/g, "'").trim().replace(/\s+/g, ' ');
      if (!t) return { error: 'Type a word or phrase first.' };
      if (!/^[A-Za-z'\- ]+$/.test(t)) return { error: 'Use letters only. Apostrophes and hyphens are fine.' };
      if (!/[A-Za-z]/.test(t)) return { error: 'Include at least one letter.' };
      const w = t.toUpperCase().split(' ');
      if (w.length > 5) return { error: `That is ${w.length} words. The limit is 5.` };
      return { words: w };
    }

    const tile = (ch) => {
      if (!/[A-Z]/.test(ch)) return `<span class="tile punct">${ch}</span>`;
      if (VOWELS.includes(ch)) return `<span class="tile vowel">${ch}</span>`;
      if (guessed.has(ch)) return `<span class="tile found">${ch}</span>`;
      if (state === 'lost') return `<span class="tile missed">${ch}</span>`;
      return '<span class="tile blank" aria-label="hidden letter">_</span>';
    };

    function renderTiles() {
      tilesEl.innerHTML = words.map((w) => `<div class="word">${[...w].map(tile).join('')}</div>`).join('');
    }

    function renderLives() {
      livesEl.innerHTML = Array.from({ length: MAX_LIVES }, (_, i) => `<span class="heart${i < lives ? '' : ' lost'}">♥</span>`).join('');
      livesEl.setAttribute('aria-label', `${lives} ${lives === 1 ? 'chance' : 'chances'} left`);
    }

    function buildKeyboard() {
      kbdEl.innerHTML = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        .split('')
        .map((c) => {
          const isV = VOWELS.includes(c);
          return `<button type="button" class="key${isV ? ' vowel' : ''}" data-k="${c}" ${isV ? 'disabled aria-label="' + c + ' (already shown)"' : ''}>${c}</button>`;
        })
        .join('');
    }

    function lock() {
      $$('.key', kbdEl).forEach((k) => (k.disabled = true));
      solveIn.disabled = solveBtn.disabled = true;
    }

    function wrong(text) {
      lives--;
      renderLives();
      livesEl.classList.remove('shake');
      void livesEl.offsetWidth;
      livesEl.classList.add('shake');
      msgEl.textContent = text;
      msgEl.classList.add('bad');
      if (lives <= 0) lose();
    }

    function win() {
      state = 'won';
      letters.forEach((c) => guessed.add(c));
      renderTiles();
      lock();
      banner.hidden = false;
      banner.className = 'banner win';
      banner.textContent = `You got it with ${lives} ${lives === 1 ? 'chance' : 'chances'} to spare!`;
      pop(banner);
      msgEl.textContent = '';
    }

    function lose() {
      state = 'lost';
      renderTiles();
      lock();
      banner.hidden = false;
      banner.className = 'banner lose';
      banner.textContent = `Out of chances. The answer was “${words.join(' ')}”.`;
      pop(banner);
    }

    function checkWin() {
      return [...letters].every((c) => VOWELS.includes(c) || guessed.has(c));
    }

    function guess(c) {
      if (state !== 'playing' || guessed.has(c)) return;
      guessed.add(c);
      const key = $(`.key[data-k="${c}"]`, kbdEl);
      key.disabled = true;
      const hit = letters.has(c);
      key.classList.add(hit ? 'hit' : 'miss');
      msgEl.classList.remove('bad');
      if (hit) {
        const n = words.join('').split(c).length - 1;
        msgEl.textContent = `Yes! ${n} × ${c}.`;
        renderTiles();
        if (checkWin()) win();
      } else {
        wrong(`No ${c} in this phrase.`);
      }
    }

    function solve() {
      if (state !== 'playing') return;
      const attempt = solveIn.value.toUpperCase().replace(/[^A-Z]/g, '');
      if (!attempt) return;
      const target = words.join('').replace(/[^A-Z]/g, '');
      solveIn.value = '';
      if (attempt === target) win();
      else wrong('Not quite. That guess cost a chance.');
    }

    function begin() {
      const r = parse(secretIn.value);
      if (r.error) {
        errEl.textContent = r.error;
        errEl.hidden = false;
        return;
      }
      errEl.hidden = true;
      words = r.words;
      letters = new Set(words.join('').replace(/[^A-Z]/g, ''));
      guessed = new Set();
      lives = MAX_LIVES;
      state = 'playing';
      secretIn.value = '';
      secretIn.type = 'password';
      peek.textContent = 'Show';
      peek.setAttribute('aria-pressed', 'false');
      setup.hidden = true;
      play.hidden = false;
      banner.hidden = true;
      solveIn.disabled = solveBtn.disabled = false;
      solveIn.value = '';
      msgEl.classList.remove('bad');
      const hasVowel = [...letters].some((c) => VOWELS.includes(c));
      msgEl.textContent = hasVowel ? 'Vowels are shown. Guess the consonants.' : 'No vowels in this one! Guess the letters.';
      buildKeyboard();
      renderTiles();
      renderLives();
    }

    function reset() {
      state = 'idle';
      play.hidden = true;
      setup.hidden = false;
      errEl.hidden = true;
      secretIn.focus();
    }

    $('#wg-start').addEventListener('click', begin);
    secretIn.addEventListener('keydown', (e) => e.key === 'Enter' && begin());
    peek.addEventListener('click', () => {
      const show = secretIn.type === 'password';
      secretIn.type = show ? 'text' : 'password';
      peek.textContent = show ? 'Hide' : 'Show';
      peek.setAttribute('aria-pressed', String(show));
    });
    kbdEl.addEventListener('click', (e) => {
      const k = e.target.closest('.key');
      if (k && !k.disabled) guess(k.dataset.k);
    });
    solveBtn.addEventListener('click', solve);
    solveIn.addEventListener('keydown', (e) => e.key === 'Enter' && solve());
    $('#wg-new').addEventListener('click', reset);
    void solveRow;
  }

  initDice();
  initPicker();
  initTambola();
  initBottle();
  initCoin();
  initWord();
})();
