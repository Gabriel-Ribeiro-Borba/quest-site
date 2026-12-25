/* Quest — instalar como aplicativo: registra o sw.js e oferece a instalação quando o navegador deixa. */
(function () {
  'use strict';
  const { $, icon } = Q;
  let convite = null; const ouvintes = new Set(), pinta = () => ouvintes.forEach((f) => f());
  const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e; pinta(); });
  addEventListener('appinstalled', () => { convite = null; Q.toast('O Quest está na sua tela inicial'); pinta(); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* sem suporte aqui; o jogo segue normal */ }));

  // Cartão dos Ajustes. Fica escondido se já é aplicativo ou se este navegador não instala.
  function cartao(el) {
    const f = () => {
      if (!el.isConnected) { ouvintes.delete(f); return; }
      el.hidden = instalado() || !(convite || ios()); if (el.hidden) return;
      el.innerHTML = `<h2 class="h-section">Quest na tela inicial</h2><p>${convite ? 'Abre em tela cheia, como um aplicativo. As quests que você já jogou funcionam sem internet.' : 'No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”. O jogo passa a abrir em tela cheia, como um aplicativo.'}</p>${convite ? `<div class="acts"><button type="button" class="btn" data-instala>${icon('device-mobile-fill')}Instalar</button></div>` : ''}`;
      const b = $('[data-instala]', el); if (b) b.onclick = async () => { const c = convite; convite = null; await c.prompt(); pinta(); };
    };
    ouvintes.add(f); f();
  }
  Q.instala = { cartao, instalado };
})();
