# Plano 87 · Ilustrações originais e visualização de imagens no assistente

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Ajustar as imagens da criação de personagem passo-a-passo. Utilizar imagens originais das classes nas seleções e no background da descrição. Adicionar aos backgrounds de classe, subclasse, espécie e antecedente um botão com ícone de imagem que abre uma modal com a imagem completa e o nome do autor abaixo.

**Complemento:** Usar uma animação SVG de três pontos durante o carregamento de todas as imagens da criação de ficha. Quando o artista não estiver informado na fonte, exibir somente a imagem.

## Objetivo

Exibir as ilustrações originais de cada classe conforme o livro e a edição. Permitir que o jogador veja a arte inteira dos quatro tipos de escolha e o crédito correspondente. Mostrar o andamento do carregamento das imagens durante a criação da ficha.

## Como funciona hoje

- `Dados5e.artOf` prioriza o recorte de `ClassesDefault.png` para as 12 classes básicas, enquanto as demais ilustrações usam o campo `img` do cadastro.
- `artEl` e `hero` desenham os cartões, miniaturas e backgrounds no assistente. Os backgrounds recortam as imagens, e quando o carregamento falha aparece o ícone padrão da categoria.
- O importador `cadastros-imagens.mjs` já identifica a primeira imagem de cada registro, incluindo cópias. Os créditos existentes no campo `credit` dos arquivos fluff do 5etools ainda não são importados.
- A origem local em `../5etools-src` contém os caminhos das 456 entradas ilustradas do catálogo atual. Dessas, 293 têm crédito disponível pelo caminho da imagem. As 26 classes possuem ilustração original.

## Proposta

- Resolver as ilustrações pelo campo `img` da escolha, inclusive nos cartões da grade, coluna de cartões, background e opção Usar a ilustração da classe. Utilizar a URL existente do 5etools e o ícone padrão quando faltar ou falhar a imagem.
- No canto superior direito de cada background ilustrado, inserir um botão com ícone Lucide `image`, título e rótulo acessível Ver imagem completa. Mostrar o botão quando a imagem estiver disponível.
- Abrir uma modal acima do assistente com o nome da escolha, a mesma imagem do background em proporção original e sem cortes, e o crédito, quando informado, abaixo dela. A imagem deve caber na largura e altura disponíveis. Fechar pelo X, Esc ou clique fora, restaurando o foco ao botão e preservando a etapa e suas escolhas. Impedir que teclas da modal acionem o tabuleiro.
- Importar `imgCredit` opcional a partir de `credit` associado ao caminho exato de `img`, inclusive para cópias e variantes. Preservar os textos de crédito da fonte. Atualizar os JSON e JS dos quatro cadastros pelo importador de imagens, sem regerar os dados de regras. Registros antigos editados localmente herdam o crédito do padrão quando usam a mesma imagem, e registros sem crédito simplesmente não exibem legenda.
- Criar uma animação SVG reutilizável de três pontos, com movimento e tamanho proporcionais à área, exibida enquanto uma imagem estiver carregando. Aplicá-la aos cartões, miniaturas, backgrounds, modal de imagem completa, token do cabeçalho das etapas, arte e token da Aparência e imagens do Resumo. Usar o mesmo indicador durante a leitura e preparação de imagens nos editores de recorte e token 3D abertos pelo assistente.
- Detectar carregamento concluído e erro, inclusive para imagens em cache. Remover a animação ao concluir ou falhar. Para erro, manter o ícone padrão ou, no token, a inicial e a cor existentes. Na modal, apresentar mensagem clara se a imagem falhar durante a abertura. Imagens sem fonte não exibem indicador. Respeitar a preferência de movimento reduzido e preservar o enquadramento e espaço reservado de cada imagem.

## Perguntas para o usuário

1. Carregamento: o usuário solicitou a animação SVG de três pontos para todas as imagens da criação de ficha. Em caso de falha, adotar o ícone padrão da categoria.
2. Créditos ausentes: o usuário escolheu exibir somente a imagem, sem legenda de autoria.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `tools/cadastros-imagens.mjs`, `data/cadastros/{classes,subclasses,species,backgrounds}.{json,js}` | Importação e armazenamento de `imgCredit` sem alterar os caminhos atuais. |
| `js/dados5e.js` | Resolver ilustração original e crédito, recuperar crédito para registros locais compatíveis e baixar a imagem original para a Aparência. |
| `js/assistente5e.js`, `css/ficha5e.css` | Backgrounds e cartões originais, modal, carregamento, estados de erro e prévias. |
| `js/util.js`, `css/style.css`, `src/ui/AssistantSteps.svelte`, `js/sheetart.js`, `js/token3d.js` | Indicador SVG compartilhado e sua utilização nas imagens e nos editores chamados pelo assistente. |
| `.claude/testes/assist5e.js`, `.claude/testes/assist5e_mesa.js`, `tests/browser.mjs` | Atualizar testes que dependiam da folha local e testá-los com respostas de imagem controladas, incluindo atraso, cache e falha. |

## Tutorial, wiki e README

- Incluir um passo sobre visualizar a arte completa e o crédito no tutorial, com sua ação de teste correspondente em `walk.js`.
- Incluir uma seção sobre as ilustrações do assistente na wiki, com link no índice, e mencionar o recurso na linha de criação de fichas D&D 5e do README.

## Testes

- Conferir que o importador preserva todos os caminhos e demais campos nos quatro cadastros, e que os pares imagem/crédito correspondem ao 5etools local. Confirmar paridade entre os JSON e JS.
- Verificar a imagem original nos cartões e backgrounds de classes de 2014 e 2024 e na opção Usar a ilustração da classe.
- Abrir a modal nos quatro tipos de escolha com crédito disponível, conferir imagem completa, autoria e retorno ao assistente. Verificar registro ilustrado sem crédito, registro sem imagem e falha de carregamento.
- Testar a animação com carregamento atrasado, carregamento em cache e erro em todos os tipos de visualização do assistente. Conferir que a animação acaba e que trocar de etapa ou escolha durante o carregamento não deixa indicadores ou modais antigos.
- Conferir a modal e o indicador em telas desktop e estreitas, na página de criação de fichas, na mesa e na prévia de subir de nível. Verificar as imagens do personagem e token e o fluxo de recorte/3D na Aparência.
- Executar `npm run build`, `npm run typecheck`, `npm test`, e os testes de navegador `assist5e`, `assist5e_mesa` e `walk` no Edge headless. O tutorial deve terminar em Pronto sem erros. Finalizar com zero processos de teste em execução.

## Resultado

Implementado em 19/12/2026.

- Imagens originais nas seleções e nos backgrounds de classes, e na opção Usar a ilustração da classe. Botão de imagem nos quatro backgrounds ilustrados, com modal responsiva, crédito opcional e fechamento pelo X, Esc ou clique fora.
- Indicador SVG de três pontos reutilizado nas imagens do assistente e nas operações de preparação da Aparência, recorte e token 3D. Quando uma imagem falha, o indicador termina e aparece o ícone padrão ou a inicial do token.
- Importados 293 créditos (13 em classes, 75 em subclasses, 107 em espécies e 98 em antecedentes), mantendo os 456 registros ilustrados. A comparação dos JSON com a versão anterior confirmou que os demais campos são idênticos, e os arquivos JS correspondem aos JSON.
- Tutorial, wiki e README atualizados.
- `npm run build`, `npm run typecheck` (zero erros e avisos) e `npm test` (6 testes aprovados).
- `assist5e`, `assist5e_mesa` e `walk` passaram no Edge headless com respostas de imagem controladas, sem erros. O tutorial percorreu as 45 etapas anteriores a Pronto, incluindo a abertura e o fechamento da nova modal.
- Conferência visual com as artes originais do repositório local de imagens do 5etools e atraso simulado, em 1280 × 800 e 390 × 720. A modal preservou a imagem e o crédito, e o carregamento, a Aparência, o token e o Resumo foram verificados. Capturas em `.claude/testes/arte87-verificada-*.png`.
- Os servidores e navegadores temporários foram encerrados. A listagem de processos por horário de início confirmou zero processos iniciados pelos testes ainda ativos.

As ilustrações do catálogo são carregadas pelo repositório de imagens do 5etools e dependem de acesso à internet no uso normal. Registros sem crédito na fonte exibem somente a imagem.
