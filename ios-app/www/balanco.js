(() => {
    const mount = document.querySelector(".stage-inner");
    if (!mount) return;
    const style = document.createElement("style");
    style.textContent = `.balance{margin:22px 0 10px;padding:16px;border:1px solid #3a5055;border-radius:14px;background:linear-gradient(150deg,#1c3035,#111c25);color:#eef4ec;box-shadow:0 12px 30px #0004}.bal-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.bal-head h2{font-size:16px;margin:0}.bal-head button{font-size:12px;padding:6px 10px}.bal-status{font-weight:700;color:#f2ce78;margin:8px 0 0}.bal-field{height:230px;display:flex;align-items:center;justify-content:center;overflow:hidden}.bal-board{position:relative;display:grid;grid-template-columns:repeat(8,1fr);width:min(86%,300px);aspect-ratio:1;border:5px solid #607e70;border-radius:4px;box-shadow:0 18px 28px #0009;transform:perspective(700px) rotateX(48deg)}.bal-cell{display:flex;align-items:center;justify-content:center;min-width:0}.bal-cell.light{background:#cfdbc1}.bal-cell.dark{background:#628275}.bal-piece{position:relative;z-index:3;font-family:Georgia,serif;font-size:clamp(17px,4vw,30px);line-height:1;color:#17231e;text-shadow:0 1px 1px #fff9}.bal-piece.white{color:#fff9de;text-shadow:0 1px 2px #15251f,0 0 2px #15251f}.bal-tint{position:absolute;inset:0;z-index:2;overflow:hidden;pointer-events:none;opacity:var(--energy,.35);background:radial-gradient(ellipse at center,#f6dc7b99,transparent 70%)}.balance[data-lead=top] .bal-tint{background:linear-gradient(to bottom,#f4b453cc,transparent 75%)}.balance[data-lead=bottom] .bal-tint{background:linear-gradient(to top,#f4b453cc,transparent 75%)}.bal-tint:after{content:"";position:absolute;inset:-50% 0;background:linear-gradient(transparent 42%,#fff4af99 50%,transparent 58%);animation:bal-flow 3s linear infinite}.balance[data-lead=top] .bal-tint:after{animation-direction:reverse}.balance[data-paused=true] .bal-tint:after{animation-play-state:paused}@keyframes bal-flow{from{transform:translateY(-35%)}to{transform:translateY(35%)}}.bal-note{font-size:12px;color:#aebfba;line-height:1.4;margin:0}@media(prefers-reduced-motion:reduce){.bal-tint:after{animation:none}}`;
    document.head.append(style);
    style.textContent += `.bal-board{animation:bal-rock 4s ease-in-out infinite alternate}.balance[data-paused=true] .bal-board{animation-play-state:paused}.bal-tint:after{background:linear-gradient(transparent 35%,#fff4afdd 50%,transparent 65%);animation-duration:2.4s}@keyframes bal-rock{from{transform:perspective(700px) rotateX(46deg) rotateZ(-1.5deg) translateY(1px)}to{transform:perspective(700px) rotateX(50deg) rotateZ(1.5deg) translateY(-3px)}}@media(prefers-reduced-motion:reduce){.bal-board{animation:none}}`;
    style.textContent += `.balance{--pulse:#b9d8df;--wash:#a1c7d155}.balance[data-side=self]{--pulse:#00efae;--wash:#00dca599}.balance[data-side=opponent]{--pulse:#ff7057;--wash:#ff594d99}.balance[data-lead=top] .bal-tint{background:linear-gradient(to bottom,var(--wash),transparent 85%)}.balance[data-lead=bottom] .bal-tint{background:linear-gradient(to top,var(--wash),transparent 85%)}.balance .bal-tint:after{inset:-100% 0;background:repeating-linear-gradient(to bottom,transparent 0%,transparent 12%,var(--pulse) 16%,transparent 21%,transparent 33.333%);opacity:.9;animation:bal-surge 2s linear infinite}.balance[data-lead=top] .bal-tint:after{animation-direction:normal}.balance[data-lead=bottom] .bal-tint:after{animation-direction:reverse}.balance[data-lead=equal] .bal-tint:after{animation:none;opacity:.2}.balance[data-paused=true] .bal-tint:after{animation-play-state:paused}@keyframes bal-surge{from{transform:translateY(-33.333%)}to{transform:translateY(0)}}@media(prefers-reduced-motion:reduce){.balance .bal-tint:after{animation:none}}`;
    const panel = document.createElement("section");
    panel.className = "balance";
    const PAUSE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
    const PLAY_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>';
    panel.innerHTML =
      '<div class="bal-head">' +
        '<div class="bal-title-wrap">' +
          '<h2>Balanço de movimento</h2>' +
          '<span class="bal-move-sub" id="bal-move-sub">Início</span>' +
        '</div>' +
        '<button type="button" class="bal-pause" aria-pressed="false" aria-label="Pausar animação" title="Pausar">' + PAUSE_ICON + '</button>' +
      '</div>' +
      '<div class="bal-kpis">' +
        '<div class="bal-kpi bal-kpi-mat">' +
          '<span class="bal-kpi-lbl">Vantagem material</span>' +
          '<div class="bal-kpi-val-row">' +
            '<strong class="bal-kpi-val" id="bal-mat-val">0</strong>' +
            '<span class="bal-kpi-side" id="bal-mat-side">Equilibrado</span>' +
          '</div>' +
        '</div>' +
        '<div class="bal-kpi bal-kpi-pos">' +
          '<span class="bal-kpi-lbl">Pressão posicional</span>' +
          '<strong class="bal-kpi-pos-val" id="bal-pos-val">—</strong>' +
        '</div>' +
      '</div>' +
      '<p class="bal-status" aria-live="polite" hidden></p>' +
      '<div class="bal-field"><div class="bal-board" aria-hidden="true"></div></div>' +
      '<p class="bal-note" hidden>Estimativa por material, não é avaliação de motor.</p>';
    mount.append(panel);
    const mini = panel.querySelector(".bal-board");
    const status = panel.querySelector(".bal-status");
    const pause = panel.querySelector(".bal-pause");
    const moveSub = panel.querySelector("#bal-move-sub");
    const matVal = panel.querySelector("#bal-mat-val");
    const matSide = panel.querySelector("#bal-mat-side");
    const values = {p:1, n:3, b:3, r:5, q:9, k:0};
    style.textContent += ".balance .bal-board{animation:none!important}.balance .bal-cell,.balance .bal-tint{visibility:hidden}.balance .bal-wave{position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none}";
    let waveCanvas, wavePieces = [], wavePhase = 0, waveLast = 0;
    const reduceWave = matchMedia("(prefers-reduced-motion: reduce)");
    function mountWave() { wavePieces = Array.from(mini.querySelectorAll(".bal-cell"), cell => { const piece = cell.querySelector(".bal-piece"); return piece ? { symbol: piece.textContent, white: piece.classList.contains("white") } : null; }); waveCanvas = document.createElement("canvas"); waveCanvas.width = waveCanvas.height = 800; waveCanvas.className = "bal-wave"; mini.append(waveCanvas); }
    function drawWave(now) { if (!panel.offsetParent) { waveLast = now; requestAnimationFrame(drawWave); return; } if (waveLast && panel.dataset.paused !== "true" && !reduceWave.matches) wavePhase += Math.min(.05, (now - waveLast) / 1000) * 1.8; waveLast = now; if (waveCanvas) { const ctx = waveCanvas.getContext("2d"), dir = panel.dataset.lead === "top" ? -1 : 1, phase = wavePhase * dir, y = (r,c) => r * 100 + 50 * Math.sin(r * 1.05 - phase + c * .14) * Math.sin(Math.PI * r / 8); ctx.clearRect(0,0,800,800); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const wave = Math.sin((r + .5) * 1.05 - phase + (c + .5) * .14); ctx.beginPath(); ctx.moveTo(c * 100,y(r,c)); ctx.lineTo((c+1)*100,y(r,c+1)); ctx.lineTo((c+1)*100,y(r+1,c+1)); ctx.lineTo(c*100,y(r+1,c)); ctx.closePath(); ctx.fillStyle = (r+c)%2 ? "#628275" : "#cfdbcb"; ctx.fill(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = wave > 0 ? "white" : "black"; ctx.globalAlpha = Math.abs(wave) * .12; ctx.fill(); if (panel.dataset.side === "self" || panel.dataset.side === "opponent") { ctx.fillStyle = panel.dataset.side === "self" ? "#00c46a" : "#ff5949"; ctx.globalAlpha = .08 + .17 * (wave + 1) / 2; ctx.fill(); } ctx.globalAlpha = 1; } ctx.font = "74px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; wavePieces.forEach((piece,i) => { if (!piece) return; const r = Math.floor(i/8), c = i%8, cy = (y(r,c)+y(r,c+1)+y(r+1,c)+y(r+1,c+1))/4 + 4; const pieceSize = Math.min(74, Math.max(36, (y(r+1,c)+y(r+1,c+1)-y(r,c)-y(r,c+1)) * .38)); ctx.font = pieceSize + "px Georgia, serif"; ctx.fillStyle = piece.white ? "#fff" : "#17231e"; ctx.strokeStyle = piece.white ? "#17231e" : "#e7eddf"; ctx.lineWidth = piece.white ? 6 : 3.5; ctx.strokeText(piece.symbol,c*100+50,cy); ctx.fillText(piece.symbol,c*100+50,cy); }); } requestAnimationFrame(drawWave); }

    function updateBalance() {
        const b = (positions[cursor] || {b: fromFen(START)}).b;
        let score = 0;
        mini.replaceChildren();
        for (let n = 0; n < 64; n++) { const p = b[flipped ? 63 - n : n]; if (p) score += (p === p.toUpperCase() ? 1 : -1) * (values[p.toLowerCase()] || 0); const sq = document.createElement("div"); sq.className = "bal-cell " + ((Math.floor(n / 8) + n % 8) % 2 ? "dark" : "light"); if (p) { const piece = document.createElement("span"); piece.className = "bal-piece" + (p === p.toUpperCase() ? " white" : ""); piece.textContent = icons[p] || p; sq.append(piece); } mini.append(sq); }
        const tint = document.createElement("div");
        tint.className = "bal-tint";
        mini.append(tint);
        const leader = score > 0 ? "white" : "black"; const myColor = ["white","black"].find(c => (activeGame?.[c]?.username || "").toLowerCase() === (window.currentChessUser || "kaikecc").toLowerCase()); const identity = myColor ? (leader === myColor ? "Você" : "Adversário") : (leader === "white" ? "Brancas" : "Pretas"); const msg = !activeGame ? "Selecione uma partida" : score === 0 ? "Material equilibrado" : identity + (myColor ? " (" + (leader === "white" ? "Brancas" : "Pretas") + ")" : "") + " +" + Math.abs(score) + " em material"; panel.dataset.side = !activeGame || !score || !myColor ? "equal" : leader === myColor ? "self" : "opponent";
        if (status.textContent !== msg) status.textContent = msg;
        if (moveSub) moveSub.textContent = cursor ? "Lance " + Math.ceil(cursor / 2) + (cursor % 2 ? " · Brancas" : " · Pretas") : "Início";
        if (matVal && matSide) {
            if (!activeGame) { matVal.textContent = "—"; matSide.textContent = "Sem partida"; }
            else if (score === 0) { matVal.textContent = "0"; matSide.textContent = "Equilibrado"; }
            else { matVal.textContent = "+" + Math.abs(score); matSide.textContent = leader === "white" ? "Brancas" : "Pretas"; }
        }
        panel.dataset.lead = !activeGame || score === 0 ? "equal" : ((score > 0) !== flipped ? "bottom" : "top");
        panel.style.setProperty("--energy", Math.min(.72, .35 + Math.abs(score) * .06));
        mountWave();

    }
    const existingRenderBoard = renderBoard;
    renderBoard = function(...args) { const result = existingRenderBoard.apply(this, args); updateBalance(); return result; };
    pause.addEventListener("click", () => {
        const paused = panel.dataset.paused === "true";
        panel.dataset.paused = String(!paused);
        pause.innerHTML = paused ? PAUSE_ICON : PLAY_ICON;
        pause.setAttribute("aria-pressed", String(!paused));
        pause.setAttribute("aria-label", paused ? "Pausar animação" : "Reproduzir animação");
        pause.title = paused ? "Pausar" : "Reproduzir";
    });
    updateBalance();
    requestAnimationFrame(drawWave);

})();