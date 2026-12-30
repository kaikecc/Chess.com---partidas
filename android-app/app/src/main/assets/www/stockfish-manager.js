/**
 * StockfishManager & ResourceManager — Gerenciador de Engines offline para Android/Web
 * - Padrão permanente embutido: Stockfish 17.1 Lite Single-threaded (revisao-dados.js)
 * - Catálogo com status real de instalação, compatibilidade e licença (sem motores falsos)
 * - Troca segura em 7 passos (stop -> bestmove/timeout -> terminate -> load -> uciok -> readyok -> fallback)
 * - Cache versionado em IndexedDB em lotes + persistência de configurações e benchmarks
 * - Licença Stockfish: GPL-3.0-only
 */
(() => {
  'use strict';

  const BASE_DIR = 'engines/stockfish-19.0.2/';
  const SETTINGS_KEY = 'chess_engine_settings_v1';
  const BENCH_KEY = 'chess_engine_benchmarks_v1';
  const IDB_NAME = 'chess_review_cache_v2';
  const IDB_STORE = 'positions';

  const ENGINE_SPECS = {
    'sf17.1-lite-st': {
      id: 'sf17.1-lite-st',
      label: 'Stockfish 17.1 Lite (ST)',
      version: '17.1',
      sizeLabel: '~2 MB (embutido)',
      license: 'GPL-3.0',
      tier: 'lite',
      nnue: 'lite',
      threaded: false,
      embedded: true,
      js: null,
      wasm: null,
      maxInstances: 4
    },
    'sf19-lite-st': {
      id: 'sf19-lite-st',
      label: 'Stockfish 19 Lite (ST)',
      version: '19.0.2',
      sizeLabel: '~1,9 MB',
      license: 'GPL-3.0',
      tier: 'lite',
      nnue: 'lite',
      threaded: false,
      embedded: false,
      js: BASE_DIR + 'stockfish-19-lite-single.js',
      wasm: BASE_DIR + 'stockfish-19-lite-single.wasm',
      maxInstances: 4
    },
    'sf19-lite-mt': {
      id: 'sf19-lite-mt',
      label: 'Stockfish 19 Lite (MT)',
      version: '19.0.2',
      sizeLabel: '~1,7 MB',
      license: 'GPL-3.0',
      tier: 'lite',
      nnue: 'lite',
      threaded: true,
      requiresSAB: true,
      embedded: false,
      js: BASE_DIR + 'stockfish-19-lite.js',
      wasm: BASE_DIR + 'stockfish-19-lite.wasm',
      maxInstances: 1
    },
    'sf19-full-st': {
      id: 'sf19-full-st',
      label: 'Stockfish 19 Full (ST)',
      version: '19.0.2',
      sizeLabel: '~99 MB',
      license: 'GPL-3.0',
      tier: 'full',
      nnue: 'full',
      threaded: false,
      embedded: false,
      js: BASE_DIR + 'stockfish-19-single.js',
      wasm: BASE_DIR + 'stockfish-19-single.wasm',
      maxInstances: 1
    },
    'sf19-full-mt': {
      id: 'sf19-full-mt',
      label: 'Stockfish 19 Full (MT)',
      version: '19.0.2',
      sizeLabel: '~99 MB',
      license: 'GPL-3.0',
      tier: 'full',
      nnue: 'full',
      threaded: true,
      requiresSAB: true,
      embedded: false,
      js: BASE_DIR + 'stockfish-19.js',
      wasm: BASE_DIR + 'stockfish-19.wasm',
      maxInstances: 1
    },
    'native-arm64': {
      id: 'native-arm64',
      label: 'Stockfish Native ARM64',
      version: 'N/D',
      sizeLabel: 'N/D',
      license: 'GPL-3.0',
      tier: 'native',
      nnue: 'full',
      threaded: true,
      requiresNative: true,
      embedded: false,
      js: null,
      wasm: null,
      maxInstances: 1
    },
    'torch-4-lite': {
      id: 'torch-4-lite',
      label: 'Torch 4 Lite',
      version: 'N/D',
      sizeLabel: 'N/D',
      license: 'Proprietária (Chess.com)',
      tier: 'lite',
      nnue: 'torch',
      threaded: false,
      proprietary: true,
      embedded: false,
      js: null,
      wasm: null,
      maxInstances: 1
    },
    'torch-4': {
      id: 'torch-4',
      label: 'Torch 4',
      version: 'N/D',
      sizeLabel: 'N/D',
      license: 'Proprietária (Chess.com)',
      tier: 'full',
      nnue: 'torch',
      threaded: false,
      proprietary: true,
      embedded: false,
      js: null,
      wasm: null,
      maxInstances: 1
    },
    'torch-human': {
      id: 'torch-human',
      label: 'Torch Human',
      version: 'N/D',
      sizeLabel: 'N/D',
      license: 'Proprietária (Chess.com)',
      tier: 'full',
      nnue: 'torch',
      threaded: false,
      proprietary: true,
      embedded: false,
      js: null,
      wasm: null,
      maxInstances: 1
    },
    'none': {
      id: 'none',
      label: 'Engine desligada',
      version: '—',
      sizeLabel: '0 MB',
      license: '—',
      tier: 'none',
      nnue: 'none',
      threaded: false,
      disabled: true,
      embedded: true,
      js: null,
      wasm: null,
      maxInstances: 0
    }
  };

  const PROFILES = {
    rapido: {
      id: 'rapido',
      label: 'Rápida',
      multiPv: 1,
      hashMb: 16,
      stage1: { depth: 8,  multiPv: 1, movetimeMs: 60 },
      stage2: { depth: 12, multiPv: 2, movetimeMs: 320 },
      stage3: { depth: 18, multiPv: 2, movetimeMs: 1800 }
    },
    equilibrado: {
      id: 'equilibrado',
      label: 'Equilibrada',
      multiPv: 2,
      hashMb: 32,
      stage1: { depth: 9,  multiPv: 1, movetimeMs: 80 },
      stage2: { depth: 14, multiPv: 2, movetimeMs: 450 },
      stage3: { depth: 20, multiPv: 3, movetimeMs: 2500 }
    },
    avancado: {
      id: 'avancado',
      label: 'Avançada',
      multiPv: 3,
      hashMb: 64,
      stage1: { depth: 10, multiPv: 1, movetimeMs: 100 },
      stage2: { depth: 15, multiPv: 2, movetimeMs: 650 },
      stage3: { depth: 22, multiPv: 3, movetimeMs: 3200 }
    }
  };

  const DEFAULT_SETTINGS = {
    reviewEngine: 'sf17.1-lite-st',
    reviewQuality: 'rapido',
    analysisEngine: 'sf17.1-lite-st',
    analysisMaxTimeMs: 500,
    analysisMultiPv: 1,
    analysisMaxDepth: 14,
    workers: 'auto', // 'auto' | 1 | 2 | 4
    threads: 1,
    hashMb: 16,
    autoResourceMgmt: true
  };

  function loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return { ...DEFAULT_SETTINGS, ...(raw && typeof raw === 'object' ? raw : {}) };
    } catch (_) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(partial) {
    const next = { ...loadSettings(), ...(partial || {}) };
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch (_) {}
    return next;
  }

  function loadBenchmarks() {
    try {
      const raw = JSON.parse(localStorage.getItem(BENCH_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (_) {
      return [];
    }
  }

  function saveBenchmarkRecord(record) {
    const list = loadBenchmarks();
    list.unshift(record);
    try { localStorage.setItem(BENCH_KEY, JSON.stringify(list.slice(0, 20))); } catch (_) {}
  }

  // ===== ResourceManager =====
  function detectCapabilities() {
    const hasSAB = typeof SharedArrayBuffer === 'function';
    const isolated = typeof self !== 'undefined' && self.crossOriginIsolated === true;
    const cores = Math.max(1, Number(navigator.hardwareConcurrency) || 2);
    const memoryGb = Number(navigator.deviceMemory) || 4;
    const hasNative = !!(
      typeof window !== 'undefined' &&
      window.AndroidStockfishNative &&
      typeof window.AndroidStockfishNative.sendCommand === 'function'
    );
    const thermal = (typeof window !== 'undefined' && window.AndroidResourceMonitor && typeof window.AndroidResourceMonitor.getStatus === 'function')
      ? window.AndroidResourceMonitor.getStatus()
      : null;
    return {
      hasSAB,
      crossOriginIsolated: isolated,
      canUseMultiThread: hasSAB && isolated && cores >= 2,
      cores,
      memoryGb,
      hasNativeARM64: hasNative,
      thermalStatus: thermal?.thermalStatus || 'unknown',
      lowMemory: !!thermal?.lowMemory
    };
  }

  const ResourceManager = {
    activeOwner: null, // 'review' | 'analysis' | null
    suspended: false,
    acquire(owner) {
      if (this.suspended) return { ok: false, reason: 'App em segundo plano' };
      if (this.activeOwner && this.activeOwner !== owner) {
        return { ok: false, reason: owner === 'analysis' ? 'Revisão em andamento' : 'Análise em andamento' };
      }
      this.activeOwner = owner;
      return { ok: true };
    },
    release(owner) {
      if (!owner || this.activeOwner === owner) this.activeOwner = null;
    },
    computePoolSize(spec, settings, caps) {
      if (!spec || spec.disabled || spec.tier === 'none') return 0;
      if (spec.tier === 'full' || spec.tier === 'native') return 1;
      const c = caps || detectCapabilities();
      if (c.lowMemory || c.thermalStatus === 'severe' || c.thermalStatus === 'critical') return 1;
      if (settings && settings.workers !== 'auto') {
        const w = Number(settings.workers);
        if (w === 1 || w === 2 || w === 4) return Math.min(w, spec.maxInstances || 4);
      }
      // Padrão seguro: não usa todos os núcleos indiscriminadamente
      if (c.cores >= 6 && c.memoryGb >= 4) return 2;
      if (c.cores >= 3) return 2;
      return 1;
    },
    computeHashMb(profile, settings, caps) {
      const c = caps || detectCapabilities();
      if (settings && !settings.autoResourceMgmt) return Number(settings.hashMb) || 16;
      let h = profile ? profile.hashMb : (Number(settings?.hashMb) || 16);
      if (c.memoryGb <= 2 || c.lowMemory) h = Math.min(16, h);
      else if (c.memoryGb <= 4) h = Math.min(32, h);
      return h;
    },
    computeThreads(spec, settings, caps) {
      const c = caps || detectCapabilities();
      if (!spec || !spec.threaded || !c.canUseMultiThread) return 1;
      const requested = (settings && !settings.autoResourceMgmt) ? (Number(settings.threads) || 1) : 2;
      return Math.max(1, Math.min(requested, Math.max(1, c.cores - 1), 4));
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      ResourceManager.suspended = true;
      stopAllWorkers();
    } else {
      ResourceManager.suspended = false;
    }
  });

  // Validação real de binários (GET + header \0asm evita falso positivo do WebViewAssetLoader)
  const assetCheckCache = new Map();
  async function checkAssetExists(url) {
    if (!url) return false;
    if (assetCheckCache.has(url)) return assetCheckCache.get(url);
    try {
      const r = await fetch(url, { method: 'GET', cache: 'no-store' });
      if (!r.ok) { assetCheckCache.set(url, false); return false; }
      const ct = (r.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) { assetCheckCache.set(url, false); return false; }
      const buf = await r.arrayBuffer();
      if (!buf || buf.byteLength < 16) { assetCheckCache.set(url, false); return false; }
      if (url.endsWith('.wasm')) {
        const b = new Uint8Array(buf, 0, 4);
        if (b[0] !== 0x00 || b[1] !== 0x61 || b[2] !== 0x73 || b[3] !== 0x6d) {
          assetCheckCache.set(url, false);
          return false;
        }
      }
      assetCheckCache.set(url, true);
      return true;
    } catch (_) {
      assetCheckCache.set(url, false);
      return false;
    }
  }

  async function inspectCatalog() {
    const caps = detectCapabilities();
    const out = [];
    for (const spec of Object.values(ENGINE_SPECS)) {
      let status = 'not_installed';
      let compatible = true;
      let reason = null;
      if (spec.disabled) {
        status = 'disabled';
      } else if (spec.proprietary) {
        status = 'unavailable_license';
        compatible = false;
        reason = 'Motor proprietário do Chess.com; redistribuição não autorizada.';
      } else if (spec.requiresNative) {
        if (caps.hasNativeARM64) {
          status = 'installed';
        } else {
          status = 'not_implemented';
          compatible = false;
          reason = 'Bridge nativa ARM64 (NDK/JNI) ainda não compilada no APK.';
        }
      } else if (spec.requiresSAB && !caps.canUseMultiThread) {
        status = 'incompatible';
        compatible = false;
        reason = !caps.hasSAB
          ? 'SharedArrayBuffer indisponível nesta WebView.'
          : 'crossOriginIsolated=false nesta WebView.';
      } else if (spec.embedded) {
        status = 'embedded';
      } else if (spec.js && spec.wasm) {
        const [jsOk, wasmOk] = await Promise.all([checkAssetExists(spec.js), checkAssetExists(spec.wasm)]);
        status = (jsOk && wasmOk) ? 'installed' : 'not_installed';
        if (status === 'not_installed') reason = 'Binários ausentes em ' + BASE_DIR;
      }
      out.push({ ...spec, status, compatible, reason });
    }
    return out;
  }

  async function resolveUsableSpec(preferredId) {
    const catalog = await inspectCatalog();
    const byId = new Map(catalog.map(x => [x.id, x]));
    const wanted = byId.get(preferredId);
    if (wanted && wanted.id === 'none') return wanted;
    if (wanted && wanted.compatible && (wanted.status === 'embedded' || wanted.status === 'installed')) {
      return { ...wanted, fallbackReason: null };
    }
    const fallback = byId.get('sf17.1-lite-st');
    const reason = wanted ? (wanted.reason || wanted.status) : ('Motor "' + preferredId + '" desconhecido');
    return { ...fallback, fallbackReason: reason };
  }

  // ===== IndexedDB Cache em lotes =====
  let idbPromise = null;
  const memCache = new Map();
  const pendingWrites = new Map();

  function openIdb() {
    if (idbPromise) return idbPromise;
    if (typeof indexedDB === 'undefined') { idbPromise = Promise.resolve(null); return idbPromise; }
    idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE, { keyPath: 'k' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) { resolve(null); }
    });
    return idbPromise;
  }

  function cacheKey(engineId, depth, fenKey, multiPv, nnue) {
    if (engineId === 'sf17.1-lite-st' && (!multiPv || multiPv === 2) && !nnue) {
      return 'review17.1:' + depth + ':' + fenKey;
    }
    return 'rv2:' + engineId + ':' + (nnue || 'lite') + ':d' + depth + ':pv' + (multiPv || 1) + ':' + fenKey;
  }

  async function preloadCacheKeys(keys) {
    const t0 = performance.now();
    const missing = keys.filter(k => !memCache.has(k));
    if (!missing.length) return { loaded: 0, ms: 0 };
    const db = await openIdb();
    let loaded = 0;
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          let left = missing.length;
          for (const k of missing) {
            const req = store.get(k);
            req.onsuccess = () => {
              if (req.result && req.result.v) { memCache.set(k, req.result.v); loaded++; }
              if (--left === 0) resolve();
            };
            req.onerror = () => { if (--left === 0) resolve(); };
          }
        } catch (_) { resolve(); }
      });
    }
    return { loaded, ms: Math.round(performance.now() - t0) };
  }

  function getCached(key, legacyKey) {
    if (memCache.has(key)) return memCache.get(key);
    if (legacyKey && memCache.has(legacyKey)) return memCache.get(legacyKey);
    if (legacyKey) {
      try {
        const raw = localStorage.getItem(legacyKey);
        if (raw) { const parsed = JSON.parse(raw); memCache.set(key, parsed); return parsed; }
      } catch (_) {}
    }
    return null;
  }

  function putCached(key, value) {
    memCache.set(key, value);
    pendingWrites.set(key, value);
  }

  async function flushCacheBatch() {
    if (!pendingWrites.size) return { count: 0, ms: 0 };
    const t0 = performance.now();
    const entries = [...pendingWrites.entries()];
    pendingWrites.clear();
    const db = await openIdb();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          const store = tx.objectStore(IDB_STORE);
          for (const [k, v] of entries) store.put({ k, v, t: Date.now() });
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
          tx.onabort = () => resolve();
        } catch (_) { resolve(); }
      });
    }
    return { count: entries.length, ms: Math.round(performance.now() - t0) };
  }

  // ===== Pool de Workers & Troca Segura em 7 Passos =====
  let workerPool = { specId: null, workers: [], optsList: [], initMs: 0, initCount: 0 };
  let switchLock = false;

  function waitForToken(worker, token, timeoutMs) {
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; resolve(false); } }, timeoutMs || 5000);
      const prev = worker.onmessage;
      worker.onmessage = (ev) => {
        const data = ev && ev.data;
        if (typeof data === 'string' && data.includes(token) && !done) {
          done = true;
          clearTimeout(timer);
          worker.onmessage = prev;
          resolve(true);
        }
      };
    });
  }

  function createNativeAdapter() {
    const adapter = {
      onmessage: null,
      onerror: null,
      postMessage(cmd) {
        try { window.AndroidStockfishNative.sendCommand(String(cmd)); }
        catch (e) { if (typeof adapter.onerror === 'function') adapter.onerror(e); }
      },
      terminate() {
        try { window.AndroidStockfishNative.stop?.(); } catch (_) {}
      }
    };
    window.__onNativeStockfishOutput = (line) => {
      if (typeof adapter.onmessage === 'function') adapter.onmessage({ data: line });
    };
    return adapter;
  }

  function createWorkerForSpec(spec, legacyFactory) {
    if (spec.id === 'native-arm64') return createNativeAdapter();
    if (spec.js) return new Worker(spec.js);
    if (typeof legacyFactory === 'function') return legacyFactory();
    throw new Error('Nenhum motor Stockfish disponível offline.');
  }

  async function configureSingleWorker(worker, state, opts) {
    if (!worker || !opts) return;
    let changed = false;
    if (opts.hashMb && state.hashMb !== opts.hashMb) {
      worker.postMessage('setoption name Hash value ' + opts.hashMb);
      state.hashMb = opts.hashMb;
      changed = true;
    }
    if (opts.threads && opts.threads > 1 && state.threads !== opts.threads) {
      worker.postMessage('setoption name Threads value ' + opts.threads);
      state.threads = opts.threads;
      changed = true;
    }
    if (opts.multiPv && state.multiPv !== opts.multiPv) {
      worker.postMessage('setoption name MultiPV value ' + opts.multiPv);
      state.multiPv = opts.multiPv;
      changed = true;
    }
    if (changed) {
      const p = waitForToken(worker, 'readyok', 4000);
      worker.postMessage('isready');
      await p;
    }
  }

  function stopAllWorkers() {
    for (const w of workerPool.workers) {
      try { w.postMessage('stop'); } catch (_) {}
    }
  }

  function disposePool() {
    for (const w of workerPool.workers) {
      try { w.terminate(); } catch (_) {}
    }
    workerPool = { specId: null, workers: [], optsList: [], initMs: 0, initCount: 0 };
  }

  async function getWorkerPool(desiredSize, spec, opts, legacyFactory) {
    const size = Math.max(1, Math.min(spec.maxInstances || 4, desiredSize || 1));
    if (workerPool.specId !== spec.id) {
      disposePool();
      workerPool.specId = spec.id;
    }
    let created = 0;
    const t0 = performance.now();
    const tasks = [];
    while (workerPool.workers.length + tasks.length < size) {
      created++;
      tasks.push((async () => {
        const w = createWorkerForSpec(spec, legacyFactory);
        const p = waitForToken(w, 'uciok', 5000);
        w.postMessage('uci');
        const ok = await p;
        if (!ok) {
          try { w.terminate(); } catch (_) {}
          throw new Error('Motor ' + spec.id + ' não respondeu uciok em 5s');
        }
        const st = {};
        await configureSingleWorker(w, st, opts);
        return { w, st };
      })());
    }
    if (tasks.length) {
      const added = await Promise.all(tasks);
      for (const a of added) { workerPool.workers.push(a.w); workerPool.optsList.push(a.st); }
      workerPool.initCount += created;
    }
    const active = workerPool.workers.slice(0, size);
    const activeOpts = workerPool.optsList.slice(0, size);
    await Promise.all(active.map((w, i) => configureSingleWorker(w, activeOpts[i], opts)));
    return {
      workers: active,
      size: active.length,
      initMs: created > 0 ? Math.round(performance.now() - t0) : 0,
      created,
      reused: created === 0
    };
  }

  // Troca segura em 7 passos com fallback automático para Stockfish 17.1 Lite
  async function switchEngine(purpose, nextEngineId, legacyFactory) {
    if (switchLock) return { ok: false, reason: 'Troca de motor já em andamento' };
    switchLock = true;
    try {
      // 1-3: cancela buscas pendentes, envia UCI stop e aguarda breve drenagem
      if (typeof Review !== 'undefined' && typeof Review.cancel === 'function') Review.cancel();
      stopAllWorkers();
      await new Promise(r => setTimeout(r, 80));
      // 4: encerra workers anteriores
      disposePool();
      ResourceManager.release(purpose);

      if (nextEngineId === 'none') {
        saveSettings(purpose === 'analysis' ? { analysisEngine: 'none' } : { reviewEngine: 'none' });
        return { ok: true, engineId: 'none', fallback: null };
      }

      // 5-6: resolve compatibilidade, carrega e valida uciok/readyok
      const spec = await resolveUsableSpec(nextEngineId);
      const settings = loadSettings();
      const caps = detectCapabilities();
      const factory = legacyFactory || (typeof Review !== 'undefined' ? Review.makeWorkerLegacy : null);
      if (spec.id === 'sf17.1-lite-st' && typeof Review !== 'undefined' && !window.ReviewEngine) {
        await Review.load();
      }
      await getWorkerPool(1, spec, {
        hashMb: ResourceManager.computeHashMb(PROFILES[settings.reviewQuality], settings, caps),
        threads: ResourceManager.computeThreads(spec, settings, caps),
        multiPv: 1
      }, factory);

      const usedFallback = spec.id !== nextEngineId;
      saveSettings(purpose === 'analysis' ? { analysisEngine: spec.id } : { reviewEngine: spec.id });
      return {
        ok: !usedFallback,
        engineId: spec.id,
        fallback: usedFallback ? spec.id : null,
        reason: spec.fallbackReason || null
      };
    } catch (e) {
      // 7: fallback automático seguro para Stockfish 17.1 Lite
      disposePool();
      saveSettings(purpose === 'analysis' ? { analysisEngine: 'sf17.1-lite-st' } : { reviewEngine: 'sf17.1-lite-st' });
      return {
        ok: false,
        engineId: 'sf17.1-lite-st',
        fallback: 'sf17.1-lite-st',
        reason: (e && e.message) || 'Falha ao inicializar motor selecionado'
      };
    } finally {
      switchLock = false;
    }
  }

  // ===== Execução UCI com watchdog e medição real go -> bestmove =====
  function runUciSearch(worker, positionCmd, opts) {
    const depth = Number(opts.depth) || 9;
    const movetimeMs = Number(opts.movetimeMs) || 80;
    const turn = opts.turn || 'w';
    const multiPv = Number(opts.multiPv) || 1;
    const isShort = movetimeMs <= 150;
    const softSlack = isShort ? 80 : 250;
    const hardSlack = isShort ? 600 : 1200;

    return new Promise((resolve, reject) => {
      const lines = {};
      let lastNps = 0, maxDepth = 0, settled = false, stopSent = false, goSentAt = 0;
      const finish = (err, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(softTimer);
        clearTimeout(hardTimer);
        if (opts.onAbort) opts.onAbort(null);
        if (err) reject(err); else resolve(value);
      };
      const softTimer = setTimeout(() => {
        if (!settled && !stopSent) { stopSent = true; try { worker.postMessage('stop'); } catch (_) {} }
      }, movetimeMs + softSlack);
      const hardTimer = setTimeout(() => {
        const elapsed = Math.round(performance.now() - goSentAt);
        if (lines[1]) finish(null, { ...lines[1], second: lines[2] || null, third: lines[3] || null, nps: lastNps, depth: maxDepth, elapsedMs: elapsed, budgetMs: movetimeMs, overBudget: elapsed > movetimeMs + 40, timedOut: true });
        else finish(Error('Timeout do motor após ' + elapsed + 'ms'));
      }, movetimeMs + hardSlack);
      if (opts.onAbort) opts.onAbort(() => { try { worker.postMessage('stop'); } catch (_) {} finish(Error('Análise interrompida')); });
      worker.onerror = (e) => finish(Error((e && e.message) || 'Falha no motor'));
      worker.onmessage = ({ data }) => {
        if (typeof data !== 'string') return;
        if (data.startsWith('info ')) {
          if (data.includes('lowerbound') || data.includes('upperbound') || !data.includes(' pv ')) return;
          const dm = data.match(/\bdepth (\d+)/);
          if (dm && Number(dm[1]) > maxDepth) maxDepth = Number(dm[1]);
          const nm = data.match(/\bnps (\d+)/);
          if (nm) lastNps = Number(nm[1]);
          const match = data.match(/score (cp|mate) (-?[0-9]+).*? pv (.+)$/);
          if (match) {
            const rank = multiPv > 1 ? Number((data.match(/multipv ([0-9]+)/) || [])[1] || 1) : 1;
            const value = Number(match[2]) * (turn === 'w' ? 1 : -1);
            const mate = match[1] === 'mate' ? value : null;
            lines[rank] = { cp: mate === null ? value : Math.sign(value) * 10000, mate, pv: match[3].trim().split(' ').filter(Boolean) };
          }
        } else if (data.startsWith('bestmove')) {
          const elapsed = Math.round(performance.now() - goSentAt);
          if (!lines[1]) {
            const bm = (data.match(/^bestmove\s+([a-h][1-8][a-h][1-8][qrbn]?)/) || [])[1];
            if (bm) lines[1] = { cp: 0, mate: null, pv: [bm] };
            else return finish(Error('Motor não retornou avaliação'));
          }
          finish(null, { ...lines[1], second: lines[2] || null, third: lines[3] || null, nps: lastNps, depth: maxDepth, elapsedMs: elapsed, budgetMs: movetimeMs, overBudget: elapsed > movetimeMs + 40, timedOut: stopSent });
        }
      };
      worker.postMessage(positionCmd);
      goSentAt = performance.now();
      worker.postMessage('go depth ' + depth + ' movetime ' + movetimeMs);
    });
  }

  // ===== Telemetria =====
  let lastMetrics = null;
  function createMetrics(spec, cfg, totalPlies) {
    const m = {
      timestamp: new Date().toISOString(),
      engineId: spec.id,
      engineLabel: spec.label,
      version: spec.version,
      nnue: spec.nnue || 'lite',
      fallbackReason: spec.fallbackReason || null,
      poolSize: cfg.poolSize || 1,
      threadsPerWorker: cfg.threads || 1,
      hashMb: cfg.hashMb,
      profile: cfg.id,
      totalPlies,
      positionsExpected: totalPlies + 1,
      initMs: 0,
      workerInits: 0,
      workerReused: false,
      goCount: 0,
      stage1Searches: 0,
      stage2Searches: 0,
      uniquePositions: 0,
      repeatedPositions: 0,
      eliminatedSearches: 0,
      cacheHits: 0,
      cacheMisses: 0,
      cacheHitRate: 0,
      avgGoToBestmoveMs: 0,
      maxGoToBestmoveMs: 0,
      overBudgetCount: 0,
      overBudgetSamples: [],
      lastNps: 0,
      maxDepthReached: 0,
      processMs: 0,
      renderMs: 0,
      persistMs: 0,
      stage1Ms: 0,
      stage2Ms: 0,
      totalMs: 0,
      _sumSearchMs: 0
    };
    lastMetrics = m;
    return m;
  }

  function recordSearch(metrics, res, stage) {
    if (!metrics || !res) return;
    metrics.goCount++;
    if (stage === 1) metrics.stage1Searches++;
    if (stage === 2) metrics.stage2Searches++;
    const ms = Number(res.elapsedMs) || 0;
    metrics._sumSearchMs += ms;
    if (ms > metrics.maxGoToBestmoveMs) metrics.maxGoToBestmoveMs = ms;
    if (res.overBudget) {
      metrics.overBudgetCount++;
      if (metrics.overBudgetSamples.length < 10) {
        metrics.overBudgetSamples.push({ stage, elapsedMs: ms, budgetMs: res.budgetMs, depth: res.depth, timedOut: !!res.timedOut });
      }
    }
    if (res.nps > 0) metrics.lastNps = res.nps;
    if (res.depth > metrics.maxDepthReached) metrics.maxDepthReached = res.depth;
    metrics.avgGoToBestmoveMs = metrics.goCount ? Math.round(metrics._sumSearchMs / metrics.goCount) : 0;
  }

  function finalizeMetrics(metrics) {
    if (!metrics) return null;
    const totalLookups = metrics.cacheHits + metrics.cacheMisses;
    metrics.cacheHitRate = totalLookups ? Number((metrics.cacheHits / totalLookups).toFixed(3)) : 0;
    metrics.processMs = Math.max(0, metrics.totalMs - metrics.renderMs - metrics.persistMs);
    lastMetrics = metrics;
    if (typeof window !== 'undefined') window.ReviewMetrics = metrics;
    return metrics;
  }

  async function selectEngine(purpose) {
    const settings = loadSettings();
    const wanted = purpose === 'analysis' ? settings.analysisEngine : settings.reviewEngine;
    return resolveUsableSpec(wanted);
  }

  function getProfileConfig(profileName, engineSpec) {
    const settings = loadSettings();
    const profile = PROFILES[profileName || settings.reviewQuality] || PROFILES.rapido;
    const caps = detectCapabilities();
    return {
      ...profile,
      poolSize: ResourceManager.computePoolSize(engineSpec, settings, caps),
      threads: ResourceManager.computeThreads(engineSpec, settings, caps),
      hashMb: ResourceManager.computeHashMb(profile, settings, caps),
      caps
    };
  }

  // Benchmark opcional comparando motores compatíveis instalados (salva por dispositivo e versão)
  async function runBenchmark(opts = {}) {
    const catalog = await inspectCatalog();
    const usable = catalog.filter(e => e.compatible && (e.status === 'embedded' || e.status === 'installed'));
    const fens = opts.fens || [
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
      'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 b - - 0 6',
      'r2q1rk1/ppp2ppp/2npbn2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 2 7'
    ];
    const depth = Number(opts.depth) || 10;
    const movetimeMs = Number(opts.movetimeMs) || 300;
    const caps = detectCapabilities();
    const factory = typeof Review !== 'undefined' ? Review.makeWorkerLegacy : null;
    if (typeof Review !== 'undefined' && !window.ReviewEngine) await Review.load();

    const results = [];
    for (const spec of usable) {
      let initMs = 0, elapsedMs = 0, lastNps = 0, maxDepth = 0, failures = 0;
      try {
        const pInfo = await getWorkerPool(1, spec, { hashMb: 16, multiPv: 1 }, factory);
        initMs = pInfo.initMs;
        const w = pInfo.workers[0];
        const t0 = performance.now();
        for (const fen of fens) {
          try {
            const res = await runUciSearch(w, 'position fen ' + fen, { depth, movetimeMs, turn: fen.split(' ')[1] || 'w', multiPv: 1 });
            if (res.nps > 0) lastNps = res.nps;
            if (res.depth > maxDepth) maxDepth = res.depth;
            if (res.timedOut) failures++;
          } catch (_) { failures++; }
        }
        elapsedMs = Math.round(performance.now() - t0);
      } catch (_) { failures = fens.length; }
      results.push({
        engineId: spec.id,
        label: spec.label,
        version: spec.version,
        initMs,
        elapsedMs,
        avgPerPosMs: Math.round(elapsedMs / fens.length),
        nps: lastNps,
        maxDepth,
        failures,
        memMb: (performance.memory && performance.memory.usedJSHeapSize) ? Math.round(performance.memory.usedJSHeapSize / (1024 * 1024)) : null,
        thermalStatus: caps.thermalStatus
      });
    }
    const record = { timestamp: new Date().toISOString(), device: navigator.userAgent.match(/\(([^)]+)\)/)?.[1] || 'desconhecido', caps, depth, movetimeMs, results };
    saveBenchmarkRecord(record);
    return record;
  }

  window.StockfishManager = {
    ENGINE_SPECS,
    PROFILES,
    DEFAULT_SETTINGS,
    ResourceManager,
    detectCapabilities,
    loadSettings,
    saveSettings,
    loadBenchmarks,
    inspectCatalog,
    resolveUsableSpec,
    selectEngine,
    getProfileConfig,
    switchEngine,
    cacheKey,
    preloadCacheKeys,
    getCached,
    putCached,
    flushCacheBatch,
    getWorkerPool,
    stopAllWorkers,
    disposePool,
    runUciSearch,
    createMetrics,
    recordSearch,
    finalizeMetrics,
    getLastMetrics: () => lastMetrics,
    runBenchmark
  };
})();
