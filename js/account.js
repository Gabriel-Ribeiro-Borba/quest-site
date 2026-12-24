/* Quest — conta do jogador: validação dos dados, senha protegida e sessão.
   Sem servidor, a conta existe só neste navegador. A senha nunca é guardada:
   fica salvo apenas um hash PBKDF2-SHA256 com sal aleatório. */
(function () {
  'use strict';
  const SESSION = 'quest:session';
  const ITER = 210000;
  const MIN_AGE = 13;

  const enc = new TextEncoder();
  const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const fromHex = (hex) => new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));

  async function derive(password, salt, iter) {
    if (!(window.crypto && crypto.subtle)) throw new Error('Este navegador não consegue proteger a senha. Abra o jogo por http://localhost:8000.');
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    return toHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
  }
  async function hashPassword(password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    return { salt: toHex(salt), iter: ITER, hash: await derive(password, salt, ITER) };
  }
  async function checkPassword(password, rec) {
    if (!rec || !rec.hash) return false;
    const h = await derive(password, fromHex(rec.salt), rec.iter);
    let diff = h.length ^ rec.hash.length;
    for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ rec.hash.charCodeAt(i);
    return diff === 0;
  }

  // ---------- Validação ----------
  // ID público de 8 dígitos, para busca e login.
  function newCode() {
    const taken = new Set(Q.D.PLAYERS.map((p) => Q.playerCode(p.id)));
    let code;
    do { code = String(10000000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 90000000)); } while (taken.has(code));
    return code;
  }
  const fmtCode = (c) => (c ? String(c).replace(/^(\d{4})(\d{4})$/, '$1 $2') : '');
  function ageFrom(iso) {
    const d = new Date(iso + 'T00:00:00'); if (isNaN(d)) return -1;
    const now = new Date(); let a = now.getFullYear() - d.getFullYear();
    if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--;
    return a;
  }
  const check = {
    name(v) { v = v.trim(); if (!v) return 'Digite como quer aparecer para os rivais.'; if (v.length < 2) return 'Use pelo menos 2 letras.'; return ''; },
    email(v) { v = v.trim(); if (!v) return 'O e-mail é obrigatório.'; if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Confira o e-mail, parece ter algo errado.'; return ''; },
    password(v) {
      if (!v) return 'Crie uma senha.';
      if (v.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
      if (!/[A-Za-zÀ-ÿ]/.test(v) || !/\d/.test(v)) return 'Misture letras e números.';
      return '';
    },
    birth(v) {
      if (!v) return 'Informe sua data de nascimento.';
      const a = ageFrom(v);
      if (a < 0 || a > 120) return 'Confira a data de nascimento.';
      if (a < MIN_AGE) return `O Quest é para maiores de ${MIN_AGE} anos.`;
      return '';
    }
  };
  // -1 vazia; 0 fraca; 1 razoável; 2 boa; 3 forte
  function strength(v) {
    if (!v) return -1;
    if (check.password(v)) return 0;
    let s = 1;
    if (v.length >= 12) s++;
    if ((/[a-z]/.test(v) && /[A-Z]/.test(v)) || /[^A-Za-z0-9]/.test(v)) s++;
    return Math.min(3, s);
  }

  // ---------- Sessão ----------
  const S = () => Q.S;
  const hasAccount = () => !!(S().me && S().account);
  // Contas antigas (com @usuário) ganham um ID na primeira abertura.
  function migrate() {
    const s = S(); if (!s.me) return;
    if (!s.me.code) { s.me.code = (s.account && s.account.code) || newCode(); Q.save(); }
    if (s.account && !s.account.code) { s.account.code = s.me.code; Q.save(); }
  }
  function loggedIn() {
    if (!S().me) return false;
    if (!S().account) return true; // perfis criados antes das contas
    try { const v = localStorage.getItem(SESSION); return v === S().account.code || (!!S().account.username && v === S().account.username); } catch { return true; }
  }
  function startSession() { try { localStorage.setItem(SESSION, S().account.code); } catch { /* sem armazenamento */ } }
  function logout() { try { localStorage.removeItem(SESSION); } catch { /* sem armazenamento */ } if (S().account && S().account.provider && Q.auth) Q.auth.logout(S().account.provider); }

  // Login por e-mail ou @usuário + senha.
  async function login(id, password) {
    const a = S().account; id = id.trim().toLowerCase();
    const digits = id.replace(/[\s#]/g, '');
    if (!a || (id !== (a.email || '').toLowerCase() && digits !== a.code)) return 'Não encontramos essa conta neste navegador.';
    if (!a.password) return `Essa conta entra com ${a.provider === 'google' ? 'Google' : 'Facebook'}. Use o botão acima.`;
    if (!(await checkPassword(password, a.password))) return 'Senha incorreta.';
    startSession(); return '';
  }
  function loginSocial(u) {
    const a = S().account;
    if (!a || a.provider !== u.provider || a.providerId !== u.id) return 'Essa conta não é a deste navegador.';
    startSession(); return '';
  }
  async function changePassword(current, next) {
    const a = S().account;
    if (a.password && !(await checkPassword(current, a.password))) return 'A senha atual está incorreta.';
    const e = check.password(next); if (e) return e;
    a.password = await hashPassword(next); Q.save(); return '';
  }

  Q.account = { check, strength, newCode, fmtCode, migrate, ageFrom, hashPassword, hasAccount, loggedIn, startSession, logout, login, loginSocial, changePassword, MIN_AGE };
})();
