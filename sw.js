/* Quest — funciona sem internet: a casca do jogo e as quests já jogadas ficam guardadas.
   CASCA e VERSAO são preenchidas por ferramentas/empacota.cjs. Todo arquivo com ?v= nunca muda, então vem direto do aparelho. */
'use strict';
const VERSAO = 'b7b5428b';
const CASCA = ["./","manifest.webmanifest","assets/fonts/bricolage.woff2","assets/fonts/figtree.woff2","assets/app/icone-192.png","css/styles.css?v=0581549c","css/idioma.css?v=921f7408","css/acessibilidade.css?v=44c91a3d","js/acessibilidade.js?v=7e5eb448","js/base.js?v=96257ad3","js/catalogo.js?v=69816187","js/icones.js?v=1abd91cb","js/boneco.js?v=0d735fbf","js/core.js?v=cc685f52","js/auth-config.js?v=24b901fc","js/auth.js?v=4e95a0de","js/account.js?v=1c2b07f6","js/social.js?v=1c5a175b","js/jogo.js?v=e60ab020","js/liga.js?v=5c4c3bec","js/convite.js?v=84d2bd2b","js/api.js?v=30f408c0","js/casa.js?v=7ac57cd4","js/feed.js?v=da3151cd","js/screens.js?v=e54fc1fc","js/match.js?v=a350f9dc","js/instala.js?v=251f125b","js/app.js?v=d063ab11","js/idioma.js?v=6a67be4d"];
const C = 'quest-' + VERSAO, DADOS = 'quest-dados';

self.addEventListener('install', (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('quest-') && k !== C && k !== DADOS).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

async function guarda(req, res) {
  if (!res.ok || res.type !== 'basic') return;
  const c = await caches.open(DADOS), caminho = new URL(req.url).pathname;
  await Promise.all((await c.keys()).filter((k) => new URL(k.url).pathname === caminho && k.url !== req.url).map((k) => c.delete(k))); // só a versão nova de cada quest
  await c.put(req, res);
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // a página vem da rede, para nunca ficar presa em uma versão velha; sem internet, vem a guardada
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('./', { cacheName: C }))); return; }
  e.respondWith(caches.match(e.request).then((tem) => tem || fetch(e.request).then((res) => { if (u.searchParams.has('v') || u.pathname.includes('/assets/')) e.waitUntil(guarda(e.request, res.clone())); return res; })));
});

// Aviso vindo do servidor: { titulo, texto, url, tipo }.
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { return; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Quest', { body: d.texto || '', icon: 'assets/app/icone-192.png', badge: 'assets/app/icone-192.png', tag: d.tipo, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const alvo = new URL(e.notification.data.url, self.registration.scope); if (!alvo.href.startsWith(self.registration.scope)) return;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => (l[0] ? l[0].focus().then((c) => c.navigate(alvo.href)) : self.clients.openWindow(alvo.href))));
});
