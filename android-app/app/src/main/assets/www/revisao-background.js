(() => {
  'use strict';

  const REVIEWED_KEY = 'chess_reviewed_games_v1';
  const BRILLIANT_KEY = 'chess_brilliant_moves_v1';

  const style = document.createElement('style');
  style.textContent = `
    .bg-rv-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 20px;background:#1e1d1b;border-bottom:1px solid #383633;font-size:12px;color:#d6d4d0}
    .bg-rv-left{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .bg-rv-right{display:flex;align-items:center;gap:10px;flex:1 1 240px;justify-content:flex-end;min-width:220px}
    .bg-rv-bar select{background:#302e2b;color:#efeeec;border:1px solid #45433f;border-radius:5px;padding:5px 8px;font:inherit;font-size:12px;color-scheme:dark}
    .bg-rv-btn{border:0;border-radius:5px;padding:6px 12px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;background:#1baca6;color:#fff;white-space:nowrap}
    .bg-rv-btn:hover{background:#22c7c0}
    .bg-rv-btn.running{background:#e6912c;color:#1b1917}
    .bg-rv-btn.ghost{background:#302e2b;color:#c9c7c3;border:1px solid #45433f}
    .bg-rv-btn.ghost:hover{background:#3a3835;color:#fff}
    .bg-rv-prog{width:150px;height:7px;accent-color:#1baca6;flex:none}
    .bg-rv-status{color:#bab8b4;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:420px}
    .bg-rv-float{position:fixed;right:16px;bottom:16px;z-index:90;display:none;align-items:center;gap:10px;padding:9px 13px;border-radius:8px;background:#211f1de8;border:1px solid #1baca6;box-shadow:0 6px 20px rgba(0,0,0,.45);font-size:12px;color:#f2f1ef;backdrop-filter:blur(6px)}
    .bg-rv-float.show{display:flex}
    .bg-rv-float strong{color:#52d1cc}
    .bg-rv-float button{border:0;border-radius:4px;padding:4px 9px;font-size:11px;font-weight:700;background:#3a3835;color:#fff;cursor:pointer}
    .bg-rv-float button:hover{background:#4a4845}
    @media(max-width:760px){.bg-rv-right{justify-content:flex-start}.bg-rv-status{max-width:100%}}
  `;
  document.head.append(style);

  const advHead = document.querySelector('.adv-stats .adv-head');
  if (!advHead) return;

  const bar = document.createElement('div');
  bar.className = 'bg-rv-bar';
  bar.innerHTML = `
    <div class="bg-rv-left">
      <button type="button" class="bg-rv-btn" id="bg-rv-toggle">▶ Analisar todas em 2º plano</button>
      <select id="bg-rv-depth" aria-label="Profundidade em segundo plano">
        <option value="8">Ultra rápida · 8</option>
        <option value="10" selected>Rápida · 10</option>
        <option value="12">Normal · 12</option>
      </select>
      <select id="bg-rv-scope" aria-label="Escopo da revisão">
        <option value="all">Todas as partidas</option>
        <option value="filtered">Somente ritmo selecionado</option>
      </select>
      <button type="button" class="bg-rv-btn ghost" id="bg-rv-reset" title="Permitir reanalisar partidas já verificadas">Zerar fila</button>
    </div>
    <div class="bg-rv-right">
      <progress class="bg-rv-prog" id="bg-rv-prog" value="0" max="1"></progress>
      <span class="bg-rv-status" id="bg-rv-status">Pronto para analisar em segundo plano</span>
    </div>
  `;
  advHead.after(bar);

  const floatEl = document.createElement('div');
  floatEl.className = 'bg-rv-float';
  floatEl.innerHTML = `<span id="bg-rv-ftext"><strong>!!</strong> Analisando...</span><button type="button" id="bg-rv-fpause">Pausar</button>`;
  document.body.append(floatEl);

  const toggleBtn = bar.querySelector('#bg-rv-toggle');
  const depthSel = bar.querySelector('#bg-rv-depth');
  const scopeSel = bar.querySelector('#bg-rv-scope');
  const resetBtn = bar.querySelector('#bg-rv-reset');
  const progEl = bar.querySelector('#bg-rv-prog');
  const statusEl = bar.querySelector('#bg-rv-status');
  const fText = floatEl.querySelector('#bg-rv-ftext');
  const fPause = floatEl.querySelector('#bg-rv-fpause');

  const state = {
    running: false,
    stopRequested: false,
    worker: null,
    workerUrl: null,
    rejectEval: null,
    doneGames: 0,
    totalGames: 0,
    foundBrilliants: 0
  };

  function gameKey(g) {
    return g.uuid || g.url || (String(g.end_time || '') + ':' + (g.white?.username || '') + 'x' + (g.black?.username || ''));
  }

  function loadReviewed() {
    try {
      const v = JSON.parse(localStorage.getItem(REVIEWED_KEY) || '{}');
      return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
    } catch (e) { return {}; }
  }

  function saveReviewed(map) {
    try { localStorage.setItem(REVIEWED_KEY, JSON.stringify(map)); } catch (e) { }
  }

  function loadBrilliants() {
    try {
      const raw = JSON.parse(localStorage.getItem(BRILLIANT_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  function saveBrilliants(list) {
    try { localStorage.setItem(BRILLIANT_KEY, JSON.stringify(list)); } catch (e) { }
  }

  function prob(cp) {
    return 1 / (1 + Math.exp(-Math.max(-10000, Math.min(10000, cp)) / 400));
  }

  function categoryOf(m) {
    if (m.promotion && ['r', 'b', 'n'].includes(m.promotion)) return 'underpromotion';
    if (m.piece === 'q') return 'queen';
    if (m.piece === 'r') return 'rook';
    if (m.piece === 'b') return 'bishop';
    if (m.piece === 'n') return 'knight';
    return 'other';
  }

  function isBrilliant(m, a, b) {
    if (!m || !a || !b) return false;
    if (m.san.endsWith('#')) return false;
    if (m.piece === 'p') return false;
    const sign = m.color === 'w' ? 1 : -1;
    const before = prob(sign * a.cp);
    const after = prob(sign * b.cp);
    const loss = Math.max(0, 100 * (before - after));
    const gap = a.second ? 100 * (before - prob(sign * a.second.cp)) : 0;
    if (m.lan === a.pv[0] && gap > 8 && loss < 1.5 && after > 0.45 && b.pv.length >= 2) {
      try {
        const prior = new window.ReviewChess(m.before);
        const line = new window.ReviewChess(m.after);
        const reply = line.move(b.pv[0]);
        if (reply && reply.captured && reply.to === m.to) {
          for (const u of b.pv.slice(1, 4)) line.move(u);
          const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
          const material = gr => gr.board().flat().reduce((s, p) => s + (p ? (p.color === m.color ? 1 : -1) * values[p.type] : 0), 0);
          if (material(line) <= material(prior) - 2) return true;
        }
      } catch (e) { }
    }
    return false;
  }

  function makeWorker() {
    const bytes = Uint8Array.from(atob(window.ReviewEngine.js), c => c.charCodeAt(0));
    const source = new Blob([
      "self.fetch=async()=>new Response(Uint8Array.from(atob('",
      window.ReviewEngine.wasm,
      "'),c=>c.charCodeAt(0)),{headers:{'Content-Type':'application/wasm'}});",
      bytes
    ], { type: 'text/javascript' });
    state.workerUrl = URL.createObjectURL(source);
    const w = new Worker(state.workerUrl + '#' + encodeURIComponent('bg-local.wasm'));
    w.postMessage('setoption name MultiPV value 2');
    return w;
  }

  function destroyWorker() {
    if (state.worker) {
      state.worker.terminate();
      state.worker = null;
    }
    if (state.rejectEval) {
      state.rejectEval(Error('Pausado'));
      state.rejectEval = null;
    }
    if (state.workerUrl) {
      URL.revokeObjectURL(state.workerUrl);
      state.workerUrl = null;
    }
  }

  function evaluate(w, g, position, depth) {
    if (g.isGameOver()) {
      const mate = g.isCheckmate();
      const cp = mate ? (g.turn() === 'w' ? -10000 : 10000) : 0;
      return Promise.resolve({ cp, mate: null, pv: [], second: null });
    }
    return new Promise((resolve, reject) => {
      state.rejectEval = reject;
      const lines = {};
      w.onerror = e => {
        state.rejectEval = null;
        reject(Error(e.message || 'Erro no motor'));
      };
      w.onmessage = ({ data }) => {
        if (typeof data !== 'string') return;
        const match = data.match(/score (cp|mate) (-?[0-9]+).*? pv (.+)$/);
        if (match && !data.includes('lowerbound') && !data.includes('upperbound')) {
          const rank = Number((data.match(/multipv ([0-9]+)/) || [])[1] || 1);
          const value = Number(match[2]) * (g.turn() === 'w' ? 1 : -1);
          const mate = match[1] === 'mate' ? value : null;
          lines[rank] = {
            cp: mate === null ? value : Math.sign(value) * 10000,
            mate,
            pv: match[3].trim().split(' ').filter(Boolean)
          };
        }
        if (data.startsWith('bestmove')) {
          state.rejectEval = null;
          if (!lines[1]) return reject(Error('Sem avaliação'));
          resolve({ ...lines[1], second: lines[2] || null });
        }
      };
      w.postMessage(position);
      w.postMessage('go depth ' + depth);
    });
  }

  function updateUI(text) {
    statusEl.textContent = text;
    progEl.max = Math.max(1, state.totalGames);
    progEl.value = Math.min(state.doneGames, state.totalGames);
    toggleBtn.textContent = state.running ? '❚❚ Pausar' : (state.doneGames > 0 && state.doneGames < state.totalGames ? '▶ Continuar' : '▶ Analisar todas em 2º plano');
    toggleBtn.classList.toggle('running', state.running);
    depthSel.disabled = state.running;
    scopeSel.disabled = state.running;
    resetBtn.disabled = state.running;

    floatEl.classList.toggle('show', state.running);
    if (state.running) {
      fText.innerHTML = `<strong>!!</strong> ${state.doneGames}/${state.totalGames} partidas · ${state.foundBrilliants} brilhantes`;
    }
  }

  function buildQueue() {
    if (!Array.isArray(library) || !library.length) return [];
    const tcEl = document.getElementById('adv-tc');
    const selectedTc = tcEl ? tcEl.value : 'all';
    const onlyFiltered = scopeSel.value === 'filtered' && selectedTc !== 'all';
    const reviewed = loadReviewed();
    const minDepth = Number(depthSel.value);

    return library.filter(g => {
      if (!g || !g.pgn || (g.rules && g.rules !== 'chess')) return false;
      if (onlyFiltered && (g.time_class || '') !== selectedTc) return false;
      const prev = reviewed[gameKey(g)];
      if (prev && Number(prev.depth) >= minDepth) return false;
      return true;
    });
  }

  function summarizeExisting() {
    const total = Array.isArray(library) ? library.filter(g => g && g.pgn && (!g.rules || g.rules === 'chess')).length : 0;
    const reviewed = loadReviewed();
    const brilliants = loadBrilliants().length;
    const done = Array.isArray(library) ? library.filter(g => g && reviewed[gameKey(g)]).length : 0;
    state.totalGames = total;
    state.doneGames = done;
    state.foundBrilliants = brilliants;
    if (!state.running) {
      updateUI(total ? `${done} / ${total} analisadas · ${brilliants} brilhantes salvos` : 'Abra ou baixe partidas para iniciar');
    }
  }

  async function runQueue() {
    if (state.running) return;
    if (!Array.isArray(library) || !library.length) {
      updateUI('Carregue ou baixe partidas primeiro.');
      return;
    }

    const queue = buildQueue();
    const reviewed = loadReviewed();
    const depth = Number(depthSel.value);
    const totalPool = scopeSel.value === 'filtered' && document.getElementById('adv-tc')?.value !== 'all'
      ? library.filter(g => g && g.pgn && (!g.rules || g.rules === 'chess') && (g.time_class || '') === document.getElementById('adv-tc').value).length
      : library.filter(g => g && g.pgn && (!g.rules || g.rules === 'chess')).length;

    state.totalGames = totalPool;
    state.doneGames = Math.max(0, totalPool - queue.length);
    state.foundBrilliants = loadBrilliants().length;

    if (!queue.length) {
      updateUI(`Concluído! ${totalPool}/${totalPool} analisadas · ${state.foundBrilliants} brilhantes salvos`);
      return;
    }

    state.running = true;
    state.stopRequested = false;
    updateUI('Carregando motor Stockfish local…');

    try {
      await Review.load();
      if (state.stopRequested) throw Error('Pausado');
      state.worker = makeWorker();

      for (const g of queue) {
        if (state.stopRequested) break;
        const gId = gameKey(g);
        const label = `${g.white?.username || 'Brancas'} × ${g.black?.username || 'Pretas'}`;
        let moves = [];
        let initial = '';
        try {
          const full = new window.ReviewChess();
          full.loadPgn(g.pgn);
          moves = full.history({ verbose: true });
          if (!moves.length) {
            reviewed[gId] = { depth, brilliants: 0, at: Date.now() };
            saveReviewed(reviewed);
            state.doneGames++;
            continue;
          }
          initial = moves[0].before;
        } catch (e) {
          reviewed[gId] = { depth, brilliants: 0, skipped: true, at: Date.now() };
          saveReviewed(reviewed);
          state.doneGames++;
          continue;
        }

        const chess = new window.ReviewChess(initial);
        let pos = 'position fen ' + initial + ' moves';
        let gameBrilliants = 0;

        try {
          let prevEval = await evaluate(state.worker, chess, pos, depth);
          for (let i = 0; i < moves.length; i++) {
            if (state.stopRequested) break;
            const m = moves[i];
            chess.move(m.lan);
            pos += ' ' + m.lan;
            updateUI(`${state.doneGames + 1}/${state.totalGames} · ${label} (${i + 1}/${moves.length}) · ${state.foundBrilliants}!!`);
            const curEval = await evaluate(state.worker, chess, pos, depth);

            if (isBrilliant(m, prevEval, curEval)) {
              gameBrilliants++;
              const list = loadBrilliants();
              const byId = new Map(list.map(x => [x.id, x]));
              const entryId = gId + '|' + (i + 1);
              if (!byId.has(entryId)) {
                byId.set(entryId, {
                  id: entryId,
                  gameId: gId,
                  uuid: g.uuid || '',
                  url: g.url || '',
                  endTime: Number(g.end_time) || 0,
                  timeClass: g.time_class || 'other',
                  white: g.white?.username || 'Brancas',
                  black: g.black?.username || 'Pretas',
                  whiteRating: Number(g.white?.rating) || null,
                  blackRating: Number(g.black?.rating) || null,
                  color: m.color,
                  ply: i + 1,
                  moveNumber: Math.floor(i / 2) + 1,
                  san: m.san,
                  piece: m.piece,
                  promotion: m.promotion || '',
                  category: categoryOf(m),
                  from: m.from,
                  to: m.to,
                  before: m.before,
                  after: m.after
                });
                const updated = [...byId.values()].sort((a, b) => (b.endTime || 0) - (a.endTime || 0));
                saveBrilliants(updated);
                state.foundBrilliants = updated.length;
                if (typeof window.refreshBrilliantStats === 'function') window.refreshBrilliantStats();
              }
            }
            prevEval = curEval;
            // Yield briefly so the UI stays responsive
            if (i % 4 === 0) await new Promise(r => setTimeout(r, 0));
          }
        } catch (err) {
          if (state.stopRequested) break;
          // Skip broken game and keep going
        }

        if (!state.stopRequested) {
          reviewed[gId] = { depth, brilliants: gameBrilliants, at: Date.now() };
          saveReviewed(reviewed);
          state.doneGames++;
          updateUI(`${state.doneGames}/${state.totalGames} analisadas · ${state.foundBrilliants} brilhantes salvos`);
        }
      }
    } catch (e) {
      if (!state.stopRequested) {
        updateUI('Erro na revisão em segundo plano: ' + e.message);
      }
    } finally {
      const wasStopped = state.stopRequested;
      state.running = false;
      state.stopRequested = false;
      destroyWorker();
      updateUI(
        wasStopped
          ? `Pausado em ${state.doneGames}/${state.totalGames} · ${state.foundBrilliants} brilhantes salvos`
          : `Concluído! ${state.doneGames}/${state.totalGames} analisadas · ${state.foundBrilliants} brilhantes salvos`
      );
    }
  }

  function pauseQueue() {
    state.stopRequested = true;
    destroyWorker();
  }

  toggleBtn.addEventListener('click', () => {
    if (state.running) pauseQueue();
    else runQueue();
  });

  fPause.addEventListener('click', () => {
    if (state.running) pauseQueue();
  });

  resetBtn.addEventListener('click', () => {
    if (state.running) return;
    if (!confirm('Zerar a lista de partidas já analisadas? Os lances brilhantes já encontrados continuarão salvos, mas todas as partidas voltarão para a fila.')) return;
    localStorage.removeItem(REVIEWED_KEY);
    summarizeExisting();
  });

  const prevRenderGames = window.renderGames;
  if (typeof prevRenderGames === 'function') {
    window.renderGames = function () {
      const out = prevRenderGames.apply(this, arguments);
      if (!state.running) summarizeExisting();
      return out;
    };
  }

  summarizeExisting();
})();
