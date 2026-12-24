// Login com Google e Facebook.
// Cole aqui os IDs das suas contas de desenvolvedor. Enquanto um ID estiver vazio,
// o botão dele não aparece e o jogo segue funcionando só com nome e e-mail.
//
// Google: console.cloud.google.com → APIs e serviços → Credenciais →
//   "ID do cliente OAuth" do tipo "Aplicativo da Web". Em "Origens JavaScript
//   autorizadas" adicione http://localhost:8000 e o endereço publicado do jogo.
// Facebook: developers.facebook.com → Criar app → caso de uso "Login do Facebook".
//   Em Configurações → Básico copie o "ID do aplicativo" e adicione o domínio do
//   jogo; em Login do Facebook → Configurações, adicione o endereço em
//   "URIs de redirecionamento do OAuth válidos".
//
// O login acontece no navegador e só preenche o perfil (nome, e-mail e foto).
// Não há servidor conferindo o token, então ele não protege nada além disso.
window.QAUTH = {
  googleClientId: '856266783097-jjfn03u7uoqpspl0c4vfrkmoba9a1jo3.apps.googleusercontent.com',
  facebookAppId: '1742902867218608'
};
