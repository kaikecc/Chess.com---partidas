# Benchmarks e Relatório QA — Minhas Partidas

Somente medições **reais** coletadas no dispositivo de referência e na pipeline `qa/`. Nenhum número estimado foi incluído.

## 1. Motorola Edge 40 — Revisão real (`2026-12-28T16:07:46.507Z`)

- **Dispositivo:** `motorola edge 40`, Android 15 (API 35), `8` núcleos, `8 GB` RAM
- **WebView:** `Chrome 161.0.8219.7`
- **Capacidades:** `hasSAB: false`, `crossOriginIsolated: false`, `canUseMultiThread: false`, `hasNativeARM64: false`
- **Motor:** `sf17.1-lite-st` (`Stockfish 17.1 Lite (embutido)`, fallback por ausência de `sf19-lite-st` em `engines/stockfish-19.0.2/`)
- **Condição:** partida de **55 meios-lances**, `poolSize: 4`, `threadsPerWorker: 1`, `hashMb: 16`, perfil `rapido`

| Métrica | Valor |
| :--- | ---: |
| `initMs` (4 workers) | `1788 ms` |
| `workerReused` | `false` |
| `goCount` (`stage1` / `stage2`) | `89` (`55` / `34`) |
| `uniquePositions` | `56` |
| `cacheHits` / `cacheMisses` | `0` / `89` |
| `avgGoToBestmoveMs` | `68 ms` |
| `maxGoToBestmoveMs` | `410 ms` |
| `overBudgetCount` (estágio 2, budget `320 ms`) | `2` (`410 ms` e `372 ms`) |
| `lastNps` | `451544` |
| `maxDepthReached` | `12` |
| `stage1Ms` | `295 ms` |
| `stage2Ms` | `3468 ms` |
| `processMs` | `3728 ms` |
| `renderMs` (pré-otimização `refDone % 12`) | `2079 ms` |
| `persistMs` | `108 ms` |
| `totalMs` | `5915 ms` |

## 2. Validação QA local (`qa/reports/2026-12-29_10-55-29`)

- **Build Gradle (`assembleDebug`):** `PASS`
- **Totais:** `PASS=10`, `FAIL=0`, `BLOCKED=3`, `NOT RUN=0`, `N/A=0`
- **APK (`android-app/MinhasPartidas.apk`):** `14.479.459` bytes, `426` entradas, **18 assets web**, **12 PNGs de peças**, **0 arquivos comprimidos** entre `.js`/`.png`.
- **Bloqueios registrados:**
  - `INT-05`: pasta `engines/stockfish-19.0.2/` vazia (fallback automático esperado para Stockfish 17.1 Lite).
  - `UNIT-JS-01`: Node.js ausente no `PATH`.
  - `EMU-01`: nenhum AVD encontrado para execução automatizada no emulador.
