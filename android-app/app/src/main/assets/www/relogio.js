(() => {
  'use strict';

  const topName = document.getElementById('topName');
  const bottomName = document.getElementById('bottomName');
  if (!topName || !bottomName) return;

  const topRow = topName.closest('.player');
  const bottomRow = bottomName.closest('.player');
  const flipBtn = document.getElementById('flip');
  const topBadge = topRow && topRow.querySelector('.badge');

  function makeClock(id) {
    const el = document.createElement('div');
    el.id = id;
    el.className = 'clock inactive';
    el.setAttribute('aria-label', 'Relógio');
    el.hidden = true;
    el.innerHTML =
      '<svg class="clock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="9.5"/>' +
      '<path d="M12 7v5l3.5 2"/>' +
      '</svg>' +
      '<span class="clock-time">--:--</span>';
    return el;
  }

  const topClock = makeClock('topClock');
  const bottomClock = makeClock('bottomClock');

  if (topRow) {
    const right = document.createElement('div');
    right.className = 'player-right';
    if (topBadge) right.append(topBadge);
    right.append(topClock);
    topRow.append(right);
  }

  if (bottomRow) {
    const right = document.createElement('div');
    right.className = 'player-right';
    if (flipBtn) right.append(flipBtn);
    right.append(bottomClock);
    bottomRow.append(right);
  }

  let cachedGame = null;
  let cachedTimeline = null;

  function parseInitialSeconds(pgn) {
    const m = (pgn || '').match(/\[TimeControl\s+"([^"]+)"\]/i);
    if (!m) return null;
    const tc = m[1].trim();
    if (!tc || tc === '-' || tc.includes('/')) return null;
    const base = tc.split('+')[0];
    const sec = Number(base);
    return Number.isFinite(sec) && sec > 0 ? sec : null;
  }

  function parseStartWhite(pgn) {
    const fen = (pgn || '').match(/\[FEN\s+"([^"]+)"\]/i);
    if (!fen) return true;
    const parts = fen[1].trim().split(/\s+/);
    return parts[1] !== 'b';
  }

  function parseClockValue(text) {
    const m = text.match(/\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/);
    if (!m) return null;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }

  function buildTimeline(game) {
    if (!game || !game.pgn || !game.pgn.includes('%clk')) return null;
    const pgn = game.pgn;
    const startWhite = parseStartWhite(pgn);
    const body = pgn.replace(/^\[[^\r\n]*\]\s*$/gm, ' ');
    const comments = body.match(/\{[^}]*%clk[^}]*\}/g);
    if (!comments || !comments.length) return null;

    const moveTimes = [];
    for (const c of comments) {
      const val = parseClockValue(c);
      if (val !== null) moveTimes.push(val);
    }
    if (!moveTimes.length) return null;

    const tcInitial = parseInitialSeconds(pgn);
    let initW = tcInitial;
    let initB = tcInitial;
    if (initW === null) {
      initW = startWhite ? moveTimes[0] : (moveTimes[1] ?? moveTimes[0]);
      initB = startWhite ? (moveTimes[1] ?? moveTimes[0]) : moveTimes[0];
    }

    const states = [{ w: initW, b: initB }];
    let curW = initW;
    let curB = initB;
    for (let i = 0; i < moveTimes.length; i++) {
      const whiteMoved = (i % 2 === 0) ? startWhite : !startWhite;
      if (whiteMoved) curW = moveTimes[i];
      else curB = moveTimes[i];
      states.push({ w: curW, b: curB });
    }
    return { states, startWhite };
  }

  function formatClock(sec) {
    if (!Number.isFinite(sec)) return '--:--';
    const clamped = Math.max(0, sec);
    if (clamped < 20 && Math.abs(clamped - Math.round(clamped)) > 0.001) {
      const whole = Math.floor(clamped);
      const tenths = Math.floor((clamped - whole) * 10 + 1e-6);
      return '0:' + String(whole).padStart(2, '0') + '.' + tenths;
    }
    const total = Math.floor(clamped + 1e-6);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    return m + ':' + String(s).padStart(2, '0');
  }

  function applyClock(el, seconds, isActive) {
    el.hidden = false;
    el.classList.toggle('active', isActive);
    el.classList.toggle('inactive', !isActive);
    el.querySelector('.clock-time').textContent = formatClock(seconds);
  }

  function updateClocks() {
    if (activeGame !== cachedGame) {
      cachedGame = activeGame;
      cachedTimeline = buildTimeline(activeGame);
    }

    if (!cachedTimeline) {
      topClock.hidden = true;
      bottomClock.hidden = true;
      if (topBadge) topBadge.hidden = false;
      return;
    }

    if (topBadge) topBadge.hidden = true;

    const states = cachedTimeline.states;
    const idx = Math.max(0, Math.min(cursor, states.length - 1));
    const snap = states[idx];
    const whiteToMove = (idx % 2 === 0) ? cachedTimeline.startWhite : !cachedTimeline.startWhite;
    const activeSide = whiteToMove ? 'w' : 'b';

    const topSide = flipped ? 'w' : 'b';
    const bottomSide = flipped ? 'b' : 'w';

    applyClock(topClock, snap[topSide], topSide === activeSide);
    applyClock(bottomClock, snap[bottomSide], bottomSide === activeSide);
  }

  const prevRenderBoard = window.renderBoard;
  if (typeof prevRenderBoard === 'function') {
    window.renderBoard = function () {
      const out = prevRenderBoard.apply(this, arguments);
      updateClocks();
      return out;
    };
  }

  updateClocks();
})();
