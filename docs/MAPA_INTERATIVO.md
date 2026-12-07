# Mapa interativo do Jaboatão 360

Em **Roteiros → Descobrir lugares e montar roteiro**, a pessoa filtra os interesses com **Sim** ou **Não**, escolhe lugares pelas fotos e define a partida pelo GPS ou por um ponto no mapa. O roteiro mostra o trajeto de carro pelas ruas, as paradas numeradas e os horários sugeridos. Se uma visita inteira não couber no horário de funcionamento, o lugar aparece fora do trajeto com o motivo.

## Como executar a demonstração

Prepare o MySQL, aplique as migrações e inicie a API e o frontend seguindo os [primeiros passos do README](../README.md#primeiros-passos). Entre com uma conta cadastrada para acessar o mapa.

Abra o endereço indicado pelo Vite e acesse **Roteiros → Descobrir lugares e montar roteiro** para o planejamento ou **Mapa** para explorar a cidade. A página Mapa carrega os 23 pontos reais do arquivo público. Em Roteiros, deixar `VITE_MAPA_LOCAIS_URL` em branco mantém o catálogo de demonstração. A rede neural também já acompanha o código e roda no navegador. A conexão com a internet permite carregar as fotos externas, o mapa do OpenStreetMap e as rotas do OSRM.

Para conferir o fluxo durante o dia, marque **Sim** em **Praias**, clique em **Ver lugares** e escolha duas fotos com **Quero visitar**. Clique em **Montar roteiro**, selecione **Escolher no mapa**, marque um ponto próximo às praias e clique em **Gerar roteiro**. O mapa e a lista devem mostrar a mesma ordem. Para usar o GPS, abra o site em HTTPS ou em `localhost` e permita o acesso à localização.

## Como conectar os locais da equipe

Copie `frontend/.env.example` para `frontend/.env.local` e defina as variáveis conforme o ambiente.

| Variável | O que configurar |
| --- | --- |
| `VITE_MAPA_LOCAIS_URL` | Recurso JSON do planejador de Roteiros. Use `/dados/locais-jaboatao.json` para carregar o mesmo catálogo da página Mapa. Se estiver em outro domínio, a API precisa permitir a leitura pelo navegador do site (CORS). |
| `VITE_MAPA_OSRM_URL` | Endereço base do servidor que calcula os trajetos. A demonstração já usa um servidor público. Para usar uma instância própria, ela deve ter cobertura de Jaboatão e oferecer os serviços `table` e `route` com o perfil `driving`. |

A API pode devolver uma lista ou um objeto com a lista na chave `locais`. Cada lugar precisa de um `id`, um `nome`, uma lista de `tags` e coordenadas numéricas em `lat` e `lng`. O exemplo abaixo representa um museu fictício.

```json
[
  {
    "id": "museu-exemplo",
    "nome": "Museu de exemplo",
    "tags": ["Museu"],
    "lat": -8.17,
    "lng": -34.92,
    "foto": "/fotos/museu.webp",
    "duracaoMin": 30,
    "horarios": {
      "0": [],
      "1": [["10:00", "14:00"]],
      "2": [["10:00", "14:00"]],
      "3": [["10:00", "14:00"]],
      "4": [["10:00", "14:00"]],
      "5": [["10:00", "14:00"]],
      "6": [["12:00", "15:00"]]
    }
  }
]
```

Use em `foto` a imagem escolhida pela equipe. Um caminho relativo é resolvido a partir da URL da API. Em `horarios`, os dias vão de `0` (domingo) a `6` (sábado). Uma lista vazia indica que o local fecha naquele dia. Um dia omitido aparece como **Horário a confirmar**. Para uma pausa de almoço, envie dois intervalos no mesmo dia.

Depois de mudar as variáveis, reinicie `npm run dev`. Para publicar, defina as variáveis no ambiente de compilação e execute `npm run build` na pasta `frontend`.

## 1. Filtrar por interesse

A primeira tela terá o título **Filtro de interesses** e a instrução **“Marque Sim para o que te interessa neste passeio e Não para o que prefere deixar de fora.”** Cada linha terá duas opções. Marcar uma delas substituirá a resposta anterior apenas naquela linha.

| Interesse | Tenho interesse | Prefiro deixar de fora |
| --- | --- | --- |
| Praias | ( ) Sim | ( ) Não |
| Shoppings | ( ) Sim | ( ) Não |
| Museus | ( ) Sim | ( ) Não |
| Artesanato | ( ) Sim | ( ) Não |
| Restaurantes | ( ) Sim | ( ) Não |
| Bares | ( ) Sim | ( ) Não |
| Outros | ( ) Sim | ( ) Não |

**Outros** reúne as categorias de interesse cadastradas na API que vão além das seis listadas. Se a equipe cadastrar **Parques**, por exemplo, marcar **Sim** em **Outros** permitirá ver fotos de parques. Novas categorias de interesse entrarão nesse grupo automaticamente.

**Regras propostas para o filtro.** Todas as linhas começarão em branco. Com pelo menos um **Sim**, a pessoa poderá tocar em **Ver lugares**. Uma categoria em branco ficará sem preferência. Se todas estiverem em branco ou marcadas como **Não**, a tela orientará a pessoa a marcar ao menos um interesse para ver as fotos.

Cada categoria corresponderá a uma tag no back-end. A resposta em **Outros** valerá para todas as categorias desse grupo. Para aparecer nos cartões, um lugar deverá ter ao menos uma tag marcada como **Sim**. Uma tag marcada como **Não** excluirá o lugar deste passeio, inclusive quando ele tiver outra tag marcada como **Sim**. Por exemplo, quem marcar **Sim** para Museus e Artesanato e **Não** para Bares verá museus e feiras de artesanato. Um museu também classificado como artesanato aparecerá uma única vez. Um local classificado como artesanato e bar ficará fora da lista.

Se nenhum lugar atender às respostas, o mapa manterá as escolhas e oferecerá **Alterar interesses**. Se a API falhar, a tela oferecerá **Tentar novamente** com as mesmas respostas.

## 2. Escolher pelas fotos e decidir quando parar

No primeiro cartão, duas setas cinza apontam para os lados, com um rótulo acima de cada seta. A esquerda indica pular e a direita indica visitar. As setas pulsam lentamente e ficam estáticas quando a pessoa prefere movimento reduzido. Um arrasto horizontal confirmado, as setas do teclado ou os botões **Pular** e **Quero visitar** dispensam a dica. Um gesto cancelado mantém a orientação. Ao rever cartões do mesmo passeio, a dica continua dispensada. Iniciar uma nova descoberta volta a exibi-la.


Cada cartão representará **um lugar**. A foto de destaque será a que a equipe pré-selecionou para aquele local. O nome e o tema ficarão visíveis junto à imagem para a pessoa saber o que está escolhendo. Mesmo que o local tenha várias fotos na API, um gesto registrará uma única decisão sobre o lugar.

| Ação | O que acontece |
| --- | --- |
| Deslizar para a direita ou tocar em **Quero visitar** | Guarda o lugar para este passeio, atualiza a contagem e mostra o próximo cartão. |
| Deslizar para a esquerda ou tocar em **Pular** | Deixa o lugar fora deste passeio e mostra o próximo cartão. |

Os dois botões também poderão ser usados com o teclado. A tela mostrará o progresso, por exemplo, **8 de 12 lugares vistos · 3 escolhidos**. A partir da primeira escolha, o botão **Montar roteiro** permitirá encerrar a seleção. Nesse exemplo, tocar no botão enviará somente os três escolhidos. Os quatro cartões ainda por ver ficarão fora do cálculo.

Ao terminar o último cartão, a tela seguirá para o ponto de partida se houver algum lugar escolhido. Se a pessoa tiver pulado todos, poderá **Rever os lugares** ou **Alterar interesses**. A seleção de um único lugar também será válida. Nesse caso, o mapa calculará a ida direta e verificará se a visita cabe no horário de funcionamento.

## 3. Definir de onde e quando sair

A pessoa poderá tocar em **Usar minha localização** ou **Escolher no mapa**. A primeira opção pedirá permissão para usar a posição do aparelho. A segunda permitirá marcar e confirmar outro ponto, como o hotel de onde a pessoa pretende sair. Se ela já tiver indicado um ponto de partida, o mapa o mostrará para confirmação. Se o aparelho não conseguir obter a posição, a escolha manual continuará disponível e os lugares escolhidos serão mantidos.

Para esta proposta, o cálculo usará como referência a **saída agora**, no horário local de Jaboatão. A tela mostrará essa referência antes de gerar o roteiro. Ela importa porque sair às 9h e sair às 16h do mesmo ponto pode mudar a ordem das visitas e quais paradas ainda cabem no dia.

## 4. Transformar as escolhas em um roteiro viável

A rede neural receberá o ponto de partida, a data e a hora de saída e os lugares escolhidos. Para cada lugar, receberá também os horários de funcionamento por dia da semana e a indicação de **aberto** ou **fechado** no momento da consulta. O serviço de roteiros usará os horários cadastrados na API e a hora local de Jaboatão para determinar essa indicação. Para planejar cada parada, levará em conta o horário previsto de chegada e as estimativas de percurso e de duração da visita.

**Exemplo de funcionamento de um museu**

| Dia da semana | Funcionamento |
| --- | --- |
| Segunda a sexta-feira | Das 10:00 às 14:00 |
| Sábado | Das 12:00 às 15:00 |
| Domingo | Fechado o dia inteiro |

1. **Comparar ordens de visita.** A rede sugerirá sequências considerando o tempo de percurso desde a origem e entre as paradas. O cálculo usará o caminho percorrível para o meio de transporte adotado. Dois pontos próximos no mapa podem exigir uma volta longa pelas ruas. Um local mais distante também poderá vir primeiro se fechar mais cedo.
2. **Consultar o dia da visita.** O cálculo usará o horário correspondente ao dia de cada parada. No museu do exemplo, às 11:00 de sexta-feira a indicação será **Aberto até as 14:00**. Às 11:00 de sábado, será **Fechado agora. Abre às 12:00**. No domingo, o museu aparecerá entre os lugares escolhidos com o aviso **Fechado aos domingos** e ficará fora do trajeto daquele dia.
3. **Conferir se a visita cabe inteira.** No sábado, uma chegada às 11:50 permitirá sugerir o início às 12:00, com dez minutos de espera. Para uma visita de meia hora, o último início possível será às 14:30. Às 14:45 o museu ainda estará aberto, mas restarão apenas 15 minutos. Nesse caso, o serviço tentará antecipar a parada. Se houver uma pausa no funcionamento, a visita deverá caber inteira em um dos períodos abertos. A saída de cada parada servirá de base para calcular a próxima chegada.
4. **Escolher a sequência.** A prioridade proposta é acomodar o maior número de lugares escolhidos enquanto estiverem abertos. Entre sequências que atendam ao mesmo número de lugares, terá preferência a de menor tempo somado de deslocamento e espera.

Aqui, **horário sugerido** significa a hora de iniciar a visita que melhor se encaixa naquele passeio. A indicação levará em conta as paradas anteriores e o funcionamento do local. Quando faltar o horário de um lugar, ele aparecerá entre os escolhidos com **Horário a confirmar**. Quando houver horário conhecido, mas nenhuma visita couber no período aberto, a tela mostrará o motivo ao lado do lugar. Assim, a pessoa saberá o que aconteceu com cada escolha.

## 5. Ler o resultado no mapa

O mapa mostrará o ponto de partida, o traçado do percurso e as paradas numeradas na ordem sugerida. A lista abaixo seguirá a mesma numeração. Ao tocar em um marcador, a pessoa verá o nome do lugar, se ele está aberto ou fechado naquele momento, os horários por dia da semana, o tempo estimado desde o ponto anterior e o início sugerido da visita. Quando houver espera até a abertura, a lista mostrará tanto a chegada prevista quanto o início da visita.

Se nenhuma visita couber nos horários disponíveis, a tela mostrará os lugares escolhidos com seus motivos e oferecerá **Rever escolhas**. Se o serviço de rotas estiver indisponível, a pessoa poderá tentar o cálculo novamente com a mesma origem e seleção.

**Exemplo de leitura com horários fictícios.** Uma pessoa marca **Sim** para Museus e Artesanato, escolhe o museu do exemplo e uma feira de artesanato e sai às 13:00 de sexta-feira. O museu fecha às 14:00 e a feira às 17:00. A visita prevista é de 30 minutos em cada local. Da origem, são 5 minutos até a feira ou 20 até o museu. Entre os dois, são 15 minutos.

| Parada | Funcionamento | Visita sugerida | Motivo da ordem |
| --- | --- | --- | --- |
| 1. Museu | 10:00 às 14:00 | 13:20 às 13:50 | A visita cabe inteira antes do fechamento. |
| 2. Feira | 09:00 às 17:00 | 14:05 às 14:35 | Após o museu, ainda há tempo para visitar a feira. |

Começando pela feira, a pessoa sairia de lá às 13:35 e chegaria ao museu às 13:50, com apenas dez minutos para uma visita de meia hora.

## Ordem de implementação e verificação

| Etapa | O que entregar | Como verificar antes de avançar |
| --- | --- | --- |
| 1. Filtro | Associar as respostas Sim e Não de cada categoria às tags da API. | Marcar Sim para Museus e Artesanato e Não para Bares. Conferir se um museu de artesanato aparece uma vez e se um bar com artesanato fica fora da lista. |
| 2. Cartões | Transformar os locais filtrados em cartões e reunir os identificadores dos escolhidos. | Escolher um local à direita, pular outro à esquerda e encerrar antes do último cartão. Apenas o primeiro deve seguir para o roteiro. |
| 3. Origem e cálculo | Usar a seleção da etapa anterior, confirmar a origem e validar as sequências sugeridas pela rede. | Recusar o acesso à localização, marcar a origem manualmente e reproduzir o exemplo do museu e da feira. |
| 4. Resultado | Usar a sequência validada para desenhar o percurso e preencher a lista de horários. | Conferir se mapa e lista mostram a mesma ordem e se cada lugar escolhido tem uma parada ou uma explicação visível. |

O cálculo implementado considera saída imediata no fuso de Recife e deslocamento de carro. A API pode informar a duração da visita em minutos no campo `duracaoMin`. Quando esse valor estiver ausente ou for inválido, o planejador usará 30 minutos.

## Apresentação da tela (projeto 1.8)

O topo de `/mapa` usa a foto panorâmica da Home, um degradê verde para a leitura do título e a Navbar adaptativa. Em telas largas, o índice das quatro etapas fica à esquerda e acompanha a rolagem. No celular, ele fica acima do conteúdo. A etapa atual recebe destaque visual e continua identificada para leitores de tela por `aria-current="step"`.

A coluna principal reúne o filtro, a seleção de fotos, a partida ou o resultado, conforme a etapa. Ao avançar, o foco vai para o título dessa área. Os controles **Sim** e **Não** têm área de toque de pelo menos 44 px. A seleção, o GPS, os horários, o Leaflet e o cálculo de rotas seguem o fluxo descrito nas seções 1 a 5.

| Arquivo | Papel na apresentação |
|---|---|
| `frontend/src/pages/Mapa.jsx` e `Mapa.css` | Estrutura das etapas, índice responsivo e painel de trabalho. |
| `frontend/src/components/PaginaGuia.jsx` e `frontend/src/pages/Guia.css` | Cabeçalho, largura de leitura e cores compartilhadas com as telas de Roteiros e Comércio. |

## Salvar o passeio na conta (projeto 1.9)

Depois de gerar um passeio com ao menos uma visita, use **Salvar em Meus roteiros**. Abra a tela **Roteiros** para consultar ou editar o passeio. A conta guarda a data local de Recife, a ordem, o horário sugerido e a referência de cada parada. Para os locais fornecidos por um catálogo externo, guarda também o nome apresentado no momento da escolha.

O ponto de partida, a posição do GPS, o desenho do trajeto e os locais que ficaram fora do passeio são usados apenas durante o planejamento. O botão confirma a gravação após a resposta da API e permite tentar novamente em caso de falha.

## Histórico de versões

Na atualização da versão 0.1 para a 0.2, a documentação do mapa interativo foi aprofundada. O foco foi definir as regras com mais rigor e reduzir ao máximo as chances de erros ou alucinações ao projetar e codificar a funcionalidade descrita no documento.

Na versão 1.8 do projeto, a tela recebeu a apresentação descrita acima. Os três testes de interface do mapa passaram na suíte do frontend.

Na versão 1.9, o resultado do mapa passou a poder ser salvo na conta e reaberto na tela de Roteiros.
 
## Evidência de qualidade do planejamento

Os casos CT-09 e CT-10 em `tests/unit/planejamento.test.mjs` verificam a visita que termina um minuto antes, no minuto exato ou um minuto após o fechamento, além de turnos noturnos e paradas sem duplicação. A suíte de cobertura mede `planejar.js` e `horarios.js` junto dos demais serviços centrais. A suíte de prévia de imagem em `frontend/src/mapa/ExplorarMapa.test.jsx` usa um relógio simulado para verificar o intervalo de 1.000 ms, a saída, os filtros e os marcadores. Os cenários da exploração estão em `frontend/src/pages/Mapa.test.jsx`. O fluxo guiado está em `frontend/src/mapa/DescobrirRoteiro.jsx` e os testes de interface em `frontend/src/pages/RoteirosDescoberta.test.jsx`. Consulte a [seção 21 da documentação](DOCUMENTACAO.md#21-entrega-de-engenharia-de-requisitos-testes-e-qualidade) e a [medição por módulo](evidencias/medicao.json).

## Exploração em lista e mapa

O cabeçalho de `/mapa` usa a foto da Home. A exploração abre diretamente. A busca e os filtros de categoria aparecem antes do mapa. Em telas a partir de 850 px, a lista de locais fica à esquerda e o mapa à direita. Em larguras menores, o mapa fica acima da lista. Quando as categorias excedem a largura disponível, a faixa permite rolagem horizontal.

| Elemento | Apresentação e uso |
|---|---|
| Marcadores | Cada local com coordenadas recebe um ícone de sua categoria em verde-maré (`--h-verde`, `#12665d`). A lista usa o mesmo desenho junto ao nome, inclusive nos resultados sem coordenadas. O ícone acompanha a categoria do local quando os filtros ou a ordenação mudam. O marcador do local selecionado ganha fundo verde-escuro. |
| Lista e ficha | A lista mostra nome, categoria, bairro e distância quando disponíveis. Após um segundo com o mouse sobre um resultado em **Locais encontrados**, a foto do catálogo aparece logo abaixo dele. A pessoa pode mover o mouse do nome para a imagem. Sair da imagem ou do item fecha a prévia imediatamente. Passar rapidamente pela lista cancela a espera. Entradas sem foto e imagens que falham ao carregar continuam disponíveis para seleção. O toque e os marcadores do mapa abrem a ficha pelo clique. A seleção pela lista leva o foco ao título da ficha. Selecionar um marcador abre seu balão e a mesma ficha. Os locais sem coordenadas continuam disponíveis em um grupo próprio. |
| Partida e trajeto | O marcador circular azul identifica a partida. O controle **Enquadrar todos os pontos** fica sobre o mapa. A ficha permite escolher a partida, traçar ou remover a rota e consultar as estimativas de distância e tempo. |
| Planejamento | A página **Roteiros** reúne a descoberta por interesses, a montagem manual e os roteiros prontos. Nos cartões do passeio personalizado, os botões **Pular** e **Quero visitar** acompanham o gesto de deslizar e as setas do teclado. No roteiro calculado, os números continuam indicando a ordem das visitas. |

Os símbolos ficam no arquivo local `frontend/src/mapa/icones-locais.svg`. Gastronomia usa garfo e faca, compras (shopping, comércio e artesanato) usa bolsa e hospedagem usa cama. Bar, parque, museu e patrimônio têm desenhos próprios. Praia usa guarda-sol, aventura usa vela e demais locais usam um pino. Ao selecionar um local, o símbolo fica branco sobre o verde-escuro para manter o contraste. O frontend carrega os ícones junto com a aplicação.

Os pictogramas de gastronomia, compras, hospedagem, bar, parque, museu e patrimônio seguem os *pinlets* do Google Maps. Os símbolos complementares foram desenhados para o projeto. [Catálogo de ícones do Google Maps](https://developers.google.com/maps/documentation/places/web-service/icons) · [Arquivos vetoriais de referência](https://github.com/sine-zhang/travelfinder/tree/2cc525dbb5fbe0bb9b626660350f65f1ba213982/travelfinder-web/src/assets/icon)

Os estilos de exploração ficam em `frontend/src/mapa/ExplorarMapa.css`, os da escolha de roteiro em `EscolherRoteiro.css` e os dos cartões em `frontend/src/pages/Mapa-swipe.css`. Os rótulos e marcadores do mapa dispensam emojis. A interface utiliza as dependências já declaradas no frontend.

### Como conferir a apresentação

1. Abra **Mapa**, filtre por **Praias** e compare o guarda-sol da lista com o do mapa. Confira também o garfo e a faca em **Gastronomia**, a bolsa em **Shoppings** e a cama em **Hospedagem**. Abra um lugar pela lista e outro pelo marcador.
2. Na ficha de um local, marque a partida no mapa e trace o percurso. Confira a estimativa, remova a rota e use **Ver todos os locais** para restaurar os filtros.
3. No celular, percorra as categorias e confira o mapa acima dos resultados. No computador, role a lista ao lado do mapa.
4. Em **Roteiros → Ver roteiros prontos**, abra um roteiro sugerido. Volte e escolha **Descobrir lugares e montar roteiro** para conferir a seleção por cartões, a partida, o resultado e a opção de salvar.

**Verificação do redesign anterior.** O frontend passou no lint e nos 92 testes. O build de produção terminou com aviso de tamanho do pacote principal. No Edge, em janelas de 1380 × 900 e 390 × 844 px, foram conferidos a disposição da lista, a numeração, a busca sem resultados, os filtros, a seleção pelo marcador e pela lista, as opções de partida e o roteiro temático. A sessão, a posição do GPS e a resposta da rota foram simuladas. A conferência das imagens de ruas do OpenStreetMap depende de acesso ao serviço externo. O zoom continua disponível; a animação de zoom por CSS foi desligada na exploração para permitir trocar de modo durante o reenquadramento.

**Verificação dos ícones.** O lint, os 92 testes e o build do frontend passaram. No navegador, em larguras de 1380 e 390 px, foram conferidos o desenho e a cor dos símbolos, o destaque da seleção, os filtros e a abertura da ficha pelo marcador. A sessão, o GPS e a resposta de rota foram simulados nessa conferência.

### Aparência no modo escuro

O botão de lua ou sol da barra superior também controla a página Mapa. No modo escuro, filtros, campos de busca e controles usam a paleta verde-maré sobre fundos escuros. O filtro de cor da cartografia se aplica à camada de mosaicos do Leaflet. Fotografias dos locais conservam suas cores, e o marcador selecionado mantém destaque próprio. A preferência do navegador está descrita na [seção 23.4 da documentação](DOCUMENTACAO.md#234-tema-claro-e-escuro).

### Zoom no planejamento por descoberta

Em **Roteiros → Descobrir lugares e montar roteiro**, coloque o ponteiro sobre o mapa e use a roda do mouse para aproximar ou afastar. O mesmo controle funciona ao escolher a partida e ao consultar as paradas do roteiro gerado. Continuam disponíveis os controles de zoom do Leaflet e o reenquadramento inicial. O teste `frontend/src/mapa/MapaFolha.test.jsx` envia um evento de roda e verifica a mudança do nível de zoom.

### Geração e salvamento ao acessar pelo IP do notebook

Ao acessar o site por HTTP na rede local ou pelo Radmin VPN, a API do navegador `crypto.randomUUID()` pode ficar indisponível. O planejamento usava essa chamada ao exibir o resultado e novamente ao salvar cada parada. Isso podia apresentar uma falha de cálculo mesmo após o serviço de ruas responder. Agora o navegador gera os identificadores com 16 bytes de `crypto.getRandomValues()`, disponível também nesse tipo de acesso.

Na consulta da matriz de tempos do OSRM, as listas de origens e destinos usam ponto e vírgula literal entre os índices. Se a consulta falhar, o usuário pode tentar novamente com a partida e os lugares já selecionados.

**Como conferir.** Acesse o site pelo IP do notebook, abra **Roteiros → Descobrir lugares e montar roteiro** e escolha um local aberto com tempo para a visita. Em **Escolher no mapa**, use a roda do mouse, marque uma rua próxima e clique em **Gerar roteiro**. Confira o percurso, clique em **Salvar em Meus roteiros** e recarregue a página para conferir as paradas salvas. O cálculo pelas ruas precisa de acesso ao OSRM.

## Manutenção dos 23 locais reais

A lista de referência fica em `frontend/scripts/locais/selecao-23.json`. O identificador de cada local corresponde ao objeto do OpenStreetMap. A curadoria verifica a categoria, a unicidade do identificador e se as coordenadas estão dentro de Jaboatão dos Guararapes (código IBGE 2607901). O resultado publicado pelo frontend fica em `frontend/public/dados/locais-jaboatao.json`.

**Importação suspensa.** O importador experimental `frontend/scripts/atualizar-locais.mjs` procurava estabelecimentos em massa. A experiência trouxe poucos locais fotografados e várias lojas dentro de um mesmo shopping. Ele deve permanecer desativado. O comando `npm run atualizar:locais` chama `curar-locais.mjs`, que recompila apenas a seleção. O workflow de curadoria é manual e somente confere o catálogo.

### Fotografias exibidas

| Imagem anterior | Locais que receberam arquivo selecionado pela equipe |
|---|---|
| Vista aérea | Bar da Charque, Centro Empresarial Júlio e Rosa, Costa Mar Recife Hotel by Atlantica, Feirinha de Candeias, Hotel Comodoro, Praça de Massangana, Shopping Yapoatan, The Garden Open Mall e Vip Point |
| Foto de outra fonte | Multi Shopping Sul e Shopping Guararapes |

As 11 imagens ficam em `frontend/public/dados/fotos/`. A legenda informa que a seleção foi feita pela equipe. Praia de Candeias, a placa “Eu ♡ Jaboatão” e o Circo do Tirú mantêm fotos com suas fontes. Os nove outros pontos exibem um recorte aéreo centrado na coordenada e identificado como **Vista aérea**. A ficha informa a fonte do recorte. Imagens aéreas podem retratar levantamentos anteriores à situação atual.

Para trocar uma foto, salve o JPG ou PNG na pasta de fotos com nome em minúsculas e hífens. Localize a entrada pelo identificador em `selecao-23.json` e defina, por exemplo, `"imagem": {"tipo": "manual", "arquivo": "bar-da-charque.jpg"}`. Dentro de `frontend/`, execute:

```sh
npm run atualizar:locais
node scripts/curar-locais.mjs --conferir
```

Inclua a foto, a seleção e o JSON gerado no mesmo commit. O build da Vercel distribui esses arquivos junto com o frontend. A atualização é estática e dispensa migração de banco.

### Trajetos com os pontos reais

Em **Mapa**, selecione o destino, marque a partida ou use o GPS e clique em **Traçar rota de carro**. O OSRM calcula até a via acessível próxima ao ponto. Em shoppings e praças, o fim da linha pode ficar junto à rua enquanto o ícone fica dentro da área do local.

Em **Roteiros → Descobrir lugares e montar roteiro**, para usar esses mesmos pontos, defina `VITE_MAPA_LOCAIS_URL=/dados/locais-jaboatao.json` em `frontend/.env.local` e reinicie o Vite. Na Vercel, use o mesmo valor nas variáveis do frontend e gere um novo deploy. O planejamento considera as faixas semanais documentadas do Shopping Guararapes, do Multi Shopping Sul e da Feirinha de Candeias. Os dias sem informação ficam **a confirmar**. Isso permite traçar um caminho até qualquer ponto no Mapa e reservar horários no roteiro quando há dados suficientes.

**Conferência realizada.** De uma partida em Piedade (`-8.17510, -34.91660`), o serviço devolveu geometria pelas ruas, distância e duração para os 23 destinos. No planejador, uma partida simulada às 15h30 de terça-feira gerou três trechos reais na ordem Shopping Guararapes → Multi Shopping Sul → Feirinha de Candeias. A disponibilidade futura das rotas depende do serviço OSRM.
