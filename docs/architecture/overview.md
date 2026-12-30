# Arquitetura Técnica — Minhas Partidas

Documentação fiel à implementação atual em `C:\Users\kaike\Desktop\Chess.com---partidas`.

## 1. Fluxo de download de partidas (Chess.com)

```mermaid
sequenceDiagram
  participant U as Usuário
  participant A as atualizar.js
  participant API as API Pública Chess.com
  participant UI as Biblioteca / Tabuleiro

  U->>A: Clica em "Atualizar partidas"
  A->>API: GET arquivos mensais do usuário (ex.: kaikecc)
  API-->>A: JSON com partidas e PGNs
  A->>UI: Ordena por end_time e atualiza biblioteca
  U->>UI: Seleciona partida (ou importa JSON offline)
```

## 2. Pipeline de revisão progressiva

```mermaid
flowchart LR
  Start["Clique em Revisão de partida"] --> Lock["Trava síncrona + cinza #4A4844"]
  Lock --> Cache{"Hit no cache<br/>IndexedDB / memória?"}
  Cache -- Sim --> Hydrate["Hidrata revisão instantaneamente"]
  Cache -- Não --> S1["Estágio 1: paralelo preliminar<br/>(depth 8–10, MultiPV 1)"]
  S1 --> S2["Estágio 2: refinamento crítico<br/>(depth 12–15, MultiPV 2)"]
  S2 --> Class["GameReviewEngine (11 classificações)"]
  Class --> Persist["Grava lote em chess_review_cache_v2"]
  Persist --> Done["Atualiza UI + botão verde Ver revisão"]
```

## 3. Comunicação UCI com as engines

```mermaid
sequenceDiagram
  participant App as Revisão / Análise
  participant SM as StockfishManager
  participant W as Web Worker (Stockfish WASM)

  App->>SM: Solicita avaliação (FEN / position moves)
  SM->>W: uci
  W-->>SM: uciok
  SM->>W: setoption Hash / Threads / MultiPV + isready
  W-->>SM: readyok
  SM->>W: position ... + go depth D movetime T
  W-->>SM: info depth ... score cp|mate ... pv ...
  W-->>SM: bestmove ...
  SM-->>App: Resultado validado por token
```

## 4. Fluxo da análise interativa em tempo real

```mermaid
flowchart TD
  Click["Toque no tabuleiro / movimento legal"] --> Branch["Atualiza VariationTree (sem tocar no PGN)"]
  Branch --> Visual["Renderiza tabuleiro, material e destaque"]
  Visual --> Cancel["Cancela busca anterior (UCI stop + novo token)"]
  Cancel --> Debounce["Debounce 120 ms"]
  Debounce --> Cache{"Cache em memória?"}
  Cache -- Sim --> Paint["Atualiza barra, seta e painel MultiPV"]
  Cache -- Não --> Eval["Busca inicial 400 ms (1 Worker persistente)"]
  Eval --> Valid{"Token ainda atual?"}
  Valid -- Não --> Drop["Descarta resposta atrasada"]
  Valid -- Sim --> Paint
  Paint --> Deep["Aprofundamento opcional até 1,8 s"]
```

## 5. Cache e persistência

| Camada | Chave / Nome | Conteúdo |
| :--- | :--- | :--- |
| `IndexedDB` | `chess_review_cache_v2` (`positions`) | Avaliações por posição, motor, versão, NNUE e profundidade |
| `localStorage` | `chess_engine_settings_v1` | Configurações de revisão, análise, MultiPV, hash e recursos |
| `localStorage` | `chess_engine_benchmarks_v1` | Histórico local de até 20 benchmarks |
| `localStorage` | `chess_var_tree_v1:<gameId>` | Árvore de variantes salva por partida |
| Memória | `liveCache` (limite 300) | Cache rápido de navegação na análise interativa |

## 6. Gerenciamento de recursos no Android

- `ResourceManager` (`stockfish-manager.js`) detecta `hasSAB`, `crossOriginIsolated`, `cores`, `deviceMemory`, ponte nativa e estado térmico opcional (`window.AndroidResourceMonitor`).
- `MainActivity.kt` usa `WebViewAssetLoader` (domínio virtual `appassets.androidplatform.net`) e aplica `WindowInsets` no container raiz (`#211F1D`).
- Em segundo plano (`visibilitychange`), tanto a análise interativa quanto os loops 3D (`balanco-3d.js`) são pausados.
