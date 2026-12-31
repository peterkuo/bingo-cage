'use strict';

// Pure Bingo logic helpers (also exported for unit tests in Node).
const BingoCore = (() => {
  const COLUMNS = ['B', 'I', 'N', 'G', 'O'];
  const WIN_LINES = [
    [0, 1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [15, 16, 17, 18, 19], [20, 21, 22, 23, 24],
    [0, 5, 10, 15, 20], [1, 6, 11, 16, 21], [2, 7, 12, 17, 22], [3, 8, 13, 18, 23], [4, 9, 14, 19, 24],
    [0, 6, 12, 18, 24], [4, 8, 12, 16, 20]
  ];

  function colOf(n) {
    if (n >= 1 && n <= 15) return 'B';
    if (n >= 16 && n <= 30) return 'I';
    if (n >= 31 && n <= 45) return 'N';
    if (n >= 46 && n <= 60) return 'G';
    if (n >= 61 && n <= 75) return 'O';
    return '';
  }

  function shuffle(arr, rng = Math.random) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function generateCard(rng = Math.random) {
    const cols = [];
    for (let c = 0; c < 5; c++) {
      const pool = [];
      for (let k = 1; k <= 15; k++) pool.push(c * 15 + k);
      cols.push(shuffle(pool, rng).slice(0, 5));
    }
    const cells = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        cells.push(r === 2 && c === 2 ? 0 : cols[c][r]);
      }
    }
    const hex = Math.floor(rng() * 0xffff).toString(16).toUpperCase().padStart(4, '0');
    return { cells, code: '#' + hex };
  }

  function isValidCard(cells) {
    if (!Array.isArray(cells) || cells.length !== 25) return false;
    const seen = new Set();
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const idx = r * 5 + c;
        const val = cells[idx];
        if (idx === 12) {
          if (val !== 0) return false;
          continue;
        }
        const min = c * 15 + 1;
        const max = c * 15 + 15;
        if (!Number.isInteger(val) || val < min || val > max || seen.has(val)) return false;
        seen.add(val);
      }
    }
    return seen.size === 24;
  }

  function evaluateLines(stampedSet) {
    const lines = [];
    let reachCount = 0;
    const lineCells = new Set();
    for (const line of WIN_LINES) {
      let hits = 0;
      for (const idx of line) {
        if (idx === 12 || stampedSet.has(idx)) hits++;
      }
      if (hits === 5) {
        lines.push(line);
        for (const idx of line) lineCells.add(idx);
      } else if (hits === 4) {
        reachCount++;
      }
    }
    return { lines, lineCells, reachCount };
  }

  function sanitizeDrawn(arr) {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const out = [];
    for (const n of arr) {
      if (Number.isInteger(n) && n >= 1 && n <= 75 && !seen.has(n)) {
        seen.add(n);
        out.push(n);
      }
    }
    return out;
  }

  function pickNextBall(drawn, rng = Math.random) {
    const used = new Set(drawn);
    const pool = [];
    for (let n = 1; n <= 75; n++) {
      if (!used.has(n)) pool.push(n);
    }
    if (!pool.length) return null;
    return pool[Math.floor(rng() * pool.length)];
  }

  function stampRotation(idx, code) {
    let seed = 0;
    const s = String(code || '#0000');
    for (let i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) >>> 0;
    return (((seed + idx * 97) % 23) - 11) + 'deg';
  }

  return {
    COLUMNS,
    WIN_LINES,
    colOf,
    shuffle,
    generateCard,
    isValidCard,
    evaluateLines,
    sanitizeDrawn,
    pickNextBall,
    stampRotation
  };
})();

if (typeof module !== 'undefined' && typeof document === 'undefined') {
  module.exports = BingoCore;
}

if (typeof document !== 'undefined') {
  (() => {
    const LANG_KEY = 'bingo-cage.language';
    const STATE_KEY = 'bingo-cage.state';
    const SCHEMA_VERSION = 1;
    const el = id => document.getElementById(id);

    const language = el('language');
    const dialog = document.querySelector('dialog');
    const crashBanner = el('crashBanner');
    const toastEl = el('toast');

    let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
    try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

    el('version').textContent = RELEASE;
    language.add(new Option('', 'auto'));
    for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

    function currentLang() {
      return choice || detectLanguage(navigator.languages, navigator.language);
    }

    function t(key, vars) {
      const dict = messages[currentLang()] || messages.en;
      let str = dict[key] ?? messages.en[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) str = str.replaceAll('{' + k + '}', String(v));
      }
      return str;
    }

    function renderRichText(node, raw) {
      node.textContent = '';
      const parts = String(raw || '').split(/(\*\*[^*]+\*\*)/g);
      for (const part of parts) {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          const strong = document.createElement('strong');
          strong.textContent = part.slice(2, -2);
          node.append(strong);
        } else if (part) {
          node.append(document.createTextNode(part));
        }
      }
    }

    function readInitialModeFromHash() {
      const raw = (location.hash || '').replace(/^#/, '');
      if (!raw) return null;
      const params = new URLSearchParams(raw);
      const m = params.get('mode');
      return m === 'cage' || m === 'card' ? m : null;
    }

    function defaultState() {
      const fresh = BingoCore.generateCard();
      return {
        schemaVersion: SCHEMA_VERSION,
        mode: 'cage',
        sound: true,
        drawn: [],
        cardCells: fresh.cells,
        cardCode: fresh.code,
        stamped: [],
        stampHistory: []
      };
    }

    function loadState() {
      const fallback = defaultState();
      let raw = null;
      try { raw = localStorage.getItem(STATE_KEY); } catch { return fallback; }
      if (!raw) return fallback;
      let parsed = null;
      try { parsed = JSON.parse(raw); } catch { return fallback; }
      if (!parsed || typeof parsed !== 'object') return fallback;

      const drawn = BingoCore.sanitizeDrawn(parsed.drawn);
      const validCard = BingoCore.isValidCard(parsed.cardCells);
      const cardCells = validCard ? parsed.cardCells : fallback.cardCells;
      const cardCode = validCard && typeof parsed.cardCode === 'string' && /^#[0-9A-Fa-f]{4}$/.test(parsed.cardCode)
        ? parsed.cardCode.toUpperCase()
        : fallback.cardCode;
      const stamped = validCard && Array.isArray(parsed.stamped)
        ? [...new Set(parsed.stamped.filter(i => Number.isInteger(i) && i >= 0 && i < 25 && i !== 12))]
        : [];
      const stampHistory = validCard && Array.isArray(parsed.stampHistory)
        ? parsed.stampHistory.filter(i => Number.isInteger(i) && i >= 0 && i < 25 && i !== 12).slice(-100)
        : [];
      return {
        schemaVersion: SCHEMA_VERSION,
        mode: parsed.mode === 'card' ? 'card' : 'cage',
        sound: typeof parsed.sound === 'boolean' ? parsed.sound : true,
        drawn,
        cardCells,
        cardCode,
        stamped,
        stampHistory
      };
    }

    const state = loadState();
    const hashMode = readInitialModeFromHash();
    if (hashMode) state.mode = hashMode;

    function saveState() {
      try {
        localStorage.setItem(STATE_KEY, JSON.stringify({
          schemaVersion: SCHEMA_VERSION,
          mode: state.mode,
          sound: state.sound,
          drawn: state.drawn,
          cardCells: state.cardCells,
          cardCode: state.cardCode,
          stamped: state.stamped,
          stampHistory: state.stampHistory.slice(-100)
        }));
      } catch {}
    }

    // Exported guard for site.js manual update checks.
    window.bingoCanApplyUpdate = () => state.drawn.length === 0 && state.stamped.length === 0;

    // Global error escape hatch so users never face a stuck white screen.
    function showCrashBanner() {
      if (crashBanner) crashBanner.hidden = false;
    }
    window.addEventListener('error', showCrashBanner);
    window.addEventListener('unhandledrejection', showCrashBanner);
    el('crashReload').onclick = () => history.go(0);

    // Toast feedback (Top Layer popover when supported, fixed overlay fallback, never shifts layout).
    let toastTimer = 0;
    function showToast(text, duration = 2200) {
      clearTimeout(toastTimer);
      toastEl.textContent = text;
      if (typeof toastEl.showPopover === 'function') {
        try { toastEl.showPopover(); } catch {}
      }
      toastEl.classList.add('is-visible');
      toastEl.setAttribute('aria-hidden', 'false');
      toastTimer = setTimeout(() => {
        toastEl.classList.remove('is-visible');
        toastEl.setAttribute('aria-hidden', 'true');
        if (typeof toastEl.hidePopover === 'function') {
          try { toastEl.hidePopover(); } catch {}
        }
      }, duration);
    }

    // Two-tap confirm state machine with auto timeout and full Toast hint for narrow buttons.
    const confirms = new Map();
    function armConfirm(key, button, labelNode, shortConfirmText, normalKey, toastHintText) {
      const existing = confirms.get(key);
      if (existing) {
        clearTimeout(existing);
        confirms.delete(key);
        button.classList.remove('is-confirm');
        labelNode.textContent = t(normalKey);
        return true;
      }
      button.classList.add('is-confirm');
      labelNode.textContent = shortConfirmText;
      if (toastHintText) showToast(toastHintText, 3200);
      const timer = setTimeout(() => {
        confirms.delete(key);
        button.classList.remove('is-confirm');
        labelNode.textContent = t(normalKey);
      }, 4000);
      confirms.set(key, timer);
      return false;
    }
    function clearConfirm(key, button, normalKey) {
      const existing = confirms.get(key);
      if (existing) {
        clearTimeout(existing);
        confirms.delete(key);
      }
      if (button) {
        button.classList.remove('is-confirm');
        const span = button.querySelector('span');
        if (span) span.textContent = t(normalKey);
      }
    }

    // Audio sync
    BingoAudio.setEnabled(state.sound);
    function syncSoundButtons() {
      for (const id of ['cageSoundBtn', 'cardSoundBtn']) {
        const btn = el(id);
        if (!btn) continue;
        btn.setAttribute('aria-pressed', state.sound ? 'true' : 'false');
        btn.setAttribute('aria-label', state.sound ? t('soundOn') : t('soundOff'));
        const onSvg = btn.querySelector('.snd-on');
        const offSvg = btn.querySelector('.snd-off');
        if (onSvg) onSvg.hidden = !state.sound;
        if (offSvg) offSvg.hidden = state.sound;
      }
    }
    function toggleSound() {
      state.sound = !state.sound;
      BingoAudio.setEnabled(state.sound);
      if (state.sound) BingoAudio.playCrankTick();
      syncSoundButtons();
      saveState();
      showToast(state.sound ? t('soundOn') : t('soundOff'));
    }

    // Build 1-75 master board DOM once and update classes in place (zero layout shift).
    const lampNodes = new Map();
    const boardEl = el('masterBoard');
    for (let c = 0; c < 5; c++) {
      const letter = BingoCore.COLUMNS[c];
      const band = document.createElement('div');
      band.className = 'board-band';
      const head = document.createElement('div');
      head.className = 'board-letter col-' + letter;
      head.textContent = letter;
      const lamps = document.createElement('div');
      lamps.className = 'board-lamps';
      for (let k = 1; k <= 15; k++) {
        const num = c * 15 + k;
        const lamp = document.createElement('div');
        lamp.className = 'lamp col-' + letter;
        lamp.textContent = String(num);
        lamp.dataset.num = String(num);
        lamp.setAttribute('aria-label', letter + ' ' + num);
        lamps.append(lamp);
        lampNodes.set(num, lamp);
      }
      band.append(head, lamps);
      boardEl.append(band);
    }

    // Build fixed 5 recent-ball slots once.
    const recentWrap = el('recentBalls');
    const recentSlots = [];
    for (let i = 0; i < 5; i++) {
      const slot = document.createElement('div');
      slot.className = 'mini-ball';
      slot.textContent = '—';
      recentWrap.append(slot);
      recentSlots.push(slot);
    }

    // Build 25 personal card cells once.
    const gridEl = el('bingoGrid');
    const cardButtons = [];
    for (let i = 0; i < 25; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bingo-cell';
      btn.dataset.idx = String(i);
      const numSpan = document.createElement('span');
      numSpan.className = 'cell-num';
      const stamp = document.createElement('span');
      stamp.className = 'ink-stamp';
      stamp.setAttribute('aria-hidden', 'true');
      btn.append(numSpan, stamp);
      if (i === 12) {
        btn.classList.add('is-free', 'is-stamped');
        btn.setAttribute('aria-pressed', 'true');
        btn.setAttribute('aria-disabled', 'true');
        btn.onclick = () => {};
      } else {
        btn.onclick = () => toggleCardCell(i);
      }
      gridEl.append(btn);
      cardButtons.push(btn);
    }

    // Cage renderer
    const cage = BingoCageRenderer.create(el('cageCanvas'), {
      onRequestDraw: () => drawNextBall()
    });

    function remainingPool() {
      const used = new Set(state.drawn);
      const out = [];
      for (let n = 1; n <= 75; n++) {
        if (!used.has(n)) out.push(n);
      }
      return out;
    }

    let lastRenderedBall = null;
    function renderCage(popBall = false) {
      const drawn = state.drawn;
      const latest = drawn.length ? drawn[drawn.length - 1] : null;
      const left = 75 - drawn.length;

      el('drawnCount').textContent = String(drawn.length).padStart(2, '0') + ' / 75';

      const hero = el('currentBall');
      hero.className = 'hero-ball';
      if (latest === null) {
        hero.classList.add('is-empty');
        el('currentLetter').textContent = '—';
        el('currentNumber').textContent = '--';
        hero.setAttribute('aria-label', t('readyToDraw'));
      } else {
        const col = BingoCore.colOf(latest);
        hero.classList.add('col-' + col);
        el('currentLetter').textContent = col;
        el('currentNumber').textContent = String(latest);
        hero.setAttribute('aria-label', t('lastBallAria', { ball: col + ' ' + latest }));
        if (popBall && latest !== lastRenderedBall) {
          void hero.offsetWidth;
          hero.classList.add('is-pop');
        }
      }
      lastRenderedBall = latest;

      const status = el('cageStatus');
      if (cage.isSpinning()) status.textContent = t('spinning');
      else if (left === 0) status.textContent = t('allDrawn');
      else status.textContent = latest === null ? t('readyToDraw') : t('remainingLabel') + ' ' + left;

      // Show up to 5 previous balls (excluding the current hero ball to avoid duplication).
      const recent = drawn.slice(0, -1).slice(-5).reverse();
      for (let i = 0; i < 5; i++) {
        const slot = recentSlots[i];
        slot.className = 'mini-ball';
        if (i < recent.length) {
          const n = recent[i];
          const c = BingoCore.colOf(n);
          slot.classList.add('is-filled', 'col-' + c);
          slot.textContent = c + n;
        } else {
          slot.textContent = '—';
        }
      }

      const calledSet = new Set(drawn);
      for (const [num, lamp] of lampNodes.entries()) {
        lamp.classList.toggle('is-called', calledSet.has(num));
        lamp.classList.toggle('is-latest', num === latest);
      }

      const busy = cage.isSpinning();
      el('drawBtn').disabled = busy || left === 0;
      el('undoDrawBtn').disabled = busy || drawn.length === 0;
      el('resetCageBtn').disabled = busy || drawn.length === 0;
    }

    function drawNextBall() {
      if (cage.isSpinning()) return;
      clearConfirm('resetCage', el('resetCageBtn'), 'newGame');
      const next = BingoCore.pickNextBall(state.drawn);
      if (next === null) {
        renderCage();
        return;
      }
      el('drawBtn').disabled = true;
      el('undoDrawBtn').disabled = true;
      el('resetCageBtn').disabled = true;
      el('cageStatus').textContent = t('spinning');

      cage.triggerDraw(next, landed => {
        state.drawn.push(landed);
        saveState();
        renderCage(true);
      });
    }

    function undoLastDraw() {
      if (cage.isSpinning() || !state.drawn.length) return;
      clearConfirm('resetCage', el('resetCageBtn'), 'newGame');
      state.drawn.pop();
      BingoAudio.playUnstamp();
      saveState();
      cage.syncBalls(remainingPool());
      renderCage(false);
    }

    function resetCage() {
      if (cage.isSpinning() || !state.drawn.length) return;
      const btn = el('resetCageBtn');
      const ok = armConfirm('resetCage', btn, btn.querySelector('span'), t('confirmShort'), 'newGame', t('confirmResetHint'));
      if (!ok) return;
      state.drawn = [];
      BingoAudio.playShuffle();
      saveState();
      cage.syncBalls(remainingPool());
      renderCage(false);
    }

    // Personal Bingo Card rendering
    let prevLineCount = 0;
    function renderCard(checkNewBingo = false) {
      const stampedSet = new Set(state.stamped);
      const { lines, lineCells, reachCount } = BingoCore.evaluateLines(stampedSet);

      el('cardCode').textContent = state.cardCode;
      el('lineSummary').textContent = t('linesLabel', { n: lines.length });

      const banner = el('bingoBanner');
      const bannerText = el('bingoBannerText');
      banner.className = 'bingo-banner';
      if (lines.length > 0) {
        banner.classList.add('is-bingo');
        bannerText.textContent = t('bingoBanner', { n: lines.length });
      } else if (reachCount > 0) {
        banner.classList.add('is-reach');
        bannerText.textContent = t('reachLabel', { n: reachCount });
      } else {
        bannerText.textContent = t('tapToStamp');
      }

      if (checkNewBingo && lines.length > prevLineCount) {
        BingoAudio.playBingoChime();
      }
      prevLineCount = lines.length;

      for (let i = 0; i < 25; i++) {
        const btn = cardButtons[i];
        const numSpan = btn.querySelector('.cell-num');
        const val = state.cardCells[i];
        const colIdx = i % 5;
        const colLetter = BingoCore.COLUMNS[colIdx];
        btn.style.setProperty('--stamp-rot', BingoCore.stampRotation(i, state.cardCode));
        if (i === 12) {
          numSpan.textContent = t('freeLabel');
          btn.setAttribute('aria-label', t('freeLabel'));
          btn.classList.toggle('is-in-line', lineCells.has(i));
        } else {
          numSpan.textContent = String(val);
          const stamped = stampedSet.has(i);
          btn.classList.toggle('is-stamped', stamped);
          btn.classList.toggle('is-in-line', lineCells.has(i));
          btn.setAttribute('aria-pressed', stamped ? 'true' : 'false');
          btn.setAttribute('aria-label', t('cellAria', { col: colLetter, n: val }));
        }
      }

      // Crisp SVG ink lines across completed rows/columns/diagonals (aligned to actual cell centers)
      const svg = el('bingoLinesSvg');
      svg.textContent = '';
      const gridRect = gridEl.getBoundingClientRect();
      const useMeasured = gridRect.width > 0 && gridRect.height > 0;
      const cellCenter = idx => {
        if (useMeasured) {
          const r = cardButtons[idx].getBoundingClientRect();
          return {
            x: ((r.left + r.width / 2 - gridRect.left) / gridRect.width) * 500,
            y: ((r.top + r.height / 2 - gridRect.top) / gridRect.height) * 500
          };
        }
        return { x: (idx % 5) * 100 + 50, y: Math.floor(idx / 5) * 100 + 50 };
      };
      for (const line of lines) {
        const p1 = cellCenter(line[0]);
        const p2 = cellCenter(line[4]);
        const elLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        elLine.setAttribute('x1', p1.x.toFixed(1));
        elLine.setAttribute('y1', p1.y.toFixed(1));
        elLine.setAttribute('x2', p2.x.toFixed(1));
        elLine.setAttribute('y2', p2.y.toFixed(1));
        elLine.setAttribute('stroke', 'rgba(184, 64, 46, 0.44)');
        elLine.setAttribute('stroke-width', '7');
        elLine.setAttribute('stroke-linecap', 'round');
        svg.append(elLine);
      }

      el('undoStampBtn').disabled = state.stampHistory.length === 0;
      el('clearMarksBtn').disabled = state.stamped.length === 0;
    }

    function toggleCardCell(idx) {
      if (idx === 12) return;
      clearConfirm('clearMarks', el('clearMarksBtn'), 'clearMarks');
      clearConfirm('newCard', el('newCardBtn'), 'newCard');
      const pos = state.stamped.indexOf(idx);
      if (pos >= 0) {
        state.stamped.splice(pos, 1);
        BingoAudio.playUnstamp();
      } else {
        state.stamped.push(idx);
        BingoAudio.playStamp();
      }
      state.stampHistory.push(idx);
      if (state.stampHistory.length > 100) state.stampHistory.shift();
      saveState();
      renderCard(true);
    }

    function undoStamp() {
      if (!state.stampHistory.length) return;
      clearConfirm('clearMarks', el('clearMarksBtn'), 'clearMarks');
      clearConfirm('newCard', el('newCardBtn'), 'newCard');
      const idx = state.stampHistory.pop();
      const pos = state.stamped.indexOf(idx);
      if (pos >= 0) state.stamped.splice(pos, 1);
      else state.stamped.push(idx);
      BingoAudio.playUnstamp();
      saveState();
      renderCard(false);
    }

    function clearCardMarks() {
      if (!state.stamped.length) return;
      clearConfirm('newCard', el('newCardBtn'), 'newCard');
      const btn = el('clearMarksBtn');
      if (!armConfirm('clearMarks', btn, btn.querySelector('span'), t('confirmShort'), 'clearMarks', t('confirmClearHint'))) return;
      state.stamped = [];
      state.stampHistory = [];
      BingoAudio.playShuffle();
      saveState();
      renderCard(false);
    }

    function createNewCard() {
      clearConfirm('clearMarks', el('clearMarksBtn'), 'clearMarks');
      if (state.stamped.length > 0) {
        const btn = el('newCardBtn');
        if (!armConfirm('newCard', btn, btn.querySelector('span'), t('confirmShort'), 'newCard', t('confirmNewCardHint'))) return;
      }
      const fresh = BingoCore.generateCard();
      state.cardCells = fresh.cells;
      state.cardCode = fresh.code;
      state.stamped = [];
      state.stampHistory = [];
      prevLineCount = 0;
      BingoAudio.playShuffle();
      saveState();
      renderCard(false);
    }

    // Mode switching
    function setMode(mode) {
      state.mode = mode === 'card' ? 'card' : 'cage';
      const isCage = state.mode === 'cage';
      el('cagePanel').hidden = !isCage;
      el('cardPanel').hidden = isCage;
      el('modeCage').classList.toggle('is-active', isCage);
      el('modeCard').classList.toggle('is-active', !isCage);
      el('modeCage').setAttribute('aria-selected', isCage ? 'true' : 'false');
      el('modeCard').setAttribute('aria-selected', isCage ? 'false' : 'true');
      if (isCage) {
        cage.resize();
        cage.syncBalls(remainingPool());
      } else {
        cage.pause();
      }
      saveState();
    }

    // Share helper (R053: interactive party tool puts Share on main view).
    async function shareCard(fromCardMode) {
      let url = '';
      if (location.protocol === 'file:') {
        url = 'https://peterkuo.github.io/bingo-cage/#mode=card';
      } else {
        const u = new URL(location.href);
        u.search = '';
        u.hash = 'mode=card';
        url = u.href;
      }
      const { lines } = BingoCore.evaluateLines(new Set(state.stamped));
      const text = fromCardMode && lines.length > 0
        ? t('shareTextBingo', { n: lines.length, code: state.cardCode })
        : t('shareTextCard');
      const title = t('appTitle');

      if (navigator.share) {
        try {
          await navigator.share({ title, text, url });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url);
          showToast(t('copiedLink'));
          return;
        }
      } catch {}
      showToast(t('shareFailed'));
    }

    function translate() {
      const code = currentLang();
      const dict = messages[code];
      document.documentElement.lang = code;
      document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
      document.title = dict.appTitle;
      language.options[0].textContent = dict.auto;
      language.value = choice || 'auto';
      for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', dict[id]);
      for (const node of document.querySelectorAll('[data-text]')) node.textContent = dict[node.dataset.text];
      for (const node of document.querySelectorAll('[data-rich]')) renderRichText(node, dict[node.dataset.rich]);
      const fb = el('feedback');
      if (fb) {
        const ver = typeof RELEASE === 'string' ? RELEASE : '';
        const params = new URLSearchParams({ app: 'bingo-cage', v: ver, lang: code });
        fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
      }
      syncSoundButtons();
      renderCage(false);
      renderCard(false);
    }

    language.onchange = () => {
      choice = matchLanguage(language.value);
      try {
        if (choice) localStorage.setItem(LANG_KEY, choice);
        else localStorage.removeItem(LANG_KEY);
      } catch {}
      if (location.protocol !== 'file:') {
        const url = new URL(location.href);
        url.searchParams.delete('lang');
        history.replaceState(null, '', url);
      }
      translate();
    };

    window.addEventListener('languagechange', () => { if (!choice) translate(); });

    el('help').onclick = () => dialog.showModal();
    el('close').onclick = () => dialog.close();
    el('modeCage').onclick = () => setMode('cage');
    el('modeCard').onclick = () => setMode('card');
    el('drawBtn').onclick = () => drawNextBall();
    el('undoDrawBtn').onclick = () => undoLastDraw();
    el('cageSoundBtn').onclick = () => toggleSound();
    el('cageShareBtn').onclick = () => shareCard(false);
    el('resetCageBtn').onclick = () => resetCage();
    el('undoStampBtn').onclick = () => undoStamp();
    el('cardSoundBtn').onclick = () => toggleSound();
    el('cardShareBtn').onclick = () => shareCard(true);
    el('clearMarksBtn').onclick = () => clearCardMarks();
    el('newCardBtn').onclick = () => createNewCard();

    // Keyboard shortcuts (Space to draw in Cage mode, ? for Help, Esc closes dialog).
    document.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === '?' && !dialog.open) {
        e.preventDefault();
        dialog.showModal();
        return;
      }
      if (e.key === ' ' && !dialog.open && state.mode === 'cage') {
        if (tag === 'button') return;
        e.preventDefault();
        drawNextBall();
      }
    });

    // ResizeObserver / resize keeps brass cage razor sharp on viewport changes.
    let resizeRaf = 0;
    window.addEventListener('resize', () => {
      if (state.mode !== 'cage') return;
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => cage.resize());
    });

    // Initial render
    cage.syncBalls(remainingPool());
    prevLineCount = BingoCore.evaluateLines(new Set(state.stamped)).lines.length;
    translate();
    setMode(state.mode);
  })();
}

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
