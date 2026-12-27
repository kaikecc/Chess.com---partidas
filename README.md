# Revisão integrada de partidas

## Uso
Abra `Visualizar partidas.html` no Chrome, selecione uma partida de xadrez padrão com PGN e clique em **Revisar partida**. Escolha profundidade 10, 14 ou 18; profundidades maiores levam mais tempo. **Parar** interrompe o Worker. Ao trocar de partida, a análise anterior é cancelada.

A barra à esquerda e o gráfico acompanham o lance selecionado. Clique no gráfico ou no histórico, use os controles e as setas do teclado para navegar. A seta verde indica a continuação sugerida na posição atual; **Setas** a desliga. Em um lance analisado, **Ver melhor lance** mostra a alternativa na posição anterior; clique novamente para voltar à jogada. Os botões de erro percorrem erros e erros graves.

O tabuleiro, a revisão e os dados já salvos funcionam offline. **Atualizar partidas** continua dependendo da rede; arquivos JSON previamente exportados também podem ser abertos. O reconhecimento de kaikecc e as funções anteriores permanecem na página. Em telas estreitas o painel é empilhado abaixo do tabuleiro.

## Arquivos e preparação
Mantenha `Visualizar partidas.html`, `visual.css`, `atualizar.js`, `balanco.js`, `revisao-integracao.js` e `revisao-dados.js` juntos. O último contém chess.js e Stockfish JS/WASM, carregados localmente quando a revisão começa. A análise UCI roda em Web Worker. Resultados são guardados em memória e, quando disponível, no armazenamento local do navegador, por versão do motor, profundidade e histórico de posição; posições com outra configuração são recalculadas.

Mantenha também a pasta `pecas-neo/` junto ao HTML: ela contém as imagens Neo obtidas da CDN do Chess.com para exibição offline.

Para reconstruir os dados, com Node.js e npm instalados, execute `npm install --ignore-scripts` e depois `node build.cjs` nesta pasta. O build gera `revisao-dados.js` e também o arquivo independente `Revisao.html` a partir de `revisao-template.html`. Consulte `LICENSE` e as licenças das dependências, incluindo Stockfish e chess.js.

## Método e limites
O motor calcula duas linhas por posição com o histórico UCI completo. A avaliação é na perspectiva das brancas; mates são exibidos como +M ou -M. A barra usa 50 + 50*tanh(cp/400), limitada a 1–99%, e inverte junto com o tabuleiro. O gráfico usa a mesma transformação.

Para cada lance, P(cp)=1/(1+exp(-cp/400)); a perda é max(0, 100*(P(antes)-P(depois))) em pontos percentuais, na perspectiva de quem jogou. As estimativas dependem da profundidade e não são probabilidades calibradas. A precisão mostrada é a média, por jogador, de 100*exp(-perda/25) para os lances analisados.

Perda acima de 20 pp é erro grave, acima de 10 pp erro e acima de 5 pp imprecisão. Nos primeiros 12 meios-lances, perda abaixo de 1,5 pp pode ser marcada como fase de abertura: não há livro de aberturas. Fora disso, a primeira linha do motor identifica o melhor lance; uma captura ou xeque recomendado com diferença superior a 5 pp para a segunda linha é excelente. Perda inferior a 2 pp pode ser muito bom; os demais são bons.

Oportunidade perdida exige chance estimada anterior acima de 80%, posterior abaixo de 65% e lance diferente da primeira linha. Brilhante é uma heurística conservadora: melhor lance de peça, diferença superior a 8 pp para a segunda linha, perda abaixo de 1,5 pp e chance posterior acima de 45%; a primeira resposta do motor deve capturar a peça movida e, após até quatro meios-lances da linha, o saldo material deve cair pelo menos dois pontos. Não é prova de sacrifício forçado.

Classificações e precisão são aproximações próprias, não os critérios proprietários do Chess.com. A análise cobre a linha principal de PGNs de xadrez padrão, não variantes. O histórico do PGN deve corresponder ao tabuleiro do visualizador. Resultados incompletos ficam pendentes; uma análise rasa pode mudar com profundidade maior.

Um xeque-mate que coincide com a primeira linha do motor é marcado como melhor lance, mesmo nos primeiros 12 meios-lances.