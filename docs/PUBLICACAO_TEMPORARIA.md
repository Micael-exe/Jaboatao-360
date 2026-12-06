# Publicação temporária do Jaboatão 360

O endereço que a equipe divulga é o domínio de produção da Vercel. O navegador acessa as páginas e a API por esse domínio. A Vercel encaminha `/api/*` para o Render, e só a API se conecta ao MySQL e à Abstract.

## 1. Preparar o MySQL

Abra [Enzonic Databases](https://databases.enzonic.com/), escolha **Create a free database**, crie sua conta e selecione o plano **Free** e o motor **MySQL 8.4**. O plano permite acesso externo com TLS, sem cartão ou período de avaliação. Aguarde a instância ficar pronta e abra os dados de conexão. Use o hostname público informado pelo painel para a verificação do certificado.

Copie host, porta, usuário, senha e nome do banco. Se o painel apresentar uma URI no formato `mysql://usuario:senha@host:porta/banco`, os campos correspondem a esses cinco valores. Prefira copiar cada campo individualmente. A conta usada pela migração precisa poder criar e alterar tabelas dentro desse banco. As migrações do projeto preparam a estrutura e os locais iniciais; contas do notebook só aparecem na nuvem se forem importadas.

## 2. Publicar a API no Render

Extraia os arquivos na raiz do repositório e envie as alterações para a branch da apresentação. Crie sua conta em [Render](https://dashboard.render.com/) e conecte o GitHub da equipe. Em **New → Web Service**, conecte o repositório do GitHub e escolha essa branch. Selecione **Node** e a instância **Free**. Deixe **Root Directory** vazio. A compilação importa arquivos de `backend`, `src` e `frontend/src`.

| Campo | Valor |
|---|---|
| Branch | `deploy/apresentacao-vercel-render` |
| Auto-Deploy | **On Commit** |
| Build Command | `cd backend && npm ci --include=dev && npm run build` |
| Start Command | `cd backend && npm run migrate:dist && npm run start:dist` |
| Health Check Path | `/api/sessao` |
| NODE_VERSION | `22.23.5` (versão usada na CI relatada pela equipe) |
| NODE_ENV | `production` |
| DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD | Valores da conexão MySQL da Enzonic, cada um em uma variável |
| ABSTRACT_API_KEY | Chave da equipe para a API de reputação de e-mail da Abstract |
| PUBLIC_APP_ORIGIN | Endereço HTTPS de produção da Vercel, por exemplo `https://seu-projeto.vercel.app`. Configure o valor definitivo no passo 3. |

Em produção, o backend exige TLS e verifica a cadeia de certificação e o hostname com as autoridades confiáveis do Node.js. Se configurou `DB_SSL_CA_FILE` para o provedor anterior, remova essa variável do Render antes do deploy. A conexão da Enzonic usa um certificado público. Deixe o Render fornecer `PORT`. Use as credenciais e a chave da Abstract apenas nas configurações da API. No notebook, mantenha seu ambiente de desenvolvimento com a configuração local habitual.

Publique e aguarde **Banco atualizado.** e a mensagem de que a API está ouvindo. Guarde a URL HTTPS atribuída ao serviço. Uma visita a `/api/sessao` por uma janela anônima deve retornar `null` em JSON. O login será conferido pelo domínio da Vercel.

## 3. Publicar o frontend na Vercel

Em `frontend/vercel.json`, substitua **apenas** `SUBSTITUA-PELO-SEU-SERVICO.onrender.com` pelo domínio real do Render. Preserve `/api/:path*` e a ordem das duas regras. Faça commit e push dessa edição.

Em [Vercel](https://vercel.com/signup), escolha Hobby para o projeto acadêmico, conecte o GitHub e abra **Add New → Project**. Importe o mesmo repositório. Use **Vite**, **Root Directory** `frontend`, **Install Command** `npm ci --include=dev`, **Build Command** `npm run build`, **Output Directory** `dist` e Node **22.x**. Habilite a inclusão de arquivos fora da raiz do frontend no build, porque ele importa `src/regras.mjs`. Em **Settings → Environments → Production → Branch Tracking**, salve `deploy/apresentacao-vercel-render`. Após salvar, envie um commit nessa branch para gerar e verificar o primeiro deploy automático de produção. As variáveis do banco e da Abstract pertencem ao Render. O catálogo demonstrativo já funciona com `VITE_MAPA_LOCAIS_URL` vazio.

Copie o domínio de **Production** realmente atribuído. No Render, ajuste `PUBLIC_APP_ORIGIN` para esse endereço HTTPS e aplique com redeploy. A API compara a origem do navegador com esse valor nos pedidos de alteração. Use sempre esse domínio para apresentar e enviar o link aos colegas. Um domínio próprio exige a atualização do mesmo valor.

## 4. Conferir a apresentação

1. Abra o domínio da Vercel em janela anônima e visite `/api/sessao`. Espere `null` em JSON. Se aparecer HTML, confira a primeira regra do `vercel.json`, a branch e o redeploy.
2. Cadastre uma conta com um e-mail real disponível para a demonstração. Saia, entre novamente na categoria correta, abra `/perfil` diretamente e atualize com F5. Esse fluxo confere Abstract, proxy, sessão e banco. Se receber **Origem inválida**, compare o endereço da barra do navegador com `PUBLIC_APP_ORIGIN`.
3. Prepare uma conta de cada categoria. Confirme que o empreendedor abre **Negócio** e que a empresa abre **Empresa**. Crie um roteiro, salve, saia da conta e confirme sua presença após novo login. As migrações criam a estrutura e o catálogo inicial. Cadastros do notebook exigem importação separada para aparecer na nuvem.
4. Antes da apresentação, acesse `/api/sessao` e faça um login. O Render Free pode suspender o serviço após 15 minutos sem tráfego e a retomada pode levar cerca de um minuto. Rotas pelas ruas dependem da disponibilidade do OSRM. Para a demonstração curta, confira o trajeto escolhido com antecedência.

Depois da apresentação, caso a equipe queira encerrar o ambiente, exporte primeiro os dados que deseja conservar. O funcionamento local continua com as configurações habituais no ambiente de desenvolvimento.

## Atualizações automáticas

No GitHub, confira o último commit da branch da apresentação. Um push nela aciona o Render (Settings → Auto-Deploy → On Commit) e a Vercel (Production → Branch Tracking). Compare o commit em Render → Events e Vercel → Deployments. Para exercitar o fluxo sem mudar a aplicação, faça um pequeno ajuste no texto da interface e envie o commit. O banco permanece na Enzonic. Novas tabelas e colunas são publicadas em uma nova migração SQL versionada no repositório e aplicadas pelo Start Command do Render.

## Limites para a apresentação

A Vercel Hobby atende ao projeto acadêmico de uso pessoal e não comercial. No Render, use o workspace gratuito e o Web Service Free, sem recursos pagos nem método de pagamento para excedentes. As 750 horas mensais gratuitas são compartilhadas no workspace. Ao atingir a cota, a disponibilidade pode ser suspensa. Na Enzonic, o plano gratuito anuncia 3 GB por banco e pausa o processamento depois de cinco minutos sem conexões; os dados são preservados. Faça login alguns minutos antes de apresentar para exercitar tanto a API quanto o banco. Confira também a cota da chave da Abstract antes de demonstrar o cadastro.

- [Enzonic Databases](https://databases.enzonic.com/)
- [Render Free](https://render.com/docs/free)
- [Vercel Hobby](https://vercel.com/docs/plans/hobby)
