# ♞ Minhas Partidas

> **Android API 24–35** · **Kotlin + WebView Offline** · **Stockfish 17.1 Lite (embutido)** · **Licença GPL-3.0** · **QA Estático: 10 PASS | 0 FAIL**

Aplicativo **Android** (`com.kaikecc.chesspartidas`) e **web offline** para consultar, reproduzir, revisar e analisar partidas de xadrez do **Chess.com** diretamente no dispositivo — sem depender de servidor próprio e com suporte offline completo.

## Índice

- [Apresentação](#apresentação)
- [Objetivos e diferenciais](#objetivos-e-diferenciais)
- [Demonstração visual](#demonstração-visual)
- [Funcionalidades implementadas](#funcionalidades-implementadas)
- [Manual de utilização](#manual-de-utilização)
- [Arquitetura do sistema](#arquitetura-do-sistema)
- [Motores enxadrísticos e desempenho](#motores-enxadrísticos-e-desempenho)
- [Algoritmos de análise e classificação](#algoritmos-de-análise-e-classificação)
- [Tecnologias utilizadas](#tecnologias-utilizadas)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Instalação e configuração](#instalação-e-configuração)
- [Compilação do APK](#compilação-do-apk)
- [Testes e benchmarks](#testes-e-benchmarks)
- [Limitações conhecidas](#limitações-conhecidas)
- [Roadmap](#roadmap)
- [Licenças e referências](#licenças-e-referências)

## Apresentação

**Minhas Partidas** reúne, em uma interface escura inspirada em ferramentas modernas de análise (`#211F1D` / `#302E2B` / `#81B64C` / `#1BACA6`), a biblioteca pessoal de partidas do Chess.com, reprodução lance a lance, revisão local com Stockfish via WebAssembly/Web Workers, análise interativa em tempo real com árvore de variantes, balanço de movimento em 2D/3D, gestão de tempo e estatísticas consolidadas.

O aplicativo roda em **Android WebView** servindo todos os arquivos locais via `WebViewAssetLoader` (`appassets.androidplatform.net`), o que viabiliza `Web Worker`, `WASM`, `IndexedDB` e `localStorage` totalmente offline.

## Objetivos e diferenciais

- **Offline por padrão:** tabuleiro, peças (`pecas-neo/`), `chess.js`, Stockfish 17.1 Lite (`revisao-dados.js`), caches e variantes funcionam sem internet. Rede é usada apenas para baixar partidas novas da API pública do Chess.com e avatares.
- **Revisão progressiva em estágios:** reduz tempo de espera no celular com avaliação preliminar em paralelo seguida de refinamento seletivo das posições críticas.
- **Análise interativa sem destruir o PGN:** explore alternativas livremente com avaliação ao vivo, MultiPV e árvore de variantes independente da partida original.
- **Segurança e transparência:** o gerenciador de engines não apresenta motores ausentes ou incompatíveis como funcionais e executa fallback automático para o Stockfish 17.1 Lite embutido.
- **Otimizado para Android:** `noCompress` para `.wasm`, `.js`, `.json` e `.png`; suspensão de loops 3D e do motor em segundo plano; controle de concorrência entre revisão e análise.

## Demonstração visual

Todas as capturas abaixo são reais, registradas no aplicativo **Minhas Partidas** rodando no **Android** (`com.kaikecc.chesspartidas`), organizadas em `docs/screenshots/`:

### 1. Tela principal e revisão concluída (`Ver revisão`)

<p align="center">
  <img src="docs/screenshots/partidas/01-tela-principal-ver-revisao.png" alt="Tela principal com partida revisada e botão Ver revisão" width="280">
</p>

- **Cabeçalho:** campo do usuário (`kaikecc`), botão verde **Baixar partidas** e botão **Engine** (canto superior direito).
- **Seletor rápido:** exibe a partida atual (`vs Richie0824 · Vitória`, `29/12 20:16 · Blitz (1/1445)`) com setas `‹` e `›`.
- **Tabuleiro e barra de avaliação:** avaliação `+0.4`, seta verde indicando o melhor lance (`e4`), relógios (`3:00`), botão `⇅ Inverter`, controles de reprodução (`|◀`, `◀`, `▶ Reproduzir`, `▶`, `▶|`) e slider (`0 / 39`).
- **Ação principal:** botão **Ver revisão** em verde (`#81B64C`) sinalizando partida já analisada (enquanto partidas não analisadas exibem **Revisão de partida** em teal `#1BACA6`, ficando cinza imediatamente ao clicar).
- **Expansor inferior:** seção recolhida **Balanço de movimento & 3D**.

### 2. Análise Interativa em tempo real e MultiPV

<p align="center">
  <img src="docs/screenshots/analise-interativa/01-analise-interativa-multipv.png" alt="Modo Análise Interativa com painel MultiPV ao vivo" width="280">
</p>

- **Badge e barra de controles:** indicador **Análise Interativa** (teal), botão **Análise Interativa**, **⚡ Engine**, **≡ Linhas** e **Retornar à partida**.
- **Seta de sugestão:** seta teal indicando o melhor movimento calculado ao vivo (`e4`) e barra de avaliação atualizada (`+0.36`).
- **Painel MultiPV:** mostra motor ativo (`Stockfish 17.1 Lite (ST)`), métricas da busca (`d12 · 362k nps · 198ms`) e a linha recomendada em notação SAN (`+0.36 MELHOR e4 e6 d4 d5 Nc3 Bb4 e5 c5`).

### 3. Revisão da partida — Resumo e tabela de Classificação

<p align="center">
  <img src="docs/screenshots/revisao/01-resumo-classificacao.png" alt="Aba Lances - Resumo e tabela de classificação com ícones alinhados" width="280">
</p>

- **Alternador de modo:** `Resumo` e `Lista de lances`, além do ícone de engrenagem (`⚙`) para opções da revisão.
- **Comparativo dos jogadores:** avatares, ratings (`kaikecc 571` vs `Richie0824 548`), área de precisão estimada e botão **Iniciar revisão**.
- **Tabela de Classificação:** exibe as 11 categorias oficiais (`Brilhante`, `Ótimo`, `Complicado`, `Melhor`, `Excelente`, `Bom`, `Livro`, `Imprecisão`, `Erro`, `Oportunidade perdida`, `Erro grave`) com **todos os ícones SVG alinhados em uma única coluna vertical**.

### 4. Aba Lances — Filtros, Mate no registro e sequência de jogadas

<p align="center">
  <img src="docs/screenshots/lances/01-filtros-e-mate-no-registro.png" alt="Filtros de lances e aviso Mate no registro" width="270">
  <img src="docs/screenshots/lances/02-lista-de-lances.png" alt="Lista completa de lances da partida" width="270">
</p>

- **Esquerda (`01-filtros-e-mate-no-registro.png`):** filtros por jogador (`Todos`, `Meus`, `Adversário`), seletor `Todas as classificações`, botão `Limpar`, resumo da partida (`Vitória · Xeque-mate`) e indicador **Mate no registro** (`faltam 39 lances individuais`).
- **Direita (`02-lista-de-lances.png`):** lista numerada dos lances em duas colunas (`1. e4 e5` até `14. Rxe4 O-O`), permitindo tocar em qualquer jogada para saltar no tabuleiro.

### 5. Balanço de movimento 3D e gráfico de avaliação Stockfish

<p align="center">
  <img src="docs/screenshots/balanco-3d/01-balanco-3d-e-grafico.png" alt="Balanço de movimento 3D e gráfico de avaliação Stockfish por lance" width="280">
</p>

- **Indicadores:** `Vantagem material` (`0 Equilibrado`) e `Pressão posicional` (`Brancas com vantagem`), com botão de pausa/play da animação no canto superior direito.
- **Superfície 3D (Three.js):** mapa de influência das brancas (azul) e pretas (vermelho), com suporte a arraste para girar, pinça para ampliar e botão **Restaurar**.
- **Avaliação Stockfish por lance:** gráfico logo abaixo com marcadores coloridos nos lances críticos (verde, amarelo, laranja e vermelho).

### 6. Gestão de tempo — Tempo por lance e Eficiência de decisão

<p align="center">
  <img src="docs/screenshots/gestao-tempo/01-tempo-por-lance.png" alt="Gráfico de tempo por lance com mediana e lances demorados" width="270">
  <img src="docs/screenshots/gestao-tempo/02-eficiencia.png" alt="Gráfico de eficiência de decisão por quadrantes" width="270">
</p>

- **Tempo por lance (`01-tempo-por-lance.png`):** barras coloridas por classificação, linha tracejada da mediana (`3.5s`), borda amarela para lances demorados (`≥ 8.8s`), resumo estatístico (`Média`, `Mediana`, `Maior tempo`, `Desvio-padrão`, `Percentil 90`, `Lances demorados`), tempo por fase (`Abertura`, `Meio-jogo`, `Final`) e lista de prioritários.
- **Eficiência (`02-eficiencia.png`):** gráfico de dispersão em 4 quadrantes (`Eficiente`, `Reflexão boa`, `Precipitação?`, `Demora + erro`) relacionando tempo gasto e perda de avaliação.

### 7. Gestão de tempo — Evolução do relógio e filtros por jogador

<p align="center">
  <img src="docs/screenshots/gestao-tempo/03-relogio-ambos.png" alt="Evolução do relógio de ambos os jogadores" width="240">
  <img src="docs/screenshots/gestao-tempo/04-relogio-meus-lances.png" alt="Evolução do relógio - Meus lances" width="240">
  <img src="docs/screenshots/gestao-tempo/05-relogio-adversario.png" alt="Evolução do relógio - Adversário" width="240">
</p>

- Alternância rápida entre **Ambos**, **Meus lances** e **Adversário**, destacando a faixa vermelha de pressão de tempo (`≤ 27s`) e os tempos médios específicos do filtro selecionado.

### 8. Gestão de tempo — Prioritários para revisão

<p align="center">
  <img src="docs/screenshots/gestao-tempo/06-prioritarios-revisao.png" alt="Lista de lances prioritários para revisão com classificação e tempo" width="280">
</p>

- Lista ordenada por prioridade combinando lance, classificação colorida (`Erro grave`, `Erro`, `Excelente`, `Imprecisão`, `Melhor`, `Bom`) e tempo gasto em cada jogada.

### 9. Estatísticas Avançadas, Jogadas Brilhantes e Faixa de lances

<p align="center">
  <img src="docs/screenshots/estatisticas/01-estatisticas-avancadas-brilhantes.png" alt="Estatísticas avançadas e Jogadas Brilhantes" width="270">
  <img src="docs/screenshots/estatisticas/02-faixa-de-lances.png" alt="Detalhamento de vitórias e derrotas por faixa de lances" width="270">
</p>

- **Estatísticas Avançadas (`01-estatisticas-avancadas-brilhantes.png`):** filtros de ritmo e período, fila de análise em lote (`26 / 1445 analisadas`), abas temáticas (`Finais`, `Por cor`, `Tempo`, `Lances`, `Jogadas Brilhantes`) e filtros por tipo de sacrifício/subpromoção.
- **Faixa de lances (`02-faixa-de-lances.png`):** ranking de lances em que mais venceu/perdeu e distribuição de vitórias, empates e derrotas por duração da partida (`1–10` até `81+ lances`).

## Funcionalidades implementadas

| Funcionalidade | Módulo principal | Status | Resumo |
| :--- | :--- | :--- | :--- |
| Tela principal e última partida | `Visualizar partidas.html`, `redesign.js` | Implementada | Seletor rápido de partida, cabeçalho com botão `Engine`, placa de jogadores e barra de avaliação. |
| Download e sincronização Chess.com | `atualizar.js` | Implementada | Busca arquivos mensais na API pública do Chess.com (usuário referência: `kaikecc`) ou importa JSON local. |
| Biblioteca, busca e filtros | `Visualizar partidas.html`, `redesign.js` | Implementada | Busca textual e filtros por cor, resultado, modalidade (`bullet`/`blitz`/`rapid`/`daily`) e período. |
| Tabuleiro 2D e navegação | `Visualizar partidas.html`, `pecas-neo/` | Implementada | Peças PNG offline, fallback Unicode, inverter lado, início/anterior/play/próximo/fim e slider. |
| Peças capturadas e vantagem material | `redesign.js`, `interactive-analysis.js` | Implementada | Atualização dinâmica tanto na reprodução quanto na análise interativa. |
| Barra vertical de avaliação | `revisao-integracao.js`, `redesign.js` | Implementada | Escala em centipawns/mate, contraste adaptativo (`score-light-bg`/`score-dark-bg`) e inversão com o tabuleiro. |
| Revisão completa da partida | `revisao-integracao.js`, `stockfish-manager.js` | Implementada | Botão `Revisão de partida` (teal `#1BACA6`, fica cinza imediatamente ao clicar) / `Ver revisão` (verde `#81B64C`). |
| Classificação de lances (11 tipos) | `game-review-engine.js` | Implementada | Ícones SVG vetoriais alinhados na tabela comparativa, precisão estimada e explicação curta. |
| Filtros e lista de lances | `redesign.js` | Implementada | Escopo (`Todos`/`Meus`/`Adversário`), filtro por classificação e navegação focada pelos lances filtrados. |
| Análise interativa em tempo real | `interactive-analysis.js` | Implementada | Movimentação livre (brancas/pretas), roque, en passant, promoção, xeque/mate/empate e seta do melhor lance. |
| Linhas de continuação (MultiPV) | `interactive-analysis.js` | Implementada | Painel compacto abaixo do tabuleiro em SAN, avaliação, tag `Melhor` e profundidade (`MultiPV 1` padrão). |
| Árvore de variantes (`VariationTree`) | `interactive-analysis.js` | Implementada | Múltiplas ramificações independentes do PGN, desfazer, excluir variante e persistência em `localStorage`. |
| Balanço de movimento e gráfico 3D | `balanco.js`, `balanco-3d.js`, `pecas-3d.js`, `three.min.js` | Implementada | Visualização sob demanda (`<details>`) com suspensão automática de `requestAnimationFrame` quando oculta. |
| Gestão de tempo por lance | `gestao-tempo.js` | Implementada | Leitura de `%clk`/`%emt` no PGN, eficiência de decisão, evolução do relógio e filtros por jogador. |
| Estatísticas | `estatisticas.js` | Implementada | Resumo agregado de desempenho e atalhos para abrir partidas/recordes no tabuleiro. |
| Gerenciador de Engines | `stockfish-manager.js`, `engine-settings.js` | Implementada | Modal compacto no cabeçalho (`Engine`), catálogo real de compatibilidade, troca segura em 7 passos e benchmark. |
| Navegação responsiva (M3) | `tabs.js`, `visual.css` | Implementada | Abas superiores no desktop (`Tabuleiro & Análise`, `Estatísticas`) e barra inferior no mobile (`Partidas`, `Lances`, `Biblioteca`, `Estatísticas`). |
| Pipeline QA automatizada | `qa/` | Implementada | Diagnóstico, testes estáticos/contratuais, inspeção de APK, build Gradle, runner ADB e relatórios HTML/JSON/MD/CSV. |
| Coach IA | — | **Não implementado** | Apenas planejado no roadmap futuro. |

## Manual de utilização

Consulte o guia detalhado de telas, fluxos, botões, estados (`habilitado`, `desabilitado`, `carregando`, `erro`), gestos e comportamentos automáticos em:

- **[docs/USER_GUIDE.md](docs/USER_GUIDE.md)** — Manual completo do usuário e referência de controles.

## Arquitetura do sistema

```mermaid
flowchart TB
  subgraph Android["Camada Android (Kotlin)"]
    MA["MainActivity.kt<br/>WindowInsets · Back · FileChooser"]
    AL["WebViewAssetLoader<br/>appassets.androidplatform.net"]
  end

  subgraph Web["Camada Web (HTML / CSS / JS)"]
    UI["Visualizar partidas.html<br/>visual.css · tabs.js · redesign.js"]
    REV["revisao-integracao.js<br/>game-review-engine.js"]
    IA["interactive-analysis.js<br/>VariationTree + Live Eval"]
    SM["stockfish-manager.js<br/>ResourceManager + Cache IDB"]
    ES["engine-settings.js<br/>Modal Engine de Xadrez"]
    EXTRA["balanco.js · balanco-3d.js<br/>gestao-tempo.js · estatisticas.js"]
  end

  subgraph Engine["Execução Offline"]
    DATA["revisao-dados.js<br/>chess.js + Stockfish 17.1 Lite"]
    WW["Web Worker (UCI)"]
    STORE["IndexedDB (chess_review_cache_v2)<br/>localStorage (settings · tree)"]
  end

  NET["API pública Chess.com<br/>(apenas Atualizar partidas)"]

  MA --> AL --> UI
  UI --> REV & IA & ES & EXTRA
  REV --> SM
  IA --> SM
  ES --> SM
  SM --> WW --> DATA
  SM <--> STORE
  IA <--> STORE
  UI -.->|"HTTPS"| NET
```

Documentação técnica aprofundada com todos os diagramas Mermaid (download, pipeline de revisão, protocolo UCI, análise interativa, cache e gestão de recursos) em **[docs/architecture/overview.md](docs/architecture/overview.md)**.

## Motores enxadrísticos e desempenho

| Motor | Versão | Arquitetura | Tamanho | Compatibilidade (Edge 40 / WebView) | Workers / Threads | Offline | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Stockfish 17.1 Lite (ST)** | `17.1` | WASM (embutido em `revisao-dados.js`) | ~2 MB | **Compatível (padrão)** | 1–4 Workers / 1 thread | Sim | **Implementado e ativo** |
| **Stockfish 19 Lite (ST)** | `19.0.2` | WASM single-threaded | ~1,9 MB | Compatível se binários forem instalados | 1–4 Workers / 1 thread | Sim (quando presente) | Opcional (`engines/stockfish-19.0.2/` vazia) |
| **Stockfish 19 Full (ST)** | `19.0.2` | WASM single-threaded | ~99 MB | Pesado (1 instância recomendada) | 1 Worker / 1 thread | Sim (quando presente) | Opcional (ausente) |
| **Stockfish 19 Lite / Full (MT)** | `19.0.2` | WASM multi-threaded | ~1,7 / ~99 MB | **Incompatível** (`hasSAB=false`, `crossOriginIsolated=false`) | Requer SharedArrayBuffer | — | Indisponível no WebView atual |
| **Stockfish Native ARM64** | N/D | Binário nativo Android | N/D | Não implementado (NDK ausente) | — | — | Planejado |
| **Torch 4 Lite / Torch 4 / Torch Human** | N/D | Proprietário Chess.com | N/D | Indisponível (licença proprietária) | — | — | Não disponível |
| **Engine desligada (`none`)** | — | — | 0 MB | Sempre compatível | 0 | Sim | **Implementado** |

### Benchmark real medido — Motorola Edge 40

Condições: Android 15 (API 35), Android System WebView (`Chrome 161.0.8219.7`), 8 GB RAM, 8 núcleos, `hasSAB: false`, `crossOriginIsolated: false`, partida de **55 meios-lances**, `sf17.1-lite-st`, `poolSize: 4`, `hashMb: 16`, perfil `rapido` (`2026-12-28T16:07:46.507Z`):

| Métrica | Valor real |
| :--- | ---: |
| `initMs` (4 workers) | `1788 ms` |
| `stage1Ms` (55 buscas preliminares) | `295 ms` |
| `stage2Ms` (34 buscas refinamento) | `3468 ms` |
| `processMs` | `3728 ms` |
| `renderMs` (antes do batching `refDone % 12`) | `2079 ms` |
| `persistMs` | `108 ms` |
| `totalMs` | `5915 ms` |
| `avgGoToBestmoveMs` / `maxGoToBestmoveMs` | `68 ms` / `410 ms` |
| `lastNps` / `maxDepthReached` | `451544` / `12` |
| `overBudgetCount` (estágio 2, budget `320 ms`) | `2` (`410 ms` e `372 ms`) |

Mais detalhes em **[docs/benchmarks/motorola-edge-40.md](docs/benchmarks/motorola-edge-40.md)**.

## Algoritmos de análise e classificação

`game-review-engine.js` (`gr-engine-v2.0`) classifica cada lance em **11 categorias** usando perda de expectativa de pontuação (`cp` → probabilidade via sigmoide, `k = 28` na precisão estimada) e diferença entre 1ª e 2ª alternativa (`MultiPV 2`):

| Ordem | Classificação | Símbolo | Cor |
| ---: | :--- | :---: | :---: |
| 1 | Brilhante | `!!` | `#1BACA6` |
| 2 | Ótimo | `!` | `#749BBF` |
| 3 | Complicado | `!?` | `#7959E8` |
| 4 | Melhor | `★` | `#81B64C` |
| 5 | Excelente | `👍` | `#81B64C` |
| 6 | Bom | `✓` | `#96BC78` |
| 7 | Livro | `📖` | `#D5A47D` |
| 8 | Imprecisão | `?!` | `#F0C044` |
| 9 | Erro | `?` | `#FFA459` |
| 10 | Oportunidade perdida | `×` | `#FF7167` |
| 11 | Erro grave | `??` | `#FA412D` |

> Classificações e precisão são aproximações próprias do projeto, não os critérios proprietários do Chess.com.

## Tecnologias utilizadas

- **Android:** Kotlin, AndroidX (`core-ktx:1.15.0`, `appcompat:1.7.0`, `activity-ktx:1.9.3`, `webkit:1.12.1`), `compileSdk/targetSdk 35`, `minSdk 24`, Java/Kotlin 17, Gradle `8.10.2`.
- **Web offline:** HTML5, CSS3 (design system escuro + Material Design 3 responsivo), JavaScript ES2020+.
- **Motores e xadrez:** Stockfish 17.1 Lite WASM (Web Worker, UCI), `chess.js` (`window.ReviewChess`).
- **3D:** Three.js `0.160.1` (`three.min.js`).
- **Persistência:** `IndexedDB` (`chess_review_cache_v2`) e `localStorage`.
- **QA:** Python 3 (`qa/run_validation.py`), PowerShell (`copiar-arquivos.ps1`, `gerar-apk.ps1`), ADB/Emulator.

## Estrutura do repositório

```text
Chess.com---partidas/
├── Visualizar partidas.html   # Interface principal web/WebView
├── visual.css                 # Design system escuro, responsividade e estados
├── redesign.js                # Seletor rápido, CTA de revisão, tabela de classificação e lista filtrada
├── tabs.js                    # Navegação Material Design 3 (desktop/mobile)
├── atualizar.js               # Sincronização via API pública do Chess.com
├── game-review-engine.js      # Motor de classificação (11 tipos) e precisão
├── stockfish-manager.js       # Catálogo, ResourceManager, troca segura em 7 passos e cache IDB
├── engine-settings.js         # Modal Engine de Xadrez e diagnóstico no cabeçalho
├── interactive-analysis.js    # Análise interativa, MultiPV ao vivo e VariationTree
├── revisao-integracao.js      # Integração da revisão, barra de avaliação e setas
├── revisao-background.js      # Gerenciamento de revisão em segundo plano
├── revisao-dados.js           # Pacote offline (chess.js + Stockfish 17.1 Lite)
├── gestao-tempo.js            # Análise de relógio (%clk/%emt) e eficiência de decisão
├── balanco.js / balanco-3d.js # Balanço de movimento 2D/3D (Three.js)
├── pecas-3d.js / three.min.js # Renderização 3D sob demanda
├── estatisticas.js            # Painel de estatísticas
├── pecas-neo/                 # 12 imagens PNG das peças para uso offline
├── engines/stockfish-19.0.2/  # Pasta opcional para binários Stockfish 19
├── android-app/               # Projeto Gradle Android + scripts copiar-arquivos.ps1 / gerar-apk.ps1
├── tests/                     # Teste unitário Node (game-review-engine.test.js)
├── qa/                        # Pipeline permanente de validação e relatórios
├── docs/                      # USER_GUIDE.md, architecture/overview.md, benchmarks/motorola-edge-40.md
└── GEMINI.md                  # Instruções permanentes de manutenção do projeto
```

## Instalação e configuração

### Uso rápido no navegador (offline)
1. Clone ou baixe o repositório.
2. Abra `Visualizar partidas.html` em um navegador moderno (Chrome/Edge).
3. Use **Atualizar partidas** (requer rede) ou **Abrir arquivo JSON** para carregar um arquivo exportado.

### Reconstruir `revisao-dados.js` (opcional)
Com Node.js e npm instalados:

```bash
npm install --ignore-scripts
node build.cjs
```

## Compilação do APK

1. Sempre que editar arquivos na raiz, sincronize para os assets Android:
   ```powershell
   powershell -ExecutionPolicy Bypass -File "android-app\copiar-arquivos.ps1"
   ```
2. Para gerar o APK debug com o JDK 17 e Gradle 8.10.2 portáteis:
   ```powershell
   powershell -ExecutionPolicy Bypass -File "android-app\gerar-apk.ps1"
   ```
   O APK final é gravado em `android-app\MinhasPartidas.apk` (no último build validado: `14.479.459` bytes, `426` entradas, **0 arquivos comprimidos** entre assets `.js`/`.png`).

## Testes e benchmarks

Execução da pipeline permanente em `qa/`:

```powershell
# Diagnóstico do ambiente
python qa/run_validation.py --diagnose-only

# Suíte estática, regressão, inspeção ZIP do APK e relatório
python qa/run_validation.py --regression --report

# Pipeline completa (inclui build Gradle e emulador quando houver AVD)
python qa/run_validation.py --all --no-ide
```

Último relatório real validado (`qa/reports/2026-12-29_10-55-29`): **Build `PASS`**, **10 `PASS`**, **0 `FAIL`**, **3 `BLOCKED`** (`INT-05` Stockfish 19 ausente, `UNIT-JS-01` Node.js ausente no PATH e `EMU-01` nenhum AVD criado).

## Limitações conhecidas

- `SharedArrayBuffer` / `crossOriginIsolated` permanecem `false` no Android System WebView atual, impedindo variantes multi-threaded (`sf19-lite-mt`, `sf19-full-mt`).
- `engines/stockfish-19.0.2/` está vazia — o aplicativo opera com fallback automático para **Stockfish 17.1 Lite**.
- Não há NDK instalado nem motor nativo ARM64 compilado.
- **Coach IA** não está implementado.
- A precisão e as classificações são estimativas próprias e dependem da profundidade alcançada.

## Roadmap

- [ ] Criar AVD `MinhasPartidas_API35` e capturar screenshots reais, imagens anotadas e GIFs para `docs/`.
- [ ] Adicionar binários opcionais do Stockfish 19 Lite (ST) em `engines/stockfish-19.0.2/`.
- [ ] Avaliar implementação de motor nativo ARM64 via Android NDK.
- [ ] Executar `tests/game-review-engine.test.js` em CI com Node.js LTS.
- [ ] Estudar integração futura de Coach IA explicativo em português.

## Licenças e referências

- Projeto: consulte [`LICENSE`](LICENSE) (**GPL-3.0**).
- Three.js: consulte [`THREE-LICENSE`](THREE-LICENSE).
- Stockfish: **GPL-3.0-only**.
- `chess.js`: licença original empacotada via `build.cjs`.
- API pública do Chess.com: utilizada exclusivamente para consulta/download de partidas públicas.
