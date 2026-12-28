(() => {
  'use strict';

  const stageInner = document.querySelector('.stage-inner');
  if (!stageInner) return;

  const TIME_LABELS = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rápida', daily: 'Diária' };

  function me() {
    return (window.currentChessUser || 'kaikecc').toLowerCase();
  }

  function parseClockStr(str) {
    if (!str) return null;
    const m = String(str).trim().match(/^(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/);
    if (!m) return null;
    const h = m[1] ? Number(m[1]) : 0;
    const min = Number(m[2]);
    const sec = Number(m[3]);
    if (!Number.isFinite(h) || !Number.isFinite(min) || !Number.isFinite(sec)) return null;
    return h * 3600 + min * 60 + sec;
  }

  function formatSec(s, compact) {
    if (s === null || s === undefined || !Number.isFinite(s)) return '—';
    const v = Math.max(0, s);
    if (v >= 3600) {
      const h = Math.floor(v / 3600);
      const m = Math.floor((v % 3600) / 60);
      return `${h}h${String(m).padStart(2, '0')}`;
    }
    if (v >= 60) {
      const m = Math.floor(v / 60);
      const sec = Math.floor(v % 60);
      return `${m}:${String(sec).padStart(2, '0')}`;
    }
    if (compact) return v < 10 && v % 1 !== 0 ? v.toFixed(1) + 's' : Math.round(v) + 's';
    return v < 10 ? v.toFixed(1) + 's' : Math.round(v) + 's';
  }

  function formatEvalText(s) {
    if (!s) return '—';
    if (s.mate !== null && s.mate !== undefined) {
      return (s.mate < 0 ? '-M' : 'M') + Math.abs(s.mate);
    }
    if (typeof s.cp === 'number') {
      return (s.cp >= 0 ? '+' : '') + (s.cp / 100).toFixed(1);
    }
    return '—';
  }

  function parseTimeControl(pgn) {
    const raw = (String(pgn || '').match(/\[TimeControl\s+"([^"]+)"\]/i) || [])[1] || '';
    if (!raw || raw === '-') return { raw: raw || '—', base: null, inc: 0, isDaily: false, isSpecial: true };
    if (raw.includes('/')) {
      return { raw, base: null, inc: 0, isDaily: true, isSpecial: true };
    }
    const m = raw.match(/^(\d+)(?:\+(\d+))?$/);
    if (!m) return { raw, base: null, inc: 0, isDaily: false, isSpecial: true };
    return { raw, base: Number(m[1]), inc: m[2] ? Number(m[2]) : 0, isDaily: false, isSpecial: false };
  }

  function phaseOf(ply, boardArr) {
    let nonPawn = 0;
    if (Array.isArray(boardArr)) {
      for (const p of boardArr) {
        if (!p) continue;
        const t = p.toLowerCase();
        if (t === 'q' || t === 'r' || t === 'b' || t === 'n') nonPawn++;
      }
    }
    if (ply <= 16 && nonPawn >= 10) return 'abertura';
    if (nonPawn <= 6) return 'final';
    return 'meio_jogo';
  }

  function statsOf(values) {
    const arr = values.filter(v => Number.isFinite(v) && v >= 0).slice().sort((a, b) => a - b);
    const n = arr.length;
    if (!n) return { n: 0, mean: null, median: null, max: null, std: null, p90: null, sum: 0 };
    const sum = arr.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    const median = n % 2 ? arr[(n - 1) / 2] : (arr[n / 2 - 1] + arr[n / 2]) / 2;
    const variance = arr.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / n;
    const std = Math.sqrt(variance);
    const p90Idx = Math.min(n - 1, Math.floor(0.9 * (n - 1)));
    return { n, mean, median, max: arr[n - 1], std, p90: arr[p90Idx], sum };
  }

  function extractTimeData(game) {
    const empty = { tc: parseTimeControl(''), entries: [], hasAnyClock: false, hasReview: false, myColor: 'white' };
    if (!game || !game.pgn) return empty;
    const tc = parseTimeControl(game.pgn);
    const user = me();
    const myColor = (game.black?.username || '').toLowerCase() === user ? 'black' : 'white';
    const hasReview = typeof Review !== 'undefined' && Review.game === game && Review.moves.length > 0 && Review.results.length > 1;

    // Remove apenas linhas de cabeçalho PGN, preservando {[%clk ...]} e {[%emt ...]}
    let body = String(game.pgn).replace(/^\[[^\r\n]*\]\s*$/gm, ' ');
    // Remove parenthetical variations safely
    while (/\([^()]*\)/.test(body)) body = body.replace(/\([^()]*\)/g, ' ');

    const tokens = [];
    const re = /\{[^}]*\}|[^\s{}]+/g;
    let m;
    while ((m = re.exec(body)) !== null) {
      tokens.push(m[0]);
    }

    const rawMoves = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.startsWith('{')) continue;
      if (/^\d+\.+$/.test(tok) || /^\$\d+$/.test(tok)) continue;
      if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(tok)) break;
      const cleanSan = tok.replace(/^\d+\.+(?:\.\.)?/, '');
      if (!cleanSan || /^\d+$/.test(cleanSan)) continue;
      let clk = null;
      let emt = null;
      let j = i + 1;
      while (j < tokens.length && tokens[j].startsWith('{')) {
        const cm = tokens[j].match(/\[%clk\s+([0-9:.]+)\]/i);
        const em = tokens[j].match(/\[%emt\s+([0-9:.]+)\]/i);
        if (cm) clk = parseClockStr(cm[1]);
        if (em) emt = parseClockStr(em[1]);
        j++;
      }
      rawMoves.push({ san: cleanSan, clk, emt });
      i = j - 1;
    }

    const prevClk = { w: tc.base, b: tc.base };
    let hasAnyClock = false;
    const entries = rawMoves.map((rm, idx) => {
      const ply = idx + 1;
      const color = idx % 2 === 0 ? 'white' : 'black';
      const side = color === 'white' ? 'w' : 'b';
      const isMine = color === myColor;
      const moveNumber = Math.floor(idx / 2) + 1;

      if (rm.clk !== null) hasAnyClock = true;
      let spent = null;
      let isPremove = false;
      if (rm.emt !== null && Number.isFinite(rm.emt) && rm.emt >= 0) {
        spent = rm.emt;
        if (spent <= 0.1) isPremove = true;
      } else if (rm.clk !== null && prevClk[side] !== null) {
        const isFirst = idx < 2;
        const incApplied = isFirst ? 0 : (tc.inc || 0);
        const delta = prevClk[side] + incApplied - rm.clk;
        // Tolerância de 0.1s para arredondamento de relógio / premove
        if (delta < -0.5) {
          spent = null; // registro inconsistente (não inventar dado)
        } else {
          spent = Math.max(0, Math.round(delta * 10) / 10);
          if (spent <= 0.1) isPremove = true;
        }
      }
      if (rm.clk !== null) prevClk[side] = rm.clk;

      const boardArr = (typeof positions !== 'undefined' && positions[ply] && positions[ply].b) || null;
      const phase = phaseOf(ply, boardArr);

      let complexity = 1;
      if (Array.isArray(boardArr)) {
        const nonPawn = boardArr.filter(p => p && !'pkPK'.includes(p)).length;
        complexity = Math.max(0.6, Math.min(1.6, nonPawn / 10));
      }

      const cls = hasReview ? Review.classify(ply) : null;
      const evalBefore = hasReview ? (Review.results[ply - 1] || null) : null;
      const evalAfter = hasReview ? (Review.results[ply] || null) : null;
      const bestSan = hasReview && Review.moves[ply - 1] && evalBefore?.pv?.length
        ? Review.pvSAN(Review.moves[ply - 1].before, evalBefore.pv.slice(0, 1))
        : '';
      const expectedLoss = cls ? Number(cls.expectedScoreLoss ?? (typeof cls.loss === 'number' ? cls.loss / 100 : 0)) : null;

      const pressureThreshold = tc.base ? Math.max(10, Math.min(30, tc.base * 0.15)) : 20;
      const inTimeTrouble = rm.clk !== null && rm.clk <= pressureThreshold;

      return {
        ply,
        moveNumber,
        color,
        isMine,
        san: rm.san,
        clk: rm.clk,
        spent,
        isPremove,
        phase,
        complexity,
        cls,
        evalAfter,
        bestSan,
        expectedLoss: Number.isFinite(expectedLoss) ? expectedLoss : null,
        inTimeTrouble
      };
    });

    return { tc, entries, hasAnyClock, hasReview, myColor };
  }

  // ----- Montagem da UI expansível logo abaixo de Balanço de movimento & 3D -----
  const state = {
    view: 'bars',          // 'bars' | 'scatter' | 'clock'
    scope: 'all',          // 'all' | 'me' | 'opp'
    colorMode: 'cls',      // 'cls' | 'time'
    sortBy: 'priority',    // 'priority' | 'time' | 'severity'
    data: null,
    selectedPly: 0,
    lastGame: null,
    lastReviewLen: 0,
    hitBars: [],
    hitDots: []
  };

  const details = document.createElement('details');
  details.className = 'rd-extra tm-extra';
  details.id = 'tm-section';
  details.innerHTML = `
    <summary>Gestão de tempo</summary>
    <div class="tm-body">
      <div class="tm-subhead" id="tm-subhead">Controle de tempo: —</div>
      <div class="tm-tabs" role="tablist" aria-label="Visualizações de gestão de tempo">
        <button type="button" role="tab" class="active" data-view="bars">Tempo por lance</button>
        <button type="button" role="tab" data-view="scatter">Eficiência</button>
        <button type="button" role="tab" data-view="clock">Relógio</button>
      </div>

      <div class="tm-filters" id="tm-filters">
        <div class="tm-seg" id="tm-scope">
          <button type="button" class="active" data-scope="all">Ambos</button>
          <button type="button" data-scope="me">Meus lances</button>
          <button type="button" data-scope="opp">Adversário</button>
        </div>
        <div class="tm-seg tm-seg-sm" id="tm-color-mode">
          <button type="button" class="active" data-mode="cls">Classificação</button>
          <button type="button" data-mode="time">Tempo</button>
        </div>
      </div>

      <div class="tm-legend" id="tm-legend" aria-label="Legenda do gráfico"></div>
      <div class="tm-canvas-wrap">
        <canvas id="tm-canvas" width="600" height="220" aria-label="Gráfico de gestão de tempo"></canvas>
      </div>
      <div class="tm-chart-note" id="tm-chart-note"></div>

      <div class="tm-detail" id="tm-detail" hidden></div>

      <div class="tm-kpis" id="tm-kpis"></div>

      <div class="tm-phases" id="tm-phases"></div>

      <div class="tm-diag">
        <div class="tm-diag-head">
          <strong>Prioritários para revisão</strong>
          <select id="tm-sort" aria-label="Ordenar lances prioritários">
            <option value="priority">Prioridade</option>
            <option value="time">Tempo gasto</option>
            <option value="severity">Gravidade do erro</option>
          </select>
        </div>
        <div class="tm-diag-list" id="tm-diag-list"></div>
      </div>
    </div>
  `;

  function mountSection() {
    const balWrap = document.querySelector('.rd-extra');
    const balPanel = document.querySelector('.balance');
    if (balWrap && balWrap.parentNode) {
      balWrap.after(details);
    } else if (balPanel && balPanel.parentNode) {
      balPanel.after(details);
    } else {
      stageInner.append(details);
    }
  }
  mountSection();

  const canvas = details.querySelector('#tm-canvas');
  const legendEl = details.querySelector('#tm-legend');
  const noteEl = details.querySelector('#tm-chart-note');
  const detailEl = details.querySelector('#tm-detail');
  const kpisEl = details.querySelector('#tm-kpis');
  const phasesEl = details.querySelector('#tm-phases');
  const diagListEl = details.querySelector('#tm-diag-list');
  const colorWrap = details.querySelector('#tm-color-mode');
  const subheadEl = details.querySelector('#tm-subhead');

  function getFiltered(entries) {
    return entries.filter(e => {
      if (state.scope === 'me' && !e.isMine) return false;
      if (state.scope === 'opp' && e.isMine) return false;
      return true;
    });
  }

  function showMoveDetail(e) {
    if (!e) {
      detailEl.hidden = true;
      return;
    }
    const who = e.isMine ? 'Você' : 'Adversário';
    const clsName = e.cls ? e.cls.name : 'Sem revisão';
    const clsColor = e.cls ? e.cls.color : '#BAB8B4';
    const evalTxt = formatEvalText(e.evalAfter);
    const best = e.bestSan && e.bestSan !== e.san ? ` · Melhor: ${e.bestSan}` : '';
    const clkTxt = e.clk !== null ? formatSec(e.clk) : '—';
    const spentTxt = e.spent !== null ? formatSec(e.spent) : '—';
    detailEl.hidden = false;
    detailEl.innerHTML =
      `<strong>${e.moveNumber}${e.color === 'black' ? '…' : '.'} ${e.san}</strong> · <span>${who}</span> · ` +
      `<span style="color:${clsColor};font-weight:700">${clsName}</span>` +
      `<div class="tm-detail-meta">Gasto: <b>${spentTxt}</b> · Restante: <b>${clkTxt}</b> · Avaliação: <b>${evalTxt}</b>${best}</div>`;
  }

  function drawBars(ctx, w, h, data) {
    state.hitBars = [];
    const list = getFiltered(data.entries).filter(e => e.spent !== null);
    if (!list.length) {
      noteEl.textContent = data.hasAnyClock
        ? 'Sem registros de tempo válidos para o filtro selecionado.'
        : 'Este PGN não possui registros de relógio (%clk / %emt).';
      return;
    }
    const padL = 34, padR = 10, padT = 16, padB = 22;
    const pw = Math.max(10, w - padL - padR);
    const ph = Math.max(10, h - padT - padB);
    const st = statsOf(list.map(e => e.spent));
    const maxY = Math.max(1, st.max * 1.15);
    const longThresh = Math.max(st.p90 || 0, (st.median || 0) * 2, 1);

    // Eixos e linhas guia
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#BAB8B4';
    ctx.font = '10px -apple-system,sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 2; i++) {
      const y = padT + ph * (1 - i / 2);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillText(formatSec((maxY * i) / 2, true), padL - 4, y);
    }

    // Linha de mediana
    if (st.median !== null) {
      const ym = padT + ph * (1 - st.median / maxY);
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(129,182,76,0.85)';
      ctx.beginPath();
      ctx.moveTo(padL, ym);
      ctx.lineTo(w - padR, ym);
      ctx.stroke();
      ctx.restore();
    }

    const step = pw / list.length;
    const bw = Math.max(2, step * 0.72);
    list.forEach((e, i) => {
      const x = padL + i * step + (step - bw) / 2;
      const bh = Math.max(2, (e.spent / maxY) * ph);
      const y = padT + ph - bh;
      let fill = '#81B64C';
      if (state.colorMode === 'cls' && e.cls) {
        fill = e.cls.color || '#81B64C';
      } else {
        const ratio = Math.min(1, e.spent / Math.max(1, st.max));
        const hue = 110 - ratio * 105; // verde -> laranja -> vermelho
        fill = `hsl(${Math.round(hue)}, 68%, 54%)`;
      }
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, bw, bh);

      if (e.spent >= longThresh && e.spent > 0) {
        ctx.strokeStyle = '#FFD166';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x, y, bw, bh);
      }
      if (e.ply === cursor) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 1, Math.max(padT, y - 1), bw + 2, bh + 2);
      }
      state.hitBars.push({ x: padL + i * step, w: step, entry: e });
    });

    // Rótulos X
    ctx.fillStyle = '#BAB8B4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const labelEvery = Math.max(1, Math.ceil(list.length / 7));
    list.forEach((e, i) => {
      if (i % labelEvery === 0 || i === list.length - 1) {
        ctx.fillText(String(e.moveNumber), padL + i * step + step / 2, padT + ph + 5);
      }
    });

    noteEl.textContent = `Linha tracejada: mediana (${formatSec(st.median)}). Borda amarela: lance demorado (≥ ${formatSec(longThresh)}). Toque numa barra.`;
  }

  function drawScatter(ctx, w, h, data) {
    state.hitDots = [];
    if (!data.hasReview) {
      noteEl.textContent = 'Conclua a revisão local (Stockfish) para visualizar a perda de expectativa por tempo gasto.';
      ctx.fillStyle = '#BAB8B4';
      ctx.font = '12px -apple-system,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Revisão necessária para este gráfico', w / 2, h / 2);
      return;
    }
    const list = getFiltered(data.entries).filter(e => e.spent !== null && e.expectedLoss !== null);
    if (!list.length) {
      noteEl.textContent = 'Sem dados combinados de tempo e revisão para o filtro atual.';
      return;
    }
    const padL = 36, padR = 12, padT = 18, padB = 22;
    const pw = Math.max(10, w - padL - padR);
    const ph = Math.max(10, h - padT - padB);
    const st = statsOf(list.map(e => e.spent));
    const maxX = Math.max(2, st.max * 1.1);
    const maxY = Math.max(0.25, Math.max(...list.map(e => e.expectedLoss)) * 1.12);
    const xCut = Math.min(maxX * 0.75, Math.max(st.median * 1.5, (st.mean || 1) * 1.15));
    const yCut = 0.08; // ~8 pp de perda de expectativa

    const qx = padL + (xCut / maxX) * pw;
    const qy = padT + ph * (1 - yCut / maxY);

    // 4 regiões sutis
    ctx.fillStyle = 'rgba(129,182,76,0.08)';
    ctx.fillRect(padL, qy, qx - padL, padT + ph - qy); // Eficiente
    ctx.fillStyle = 'rgba(116,155,191,0.08)';
    ctx.fillRect(qx, qy, padL + pw - qx, padT + ph - qy); // Reflexão boa
    ctx.fillStyle = 'rgba(240,192,68,0.08)';
    ctx.fillRect(padL, padT, qx - padL, qy - padT); // Possível precipitação
    ctx.fillStyle = 'rgba(250,65,45,0.09)';
    ctx.fillRect(qx, padT, padL + pw - qx, qy - padT); // Reflexão baixa qualidade

    // Linhas divisórias
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(qx, padT); ctx.lineTo(qx, padT + ph);
    ctx.moveTo(padL, qy); ctx.lineTo(padL + pw, qy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Eixos
    ctx.fillStyle = '#BAB8B4';
    ctx.font = '9px -apple-system,sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Precipitação?', padL + 4, padT + 10);
    ctx.fillText('Eficiente', padL + 4, padT + ph - 4);
    ctx.textAlign = 'right';
    ctx.fillText('Demora + erro', padL + pw - 4, padT + 10);
    ctx.fillText('Reflexão boa', padL + pw - 4, padT + ph - 4);

    ctx.textAlign = 'center';
    ctx.fillText('0s', padL, padT + ph + 13);
    ctx.fillText(formatSec(maxX, true), padL + pw, padT + ph + 13);
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(maxY * 100) + 'pp', padL - 4, padT + 4);
    ctx.fillText('0pp', padL - 4, padT + ph);

    list.forEach(e => {
      const cx = padL + (e.spent / maxX) * pw;
      const cy = padT + ph * (1 - Math.min(maxY, e.expectedLoss) / maxY);
      const r = e.ply === cursor ? 6.5 : 4.2;
      ctx.fillStyle = e.cls?.color || '#81B64C';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      if (e.ply === cursor) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      state.hitDots.push({ x: cx, y: cy, r: 10, entry: e });
    });

    noteEl.textContent = `Limites adaptativos: tempo ≥ ${formatSec(xCut)} · perda ≥ 8 pp. Um lance demorado não é automaticamente um erro.`;
  }

  function renderLegend(data) {
    if (!legendEl) return;
    const myName = activeGame?.[data.myColor]?.username || 'Você';
    const oppColor = data.myColor === 'white' ? 'black' : 'white';
    const oppName = activeGame?.[oppColor]?.username || 'Adversário';
    const trouble = data.tc.base ? Math.max(10, Math.min(30, data.tc.base * 0.15)) : 20;
    const items = [];
    if (state.view === 'clock') {
      if (state.scope !== 'opp') {
        items.push(`<span class="tm-leg-item"><i class="tm-leg-line" style="background:#81B64C"></i>${myName}</span>`);
      }
      if (state.scope !== 'me') {
        items.push(`<span class="tm-leg-item"><i class="tm-leg-line" style="background:#749BBF"></i>${oppName}</span>`);
      }
      items.push(`<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:rgba(250,65,45,0.45)"></i>Pressão (≤ ${formatSec(trouble)})</span>`);
      items.push('<span class="tm-leg-item"><i class="tm-leg-line" style="background:#FFFFFF;height:10px;width:2px"></i>Lance atual</span>');
    } else if (state.view === 'scatter') {
      items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:rgba(129,182,76,0.65)"></i>Eficiente</span>');
      items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:rgba(116,155,191,0.65)"></i>Reflexão boa</span>');
      items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:rgba(240,192,68,0.65)"></i>Precipitação?</span>');
      items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:rgba(250,65,45,0.65)"></i>Demora + erro</span>');
    } else {
      if (state.colorMode === 'time') {
        items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:hsl(105,68%,54%)"></i>Rápido</span>');
        items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:hsl(52,68%,54%)"></i>Médio</span>');
        items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:hsl(10,68%,54%)"></i>Lento</span>');
      } else {
        items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:#81B64C"></i>Melhor/Bom</span>');
        items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:#F0C044"></i>Imprecisão</span>');
        items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:#FFA459"></i>Erro</span>');
        items.push('<span class="tm-leg-item"><i class="tm-leg-swatch" style="background:#FA412D"></i>Erro grave</span>');
      }
      items.push('<span class="tm-leg-item"><i class="tm-leg-dash"></i>Mediana</span>');
      items.push('<span class="tm-leg-item"><i class="tm-leg-swatch tm-leg-ring" style="border-color:#FFD166"></i>Demorado</span>');
    }
    legendEl.innerHTML = items.join('');
  }

  function drawClock(ctx, w, h, data) {
    state.hitBars = [];
    const showMine = state.scope !== 'opp';
    const showOpp = state.scope !== 'me';
    const mine = showMine ? data.entries.filter(e => e.isMine && e.clk !== null) : [];
    const opp = showOpp ? data.entries.filter(e => !e.isMine && e.clk !== null) : [];
    const visible = [...mine, ...opp].sort((a, b) => a.ply - b.ply);
    if (!visible.length) {
      noteEl.textContent = data.hasAnyClock
        ? 'Sem registros de relógio para o filtro selecionado.'
        : 'Este PGN não possui dados de evolução do relógio (%clk).';
      return;
    }
    const padL = 38, padR = 10, padT = 14, padB = 22;
    const pw = Math.max(10, w - padL - padR);
    const ph = Math.max(10, h - padT - padB);
    const maxPly = Math.max(1, data.entries.length);
    const maxClk = Math.max(10, data.tc.base || 0, ...visible.map(e => e.clk));
    const trouble = data.tc.base ? Math.max(10, Math.min(30, data.tc.base * 0.15)) : 20;

    // Zona de pressão de tempo
    const ty = padT + ph * (1 - trouble / maxClk);
    ctx.fillStyle = 'rgba(250,65,45,0.12)';
    ctx.fillRect(padL, ty, pw, padT + ph - ty);

    // Linhas guia
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.fillStyle = '#BAB8B4';
    ctx.font = '10px -apple-system,sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 2; i++) {
      const y = padT + ph * (1 - i / 2);
      ctx.beginPath();
      ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillText(formatSec((maxClk * i) / 2, true), padL - 4, y);
    }

    const drawLine = (pts, stroke) => {
      if (!pts.length) return;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const x = padL + (p.ply / maxPly) * pw;
        const y = padT + ph * (1 - p.clk / maxClk);
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    if (showMine) drawLine(mine, '#81B64C');
    if (showOpp) drawLine(opp, '#749BBF');

    // Marcador do lance selecionado
    if (cursor > 0) {
      const cx = padL + (cursor / maxPly) * pw;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, padT); ctx.lineTo(cx, padT + ph); ctx.stroke();
    }

    ctx.fillStyle = '#BAB8B4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('1', padL, padT + ph + 5);
    ctx.fillText(String(Math.ceil(maxPly / 2)), padL + pw, padT + ph + 5);

    visible.forEach(e => {
      state.hitBars.push({ x: padL + ((e.ply - 0.5) / maxPly) * pw, w: Math.max(6, pw / maxPly), entry: e });
    });

    const scopeLabel = state.scope === 'me' ? 'Seus lances' : state.scope === 'opp' ? 'Adversário' : 'Ambos os jogadores';
    noteEl.textContent = `${scopeLabel} · Faixa vermelha: pressão de tempo (≤ ${formatSec(trouble)}). Toque no gráfico para navegar.`;
  }

  function renderMetrics(data) {
    const mine = getFiltered(data.entries);
    const mineTimes = mine.map(e => e.spent).filter(v => v !== null);
    const st = statsOf(mineTimes);
    const longThresh = st.n ? Math.max(st.p90 || 0, (st.median || 0) * 2, 1) : 0;
    const longCount = mineTimes.filter(v => v >= longThresh).length;

    const kpiItems = [
      ['Média / lance', formatSec(st.mean)],
      ['Mediana', formatSec(st.median)],
      ['Maior tempo', formatSec(st.max)],
      ['Desvio-padrão', formatSec(st.std)],
      ['Percentil 90', formatSec(st.p90)],
      ['Lances demorados', st.n ? String(longCount) : '—']
    ];
    kpisEl.innerHTML = kpiItems.map(([k, v]) => `<div class="tm-kpi"><span>${k}</span><strong>${v}</strong></div>`).join('');

    // Tempo por fase
    const phaseSums = { abertura: 0, meio_jogo: 0, final: 0 };
    const phaseCounts = { abertura: 0, meio_jogo: 0, final: 0 };
    mine.forEach(e => {
      if (e.spent !== null) {
        phaseSums[e.phase] += e.spent;
        phaseCounts[e.phase]++;
      }
    });
    const phaseLabels = [['abertura', 'Abertura'], ['meio_jogo', 'Meio-jogo'], ['final', 'Final']];
    let html = phaseLabels.map(([k, lbl]) =>
      `<div class="tm-phase"><span>${lbl}</span><strong>${phaseCounts[k] ? formatSec(phaseSums[k]) : '—'}</strong></div>`
    ).join('');

    if (data.hasReview && st.n) {
      const quickErr = mine.filter(e => e.spent !== null && e.spent <= Math.max(1, st.median * 0.6) && ['mistake', 'blunder', 'miss'].includes(e.cls?.id)).length;
      const slowErr = mine.filter(e => e.spent !== null && e.spent >= longThresh && ['mistake', 'blunder', 'miss'].includes(e.cls?.id)).length;
      const troubleErr = mine.filter(e => e.inTimeTrouble && ['mistake', 'blunder', 'miss'].includes(e.cls?.id)).length;
      html += `<div class="tm-phase-note">Possíveis erros em lances rápidos: <b>${quickErr}</b> · em reflexões longas: <b>${slowErr}</b> · sob pressão do relógio: <b>${troubleErr}</b>.</div>`;
    }
    phasesEl.innerHTML = html;

    // Diagnóstico inteligente (lista prioritária)
    const scored = mine.map(e => {
      const timeExcess = (st.median && e.spent !== null) ? Math.max(0, (e.spent - st.median) / Math.max(1, st.median)) : 0;
      const sevMap = { blunder: 5, miss: 4, mistake: 3, inaccuracy: 1.5 };
      const sev = e.cls ? (sevMap[e.cls.id] || 0) : 0;
      const lossScore = e.expectedLoss !== null ? e.expectedLoss * 12 : 0;
      const troubleBonus = e.inTimeTrouble ? 0.8 : 0;
      const priority = (sev * 1.4 + lossScore + Math.min(3, timeExcess) * e.complexity + troubleBonus);
      return { e, priority, sev };
    }).filter(x => x.e.spent !== null || x.sev > 0);

    if (state.sortBy === 'time') scored.sort((a, b) => (b.e.spent || 0) - (a.e.spent || 0));
    else if (state.sortBy === 'severity') scored.sort((a, b) => (b.e.expectedLoss || 0) - (a.e.expectedLoss || 0) || b.sev - a.sev);
    else scored.sort((a, b) => b.priority - a.priority);

    diagListEl.replaceChildren();
    if (!scored.length) {
      const p = document.createElement('p');
      p.className = 'rd-sheet-empty';
      p.textContent = 'Sem dados suficientes para priorizar lances.';
      diagListEl.append(p);
      return;
    }
    scored.slice(0, 8).forEach(({ e }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tm-diag-item' + (e.ply === cursor ? ' active' : '');
      const clsTxt = e.cls ? e.cls.name : 'Sem revisão';
      const clsColor = e.cls ? e.cls.color : '#BAB8B4';
      btn.innerHTML =
        `<span class="tm-di-move">${e.moveNumber}${e.color === 'black' ? '…' : '.'} ${e.san}</span>` +
        `<span class="tm-di-cls" style="color:${clsColor}">${clsTxt}</span>` +
        `<span class="tm-di-time">${formatSec(e.spent)}</span>`;
      btn.onclick = () => {
        stopPlay();
        go(e.ply);
        showMoveDetail(e);
      };
      diagListEl.append(btn);
    });
  }

  function renderAll(forceReextract) {
    if (!details.open && !forceReextract) return;
    const revLen = (typeof Review !== 'undefined' && Review.game === activeGame) ? Review.results.length : 0;
    if (forceReextract || !state.data || state.lastGame !== activeGame || state.lastReviewLen !== revLen) {
      state.data = extractTimeData(activeGame);
      state.lastGame = activeGame;
      state.lastReviewLen = revLen;
    }
    const data = state.data;
    const tc = data.tc;
    const mode = activeGame ? (TIME_LABELS[activeGame.time_class] || activeGame.time_class || 'Partida') : '—';
    const incTxt = tc.inc ? ` · +${tc.inc}s` : '';
    subheadEl.textContent = `Controle: ${tc.raw} (${mode}${incTxt})`;
    colorWrap.hidden = state.view !== 'bars';

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(260, Math.round(rect.width || canvas.clientWidth || 320));
    const ch = 200;
    if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
      canvas.width = cw * dpr;
      canvas.height = ch * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cw, ch);

    if (state.view === 'bars') drawBars(ctx, cw, ch, data);
    else if (state.view === 'scatter') drawScatter(ctx, cw, ch, data);
    else drawClock(ctx, cw, ch, data);
    ctx.restore();

    renderLegend(data);
    renderMetrics(data);
    const curEntry = data.entries.find(e => e.ply === cursor);
    if (curEntry) showMoveDetail(curEntry);
  }

  // Eventos de UI
  details.addEventListener('toggle', () => {
    if (details.open) requestAnimationFrame(() => renderAll(true));
  });

  details.querySelectorAll('.tm-tabs button').forEach(btn => {
    btn.onclick = () => {
      state.view = btn.dataset.view;
      details.querySelectorAll('.tm-tabs button').forEach(b => b.classList.toggle('active', b === btn));
      renderAll(false);
    };
  });

  details.querySelectorAll('#tm-scope button').forEach(btn => {
    btn.onclick = () => {
      state.scope = btn.dataset.scope;
      details.querySelectorAll('#tm-scope button').forEach(b => b.classList.toggle('active', b === btn));
      renderAll(false);
    };
  });

  details.querySelectorAll('#tm-color-mode button').forEach(btn => {
    btn.onclick = () => {
      state.colorMode = btn.dataset.mode;
      details.querySelectorAll('#tm-color-mode button').forEach(b => b.classList.toggle('active', b === btn));
      renderAll(false);
    };
  });

  details.querySelector('#tm-sort').onchange = (e) => {
    state.sortBy = e.target.value;
    renderAll(false);
  };

  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    let picked = null;
    if (state.view === 'scatter') {
      let bestD = 18;
      for (const d of state.hitDots) {
        const dist = Math.hypot(x - d.x, y - d.y);
        if (dist < bestD) { bestD = dist; picked = d.entry; }
      }
    } else {
      const hit = state.hitBars.find(b => x >= b.x && x <= b.x + b.w);
      picked = hit ? hit.entry : null;
    }
    if (picked) {
      stopPlay();
      go(picked.ply);
      showMoveDetail(picked);
      renderAll(false);
    }
  });

  // Sincronizar com navegação de lances e revisão sem modificar módulos existentes
  const prevRenderBoard = window.renderBoard;
  window.renderBoard = function (...args) {
    const res = prevRenderBoard.apply(this, args);
    if (details.open) renderAll(false);
    return res;
  };
  if (typeof Review !== 'undefined' && typeof Review.refresh === 'function') {
    const prevRefresh = Review.refresh;
    Review.refresh = function (...args) {
      const res = prevRefresh.apply(this, args);
      if (details.open) renderAll(true);
      return res;
    };
  }
})();
