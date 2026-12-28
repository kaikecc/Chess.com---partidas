(() => {
  'use strict';

  const STORAGE_KEY = 'chess_active_tab_v1';
  const VALID_TABS = ['partida', 'lances', 'biblioteca', 'estatisticas'];

  const ICONS = {
    partida: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z" fill="currentColor" opacity=".25"/><path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5zm2 0v3.5h3.5V5H5zm5.5 0v3.5H14V5h-3.5zm5.5 0v3.5H19V5h-3zm3 5.5h-3.5V14H19v-3.5zm0 5.5h-3.5V19H19v-3zm-5.5 3v-3.5H10.5V19H13.5zM8.5 19v-3.5H5V19h3.5zM5 13.5h3.5V10.5H5v3zm5.5-3V14H14v-3.5h-3.5z" fill="currentColor"/></svg>',
    lances: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v2H4V6zm0 5h10v2H4v-2zm0 5h16v2H4v-2zm13-5.5L21 12l-4 1.5v-3z" fill="currentColor"/></svg>',
    biblioteca: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6H2v14a2 2 0 0 0 2 2h14v-2H4V6zm16-4H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm0 14H8V4h12v12zM10 9h8v2h-8V9zm0 3h5v2h-5v-2zm0-6h8v2h-8V6z" fill="currentColor"/></svg>',
    estatisticas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17h4v4H3v-4zm7-7h4v11h-4V10zm7-6h4v17h-4V4z" fill="currentColor"/></svg>'
  };

  function isMobile() {
    return window.matchMedia('(max-width: 900px)').matches;
  }

  function createButton(tab, label, cls, withPill) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = cls;
    btn.dataset.tab = tab;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', 'false');
    if (withPill) {
      btn.innerHTML = `<span class="m3-nav-pill">${ICONS[tab]}</span><span class="m3-nav-label">${label}</span>`;
    } else {
      btn.innerHTML = `${ICONS[tab]}<span>${label}</span>`;
    }
    btn.addEventListener('click', () => setTab(tab, true));
    return btn;
  }

  // Barra de abas superior (Material Design 3) para Desktop
  const topTabs = document.createElement('nav');
  topTabs.className = 'm3-top-tabs';
  topTabs.setAttribute('role', 'tablist');
  topTabs.setAttribute('aria-label', 'Navegação principal');
  topTabs.append(
    createButton('partida', 'Tabuleiro & Análise', 'm3-top-tab', false),
    createButton('estatisticas', 'Estatísticas', 'm3-top-tab', false)
  );
  const header = document.querySelector('header');
  if (header) header.after(topTabs);

  // Barra de navegação inferior (Material Design 3) para Mobile e Tablet
  const bottomNav = document.createElement('nav');
  bottomNav.className = 'm3-bottom-nav';
  bottomNav.setAttribute('role', 'tablist');
  bottomNav.setAttribute('aria-label', 'Seções do aplicativo');
  bottomNav.append(
    createButton('partida', 'Partidas', 'm3-nav-item', true),
    createButton('lances', 'Lances', 'm3-nav-item', true),
    createButton('biblioteca', 'Biblioteca', 'm3-nav-item', true),
    createButton('estatisticas', 'Estatísticas', 'm3-nav-item', true)
  );
  document.body.append(bottomNav);

  // Badge discreto na aba Lances quando há revisão ativa (opcional)
  const movesEl = document.getElementById('games');
  if (movesEl) {
    movesEl.addEventListener('click', (e) => {
      if (isMobile() && e.target.closest('.game')) {
        // Pequeno atraso para dar feedback visual do toque na lista antes de ir ao tabuleiro
        setTimeout(() => setTab('partida', true), 90);
      }
    });
  }

  function syncButtons(activeTab) {
    const desktopTab = activeTab === 'estatisticas' ? 'estatisticas' : 'partida';
    topTabs.querySelectorAll('.m3-top-tab').forEach((btn) => {
      const active = btn.dataset.tab === desktopTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    bottomNav.querySelectorAll('.m3-nav-item').forEach((btn) => {
      const active = btn.dataset.tab === activeTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  }

  function setTab(tab, scrollTop = false) {
    if (!VALID_TABS.includes(tab)) tab = 'partida';
    document.body.dataset.activeTab = tab;
    syncButtons(tab);
    try { sessionStorage.setItem(STORAGE_KEY, tab); } catch (_) {}

    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Re-renderiza gráficos/canvases após a aba ficar visível
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      if (tab === 'partida' && typeof window.Review?.drawChart === 'function') {
        try { window.Review.drawChart(); } catch (_) {}
      }
    });
  }

  // Se o usuário clicar em um recorde ou lance brilhante dentro de Estatísticas, vai direto para o tabuleiro
  document.addEventListener('click', (e) => {
    if (e.target.closest('.adv-rec, .adv-br-card')) {
      setTimeout(() => setTab('partida', true), 60);
    }
  });

  // Se o botão "Revisar partida" for acionado no desktop ou mobile, mantém tudo funcionando sem travar
  const saved = (() => {
    try { return sessionStorage.getItem(STORAGE_KEY); } catch (_) { return null; }
  })();

  window.appTabs = {
    set: setTab,
    get: () => document.body.dataset.activeTab || 'partida'
  };

  setTab(saved && VALID_TABS.includes(saved) ? saved : 'partida', false);
})();
