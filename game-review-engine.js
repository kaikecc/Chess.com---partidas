(() => {
  'use strict';

  const ALGO_VERSION = 'gr-engine-v2.0';
  const SETTINGS_KEY = 'chess_gr_settings_v1';

  // Configuração centralizada (sem valores mágicos espalhados)
  const REVIEW_CONFIG = {
    algoVersion: ALGO_VERSION,
    defaultDepth: 12,
    criticalDepthBonus: 2,
    multiPV: 2,
    thresholds: {
      bestLoss: 0.012,        // <= 1.2 pp: equivalente ao melhor
      excellentLoss: 0.025,   // <= 2.5 pp: excelente
      goodLoss: 0.055,        // <= 5.5 pp: bom
      inaccuracyLoss: 0.10,   // <= 10 pp: imprecisão
      mistakeLoss: 0.18,      // <= 18 pp: erro
      missBeforeMin: 0.72,    // vantagem prévia forte para oportunidade perdida
      missAfterMax: 0.62,     // caiu após deixar passar
      greatGapMin: 0.12,      // diferença mínima entre 1ª e 2ª alternativa
      trickyGapMin: 0.08,     // diferença prática para 2ª alternativa
      trickyLossMax: 0.045,   // nunca classifica lance ruim como tricky
      brilliantGapMin: 0.08,  // vantagem clara sobre 2ª opção
      brilliantLossMax: 0.015,
      brilliantAfterMin: 0.45,
      brilliantMinMatDrop: 2  // concessão material mínima (peões)
    },
    accuracy: {
      k: 28,                  // calibração suave inspirada em CAPS2
      bookWeight: 0.45,
      forcedWeight: 0.25,
      decidedCpThreshold: 900
    }
  };

  // Registro único das 11 classificações na ordem oficial
  const MOVE_CLASSIFICATIONS = [
    { id: 'brilliant',  legacy: 'Brilhante',            name: 'Brilhante',            symbol: '!!',  color: '#1BACA6', description: 'Sacrifício real e justificado ou recurso excepcional confirmado pelo motor.' },
    { id: 'great',      legacy: 'Ótimo',                name: 'Ótimo',                symbol: '!',   color: '#749BBF', description: 'Movimento decisivo e único para manter vantagem ou evitar derrota.' },
    { id: 'tricky',     legacy: 'Complicado',           name: 'Complicado',           symbol: '!?',  color: '#7959E8', description: 'Lance aceitável que cria dificuldades práticas ao adversário.' },
    { id: 'best',       legacy: 'Melhor lance',         name: 'Melhor',               symbol: '★',   color: '#81B64C', description: 'Melhor movimento recomendado pelo motor (ou tecnicamente equivalente).' },
    { id: 'excellent',  legacy: 'Excelente',            name: 'Excelente',            symbol: '👍',  color: '#81B64C', description: 'Perda de qualidade muito pequena em relação à melhor alternativa.' },
    { id: 'good',       legacy: 'Bom',                  name: 'Bom',                  symbol: '✓',   color: '#96BC78', description: 'Movimento aceitável sem deterioração relevante da posição.' },
    { id: 'book',       legacy: 'Fase de abertura',     name: 'Livro',                symbol: '📖',  color: '#D5A47D', description: 'Lance teórico reconhecido na base local de aberturas ECO.' },
    { id: 'inaccuracy', legacy: 'Imprecisão',           name: 'Imprecisão',           symbol: '?!',  color: '#F0C044', description: 'Perda moderada de expectativa de pontuação.' },
    { id: 'mistake',    legacy: 'Erro',                 name: 'Erro',                 symbol: '?',   color: '#FFA459', description: 'Deterioração significativa da posição.' },
    { id: 'miss',       legacy: 'Oportunidade perdida', name: 'Oportunidade perdida', symbol: '×',   color: '#FF7167', description: 'Deixou escapar ganho tático, mate ou vantagem clara disponível.' },
    { id: 'blunder',    legacy: 'Erro grave',           name: 'Erro grave',           symbol: '??',  color: '#FA412D', description: 'Perda severa de material, posição vencedora ou permissão de mate.' }
  ];

  const BY_ID = new Map(MOVE_CLASSIFICATIONS.map(c => [c.id, c]));
  const BY_LEGACY = new Map(MOVE_CLASSIFICATIONS.map(c => [c.legacy, c]));

  function getMeta(idOrLegacy) {
    return BY_ID.get(idOrLegacy) || BY_LEGACY.get(idOrLegacy) || BY_ID.get('good');
  }

  // Componente SVG vetorial centralizado (círculo + símbolo branco nítido, sem emojis)
  function iconSvg(idOrLegacy) {
    const meta = getMeta(idOrLegacy);
    const wrap = (inner) => `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${inner}</svg>`;
    switch (meta.id) {
      case 'brilliant':
        return wrap(
          '<rect x="6.2" y="3.5" width="3.5" height="10.8" rx="0.8" fill="#fff"/>' +
          '<rect x="6.2" y="16.4" width="3.5" height="3.6" rx="0.8" fill="#fff"/>' +
          '<rect x="14.3" y="3.5" width="3.5" height="10.8" rx="0.8" fill="#fff"/>' +
          '<rect x="14.3" y="16.4" width="3.5" height="3.6" rx="0.8" fill="#fff"/>'
        );
      case 'great':
        return wrap(
          '<rect x="10.2" y="3.2" width="3.6" height="11.2" rx="0.8" fill="#fff"/>' +
          '<rect x="10.2" y="16.4" width="3.6" height="3.8" rx="0.8" fill="#fff"/>'
        );
      case 'tricky':
        return wrap(
          '<rect x="5.2" y="3.8" width="3.1" height="10.2" rx="0.7" fill="#fff"/>' +
          '<rect x="5.2" y="16.2" width="3.1" height="3.3" rx="0.7" fill="#fff"/>' +
          '<path fill="#fff" d="M14.2 3.8c-2 0-3.4 1-3.9 2.4l2 .9c.3-.6.9-1 1.7-1 .9 0 1.4.4 1.4 1.1 0 .6-.4 1.1-1.2 1.6-1.2.8-1.7 1.6-1.6 3v.5h2.7v-.4c0-.8.3-1.2 1.2-1.8 1.1-.7 1.9-1.6 1.9-3 0-2-1.6-3.3-4.2-3.3z"/>' +
          '<rect x="12.6" y="16.2" width="3.1" height="3.3" rx="0.7" fill="#fff"/>'
        );
      case 'best':
        return wrap('<path fill="#fff" d="M12 3.2l2.6 5.4 6 .8-4.3 4.2 1 6-5.3-2.9-5.3 2.9 1-6-4.3-4.2 6-.8z"/>');
      case 'excellent':
        return wrap(
          '<rect x="3.5" y="10.4" width="3.6" height="9" rx="1" fill="#fff"/>' +
          '<path fill="#fff" d="M8.6 19.2V10.6l3.7-5.4c.5-.8 1.8-.6 2 .4l.4 2.7c.1.6-.1 1.1-.4 1.6h4c1.1 0 1.9 1 1.7 2.1l-.8 5.1c-.2 1.1-1.1 1.9-2.2 1.9z"/>'
        );
      case 'good':
        return wrap('<path stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="M5.4 12.6l4.4 4.4 8.8-9.2"/>');
      case 'book':
        return wrap(
          '<path fill="#fff" d="M3.6 6.5c0-.6.5-1.1 1.1-1.1H9c1.2 0 2.3.5 3 1.4.7-.9 1.8-1.4 3-1.4h4.3c.6 0 1.1.5 1.1 1.1v10.6c0 .6-.5 1.1-1.1 1.1h-4.1c-1.1 0-2.1.4-2.8 1.1h-.8c-.7-.7-1.7-1.1-2.8-1.1H4.7c-.6 0-1.1-.5-1.1-1.1V6.5zm7.6 1.8c-.6-.6-1.4-.9-2.3-.9H5.6v8.6h3.2c.9 0 1.7.3 2.4.8V8.3zm1.6 0v8.5c.7-.5 1.5-.8 2.4-.8h3.2V7.4h-3.3c-.9 0-1.7.3-2.3.9z"/>'
        );
      case 'inaccuracy':
        return wrap(
          '<path fill="#fff" d="M8.8 3.8c-2 0-3.4 1-3.9 2.4l2 .9c.3-.6.9-1 1.7-1 .9 0 1.4.4 1.4 1.1 0 .6-.4 1.1-1.2 1.6-1.2.8-1.7 1.6-1.6 3v.5h2.7v-.4c0-.8.3-1.2 1.2-1.8 1.1-.7 1.9-1.6 1.9-3 0-2-1.6-3.3-4.2-3.3z"/>' +
          '<rect x="7.2" y="16.2" width="3.1" height="3.3" rx="0.7" fill="#fff"/>' +
          '<rect x="15.2" y="3.8" width="3.1" height="10.2" rx="0.7" fill="#fff"/>' +
          '<rect x="15.2" y="16.2" width="3.1" height="3.3" rx="0.7" fill="#fff"/>'
        );
      case 'mistake':
        return wrap(
          '<path fill="#fff" d="M12.1 3.4c-2.6 0-4.4 1.2-5 3l2.5 1.2c.4-.8 1.2-1.4 2.2-1.4 1.2 0 1.8.6 1.8 1.6 0 .9-.6 1.5-1.6 2.2-1.5 1-2.1 2-2 3.7v.5h3.4v-.4c0-1 .4-1.6 1.6-2.4 1.4-.9 2.3-2.1 2.3-3.9 0-2.5-2-4.1-5.2-4.1z"/>' +
          '<rect x="10.1" y="16.4" width="3.6" height="3.8" rx="0.8" fill="#fff"/>'
        );
      case 'miss':
        return wrap('<path stroke="#fff" stroke-width="3.4" stroke-linecap="round" d="M6.8 6.8l10.4 10.4M17.2 6.8L6.8 17.2"/>');
      case 'blunder':
        return wrap(
          '<g transform="translate(-4.6,0) scale(0.92)">' +
          '<path fill="#fff" d="M12.1 3.4c-2.6 0-4.4 1.2-5 3l2.5 1.2c.4-.8 1.2-1.4 2.2-1.4 1.2 0 1.8.6 1.8 1.6 0 .9-.6 1.5-1.6 2.2-1.5 1-2.1 2-2 3.7v.5h3.4v-.4c0-1 .4-1.6 1.6-2.4 1.4-.9 2.3-2.1 2.3-3.9 0-2.5-2-4.1-5.2-4.1z"/>' +
          '<rect x="10.1" y="16.4" width="3.6" height="3.8" rx="0.8" fill="#fff"/></g>' +
          '<g transform="translate(6.6,0) scale(0.92)">' +
          '<path fill="#fff" d="M12.1 3.4c-2.6 0-4.4 1.2-5 3l2.5 1.2c.4-.8 1.2-1.4 2.2-1.4 1.2 0 1.8.6 1.8 1.6 0 .9-.6 1.5-1.6 2.2-1.5 1-2.1 2-2 3.7v.5h3.4v-.4c0-1 .4-1.6 1.6-2.4 1.4-.9 2.3-2.1 2.3-3.9 0-2.5-2-4.1-5.2-4.1z"/>' +
          '<rect x="10.1" y="16.4" width="3.6" height="3.8" rx="0.8" fill="#fff"/></g>'
        );
      default:
        return wrap('<circle cx="12" cy="12" r="4" fill="#fff"/>');
    }
  }

  // Base local compacta de aberturas ECO (para reconhecer teoria real em vez de primeiros 12 lances)
  const ECO_OPENINGS = [
    { eco: 'C50', name: 'Abertura Italiana', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] },
    { eco: 'C53', name: 'Giuoco Piano', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'] },
    { eco: 'C55', name: 'Defesa dos Dois Cavalos', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'] },
    { eco: 'C60', name: 'Ruy López (Espanhola)', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
    { eco: 'C65', name: 'Ruy López, Defesa Berlim', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'] },
    { eco: 'C45', name: 'Abertura Escocesa', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'] },
    { eco: 'C42', name: 'Defesa Petrov', moves: ['e4', 'e5', 'Nf3', 'Nf6'] },
    { eco: 'C40', name: 'Abertura do Peão do Rei', moves: ['e4', 'e5', 'Nf3'] },
    { eco: 'C20', name: 'Abertura do Peão do Rei', moves: ['e4', 'e5'] },
    { eco: 'B20', name: 'Defesa Siciliana', moves: ['e4', 'c5'] },
    { eco: 'B23', name: 'Siciliana Fechada', moves: ['e4', 'c5', 'Nc3'] },
    { eco: 'B30', name: 'Siciliana Rossolimo/Old', moves: ['e4', 'c5', 'Nf3', 'Nc6'] },
    { eco: 'B50', name: 'Siciliana Aberta', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4'] },
    { eco: 'B90', name: 'Siciliana Najdorf', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] },
    { eco: 'B10', name: 'Defesa Caro-Kann', moves: ['e4', 'c6'] },
    { eco: 'B12', name: 'Caro-Kann, Avanço', moves: ['e4', 'c6', 'd4', 'd5', 'e5'] },
    { eco: 'C00', name: 'Defesa Francesa', moves: ['e4', 'e6'] },
    { eco: 'C02', name: 'Francesa, Avanço', moves: ['e4', 'e6', 'd4', 'd5', 'e5'] },
    { eco: 'B01', name: 'Defesa Escandinava', moves: ['e4', 'd5'] },
    { eco: 'B07', name: 'Defesa Pirc', moves: ['e4', 'd6', 'd4', 'Nf6'] },
    { eco: 'D02', name: 'Sistema London', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'] },
    { eco: 'D00', name: 'Sistema London', moves: ['d4', 'd5', 'Bf4'] },
    { eco: 'D06', name: 'Gambito da Dama', moves: ['d4', 'd5', 'c4'] },
    { eco: 'D10', name: 'Defesa Eslava', moves: ['d4', 'd5', 'c4', 'c6'] },
    { eco: 'D30', name: 'Gambito da Dama Recusado', moves: ['d4', 'd5', 'c4', 'e6'] },
    { eco: 'E60', name: 'Índia do Rei', moves: ['d4', 'Nf6', 'c4', 'g6'] },
    { eco: 'E20', name: 'Nimzo-Índia', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'] },
    { eco: 'A45', name: 'Abertura do Peão da Dama', moves: ['d4', 'Nf6'] },
    { eco: 'A10', name: 'Abertura Inglesa', moves: ['c4'] },
    { eco: 'A04', name: 'Abertura Réti', moves: ['Nf3'] }
  ];

  function detectOpening(sanList) {
    if (!Array.isArray(sanList) || !sanList.length) return { eco: '', name: '', bookPlies: 0 };
    let best = { eco: '', name: '', bookPlies: 0 };
    for (const op of ECO_OPENINGS) {
      if (op.moves.length > sanList.length) continue;
      let match = true;
      for (let i = 0; i < op.moves.length; i++) {
        if (sanList[i] !== op.moves[i]) { match = false; break; }
      }
      if (match && op.moves.length >= best.bookPlies) {
        best = { eco: op.eco, name: op.name, bookPlies: op.moves.length };
      }
    }
    return best;
  }

  // Transformações de avaliação e expectativa de pontuação
  function wdlExpectedScore(wins, draws) {
    return Math.max(0, Math.min(1, (wins + 0.5 * draws) / 1000));
  }

  function cpToExpectedScore(cp) {
    const clamped = Math.max(-10000, Math.min(10000, Number(cp) || 0));
    return 1 / (1 + Math.exp(-clamped / 400));
  }

  function evalToExpected(evalObj, sideSign) {
    if (!evalObj) return 0.5;
    if (evalObj.wdl && Array.isArray(evalObj.wdl) && evalObj.wdl.length === 3) {
      const [w, d, l] = evalObj.wdl;
      return sideSign > 0 ? wdlExpectedScore(w, d) : wdlExpectedScore(l, d);
    }
    const cp = evalObj.mate !== null && evalObj.mate !== undefined
      ? (evalObj.mate >= 0 ? 10000 : -10000)
      : (Number(evalObj.cp) || 0);
    return cpToExpectedScore(sideSign * cp);
  }

  function expectedScoreLoss(bestEval, playedEval, sideSign) {
    const esBest = evalToExpected(bestEval, sideSign);
    const esPlayed = evalToExpected(playedEval, sideSign);
    return Math.max(0, esBest - esPlayed);
  }

  // Classificação determinística com precedência e motivos
  function classifyPly(ctx) {
    const { move, evalBefore, evalAfter, plyIndex, isBook, onlyLegalMove, isSacrifice } = ctx;
    if (!move || !evalBefore || !evalAfter) return null;

    const T = REVIEW_CONFIG.thresholds;
    const sign = move.color === 'w' ? 1 : -1;
    const esBefore = evalToExpected(evalBefore, sign);
    const esAfter = evalToExpected(evalAfter, sign);
    const esLoss = Math.max(0, esBefore - esAfter);
    const cpBefore = sign * (evalBefore.cp || 0);
    const cpAfter = sign * (evalAfter.cp || 0);
    const cpLoss = Math.max(0, cpBefore - cpAfter);
    const isBest = Array.isArray(evalBefore.pv) && evalBefore.pv[0] === move.lan;
    const esSecond = evalBefore.second ? evalToExpected(evalBefore.second, sign) : null;
    const gap = esSecond !== null ? Math.max(0, esBefore - esSecond) : 0;

    const mateFound = move.san && move.san.endsWith('#');
    const mateAgainstAfter = evalAfter.mate !== null && evalAfter.mate !== undefined && (sign * evalAfter.mate) < 0;
    const mateForBefore = evalBefore.mate !== null && evalBefore.mate !== undefined && (sign * evalBefore.mate) > 0;
    const missedMate = mateForBefore && !mateFound && !(evalAfter.mate !== null && (sign * evalAfter.mate) > 0);

    const reasons = [];
    const themes = [];
    let id = 'good';
    let confidence = 0.82;

    if (move.captured) themes.push('captura');
    if (move.san && move.san.includes('+')) themes.push('xeque');
    if (move.promotion) themes.push('promoção');
    if (isSacrifice) themes.push('sacrifício');
    if (mateFound || mateAgainstAfter || missedMate) themes.push('mate');

    // Ordem de precedência determinística
    if (isBook && esLoss <= T.goodLoss) {
      id = 'book';
      reasons.push('Lance teórico reconhecido na abertura.');
      confidence = 0.92;
    } else if (mateFound) {
      id = 'best';
      reasons.push('Aplica xeque-mate.');
      confidence = 1.0;
    } else if (missedMate) {
      id = 'miss';
      reasons.push('Deixou escapar uma sequência de mate forçado.');
      confidence = 0.95;
    } else if (mateAgainstAfter && !(evalBefore.mate !== null && (sign * evalBefore.mate) < 0)) {
      id = 'blunder';
      reasons.push('Permite mate forçado ao adversário.');
      confidence = 0.96;
    } else if (esLoss > T.mistakeLoss) {
      if (esBefore >= T.missBeforeMin && esAfter <= T.missAfterMax && !isBest) {
        id = 'miss';
        reasons.push('Vantagem forte desperdiçada quando havia lance melhor.');
      } else {
        id = 'blunder';
        reasons.push('Queda severa na expectativa de pontuação.');
      }
      confidence = 0.9;
    } else if (esBefore >= T.missBeforeMin && esAfter <= T.missAfterMax && !isBest && esLoss >= T.inaccuracyLoss) {
      id = 'miss';
      reasons.push('Oportunidade tática ou vantagem decisiva não aproveitada.');
      confidence = 0.84;
    } else if (esLoss > T.inaccuracyLoss) {
      id = 'mistake';
      reasons.push('Deterioração relevante da posição.');
      confidence = 0.86;
    } else if (esLoss > T.goodLoss) {
      id = 'inaccuracy';
      reasons.push('Perda moderada em relação à melhor continuação.');
      confidence = 0.82;
    } else if (isBest && isSacrifice && gap >= T.brilliantGapMin && esLoss <= T.brilliantLossMax && esAfter >= T.brilliantAfterMin) {
      id = 'brilliant';
      reasons.push('Sacrifício material compensado com clara superioridade sobre alternativas.');
      confidence = 0.78;
    } else if (isBest && !onlyLegalMove && gap >= T.greatGapMin && esLoss <= T.bestLoss) {
      id = 'great';
      reasons.push('Único lance claro que preserva vantagem ou evita queda.');
      confidence = 0.84;
    } else if (!isBest && esLoss <= T.trickyLossMax && gap >= T.trickyGapMin && (themes.includes('xeque') || themes.includes('captura'))) {
      id = 'tricky';
      reasons.push('Lance sólido que impõe problemas práticos ao adversário.');
      confidence = 0.68;
    } else if (isBest || esLoss <= T.bestLoss) {
      id = 'best';
      reasons.push('Segue a primeira linha do motor.');
      confidence = 0.92;
    } else if (esLoss <= T.excellentLoss) {
      id = 'excellent';
      reasons.push('Alternativa muito próxima do melhor lance.');
      confidence = 0.85;
    } else {
      id = 'good';
      reasons.push('Mantém a posição jogável.');
      confidence = 0.8;
    }

    const meta = getMeta(id);
    const isCritical = ['brilliant', 'great', 'miss', 'blunder', 'mistake'].includes(id) || isBook;

    return {
      id,
      name: meta.name,
      legacy: meta.legacy,
      symbol: meta.symbol,
      color: meta.color,
      loss: esLoss * 100, // em pontos percentuais para compatibilidade com UI
      expectedScoreLoss: esLoss,
      cpLoss,
      esBefore,
      esAfter,
      gap,
      reasons,
      themes,
      confidence,
      isCritical,
      plyIndex,
      algoVersion: ALGO_VERSION
    };
  }

  // Precisão estimada inspirada no conceito CAPS2 (0..100)
  function calculateAccuracy(entries, colorLetter) {
    const relevant = (entries || []).filter(e => e && e.move && e.move.color === colorLetter && e.cls);
    if (!relevant.length) return null;
    const { k, bookWeight, forcedWeight } = REVIEW_CONFIG.accuracy;
    let sum = 0;
    let wSum = 0;
    for (const e of relevant) {
      const lossPP = Math.max(0, e.cls.expectedScoreLoss * 100);
      const moveAcc = 100 * Math.exp(-lossPP / k);
      const w = e.cls.id === 'book' ? bookWeight : (e.onlyLegalMove ? forcedWeight : 1);
      sum += moveAcc * w;
      wSum += w;
    }
    return wSum > 0 ? Math.max(0, Math.min(100, sum / wSum)) : null;
  }

  // Rating estimado experimental da partida (ancorado ao rating oficial + precisão)
  function estimateGameRating(accuracy, originalRating, timeClass) {
    if (accuracy === null || !Number.isFinite(accuracy)) return null;
    const base = Number(originalRating);
    if (!Number.isFinite(base) || base <= 0) return null;
    const expectedAcc = Math.max(45, Math.min(92, 50 + (base - 600) * 0.022));
    const tcFactor = timeClass === 'bullet' ? 0.85 : timeClass === 'blitz' ? 1.0 : 1.1;
    const delta = Math.max(-450, Math.min(450, (accuracy - expectedAcc) * 14 * tcFactor));
    return Math.round((base + delta) / 25) * 25;
  }

  // Explicações determinísticas em PT-BR (Coach)
  function explainEntry(entry, bestSan) {
    if (!entry || !entry.cls) return '';
    const { move, cls } = entry;
    const reason = cls.reasons[0] || '';
    if (cls.id === 'book') return `Lance teórico de abertura (${move.san}).`;
    if (cls.id === 'brilliant') return `Brilhante! ${move.san} sacrifica material com forte compensação.`;
    if (cls.id === 'great') return `Ótimo! ${move.san} era o lance crítico para sustentar a posição.`;
    if (cls.id === 'tricky') return `${move.san} mantém a posição e dificulta a resposta prática.`;
    if (cls.id === 'miss') return `Oportunidade perdida: em vez de ${move.san}, o motor preferia ${bestSan || 'outra continuação'}.`;
    if (cls.id === 'blunder') return `Erro grave: ${move.san}. ${bestSan ? 'Melhor era ' + bestSan + '.' : reason}`;
    if (cls.id === 'mistake') return `Erro: ${move.san}. ${bestSan ? 'O motor preferia ' + bestSan + '.' : reason}`;
    if (cls.id === 'inaccuracy') return `Imprecisão: ${move.san}. ${bestSan ? 'Considere ' + bestSan + '.' : reason}`;
    if (cls.id === 'best') return `${move.san} segue a melhor linha encontrada pelo motor.`;
    return `${move.san}: ${reason}`;
  }

  function loadSettings() {
    const defaults = {
      depth: 12,
      multiPV: 2,
      showBestMove: true,
      showArrows: true,
      showBoardIcons: true,
      showCoach: true,
      scope: 'both'
    };
    try {
      return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
    } catch (_) {
      return defaults;
    }
  }

  function saveSettings(next) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch (_) {}
  }

  const MoveClassificationIcon = { svg: iconSvg, meta: getMeta };

  window.MoveClassificationIcon = MoveClassificationIcon;
  window.GameReviewEngine = {
    ALGO_VERSION,
    CONFIG: REVIEW_CONFIG,
    CLASSIFICATIONS: MOVE_CLASSIFICATIONS,
    getMeta,
    iconSvg,
    detectOpening,
    wdlExpectedScore,
    cpToExpectedScore,
    evalToExpected,
    expectedScoreLoss,
    classifyPly,
    calculateAccuracy,
    estimateGameRating,
    explainEntry,
    loadSettings,
    saveSettings
  };
})();
