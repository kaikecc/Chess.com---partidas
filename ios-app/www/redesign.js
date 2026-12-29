(() => {
  'use strict';

  const REVIEWED_KEY = 'chess_reviewed_games_v1';
  const AVATAR_CACHE_KEY = 'chess_avatars_v1';
  const AVATAR_TTL_FOUND = 7 * 86400 * 1000;
  const AVATAR_TTL_MISS = 86400 * 1000;
  const avatarInFlight = new Map();
  let avatarCacheMem = null;

  function loadAvatarCache() {
    if (avatarCacheMem) return avatarCacheMem;
    try {
      const parsed = JSON.parse(localStorage.getItem(AVATAR_CACHE_KEY) || '{}');
      avatarCacheMem = (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (_) {
      avatarCacheMem = {};
    }
    return avatarCacheMem;
  }

  function saveAvatarCache() {
    if (!avatarCacheMem) return;
    try { localStorage.setItem(AVATAR_CACHE_KEY, JSON.stringify(avatarCacheMem)); } catch (_) {}
  }

  function renderAvatarContent(el, url, fallbackChar) {
    if (!el) return;
    const ch = (fallbackChar || '?').toUpperCase();
    if (!url) {
      el.textContent = ch;
      return;
    }
    const curImg = el.querySelector('img');
    if (curImg && curImg.getAttribute('src') === url) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => { el.textContent = ch; };
    el.replaceChildren(img);
  }

  function fetchAvatar(username) {
    const key = String(username || '').trim().toLowerCase();
    if (!key) return Promise.resolve(null);
    if (avatarInFlight.has(key)) return avatarInFlight.get(key);
    const p = fetch('https://api.chess.com/pub/player/' + encodeURIComponent(key))
      .then(r => (r.ok ? r.json() : null))
      .then(json => {
        const url = json && typeof json.avatar === 'string' && /^https?:\/\//i.test(json.avatar) ? json.avatar : null;
        const cache = loadAvatarCache();
        cache[key] = { url, ts: Date.now() };
        saveAvatarCache();
        return url;
      })
      .catch(() => null)
      .finally(() => { avatarInFlight.delete(key); });
    avatarInFlight.set(key, p);
    return p;
  }

  function applyAvatar(el, username, fallbackChar) {
    if (!el) return;
    const key = String(username || '').trim().toLowerCase();
    const ch = (fallbackChar || '?').toUpperCase();
    el.dataset.avatarUser = key;
    if (!key) {
      el.textContent = ch;
      return;
    }
    const cache = loadAvatarCache();
    const entry = cache[key];
    const now = Date.now();
    if (entry) {
      renderAvatarContent(el, entry.url, ch);
      const ttl = entry.url ? AVATAR_TTL_FOUND : AVATAR_TTL_MISS;
      if (now - (entry.ts || 0) < ttl) return;
    } else {
      el.textContent = ch;
    }
    fetchAvatar(key).then(url => {
      if (url && el.dataset.avatarUser === key) {
        renderAvatarContent(el, url, ch);
      }
    });
  }

  const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const CAP_ORDER = ['q', 'r', 'b', 'n', 'p'];
  const BASE_COUNTS = { p: 8, n: 2, b: 2, r: 2, q: 1 };

  const CLASS_ROWS = (window.GameReviewEngine ? window.GameReviewEngine.CLASSIFICATIONS : [
    { id: 'brilliant',  name: 'Brilhante',            color: '#1BACA6' },
    { id: 'great',      name: 'Ótimo',                color: '#749BBF' },
    { id: 'tricky',     name: 'Complicado',           color: '#7959E8' },
    { id: 'best',       name: 'Melhor',               color: '#81B64C' },
    { id: 'excellent',  name: 'Excelente',            color: '#81B64C' },
    { id: 'good',       name: 'Bom',                  color: '#96BC78' },
    { id: 'book',       name: 'Livro',                color: '#D5A47D' },
    { id: 'inaccuracy', name: 'Imprecisão',           color: '#F0C044' },
    { id: 'mistake',    name: 'Erro',                 color: '#FFA459' },
    { id: 'miss',       name: 'Oportunidade perdida', color: '#FF7167' },
    { id: 'blunder',    name: 'Erro grave',           color: '#FA412D' }
  ]);
  let criticalScope = 'all';

  const TIME_LABELS = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rápida', daily: 'Diária' };

  function me() {
    return (window.currentChessUser || 'kaikecc').toLowerCase();
  }

  function gameKey(g) {
    if (!g) return '';
    return g.uuid || g.url || (String(g.end_time || '') + ':' + (g.white?.username || '') + 'x' + (g.black?.username || ''));
  }

  function loadReviewedSet() {
    try {
      const v = JSON.parse(localStorage.getItem(REVIEWED_KEY) || '{}');
      return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
    } catch (_) {
      return {};
    }
  }

  function markGameReviewed(g) {
    const k = gameKey(g);
    if (!k) return;
    try {
      const map = loadReviewedSet();
      if (!map[k]) {
        map[k] = Date.now();
        localStorage.setItem(REVIEWED_KEY, JSON.stringify(map));
      }
    } catch (_) {}
  }

  function isGameReviewed(g) {
    if (!g) return false;
    if (typeof Review !== 'undefined' && Review.game === g && Review.moves.length > 0 && Review.results.length > Review.moves.length) {
      return true;
    }
    const k = gameKey(g);
    return !!(k && loadReviewedSet()[k]);
  }

  function myColorOf(g) {
    if (!g) return 'white';
    const user = me();
    if ((g.white?.username || '').toLowerCase() === user) return 'white';
    if ((g.black?.username || '').toLowerCase() === user) return 'black';
    return 'white';
  }

  function oppColorOf(g) {
    return myColorOf(g) === 'white' ? 'black' : 'white';
  }

  function formatDateTime(g) {
    if (!g || !g.end_time) return 'Data desconhecida';
    const d = new Date(g.end_time * 1000);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) +
      ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function outcomeShort(g) {
    const o = typeof gameOutcome === 'function' ? gameOutcome(g) : '';
    if (o === 'win') return { cls: 'win', text: 'Vitória' };
    if (o === 'loss') return { cls: 'loss', text: 'Derrota' };
    if (o === 'draw') return { cls: 'draw', text: 'Empate' };
    return { cls: '', text: typeof resultOf === 'function' ? resultOf(g) : '—' };
  }

  // ----- 1. Garantir aba Partidas no carregamento inicial -----
  if (window.appTabs && typeof window.appTabs.set === 'function') {
    window.appTabs.set('partida', false);
  }

  // ----- 2. Seletor rápido de partidas + navegação Anterior/Próxima + Bottom Sheet -----
  const stageInner = document.querySelector('.stage-inner');
  if (!stageInner) return;

  const qsBar = document.createElement('div');
  qsBar.className = 'rd-qs-bar';
  qsBar.innerHTML = `
    <button type="button" class="rd-qs-nav" id="rd-prev-game" aria-label="Partida anterior" title="Partida anterior (mais recente)">‹</button>
    <button type="button" class="rd-qs-btn" id="rd-open-sheet" aria-haspopup="dialog">
      <div class="rd-qs-main">
        <strong id="rd-qs-title">Carregando partidas…</strong>
        <small id="rd-qs-meta">Toque para alternar</small>
      </div>
      <span class="rd-qs-badge" id="rd-qs-badge" hidden>✓</span>
      <span class="rd-qs-caret" aria-hidden="true">▾</span>
    </button>
    <button type="button" class="rd-qs-nav" id="rd-next-game" aria-label="Próxima partida" title="Próxima partida (mais antiga)">›</button>
  `;
  stageInner.prepend(qsBar);

  // Estado vazio com ação clara para sincronizar quando não houver partidas
  const emptyCta = document.createElement('div');
  emptyCta.className = 'rd-empty-sync';
  emptyCta.id = 'rd-empty-sync';
  emptyCta.hidden = true;
  emptyCta.innerHTML = `
    <p>Nenhuma partida salva neste dispositivo ainda.</p>
    <button type="button" class="rd-cta-primary" id="rd-sync-now">↻ Baixar partidas do Chess.com</button>
  `;
  qsBar.after(emptyCta);
  emptyCta.querySelector('#rd-sync-now').onclick = () => {
    const btn = document.querySelector('header button.upload');
    if (btn) btn.click();
  };

  // Bottom sheet de histórico rápido
  const backdrop = document.createElement('div');
  backdrop.className = 'rd-sheet-backdrop';
  backdrop.hidden = true;
  backdrop.innerHTML = `
    <div class="rd-sheet" role="dialog" aria-modal="true" aria-label="Partidas recentes">
      <div class="rd-sheet-handle"></div>
      <div class="rd-sheet-head">
        <strong>Partidas recentes</strong>
        <button type="button" class="rd-sheet-close" aria-label="Fechar">✕</button>
      </div>
      <div class="rd-sheet-list" id="rd-sheet-list"></div>
    </div>
  `;
  document.body.append(backdrop);

  function closeSheet() {
    backdrop.classList.remove('open');
    setTimeout(() => { backdrop.hidden = true; }, 180);
  }

  function openSheet() {
    const list = backdrop.querySelector('#rd-sheet-list');
    list.replaceChildren();
    if (!Array.isArray(library) || !library.length) {
      const p = document.createElement('p');
      p.className = 'rd-sheet-empty';
      p.textContent = 'Nenhuma partida disponível. Baixe partidas ou abra um JSON.';
      list.append(p);
    } else {
      library.slice(0, 60).forEach((g, idx) => {
        const opp = oppColorOf(g);
        const out = outcomeShort(g);
        const reviewed = isGameReviewed(g);
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'rd-sheet-item' + (idx === selected ? ' active' : '') + (out.cls ? ' ' + out.cls : '');
        const mode = TIME_LABELS[g.time_class] || g.time_class || 'Partida';
        const rating = g[opp]?.rating ? ' (' + g[opp].rating + ')' : '';
        const oppName = player(g, opp);
        item.innerHTML = `
          <div class="rd-si-row">
            <span class="rd-si-av" aria-hidden="true"></span>
            <div class="rd-si-left">
              <strong>${oppName}${rating}</strong>
              <small>${formatDateTime(g)} · ${mode}</small>
            </div>
          </div>
          <div class="rd-si-right">
            <span class="rd-pill ${out.cls}">${out.text}</span>
            ${reviewed ? '<span class="rd-rev-tag" title="Partida revisada">✓ Revisada</span>' : ''}
          </div>
        `;
        applyAvatar(item.querySelector('.rd-si-av'), g[opp]?.username, oppName[0] || 'A');
        item.onclick = () => {
          selectGame(idx);
          closeSheet();
        };
        list.append(item);
      });
    }
    backdrop.hidden = false;
    requestAnimationFrame(() => backdrop.classList.add('open'));
  }

  qsBar.querySelector('#rd-open-sheet').onclick = openSheet;
  backdrop.querySelector('.rd-sheet-close').onclick = closeSheet;
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeSheet(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !backdrop.hidden) closeSheet();
  });

  qsBar.querySelector('#rd-prev-game').onclick = () => {
    if (!library.length) return;
    const nextIdx = selected > 0 ? selected - 1 : 0;
    if (nextIdx !== selected) selectGame(nextIdx);
  };
  qsBar.querySelector('#rd-next-game').onclick = () => {
    if (!library.length) return;
    const nextIdx = selected < library.length - 1 ? selected + 1 : library.length - 1;
    if (nextIdx !== selected) selectGame(nextIdx);
  };

  function updateQuickSelector() {
    const hasGames = Array.isArray(library) && library.length > 0 && !!activeGame;
    emptyCta.hidden = hasGames;
    qsBar.querySelector('#rd-prev-game').disabled = !hasGames || selected <= 0;
    qsBar.querySelector('#rd-next-game').disabled = !hasGames || selected >= library.length - 1;
    if (!hasGames) {
      qsBar.querySelector('#rd-qs-title').textContent = 'Nenhuma partida aberta';
      qsBar.querySelector('#rd-qs-meta').textContent = 'Toque para selecionar ou sincronize';
      qsBar.querySelector('#rd-qs-badge').hidden = true;
      return;
    }
    const opp = oppColorOf(activeGame);
    const out = outcomeShort(activeGame);
    const mode = TIME_LABELS[activeGame.time_class] || activeGame.time_class || 'Partida';
    qsBar.querySelector('#rd-qs-title').textContent = 'vs ' + player(activeGame, opp) + ' · ' + out.text;
    qsBar.querySelector('#rd-qs-meta').textContent = formatDateTime(activeGame) + ' · ' + mode + ' (' + (selected + 1) + '/' + library.length + ')';
    qsBar.querySelector('#rd-qs-badge').hidden = !isGameReviewed(activeGame);
    updatePlayerAvatars();
  }

  // ----- 3. Peças capturadas e vantagem material -----
  const reviewRow = stageInner.querySelector('.review-row') || document.getElementById('board');
  const playerRows = Array.from(stageInner.querySelectorAll('.player'));
  const topPlayerRow = playerRows[0];
  const bottomPlayerRow = playerRows[1];

  function ensurePlayerAvatar(row, id) {
    if (!row) return null;
    let av = row.querySelector('#' + id);
    if (!av) {
      av = document.createElement('span');
      av.className = 'rd-player-av';
      av.id = id;
      av.setAttribute('aria-hidden', 'true');
      const nameWrap = row.querySelector('div') || row;
      nameWrap.prepend(av);
    }
    return av;
  }

  const topAvEl = ensurePlayerAvatar(topPlayerRow, 'rd-top-av');
  const bottomAvEl = ensurePlayerAvatar(bottomPlayerRow, 'rd-bottom-av');

  function updatePlayerAvatars() {
    if (!topAvEl && !bottomAvEl) return;
    if (!activeGame) {
      if (topAvEl) { topAvEl.textContent = 'P'; delete topAvEl.dataset.avatarUser; }
      if (bottomAvEl) { bottomAvEl.textContent = 'B'; delete bottomAvEl.dataset.avatarUser; }
      return;
    }
    const topColor = flipped ? 'white' : 'black';
    const bottomColor = flipped ? 'black' : 'white';
    const topNameStr = player(activeGame, topColor);
    const botNameStr = player(activeGame, bottomColor);
    applyAvatar(topAvEl, activeGame?.[topColor]?.username, topNameStr[0] || (topColor === 'white' ? 'B' : 'P'));
    applyAvatar(bottomAvEl, activeGame?.[bottomColor]?.username, botNameStr[0] || (bottomColor === 'white' ? 'B' : 'P'));
  }

  function createCapRow(id) {
    const el = document.createElement('div');
    el.className = 'rd-cap-row';
    el.id = id;
    el.setAttribute('aria-live', 'polite');
    return el;
  }

  const topCapRow = createCapRow('rd-top-cap');
  const bottomCapRow = createCapRow('rd-bottom-cap');
  if (topPlayerRow) topPlayerRow.after(topCapRow);
  else if (reviewRow) reviewRow.before(topCapRow);
  if (bottomPlayerRow) bottomPlayerRow.after(bottomCapRow);
  else if (reviewRow) reviewRow.after(bottomCapRow);

  function computeMaterialAndCaptures(boardArr) {
    const curW = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    const curB = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    let matW = 0;
    let matB = 0;
    for (const piece of boardArr) {
      if (!piece) continue;
      const t = piece.toLowerCase();
      if (!(t in PIECE_VALUES)) continue;
      if (piece === piece.toUpperCase()) {
        if (t in curW) curW[t]++;
        matW += PIECE_VALUES[t];
      } else {
        if (t in curB) curB[t]++;
        matB += PIECE_VALUES[t];
      }
    }
    // Peças que as Brancas capturaram = faltantes das Pretas (excluindo promoções extras)
    const capturedByW = {};
    const capturedByB = {};
    for (const t of CAP_ORDER) {
      capturedByW[t] = Math.max(0, BASE_COUNTS[t] - curB[t]);
      capturedByB[t] = Math.max(0, BASE_COUNTS[t] - curW[t]);
    }
    return {
      capturedByW,
      capturedByB,
      diff: matW - matB // >0 Brancas na frente, <0 Pretas na frente
    };
  }

  function renderCapRow(el, capturedMap, capturedPieceColor, advantage) {
    el.replaceChildren();
    const wrap = document.createElement('div');
    wrap.className = 'rd-cap-icons';
    for (const t of CAP_ORDER) {
      const count = capturedMap[t] || 0;
      if (!count) continue;
      const group = document.createElement('span');
      group.className = 'rd-cap-group';
      for (let i = 0; i < count; i++) {
        const img = document.createElement('img');
        img.src = 'pecas-neo/' + capturedPieceColor + t + '.png';
        img.alt = t;
        img.loading = 'eager';
        group.append(img);
      }
      wrap.append(group);
    }
    el.append(wrap);
    if (advantage > 0) {
      const badge = document.createElement('span');
      badge.className = 'rd-mat-adv';
      badge.textContent = '+' + advantage;
      el.append(badge);
    }
  }

  function updateCaptures() {
    const state = positions && positions[cursor];
    if (!state || !Array.isArray(state.b)) return;
    const { capturedByW, capturedByB, diff } = computeMaterialAndCaptures(state.b);
    const topIsWhite = flipped;
    if (topIsWhite) {
      renderCapRow(topCapRow, capturedByW, 'b', diff > 0 ? diff : 0);
      renderCapRow(bottomCapRow, capturedByB, 'w', diff < 0 ? Math.abs(diff) : 0);
    } else {
      renderCapRow(topCapRow, capturedByB, 'w', diff < 0 ? Math.abs(diff) : 0);
      renderCapRow(bottomCapRow, capturedByW, 'b', diff > 0 ? diff : 0);
    }
  }

  // ----- 4. Botão principal verde de Revisão na tela Partidas (máquina de estados) -----
  const mainCtaWrap = document.createElement('div');
  mainCtaWrap.className = 'rd-main-cta-wrap';
  mainCtaWrap.innerHTML = `
    <button type="button" class="rd-cta-primary" id="rd-main-rv-btn">
      <span class="rd-cta-spinner" id="rd-cta-spinner" hidden aria-hidden="true"></span>
      <span class="rd-cta-label" id="rd-cta-label">Revisão de partida</span>
    </button>
    <div class="rd-cta-meta" id="rd-cta-meta" hidden></div>
    <div class="rd-cta-progress" id="rd-cta-progress" hidden>
      <div class="rd-cta-progress-bar" id="rd-cta-progress-bar"></div>
    </div>
  `;
  const timeline = stageInner.querySelector('.timeline');
  const controls = stageInner.querySelector('.controls');
  (timeline || controls || bottomCapRow).after(mainCtaWrap);

  const mainRvBtn = mainCtaWrap.querySelector('#rd-main-rv-btn');
  const mainRvSpinner = mainCtaWrap.querySelector('#rd-cta-spinner');
  const mainRvLabel = mainCtaWrap.querySelector('#rd-cta-label');
  const mainRvMeta = mainCtaWrap.querySelector('#rd-cta-meta');
  const mainRvProg = mainCtaWrap.querySelector('#rd-cta-progress');
  const mainRvBar = mainCtaWrap.querySelector('#rd-cta-progress-bar');

  const rvCta = {
    state: 'idle', // 'idle' | 'opening' | 'analyzing' | 'error'
    errorMsg: '',
    autoOpenOnFinish: false,
    startedGameKey: '',
    lastNavTab: 'partida'
  };

  function getActiveTabName() {
    if (window.appTabs && typeof window.appTabs.get === 'function') return window.appTabs.get();
    const activeBtn = document.querySelector('.m3-bottom-tab.active, .m3-top-tab.active');
    return activeBtn?.dataset?.tab || 'partida';
  }

  function isReviewRunning() {
    if (typeof window.__reviewInProgress === 'boolean') return window.__reviewInProgress;
    return !!(typeof Review !== 'undefined' && Review.worker);
  }

  function isCurrentGameAnalyzed() {
    return !!(typeof Review !== 'undefined' && Review.game === activeGame && Review.moves.length > 0 && Review.results.length > Review.moves.length);
  }

  function paintAfterFrame() {
    return new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
  }

  function tryHydrateCachedReview(game) {
    if (typeof Review === 'undefined' || !window.ReviewChess || !game || !game.pgn) return false;
    try {
      const full = new window.ReviewChess();
      full.loadPgn(game.pgn);
      const moves = full.history({ verbose: true });
      if (!moves.length || moves.length !== positions.length - 1) return false;
      const initial = moves[0].before;
      const depth = Number(Review.el('depth')?.value || 14);
      const depthCandidates = [depth, 14, 12, 10, 18].filter((v, i, a) => a.indexOf(v) === i);

      for (const d of depthCandidates) {
        let pos = 'position fen ' + initial + ' moves';
        const results = [];
        let allHit = true;
        const readOne = (k) => {
          let c = Review.cache?.get(k);
          if (!c) {
            try { c = JSON.parse(localStorage.getItem(k)); } catch (_) {}
          }
          return c || null;
        };
        const r0 = readOne('review17.1:' + d + ':' + pos);
        if (!r0) continue;
        results.push(r0);
        for (let i = 0; i < moves.length; i++) {
          pos += ' ' + moves[i].lan;
          const ri = readOne('review17.1:' + d + ':' + pos);
          if (!ri) { allHit = false; break; }
          results.push(ri);
        }
        if (allHit && results.length === moves.length + 1) {
          Review.game = game;
          Review.initial = initial;
          Review.moves = moves;
          Review.results = results;
          Review.preview = false;
          if (Review.el('progress')) {
            Review.el('progress').max = moves.length + 1;
            Review.el('progress').value = moves.length + 1;
          }
          Review.status('Revisão concluída · cache local');
          Review.refresh();
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  function syncReviewCta() {
    const running = isReviewRunning();
    const analyzed = isCurrentGameAnalyzed() || isGameReviewed(activeGame);

    if (running && rvCta.state !== 'analyzing') {
      rvCta.state = 'analyzing';
    } else if (!running && rvCta.state === 'analyzing') {
      if (isCurrentGameAnalyzed()) {
        const shouldOpen = rvCta.autoOpenOnFinish && rvCta.startedGameKey === gameKey(activeGame) && getActiveTabName() === 'partida';
        rvCta.state = 'idle';
        rvCta.autoOpenOnFinish = false;
        if (shouldOpen && window.appTabs && typeof window.appTabs.set === 'function') {
          window.appTabs.set('lances', true);
        }
      } else {
        const st = (typeof Review !== 'undefined' && Review.el('status')?.textContent) || '';
        if (st && !st.includes('interrompida') && /erro|falha|não|incompatível|sem lances/i.test(st)) {
          rvCta.state = 'error';
          rvCta.errorMsg = st.replace(/^Revisão:\s*/i, '').trim() || 'Não foi possível concluir a análise.';
        } else {
          rvCta.state = 'idle';
        }
        rvCta.autoOpenOnFinish = false;
      }
    }

    mainRvBtn.classList.remove('is-running', 'is-opening', 'is-error', 'is-analyzed');
    mainRvProg.classList.remove('is-indeterminate');

    if (!activeGame) {
      mainRvBtn.disabled = true;
      mainRvSpinner.hidden = true;
      mainRvProg.hidden = true;
      mainRvMeta.hidden = true;
      mainRvLabel.textContent = 'Revisão de partida';
      return;
    }

    if (rvCta.state === 'opening') {
      mainRvBtn.disabled = true;
      mainRvBtn.setAttribute('aria-busy', 'true');
      mainRvBtn.classList.add('is-opening');
      mainRvSpinner.hidden = false;
      mainRvLabel.textContent = 'Abrindo revisão...';
      mainRvMeta.textContent = 'Aguarde, você não precisa clicar novamente.';
      mainRvMeta.hidden = false;
      mainRvProg.hidden = false;
      mainRvProg.classList.add('is-indeterminate');
      mainRvBar.style.width = '45%';
      return;
    }

    if (rvCta.state === 'analyzing') {
      mainRvBtn.disabled = true;
      mainRvBtn.setAttribute('aria-busy', 'true');
      mainRvBtn.classList.add('is-running');
      mainRvSpinner.hidden = false;
      mainRvLabel.textContent = 'Analisando partida...';
      mainRvProg.hidden = false;

      const pEl = typeof Review !== 'undefined' ? Review.el('progress') : null;
      const totalMoves = Math.max(0, (typeof Review !== 'undefined' && Review.moves.length) ? Review.moves.length : (pEl && pEl.max > 1 ? pEl.max - 1 : 0));
      const doneMoves = Math.max(0, Math.min(totalMoves, pEl ? Math.max(0, pEl.value - 1) : 0));
      const statusTxt = (typeof Review !== 'undefined' && Review.el('status')?.textContent) || '';

      if (totalMoves > 0 && pEl && pEl.value > 0) {
        const pct = Math.min(100, Math.round((doneMoves / totalMoves) * 100));
        mainRvBar.style.width = pct + '%';
        mainRvMeta.textContent = `${doneMoves} de ${totalMoves} lances · ${pct}% · aguarde`;
        mainRvMeta.hidden = false;
      } else {
        mainRvProg.classList.add('is-indeterminate');
        mainRvBar.style.width = '35%';
        mainRvMeta.textContent = statusTxt || 'Iniciando motor — não precisa clicar novamente.';
        mainRvMeta.hidden = false;
      }
      return;
    }

    if (rvCta.state === 'error') {
      mainRvBtn.disabled = false;
      mainRvBtn.removeAttribute('aria-busy');
      mainRvBtn.classList.add('is-error');
      mainRvSpinner.hidden = true;
      mainRvProg.hidden = true;
      mainRvLabel.textContent = 'Tentar novamente';
      mainRvMeta.textContent = rvCta.errorMsg || 'Falha ao abrir revisão.';
      mainRvMeta.hidden = false;
      return;
    }

    mainRvBtn.disabled = false;
    mainRvBtn.removeAttribute('aria-busy');
    mainRvBtn.classList.toggle('is-analyzed', analyzed);
    mainRvSpinner.hidden = true;
    mainRvProg.hidden = true;
    mainRvMeta.hidden = true;
    mainRvLabel.textContent = analyzed ? 'Ver revisão' : 'Revisão de partida';
  }

  mainRvBtn.onclick = async () => {
    if (!activeGame || rvCta.state === 'opening' || rvCta.state === 'analyzing' || isReviewRunning()) return;
    if (typeof Review === 'undefined') return;

    // Feedback síncrono imediato (cinza + bloqueio) antes de qualquer await para evitar duplo clique
    mainRvBtn.disabled = true;
    mainRvBtn.classList.add('is-opening');
    mainRvBtn.setAttribute('aria-busy', 'true');
    const targetGame = activeGame;
    const targetKey = gameKey(targetGame);
    rvCta.errorMsg = '';

    // 1. Já carregada em memória: feedback imediato e abre direto a aba Lances
    if (isCurrentGameAnalyzed()) {
      rvCta.state = 'opening';
      syncReviewCta();
      await paintAfterFrame();
      rvCta.state = 'idle';
      syncReviewCta();
      if (window.appTabs && typeof window.appTabs.set === 'function') {
        window.appTabs.set('lances', true);
      }
      return;
    }

    // 2. Marcada como revisada: tentar hidratar do cache local sem reexecutar Stockfish
    if (isGameReviewed(targetGame)) {
      rvCta.state = 'opening';
      syncReviewCta();
      await paintAfterFrame();
      try {
        await Review.load();
        if (activeGame !== targetGame) {
          rvCta.state = 'idle';
          syncReviewCta();
          return;
        }
        const hydrated = tryHydrateCachedReview(targetGame);
        if (hydrated) {
          rvCta.state = 'idle';
          syncReviewCta();
          if (window.appTabs && typeof window.appTabs.set === 'function') {
            window.appTabs.set('lances', true);
          }
          return;
        }
      } catch (e) {
        rvCta.state = 'error';
        rvCta.errorMsg = e?.message || 'Não foi possível carregar os dados salvos da revisão.';
        syncReviewCta();
        return;
      }
    }

    // 3. Ainda não analisada (ou cache incompleto): iniciar análise assíncrona com progresso real
    rvCta.state = 'analyzing';
    rvCta.autoOpenOnFinish = true;
    rvCta.startedGameKey = targetKey;
    syncReviewCta();
    await paintAfterFrame();
    try {
      const p = Review.start();
      if (p && typeof p.then === 'function') {
        p.finally(() => {
          syncReviewCta();
          updateReviewCard();
        });
      }
    } catch (e) {
      rvCta.state = 'error';
      rvCta.autoOpenOnFinish = false;
      rvCta.errorMsg = e?.message || 'Falha ao iniciar a análise da partida.';
      syncReviewCta();
    }
  };

  // ----- 5. Aba Lances — Estado centralizado e dois modos (Resumo | Lista de lances) -----
  const detail = document.querySelector('.detail');
  const reviewState = {
    game: null,
    entries: [],
    playerFilter: 'all', // 'all' | 'me' | 'opp'
    clsFilter: '',       // '' | id das 11 classificações
    selectedPly: 0,
    navIndex: -1,
    mode: 'summary',     // 'summary' | 'list'
    scrollTop: 0
  };

  function buildAnalyzedEntries() {
    if (typeof Review === 'undefined' || Review.game !== activeGame || !Review.moves.length || Review.results.length <= 1) {
      return [];
    }
    const myColor = myColorOf(activeGame);
    const mySideLetter = myColor === 'white' ? 'w' : 'b';
    const out = [];
    for (let i = 1; i <= Review.moves.length; i++) {
      const m = Review.moves[i - 1];
      const k = Review.classify(i);
      const evalBefore = Review.results[i - 1] || null;
      const evalAfter = Review.results[i] || null;
      if (!m || !k) continue;
      const id = k.id || (window.GameReviewEngine ? window.GameReviewEngine.getMeta(k.name).id : k.name);
      const bestSan = evalBefore && evalBefore.pv && evalBefore.pv.length
        ? Review.pvSAN(m.before, evalBefore.pv.slice(0, 1))
        : '';
      out.push({
        ply: i,
        moveNumber: Math.floor((i - 1) / 2) + 1,
        isBlack: m.color === 'b',
        isMine: m.color === mySideLetter,
        move: m,
        cls: { ...k, id, expectedScoreLoss: (k.expectedScoreLoss ?? (k.loss / 100)) },
        evalBefore,
        evalAfter,
        bestSan
      });
    }
    return out;
  }

  function getFilteredEntries() {
    return reviewState.entries.filter(e => {
      if (reviewState.playerFilter === 'me' && !e.isMine) return false;
      if (reviewState.playerFilter === 'opp' && e.isMine) return false;
      if (reviewState.clsFilter && e.cls.id !== reviewState.clsFilter) return false;
      return true;
    });
  }

  const rvCard = document.createElement('section');
  rvCard.className = 'rd-rv-card';
  rvCard.innerHTML = `
    <div class="rd-rv-head">
      <span class="rd-rv-opening" id="rd-rv-opening">Revisão de partida</span>
      <button type="button" class="rd-gear-btn" id="rd-gear-btn" aria-label="Opções da revisão" title="Opções">⚙</button>
    </div>
    <div class="rd-mode-seg" role="tablist" aria-label="Modo da revisão">
      <button type="button" role="tab" class="active" data-mode="summary">Resumo</button>
      <button type="button" role="tab" data-mode="list">Lista de lances</button>
    </div>

    <div class="rd-mode-pane" id="rd-pane-summary">
      <div class="rd-rv-players">
        <div class="rd-rv-player" id="rd-rv-me">
          <span class="rd-avatar" id="rd-rv-me-av">J</span>
          <strong id="rd-rv-me-name">Jogador</strong>
          <small id="rd-rv-me-rat"></small>
          <div class="rd-acc" id="rd-rv-me-acc">—</div>
          <span class="rd-acc-lbl">Precisão estimada</span>
        </div>
        <div class="rd-rv-vs">VS</div>
        <div class="rd-rv-player" id="rd-rv-opp">
          <span class="rd-avatar opp" id="rd-rv-opp-av">A</span>
          <strong id="rd-rv-opp-name">Adversário</strong>
          <small id="rd-rv-opp-rat"></small>
          <div class="rd-acc" id="rd-rv-opp-acc">—</div>
          <span class="rd-acc-lbl">Precisão estimada</span>
        </div>
      </div>
      <div class="rd-rv-chart-slot" id="rd-rv-chart-slot"></div>
      <div class="rd-rv-actions">
        <button type="button" class="rd-cta-primary" id="rd-rv-start">Iniciar revisão</button>
        <button type="button" class="rd-btn-sec" id="rd-rv-stop" hidden>Parar</button>
      </div>
      <div class="rd-rv-status" id="rd-rv-status" hidden></div>
      <table class="rd-cls-table rd-cls-compact" aria-label="Comparação de classificações">
        <thead>
          <tr>
            <th class="num-col" id="rd-th-me">Jogador</th>
            <th class="mid-col">Classificação</th>
            <th class="num-col" id="rd-th-opp">Adversário</th>
          </tr>
        </thead>
        <tbody id="rd-cls-body"></tbody>
      </table>
    </div>

    <div class="rd-mode-pane" id="rd-pane-list" hidden>
      <div class="rd-list-filters">
        <div class="rd-scope-chips" id="rd-scope-chips">
          <button type="button" class="active" data-scope="all">Todos</button>
          <button type="button" data-scope="me">Meus</button>
          <button type="button" data-scope="opp">Adversário</button>
        </div>
        <div class="rd-list-filter-row">
          <select id="rd-cls-filter" aria-label="Filtrar por classificação">
            <option value="">Todas as classificações</option>
          </select>
          <button type="button" class="rd-btn-sec rd-btn-clear" id="rd-clear-filters">Limpar</button>
        </div>
        <div class="rd-list-meta" id="rd-list-meta">0 lances</div>
      </div>

      <div class="rd-nav-focus" id="rd-nav-focus" hidden>
        <div class="rd-nav-focus-head">
          <span id="rd-nav-counter">Lance 1 de 1</span>
          <button type="button" class="rd-link-btn" id="rd-open-board">Ver no tabuleiro</button>
        </div>
        <div class="rd-nav-focus-detail" id="rd-nav-detail"></div>
        <div class="rd-nav-focus-controls">
          <button type="button" class="rd-btn-sec" id="rd-f-first" aria-label="Primeiro lance filtrado">|◀</button>
          <button type="button" class="rd-btn-sec" id="rd-f-prev" aria-label="Lance filtrado anterior">◀</button>
          <button type="button" class="rd-btn-sec" id="rd-f-next" aria-label="Próximo lance filtrado">▶</button>
          <button type="button" class="rd-btn-sec" id="rd-f-last" aria-label="Último lance filtrado">▶|</button>
        </div>
      </div>

      <div class="rd-move-list" id="rd-move-list"></div>
    </div>
  `;

  // Popular opções do filtro de classificação com as 11 classificações
  const clsFilterSel = rvCard.querySelector('#rd-cls-filter');
  CLASS_ROWS.forEach(r => {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = r.name;
    clsFilterSel.append(opt);
  });

  // Painel compacto de opções da revisão (engrenagem) com "Reanalisar partida"
  const gearModal = document.createElement('div');
  gearModal.className = 'rd-sheet-backdrop';
  gearModal.hidden = true;
  gearModal.innerHTML = `
    <div class="rd-sheet" role="dialog" aria-modal="true" aria-label="Opções da revisão">
      <div class="rd-sheet-handle"></div>
      <div class="rd-sheet-head"><strong>Opções da revisão</strong><button type="button" class="rd-sheet-close" id="rd-gear-close" aria-label="Fechar">✕</button></div>
      <div class="rd-gear-body">
        <label><span>Profundidade</span><select id="rd-set-depth"><option value="10">Rápida (10)</option><option value="12">Equilibrada (12)</option><option value="14">Normal (14)</option><option value="18">Profunda (18)</option></select></label>
        <label class="rd-check"><input type="checkbox" id="rd-set-arrows"> <span>Mostrar setas do treinador</span></label>
        <label class="rd-check"><input type="checkbox" id="rd-set-coach"> <span>Mostrar explicações (Coach)</span></label>
        <button type="button" class="rd-btn-sec" id="rd-reanalyze-btn">↻ Reanalisar partida com Stockfish</button>
      </div>
    </div>
  `;
  document.body.append(gearModal);
  const grSettings = window.GameReviewEngine ? window.GameReviewEngine.loadSettings() : { depth: 12, showArrows: true, showCoach: true };
  gearModal.querySelector('#rd-set-depth').value = String(grSettings.depth || 12);
  gearModal.querySelector('#rd-set-arrows').checked = grSettings.showArrows !== false;
  gearModal.querySelector('#rd-set-coach').checked = grSettings.showCoach !== false;
  const closeGear = () => { gearModal.classList.remove('open'); setTimeout(() => { gearModal.hidden = true; }, 180); };
  rvCard.querySelector('#rd-gear-btn').onclick = () => { gearModal.hidden = false; requestAnimationFrame(() => gearModal.classList.add('open')); };
  gearModal.querySelector('#rd-gear-close').onclick = closeGear;
  gearModal.addEventListener('click', (e) => { if (e.target === gearModal) closeGear(); });
  gearModal.querySelector('#rd-set-depth').onchange = (e) => {
    grSettings.depth = Number(e.target.value) || 12;
    const oldDepth = document.getElementById('rv-depth');
    if (oldDepth) oldDepth.value = String(grSettings.depth === 12 ? 14 : grSettings.depth);
    window.GameReviewEngine?.saveSettings(grSettings);
  };
  gearModal.querySelector('#rd-set-arrows').onchange = (e) => {
    grSettings.showArrows = e.target.checked;
    const oldArrows = document.getElementById('rv-arrows');
    if (oldArrows) { oldArrows.checked = grSettings.showArrows; oldArrows.dispatchEvent(new Event('change')); }
    window.GameReviewEngine?.saveSettings(grSettings);
  };
  gearModal.querySelector('#rd-set-coach').onchange = (e) => {
    grSettings.showCoach = e.target.checked;
    window.GameReviewEngine?.saveSettings(grSettings);
    renderMoveList();
  };
  gearModal.querySelector('#rd-reanalyze-btn').onclick = () => {
    closeGear();
    if (typeof Review !== 'undefined') {
      Review.start();
      setReviewMode('summary');
    }
  };

  if (detail) {
    detail.prepend(rvCard);
    if (typeof Review !== 'undefined' && Review.chart) {
      rvCard.querySelector('#rd-rv-chart-slot').append(Review.chart);
    }
  }

  function setReviewMode(mode) {
    const listEl = rvCard.querySelector('#rd-move-list');
    if (reviewState.mode === 'list' && listEl) reviewState.scrollTop = listEl.scrollTop;
    reviewState.mode = mode === 'list' ? 'list' : 'summary';
    rvCard.querySelectorAll('.rd-mode-seg button').forEach(b => {
      const active = b.dataset.mode === reviewState.mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    rvCard.querySelector('#rd-pane-summary').hidden = reviewState.mode !== 'summary';
    rvCard.querySelector('#rd-pane-list').hidden = reviewState.mode !== 'list';
    if (reviewState.mode === 'list') {
      renderMoveList();
      if (listEl) listEl.scrollTop = reviewState.scrollTop;
    } else if (typeof Review !== 'undefined' && Review.drawGraph) {
      requestAnimationFrame(() => Review.drawGraph());
    }
  }

  rvCard.querySelectorAll('.rd-mode-seg button').forEach(b => {
    b.onclick = () => setReviewMode(b.dataset.mode);
  });

  rvCard.querySelector('#rd-rv-start').onclick = () => {
    if (typeof Review === 'undefined') return;
    if (isCurrentGameAnalyzed()) {
      setReviewMode('list');
      return;
    }
    Review.start();
  };

  rvCard.querySelector('#rd-rv-stop').onclick = () => {
    if (typeof Review === 'undefined') return;
    Review.cancel();
    Review.status('Análise interrompida');
    updateReviewCard();
    syncReviewCta();
  };

  function openFilteredList(playerFilter, clsFilter) {
    reviewState.playerFilter = playerFilter;
    reviewState.clsFilter = clsFilter;
    reviewState.navIndex = -1;
    reviewState.scrollTop = 0;
    syncFilterControls();
    setReviewMode('list');
    const filtered = getFilteredEntries();
    if (filtered.length) selectFilteredIndex(0, false);
  }

  function syncFilterControls() {
    rvCard.querySelectorAll('#rd-scope-chips button').forEach(b => {
      b.classList.toggle('active', b.dataset.scope === reviewState.playerFilter);
    });
    clsFilterSel.value = reviewState.clsFilter || '';
  }

  rvCard.querySelectorAll('#rd-scope-chips button').forEach(btn => {
    btn.onclick = () => {
      reviewState.playerFilter = btn.dataset.scope;
      reviewState.navIndex = -1;
      syncFilterControls();
      renderMoveList();
    };
  });

  clsFilterSel.onchange = () => {
    reviewState.clsFilter = clsFilterSel.value;
    reviewState.navIndex = -1;
    renderMoveList();
  };

  rvCard.querySelector('#rd-clear-filters').onclick = () => {
    reviewState.playerFilter = 'all';
    reviewState.clsFilter = '';
    reviewState.navIndex = -1;
    syncFilterControls();
    renderMoveList();
  };

  function formatEvalText(s) {
    if (!s) return '—';
    if (s.mate !== null && s.mate !== undefined) {
      const sign = s.mate < 0 ? '-' : '';
      return sign + 'M' + Math.abs(s.mate);
    }
    if (typeof s.cp === 'number') {
      return (s.cp >= 0 ? '+' : '') + (s.cp / 100).toFixed(1);
    }
    return '—';
  }

  function selectFilteredIndex(idx, jumpToBoardTab) {
    const filtered = getFilteredEntries();
    if (!filtered.length) return;
    const clamped = Math.max(0, Math.min(idx, filtered.length - 1));
    reviewState.navIndex = clamped;
    const entry = filtered[clamped];
    reviewState.selectedPly = entry.ply;
    stopPlay();
    go(entry.ply);
    renderMoveList();
    if (jumpToBoardTab && window.appTabs) window.appTabs.set('partida', true);
  }

  rvCard.querySelector('#rd-f-first').onclick = () => selectFilteredIndex(0, false);
  rvCard.querySelector('#rd-f-prev').onclick = () => selectFilteredIndex((reviewState.navIndex <= 0 ? 0 : reviewState.navIndex - 1), false);
  rvCard.querySelector('#rd-f-next').onclick = () => {
    const filtered = getFilteredEntries();
    const next = reviewState.navIndex < 0 ? 0 : Math.min(filtered.length - 1, reviewState.navIndex + 1);
    selectFilteredIndex(next, false);
  };
  rvCard.querySelector('#rd-f-last').onclick = () => selectFilteredIndex(getFilteredEntries().length - 1, false);
  rvCard.querySelector('#rd-open-board').onclick = () => {
    if (window.appTabs) window.appTabs.set('partida', true);
  };

  function renderMoveList() {
    const listBox = rvCard.querySelector('#rd-move-list');
    const metaEl = rvCard.querySelector('#rd-list-meta');
    const focusEl = rvCard.querySelector('#rd-nav-focus');
    const filtered = getFilteredEntries();

    metaEl.textContent = filtered.length === 1 ? '1 lance encontrado' : `${filtered.length} lances encontrados`;
    listBox.replaceChildren();

    if (!reviewState.entries.length) {
      focusEl.hidden = true;
      const p = document.createElement('p');
      p.className = 'rd-sheet-empty';
      p.textContent = 'Nenhum lance analisado ainda. Inicie a revisão no Resumo.';
      listBox.append(p);
      return;
    }

    if (!filtered.length) {
      focusEl.hidden = true;
      const p = document.createElement('p');
      p.className = 'rd-sheet-empty';
      p.textContent = 'Nenhum lance corresponde aos filtros selecionados.';
      listBox.append(p);
      return;
    }

    // Atualizar barra de navegação interativa
    const activeIdx = reviewState.navIndex >= 0 && reviewState.navIndex < filtered.length
      ? reviewState.navIndex
      : filtered.findIndex(e => e.ply === cursor);
    if (activeIdx >= 0) {
      reviewState.navIndex = activeIdx;
      const entry = filtered[activeIdx];
      focusEl.hidden = false;
      rvCard.querySelector('#rd-nav-counter').textContent = `Lance ${activeIdx + 1} de ${filtered.length}`;
      const evalTxt = formatEvalText(entry.evalAfter);
      const explain = grSettings.showCoach !== false && window.GameReviewEngine
        ? window.GameReviewEngine.explainEntry(entry, entry.bestSan)
        : '';
      const bestLine = entry.bestSan && entry.move.san !== entry.bestSan ? ` · Melhor: ${entry.bestSan}` : '';
      rvCard.querySelector('#rd-nav-detail').innerHTML =
        `<strong>${entry.moveNumber}${entry.isBlack ? '…' : '.'} ${entry.move.san}</strong> · ` +
        `<span style="color:${entry.cls.color}">${entry.cls.name}</span> · ` +
        `<span>${evalTxt}</span>${bestLine}` +
        (explain ? `<div class="rd-nav-explain">${explain}</div>` : '');
      rvCard.querySelector('#rd-f-first').disabled = activeIdx === 0;
      rvCard.querySelector('#rd-f-prev').disabled = activeIdx === 0;
      rvCard.querySelector('#rd-f-next').disabled = activeIdx >= filtered.length - 1;
      rvCard.querySelector('#rd-f-last').disabled = activeIdx >= filtered.length - 1;
    } else {
      focusEl.hidden = true;
    }

    filtered.forEach((entry, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rd-move-row' + (entry.ply === cursor ? ' active' : '');
      const svg = window.MoveClassificationIcon ? window.MoveClassificationIcon.svg(entry.cls.id) : '';
      const who = entry.isMine ? 'Você' : 'Adv.';
      btn.innerHTML =
        `<span class="rd-mr-num">${entry.moveNumber}${entry.isBlack ? '…' : '.'}</span>` +
        `<span class="rd-mr-san">${entry.move.san}</span>` +
        `<span class="rd-mr-who ${entry.isMine ? 'me' : 'opp'}">${who}</span>` +
        `<span class="rd-mr-cls"><span class="rd-tbl-icon" style="background:${entry.cls.color}">${svg}</span><span>${entry.cls.name}</span></span>` +
        `<span class="rd-mr-eval">${formatEvalText(entry.evalAfter)}</span>`;
      btn.onclick = () => selectFilteredIndex(idx, false);
      listBox.append(btn);
    });
  }

  function updateReviewCard() {
    if (reviewState.game !== activeGame) {
      reviewState.game = activeGame;
      reviewState.entries = [];
      reviewState.playerFilter = 'all';
      reviewState.clsFilter = '';
      reviewState.navIndex = -1;
      reviewState.scrollTop = 0;
      syncFilterControls();
    }

    const myColor = myColorOf(activeGame);
    const oppColor = oppColorOf(activeGame);
    const mySideLetter = myColor === 'white' ? 'w' : 'b';
    const oppSideLetter = oppColor === 'white' ? 'w' : 'b';
    const myName = activeGame ? player(activeGame, myColor) : 'Jogador';
    const oppName = activeGame ? player(activeGame, oppColor) : 'Adversário';

    applyAvatar(rvCard.querySelector('#rd-rv-me-av'), activeGame?.[myColor]?.username, myName[0] || 'J');
    applyAvatar(rvCard.querySelector('#rd-rv-opp-av'), activeGame?.[oppColor]?.username, oppName[0] || 'A');
    rvCard.querySelector('#rd-rv-me-name').textContent = myName;
    rvCard.querySelector('#rd-rv-opp-name').textContent = oppName;
    rvCard.querySelector('#rd-rv-me-rat').textContent = activeGame?.[myColor]?.rating || '';
    rvCard.querySelector('#rd-rv-opp-rat').textContent = activeGame?.[oppColor]?.rating || '';
    rvCard.querySelector('#rd-th-me').textContent = myName.length > 10 ? myName.slice(0, 9) + '…' : myName;
    rvCard.querySelector('#rd-th-opp').textContent = oppName.length > 10 ? oppName.slice(0, 9) + '…' : oppName;

    reviewState.entries = buildAnalyzedEntries();
    const hasResults = reviewState.entries.length > 0;
    const running = isReviewRunning();
    const completed = isCurrentGameAnalyzed();
    if (completed) markGameReviewed(activeGame);

    const statusEl = rvCard.querySelector('#rd-rv-status');
    const startBtn = rvCard.querySelector('#rd-rv-start');
    const stopBtn = rvCard.querySelector('#rd-rv-stop');

    if (running) {
      statusEl.hidden = false;
      statusEl.textContent = Review.el('status')?.textContent || 'Analisando…';
      startBtn.hidden = true;
      stopBtn.hidden = false;
    } else {
      statusEl.hidden = true;
      startBtn.hidden = false;
      stopBtn.hidden = true;
      startBtn.textContent = completed ? 'Continuar revisão' : 'Iniciar revisão';
    }

    const openingEl = rvCard.querySelector('#rd-rv-opening');
    if (hasResults && typeof Review !== 'undefined' && Review.openingInfo) {
      const op = Review.openingInfo();
      openingEl.textContent = op.name ? `${op.eco ? op.eco + ' · ' : ''}${op.name}` : 'Revisão de partida';
    } else {
      openingEl.textContent = 'Revisão de partida';
    }

    // Precisão estimada (CAPS2-inspired) e contagem por ID das 11 classificações
    const meCounts = {};
    const oppCounts = {};
    for (const e of reviewState.entries) {
      if (e.isMine) meCounts[e.cls.id] = (meCounts[e.cls.id] || 0) + 1;
      else oppCounts[e.cls.id] = (oppCounts[e.cls.id] || 0) + 1;
    }
    const meAccNum = window.GameReviewEngine ? window.GameReviewEngine.calculateAccuracy(reviewState.entries, mySideLetter) : null;
    const oppAccNum = window.GameReviewEngine ? window.GameReviewEngine.calculateAccuracy(reviewState.entries, oppSideLetter) : null;
    rvCard.querySelector('#rd-rv-me-acc').textContent = meAccNum !== null ? meAccNum.toFixed(1) + '%' : '—';
    rvCard.querySelector('#rd-rv-opp-acc').textContent = oppAccNum !== null ? oppAccNum.toFixed(1) + '%' : '—';

    // Tabela comparativa compacta: clique no número (jogador/adv) ou no nome (ambos) abre Lista de lances filtrada
    const tbody = rvCard.querySelector('#rd-cls-body');
    tbody.replaceChildren();
    for (const row of CLASS_ROWS) {
      const myN = meCounts[row.id] || 0;
      const oppN = oppCounts[row.id] || 0;
      const totalN = myN + oppN;
      const tr = document.createElement('tr');

      const tdMe = document.createElement('td');
      tdMe.className = 'num-col';
      const btnMe = document.createElement('button');
      btnMe.type = 'button';
      btnMe.className = 'rd-cls-num' + (myN > 0 ? ' has' : '');
      btnMe.style.color = myN > 0 ? row.color : '';
      btnMe.textContent = String(myN);
      btnMe.disabled = !hasResults || myN === 0;
      btnMe.setAttribute('aria-label', `${row.name}: ${myN} de ${myName}`);
      btnMe.onclick = () => openFilteredList('me', row.id);
      tdMe.append(btnMe);

      const tdMid = document.createElement('td');
      tdMid.className = 'mid-col';
      const btnMid = document.createElement('button');
      btnMid.type = 'button';
      btnMid.className = 'rd-cls-mid-btn';
      btnMid.disabled = !hasResults || totalN === 0;
      btnMid.title = row.description || row.name;
      const svg = window.MoveClassificationIcon ? window.MoveClassificationIcon.svg(row.id) : '';
      btnMid.innerHTML = `<span class="rd-tbl-icon" style="background:${row.color}">${svg}</span><span>${row.name}</span>`;
      btnMid.onclick = () => openFilteredList('all', row.id);
      tdMid.append(btnMid);

      const tdOpp = document.createElement('td');
      tdOpp.className = 'num-col';
      const btnOpp = document.createElement('button');
      btnOpp.type = 'button';
      btnOpp.className = 'rd-cls-num' + (oppN > 0 ? ' has' : '');
      btnOpp.style.color = oppN > 0 ? row.color : '';
      btnOpp.textContent = String(oppN);
      btnOpp.disabled = !hasResults || oppN === 0;
      btnOpp.setAttribute('aria-label', `${row.name}: ${oppN} de ${oppName}`);
      btnOpp.onclick = () => openFilteredList('opp', row.id);
      tdOpp.append(btnOpp);

      tr.append(tdMe, tdMid, tdOpp);
      tbody.append(tr);
    }

    if (reviewState.mode === 'list') {
      renderMoveList();
    }

    // Atualizar barra vertical de avaliação (texto legível, contraste e orientação)
    updateEvalBarUI();
  }

  function updateEvalBarUI() {
    if (typeof Review === 'undefined' || !Review.bar) return;
    const scoreSpan = Review.bar.querySelector('.review-score');
    if (!scoreSpan) return;
    const s = Review.results[cursor] || null;
    if (!s) {
      scoreSpan.textContent = '—';
      Review.bar.classList.remove('score-on-top', 'score-dark-bg');
      Review.bar.classList.add('score-light-bg');
      return;
    }
    scoreSpan.textContent = formatEvalText(s);
    const whiteAdv = (s.mate !== null && s.mate !== undefined)
      ? s.mate >= 0
      : (typeof s.cp === 'number' ? s.cp >= 0 : true);
    // Sem flip: Brancas embaixo (fundo claro), Pretas em cima (fundo escuro).
    // Com flip: Brancas em cima (fundo claro), Pretas embaixo (fundo escuro).
    const onTop = flipped ? whiteAdv : !whiteAdv;
    Review.bar.classList.toggle('score-on-top', onTop);
    Review.bar.classList.toggle('score-light-bg', whiteAdv);
    Review.bar.classList.toggle('score-dark-bg', !whiteAdv);
  }

  // ----- 6. Colocar Balanço em movimento / 3D sob demanda -----
  const balPanel = document.querySelector('.balance');
  if (balPanel && !balPanel.closest('.rd-extra')) {
    const details = document.createElement('details');
    details.className = 'rd-extra';
    const summary = document.createElement('summary');
    summary.textContent = 'Balanço de movimento & 3D';
    balPanel.before(details);
    details.append(summary, balPanel);
  }

  // ----- 7. Filtros extras na Biblioteca (Modalidade e Período) + tag Revisada -----
  const filtersBox = document.querySelector('.game-filters');
  if (filtersBox && !document.getElementById('filterTimeClass')) {
    const selTime = document.createElement('select');
    selTime.id = 'filterTimeClass';
    selTime.setAttribute('aria-label', 'Modalidade');
    selTime.innerHTML = '<option value="">Todas modalidades</option><option value="bullet">Bullet</option><option value="blitz">Blitz</option><option value="rapid">Rápida</option><option value="daily">Diária</option>';

    const selPeriod = document.createElement('select');
    selPeriod.id = 'filterPeriod';
    selPeriod.setAttribute('aria-label', 'Período');
    selPeriod.innerHTML = '<option value="">Todo o período</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="365">Último ano</option>';

    filtersBox.append(selTime, selPeriod);

    const origMatches = window.matchesFilters;
    window.matchesFilters = function (g) {
      if (typeof origMatches === 'function' && !origMatches(g)) return false;
      const tc = selTime.value;
      if (tc && (g.time_class || '') !== tc) return false;
      const days = Number(selPeriod.value);
      if (days > 0) {
        const cutoff = Date.now() / 1000 - days * 86400;
        if ((g.end_time || 0) < cutoff) return false;
      }
      return true;
    };

    const onFilterChange = () => {
      if (typeof applyFilters === 'function') applyFilters();
      else if (typeof renderGames === 'function') renderGames();
    };
    selTime.addEventListener('change', onFilterChange);
    selPeriod.addEventListener('change', onFilterChange);
  }

  // ----- 8. Hooks para manter tudo sincronizado -----
  const origRenderGames = window.renderGames;
  window.renderGames = function (...args) {
    const res = origRenderGames.apply(this, args);
    // Anexar tag "Revisada" nas partidas analisadas
    const revMap = loadReviewedSet();
    const btns = document.querySelectorAll('#games .game');
    let visibleIdx = 0;
    const q = (document.getElementById('search')?.value || '').trim().toLowerCase();
    library.forEach((g) => {
      if (!window.matchesFilters(g)) return;
      const info = [player(g, 'white'), player(g, 'black'), gameDate(g), g.time_class || '', resultOf(g)].join(' ').toLowerCase();
      if (q && !info.includes(q)) return;
      const btn = btns[visibleIdx++];
      if (btn && revMap[gameKey(g)] && !btn.querySelector('.rd-rev-tag')) {
        const tag = document.createElement('span');
        tag.className = 'rd-rev-tag';
        tag.textContent = '✓ Revisada';
        btn.append(tag);
      }
    });
    updateQuickSelector();
    return res;
  };

  const origRenderBoard = window.renderBoard;
  window.renderBoard = function (...args) {
    const res = origRenderBoard.apply(this, args);
    updateCaptures();
    updateQuickSelector();
    syncReviewCta();
    updateReviewCard();
    return res;
  };

  if (typeof Review !== 'undefined' && typeof Review.refresh === 'function') {
    const origRefresh = Review.refresh;
    Review.refresh = function (...args) {
      const res = origRefresh.apply(this, args);
      syncReviewCta();
      updateReviewCard();
      return res;
    };
  }

  // Inicialização imediata
  updateQuickSelector();
  updateCaptures();
  syncReviewCta();
  updateReviewCard();
})();
