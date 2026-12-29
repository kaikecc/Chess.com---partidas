const Review = { results: [], moves: [], cache: new Map(), worker: null, token: 0, game: null, preview: false };
Review.style = document.createElement('style'); Review.style.textContent = `.review-row{display:flex;gap:6px;width:100%;align-items:stretch}.review-row #board{flex:1;min-width:0;width:auto}.review-eval{width:28px;flex:none;position:relative;background:#242321;border-radius:4px;overflow:hidden;color:#fff}.review-white{position:absolute;bottom:0;left:0;right:0;height:50%;background:#eee;transition:height .3s}.review-eval.flip .review-white{bottom:auto;top:0}.review-score{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;font-size:10px;font-weight:800;color:#81b64c;text-shadow:0 1px 2px #000}.review-chart{display:block;width:100%;height:76px;margin:8px 0;cursor:pointer;border-radius:6px;background:#4a4847;overflow:hidden}.review-panel{padding:12px;border-bottom:1px solid #444;background:#262522;color:#fff}.review-panel h2{margin:0 0 8px}.review-panel button,.review-panel select{margin:2px;padding:6px}.review-panel progress{width:100%;accent-color:#81b64c}.review-panel p{margin:5px 0;color:#bebdb9}.review-panel strong{color:#fff}.review-panel .primary{background:#81b64c;color:#171717}.review-badge{position:absolute;right:-5px;top:-5px;z-index:8;width:38%;max-width:30px;min-width:18px;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;box-shadow:0 2px 4px rgba(0,0,0,.38);pointer-events:none}.review-badge svg{width:70%;height:70%;display:block;filter:drop-shadow(0 1px 0 rgba(0,0,0,.22))}.review-row #board{overflow:visible}.review-arrow{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5}.review-severe{box-shadow:inset 0 0 0 5px #fa412d}.review-history{display:flex;flex-wrap:wrap;gap:3px;max-height:120px;overflow:auto}.review-history button.active{outline:2px solid #81b64c}@media(max-width:900px){.review-panel{max-height:none}.review-chart{height:60px}}`; document.head.append(Review.style);
Review.board = document.getElementById('board'); Review.row = document.createElement('div'); Review.row.className = 'review-row'; Review.board.before(Review.row); Review.bar = document.createElement('div'); Review.bar.className = 'review-eval'; Review.bar.innerHTML = '<div class="review-white"></div><span class="review-score">—</span>'; Review.row.append(Review.bar, Review.board); Review.chart = document.createElement('canvas'); Review.chart.className = 'review-chart'; Review.chart.width = 600; Review.chart.height = 120; Review.chart.setAttribute('aria-label', 'Gráfico de avaliação: clique para navegar'); Review.row.after(Review.chart);
Review.panel = document.createElement('section'); Review.panel.className = 'review-panel'; Review.panel.innerHTML = '<h2>Revisão local</h2><button class="primary" id="rv-start">Revisar partida</button><button id="rv-stop">Parar</button><select id="rv-depth" aria-label="Profundidade"><option value="10">Rápida · 10</option><option value="14">Normal · 14</option><option value="18">Profunda · 18</option></select><progress id="rv-progress" value="0" max="1"></progress><p id="rv-status" role="status">Selecione uma partida</p><p id="rv-accuracy"></p><p id="rv-current"></p><p id="rv-line"></p><p id="rv-summary"></p><button id="rv-preview">Ver melhor lance</button><label><input id="rv-arrows" type="checkbox" checked> Setas</label><button id="rv-prev-error">‹ Erro</button><button id="rv-next-error">Erro ›</button><div class="review-history" id="rv-history"></div>'; document.querySelector('.detail').prepend(Review.panel);
Review.el = id => document.getElementById('rv-' + id); Review.status = s => Review.el('status').textContent = s; Review.score = s => !s ? '—' : s.mate !== null ? (s.mate >= 0 ? '+M' : '-M') + Math.abs(s.mate) : (s.cp >= 0 ? '+' : '') + (s.cp / 100).toFixed(1); Review.prob = cp => 1 / (1 + Math.exp(-Math.max(-10000, Math.min(10000, cp)) / 400));
Review.load = () => window.ReviewChess ? Promise.resolve() : new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = 'revisao-dados.js'; s.onload = resolve; s.onerror = () => reject(Error('Dados locais da revisão não encontrados. Execute o build.')); document.head.append(s) });
Review.cancel = () => { Review.token++; if (Review.worker) { Review.worker.terminate(); Review.worker = null } if (Review.reject) { Review.reject(Error('Análise interrompida')); Review.reject = null } if (Review.url) { URL.revokeObjectURL(Review.url); Review.url = null } };
Review.makeWorker = () => { const bytes = Uint8Array.from(atob(window.ReviewEngine.js), c => c.charCodeAt(0)); const source = new Blob(["self.fetch=async()=>new Response(Uint8Array.from(atob('", window.ReviewEngine.wasm, "'),c=>c.charCodeAt(0)),{headers:{'Content-Type':'application/wasm'}});", bytes], { type: 'text/javascript' }); Review.url = URL.createObjectURL(source); const w = new Worker(Review.url + '#' + encodeURIComponent('local.wasm')); w.postMessage('setoption name MultiPV value 2'); return w };
Review.evaluate = (w, g, position, depth) => { if (g.isGameOver()) { const mate = g.isCheckmate(), cp = mate ? (g.turn() === 'w' ? -10000 : 10000) : 0; return Promise.resolve({ cp, mate: null, label: mate ? (cp > 0 ? '+M0' : '-M0') : '0.0', pv: [], second: null }) } const key = 'review17.1:' + depth + ':' + position; let cached = Review.cache.get(key); if (!cached) { try { cached = JSON.parse(localStorage.getItem(key)) } catch (e) { } } if (cached) return Promise.resolve(cached); return new Promise((resolve, reject) => { Review.reject = reject; const lines = {}; w.onerror = e => { Review.reject = null; reject(Error(e.message || 'Falha no motor')) }; w.onmessage = ({ data }) => { if (typeof data !== 'string') return; const match = data.match(/score (cp|mate) (-?[0-9]+).*? pv (.+)$/); if (match && !data.includes('lowerbound') && !data.includes('upperbound')) { const rank = Number((data.match(/multipv ([0-9]+)/) || [])[1] || 1), value = Number(match[2]) * (g.turn() === 'w' ? 1 : -1), mate = match[1] === 'mate' ? value : null; lines[rank] = { cp: mate === null ? value : Math.sign(value) * 10000, mate, pv: match[3].trim().split(' ').filter(Boolean) } } if (data.startsWith('bestmove')) { Review.reject = null; if (!lines[1]) return reject(Error('Motor não retornou avaliação')); const result = { ...lines[1], second: lines[2] || null }; Review.cache.set(key, result); try { localStorage.setItem(key, JSON.stringify(result)) } catch (e) { } resolve(result) } }; w.postMessage(position); w.postMessage('go depth ' + depth) }) };
Review.pvSAN = (fen, pv) => { try { const g = new window.ReviewChess(fen); return (pv || []).slice(0, 6).map(u => g.move(u).san).join(' ') } catch (e) { return (pv || []).slice(0, 6).join(' ') } };
Review.score = s => !s ? '—' : s.label || (s.mate !== null ? (s.mate >= 0 ? '+M' : '-M') + Math.abs(s.mate) : (s.cp >= 0 ? '+' : '') + (s.cp / 100).toFixed(1));
Review.classify = i => { const m = Review.moves[i - 1], a = Review.results[i - 1], b = Review.results[i]; if (!m || !a || !b) return null; const sign = m.color === 'w' ? 1 : -1, loss = Math.max(0, 100 * (Review.prob(sign * a.cp) - Review.prob(sign * b.cp))), best = m.lan === a.pv[0], gap = a.second ? 100 * (Review.prob(sign * a.cp) - Review.prob(sign * a.second.cp)) : 0; let name = 'Bom', icon = '✓', color = '#81b64c'; if (loss > 20) { name = 'Erro grave'; icon = '??'; color = '#fa412d' } else if (loss > 10) { name = 'Erro'; icon = '?'; color = '#e6912c' } else if (loss > 5) { name = 'Imprecisão'; icon = '?!'; color = '#f7c631' } else if (i <= 12 && loss < 1.5) { name = 'Fase de abertura'; icon = '◉'; color = '#a88765' } else if (best && gap > 5 && (m.captured || m.san.includes('+'))) { name = 'Excelente'; icon = '!'; color = '#96bc4b' } else if (best) { name = 'Melhor lance'; icon = '★'; color = '#81b64c' } else if (loss < 2) { name = 'Muito bom'; icon = '✓'; color = '#a7cf70' } return { name, icon, color, loss } };
Review.drawGraph = () => { const c = Review.chart, dpr = Math.min(window.devicePixelRatio || 1, 2), rect = c.getBoundingClientRect(), cw = Math.max(1, Math.round(rect.width || c.clientWidth || 600)), ch = Math.max(1, Math.round(rect.height || c.clientHeight || 76)); if (c.width !== cw * dpr || c.height !== ch * dpr) { c.width = cw * dpr; c.height = ch * dpr; } const ctx = c.getContext('2d'), w = cw, h = ch, mid = h / 2, pad = Math.max(4, h * 0.085), n = Math.max(1, Review.moves.length); ctx.save(); ctx.scale(dpr, dpr); ctx.clearRect(0, 0, w, h); const r = Math.min(6, h / 2); ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(w - r, 0); ctx.quadraticCurveTo(w, 0, w, r); ctx.lineTo(w, h - r); ctx.quadraticCurveTo(w, h, w - r, h); ctx.lineTo(r, h); ctx.quadraticCurveTo(0, h, 0, h - r); ctx.lineTo(0, r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.closePath(); ctx.clip(); ctx.fillStyle = '#4a4847'; ctx.fillRect(0, 0, w, h); const pts = []; Review.results.forEach((s, i) => { if (!s) return; const x = i * w / n, v = Math.max(-1, Math.min(1, Math.tanh(s.cp / 400))), y = mid - (mid - pad) * v; pts.push({ i, x, y }); }); if (pts.length) { const path = new Path2D(); path.moveTo(pts[0].x, h); path.lineTo(pts[0].x, pts[0].y); for (let idx = 1; idx < pts.length; idx++) { const p0 = pts[idx - 1], p1 = pts[idx], cx = (p0.x + p1.x) / 2; path.bezierCurveTo(cx, p0.y, cx, p1.y, p1.x, p1.y); } const last = pts[pts.length - 1]; path.lineTo(last.x, h); path.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(path); } ctx.strokeStyle = 'rgba(155, 153, 150, 0.55)'; ctx.lineWidth = Math.max(1.5, h * 0.026); ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke(); if (Review.results.length) { const cx = cursor * w / n; ctx.strokeStyle = 'rgba(160, 158, 154, 0.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke(); } const notable = new Set(['Erro grave', 'Erro', 'Imprecisão', 'Oportunidade perdida', 'Brilhante', 'Excelente', 'Fase de abertura']); const baseR = Math.max(3, Math.min(4.8, h * 0.06)); pts.forEach(p => { if (p.i === 0) return; const k = Review.classify(p.i); if (!k || !notable.has(k.name)) return; const rad = (k.name === 'Brilhante' || k.name === 'Excelente' || k.name === 'Erro grave') ? baseR * 1.15 : baseR; ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill(); }); ctx.restore(); };
Review.history = () => { const box = Review.el('history'); box.replaceChildren(); Review.moves.forEach((m, i) => { const k = Review.classify(i + 1), b = document.createElement('button'); b.type = 'button'; b.textContent = (Math.floor(i / 2) + 1) + (i % 2 ? '… ' : ' . ') + m.san + (k ? ' ' + k.icon : ''); if (k) b.style.color = k.color; if (cursor === i + 1) b.classList.add('active'); b.onclick = () => { Review.preview = false; stopPlay(); go(i + 1) }; box.append(b) }); const classified = Review.moves.map((m, i) => ({ m, k: Review.classify(i + 1) })).filter(x => x.k), acc = color => { const list = classified.filter(x => x.m.color === color); return list.length ? (list.reduce((s, x) => s + 100 * Math.exp(-x.k.loss / 25), 0) / list.length).toFixed(1) + '%' : '—' }; Review.el('accuracy').textContent = 'Precisão aproximada · Brancas ' + acc('w') + ' | Pretas ' + acc('b'); const counts = {}; classified.forEach(x => counts[x.k.name] = (counts[x.k.name] || 0) + 1); Review.el('summary').textContent = Object.entries(counts).map(([k, v]) => k + ': ' + v).join(' · ') };
Review.badgeSvg = name => { const svg = body => '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' + body + '</svg>'; switch (name) { case 'Melhor lance': return svg('<path fill="#fff" stroke="#fff" stroke-width="1.4" stroke-linejoin="round" d="M12 3.2l2.6 5.4 6 .8-4.3 4.2 1 6-5.3-2.9-5.3 2.9 1-6-4.3-4.2 6-.8z"/>'); case 'Excelente': return svg('<rect x="3" y="10.2" width="3.8" height="9.4" rx="1.2" fill="#fff"/><path fill="#fff" d="M8.5 19.3V10.5l4-5.7c.6-.9 2-.7 2.2.4l.4 2.9c.1.6-.1 1.2-.5 1.7h4.3c1.2 0 2.1 1 1.9 2.2l-.9 5.3c-.2 1.2-1.2 2-2.4 2z"/>'); case 'Muito bom': return svg('<rect x="10.1" y="3.2" width="3.8" height="11.2" rx=".7" fill="#fff"/><rect x="10.1" y="16.4" width="3.8" height="3.8" rx=".7" fill="#fff"/>'); case 'Brilhante': return svg('<rect x="6.4" y="3.2" width="3.6" height="11.2" rx=".7" fill="#fff"/><rect x="6.4" y="16.4" width="3.6" height="3.8" rx=".7" fill="#fff"/><rect x="14" y="3.2" width="3.6" height="11.2" rx=".7" fill="#fff"/><rect x="14" y="16.4" width="3.6" height="3.8" rx=".7" fill="#fff"/>'); case 'Erro': return svg('<path fill="#fff" d="M12.2 3.4c-2.6 0-4.4 1.2-5.1 3l2.6 1.2c.4-.8 1.2-1.4 2.3-1.4 1.2 0 1.9.6 1.9 1.6 0 .9-.6 1.5-1.7 2.2-1.5 1-2.1 2-2 3.7v.5h3.5v-.4c0-1 .4-1.6 1.6-2.4 1.4-.9 2.4-2.1 2.4-3.9 0-2.5-2.1-4.1-5.5-4.1z"/><rect x="10.1" y="16.4" width="3.8" height="3.8" rx=".7" fill="#fff"/>'); case 'Erro grave': return svg('<g transform="translate(-4.6,0) scale(0.92)"><path fill="#fff" d="M12.2 3.4c-2.6 0-4.4 1.2-5.1 3l2.6 1.2c.4-.8 1.2-1.4 2.3-1.4 1.2 0 1.9.6 1.9 1.6 0 .9-.6 1.5-1.7 2.2-1.5 1-2.1 2-2 3.7v.5h3.5v-.4c0-1 .4-1.6 1.6-2.4 1.4-.9 2.4-2.1 2.4-3.9 0-2.5-2.1-4.1-5.5-4.1z"/><rect x="10.1" y="16.4" width="3.8" height="3.8" rx=".7" fill="#fff"/></g><g transform="translate(6.6,0) scale(0.92)"><path fill="#fff" d="M12.2 3.4c-2.6 0-4.4 1.2-5.1 3l2.6 1.2c.4-.8 1.2-1.4 2.3-1.4 1.2 0 1.9.6 1.9 1.6 0 .9-.6 1.5-1.7 2.2-1.5 1-2.1 2-2 3.7v.5h3.5v-.4c0-1 .4-1.6 1.6-2.4 1.4-.9 2.4-2.1 2.4-3.9 0-2.5-2.1-4.1-5.5-4.1z"/><rect x="10.1" y="16.4" width="3.8" height="3.8" rx=".7" fill="#fff"/></g>'); case 'Imprecisão': return svg('<rect x="5.4" y="3.8" width="3.3" height="10.4" rx=".6" fill="#fff"/><rect x="5.4" y="16.2" width="3.3" height="3.4" rx=".6" fill="#fff"/><g transform="translate(5.8,0) scale(0.92)"><path fill="#fff" d="M12.2 3.4c-2.6 0-4.4 1.2-5.1 3l2.6 1.2c.4-.8 1.2-1.4 2.3-1.4 1.2 0 1.9.6 1.9 1.6 0 .9-.6 1.5-1.7 2.2-1.5 1-2.1 2-2 3.7v.5h3.5v-.4c0-1 .4-1.6 1.6-2.4 1.4-.9 2.4-2.1 2.4-3.9 0-2.5-2.1-4.1-5.5-4.1z"/><rect x="10.1" y="16.4" width="3.8" height="3.8" rx=".7" fill="#fff"/></g>'); case 'Oportunidade perdida': return svg('<path stroke="#fff" stroke-width="3.6" stroke-linecap="round" d="M6.8 6.8l10.4 10.4M17.2 6.8L6.8 17.2"/>'); case 'Fase de abertura': return svg('<path fill="#fff" d="M3.5 6.4c0-.6.5-1.1 1.1-1.1h4.1c1.3 0 2.5.6 3.3 1.5.8-.9 2-1.5 3.3-1.5h4.1c.6 0 1.1.5 1.1 1.1v10.9c0 .6-.5 1.1-1.1 1.1h-4.1c-1.2 0-2.3.5-3.1 1.2h-.4c-.8-.7-1.9-1.2-3.1-1.2H4.6c-.6 0-1.1-.5-1.1-1.1V6.4zm7.7 1.9c-.6-.6-1.5-1-2.5-1H5.6v8.9h3.1c1 0 1.8.3 2.5.9V8.3zm1.6 0v8.8c.7-.6 1.5-.9 2.5-.9h3.1V7.3h-3.1c-1 0-1.9.4-2.5 1z"/>'); default: return svg('<path stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" d="M5.2 12.6l4.6 4.6 9-9.4"/>'); } };
Review.paint = () => { Review.board.querySelectorAll('.review-badge,.review-arrow').forEach(e => e.remove()); Review.board.querySelectorAll('.review-severe').forEach(e => e.classList.remove('review-severe')); const s = Review.results[cursor], k = Review.classify(cursor), m = Review.moves[cursor - 1]; Review.bar.classList.toggle('flip', flipped); Review.bar.querySelector('.review-white').style.height = (s ? Math.max(1, Math.min(99, 50 + 50 * Math.tanh(s.cp / 400))) : 50) + '%'; Review.bar.querySelector('.review-score').textContent = Review.score(s); if (k && m && !Review.preview) { const ix = square(m.to), cell = Review.board.children[flipped ? 63 - ix : ix]; if (cell) { const badge = document.createElement('span'); badge.className = 'review-badge'; badge.style.background = k.color; badge.innerHTML = Review.badgeSvg(k.name); badge.title = k.name; badge.setAttribute('aria-label', k.name); cell.append(badge); if (k.name === 'Erro grave') cell.classList.add('review-severe') } } const pv = s && s.pv && s.pv[0]; if (pv && Review.el('arrows').checked && !Review.preview) { const point = q => { const ix = square(q), n = flipped ? 63 - ix : ix; return [(n % 8) + .5, Math.floor(n / 8) + .5] }; const [x1, y1] = point(pv.slice(0, 2)), [x2, y2] = point(pv.slice(2, 4)); const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 8 8'); svg.classList.add('review-arrow'); svg.innerHTML = '<defs><marker id="rv-head" markerWidth="3" markerHeight="3" refX="2" refY="1.5" orient="auto"><path d="M0 0 L3 1.5 L0 3 Z" fill="#81b64c"/></marker></defs><line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#81b64c" stroke-width=".18" opacity=".85" marker-end="url(#rv-head)"/>'; Review.board.append(svg) } };
Review.refresh = () => { if (Review.game !== activeGame) { Review.cancel(); Review.game = activeGame; Review.moves = []; Review.results = []; Review.preview = false; Review.el('progress').value = 0; Review.status(activeGame ? 'Partida selecionada · inicie a revisão' : 'Selecione uma partida') } const s = Review.results[cursor], m = Review.moves[cursor - 1], k = Review.classify(cursor), fen = m ? m.after : Review.initial; Review.el('current').textContent = 'Avaliação: ' + Review.score(s) + (m ? ' · ' + m.san + (k ? ' — ' + k.name + ' (perda ' + k.loss.toFixed(1) + ' pp)' : ' · pendente') : ''); Review.el('line').textContent = s && s.pv.length ? 'Melhor sequência: ' + Review.pvSAN(fen, s.pv) : ''; Review.el('preview').textContent = Review.preview ? 'Ver jogada' : 'Ver melhor lance'; Review.paint(); Review.drawGraph(); Review.history() };
Review.baseRender = renderBoard; renderBoard = function () { if (Review.preview && Review.previewCursor === cursor && cursor > 0 && Review.moves[cursor - 1] && Review.results[cursor - 1]?.pv[0]) { try { const m = Review.moves[cursor - 1], g = new window.ReviewChess(m.before), move = g.move(Review.results[cursor - 1].pv[0]), old = positions[cursor]; positions[cursor] = { b: g.board().flat().map(p => p ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : null), from: square(move.from), to: square(move.to) }; try { Review.baseRender() } finally { positions[cursor] = old } } catch (e) { Review.preview = false; Review.baseRender() } } else { Review.preview = false; Review.baseRender() } Review.refresh() };
Review.start = async () => { if (!activeGame || !activeGame.pgn) { Review.status('Selecione uma partida com PGN'); return } if (activeGame.rules && activeGame.rules !== 'chess') { Review.status('Variante não suportada'); return } Review.cancel(); const token = Review.token, selected = activeGame; Review.game = selected; Review.results = []; Review.moves = []; Review.preview = false; Review.status('Carregando motor local…'); try { await Review.load(); if (token !== Review.token) return; const full = new window.ReviewChess(); full.loadPgn(selected.pgn); const moves = full.history({ verbose: true }); if (!moves.length) throw Error('PGN sem lances'); if (moves.length !== positions.length - 1) throw Error('O histórico do PGN não corresponde ao tabuleiro'); Review.moves = moves; Review.initial = moves[0].before; const g = new window.ReviewChess(Review.initial), depth = Number(Review.el('depth').value), w = Review.worker = Review.makeWorker(); let position = 'position fen ' + Review.initial + ' moves'; Review.el('progress').max = moves.length + 1; Review.el('progress').value = 0; Review.status('Analisando posição inicial…'); Review.results[0] = await Review.evaluate(w, g, position, depth); if (token !== Review.token) return; Review.el('progress').value = 1; Review.refresh(); for (let i = 0; i < moves.length; i++) { const m = moves[i]; g.move(m.lan); position += ' ' + m.lan; Review.results[i + 1] = await Review.evaluate(w, g, position, depth); if (token !== Review.token) return; Review.el('progress').value = i + 2; Review.status('Analisando ' + (i + 1) + ' / ' + moves.length); Review.refresh() } Review.cancel(); Review.status('Revisão concluída · classificações aproximadas'); Review.refresh() } catch (e) { if (token === Review.token) { Review.cancel(); Review.status('Revisão: ' + e.message); Review.refresh() } } };
Review.el('start').onclick = Review.start; Review.el('stop').onclick = () => { Review.cancel(); Review.status('Análise interrompida') }; Review.el('arrows').onchange = () => Review.paint(); Review.el('preview').onclick = () => { if (cursor > 0 && Review.results[cursor - 1]?.pv[0]) { Review.preview = !Review.preview; Review.previewCursor = cursor; renderBoard() } }; Review.chart.onclick = e => { if (!Review.moves.length) return; const r = Review.chart.getBoundingClientRect(); Review.preview = false; stopPlay(); go(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * Review.moves.length)) };
Review.jump = direction => { const indices = Review.moves.map((m, i) => i + 1).filter(i => ['Erro', 'Erro grave'].includes(Review.classify(i)?.name)); const target = direction < 0 ? [...indices].reverse().find(i => i < cursor) : indices.find(i => i > cursor); if (target !== undefined) { Review.preview = false; stopPlay(); go(target) } }; Review.el('prev-error').onclick = () => Review.jump(-1); Review.el('next-error').onclick = () => Review.jump(1); Review.game = activeGame; Review.refresh();
Review.style.textContent += '.review-row #board{position:relative}.detail{overflow:auto}.review-panel input[type=checkbox]{width:auto}.review-row .piece-image{animation:rv-appear .18s ease-out}@keyframes rv-appear{from{opacity:.65}to{opacity:1}}';
Review.baseClassify = Review.classify; Review.classify = i => { const k = Review.baseClassify(i), m = Review.moves[i - 1], a = Review.results[i - 1], b = Review.results[i]; if (!k) return null; const sign = m.color === 'w' ? 1 : -1, before = Review.prob(sign * a.cp), after = Review.prob(sign * b.cp), gap = a.second ? 100 * (before - Review.prob(sign * a.second.cp)) : 0; if (before > .8 && after < .65 && m.lan !== a.pv[0]) return { ...k, name: 'Oportunidade perdida', icon: '⊘', color: '#e6912c' }; if (m.lan === a.pv[0] && m.piece !== 'p' && gap > 8 && b.pv[0]?.slice(2, 4) === m.to && after > .45) return { ...k, name: 'Brilhante', icon: '!!', color: '#1baca6' }; return k };
// Keep the selected move visible without scrolling the surrounding panel.
Review.style.textContent += '#moves{max-height:240px}';
Review.originalHistory = Review.history;
Review.history = () => {
    const box = Review.el('history'), top = box.scrollTop;
    Review.originalHistory();
    box.scrollTop = top;
    const current = box.querySelector('.active');
    if (current) {
        const a = current.getBoundingClientRect(), b = box.getBoundingClientRect();
        if (a.top < b.top) box.scrollTop -= b.top - a.top;
        else if (a.bottom > b.bottom) box.scrollTop += a.bottom - b.bottom;
    }
};
// Animate only adjacent moves; jumps, flips and preview changes render immediately.
Review.lastBoard={game:activeGame,cursor,flipped};Review.renderWithoutAnimation=renderBoard;renderBoard=function(){const prev=Review.lastBoard;Review.renderWithoutAnimation();if(!Review.preview&&prev&&prev.game===activeGame&&prev.flipped===flipped&&Math.abs(cursor-prev.cursor)===1&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const s=positions[Math.max(cursor,prev.cursor)];if(s&&Number.isInteger(s.from)&&Number.isInteger(s.to)&&s.from>=0&&s.to>=0){let from=cursor>prev.cursor?s.from:s.to,to=cursor>prev.cursor?s.to:s.from;from=flipped?63-from:from;to=flipped?63-to:to;const cell=Review.board.children[to],img=cell?.querySelector('.piece-image');if(img){const dx=(from%8-to%8)*cell.clientWidth,dy=(Math.floor(from/8)-Math.floor(to/8))*cell.clientHeight;cell.style.zIndex='2';const anim=img.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}],{duration:220,easing:'ease-out'});anim.onfinish=()=>{cell.style.zIndex=''}}}}Review.lastBoard={game:activeGame,cursor,flipped}};
// Conservative tactical labels: only a sound engine line with a net material concession is called brilliant.
Review.classify=i=>{const k=Review.baseClassify(i),m=Review.moves[i-1],a=Review.results[i-1],b=Review.results[i];if(!k)return null;if(m.san.endsWith('#')&&m.lan===a.pv[0])return {...k,name:'Melhor lance',icon:'★',color:'#8cb55a'};if(k.name==='Melhor lance'){k.icon='★';k.color='#8cb55a'}if(k.name==='Excelente'){k.icon='👍';k.color='#8cb55a'}if(k.name==='Muito bom'){k.icon='!';k.color='#749bbf'}if(k.name==='Bom'){k.icon='✓';k.color='#8cb55a'}if(k.name==='Erro'){k.icon='?';k.color='#f2a867'}if(k.name==='Erro grave'){k.icon='??';k.color='#e7513b'}const sign=m.color==='w'?1:-1,before=Review.prob(sign*a.cp),after=Review.prob(sign*b.cp),gap=a.second?100*(before-Review.prob(sign*a.second.cp)):0;if(before>.8&&after<.65&&m.lan!==a.pv[0])return {...k,name:'Oportunidade perdida',icon:'×',color:'#b16bbf'};if(m.piece!=='p'&&m.lan===a.pv[0]&&gap>8&&k.loss<1.5&&after>.45&&b.pv.length>=2){try{const prior=new window.ReviewChess(m.before),line=new window.ReviewChess(m.after),reply=line.move(b.pv[0]);if(reply&&reply.captured&&reply.to===m.to){for(const u of b.pv.slice(1,4))line.move(u);const values={p:1,n:3,b:3,r:5,q:9,k:0},material=g=>g.board().flat().reduce((s,p)=>s+(p?(p.color===m.color?1:-1)*values[p.type]:0),0);if(material(line)<=material(prior)-2)return {...k,name:'Brilhante',icon:'!!',color:'#1baca6'}}}catch(e){}}return k};
// Explanation compares the played move with the engine's line from its starting position.
Review.explanation=document.createElement('p');Review.el('current').after(Review.explanation);Review.refreshWithoutContext=Review.refresh;Review.refresh=()=>{Review.refreshWithoutContext();const m=Review.moves[cursor-1],a=Review.results[cursor-1],k=Review.classify(cursor);if(!m||!a||!k){Review.explanation.textContent='';return}const best=Review.pvSAN(m.before,a.pv.slice(0,1)),same=m.lan===a.pv[0];let why=same?'O lance segue a primeira linha do motor.':'Antes de '+m.san+', o motor preferia '+(best||'outra jogada')+'.';why+=' Perda estimada: '+k.loss.toFixed(1)+' pp.';if(k.name==='Brilhante')why+=' A linha prevê captura da peça e concessão de material.';else if(k.name==='Excelente')why+=' A alternativa seguinte foi avaliada bem abaixo.';else if(k.name==='Oportunidade perdida')why+=' Uma vantagem estimada forte diminuiu.';Review.explanation.textContent=why};

// Persist detected brilliant moves so Estatisticas Avancadas can display and jump to them.
Review.brilliantKey = 'chess_brilliant_moves_v1';
Review.loadBrilliants = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(Review.brilliantKey) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch (e) { return []; }
};
Review.saveBrilliants = list => {
  try { localStorage.setItem(Review.brilliantKey, JSON.stringify(list)); } catch (e) { }
};
Review.brilliantCategory = m => {
  if (m.promotion && ['r', 'b', 'n'].includes(m.promotion)) return 'underpromotion';
  if (m.piece === 'q') return 'queen';
  if (m.piece === 'r') return 'rook';
  if (m.piece === 'b') return 'bishop';
  if (m.piece === 'n') return 'knight';
  return 'other';
};
Review.recordBrilliants = () => {
  if (!Review.game || !Review.moves.length || !Review.results.length) return;
  const g = Review.game;
  const gameId = g.uuid || g.url || (String(g.end_time || '') + ':' + (g.white?.username || '') + 'x' + (g.black?.username || ''));
  const list = Review.loadBrilliants();
  const byId = new Map(list.map(x => [x.id, x]));
  let changed = false;
  for (let i = 1; i <= Review.moves.length; i++) {
    const m = Review.moves[i - 1], k = Review.classify(i);
    if (!m || !k || k.name !== 'Brilhante') continue;
    const id = gameId + '|' + i;
    const entry = {
      id,
      gameId,
      uuid: g.uuid || '',
      url: g.url || '',
      endTime: Number(g.end_time) || 0,
      timeClass: g.time_class || 'other',
      white: g.white?.username || 'Brancas',
      black: g.black?.username || 'Pretas',
      whiteRating: Number(g.white?.rating) || null,
      blackRating: Number(g.black?.rating) || null,
      color: m.color,
      ply: i,
      moveNumber: Math.floor((i - 1) / 2) + 1,
      san: m.san,
      piece: m.piece,
      promotion: m.promotion || '',
      category: Review.brilliantCategory(m),
      from: m.from,
      to: m.to,
      before: m.before,
      after: m.after
    };
    if (!byId.has(id) || JSON.stringify(byId.get(id)) !== JSON.stringify(entry)) {
      byId.set(id, entry);
      changed = true;
    }
  }
  if (changed) {
    Review.saveBrilliants([...byId.values()].sort((a, b) => (b.endTime || 0) - (a.endTime || 0)));
    if (typeof window.refreshBrilliantStats === 'function') window.refreshBrilliantStats();
  }
};
Review.refreshBeforeBrilliants = Review.refresh;
Review.refresh = () => {
  Review.refreshBeforeBrilliants();
  Review.recordBrilliants();
};

// Integra o registro central das 11 classificações e ícones SVG (GameReviewEngine)
if (window.GameReviewEngine) {
  Review.badgeSvg = (nameOrId) => window.GameReviewEngine.iconSvg(nameOrId);
  Review.openingInfo = () => window.GameReviewEngine.detectOpening(Review.moves.map(m => m.san));
  Review.prevClassifyV1 = Review.classify;
  Review.classify = (i) => {
    const m = Review.moves[i - 1], a = Review.results[i - 1], b = Review.results[i];
    if (!m || !a || !b) return null;
    const op = Review.openingInfo();
    const isBook = i <= op.bookPlies;
    let onlyLegalMove = false;
    let isSacrifice = false;
    try {
      const prior = new window.ReviewChess(m.before);
      onlyLegalMove = prior.moves().length === 1;
      if (m.piece !== 'p' && b.pv && b.pv.length >= 2) {
        const line = new window.ReviewChess(m.after);
        const reply = line.move(b.pv[0]);
        if (reply && reply.captured && reply.to === m.to) {
          for (const u of b.pv.slice(1, 4)) line.move(u);
          const vals = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
          const mat = g => g.board().flat().reduce((s, p) => s + (p ? (p.color === m.color ? 1 : -1) * vals[p.type] : 0), 0);
          isSacrifice = mat(line) <= mat(prior) - 2;
        }
      }
    } catch (_) {}
    const cls = window.GameReviewEngine.classifyPly({
      move: m,
      evalBefore: a,
      evalAfter: b,
      plyIndex: i,
      isBook,
      onlyLegalMove,
      isSacrifice
    });
    return cls || Review.prevClassifyV1(i);
  };
  const prevRefreshV2 = Review.refresh;
  Review.refresh = () => {
    prevRefreshV2();
    const m = Review.moves[cursor - 1], a = Review.results[cursor - 1], cls = Review.classify(cursor);
    if (m && a && cls && Review.explanation) {
      const bestSan = Review.pvSAN(m.before, (a.pv || []).slice(0, 1));
      Review.explanation.textContent = window.GameReviewEngine.explainEntry({ move: m, cls }, bestSan);
    }
  };
}

// Integração modular com StockfishManager (ResourceManager, pool paralelo, revisão progressiva e IndexedDB)
if (window.StockfishManager) {
  Review.makeWorkerLegacy = Review.makeWorker;
  Review.activeEngine = null;
  Review.abortHandlers = new Set();

  Review.cancel = () => {
    Review.token++;
    window.__reviewInProgress = false;
    window.__reviewRefining = false;
    for (const fn of Review.abortHandlers) { try { fn(); } catch (_) {} }
    Review.abortHandlers.clear();
    window.StockfishManager.stopAllWorkers();
    window.StockfishManager.ResourceManager.release('review');
    if (Review.reject) { Review.reject(Error('Análise interrompida')); Review.reject = null; }
    window.dispatchEvent(new CustomEvent('review-state', { detail: { running: false } }));
  };

  Review.disposeWorker = () => {
    Review.cancel();
    window.StockfishManager.disposePool();
    Review.worker = null;
    if (Review.url) { URL.revokeObjectURL(Review.url); Review.url = null; }
  };

  const prevRecordBrilliants = Review.recordBrilliants;
  Review.recordBrilliants = () => {
    if (window.__reviewInProgress || window.__reviewRefining) return;
    prevRecordBrilliants();
  };

  Review.updateProgressOnly = (val, max, text) => {
    const p = Review.el('progress');
    if (p) { if (max) p.max = max; p.value = val; }
    if (text) Review.status(text);
  };

  Review.isCriticalPair = (m, a, b) => {
    if (!m || !a || !b) return false;
    if (a.mate !== null || b.mate !== null) return true;
    const sign = m.color === 'w' ? 1 : -1;
    const lossPp = Math.max(0, 100 * (Review.prob(sign * a.cp) - Review.prob(sign * b.cp)));
    const deltaCp = Math.abs((b.cp || 0) - (a.cp || 0));
    return lossPp >= 6.0 || deltaCp >= 150 || (m.lan !== (a.pv && a.pv[0]) && lossPp >= 4.0);
  };

  Review.evalPosition = async (w, turn, isGameOver, isCheckmate, positionCmd, fenKey, opts, spec, metrics, stage) => {
    if (isGameOver) {
      const cp = isCheckmate ? (turn === 'w' ? -10000 : 10000) : 0;
      return { cp, mate: isCheckmate ? 0 : null, label: isCheckmate ? (cp > 0 ? '+M0' : '-M0') : '0.0', pv: [], second: null, engineId: spec.id, stage, provisional: false };
    }
    const key = window.StockfishManager.cacheKey(spec.id, opts.depth, fenKey, opts.multiPv, spec.nnue);
    const legacyKey = spec.id === 'sf17.1-lite-st' ? ('review17.1:' + opts.depth + ':' + positionCmd) : null;
    const cached = window.StockfishManager.getCached(key, legacyKey);
    if (cached) {
      if (metrics) metrics.cacheHits++;
      return { ...cached, engineId: cached.engineId || spec.id, stage: cached.stage || stage, provisional: stage === 1 && !cached.stage };
    }
    if (metrics) metrics.cacheMisses++;
    let abortFn = null;
    const res = await window.StockfishManager.runUciSearch(w, positionCmd, {
      depth: opts.depth,
      movetimeMs: opts.movetimeMs,
      turn,
      multiPv: opts.multiPv,
      onAbort: (fn) => { if (abortFn) Review.abortHandlers.delete(abortFn); abortFn = fn; if (fn) Review.abortHandlers.add(fn); }
    });
    if (metrics) window.StockfishManager.recordSearch(metrics, res, stage);
    const entry = { cp: res.cp, mate: res.mate, pv: res.pv, second: res.second || null, third: res.third || null, engineId: spec.id, nnue: spec.nnue || 'lite', depth: res.depth || opts.depth, multiPv: opts.multiPv, stage, provisional: stage === 1 };
    window.StockfishManager.putCached(key, entry);
    return entry;
  };

  Review.start = async (profileOverride) => {
    if (!activeGame || !activeGame.pgn) { Review.status('Selecione uma partida com PGN'); return; }
    if (activeGame.rules && activeGame.rules !== 'chess') { Review.status('Variante não suportada'); return; }
    Review.cancel();
    const token = Review.token, selected = activeGame;
    const tTotal0 = performance.now();

    const spec = await window.StockfishManager.selectEngine('review');
    if (token !== Review.token) return;
    if (spec.id === 'none') { Review.status('Engine de revisão desligada nas configurações.'); return; }

    const lease = window.StockfishManager.ResourceManager.acquire('review');
    if (!lease.ok) { Review.status('Motor ocupado: ' + lease.reason); return; }

    window.__reviewInProgress = true;
    window.__reviewRefining = false;
    window.dispatchEvent(new CustomEvent('review-state', { detail: { running: true } }));
    Review.game = selected; Review.results = []; Review.moves = []; Review.preview = false;
    Review.activeEngine = spec;
    Review.status('Iniciando revisão com ' + spec.label + '…');

    try {
      const settings = window.StockfishManager.loadSettings();
      const cfg = window.StockfishManager.getProfileConfig(profileOverride || settings.reviewQuality, spec);
      if (spec.id === 'sf17.1-lite-st' || !window.ReviewChess) await Review.load();
      if (token !== Review.token) return;

      const full = new window.ReviewChess(); full.loadPgn(selected.pgn);
      const moves = full.history({ verbose: true });
      if (!moves.length) throw Error('PGN sem lances');
      if (moves.length !== positions.length - 1) throw Error('O histórico do PGN não corresponde ao tabuleiro');
      Review.moves = moves; Review.initial = moves[0].before;

      const posList = new Array(moves.length + 1);
      const g = new window.ReviewChess(Review.initial);
      let uciMoves = 'position fen ' + Review.initial + ' moves';
      posList[0] = { idx: 0, fenKey: Review.initial.split(' ').slice(0, 4).join(' '), turn: g.turn(), isGameOver: g.isGameOver(), isCheckmate: g.isCheckmate(), posCmd: 'position fen ' + Review.initial };
      for (let i = 0; i < moves.length; i++) {
        g.move(moves[i].lan); uciMoves += ' ' + moves[i].lan;
        posList[i + 1] = { idx: i + 1, fenKey: moves[i].after.split(' ').slice(0, 4).join(' '), turn: g.turn(), isGameOver: g.isGameOver(), isCheckmate: g.isCheckmate(), posCmd: uciMoves };
      }

      const byFen = new Map();
      for (const p of posList) { if (!byFen.has(p.fenKey)) byFen.set(p.fenKey, []); byFen.get(p.fenKey).push(p); }
      const uniquePositions = [...byFen.values()].map(arr => arr[0]);

      const metrics = window.StockfishManager.createMetrics(spec, cfg, moves.length);
      metrics.uniquePositions = uniquePositions.length;
      metrics.repeatedPositions = posList.length - uniquePositions.length;
      metrics.eliminatedSearches = metrics.repeatedPositions;

      const keys = [];
      for (const p of uniquePositions) {
        keys.push(window.StockfishManager.cacheKey(spec.id, cfg.stage1.depth, p.fenKey, cfg.stage1.multiPv, spec.nnue));
        keys.push(window.StockfishManager.cacheKey(spec.id, cfg.stage2.depth, p.fenKey, cfg.stage2.multiPv, spec.nnue));
      }
      metrics.persistMs += (await window.StockfishManager.preloadCacheKeys(keys)).ms;

      const pInfo = await window.StockfishManager.getWorkerPool(cfg.poolSize, spec, { hashMb: cfg.hashMb, threads: cfg.threads, multiPv: cfg.stage1.multiPv }, Review.makeWorkerLegacy);
      if (token !== Review.token) return;
      Review.worker = pInfo.workers[0];
      metrics.poolSize = pInfo.size; metrics.initMs = pInfo.initMs; metrics.workerInits = pInfo.created; metrics.workerReused = pInfo.reused;

      const tS1 = performance.now();
      let done = 0, q = 0;
      await Promise.all(pInfo.workers.map(async (w) => {
        while (q < uniquePositions.length && token === Review.token) {
          const p = uniquePositions[q++];
          const r = await Review.evalPosition(w, p.turn, p.isGameOver, p.isCheckmate, p.posCmd, p.fenKey, cfg.stage1, spec, metrics, 1);
          if (token !== Review.token) return;
          for (const cp of (byFen.get(p.fenKey) || [p])) { Review.results[cp.idx] = { ...r }; done++; }
          Review.updateProgressOnly(done, posList.length, 'Preliminar · ' + done + '/' + posList.length);
        }
      }));
      if (token !== Review.token) return;
      metrics.stage1Ms = Math.round(performance.now() - tS1);
      metrics.persistMs += (await window.StockfishManager.flushCacheBatch()).ms;

      // Libera navegação e UI imediatamente após a Etapa 1
      window.__reviewInProgress = false;
      window.dispatchEvent(new CustomEvent('review-state', { detail: { running: false } }));
      const tR1 = performance.now(); Review.refresh(); metrics.renderMs += Math.round(performance.now() - tR1);

      // Etapa 2 assíncrona apenas nos críticos
      const critSet = new Set();
      for (let i = 0; i < moves.length; i++) {
        if (Review.isCriticalPair(moves[i], Review.results[i], Review.results[i + 1])) { critSet.add(posList[i].fenKey); critSet.add(posList[i + 1].fenKey); }
      }
      const critPositions = [...critSet].map(fk => byFen.get(fk)[0]);
      const tS2 = performance.now();
      if (critPositions.length && token === Review.token) {
        window.__reviewRefining = true;
        const refPool = await window.StockfishManager.getWorkerPool(Math.min(2, pInfo.size), spec, { hashMb: cfg.hashMb, threads: cfg.threads, multiPv: cfg.stage2.multiPv }, Review.makeWorkerLegacy);
        if (token !== Review.token) return;
        let rq = 0, rd = 0;
        await Promise.all(refPool.workers.map(async (w) => {
          while (rq < critPositions.length && token === Review.token) {
            const p = critPositions[rq++];
            const r = await Review.evalPosition(w, p.turn, p.isGameOver, p.isCheckmate, p.posCmd, p.fenKey, cfg.stage2, spec, metrics, 2);
            if (token !== Review.token) return;
            for (const cp of (byFen.get(p.fenKey) || [p])) Review.results[cp.idx] = { ...r, provisional: false };
            rd++;
            Review.updateProgressOnly(rd, critPositions.length, 'Refinando críticos · ' + rd + '/' + critPositions.length);
            if (rd % 12 === 0 || rd === critPositions.length) {
              const tRr = performance.now(); Review.refresh(); metrics.renderMs += Math.round(performance.now() - tRr);
            }
          }
        }));
        if (token !== Review.token) return;
        metrics.persistMs += (await window.StockfishManager.flushCacheBatch()).ms;
      }

      window.__reviewRefining = false;
      window.StockfishManager.ResourceManager.release('review');
      metrics.stage2Ms = Math.round(performance.now() - tS2);
      metrics.totalMs = Math.round(performance.now() - tTotal0);
      Review.updateProgressOnly(posList.length, posList.length, 'Revisão concluída · ' + spec.label + ' (' + (metrics.stage1Ms / 1000).toFixed(1) + 's prel.)');
      const tR2 = performance.now(); Review.refresh(); metrics.renderMs += Math.round(performance.now() - tR2);
      window.StockfishManager.finalizeMetrics(metrics);
    } catch (e) {
      if (token === Review.token) {
        window.__reviewInProgress = false;
        window.__reviewRefining = false;
        window.StockfishManager.ResourceManager.release('review');
        window.dispatchEvent(new CustomEvent('review-state', { detail: { running: false } }));
        Review.status('Revisão: ' + e.message);
        Review.refresh();
      }
    }
  };
}
