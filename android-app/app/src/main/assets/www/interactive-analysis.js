/**
 * Análise Interativa em Tempo Real + Live Engine Evaluation + MultiPV + Variation Tree
 * - Reutiliza #board, ReviewChess, StockfishManager, barra de avaliação e peças/material
 * - Preserva integralmente o PGN original, classificações, estatísticas e gráfico 3D
 * - Otimizado para Android (Motorola Edge 40): 1 Worker persistente, 1 thread, debounce 120ms,
 *   cancelamento seguro com UCI stop, descarte de respostas atrasadas e cache em sessão/IndexedDB.
 */
(() => {
  'use strict';

  const TREE_STORE_PREFIX = 'chess_var_tree_v1:';
  const DEBOUNCE_MS = 120;
  const INITIAL_BUDGET_MS = 400;
  const DEEPEN_BUDGET_MS = 1800;
  const INITIAL_DEPTH = 12;
  const DEEPEN_MAX_DEPTH = 18;
  const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const PIECE_START = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const PIECE_NAMES = { p: 'Peão', r: 'Torre', n: 'Cavalo', b: 'Bispo', q: 'Dama', k: 'Rei' };

  const state = {
    active: false,
    engineOn: true,
    showLines: true,
    selectedSq: -1,
    legalTargets: [],
    pendingPromo: null,
    // Variation tree
    rootNode: null,
    currentNode: null,
    nodeSeq: 1,
    treeKey: '',
    // Engine live state
    worker: null,
    workerSpecId: null,
    busy: false,
    searchToken: 0,
    debounceTimer: null,
    deepenTimer: null,
    lastResult: null, // { lines, depth, nps, cp, mate, bestUci, key }
    liveCache: new Map(), // key -> result
    lastLatencyMs: 0,
    searchCount: 0,
    cancelledCount: 0,
    cacheHits: 0,
    statusText: ''
  };

  function getGameId(g) {
    if (!g) return 'none';
    if (g.url) return String(g.url);
    return `${g.end_time || 0}_${g.white?.username || 'w'}_${g.black?.username || 'b'}`;
  }

  function makeNode(fen, san, uci, parent, isMain) {
    return {
      id: 'n' + (state.nodeSeq++),
      fen,
      san: san || null,
      uci: uci || null,
      parentId: parent ? parent.id : null,
      children: [],
      isMain: !!isMain
    };
  }

  function findNodeById(root, id) {
    if (!root || !id) return null;
    if (root.id === id) return root;
    for (const c of root.children) {
      const f = findNodeById(c, id);
      if (f) return f;
    }
    return null;
  }

  function getPathToNode(node) {
    const path = [];
    let cur = node;
    while (cur) {
      path.unshift(cur);
      cur = cur.parentId ? findNodeById(state.rootNode, cur.parentId) : null;
    }
    return path;
  }

  function buildUciPositionCmd(node) {
    const path = getPathToNode(node);
    const rootFen = path[0]?.fen || (typeof START !== 'undefined' ? START : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    const ucis = path.slice(1).map(n => n.uci).filter(Boolean);
    return ucis.length ? `position fen ${rootFen} moves ${ucis.join(' ')}` : `position fen ${rootFen}`;
  }

  function buildFenAtCursor() {
    if (!window.ReviewChess) return null;
    try {
      const c = new window.ReviewChess();
      if (typeof activeGame !== 'undefined' && activeGame && activeGame.pgn) {
        const fenMatch = activeGame.pgn.match(/\[FEN\s+"([^"]+)"\]/);
        if (fenMatch) c.load(fenMatch[1]);
        const target = Math.min(typeof cursor === 'number' ? cursor : 0, Array.isArray(moves) ? moves.length : 0);
        for (let i = 0; i < target; i++) {
          if (!c.move(moves[i])) break;
        }
        return c.fen();
      }
      return c.fen();
    } catch (_) {
      return null;
    }
  }

  function saveTree() {
    if (!state.treeKey || !state.rootNode) return;
    try {
      const data = { root: state.rootNode, savedAt: Date.now() };
      localStorage.setItem(TREE_STORE_PREFIX + state.treeKey, JSON.stringify(data));
    } catch (_) {}
  }

  function loadSavedTree(key) {
    try {
      const raw = JSON.parse(localStorage.getItem(TREE_STORE_PREFIX + key) || 'null');
      if (raw && raw.root && raw.root.fen) return raw.root;
    } catch (_) {}
    return null;
  }

  function deleteCurrentBranch() {
    if (!state.currentNode || !state.currentNode.parentId || state.currentNode.isMain) return false;
    const parent = findNodeById(state.rootNode, state.currentNode.parentId);
    if (!parent) return false;
    parent.children = parent.children.filter(c => c.id !== state.currentNode.id);
    state.currentNode = parent;
    saveTree();
    onPositionChanged();
    return true;
  }

  // ----- Conversão de índice do tabuleiro DOM <-> casa algébrica -----
  function idxToAlg(idx) {
    const file = String.fromCharCode(97 + (idx % 8));
    const rank = String(8 - Math.floor(idx / 8));
    return file + rank;
  }

  function algToIdx(sq) {
    if (!sq || sq.length < 2) return -1;
    const file = sq.charCodeAt(0) - 97;
    const rank = 8 - Number(sq[1]);
    if (file < 0 || file > 7 || rank < 0 || rank > 7) return -1;
    return rank * 8 + file;
  }

  function getChessForNode(node) {
    if (!window.ReviewChess || !node) return null;
    try {
      const c = new window.ReviewChess();
      c.load(node.fen);
      return c;
    } catch (_) {
      return null;
    }
  }

  function pvToSan(fen, pvUciList, maxPlies = 8) {
    if (!window.ReviewChess || !Array.isArray(pvUciList) || !pvUciList.length) return [];
    const sans = [];
    try {
      const c = new window.ReviewChess();
      c.load(fen);
      for (const uci of pvUciList.slice(0, maxPlies)) {
        const m = uci.match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/);
        if (!m) break;
        const mv = c.move({ from: m[1], to: m[2], promotion: m[3] || undefined });
        if (!mv) break;
        sans.push({ san: mv.san, uci, fenAfter: c.fen() });
      }
    } catch (_) {}
    return sans;
  }

  function formatScore(line) {
    if (!line) return '—';
    if (line.mate !== null && line.mate !== undefined) {
      return (line.mate >= 0 ? 'M' : '-M') + Math.abs(line.mate);
    }
    const v = (Number(line.cp) || 0) / 100;
    return (v >= 0 ? '+' : '') + v.toFixed(2);
  }

  // ----- UI compacta abaixo do tabuleiro -----
  let barWrap = null;
  let linesWrap = null;
  let treeWrap = null;
  let promoBox = null;

  function ensureUI() {
    if (barWrap) return;
    const stageInner = document.querySelector('.stage-inner');
    const board = document.getElementById('board');
    if (!stageInner || !board) return;

    barWrap = document.createElement('div');
    barWrap.className = 'ia-toolbar';
    barWrap.id = 'ia-toolbar';
    barWrap.innerHTML = `
      <span class="ia-badge" id="ia-badge" hidden>Análise Interativa</span>
      <button type="button" class="ia-btn" id="ia-toggle-btn" title="Ativar/desativar movimentação livre no tabuleiro">♟ Análise Interativa</button>
      <button type="button" class="ia-btn ia-btn-icon" id="ia-eng-btn" aria-pressed="true" title="Ligar/desligar engine em tempo real">⚡ Engine</button>
      <button type="button" class="ia-btn ia-btn-icon" id="ia-lines-btn" aria-pressed="true" title="Mostrar/ocultar melhores linhas">≡ Linhas</button>
      <button type="button" class="ia-btn ia-btn-icon" id="ia-undo-btn" title="Desfazer último movimento" hidden>↶</button>
      <button type="button" class="ia-btn ia-btn-return" id="ia-return-btn" hidden>Retornar à partida</button>
    `;

    linesWrap = document.createElement('section');
    linesWrap.className = 'ia-lines-panel';
    linesWrap.id = 'ia-lines-panel';
    linesWrap.hidden = true;
    linesWrap.innerHTML = `
      <div class="ia-lines-head">
        <strong id="ia-status">Pronto</strong>
        <span id="ia-meta">—</span>
      </div>
      <div id="ia-state-pill" class="ia-state-pill" hidden></div>
      <div id="ia-lines-list" class="ia-lines-list"></div>
      <div id="ia-tree-wrap" class="ia-tree-wrap" hidden>
        <div class="ia-tree-head">
          <span>Variantes</span>
          <button type="button" class="ia-mini-btn" id="ia-del-branch" title="Excluir variante atual">Excluir variante</button>
        </div>
        <div id="ia-tree-nodes" class="ia-tree-nodes"></div>
      </div>
    `;

    promoBox = document.createElement('div');
    promoBox.className = 'ia-promo-modal';
    promoBox.id = 'ia-promo-modal';
    promoBox.hidden = true;
    promoBox.innerHTML = `
      <div class="ia-promo-card">
        <span>Promover peão:</span>
        <div class="ia-promo-choices">
          <button type="button" data-p="q">♕</button>
          <button type="button" data-p="r">♖</button>
          <button type="button" data-p="b">♗</button>
          <button type="button" data-p="n">♘</button>
        </div>
      </div>
    `;

    const controls = stageInner.querySelector('.controls');
    const anchor = controls || stageInner.querySelector('.timeline') || board;
    anchor.after(barWrap, linesWrap);
    document.body.append(promoBox);

    barWrap.querySelector('#ia-toggle-btn').onclick = () => {
      if (state.active) exitAnalysis();
      else enterAnalysis(false);
    };
    barWrap.querySelector('#ia-eng-btn').onclick = () => {
      state.engineOn = !state.engineOn;
      syncToolbar();
      if (!state.engineOn) {
        cancelSearch();
        state.statusText = 'Engine pausada';
        renderLines();
      } else if (state.active) {
        scheduleEvaluation(true);
      }
    };
    barWrap.querySelector('#ia-lines-btn').onclick = () => {
      state.showLines = !state.showLines;
      syncToolbar();
      renderLines();
    };
    barWrap.querySelector('#ia-undo-btn').onclick = undoMove;
    barWrap.querySelector('#ia-return-btn').onclick = exitAnalysis;
    linesWrap.querySelector('#ia-del-branch').onclick = deleteCurrentBranch;

    promoBox.querySelectorAll('button[data-p]').forEach(btn => {
      btn.onclick = () => {
        const promo = btn.dataset.p;
        promoBox.hidden = true;
        if (state.pendingPromo) {
          const { from, to } = state.pendingPromo;
          state.pendingPromo = null;
          executeMove(from, to, promo);
        }
      };
    });

    treeWrap = linesWrap.querySelector('#ia-tree-wrap');
    attachBoardClickHandler();
    syncToolbar();
  }

  function syncToolbar() {
    if (!barWrap) return;
    const badge = barWrap.querySelector('#ia-badge');
    const toggleBtn = barWrap.querySelector('#ia-toggle-btn');
    const engBtn = barWrap.querySelector('#ia-eng-btn');
    const linesBtn = barWrap.querySelector('#ia-lines-btn');
    const undoBtn = barWrap.querySelector('#ia-undo-btn');
    const retBtn = barWrap.querySelector('#ia-return-btn');

    badge.hidden = !state.active;
    toggleBtn.classList.toggle('is-active', state.active);
    engBtn.setAttribute('aria-pressed', String(state.engineOn));
    engBtn.classList.toggle('is-active', state.engineOn);
    linesBtn.setAttribute('aria-pressed', String(state.showLines));
    linesBtn.classList.toggle('is-active', state.showLines);
    undoBtn.hidden = !state.active || !state.currentNode || !state.currentNode.parentId;
    retBtn.hidden = !state.active;
    linesWrap.hidden = !state.active;
  }

  // ----- Interação direta com as peças no tabuleiro -----
  function attachBoardClickHandler() {
    const board = document.getElementById('board');
    if (!board || board.dataset.iaBound === '1') return;
    board.dataset.iaBound = '1';
    board.addEventListener('click', (e) => {
      const sqEl = e.target.closest('.sq');
      if (!sqEl || !window.ReviewChess) return;
      const children = Array.from(board.children);
      const n = children.indexOf(sqEl);
      if (n < 0) return;
      const isFlip = typeof flipped !== 'undefined' && flipped;
      const idx = isFlip ? 63 - n : n;
      const alg = idxToAlg(idx);

      // Se não está em modo análise ainda, entra automaticamente ao clicar em uma peça própria do turno
      if (!state.active) {
        const fen = buildFenAtCursor();
        if (!fen) return;
        const c = new window.ReviewChess();
        try { c.load(fen); } catch (_) { return; }
        const piece = c.get(alg);
        if (!piece || piece.color !== c.turn()) return;
        enterAnalysis(true);
      }

      const chess = getChessForNode(state.currentNode);
      if (!chess) return;

      if (state.selectedSq === idx) {
        state.selectedSq = -1;
        state.legalTargets = [];
        paintHighlights();
        return;
      }

      // Tenta executar movimento para a casa clicada
      if (state.selectedSq >= 0) {
        const fromAlg = idxToAlg(state.selectedSq);
        const candidates = chess.moves({ square: fromAlg, verbose: true }).filter(m => m.to === alg);
        if (candidates.length) {
          const isPromo = candidates.some(m => !!m.promotion);
          if (isPromo) {
            state.pendingPromo = { from: fromAlg, to: alg };
            promoBox.hidden = false;
            return;
          }
          executeMove(fromAlg, alg);
          return;
        }
      }

      // Seleciona nova peça da vez
      const piece = chess.get(alg);
      if (piece && piece.color === chess.turn()) {
        state.selectedSq = idx;
        state.legalTargets = chess.moves({ square: alg, verbose: true }).map(m => algToIdx(m.to));
      } else {
        state.selectedSq = -1;
        state.legalTargets = [];
      }
      paintHighlights();
    });
  }

  function enterAnalysis(preserveSelection) {
    if (!window.ReviewChess) return;
    ensureUI();
    const key = getGameId(typeof activeGame !== 'undefined' ? activeGame : null);
    const curFen = buildFenAtCursor() || (typeof START !== 'undefined' ? START : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

    state.active = true;
    state.treeKey = key;
    if (!preserveSelection) {
      state.selectedSq = -1;
      state.legalTargets = [];
    }

    // Restaura árvore salva se partir da mesma raiz, senão cria nova raiz independente
    const saved = loadSavedTree(key);
    const sameRoot = saved && saved.fen === curFen;
    if (sameRoot) {
      state.rootNode = saved;
      state.currentNode = saved;
    } else {
      state.rootNode = makeNode(curFen, null, null, null, true);
      state.currentNode = state.rootNode;
    }

    document.body.classList.add('ia-mode-active');
    syncToolbar();
    onPositionChanged();
  }

  function exitAnalysis() {
    cancelSearch();
    state.active = false;
    state.selectedSq = -1;
    state.legalTargets = [];
    state.pendingPromo = null;
    if (promoBox) promoBox.hidden = true;
    document.body.classList.remove('ia-mode-active');
    clearOverlays();
    syncToolbar();
    if (typeof renderBoard === 'function') renderBoard();
    if (typeof Review !== 'undefined' && typeof Review.paint === 'function') Review.paint();
  }

  function executeMove(from, to, promotion) {
    const chess = getChessForNode(state.currentNode);
    if (!chess) return false;
    let mv;
    try {
      mv = chess.move({ from, to, promotion: promotion || undefined });
    } catch (_) {
      return false;
    }
    if (!mv) return false;

    const uci = from + to + (mv.promotion || '');
    const fenAfter = chess.fen();
    // Reutiliza filho existente se já explorado
    let next = state.currentNode.children.find(c => c.uci === uci);
    if (!next) {
      const isMainMatch = (typeof moves !== 'undefined' && state.currentNode === state.rootNode && moves[cursor] === mv.san);
      next = makeNode(fenAfter, mv.san, uci, state.currentNode, isMainMatch);
      state.currentNode.children.push(next);
      saveTree();
    }
    state.currentNode = next;
    state.selectedSq = -1;
    state.legalTargets = [];
    onPositionChanged();
    return true;
  }

  function undoMove() {
    if (!state.active || !state.currentNode || !state.currentNode.parentId) return;
    const parent = findNodeById(state.rootNode, state.currentNode.parentId);
    if (!parent) return;
    state.currentNode = parent;
    state.selectedSq = -1;
    state.legalTargets = [];
    onPositionChanged();
  }

  // ----- Renderização da posição de análise sem alterar o PGN original -----
  function renderAnalysisBoard() {
    const board = document.getElementById('board');
    if (!board || !state.currentNode || typeof fromFen !== 'function') return;
    let parsed;
    try { parsed = fromFen(state.currentNode.fen); } catch (_) { return; }
    const isFlip = typeof flipped !== 'undefined' && flipped;
    const lastUci = state.currentNode.uci || '';
    const lastFrom = lastUci ? algToIdx(lastUci.slice(0, 2)) : -1;
    const lastTo = lastUci ? algToIdx(lastUci.slice(2, 4)) : -1;
    const glyphMap = typeof icons !== 'undefined' ? icons : { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };

    board.replaceChildren();
    for (let n = 0; n < 64; n++) {
      const i = isFlip ? 63 - n : n;
      const x = i % 8, y = Math.floor(i / 8);
      const p = parsed.b[i];
      const isWhite = p && p === p.toUpperCase();
      const sq = document.createElement('div');
      sq.className = 'sq ' + ((x + y) % 2 ? 'dark' : 'light') +
        ((i === lastFrom || i === lastTo) ? ' last' : '') +
        (p ? (isWhite ? ' white' : ' black') : '');
      if (p) {
        const fb = document.createElement('span');
        fb.className = 'piece-fallback';
        fb.textContent = glyphMap[p] || p;
        fb.setAttribute('aria-hidden', 'true');
        const img = document.createElement('img');
        img.className = 'piece-image';
        img.alt = (PIECE_NAMES[p.toLowerCase()] || p) + (isWhite ? ' branco' : ' preto');
        img.onload = () => { fb.hidden = true; };
        img.onerror = () => { img.remove(); fb.removeAttribute('aria-hidden'); };
        img.src = 'pecas-neo/' + (isWhite ? 'w' : 'b') + p.toLowerCase() + '.png';
        if (img.complete && img.naturalWidth) fb.hidden = true;
        sq.append(fb, img);
      }
      if (n % 8 === 0) {
        const r = document.createElement('span');
        r.className = 'coord rank';
        r.textContent = String(8 - y);
        sq.append(r);
      }
      if (n >= 56) {
        const f = document.createElement('span');
        f.className = 'coord file';
        f.textContent = String.fromCharCode(97 + x);
        sq.append(f);
      }
      board.append(sq);
    }

    updateMaterialFromFen(parsed.b);
    paintHighlights();
    paintBestArrow();
  }

  function updateMaterialFromFen(boardArr) {
    const counts = { w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 } };
    for (const p of boardArr) {
      if (!p) continue;
      const side = p === p.toUpperCase() ? 'w' : 'b';
      counts[side][p.toLowerCase()]++;
    }
    const matW = Object.keys(PIECE_VALUES).reduce((s, k) => s + counts.w[k] * PIECE_VALUES[k], 0);
    const matB = Object.keys(PIECE_VALUES).reduce((s, k) => s + counts.b[k] * PIECE_VALUES[k], 0);
    const diff = matW - matB;
    const isFlip = typeof flipped !== 'undefined' && flipped;
    const topCap = document.getElementById('rd-cap-top');
    const botCap = document.getElementById('rd-cap-bottom');
    const renderCap = (el, capturedColor, adv) => {
      if (!el) return;
      const opp = capturedColor === 'w' ? 'w' : 'b';
      const chunks = [];
      for (const k of ['q', 'r', 'b', 'n', 'p']) {
        const missing = Math.max(0, PIECE_START[k] - counts[opp][k]);
        for (let i = 0; i < missing; i++) {
          chunks.push(`<img class="rd-cap-img" src="pecas-neo/${opp}${k}.png" alt="">`);
        }
      }
      if (adv > 0) chunks.push(`<span class="rd-cap-adv">+${adv}</span>`);
      el.innerHTML = chunks.join('');
    };
    renderCap(topCap, isFlip ? 'b' : 'w', isFlip ? (diff > 0 ? diff : 0) : (diff < 0 ? -diff : 0));
    renderCap(botCap, isFlip ? 'w' : 'b', isFlip ? (diff < 0 ? -diff : 0) : (diff > 0 ? diff : 0));
  }

  function paintHighlights() {
    const board = document.getElementById('board');
    if (!board) return;
    const isFlip = typeof flipped !== 'undefined' && flipped;
    Array.from(board.children).forEach((sq, n) => {
      const idx = isFlip ? 63 - n : n;
      sq.classList.toggle('ia-selected', idx === state.selectedSq);
      sq.classList.toggle('ia-legal', state.legalTargets.includes(idx));
    });
  }

  function clearOverlays() {
    const board = document.getElementById('board');
    if (!board) return;
    board.querySelectorAll('.ia-arrow, .ia-selected, .ia-legal').forEach(el => {
      if (el.classList.contains('ia-arrow')) el.remove();
      else el.classList.remove('ia-selected', 'ia-legal');
    });
  }

  function paintBestArrow() {
    const board = document.getElementById('board');
    if (!board) return;
    board.querySelectorAll('.ia-arrow').forEach(e => e.remove());
    const uci = state.lastResult?.lines?.[0]?.pv?.[0];
    if (!uci || !state.showLines) return;
    const from = algToIdx(uci.slice(0, 2));
    const to = algToIdx(uci.slice(2, 4));
    if (from < 0 || to < 0) return;

    const isFlip = typeof flipped !== 'undefined' && flipped;
    const mapCoord = (idx) => {
      const x = idx % 8, y = Math.floor(idx / 8);
      return isFlip ? [7 - x + 0.5, 7 - y + 0.5] : [x + 0.5, y + 0.5];
    };
    const [x1, y1] = mapCoord(from);
    const [x2, y2] = mapCoord(to);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 8 8');
    svg.classList.add('ia-arrow');
    svg.innerHTML = `<defs><marker id="ia-ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.6" markerHeight="3.6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#1BACA6"/></marker></defs><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1BACA6" stroke-width="0.22" stroke-linecap="round" opacity="0.88" marker-end="url(#ia-ah)"/>`;
    board.append(svg);
  }

  function updateEvalBar(res) {
    if (typeof Review === 'undefined' || !Review.bar) return;
    const scoreSpan = Review.bar.querySelector('.review-score');
    const fill = Review.bar.querySelector('.review-fill');
    const line = res?.lines?.[0];
    if (!line) {
      if (scoreSpan) scoreSpan.textContent = '—';
      return;
    }
    const whiteAdv = (line.mate !== null && line.mate !== undefined) ? line.mate >= 0 : (Number(line.cp) || 0) >= 0;
    const pct = (line.mate !== null && line.mate !== undefined)
      ? (line.mate >= 0 ? 100 : 0)
      : Math.max(4, Math.min(96, 50 + (Number(line.cp) || 0) / 14));
    if (fill) fill.style.height = (typeof flipped !== 'undefined' && flipped ? 100 - pct : pct) + '%';
    if (scoreSpan) scoreSpan.textContent = formatScore(line);
    const onTop = (typeof flipped !== 'undefined' && flipped) ? whiteAdv : !whiteAdv;
    Review.bar.classList.toggle('score-on-top', onTop);
    Review.bar.classList.toggle('score-light-bg', whiteAdv);
    Review.bar.classList.toggle('score-dark-bg', !whiteAdv);
  }

  function getGameStateBadge() {
    const chess = getChessForNode(state.currentNode);
    if (!chess) return '';
    if (typeof chess.isCheckmate === 'function' && chess.isCheckmate()) return 'Xeque-mate';
    if (typeof chess.isStalemate === 'function' && chess.isStalemate()) return 'Empate · Afogamento';
    if (typeof chess.isInsufficientMaterial === 'function' && chess.isInsufficientMaterial()) return 'Empate · Material insuficiente';
    if (typeof chess.isThreefoldRepetition === 'function' && chess.isThreefoldRepetition()) return 'Empate · Repetição';
    if (typeof chess.isDraw === 'function' && chess.isDraw()) return 'Empate';
    if (typeof chess.isCheck === 'function' && chess.isCheck()) return 'Xeque';
    return '';
  }

  function renderLines() {
    if (!linesWrap) return;
    const stEl = linesWrap.querySelector('#ia-status');
    const metaEl = linesWrap.querySelector('#ia-meta');
    const listEl = linesWrap.querySelector('#ia-lines-list');
    const pillEl = linesWrap.querySelector('#ia-state-pill');

    const badgeText = getGameStateBadge();
    pillEl.hidden = !badgeText;
    pillEl.textContent = badgeText;

    stEl.textContent = state.statusText || (state.engineOn ? 'Pronto' : 'Engine pausada');
    const res = state.lastResult;
    if (res && res.depth) {
      metaEl.textContent = `d${res.depth}${res.nps ? ' · ' + Math.round(res.nps / 1000) + 'k nps' : ''}${state.lastLatencyMs ? ' · ' + state.lastLatencyMs + 'ms' : ''}`;
    } else {
      metaEl.textContent = '—';
    }

    listEl.replaceChildren();
    if (!state.showLines || !res || !Array.isArray(res.lines) || !res.lines.length) {
      renderTree();
      return;
    }

    res.lines.forEach((line, idx) => {
      const sanMoves = pvToSan(state.currentNode.fen, line.pv, 8);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'ia-line-row' + (idx === 0 ? ' is-best' : '');
      const tag = idx === 0 ? '<span class="ia-best-tag">Melhor</span>' : `<span class="ia-rank-tag">#${idx + 1}</span>`;
      const sanStr = sanMoves.map(m => m.san).join(' ') || (line.pv || []).slice(0, 6).join(' ');
      row.innerHTML = `<span class="ia-line-score">${formatScore(line)}</span>${tag}<span class="ia-line-pv">${sanStr}</span><span class="ia-line-depth">d${line.depth || res.depth || 0}</span>`;
      row.onclick = () => {
        if (sanMoves[0]) executeMove(sanMoves[0].uci.slice(0, 2), sanMoves[0].uci.slice(2, 4), sanMoves[0].uci[4]);
      };
      listEl.append(row);
    });

    renderTree();
  }

  function renderTree() {
    if (!treeWrap || !state.rootNode) return;
    const nodesEl = linesWrap.querySelector('#ia-tree-nodes');
    const delBtn = linesWrap.querySelector('#ia-del-branch');
    const path = getPathToNode(state.currentNode);
    const hasVariants = state.rootNode.children.length > 0;
    treeWrap.hidden = !hasVariants;
    delBtn.disabled = !state.currentNode || !state.currentNode.parentId || state.currentNode.isMain;

    nodesEl.replaceChildren();
    path.forEach((node, idx) => {
      if (idx === 0) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ia-tree-chip' + (node === state.currentNode ? ' active' : '');
      b.textContent = node.san || node.uci;
      b.onclick = () => {
        state.currentNode = node;
        onPositionChanged();
      };
      nodesEl.append(b);
    });
    state.currentNode.children.forEach(child => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ia-tree-chip is-branch';
      b.textContent = '↳ ' + (child.san || child.uci);
      b.onclick = () => {
        state.currentNode = child;
        onPositionChanged();
      };
      nodesEl.append(b);
    });
  }

  // ----- Motor persistente em tempo real -----
  function cancelSearch() {
    state.searchToken++;
    clearTimeout(state.debounceTimer);
    clearTimeout(state.deepenTimer);
    if (state.worker && state.busy) {
      state.cancelledCount++;
      try { state.worker.postMessage('stop'); } catch (_) {}
      state.busy = false;
    }
  }

  async function ensureWorker() {
    if (!window.StockfishManager) return null;
    const sm = window.StockfishManager;
    const settings = sm.loadSettings();
    const caps = sm.detectCapabilities();
    if (caps.thermalStatus === 'critical' || caps.thermalStatus === 'severe') {
      state.statusText = 'Engine suspensa (térmico)';
      return null;
    }
    const spec = await sm.selectEngine('analysis');
    if (!spec || spec.disabled || spec.id === 'none') {
      state.statusText = 'Engine desligada';
      return null;
    }
    if (state.worker && state.workerSpecId === spec.id) return { worker: state.worker, spec, settings, caps };

    // Garante controle de concorrência: não compete com revisão completa
    if (window.__reviewInProgress) {
      state.statusText = 'Aguardando revisão terminar...';
      return null;
    }
    if (spec.id === 'sf17.1-lite-st' && typeof Review !== 'undefined' && !window.ReviewEngine) {
      await Review.load();
    }
    const factory = typeof Review !== 'undefined' ? Review.makeWorkerLegacy : null;
    const poolInfo = await sm.getWorkerPool(1, spec, {
      hashMb: Math.max(16, Math.min(32, Number(settings.hashMb) || 16)),
      threads: 1,
      multiPv: Math.max(1, Math.min(3, Number(settings.analysisMultiPv) || 1))
    }, factory);
    state.worker = poolInfo.workers[0] || null;
    state.workerSpecId = spec.id;
    return state.worker ? { worker: state.worker, spec, settings, caps } : null;
  }

  function makeCacheKey(node, spec, multiPv, depth) {
    return [
      spec?.id || 'none',
      spec?.version || '0',
      spec?.nnue || 'lite',
      'mpv' + multiPv,
      'd' + depth,
      buildUciPositionCmd(node)
    ].join('|');
  }

  function onPositionChanged() {
    syncToolbar();
    renderAnalysisBoard();
    if (!state.engineOn) {
      state.statusText = 'Engine pausada';
      renderLines();
      return;
    }
    scheduleEvaluation(false);
  }

  function scheduleEvaluation(immediate) {
    cancelSearch();
    const myToken = state.searchToken;
    const node = state.currentNode;
    if (!node || !state.active || !state.engineOn) return;

    const badge = getGameStateBadge();
    if (badge.startsWith('Xeque-mate') || badge.startsWith('Empate')) {
      state.statusText = badge;
      state.lastResult = null;
      paintBestArrow();
      renderLines();
      return;
    }

    state.statusText = 'Calculando...';
    renderLines();

    state.debounceTimer = setTimeout(() => runEvaluation(node, myToken, INITIAL_DEPTH, INITIAL_BUDGET_MS, true), immediate ? 10 : DEBOUNCE_MS);
  }

  async function runEvaluation(node, token, depth, budgetMs, scheduleDeepen) {
    if (token !== state.searchToken || !state.active || !state.engineOn) return;
    const info = await ensureWorker();
    if (!info || token !== state.searchToken) {
      renderLines();
      return;
    }
    const { worker, spec, settings } = info;
    const multiPv = Math.max(1, Math.min(3, Number(settings.analysisMultiPv) || 1));
    const cKey = makeCacheKey(node, spec, multiPv, depth);

    const cached = state.liveCache.get(cKey);
    if (cached && cached.depth >= depth) {
      state.cacheHits++;
      state.lastResult = cached;
      state.statusText = 'Cache · ' + spec.label;
      updateEvalBar(cached);
      paintBestArrow();
      renderLines();
      return;
    }

    const posCmd = buildUciPositionCmd(node);
    const turn = node.fen.split(' ')[1] || 'w';
    const t0 = performance.now();
    state.busy = true;
    state.searchCount++;
    try {
      const res = await window.StockfishManager.runUciSearch(worker, posCmd, {
        depth: Math.min(depth, Number(settings.analysisMaxDepth) || DEEPEN_MAX_DEPTH),
        movetimeMs: Math.min(budgetMs, Number(settings.analysisMaxTimeMs) || budgetMs),
        turn,
        multiPv
      });
      if (token !== state.searchToken) return; // descarta resposta atrasada
      state.busy = false;
      state.lastLatencyMs = Math.round(performance.now() - t0);
      const lines = [res, res.second, res.third].filter(Boolean).slice(0, multiPv).map(l => ({ ...l, depth: res.depth }));
      const pack = { lines, depth: res.depth, nps: res.nps, key: cKey };
      state.liveCache.set(cKey, pack);
      if (state.liveCache.size > 300) {
        const firstKey = state.liveCache.keys().next().value;
        state.liveCache.delete(firstKey);
      }
      state.lastResult = pack;
      state.statusText = spec.label;
      updateEvalBar(pack);
      paintBestArrow();
      renderLines();

      if (scheduleDeepen && res.depth < DEEPEN_MAX_DEPTH && state.active && state.engineOn) {
        state.deepenTimer = setTimeout(() => {
          if (token === state.searchToken && state.currentNode === node) {
            runEvaluation(node, token, Math.min(DEEPEN_MAX_DEPTH, res.depth + 4), DEEPEN_BUDGET_MS, false);
          }
        }, 250);
      }
    } catch (err) {
      if (token !== state.searchToken) return;
      state.busy = false;
      state.statusText = (err && err.message) || 'Erro no motor';
      renderLines();
    }
  }

  // Suspensão automática em segundo plano (Android lifecycle)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.active) {
      cancelSearch();
      state.statusText = 'Pausado em segundo plano';
      renderLines();
    } else if (!document.hidden && state.active && state.engineOn) {
      scheduleEvaluation(false);
    }
  });

  // Inicializa UI assim que o DOM estiver pronto
  const init = () => ensureUI();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.InteractiveAnalysis = {
    enter: enterAnalysis,
    exit: exitAnalysis,
    isActive: () => state.active,
    undo: undoMove,
    executeMove,
    deleteBranch: deleteCurrentBranch,
    getTree: () => state.rootNode,
    getMetrics: () => ({
      active: state.active,
      engineOn: state.engineOn,
      searchCount: state.searchCount,
      cancelledCount: state.cancelledCount,
      cacheHits: state.cacheHits,
      cacheSize: state.liveCache.size,
      lastLatencyMs: state.lastLatencyMs
    })
  };
})();
