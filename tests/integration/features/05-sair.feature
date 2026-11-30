# language: pt
Funcionalidade: US05 · Encerramento de sessão
  Como usuário de um computador compartilhado
  Quero encerrar a sessão
  Para proteger meus dados

  Cenário: CT-07 • Sessão revogada
    Dado um turista já cadastrado
    Quando sai da conta
    Então o cookie anterior não permite consultar a conta
