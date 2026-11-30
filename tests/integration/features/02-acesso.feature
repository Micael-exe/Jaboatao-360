# language: pt
Funcionalidade: US02 · Acesso
  Como titular da conta
  Quero entrar com minha senha
  Para recuperar meus dados

  Cenário: CT-04 • Credencial incorreta
    Dado um turista já cadastrado
    Quando tenta entrar com uma senha incorreta
    Então recebe 401 e nenhuma nova sessão
