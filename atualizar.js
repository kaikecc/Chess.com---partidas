(() => {
  const header = document.querySelector('header'), upload = header.querySelector('.upload');
  const group = document.createElement('div'), button = document.createElement('button');
  group.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end';
  button.className = 'upload'; button.type = 'button'; button.textContent = '↻ Atualizar partidas';
  button.title = 'Busca partidas concluídas de kaikecc no Chess.com';
  header.insertBefore(group, upload); group.append(button, upload);
  const status = document.createElement('div');
  status.style.cssText = 'font-size:11px;line-height:1.4;color:var(--muted);margin:8px 0';
  status.setAttribute('role', 'status');
  const limit = 'A API fornece partidas concluídas, não lances em andamento.';
  status.textContent = limit; $('count').after(status);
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
        let result; op.onsuccess = () => { result = op.result; };
        tx.oncomplete = () => { db.close(); resolve(result); };
        tx.onerror = () => { db.close(); reject(tx.error); };
        tx.onabort = () => { db.close(); reject(tx.error || new Error('Armazenamento cancelado')); };
      };
    });
  }
  function applyGames(games) {
    const oldUrl = activeGame && activeGame.url, oldCursor = cursor;
    library = games.slice().sort((a, b) => (b.end_time || 0) - (a.end_time || 0));
    selected = -1; activeGame = null; stopPlay(); renderGames();
    if (library.length) {
      const i = oldUrl ? library.findIndex(g => g.url === oldUrl) : -1;
      selectGame(i < 0 ? 0 : i); if (i >= 0) go(oldCursor);
    }
  }
  async function getJSON(url) {
    const response = await fetch(url, {cache:'no-cache'});
    if (!response.ok) throw new Error('Chess.com respondeu HTTP ' + response.status);
    return response.json();
  }
  button.addEventListener('click', async () => {
    touched = true; button.disabled = true; $('file').disabled = true;
    const previous = new Set(library.map(g => g.url).filter(Boolean)), hadPrevious = library.length > 0;
    try {
      status.textContent = 'Consultando arquivos do Chess.com…';
      const data = await getJSON('https://api.chess.com/pub/player/kaikecc/games/archives');
      if (!Array.isArray(data.archives)) throw new Error('Lista de arquivos inválida');
      const games = [];
      for (let i = 0; i < data.archives.length; i++) {
        const url = data.archives[i];
        if (!/^https:\/\/api\.chess\.com\/pub\/player\/kaikecc\/games\/\d{4}\/\d{2}$/.test(url)) throw new Error('Endereço de arquivo inesperado');
        status.textContent = 'Atualizando mês ' + (i + 1) + ' de ' + data.archives.length + '…';
        const month = await getJSON(url);
        if (!Array.isArray(month.games)) throw new Error('Arquivo mensal inválido');
        games.push(...month.games);
      }
      const unique = [], seen = new Set();
      for (const game of games) { if (game.url && seen.has(game.url)) continue; if (game.url) seen.add(game.url); unique.push(game); }
      const added = unique.filter(g => g.url && !previous.has(g.url)).length;
      applyGames(unique);
      let saved = true;
      try { await storage('readwrite', {games: unique, updatedAt: Date.now()}); } catch (_) { saved = false; }
      status.textContent = (hadPrevious ? added + ' novas. ' : '') + unique.length + ' partidas carregadas. ' + (saved ? 'Salvas neste navegador. ' : 'Não foi possível salvar neste navegador. ') + limit;
    } catch (err) {
      status.textContent = 'Não foi possível atualizar: ' + err.message + '. As partidas carregadas foram mantidas. ' + limit;
    } finally { button.disabled = false; $('file').disabled = false; }
  });
  storage('readonly').then(data => {
    if (!touched && data && Array.isArray(data.games)) {
      applyGames(data.games);
      status.textContent = 'Salvas em ' + new Date(data.updatedAt).toLocaleString('pt-BR') + '. ' + limit;
    }
  }).catch(() => { if (!touched) status.textContent = 'Armazenamento local indisponível. ' + limit; });
})();
