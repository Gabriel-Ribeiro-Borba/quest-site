// Login com Google (Google Identity Services) e Facebook (SDK JavaScript).
// Os scripts externos só são baixados se o ID correspondente estiver em auth-config.js.
(function () {
  const cfg = window.QAUTH || {};
  const loaded = {};

  function loadScript(src) {
    if (!loaded[src]) loaded[src] = new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = src; s.async = true; s.defer = true;
      s.onload = ok; s.onerror = () => fail(new Error('Não foi possível carregar ' + src));
      document.head.appendChild(s);
    });
    return loaded[src];
  }

  const auth = {
    enabled() { return { google: !!cfg.googleClientId, facebook: !!cfg.facebookAppId }; },
    // Baixa os SDKs antes do clique, para o pop-up de login não ser bloqueado.
    preload() {
      if (cfg.googleClientId) loadScript('https://accounts.google.com/gsi/client').catch(() => {});
      if (cfg.facebookAppId) auth.initFacebook().catch(() => {});
    },
    supported() { return location.protocol === 'http:' || location.protocol === 'https:'; },

    // Abre o login do Google num pop-up (botão próprio) e lê o perfil da conta.
    async loginGoogle() {
      await loadScript('https://accounts.google.com/gsi/client');
      const token = await new Promise((ok, fail) => {
        const client = google.accounts.oauth2.initTokenClient({
          client_id: cfg.googleClientId,
          scope: 'openid email profile',
          callback: (r) => (r && r.access_token ? ok(r.access_token) : fail(new Error('Login com o Google cancelado.'))),
          error_callback: (e) => fail(new Error(e && e.type === 'popup_closed' ? 'Login com o Google cancelado.' : 'Não foi possível abrir o login do Google.'))
        });
        client.requestAccessToken();
      });
      const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + token } });
      if (!r.ok) throw new Error('Erro ao ler o perfil do Google.');
      const p = await r.json();
      try { google.accounts.oauth2.revoke(token, () => {}); } catch { /* opcional */ }
      return { provider: 'google', id: p.sub, name: p.name || '', email: p.email || '', photo: p.picture || '' };
    },

    async initFacebook() {
      if (!cfg.facebookAppId) return;
      if (window.FB) return;
      await new Promise((ok, fail) => {
        window.fbAsyncInit = () => {
          FB.init({ appId: cfg.facebookAppId, cookie: false, xfbml: false, version: 'v23.0' });
          ok();
        };
        loadScript('https://connect.facebook.net/pt_BR/sdk.js').catch(fail);
      });
    },

    async loginFacebook() {
      await auth.initFacebook();
      const resp = await new Promise((ok) => FB.login(ok, { scope: 'public_profile,email' }));
      if (!resp.authResponse) throw new Error('Login com o Facebook cancelado.');
      const me = await new Promise((ok, fail) => FB.api('/me', { fields: 'id,name,email,picture.width(200).height(200)' }, (r) => (r && !r.error ? ok(r) : fail(new Error((r && r.error && r.error.message) || 'Erro ao ler o perfil do Facebook.')))));
      return { provider: 'facebook', id: me.id, name: me.name || '', email: me.email || '', photo: (me.picture && me.picture.data && !me.picture.data.is_silhouette && me.picture.data.url) || '' };
    },

    async logout(provider) {
      try {
        if (provider === 'facebook' && window.FB) await new Promise((ok) => FB.getLoginStatus((r) => (r.status === 'connected' ? FB.logout(ok) : ok())));
      } catch { /* sessão já encerrada */ }
    }
  };

  window.Q = window.Q || {};
  window.Q.auth = auth;
})();
