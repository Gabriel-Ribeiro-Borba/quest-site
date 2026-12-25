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
  // Avisos de "sua vez de jogar". Só para quem já tem partidas online neste navegador.
  async function avisos(el) {
    if (!Q.online.avisos.da() || !Q.online.tem()) return; let on; try { on = await Q.online.avisos.ligado(); } catch { return; } if (!el.isConnected) return;
    el.hidden = false; el.innerHTML = `<h2 class="h-section">Avisos no celular</h2><label class="switch-row"><span><b>Avisar quando for minha vez</b><small>Entre 8h e 22h, quando um amigo jogar ou pedir revanche</small></span><input type="checkbox" class="switch"${on ? ' checked' : ''}></label>`;
    $('input', el).onchange = async (e) => { const c = e.target; c.disabled = true; try { await (c.checked ? Q.online.avisos.liga() : Q.online.avisos.desliga()); } catch (er) { c.checked = !c.checked; Q.toast(er.message); } c.disabled = false; };
  }
  Q.instala = { cartao, avisos, instalado };
})();
