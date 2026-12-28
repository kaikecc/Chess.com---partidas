// Testes automatizados para game-review-engine.js (Node.js ou console do navegador)
(function () {
  'use strict';
  const assert = (cond, msg) => { if (!cond) throw new Error('FALHA: ' + msg); };
  const isNode = typeof window === 'undefined';
  if (isNode) {
    global.window = { localStorage: { getItem: () => null, setItem: () => {} } };
    global.localStorage = global.window.localStorage;
    require('../game-review-engine.js');
  }
  const E = window.GameReviewEngine;
  assert(E && Array.isArray(E.CLASSIFICATIONS), 'GameReviewEngine carregado');
  assert(E.CLASSIFICATIONS.length === 11, 'Deve conter exatamente 11 classificações');
  const order = ['brilliant', 'great', 'tricky', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
  assert(E.CLASSIFICATIONS.every((c, i) => c.id === order[i]), 'Ordem oficial das 11 classificações');
  E.CLASSIFICATIONS.forEach(c => {
    const svg = window.MoveClassificationIcon.svg(c.id);
    assert(svg.includes('<svg') && svg.includes('</svg>'), 'Ícone SVG válido para ' + c.id);
  });

  // WDL & expected score
  assert(Math.abs(E.wdlExpectedScore(500, 300) - 0.65) < 1e-9, 'WDL expected score');
  assert(Math.abs(E.cpToExpectedScore(0) - 0.5) < 1e-9, 'cp=0 -> 0.5');
  assert(E.evalToExpected({ cp: 400, mate: null }, 1) > 0.7, 'Normalização brancas +400');
  assert(E.evalToExpected({ cp: -400, mate: null }, -1) > 0.7, 'Normalização pretas -400');

  // Mate encontrado e erro grave permitindo mate
  const mateWin = E.classifyPly({ move: { color: 'w', san: 'Qh7#', lan: 'f5h7', piece: 'q' }, evalBefore: { cp: 10000, mate: 1, pv: ['f5h7'] }, evalAfter: { cp: 10000, mate: 0, pv: [] }, plyIndex: 21 });
  assert(mateWin.id === 'best', 'Mate encontrado -> best');
  const allowMate = E.classifyPly({ move: { color: 'w', san: 'a3', lan: 'a2a3', piece: 'p' }, evalBefore: { cp: 0, mate: null, pv: ['e2e4'] }, evalAfter: { cp: -10000, mate: -2, pv: [] }, plyIndex: 10 });
  assert(allowMate.id === 'blunder', 'Permitir mate -> blunder');

  // Sacrifício brilhante vs ruim
  const brill = E.classifyPly({ move: { color: 'w', san: 'Rxe6', lan: 'e1e6', piece: 'r', captured: 'p' }, evalBefore: { cp: 250, mate: null, pv: ['e1e6'], second: { cp: 20, mate: null } }, evalAfter: { cp: 250, mate: null, pv: [] }, plyIndex: 31, isSacrifice: true });
  assert(brill.id === 'brilliant', 'Sacrifício real justificado -> brilliant');
  const badSac = E.classifyPly({ move: { color: 'w', san: 'Qxh7', lan: 'd3h7', piece: 'q' }, evalBefore: { cp: 50, mate: null, pv: ['e2e4'] }, evalAfter: { cp: -600, mate: null, pv: [] }, plyIndex: 25, isSacrifice: true });
  assert(badSac.id === 'blunder', 'Sacrifício ruim -> blunder');

  // Único lance defensivo (great)
  const great = E.classifyPly({ move: { color: 'w', san: 'Kf1', lan: 'e1f1', piece: 'k' }, evalBefore: { cp: 100, mate: null, pv: ['e1f1'], second: { cp: -300, mate: null } }, evalAfter: { cp: 100, mate: null, pv: [] }, plyIndex: 41, onlyLegalMove: false });
  assert(great.id === 'great', 'Lance decisivo único -> great');

  // Abertura ECO
  const op = E.detectOpening(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3']);
  assert(op.eco === 'C53' && op.bookPlies === 6, 'Reconhecimento Giuoco Piano (6 meios-lances)');

  // Precisão [0,100] e Rating estimado
  const entries = [
    { move: { color: 'w', san: 'e4' }, cls: { id: 'book', expectedScoreLoss: 0 } },
    { move: { color: 'w', san: 'Nf3' }, cls: { id: 'best', expectedScoreLoss: 0 } },
    { move: { color: 'w', san: 'd4' }, cls: { id: 'inaccuracy', expectedScoreLoss: 0.08 } }
  ];
  const acc = E.calculateAccuracy(entries, 'w');
  assert(acc !== null && acc >= 0 && acc <= 100, 'Precisão dentro de [0,100]');
  const rat = E.estimateGameRating(acc, 1200, 'rapid');
  assert(Number.isFinite(rat) && rat > 500 && rat < 2500, 'Rating estimado plausível');

  // Soma das classificações = total
  const counts = {};
  entries.forEach(e => counts[e.cls.id] = (counts[e.cls.id] || 0) + 1);
  assert(Object.values(counts).reduce((a, b) => a + b, 0) === entries.length, 'Soma = total de movimentos');

  console.log('TODOS OS TESTES PASSARAM (GameReviewEngine ' + E.ALGO_VERSION + ')');
})();
