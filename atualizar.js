(() => {
  const DEFAULT_USER = 'kaikecc';
  window.currentChessUser = DEFAULT_USER;

  const header = document.querySelector('header'), upload = header.querySelector('.upload');
  const group = document.createElement('div'), input = document.createElement('input'), button = document.createElement('button');
  group.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end';

  input.type = 'text';
  input.id = 'chessUser';
  input.value = DEFAULT_USER;
  input.placeholder = 'Usuário do Chess.com';
  input.setAttribute('aria-label', 'Usuário do Chess.com');
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.style.cssText = 'width:155px;background:#211f1d;border:1px solid #474540;border-radius:4px;color:#efeeec;padding:8px 10px;font:inherit;font-size:13px';

  button.className = 'upload';
  button.type = 'button';
  button.textContent = '↻ Baixar partidas';
  const syncTitle = () => {
    const u = (input.value || '').trim() || DEFAULT_USER;
    button.title = 'Busca partidas concluídas de ' + u + ' no Chess.com';
  };
  syncTitle();
  input.addEventListener('input', syncTitle);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !button.disabled) button.click();
  });

  header.insertBefore(group, upload);
  group.append(input, button, upload);

  const status = document.createElement('div');
  status.style.cssText = 'font-size:11px;line-height:1.4;color:var(--muted);margin:8px 0';
  status.setAttribute('role', 'status');
  const limit = 'A API fornece partidas concluídas, não lances em andamento.';
  status.textContent = limit;
  $('count').after(status);

  let touched = false;
  $('file').addEventListener('change', () => { touched = true; });

  function storage(mode, value) {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('chess-kaikecc', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('data');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result, tx = db.transaction('data', mode), store = tx.objectStore('data');
        const op = mode === 'readwrite' ? store.put(value, 'latest') : store.get('latest');
        let result;
        op.onsuccess = () => { result = op.result; };
        tx.oncomplete = () => { db.close(); resolve(result); };
        tx.onerror = () => { db.close(); reject(tx.error); };
        tx.onabort = () => { db.close(); reject(tx.error || new Error('Armazenamento cancelado')); };
      };
    });
  }

  function applyGames(games, username) {
    if (username) {
      window.currentChessUser = username.toLowerCase();
      input.value = username;
      syncTitle();
    }
    const oldUrl = activeGame && activeGame.url, oldCursor = cursor;
    library = games.slice().sort((a, b) => (b.end_time || 0) - (a.end_time || 0));
    selected = -1; activeGame = null; stopPlay(); renderGames();
    if (library.length) {
      const i = oldUrl ? library.findIndex(g => g.url === oldUrl) : -1;
      selectGame(i < 0 ? 0 : i); if (i >= 0) go(oldCursor);
    }
  }

  async function getJSON(url) {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error('Chess.com respondeu HTTP ' + response.status);
    return response.json();
  }

  button.addEventListener('click', async () => {
    const username = (input.value || '').trim().toLowerCase() || DEFAULT_USER;
    if (!/^[a-z0-9_-]{2,40}$/i.test(username)) {
      status.textContent = 'Nome de usuário inválido. Use apenas letras, números, "_" ou "-".';
      input.focus();
      return;
    }
    input.value = username;
    syncTitle();
    const encoded = encodeURIComponent(username);
    const sameUser = window.currentChessUser === username;
    const previous = sameUser ? new Set(library.map(g => g.url).filter(Boolean)) : new Set();
    const hadPrevious = sameUser && library.length > 0;
    const archivePattern = new RegExp('^https://api\\.chess\\.com/pub/player/' + encoded.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/games/\\d{4}/\\d{2}$', 'i');

    touched = true;
    button.disabled = true;
    input.disabled = true;
    $('file').disabled = true;
    try {
      status.textContent = 'Consultando arquivos de ' + username + ' no Chess.com…';
      const data = await getJSON('https://api.chess.com/pub/player/' + encoded + '/games/archives');
      if (!Array.isArray(data.archives)) throw new Error('Lista de arquivos inválida');
      const games = [];
      for (let i = 0; i < data.archives.length; i++) {
        const url = data.archives[i];
        if (!archivePattern.test(url)) throw new Error('Endereço de arquivo inesperado');
        status.textContent = 'Baixando ' + username + ': mês ' + (i + 1) + ' de ' + data.archives.length + '…';
        const month = await getJSON(url);
        if (!Array.isArray(month.games)) throw new Error('Arquivo mensal inválido');
        games.push(...month.games);
      }
      const unique = [], seen = new Set();
      for (const game of games) {
        if (game.url && seen.has(game.url)) continue;
        if (game.url) seen.add(game.url);
        unique.push(game);
      }
      const added = unique.filter(g => g.url && !previous.has(g.url)).length;
      applyGames(unique, username);
      let saved = true;
      try { await storage('readwrite', { games: unique, username, updatedAt: Date.now() }); } catch (_) { saved = false; }
      status.textContent = (hadPrevious ? added + ' novas. ' : '') + unique.length + ' partidas de ' + username + ' carregadas. ' + (saved ? 'Salvas neste navegador. ' : 'Não foi possível salvar neste navegador. ') + limit;
    } catch (err) {
      status.textContent = 'Não foi possível baixar de ' + username + ': ' + err.message + '. As partidas carregadas foram mantidas. ' + limit;
    } finally {
      button.disabled = false;
      input.disabled = false;
      $('file').disabled = false;
    }
  });

  storage('readonly').then(data => {
    if (!touched && data && Array.isArray(data.games)) {
      const savedUser = typeof data.username === 'string' && data.username.trim() ? data.username.trim() : DEFAULT_USER;
      applyGames(data.games, savedUser);
      status.textContent = savedUser + ' · salvas em ' + new Date(data.updatedAt).toLocaleString('pt-BR') + '. ' + limit;
    }
  }).catch(() => { if (!touched) status.textContent = 'Armazenamento local indisponível. ' + limit; });
})();
