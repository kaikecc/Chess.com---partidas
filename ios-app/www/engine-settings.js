/**
 * Interface compacta: Engine de Xadrez + Diagnóstico de revisão
 * Identidade visual do app: #211F1D / #302E2B / #EFEEEC / #BAB8B4 / #81B64C
 */
(() => {
  'use strict';

  const style = document.createElement('style');
  style.textContent = `
    #eng-header-btn{display:inline-flex;align-items:center;gap:6px;background:#302e2b;color:#efeeec;border:1px solid #45433f;border-radius:8px;padding:7px 11px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;flex:none;margin-left:auto}
    #eng-header-btn:hover{background:#3d3a36;border-color:#81b64c}
    #eng-header-btn:active{transform:scale(.97)}
    #eng-header-btn svg{width:15px;height:15px;display:block;color:#81b64c}
    #eng-modal{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.72);display:none;align-items:center;justify-content:center;padding:12px}
    #eng-modal.open{display:flex}
    .eng-card{width:100%;max-width:520px;max-height:88vh;display:flex;flex-direction:column;background:#211f1d;color:#efeeec;border:1px solid #3d3a36;border-radius:10px;overflow:hidden;box-shadow:0 12px 36px rgba(0,0,0,.55);font-size:13px}
    .eng-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:#302e2b;border-bottom:1px solid #3d3a36}
    .eng-head h3{margin:0;font-size:15px;font-weight:700}
    .eng-close{background:transparent;border:0;color:#bab8b4;font-size:20px;line-height:1;padding:4px 8px;cursor:pointer}
    .eng-body{padding:12px 14px;overflow:auto;display:flex;flex-direction:column;gap:10px}
    .eng-sec{background:#302e2b;border:1px solid #3d3a36;border-radius:8px;padding:10px}
    .eng-sec h4{margin:0 0 8px;font-size:12px;color:#bab8b4;font-weight:700}
    .eng-row{display:flex;flex-direction:column;gap:4px;margin-bottom:8px}
    .eng-row:last-child{margin-bottom:0}
    .eng-row label{font-size:11px;color:#bab8b4;font-weight:600}
    .eng-row select,.eng-row input[type=number]{background:#211f1d;color:#efeeec;border:1px solid #45433f;border-radius:6px;padding:7px 9px;font:inherit;font-size:13px;width:100%;box-sizing:border-box;color-scheme:dark}
    .eng-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .eng-check{display:flex;align-items:center;gap:8px;font-size:12px;color:#efeeec;margin-top:4px}
    .eng-check input{width:auto}
    .eng-details summary{cursor:pointer;font-size:12px;font-weight:700;color:#bab8b4;padding:2px 0}
    .eng-details[open] summary{margin-bottom:8px}
    .eng-cat{display:flex;flex-direction:column;gap:6px}
    .eng-item{background:#211f1d;border:1px solid #3d3a36;border-radius:6px;padding:7px 9px;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;font-size:12px}
    .eng-item strong{display:block;color:#efeeec}
    .eng-item small{color:#bab8b4;font-size:11px;display:block}
    .eng-badge{font-size:10px;font-weight:700;padding:2px 6px;border-radius:999px;white-space:nowrap}
    .eng-badge.ok{background:#2b3d1e;color:#9cd164}
    .eng-badge.warn{background:#3d2f1e;color:#f2a867}
    .eng-badge.off{background:#2b2a28;color:#bab8b4}
    .eng-actions{display:flex;flex-wrap:wrap;gap:6px;padding:10px 14px;background:#302e2b;border-top:1px solid #3d3a36}
    .eng-btn{background:#3d3a36;color:#efeeec;border:1px solid #4d4944;border-radius:6px;padding:7px 11px;font:inherit;font-size:12px;font-weight:600;cursor:pointer}
    .eng-btn.primary{background:#81b64c;color:#171717;border-color:#81b64c}
    .eng-btn:disabled{opacity:.55;cursor:not-allowed}
    .eng-msg{font-size:11px;color:#f2a867;margin:0}
    .eng-msg.ok{color:#81b64c}
    .eng-table{width:100%;border-collapse:collapse;font-size:11px;font-variant-numeric:tabular-nums}
    .eng-table th,.eng-table td{padding:5px 4px;border-bottom:1px solid #3d3a36;text-align:left}
    .eng-table th{color:#bab8b4}
    .eng-kv{display:flex;flex-direction:column;gap:1px}
    .eng-kv span{font-size:10px;color:#bab8b4}
    .eng-kv b{font-size:12px;color:#efeeec}
  `;
  document.head.append(style);

  const fab = document.createElement('button');
  fab.type = 'button';
  fab.id = 'eng-header-btn';
  fab.setAttribute('aria-label', 'Configurações de Engine de Xadrez');
  fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg><span>Engine</span>';
  const hdr = document.querySelector('header');
  if (hdr) hdr.append(fab);
  else document.body.append(fab);

  const modal = document.createElement('div');
  modal.id = 'eng-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Engine de Xadrez');
  modal.innerHTML = `
    <div class="eng-card">
      <div class="eng-head">
        <h3>Engine de Xadrez</h3>
        <button type="button" class="eng-close" id="eng-close" aria-label="Fechar">×</button>
      </div>
      <div class="eng-body" id="eng-body"></div>
      <div class="eng-actions">
        <button type="button" class="eng-btn primary" id="eng-save">Aplicar</button>
        <button type="button" class="eng-btn" id="eng-bench">Benchmark</button>
        <button type="button" class="eng-btn" id="eng-copy">Copiar relatório</button>
      </div>
    </div>
  `;
  document.body.append(modal);

  const bodyEl = modal.querySelector('#eng-body');
  const closeBtn = modal.querySelector('#eng-close');
  const saveBtn = modal.querySelector('#eng-save');
  const benchBtn = modal.querySelector('#eng-bench');
  const copyBtn = modal.querySelector('#eng-copy');

  const STATUS_LABEL = {
    embedded: ['Embutido', 'ok'],
    installed: ['Instalado', 'ok'],
    not_installed: ['Não instalado', 'warn'],
    incompatible: ['Incompatível', 'warn'],
    unavailable_license: ['Indisponível (licença)', 'off'],
    not_implemented: ['Não implementado', 'off'],
    disabled: ['Desligada', 'off']
  };

  const esc = s => String(s ?? '—').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtMs = ms => (ms === null || ms === undefined) ? '—' : (ms >= 1000 ? (ms / 1000).toFixed(2) + ' s' : Math.round(ms) + ' ms');
  let notice = '';
  let noticeOk = false;

  async function render() {
    const sm = window.StockfishManager;
    if (!sm) { bodyEl.innerHTML = '<p class="eng-msg">Gerenciador de engines indisponível.</p>'; return; }
    const s = sm.loadSettings();
    const caps = sm.detectCapabilities();
    const catalog = await sm.inspectCatalog();
    const lastMetrics = sm.getLastMetrics() || window.ReviewMetrics || null;
    const benches = sm.loadBenchmarks();

    const optHtml = (selectedId) => catalog.map(e => {
      const [stTxt] = STATUS_LABEL[e.status] || [e.status, 'off'];
      const dis = !e.compatible || (e.status !== 'embedded' && e.status !== 'installed' && e.status !== 'disabled');
      return `<option value="${esc(e.id)}" ${e.id === selectedId ? 'selected' : ''} ${dis ? 'disabled' : ''}>${esc(e.label)} · ${esc(stTxt)}</option>`;
    }).join('');

    let html = notice ? `<p class="eng-msg${noticeOk ? ' ok' : ''}">${esc(notice)}</p>` : '';

    html += `<div class="eng-sec"><h4>Revisão da partida</h4>
      <div class="eng-row"><label for="eng-rv-id">Motor de revisão</label><select id="eng-rv-id">${optHtml(s.reviewEngine)}</select></div>
      <div class="eng-row"><label for="eng-rv-q">Qualidade</label><select id="eng-rv-q">
        <option value="rapido" ${s.reviewQuality === 'rapido' ? 'selected' : ''}>Rápida (Lite · preliminar 60ms)</option>
        <option value="equilibrado" ${s.reviewQuality === 'equilibrado' ? 'selected' : ''}>Equilibrada (adaptativa)</option>
        <option value="avancado" ${s.reviewQuality === 'avancado' ? 'selected' : ''}>Avançada (maior profundidade nos críticos)</option>
      </select></div>
    </div>`;

    html += `<div class="eng-sec"><h4>Análise do tabuleiro</h4>
      <div class="eng-row"><label for="eng-an-id">Motor de análise</label><select id="eng-an-id">${optHtml(s.analysisEngine)}</select></div>
      <div class="eng-grid">
        <div class="eng-row"><label for="eng-an-time">Tempo máx./pos. (ms)</label><input id="eng-an-time" type="number" min="50" max="10000" step="50" value="${esc(s.analysisMaxTimeMs)}"></div>
        <div class="eng-row"><label for="eng-an-pv">Linhas (MultiPV)</label><select id="eng-an-pv">
          <option value="1" ${Number(s.analysisMultiPv) === 1 ? 'selected' : ''}>1</option>
          <option value="2" ${Number(s.analysisMultiPv) === 2 ? 'selected' : ''}>2</option>
          <option value="3" ${Number(s.analysisMultiPv) === 3 ? 'selected' : ''}>3</option>
        </select></div>
      </div>
      <div class="eng-row"><label for="eng-an-depth">Profundidade máxima</label><input id="eng-an-depth" type="number" min="6" max="24" value="${esc(s.analysisMaxDepth)}"></div>
    </div>`;

    html += `<div class="eng-sec"><details class="eng-details"><summary>Configurações avançadas</summary>
      <div class="eng-grid">
        <div class="eng-row"><label for="eng-workers">Workers</label><select id="eng-workers">
          <option value="auto" ${s.workers === 'auto' ? 'selected' : ''}>Automático (${sm.ResourceManager.computePoolSize(sm.ENGINE_SPECS['sf17.1-lite-st'], s, caps)}×)</option>
          <option value="1" ${String(s.workers) === '1' ? 'selected' : ''}>1</option>
          <option value="2" ${String(s.workers) === '2' ? 'selected' : ''}>2</option>
          <option value="4" ${String(s.workers) === '4' ? 'selected' : ''}>4</option>
        </select></div>
        <div class="eng-row"><label for="eng-threads">Threads</label><select id="eng-threads" ${caps.canUseMultiThread ? '' : 'disabled'}>
          <option value="1" ${Number(s.threads) === 1 ? 'selected' : ''}>1</option>
          <option value="2" ${Number(s.threads) === 2 ? 'selected' : ''}>2</option>
          <option value="4" ${Number(s.threads) === 4 ? 'selected' : ''}>4</option>
        </select></div>
      </div>
      <div class="eng-row"><label for="eng-hash">Memória Hash (MB)</label><select id="eng-hash">
        <option value="16" ${Number(s.hashMb) === 16 ? 'selected' : ''}>16 MB</option>
        <option value="32" ${Number(s.hashMb) === 32 ? 'selected' : ''}>32 MB</option>
        <option value="64" ${Number(s.hashMb) === 64 ? 'selected' : ''}>64 MB</option>
      </select></div>
      <label class="eng-check"><input id="eng-auto" type="checkbox" ${s.autoResourceMgmt ? 'checked' : ''}> Gerenciamento automático de recursos</label>
      <p class="eng-msg" style="color:#bab8b4;margin-top:6px">Dispositivo: ${caps.cores} núcleos · ${caps.memoryGb} GB RAM · SAB: ${caps.hasSAB ? 'Sim' : 'Não'} · crossOriginIsolated: ${caps.crossOriginIsolated ? 'Sim' : 'Não'}</p>
    </details></div>`;

    html += `<div class="eng-sec"><h4>Catálogo de motores</h4><div class="eng-cat">`;
    for (const e of catalog) {
      const [stTxt, stCls] = STATUS_LABEL[e.status] || [e.status, 'off'];
      html += `<div class="eng-item"><div><strong>${esc(e.label)}</strong><small>v${esc(e.version)} · ${esc(e.sizeLabel)} · ${esc(e.license)}${e.reason ? ' — ' + esc(e.reason) : ''}</small></div><span class="eng-badge ${stCls}">${esc(stTxt)}</span></div>`;
    }
    html += `</div></div>`;

    if (lastMetrics) {
      html += `<div class="eng-sec"><h4>Última revisão</h4><div class="eng-grid">
        <div class="eng-kv"><span>Etapa 1 / Etapa 2</span><b>${fmtMs(lastMetrics.stage1Ms)} / ${fmtMs(lastMetrics.stage2Ms)}</b></div>
        <div class="eng-kv"><span>Total / Render</span><b>${fmtMs(lastMetrics.totalMs)} / ${fmtMs(lastMetrics.renderMs)}</b></div>
        <div class="eng-kv"><span>go / Cache hit</span><b>${lastMetrics.goCount} / ${((lastMetrics.cacheHitRate || 0) * 100).toFixed(1)}%</b></div>
        <div class="eng-kv"><span>NPS / Depth máx.</span><b>${lastMetrics.lastNps ? Number(lastMetrics.lastNps).toLocaleString('pt-BR') : '—'} / d${lastMetrics.maxDepthReached || '—'}</b></div>
      </div></div>`;
    }

    if (benches.length) {
      const b = benches[0];
      html += `<div class="eng-sec"><h4>Último benchmark</h4><table class="eng-table"><thead><tr><th>Motor</th><th>Init</th><th>Total</th><th>NPS</th><th>Depth</th></tr></thead><tbody>`;
      for (const r of b.results) {
        html += `<tr><td>${esc(r.label)}</td><td>${fmtMs(r.initMs)}</td><td>${fmtMs(r.elapsedMs)}</td><td>${r.nps ? Math.round(r.nps / 1000) + 'k' : '—'}</td><td>d${r.maxDepth}</td></tr>`;
      }
      html += `</tbody></table></div>`;
    }

    bodyEl.innerHTML = html;
  }

  async function applySettings() {
    const sm = window.StockfishManager;
    if (!sm) return;
    const prev = sm.loadSettings();
    const rvId = bodyEl.querySelector('#eng-rv-id')?.value || prev.reviewEngine;
    const anId = bodyEl.querySelector('#eng-an-id')?.value || prev.analysisEngine;
    const partial = {
      reviewQuality: bodyEl.querySelector('#eng-rv-q')?.value || prev.reviewQuality,
      analysisMaxTimeMs: Math.max(50, Math.min(10000, Number(bodyEl.querySelector('#eng-an-time')?.value) || 500)),
      analysisMultiPv: Number(bodyEl.querySelector('#eng-an-pv')?.value) || 2,
      analysisMaxDepth: Math.max(6, Math.min(24, Number(bodyEl.querySelector('#eng-an-depth')?.value) || 14)),
      workers: bodyEl.querySelector('#eng-workers')?.value || 'auto',
      threads: Number(bodyEl.querySelector('#eng-threads')?.value) || 1,
      hashMb: Number(bodyEl.querySelector('#eng-hash')?.value) || 16,
      autoResourceMgmt: !!bodyEl.querySelector('#eng-auto')?.checked
    };
    sm.saveSettings(partial);

    saveBtn.disabled = true;
    saveBtn.textContent = 'Aplicando…';
    let msg = 'Configurações salvas.';
    noticeOk = true;

    if (rvId !== prev.reviewEngine) {
      const res = await sm.switchEngine('review', rvId);
      if (!res.ok) { noticeOk = false; msg = 'Falha ao trocar revisão: ' + (res.reason || '') + ' (fallback: Stockfish 17.1 Lite).'; }
      else msg = 'Motor de revisão atualizado.';
    } else if (anId !== prev.analysisEngine) {
      sm.saveSettings({ analysisEngine: anId });
    }
    notice = msg;
    saveBtn.disabled = false;
    saveBtn.textContent = 'Aplicar';
    render();
  }

  async function runBench() {
    const sm = window.StockfishManager;
    if (!sm) return;
    benchBtn.disabled = true;
    benchBtn.textContent = 'Testando…';
    notice = '';
    try {
      await sm.runBenchmark({ depth: 10, movetimeMs: 300 });
      noticeOk = true;
      notice = 'Benchmark concluído e salvo para este dispositivo.';
    } catch (e) {
      noticeOk = false;
      notice = 'Erro no benchmark: ' + (e.message || e);
    } finally {
      benchBtn.disabled = false;
      benchBtn.textContent = 'Benchmark';
      render();
    }
  }

  async function copyReport() {
    const sm = window.StockfishManager;
    const text = JSON.stringify({
      generatedAt: new Date().toISOString(),
      userAgent: navigator.userAgent,
      settings: sm ? sm.loadSettings() : null,
      capabilities: sm ? sm.detectCapabilities() : null,
      lastReviewMetrics: sm ? (sm.getLastMetrics() || window.ReviewMetrics || null) : null,
      benchmarks: sm ? sm.loadBenchmarks() : []
    }, null, 2);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
        document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
      }
      copyBtn.textContent = 'Copiado!';
      setTimeout(() => { copyBtn.textContent = 'Copiar relatório'; }, 1600);
    } catch (_) {
      copyBtn.textContent = 'Falha';
      setTimeout(() => { copyBtn.textContent = 'Copiar relatório'; }, 1600);
    }
  }

  fab.onclick = () => { notice = ''; modal.classList.add('open'); render(); };
  closeBtn.onclick = () => modal.classList.remove('open');
  modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('open'); };
  saveBtn.onclick = () => applySettings();
  benchBtn.onclick = () => runBench();
  copyBtn.onclick = () => copyReport();

  window.EngineSettingsUI = { open: () => { notice = ''; modal.classList.add('open'); render(); } };
})();
