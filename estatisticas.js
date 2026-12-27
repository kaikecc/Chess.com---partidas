(() => {
  'use strict';

  const mainGrid = document.querySelector('main');
  const balance = document.querySelector('.balance');
  const mount = mainGrid || (balance ? balance.parentElement : document.querySelector('.stage-inner'));
  if (!mount) return;

  const style = document.createElement('style');
  style.textContent = `
    .adv-stats{grid-column:1 / -1;width:100%;margin:10px 0 24px;padding:0;background:#262421;border:1px solid #383633;border-radius:10px;color:#f2f1ef;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    .adv-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 20px;border-bottom:1px solid #383633;background:#211f1d}
    .adv-title{display:flex;align-items:center;gap:8px;margin:0;font-size:16px;font-weight:800;color:#fff;letter-spacing:-.01em}
    .adv-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .adv-controls select{background:#302e2b;color:#efeeec;border:1px solid #45433f;border-radius:5px;padding:6px 10px;font:inherit;font-size:12px;color-scheme:dark;cursor:pointer}
    .adv-controls select:focus{outline:2px solid #58b9e0;outline-offset:0}
    .adv-body{display:grid;grid-template-columns:190px minmax(0,1fr);min-height:300px}
    .adv-nav{display:flex;flex-direction:column;gap:3px;padding:12px;border-right:1px solid #34322f;background:#211f1d}
    .adv-nav button{display:flex;align-items:center;gap:8px;width:100%;text-align:left;background:transparent;border:0;border-radius:5px;padding:9px 11px;color:#bab8b4;font-size:13px;font-weight:600;cursor:pointer}
    .adv-nav button:hover{background:#302e2b;color:#fff}
    .adv-nav button.active{background:#3a3835;color:#fff}
    .adv-nav svg{width:16px;height:16px;flex:none;opacity:.9}
    .adv-main{padding:18px 22px;min-width:0}
    .adv-rating-row{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:10px}
    .adv-subhead{font-size:15px;font-weight:800;color:#fff;margin:0;display:flex;align-items:center;gap:6px}
    .adv-rating-val{display:flex;align-items:baseline;gap:6px;font-variant-numeric:tabular-nums}
    .adv-rating-val strong{font-size:22px;font-weight:800;color:#fff}
    .adv-delta{font-size:13px;font-weight:700}
    .adv-delta.up{color:#8cb55a}
    .adv-delta.down{color:#e7513b}
    .adv-delta.flat{color:#989795}
    .adv-chart{display:block;width:100%;height:210px;border-radius:6px;background:#1e1d1b}
    .adv-seg{display:flex;justify-content:center;gap:0;margin:14px auto 12px;width:fit-content;background:#302e2b;border-radius:6px;padding:3px}
    .adv-seg button{border:0;background:transparent;color:#bab8b4;font-size:12px;font-weight:700;padding:6px 16px;border-radius:4px;cursor:pointer}
    .adv-seg button.active{background:#4a4845;color:#fff}
    .adv-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
    .adv-kpi{background:#302e2b;border-radius:6px;padding:12px 10px;text-align:center}
    .adv-kpi-label{font-size:11px;font-weight:700;color:#a6a39e;letter-spacing:.03em;text-transform:uppercase;display:flex;align-items:center;justify-content:center;gap:5px}
    .adv-kpi-pct{color:#c9c7c3;font-weight:600}
    .adv-kpi strong{display:block;font-size:22px;font-weight:800;color:#fff;margin-top:4px;font-variant-numeric:tabular-nums}
    .adv-kpi.win strong{color:#8cb55a}
    .adv-kpi.loss strong{color:#e7513b}
    .adv-kpi.draw strong{color:#c9c7c3}
    .adv-box{background:#302e2b;border-radius:6px;padding:12px 16px;margin-top:12px}
    .adv-box h3{margin:0 0 10px;font-size:13px;font-weight:800;color:#e6e5e3}
    .adv-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 12px;padding:7px 0;border-bottom:1px solid #3d3b37;font-size:13px;align-items:center}
    .adv-row:last-child{border-bottom:0;padding-bottom:0}
    .adv-row-name{color:#f2f1ef;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .adv-row-meta{color:#bab8b4;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
    .adv-bar{grid-column:1 / -1;display:flex;height:8px;border-radius:4px;overflow:hidden;background:#1e1d1b}
    .adv-bar .w{background:#8cb55a}
    .adv-bar .d{background:#989795}
    .adv-bar .l{background:#e7513b}
    .adv-bar .b{background:#58b9e0}
    .adv-mini-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:8px}
    .adv-mini{background:#262421;border:1px solid #3a3835;border-radius:6px;padding:11px 12px}
    .adv-mini small{display:block;font-size:10px;color:#a6a39e;text-transform:uppercase;font-weight:700}
    .adv-mini strong{display:block;font-size:18px;color:#fff;margin-top:3px;font-variant-numeric:tabular-nums}
    .adv-mini small.adv-mini-sub{margin-top:3px;font-size:11px;text-transform:none;font-weight:500;color:#bab8b4}
    .adv-rec-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:10px}
    .adv-rec{display:flex;flex-direction:column;gap:4px;text-align:left;width:100%;background:#262421;border:1px solid #3a3835;border-radius:6px;padding:11px 12px;color:#f2f1ef;cursor:pointer;font:inherit}
    .adv-rec:hover{border-color:#58b9e0;background:#2c2a27}
    .adv-rec-label{font-size:10px;text-transform:uppercase;letter-spacing:.03em;color:#a6a39e;font-weight:700}
    .adv-rec-val{font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;color:#fff}
    .adv-rec-val.win{color:#8cb55a}
    .adv-rec-val.loss{color:#e7513b}
    .adv-rec-val.draw{color:#c9c7c3}
    .adv-rec-meta{font-size:12px;color:#c9c7c3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .adv-rec-sub{font-size:11px;color:#989795}
    .adv-moves-chart{display:block;width:100%;height:190px;border-radius:6px;background:#1e1d1b}
    .adv-legend{display:flex;gap:14px;justify-content:flex-end;margin:6px 0 0;font-size:11px;color:#bab8b4}
    .adv-legend span{display:inline-flex;align-items:center;gap:5px}
    .adv-legend i{display:inline-block;width:10px;height:10px;border-radius:2px}
    .adv-split{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}
    .adv-split .adv-box{margin-top:0}
    .adv-empty{padding:26px 14px;text-align:center;color:#a6a39e;font-size:13px}
    @media(max-width:760px){.adv-split{grid-template-columns:1fr}}
    .adv-br-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap}
    .adv-br-title{display:flex;align-items:center;gap:10px;margin:0;font-size:18px;font-weight:800;color:#fff}
    .adv-br-badge-lg{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#1baca6;color:#fff;font-weight:900;font-size:15px;letter-spacing:-.04em}
    .adv-br-count{font-size:22px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums}
    .adv-br-cats{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}
    .adv-br-cat{border:1px solid #3d3b37;background:#302e2b;color:#c9c7c3;border-radius:6px;padding:6px 11px;font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
    .adv-br-cat:hover{background:#3a3835;color:#fff}
    .adv-br-cat.active{background:#1baca6;border-color:#1baca6;color:#fff}
    .adv-br-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
    .adv-br-card{display:flex;flex-direction:column;gap:5px;text-align:left;padding:8px;border-radius:8px;background:#302e2b;border:1px solid #3d3b37;color:#f2f1ef;cursor:pointer;font:inherit;transition:transform .12s,border-color .12s}
    .adv-br-card:hover{border-color:#1baca6;transform:translateY(-1px)}
    .adv-br-player{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:12px;line-height:1.2}
    .adv-br-player strong{font-weight:700;color:#f2f1ef;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .adv-br-player span{color:#a6a39e;font-variant-numeric:tabular-nums;flex:none}
    .adv-br-board{position:relative;width:100%;aspect-ratio:1;display:grid;grid-template-columns:repeat(8,1fr);border-radius:3px;overflow:hidden;background:#779556}
    .adv-br-sq{position:relative;aspect-ratio:1;display:grid;place-items:center}
    .adv-br-sq.light{background:#ebecd0}
    .adv-br-sq.dark{background:#779556}
    .adv-br-sq.hl::after{content:"";position:absolute;inset:0;background:rgba(27,172,166,.46);z-index:0}
    .adv-br-sq img{position:relative;z-index:1;width:94%;height:94%;object-fit:contain;pointer-events:none}
    .adv-br-sq .fb{position:relative;z-index:1;font-size:clamp(14px,2vw,24px);line-height:1}
    .adv-br-sq .fb.w{color:#fff;text-shadow:0 1px 2px #111}
    .adv-br-sq .fb.b{color:#1c1b19}
    .adv-br-sq .coord{position:absolute;font-size:8px;font-weight:700;z-index:2;line-height:1;opacity:.85}
    .adv-br-sq.light .coord{color:#779556}
    .adv-br-sq.dark .coord{color:#ebecd0}
    .adv-br-sq .coord.r{top:2px;left:2px}
    .adv-br-sq .coord.f{bottom:1px;right:2px}
    .adv-br-arrow{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}
    .adv-br-pill{position:absolute;top:2px;right:2px;z-index:4;width:38%;max-width:22px;min-width:15px;aspect-ratio:1;border-radius:50%;background:#1baca6;color:#fff;font-size:9px;font-weight:900;display:grid;place-items:center;box-shadow:0 1px 3px rgba(0,0,0,.45);letter-spacing:-.05em}
    .adv-br-foot{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:#bab8b4;margin-top:2px}
    .adv-br-foot em{font-style:normal;color:#52d1cc;font-weight:700}
    .adv-br-empty{padding:28px 18px;text-align:center;color:#bab8b4;background:#302e2b;border-radius:8px;font-size:13px;line-height:1.5}
    .adv-br-empty button{margin-top:12px;border:0;border-radius:6px;background:#81b64c;color:#fff;font-weight:700;padding:8px 14px;cursor:pointer}
    @media(max-width:1050px){.adv-br-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:620px){.adv-br-grid{grid-template-columns:1fr}}
    @media(max-width:760px){
      .adv-body{grid-template-columns:1fr}
      .adv-nav{flex-direction:row;overflow-x:auto;border-right:0;border-bottom:1px solid #34322f}
      .adv-nav button{width:auto;white-space:nowrap}
      .adv-kpis,.adv-mini-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
    }
  `;
  document.head.append(style);

  const section = document.createElement('section');
  section.className = 'adv-stats panel';
  section.setAttribute('aria-label', 'Estatísticas Avançadas');
  section.innerHTML = `
    <div class="adv-head">
      <h2 class="adv-title">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#58b9e0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l5-5 4 4 8-9"/><path d="M16 7h4v4"/></svg>
        Estatísticas Avançadas
      </h2>
      <div class="adv-controls">
        <select id="adv-tc" aria-label="Ritmo">
          <option value="all">Todos os ritmos</option>
          <option value="rapid">Rápida</option>
          <option value="blitz">Blitz</option>
          <option value="bullet">Bullet</option>
          <option value="daily">Diária</option>
        </select>
        <select id="adv-period" aria-label="Período">
          <option value="all">Todo o período</option>
          <option value="30">30 dias</option>
          <option value="90">90 dias</option>
          <option value="365">1 ano</option>
        </select>
      </div>
    </div>
    <div class="adv-body">
      <nav class="adv-nav" aria-label="Categorias de estatísticas">
        <button type="button" data-tab="overview" class="active">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>
          Visão geral
        </button>
        <button type="button" data-tab="openings">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11a2 2 0 0 1 1 .3A2 2 0 0 1 13 4h5.5A1.5 1.5 0 0 1 20 5.5V18a1 1 0 0 1-1 1h-5a2 2 0 0 0-1.5.7h-1A2 2 0 0 0 10 19H5a1 1 0 0 1-1-1V5.5z"/></svg>
          Aberturas
        </button>
        <button type="button" data-tab="results">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
          Finais
        </button>
        <button type="button" data-tab="colors">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16" /><rect x="3" y="4" width="9" height="16" rx="1" fill="currentColor"/></svg>
          Por cor
        </button>
        <button type="button" data-tab="time">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>
          Tempo
        </button>
        <button type="button" data-tab="moves">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>
          Lances
        </button>
        <button type="button" data-tab="brilliants">
          <span style="display:inline-grid;place-items:center;width:16px;height:16px;border-radius:50%;background:#1baca6;color:#fff;font-size:9px;font-weight:900;letter-spacing:-.05em;flex:none" aria-hidden="true">!!</span>
          Jogadas Brilhantes
        </button>
      </nav>
      <div class="adv-main" id="adv-main"></div>
    </div>
  `;

  if (mainGrid) mainGrid.append(section);
  else if (balance) balance.after(section);
  else mount.append(section);

  const main = section.querySelector('#adv-main');
  const tcSelect = section.querySelector('#adv-tc');
  const periodSelect = section.querySelector('#adv-period');
  let activeTab = 'overview';
  let activeColor = 'all';
  let activeBrilliantCat = 'all';

  section.querySelectorAll('.adv-nav button').forEach(btn => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      section.querySelectorAll('.adv-nav button').forEach(b => b.classList.toggle('active', b === btn));
      render();
    });
  });
  tcSelect.addEventListener('change', render);
  periodSelect.addEventListener('change', render);

  const getUser = () => (window.currentChessUser || 'kaikecc').toLowerCase();

  function outcomeOf(g, user) {
    const color = ['white', 'black'].find(c => (g?.[c]?.username || '').toLowerCase() === user);
    if (!color) return null;
    const oppColor = color === 'white' ? 'black' : 'white';
    const myResult = g[color]?.result || '';
    const oppResult = g[oppColor]?.result || '';
    const pgnRes = (g.pgn?.match(/\[Result\s+"([^"]+)"\]/) || [])[1] || '';
    let outcome = 'draw';
    if (myResult === 'win' || (pgnRes === '1-0' && color === 'white') || (pgnRes === '0-1' && color === 'black')) outcome = 'win';
    else if (oppResult === 'win' || (pgnRes === '1-0' && color === 'black') || (pgnRes === '0-1' && color === 'white')) outcome = 'loss';

    const rawReason = outcome === 'win' ? oppResult : outcome === 'loss' ? myResult : myResult;
    return {
      color,
      rating: Number(g[color]?.rating) || null,
      oppRating: Number(g[oppColor]?.rating) || null,
      outcome,
      reason: rawReason || 'other',
      endTime: Number(g.end_time) || 0,
      timeClass: g.time_class || 'other',
      pgn: g.pgn || ''
    };
  }

  function reasonLabel(r) {
    const map = {
      checkmated: 'Xeque-mate',
      resigned: 'Desistência',
      timeout: 'Tempo esgotado',
      abandoned: 'Abandono',
      stalemate: 'Afogamento',
      insufficient: 'Material insuficiente',
      repetition: 'Repetição',
      agreed: 'Acordo mútuo',
      '50move': 'Regra dos 50 lances',
      timevsinsufficient: 'Tempo vs. material insuf.'
    };
    return map[r] || 'Outro';
  }

  function translateOpening(name) {
    const exact = {
      'Italian Game': 'Abertura Italiana',
      'Sicilian Defense': 'Defesa Siciliana',
      'Philidor Defense': 'Defesa Philidor',
      'French Defense': 'Defesa Francesa',
      'Caro Kann Defense': 'Defesa Caro-Kann',
      'Caro-Kann Defense': 'Defesa Caro-Kann',
      'London System': 'Sistema Londres',
      'Scotch Game': 'Abertura Escocesa',
      'Scandinavian Defense': 'Defesa Escandinava',
      'Vienna Game': 'Abertura de Viena',
      "Bishop's Opening": 'Abertura do Bispo',
      'Center Game': 'Abertura do Centro',
      'English Opening': 'Abertura Inglesa',
      'Dutch Defense': 'Defesa Holandesa',
      'Pirc Defense': 'Defesa Pirc',
      'Modern Defense': 'Defesa Moderna',
      "Alekhine's Defense": 'Defesa Alekhine',
      'Slav Defense': 'Defesa Eslava',
      "Petrov's Defense": 'Defesa Petrov',
      'Petrovs Defense': 'Defesa Petrov',
      'Ruy Lopez': 'Ruy López',
      "Queen's Gambit": 'Gambito da Dama',
      "King's Gambit": 'Gambito do Rei',
      "King's Pawn": 'Peão do Rei',
      "Queen's Pawn": 'Peão da Dama',
      'Four Knights': 'Quatro Cavalos',
      'Two Knights': 'Dois Cavalos',
      'Three Knights': 'Três Cavalos',
      'Englund Gambit': 'Gambito Englund',
      'Stafford Gambit': 'Gambito Stafford',
      'Danish Gambit': 'Gambito Dinamarquês',
      'Evans Gambit': 'Gambito Evans',
      'Indian Game': 'Partida Índia',
      'Nimzo Indian': 'Defesa Nimzoíndia',
      'Catalan Opening': 'Abertura Catalã'
    };
    for (const [en, pt] of Object.entries(exact)) {
      if (name.toLowerCase().startsWith(en.toLowerCase())) {
        return pt + name.slice(en.length);
      }
    }
    return name
      .replace(/\bDefense\b/gi, 'Defesa')
      .replace(/\bOpening\b/gi, 'Abertura')
      .replace(/\bGame\b/gi, 'Partida')
      .replace(/\bGambit\b/gi, 'Gambito')
      .replace(/\bAttack\b/gi, 'Ataque')
      .replace(/\bSystem\b/gi, 'Sistema')
      .replace(/\bVariation\b/gi, 'Variação')
      .replace(/\bAccepted\b/gi, 'Aceito')
      .replace(/\bDeclined\b/gi, 'Recusado')
      .replace(/\bKnights\b/gi, 'Cavalos')
      .replace(/\bPawn\b/gi, 'Peão');
  }

  function openingName(pgn) {
    const url = (pgn.match(/\[ECOUrl\s+"([^"]+)"\]/i) || [])[1];
    if (url) {
      const slug = url.split('/openings/')[1] || '';
      if (slug) {
        const clean = decodeURIComponent(slug).replace(/[-_]+/g, ' ').replace(/\s+\d+\..*$/, '').trim();
        const words = clean.split(' ');
        return translateOpening(words.slice(0, 3).join(' '));
      }
    }
    const eco = (pgn.match(/\[ECO\s+"([^"]+)"\]/i) || [])[1];
    return eco ? 'ECO ' + eco : 'Desconhecida';
  }

  function parseClockStats(pgn, color) {
    const body = pgn.replace(/^\[[^\r\n]*\]\s*$/gm, ' ');
    const comments = body.match(/\{[^}]*%clk[^}]*\}/g);
    if (!comments || comments.length < 2) return null;
    const tcM = pgn.match(/\[TimeControl\s+"([^"]+)"\]/i);
    let init = null, inc = 0;
    if (tcM && !tcM[1].includes('/') && tcM[1] !== '-') {
      const parts = tcM[1].split('+');
      init = Number(parts[0]) || null;
      inc = Number(parts[1]) || 0;
    }
    const times = [];
    for (const c of comments) {
      const m = c.match(/\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/);
      if (m) times.push(Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
    }
    if (times.length < 2) return null;
    const mine = times.filter((_, idx) => (color === 'white' ? idx % 2 === 0 : idx % 2 === 1));
    if (!mine.length) return null;
    const endClk = mine[mine.length - 1];
    let spent = 0, moves = 0;
    for (let i = 0; i < mine.length; i++) {
      const prev = i === 0 ? init : mine[i - 1];
      if (prev !== null && Number.isFinite(prev)) {
        const diff = Math.max(0, prev - mine[i] + inc);
        if (diff < 600) { spent += diff; moves++; }
      }
    }
    return { endClk, avgMove: moves ? spent / moves : null, moves: mine.length };
  }

  function moveCount(pgn) {
    const body = pgn.replace(/\{[^}]*\}/g, ' ').replace(/^\[[^\r\n]*\]\s*$/gm, ' ');
    const nums = body.match(/\b(\d+)\./g);
    return nums ? Number(nums[nums.length - 1]) : 0;
  }

  function pct(part, total) {
    return total ? ((part / total) * 100).toFixed(1) + '%' : '0%';
  }

  function filteredGames() {
    if (!Array.isArray(library) || !library.length) return [];
    const user = getUser();
    const tc = tcSelect.value;
    const period = periodSelect.value;
    const cutoff = period === 'all' ? 0 : Math.floor(Date.now() / 1000) - Number(period) * 86400;
    const rows = [];
    for (let i = 0; i < library.length; i++) {
      const g = library[i];
      const info = outcomeOf(g, user);
      if (!info) continue;
      if (tc !== 'all' && info.timeClass !== tc) continue;
      if (cutoff && info.endTime && info.endTime < cutoff) continue;
      info.libIndex = i;
      info.white = g?.white?.username || 'Brancas';
      info.black = g?.black?.username || 'Pretas';
      rows.push(info);
    }
    rows.sort((a, b) => a.endTime - b.endTime);
    return rows;
  }

  function drawRatingChart(canvas, rows) {
    const pts = rows.filter(r => r.rating !== null);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(200, Math.round(canvas.getBoundingClientRect().width || canvas.clientWidth || 420));
    const ch = Math.max(110, Math.round(canvas.getBoundingClientRect().height || 145));
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#1e1d1b';
    ctx.fillRect(0, 0, cw, ch);

    if (pts.length < 2) {
      ctx.fillStyle = '#a6a39e';
      ctx.font = '12px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Dados insuficientes para o gráfico de rating.', cw / 2, ch / 2);
      ctx.restore();
      return;
    }

    const padL = 40, padR = 12, padT = 14, padB = 22;
    const pw = cw - padL - padR, ph = ch - padT - padB;
    const minRaw = Math.min(...pts.map(p => p.rating));
    const maxRaw = Math.max(...pts.map(p => p.rating));
    const span = Math.max(40, maxRaw - minRaw);
    const minR = Math.floor((minRaw - span * 0.12) / 10) * 10;
    const maxR = Math.ceil((maxRaw + span * 0.12) / 10) * 10;
    const mapY = r => padT + ph - ((r - minR) / (maxR - minR || 1)) * ph;

    // Sample up to 120 points to keep curve readable
    const step = Math.max(1, Math.ceil(pts.length / 120));
    const sampled = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    const mapX = i => padL + (i / (sampled.length - 1)) * pw;

    // Grid lines & Y labels
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#989795';
    ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const ticks = 3;
    for (let t = 0; t <= ticks; t++) {
      const val = Math.round(minR + (maxR - minR) * (t / ticks));
      const y = mapY(val);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(cw - padR, y);
      ctx.stroke();
      ctx.fillText(String(val), padL - 6, y);
    }

    // Area gradient
    const linePath = new Path2D();
    const areaPath = new Path2D();
    sampled.forEach((p, i) => {
      const x = mapX(i), y = mapY(p.rating);
      if (i === 0) {
        linePath.moveTo(x, y);
        areaPath.moveTo(x, padT + ph);
        areaPath.lineTo(x, y);
      } else {
        const px = mapX(i - 1), py = mapY(sampled[i - 1].rating);
        const cx = (px + x) / 2;
        linePath.bezierCurveTo(cx, py, cx, y, x, y);
        areaPath.bezierCurveTo(cx, py, cx, y, x, y);
      }
    });
    areaPath.lineTo(mapX(sampled.length - 1), padT + ph);
    areaPath.closePath();

    const grad = ctx.createLinearGradient(0, padT, 0, padT + ph);
    grad.addColorStop(0, 'rgba(88, 185, 224, 0.36)');
    grad.addColorStop(1, 'rgba(88, 185, 224, 0.02)');
    ctx.fillStyle = grad;
    ctx.fill(areaPath);

    ctx.strokeStyle = '#58b9e0';
    ctx.lineWidth = 2;
    ctx.stroke(linePath);

    // X date labels (start, mid, end)
    ctx.fillStyle = '#989795';
    ctx.textBaseline = 'top';
    const fmtDate = ts => ts ? new Date(ts * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) : '';
    ctx.textAlign = 'left';
    ctx.fillText(fmtDate(sampled[0].endTime), padL, padT + ph + 6);
    ctx.textAlign = 'center';
    ctx.fillText(fmtDate(sampled[Math.floor(sampled.length / 2)].endTime), padL + pw / 2, padT + ph + 6);
    ctx.textAlign = 'right';
    ctx.fillText(fmtDate(sampled[sampled.length - 1].endTime), cw - padR, padT + ph + 6);
    ctx.restore();
  }

  function renderOverview(rows) {
    const colorRows = activeColor === 'all' ? rows : rows.filter(r => r.color === activeColor);
    const total = colorRows.length;
    const wins = colorRows.filter(r => r.outcome === 'win').length;
    const draws = colorRows.filter(r => r.outcome === 'draw').length;
    const losses = colorRows.filter(r => r.outcome === 'loss').length;

    const rated = rows.filter(r => r.rating !== null);
    const latest = rated.length ? rated[rated.length - 1].rating : null;
    const first = rated.length ? rated[0].rating : null;
    const diff = (latest !== null && first !== null) ? latest - first : null;
    const deltaHtml = diff === null ? '' :
      `<span class="adv-delta ${diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat'}">${diff > 0 ? '↑ +' : diff < 0 ? '↓ ' : ''}${diff}</span>`;
    const tcLabel = tcSelect.options[tcSelect.selectedIndex].textContent;

    const reasons = {};
    colorRows.forEach(r => {
      const k = r.outcome === 'draw' ? 'Empate' : reasonLabel(r.reason);
      reasons[k] = (reasons[k] || 0) + 1;
    });
    const topReasons = Object.entries(reasons).sort((a, b) => b[1] - a[1]).slice(0, 4);

    main.innerHTML = `
      <div class="adv-rating-row">
        <p class="adv-subhead">${tcLabel} · ${getUser()}</p>
        <div class="adv-rating-val"><strong>${latest !== null ? latest : '—'}</strong>${deltaHtml}</div>
      </div>
      <canvas class="adv-chart" id="adv-rating-canvas"></canvas>
      <div class="adv-seg" role="tablist" aria-label="Filtrar por cor">
        <button type="button" data-color="all" class="${activeColor === 'all' ? 'active' : ''}">Todas</button>
        <button type="button" data-color="white" class="${activeColor === 'white' ? 'active' : ''}">Brancas</button>
        <button type="button" data-color="black" class="${activeColor === 'black' ? 'active' : ''}">Pretas</button>
      </div>
      <div class="adv-kpis">
        <div class="adv-kpi"><span class="adv-kpi-label">Partidas</span><strong>${total}</strong></div>
        <div class="adv-kpi win"><span class="adv-kpi-label">Vitórias <span class="adv-kpi-pct">${pct(wins, total)}</span></span><strong>${wins}</strong></div>
        <div class="adv-kpi draw"><span class="adv-kpi-label">Empates <span class="adv-kpi-pct">${pct(draws, total)}</span></span><strong>${draws}</strong></div>
        <div class="adv-kpi loss"><span class="adv-kpi-label">Derrotas <span class="adv-kpi-pct">${pct(losses, total)}</span></span><strong>${losses}</strong></div>
      </div>
      <div class="adv-box">
        <h3>Como terminam as partidas</h3>
        ${topReasons.map(([name, count]) => `
          <div class="adv-row">
            <span class="adv-row-name">${name}</span>
            <span class="adv-row-meta">${count} (${pct(count, total)})</span>
            <div class="adv-bar"><div class="b" style="width:${total ? (count / total * 100) : 0}%"></div></div>
          </div>
        `).join('')}
      </div>
    `;

    main.querySelectorAll('.adv-seg button').forEach(btn => {
      btn.addEventListener('click', () => { activeColor = btn.dataset.color; render(); });
    });
    const canvas = main.querySelector('#adv-rating-canvas');
    if (canvas) drawRatingChart(canvas, rows);
  }

  function renderOpenings(rows) {
    const map = new Map();
    for (const r of rows) {
      const name = openingName(r.pgn);
      if (!map.has(name)) map.set(name, { name, w: 0, d: 0, l: 0, total: 0 });
      const entry = map.get(name);
      entry.total++;
      if (r.outcome === 'win') entry.w++;
      else if (r.outcome === 'draw') entry.d++;
      else entry.l++;
    }
    const list = [...map.values()].sort((a, b) => b.total - a.total).slice(0, 8);
    main.innerHTML = `
      <div class="adv-box" style="margin-top:0">
        <h3>Principais aberturas jogadas</h3>
        ${list.map(o => `
          <div class="adv-row">
            <span class="adv-row-name">${o.name}</span>
            <span class="adv-row-meta">${o.total} jogos · ${pct(o.w, o.total)} vitórias</span>
            <div class="adv-bar">
              <div class="w" style="width:${o.w / o.total * 100}%"></div>
              <div class="d" style="width:${o.d / o.total * 100}%"></div>
              <div class="l" style="width:${o.l / o.total * 100}%"></div>
            </div>
          </div>
        `).join('') || '<div class="adv-empty">Sem aberturas identificadas.</div>'}
      </div>
    `;
  }

  function renderResults(rows) {
    const wMap = {}, lMap = {};
    let winStreak = 0, curWin = 0, lossStreak = 0, curLoss = 0, sumMoves = 0, countedMoves = 0;
    for (const r of rows) {
      if (r.outcome === 'win') {
        wMap[reasonLabel(r.reason)] = (wMap[reasonLabel(r.reason)] || 0) + 1;
        curWin++; curLoss = 0; if (curWin > winStreak) winStreak = curWin;
      } else if (r.outcome === 'loss') {
        lMap[reasonLabel(r.reason)] = (lMap[reasonLabel(r.reason)] || 0) + 1;
        curLoss++; curWin = 0; if (curLoss > lossStreak) lossStreak = curLoss;
      } else { curWin = 0; curLoss = 0; }
      const mc = moveCount(r.pgn);
      if (mc > 0) { sumMoves += mc; countedMoves++; }
    }
    const wTotal = rows.filter(r => r.outcome === 'win').length;
    const lTotal = rows.filter(r => r.outcome === 'loss').length;
    const avgMoves = countedMoves ? (sumMoves / countedMoves).toFixed(1) : '—';

    const renderGroup = (title, map, tot, cls) => `
      <div class="adv-box">
        <h3>${title} (${tot})</h3>
        ${Object.entries(map).sort((a, b) => b[1] - a[1]).map(([k, v]) => `
          <div class="adv-row">
            <span class="adv-row-name">${k}</span>
            <span class="adv-row-meta">${v} (${pct(v, tot)})</span>
            <div class="adv-bar"><div class="${cls}" style="width:${tot ? (v / tot * 100) : 0}%"></div></div>
          </div>
        `).join('') || '<div class="adv-empty">Nenhum registro.</div>'}
      </div>`;

    main.innerHTML = `
      <div class="adv-mini-grid">
        <div class="adv-mini"><small>Média de lances</small><strong>${avgMoves}</strong></div>
        <div class="adv-mini"><small>Maior sequência</small><strong style="color:#8cb55a">${winStreak} V</strong></div>
        <div class="adv-mini"><small>Pior sequência</small><strong style="color:#e7513b">${lossStreak} D</strong></div>
        <div class="adv-mini"><small>Taxa de vitória</small><strong>${pct(wTotal, rows.length)}</strong></div>
      </div>
      ${renderGroup('Como você venceu', wMap, wTotal, 'w')}
      ${renderGroup('Como você perdeu', lMap, lTotal, 'l')}
    `;
  }

  function renderColors(rows) {
    const statFor = color => {
      const list = rows.filter(r => r.color === color);
      const w = list.filter(r => r.outcome === 'win').length;
      const d = list.filter(r => r.outcome === 'draw').length;
      const l = list.filter(r => r.outcome === 'loss').length;
      const opps = list.filter(r => r.oppRating !== null);
      const avgOpp = opps.length ? Math.round(opps.reduce((s, r) => s + r.oppRating, 0) / opps.length) : '—';
      return { total: list.length, w, d, l, avgOpp };
    };
    const w = statFor('white'), b = statFor('black');
    const card = (label, s) => `
      <div class="adv-box">
        <h3>${label} (${s.total} partidas)</h3>
        <div class="adv-row">
          <span class="adv-row-name">${s.w} V · ${s.d} E · ${s.l} D</span>
          <span class="adv-row-meta">${pct(s.w, s.total)} vitórias</span>
          <div class="adv-bar">
            <div class="w" style="width:${s.total ? s.w / s.total * 100 : 0}%"></div>
            <div class="d" style="width:${s.total ? s.d / s.total * 100 : 0}%"></div>
            <div class="l" style="width:${s.total ? s.l / s.total * 100 : 0}%"></div>
          </div>
        </div>
        <div class="adv-row">
          <span class="adv-row-name">Rating médio dos oponentes</span>
          <span class="adv-row-meta">${s.avgOpp}</span>
        </div>
      </div>`;
    main.innerHTML = card('Jogando de Brancas', w) + card('Jogando de Pretas', b);
  }

  function renderTime(rows) {
    let clkGames = 0, endSum = 0, paceSum = 0, paceCount = 0;
    const timeouts = rows.filter(r => r.outcome === 'loss' && r.reason === 'timeout').length;
    const losses = rows.filter(r => r.outcome === 'loss').length;
    const winsTimeout = rows.filter(r => r.outcome === 'win' && r.reason === 'timeout').length;
    for (const r of rows) {
      const s = parseClockStats(r.pgn, r.color);
      if (!s) continue;
      clkGames++;
      endSum += s.endClk;
      if (s.avgMove !== null) { paceSum += s.avgMove; paceCount++; }
    }
    const fmtSec = s => {
      const total = Math.max(0, Math.round(s));
      return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
    };
    const avgEnd = clkGames ? fmtSec(endSum / clkGames) : '—';
    const avgPace = paceCount ? (paceSum / paceCount).toFixed(1) + ' s' : '—';

    main.innerHTML = `
      <div class="adv-mini-grid">
        <div class="adv-mini"><small>Ritmo médio</small><strong>${avgPace} / lance</strong></div>
        <div class="adv-mini"><small>Tempo médio final</small><strong>${avgEnd}</strong></div>
        <div class="adv-mini"><small>Derrotas no tempo</small><strong style="color:#e7513b">${timeouts} (${pct(timeouts, losses)})</strong></div>
        <div class="adv-mini"><small>Vitórias no tempo</small><strong style="color:#8cb55a">${winsTimeout}</strong></div>
      </div>
      <div class="adv-box">
        <h3>Cobertura de relógio (%clk)</h3>
        <div class="adv-row">
          <span class="adv-row-name">Partidas com relógio registrado</span>
          <span class="adv-row-meta">${clkGames} / ${rows.length}</span>
          <div class="adv-bar"><div class="b" style="width:${rows.length ? clkGames / rows.length * 100 : 0}%"></div></div>
        </div>
      </div>
    `;
  }

  function drawMovesChart(canvas, buckets) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(220, Math.round(canvas.getBoundingClientRect().width || canvas.clientWidth || 420));
    const ch = Math.max(150, Math.round(canvas.getBoundingClientRect().height || 190));
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#1e1d1b';
    ctx.fillRect(0, 0, cw, ch);

    const maxTot = Math.max(1, ...buckets.map(b => b.w + b.d + b.l));
    const padL = 34, padR = 12, padT = 16, padB = 28;
    const pw = cw - padL - padR, ph = ch - padT - padB;

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#989795';
    ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let t = 0; t <= 3; t++) {
      const val = Math.round(maxTot * (t / 3));
      const y = padT + ph - (val / maxTot) * ph;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(cw - padR, y);
      ctx.stroke();
      ctx.fillText(String(val), padL - 6, y);
    }

    const slot = pw / buckets.length;
    const barW = Math.max(12, Math.min(44, slot * 0.62));
    buckets.forEach((b, i) => {
      const x = padL + i * slot + (slot - barW) / 2;
      let curY = padT + ph;
      const segs = [
        [b.w, '#8cb55a'],
        [b.d, '#989795'],
        [b.l, '#e7513b']
      ];
      for (const [val, color] of segs) {
        if (!val) continue;
        const h = (val / maxTot) * ph;
        ctx.fillStyle = color;
        ctx.fillRect(x, curY - h, barW, h);
        curY -= h;
      }
      const tot = b.w + b.d + b.l;
      if (tot > 0) {
        ctx.fillStyle = '#d6d4d0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(tot), x + barW / 2, Math.max(padT + 9, curY - 3));
      }
      ctx.fillStyle = '#bab8b4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(b.label, x + barW / 2, padT + ph + 8);
    });
    ctx.restore();
  }

  function renderMovesStats(rows) {
    const withMoves = rows
      .map(r => ({ ...r, moves: moveCount(r.pgn) }))
      .filter(r => r.moves > 0);

    if (!withMoves.length) {
      main.innerHTML = '<div class="adv-empty">Nenhuma partida com lances registrados para calcular estatísticas.</div>';
      return;
    }

    const wins = withMoves.filter(r => r.outcome === 'win');
    const losses = withMoves.filter(r => r.outcome === 'loss');
    const draws = withMoves.filter(r => r.outcome === 'draw');

    const avg = list => list.length ? (list.reduce((s, r) => s + r.moves, 0) / list.length).toFixed(1) : '—';
    const median = list => {
      if (!list.length) return '—';
      const sorted = list.map(r => r.moves).sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? String(sorted[mid]) : ((sorted[mid - 1] + sorted[mid]) / 2).toFixed(1);
    };
    const totalMoves = withMoves.reduce((s, r) => s + r.moves, 0);

    const byMax = list => list.length ? list.reduce((a, b) => b.moves > a.moves ? b : a) : null;
    const byMin = list => list.length ? list.reduce((a, b) => b.moves < a.moves ? b : a) : null;

    const longestAll = byMax(withMoves);
    const fastestWin = byMin(wins);
    const longestWin = byMax(wins);
    const fastestLoss = byMin(losses);
    const longestLoss = byMax(losses);
    const longestDraw = byMax(draws);

    const fmtDate = ts => ts ? new Date(ts * 1000).toLocaleDateString('pt-BR') : 'Data desconhecida';
    const tcMap = { rapid: 'Rápida', blitz: 'Blitz', bullet: 'Bullet', daily: 'Diária' };

    const recCard = (label, r, cls) => {
      if (!r) return '';
      const outTxt = r.outcome === 'win' ? 'Vitória' : r.outcome === 'loss' ? 'Derrota' : 'Empate';
      return `
        <button type="button" class="adv-rec" data-lib-index="${r.libIndex}" title="Abrir esta partida no tabuleiro">
          <span class="adv-rec-label">${label}</span>
          <span class="adv-rec-val ${cls || ''}">${r.moves} lances</span>
          <span class="adv-rec-meta">${r.white} × ${r.black}</span>
          <span class="adv-rec-sub">${outTxt} · ${reasonLabel(r.reason)} · ${tcMap[r.timeClass] || r.timeClass} · ${fmtDate(r.endTime)}</span>
        </button>`;
    };

    const defs = [
      { label: '1–10', min: 1, max: 10 },
      { label: '11–20', min: 11, max: 20 },
      { label: '21–30', min: 21, max: 30 },
      { label: '31–40', min: 31, max: 40 },
      { label: '41–50', min: 41, max: 50 },
      { label: '51–60', min: 51, max: 60 },
      { label: '61–80', min: 61, max: 80 },
      { label: '81+', min: 81, max: Infinity }
    ];
    const buckets = defs.map(d => {
      const list = withMoves.filter(r => r.moves >= d.min && r.moves <= d.max);
      return {
        label: d.label,
        total: list.length,
        w: list.filter(r => r.outcome === 'win').length,
        d: list.filter(r => r.outcome === 'draw').length,
        l: list.filter(r => r.outcome === 'loss').length
      };
    });

    const topExact = list => {
      const counts = new Map();
      for (const r of list) counts.set(r.moves, (counts.get(r.moves) || 0) + 1);
      return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 6);
    };
    const topWinMoves = topExact(wins);
    const topLossMoves = topExact(losses);

    const bestBucket = buckets.filter(b => b.total >= 5).sort((a, b) => (b.w / b.total) - (a.w / a.total))[0];
    const worstBucket = buckets.filter(b => b.total >= 5).sort((a, b) => (b.l / b.total) - (a.l / a.total))[0];

    const exactListHtml = (title, items, tot, cls, noun) => `
      <div class="adv-box">
        <h3>${title}</h3>
        ${items.map(([mv, cnt]) => `
          <div class="adv-row">
            <span class="adv-row-name">Lance ${mv}</span>
            <span class="adv-row-meta">${cnt} ${cnt === 1 ? noun : noun + 's'} (${pct(cnt, tot)})</span>
            <div class="adv-bar"><div class="${cls}" style="width:${tot ? (cnt / tot * 100) : 0}%"></div></div>
          </div>
        `).join('') || '<div class="adv-empty">Sem registros.</div>'}
      </div>`;

    main.innerHTML = `
      <div class="adv-mini-grid">
        <div class="adv-mini">
          <small>Média geral</small>
          <strong>${avg(withMoves)}</strong>
          <small class="adv-mini-sub">Mediana: ${median(withMoves)} · Total: ${totalMoves.toLocaleString('pt-BR')} lances</small>
        </div>
        <div class="adv-mini">
          <small>Média nas vitórias</small>
          <strong style="color:#8cb55a">${avg(wins)}</strong>
          <small class="adv-mini-sub">${wins.length} vitórias · mediana ${median(wins)}</small>
        </div>
        <div class="adv-mini">
          <small>Média nas derrotas</small>
          <strong style="color:#e7513b">${avg(losses)}</strong>
          <small class="adv-mini-sub">${losses.length} derrotas · mediana ${median(losses)}</small>
        </div>
        <div class="adv-mini">
          <small>Média nos empates</small>
          <strong style="color:#c9c7c3">${avg(draws)}</strong>
          <small class="adv-mini-sub">${draws.length} empates · mediana ${median(draws)}</small>
        </div>
      </div>

      <div class="adv-box">
        <h3>Distribuição de resultados por quantidade de lances</h3>
        <canvas class="adv-moves-chart" id="adv-moves-canvas"></canvas>
        <div class="adv-legend">
          <span><i style="background:#8cb55a"></i>Vitórias</span>
          <span><i style="background:#989795"></i>Empates</span>
          <span><i style="background:#e7513b"></i>Derrotas</span>
        </div>
        ${(bestBucket || worstBucket) ? `<p style="margin:10px 0 0;font-size:12px;color:#c9c7c3">${bestBucket ? `Melhor faixa (≥5 jogos): <strong>${bestBucket.label} lances</strong> (${pct(bestBucket.w, bestBucket.total)} vitórias).` : ''} ${worstBucket ? `Maior taxa de derrota: <strong>${worstBucket.label} lances</strong> (${pct(worstBucket.l, worstBucket.total)} derrotas).` : ''}</p>` : ''}
      </div>

      <div class="adv-box">
        <h3>Recordes de quantidade de lances <span style="font-weight:400;color:#989795;font-size:11px">(clique para abrir a partida)</span></h3>
        <div class="adv-rec-grid">
          ${recCard('Partida mais longa', longestAll, '')}
          ${recCard('Vitória mais rápida', fastestWin, 'win')}
          ${recCard('Vitória mais longa', longestWin, 'win')}
          ${recCard('Derrota mais rápida', fastestLoss, 'loss')}
          ${recCard('Derrota mais longa', longestLoss, 'loss')}
          ${recCard('Empate mais longo', longestDraw, 'draw')}
        </div>
      </div>

      <div class="adv-split">
        ${exactListHtml('Lances em que você mais venceu', topWinMoves, wins.length, 'w', 'vitória')}
        ${exactListHtml('Lances em que você mais perdeu', topLossMoves, losses.length, 'l', 'derrota')}
      </div>

      <div class="adv-box">
        <h3>Detalhamento por faixa de lances</h3>
        ${buckets.map(b => `
          <div class="adv-row">
            <span class="adv-row-name">${b.label} lances</span>
            <span class="adv-row-meta">${b.total} jogos · ${b.w}V / ${b.d}E / ${b.l}D · ${pct(b.w, b.total)} vitórias</span>
            <div class="adv-bar">
              <div class="w" style="width:${b.total ? (b.w / b.total * 100) : 0}%"></div>
              <div class="d" style="width:${b.total ? (b.d / b.total * 100) : 0}%"></div>
              <div class="l" style="width:${b.total ? (b.l / b.total * 100) : 0}%"></div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    const canvas = main.querySelector('#adv-moves-canvas');
    if (canvas) drawMovesChart(canvas, buckets);

    main.querySelectorAll('.adv-rec[data-lib-index]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.libIndex);
        if (typeof window.selectGame === 'function' && Number.isInteger(idx) && idx >= 0) {
          window.selectGame(idx);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });
  }

  function loadStoredBrilliants() {
    try {
      const raw = JSON.parse(localStorage.getItem('chess_brilliant_moves_v1') || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  function findLibraryIndexForBrilliant(entry) {
    if (!Array.isArray(library) || !library.length) return -1;
    if (entry.uuid) {
      const idx = library.findIndex(g => g.uuid && g.uuid === entry.uuid);
      if (idx >= 0) return idx;
    }
    if (entry.url) {
      const idx = library.findIndex(g => g.url && g.url === entry.url);
      if (idx >= 0) return idx;
    }
    if (entry.endTime) {
      const idx = library.findIndex(g =>
        Number(g.end_time) === Number(entry.endTime) &&
        (g.white?.username || '') === entry.white &&
        (g.black?.username || '') === entry.black
      );
      if (idx >= 0) return idx;
    }
    return -1;
  }

  function parseFenBoard(fen) {
    const rows = (fen || '').split(' ')[0].split('/');
    const b = [];
    for (const r of rows) {
      for (const ch of r) {
        if (/[1-8]/.test(ch)) {
          for (let n = 0; n < Number(ch); n++) b.push(null);
        } else {
          b.push(ch);
        }
      }
    }
    return b.length === 64 ? b : [];
  }

  function sqIndex(sq) {
    if (!sq || sq.length < 2) return -1;
    const f = sq.charCodeAt(0) - 97;
    const r = 8 - Number(sq[1]);
    return (f >= 0 && f < 8 && r >= 0 && r < 8) ? r * 8 + f : -1;
  }

  function buildMiniBoardEl(entry) {
    const flip = entry.color === 'b';
    const board = parseFenBoard(entry.after);
    const fromIdx = sqIndex(entry.from);
    const toIdx = sqIndex(entry.to);
    const uni = { K:'♔', Q:'♕', R:'♖', B:'♗', N:'♘', P:'♙', k:'♚', q:'♛', r:'♜', b:'♝', n:'♞', p:'♟' };

    const wrap = document.createElement('div');
    wrap.className = 'adv-br-board';
    for (let n = 0; n < 64; n++) {
      const i = flip ? 63 - n : n;
      const x = i % 8, y = Math.floor(i / 8);
      const cell = document.createElement('div');
      cell.className = 'adv-br-sq ' + ((x + y) % 2 ? 'dark' : 'light');
      if (i === fromIdx || i === toIdx) cell.classList.add('hl');
      const p = board[i];
      if (p) {
        const isW = p === p.toUpperCase();
        const img = document.createElement('img');
        img.src = 'pecas-neo/' + (isW ? 'w' : 'b') + p.toLowerCase() + '.png';
        img.alt = p;
        img.onerror = () => {
          img.remove();
          const fb = document.createElement('span');
          fb.className = 'fb ' + (isW ? 'w' : 'b');
          fb.textContent = uni[p] || p;
          cell.append(fb);
        };
        cell.append(img);
      }
      if (n % 8 === 0) {
        const rEl = document.createElement('span');
        rEl.className = 'coord r';
        rEl.textContent = String(8 - y);
        cell.append(rEl);
      }
      if (n >= 56) {
        const fEl = document.createElement('span');
        fEl.className = 'coord f';
        fEl.textContent = String.fromCharCode(97 + x);
        cell.append(fEl);
      }
      if (i === toIdx) {
        const badge = document.createElement('span');
        badge.className = 'adv-br-pill';
        badge.textContent = '!!';
        cell.append(badge);
      }
      wrap.append(cell);
    }

    if (fromIdx >= 0 && toIdx >= 0) {
      const fn = flip ? 63 - fromIdx : fromIdx;
      const tn = flip ? 63 - toIdx : toIdx;
      const x1 = (fn % 8) + 0.5, y1 = Math.floor(fn / 8) + 0.5;
      const x2 = (tn % 8) + 0.5, y2 = Math.floor(tn / 8) + 0.5;
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
      const ex = x2 - (dx / len) * 0.25, ey = y2 - (dy / len) * 0.25;
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 8 8');
      svg.classList.add('adv-br-arrow');
      const mid = 'brh-' + Math.random().toString(36).slice(2, 8);
      svg.innerHTML = `<defs><marker id="${mid}" markerWidth="3.2" markerHeight="3.2" refX="2" refY="1.6" orient="auto"><path d="M0 0 L3.2 1.6 L0 3.2 Z" fill="rgba(167,208,65,.92)"/></marker></defs><line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="rgba(167,208,65,.9)" stroke-width=".2" stroke-linecap="round" marker-end="url(#${mid})"/>`;
      wrap.append(svg);
    }
    return wrap;
  }

  function renderBrilliants() {
    const user = getUser();
    const tc = tcSelect.value;
    const period = periodSelect.value;
    const cutoff = period === 'all' ? 0 : Math.floor(Date.now() / 1000) - Number(period) * 86400;

    const mine = loadStoredBrilliants().filter(e => {
      const playerName = e.color === 'w' ? (e.white || '') : (e.black || '');
      if (playerName.toLowerCase() !== user) return false;
      if (tc !== 'all' && e.timeClass !== tc) return false;
      if (cutoff && e.endTime && e.endTime < cutoff) return false;
      return true;
    });

    const cats = [
      { id: 'all', label: 'Todos os tipos' },
      { id: 'queen', label: 'Sacrifício de Dama' },
      { id: 'rook', label: 'Sacrifício de Torre' },
      { id: 'bishop', label: 'Sacrifício de Bispo' },
      { id: 'knight', label: 'Sacrifício de Cavalo' },
      { id: 'underpromotion', label: 'Subpromoção' }
    ];

    const filtered = activeBrilliantCat === 'all' ? mine : mine.filter(e => e.category === activeBrilliantCat);

    const headHtml = `
      <div class="adv-br-head">
        <h3 class="adv-br-title"><span class="adv-br-badge-lg">!!</span>Jogadas Brilhantes</h3>
        <span class="adv-br-count">${filtered.length}</span>
      </div>
      <div class="adv-br-cats">
        ${cats.map(c => {
          const n = c.id === 'all' ? mine.length : mine.filter(e => e.category === c.id).length;
          return `<button type="button" class="adv-br-cat ${activeBrilliantCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.label} <span style="opacity:.75">(${n})</span></button>`;
        }).join('')}
      </div>
    `;

    main.innerHTML = headHtml;
    main.querySelectorAll('.adv-br-cat').forEach(btn => {
      btn.addEventListener('click', () => {
        activeBrilliantCat = btn.dataset.cat;
        renderBrilliants();
      });
    });

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'adv-br-empty';
      empty.innerHTML = mine.length
        ? 'Nenhuma jogada brilhante nesta categoria para o ritmo e período selecionados.'
        : 'Nenhuma jogada brilhante registrada ainda.<br>Os arquivos JSON do Chess.com não trazem a marcação <strong>!!</strong>; conforme você clicar em <strong>Revisar partida</strong> (Stockfish local), todos os lances brilhantes serão salvos automaticamente aqui com miniatura do tabuleiro.';
      if (!mine.length) {
        const goRv = document.createElement('button');
        goRv.type = 'button';
        goRv.textContent = 'Ir para Revisar partida';
        goRv.onclick = () => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          document.getElementById('rv-start')?.focus();
        };
        empty.append(document.createElement('br'), goRv);
      }
      main.append(empty);
      return;
    }

    const tcMap = { rapid: 'Rápida', blitz: 'Blitz', bullet: 'Bullet', daily: 'Diária' };
    const grid = document.createElement('div');
    grid.className = 'adv-br-grid';

    filtered.forEach(entry => {
      const isW = entry.color === 'w';
      const oppName = isW ? entry.black : entry.white;
      const oppRat = isW ? entry.blackRating : entry.whiteRating;
      const myName = isW ? entry.white : entry.black;
      const myRat = isW ? entry.whiteRating : entry.blackRating;
      const dateStr = entry.endTime ? new Date(entry.endTime * 1000).toLocaleDateString('pt-BR') : '';

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'adv-br-card';
      card.title = 'Abrir partida exatamente no lance ' + entry.moveNumber + ' (' + entry.san + ')';

      const top = document.createElement('div');
      top.className = 'adv-br-player';
      top.innerHTML = `<strong>${oppName}</strong><span>${oppRat || ''}</span>`;

      const boardEl = buildMiniBoardEl(entry);

      const bot = document.createElement('div');
      bot.className = 'adv-br-player';
      bot.innerHTML = `<strong>${myName}</strong><span>${myRat || ''}</span>`;

      const foot = document.createElement('div');
      foot.className = 'adv-br-foot';
      foot.innerHTML = `<em>Lance ${entry.moveNumber} · ${entry.san}!!</em><span>${tcMap[entry.timeClass] || entry.timeClass}${dateStr ? ' · ' + dateStr : ''}</span>`;

      card.append(top, boardEl, bot, foot);
      card.addEventListener('click', () => {
        const idx = findLibraryIndexForBrilliant(entry);
        if (idx < 0 || typeof window.selectGame !== 'function') {
          alert('Partida não encontrada na biblioteca aberta atualmente.');
          return;
        }
        window.selectGame(idx);
        if (typeof flipped !== 'undefined') flipped = (entry.color === 'b');
        if (typeof window.go === 'function') window.go(entry.ply);
        else if (typeof go === 'function') go(entry.ply);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      grid.append(card);
    });

    main.append(grid);
  }

  window.refreshBrilliantStats = () => {
    if (activeTab === 'brilliants') renderBrilliants();
  };

  function render() {
    if (activeTab === 'brilliants') {
      renderBrilliants();
      return;
    }
    const rows = filteredGames();
    if (!rows.length) {
      main.innerHTML = '<div class="adv-empty">Carregue ou baixe partidas para visualizar suas Estatísticas Avançadas.</div>';
      return;
    }
    if (activeTab === 'overview') renderOverview(rows);
    else if (activeTab === 'openings') renderOpenings(rows);
    else if (activeTab === 'results') renderResults(rows);
    else if (activeTab === 'colors') renderColors(rows);
    else if (activeTab === 'time') renderTime(rows);
    else if (activeTab === 'moves') renderMovesStats(rows);
  }

  const prevRenderGames = window.renderGames;
  if (typeof prevRenderGames === 'function') {
    window.renderGames = function () {
      const out = prevRenderGames.apply(this, arguments);
      render();
      return out;
    };
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (activeTab === 'overview') {
        const canvas = main.querySelector('#adv-rating-canvas');
        if (canvas) drawRatingChart(canvas, filteredGames());
      } else if (activeTab === 'moves') {
        render();
      }
    }, 120);
  });

  render();
})();
