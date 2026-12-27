(() => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = 'Revisar partida';
    const notice = document.createElement('span'); notice.setAttribute('role', 'status');
    document.querySelector('header').append(button, notice);
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-label', 'Revisão da partida');
    dialog.style.cssText = 'width:min(96vw,1500px);height:94vh;max-width:none;max-height:none;padding:0;border:1px solid #555;border-radius:12px;background:#262521;color:#eee';
    dialog.innerHTML = '<div style="height:44px;display:flex;align-items:center;gap:12px;padding:0 12px"><strong>Revisão da partida</strong><span class="review-status" role="status"></span><button type="button" class="review-close" style="margin-left:auto">Fechar</button></div><div class="review-frame" style="height:calc(100% - 44px)"></div>';
    document.body.append(dialog);
    const message = dialog.querySelector('.review-status'), holder = dialog.querySelector('.review-frame');
    let frame = null, pending = '', deadline = null;
    button.addEventListener('click', () => {
        if (!activeGame || !activeGame.pgn) { notice.textContent = 'Selecione uma partida com PGN.'; return; }
        if (activeGame.rules && activeGame.rules !== 'chess') { notice.textContent = 'Esta variante não é suportada.'; return; }
        notice.textContent = ''; stopPlay(); pending = activeGame.pgn;
        message.textContent = 'Carregando revisão local…';
        frame = document.createElement('iframe'); frame.title = 'Revisão local'; frame.src = 'Revisao.html'; frame.style.cssText = 'width:100%;height:100%;border:0';
        holder.replaceChildren(frame); dialog.showModal();
        deadline = setTimeout(() => { if (pending) message.textContent = 'Não foi possível carregar a revisão local.'; }, 12000);
    });
    window.addEventListener('message', event => {
        if (!frame || event.source !== frame.contentWindow || (event.origin !== 'null' && event.origin !== 'file://') || event.data?.type !== 'revisao-pronta' || !pending) return;
        clearTimeout(deadline); message.textContent = 'Análise local • classificações aproximadas';
        frame.contentWindow.postMessage({ type: 'revisao-abrir', pgn: pending }, '*'); pending = '';
    });
window.addEventListener('message', e => frame && e.source === frame.contentWindow && e.data === 'revisao-fechar' && dialog.close());
    dialog.querySelector('.review-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { clearTimeout(deadline); pending = ''; holder.replaceChildren(); frame = null; button.focus(); });
})();