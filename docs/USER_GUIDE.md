# Manual do Usuário e Referência de Controles — Minhas Partidas

Este guia detalha todas as telas, botões, estados visuais, gestos e comportamentos automáticos efetivamente implementados no aplicativo **Minhas Partidas** (`com.kaikecc.chesspartidas`).

---

## 1. Navegação entre telas

- **Desktop (> 900 px):** barra superior (`tabs.js`) com **Tabuleiro & Análise** e **Estatísticas**.
- **Mobile / Tablet (≤ 900 px):** barra inferior Material Design 3 com **Partidas**, **Lances**, **Biblioteca** e **Estatísticas**.
- **Botão Voltar (Android):** gerenciado em `MainActivity.kt` via `OnBackPressedCallback`.

---

## 2. Cabeçalho

| ID | Controle | Função | Comportamento esperado |
| :--- | :--- | :--- | :--- |
| `H-1` | **Minhas partidas** | Identificação do app | Título principal no canto superior esquerdo. |
| `H-2` | **Engine** (`#eng-header-btn`) | Configurações de engine | Abre o modal compacto **Engine de Xadrez** (revisão, análise, avançado, catálogo e diagnóstico). |
| `H-3` | **Atualizar partidas** (`header button.upload`) | Download Chess.com | Busca partidas públicas via API (`atualizar.js`); requer internet. |
| `H-4` | **Abrir arquivo JSON** (`#file`) | Importação local | Abre seletor nativo Android (`ACTION_OPEN_DOCUMENT`) ou do navegador para arquivos `.json`. |

---

## 3. Tela Partidas (Tabuleiro principal)

| ID | Controle | Função | Comportamento esperado |
| :--- | :--- | :--- | :--- |
| `P-1` | Seletor rápido (`#rd-open-sheet`, `‹`, `›`) | Trocar partida | `‹`/`›` avançam/retrocedem entre partidas; clique no centro abre o bottom sheet de partidas recentes. |
| `P-2` | **Tabuleiro (`#board`)** | Visualização e toque | Renderiza peças PNG offline (`pecas-neo/`) com fallback Unicode. No modo análise, clique na peça e na casa destino. |
| `P-3` | **Barra vertical de avaliação** | Avaliação da posição | Atualiza em centipawns ou mate (`+M`/`-M`); inverte junto com o tabuleiro e ajusta contraste do texto. |
| `P-4` | **Peças capturadas / vantagem material** | Saldo material | Exibe peças capturadas acima/abaixo do tabuleiro e vantagem numérica (`+N`). |
| `P-5` | `⇅ Inverter` (`#flip`) | Virar tabuleiro | Alterna orientação entre Brancas e Pretas embaixo. |
| `P-6` | `|◀`, `◀`, `▶ Reproduzir`, `▶`, `▶|` | Navegação da partida | Controla o cursor dos lances; `▶ Reproduzir` alterna para `❚❚ Pausar` (900 ms por lance). |
| `P-7` | Slider da linha do tempo (`#seek`) | Salto rápido | Move o tabuleiro diretamente para qualquer meio-lance. |
| `P-8` | **`Revisão de partida` / `Ver revisão`** (`#rd-main-rv-btn`) | Revisão Stockfish | **Teal (`#1BACA6`)** quando não analisada; **Verde (`#81B64C`)** quando já revisada (`Ver revisão`); **Cinza (`#4A4844`)** imediatamente ao clicar com spinner e aviso `"Aguarde, você não precisa clicar novamente."`. |

### Estados automáticos do botão `#rd-main-rv-btn`
- **Desabilitado sem partida:** texto `Revisão de partida`, opacidade reduzida.
- **Abrindo (`is-opening`):** cinza sólido `#4A4844`, `aria-busy="true"`, barra indeterminada e bloqueio contra duplo clique.
- **Analisando (`is-running`):** cinza sólido `#4A4844`, progresso em lances (`X de Y lances · Z%`).
- **Erro (`is-error`):** fundo `#5C2822`, texto `Tentar novamente` com causa resumida.
- **Revisada (`is-analyzed`):** verde `#81B64C`, texto `Ver revisão`.

---

## 4. Análise Interativa em Tempo Real (`interactive-analysis.js`)

| ID | Controle | Função | Comportamento esperado |
| :--- | :--- | :--- | :--- |
| `IA-1` | **Análise Interativa** (`#ia-toggle-btn`) | Alternar modo livre | Ativa/desativa movimentação livre das duas cores (também ativa automaticamente ao tocar em uma peça da vez). |
| `IA-2` | **⚡ Engine** (`#ia-eng-btn`) | Ligar/desligar engine | Pausa ou retoma buscas ao vivo sem perder a árvore de variantes. |
| `IA-3` | **≡ Linhas** (`#ia-lines-btn`) | Mostrar/ocultar MultiPV | Exibe ou oculta o painel de melhores continuações e a seta azul-petróleo no tabuleiro. |
| `IA-4` | **↶** (`#ia-undo-btn`) | Desfazer | Volta um nó na árvore de variantes (visível apenas quando há lance anterior). |
| `IA-5` | **Retornar à partida** (`#ia-return-btn`) | Sair do modo livre | Cancela buscas, limpa destaques e restaura integralmente a partida original. |
| `IA-6` | Linha MultiPV (`.ia-line-row`) | Explorar alternativa | Exibe avaliação, tag `Melhor` (ou `#2`/`#3`), lances em SAN e profundidade. Clique executa o primeiro lance da linha. |
| `IA-7` | **Excluir variante** (`#ia-del-branch`) | Remover ramificação | Remove a variante não principal atual e retorna ao nó pai. |
| `IA-8` | Modal de promoção (`#ia-promo-modal`) | Escolher peça | Abre ao promover peão (`♕`, `♖`, `♗`, `♘`). |

### Indicadores automáticos
- Badges de estado: `Xeque`, `Xeque-mate`, `Empate · Afogamento`, `Empate · Material insuficiente`, `Empate · Repetição`.
- Suspensão automática em segundo plano (`visibilitychange`) e espera quando uma revisão completa está em andamento.

---

## 5. Aba Lances / Revisão (`redesign.js`, `game-review-engine.js`)

| ID | Controle | Função | Comportamento esperado |
| :--- | :--- | :--- | :--- |
| `R-1` | Alternador `Resumo` / `Lista de lances` | Modo de visualização | Alterna entre resumo comparativo e lista filtrável. |
| `R-2` | `Iniciar revisão` / `Parar` | Controle do motor | Inicia ou interrompe a revisão local. |
| `R-3` | `⚙` (`#rd-gear-btn`) | Opções da revisão | Abre folha inferior com opção `↻ Reanalisar partida com Stockfish`. |
| `R-4` | Tabela de **Classificação** | Contagem por jogador | Ícones SVG alinhados à esquerda em coluna vertical única; clique no número filtra `Meus`/`Adversário`, clique no nome filtra `Todos`. |
| `R-5` | Chips `Todos` / `Meus` / `Adversário` + `Limpar` | Filtro de lances | Restringe a lista de lances exibidos. |
| `R-6` | `|◀`, `◀`, `▶`, `▶|` (`#rd-f-*`) + `Ver no tabuleiro` | Navegação filtrada | Percorre apenas os lances filtrados e leva ao tabuleiro. |

---

## 6. Balanço 3D, Gestão de Tempo e Estatísticas

- **Balanço de movimento & 3D (`<details class="rd-extra">`):** expandido sob demanda; mantém `requestAnimationFrame` suspenso quando recolhido, em segundo plano ou durante a revisão. Em 3D suporta arraste para rotação e zoom.
- **Gestão de tempo (`gestao-tempo.js`):** lê anotações `%clk` / `%emt` no PGN, exibe evolução do relógio, eficiência de decisão e permite filtrar por jogador.
- **Estatísticas (`estatisticas.js`):** consolida desempenho e abre partidas correspondentes ao tocar em recordes/lances brilhantes.

---

## 7. Modal Engine de Xadrez (`engine-settings.js`)

- **Revisão da partida:** seleção de motor e qualidade (`Rápida`, `Equilibrada`, `Avançada`).
- **Análise do tabuleiro:** motor de análise, tempo máximo por posição, `MultiPV` (padrão `1`) e profundidade máxima.
- **Avançado (recolhido por padrão):** Workers, Threads, Hash e gerenciamento automático de recursos (ativo por padrão).
- **Ações:** `Aplicar`, `Benchmark` (compara motores instalados) e `Copiar relatório` (JSON de diagnóstico).

---

## 8. Atalhos de teclado (Desktop)

- `ArrowLeft` (`←`): lance anterior.
- `ArrowRight` (`→`): próximo lance.
