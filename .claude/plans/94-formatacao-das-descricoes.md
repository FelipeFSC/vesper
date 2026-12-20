# Plano 94 · Formatação das descrições

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Ajuste a visualização da formatação de descrições, conforme o contexto em anexo.

## Objetivo

Padronizar a leitura das descrições de conteúdo de D&D 5e na Biblioteca de Conteúdos, no assistente de criação de personagem e nas fichas, incluindo a descrição aberta pelo botão de Livro das magias. Usar o `DESCRIPTION_FORMATTING_CONTEXT.md` do The Arcane Bazaar como referência para a apresentação dos textos, listas, tabelas e medidas, adaptando-a à identidade visual e às regras de medidas do Vésper.

## Como funciona hoje

- `tools/cadastros-itens.mjs` normaliza as entradas do 5etools em strings, com linhas em branco entre parágrafos, `•` nas listas, `Nome. texto` em entradas nomeadas e linhas `| coluna | coluna |` nas tabelas. Outros importadores reutilizam essa representação. As fichas guardam cópias textuais dos cadastros.
- `descView` em `js/cadastros.js` já monta listas e tabelas no modo de leitura, mas usa uma regra própria de negrito para rótulos terminados em ponto e pode perder texto nos blocos mistos de tabela.
- `textView` em `js/ficha5e.js` e `js/assistente5e.js` cria parágrafos e, quando o bloco começa com `|`, mostra a tabela em `<pre>`. Uma legenda antes da tabela impede esse tratamento. As descrições do assistente também têm limites de caracteres.
- `js/bestiary.js` renderiza entradas estruturadas diretamente e `js/ficha5e.js` tem destaques próprios para o bloco de ações das criaturas (dados clicáveis, CD, condições e tipos de dano).
- `js/units.js` já oferece conversões de D&D e preferências independentes de distância, peso, velocidade e líquidos. O bestiário tem uma preferência legada de exibição de texto original ou convertido.

## Proposta

### Texto

- Compartilhar o renderizador de descrições entre Biblioteca, assistente e fichas, inclusive no Resumo, no inventário, nas características, nos talentos e nos painéis de descrição de magia. Aplicar os mesmos estilos de leitura às descrições estruturadas do bestiário.
- Preservar os parágrafos, as quebras de linha, a sequência dos blocos e os marcadores de lista existentes. Renderizar listas de forma semântica e manter o texto da descrição completo quando o usuário o expande. Resumos explícitos de cartões continuam sendo resumos.
- Aplicar negrito aos rótulos iniciais terminados em dois-pontos, conforme a regra do anexo (até 80 caracteres, sem ponto, interrogação, exclamação ou quebra de linha antes dos dois-pontos, seguidos de espaço ou fim do texto). `Duration: 1 hour.` destaca `Duration:`; `The effect lasts. Duration: 1 hour.` permanece texto corrido. Aplicar às entradas nomeadas e aos itens de listas. Manter a convenção de rótulos curtos terminados em ponto, existente nos cadastros do Vésper, como `Artisan's Tool.`, para compatibilidade com o conteúdo importado anteriormente.
- Usar Inter de 13 px, texto claro, altura de linha de 1,85, margem de 18 px entre parágrafos e quebra de palavras longas quando necessário. Respeitar as cores de origem das características definidas no Plano 91.

### Tabelas

- Reconhecer as tabelas já gravadas no formato `| ... |`, com legenda opcional, tanto em descrições importadas quanto personalizadas. Conservar os textos anteriores e posteriores, a ordenação das tabelas e todas as células. Tratar as entradas estruturadas do bestiário a partir de suas colunas e linhas originais.
- Exibir tabelas HTML com legenda (quando houver), cabeçalho semântico, colunas alinhadas à esquerda, fonte Inter, cabeçalho e legenda em dourado, linhas alternadas e bordas discretas. Legendas utilizam EB Garamond.
- Usar largura disponível e rolagem horizontal dentro da tabela em telas ou tooltips estreitos. Manter dados puros como `d100`, `2d6+3` e `01-25` juntos, permitindo quebra de linha no texto descritivo.

### Medidas nas descrições

- Integrar a apresentação de medidas às quatro preferências de unidades existentes do Vésper. Reconhecer medidas explícitas, alcances, intervalos, frações, dimensões e unidades compostas com os fatores práticos documentados no anexo, reutilizando os fatores já presentes em `App.Units`.
- Exibir a medida reconhecida em dourado e sublinhada, com equivalências imperial e métrica em um tooltip aberto por mouse, teclado ou toque. Para distâncias originalmente expressas em pés, mostrar também a equivalência de D&D de 5 pés por quadrado, por exemplo `30 pés (6)` ou `9 m (6)`. O número de quadrados nesse texto é a referência padrão de D&D, independentemente da configuração de uma cena específica.
- Em tabelas, converter a unidade do cabeçalho e as células exclusivamente numéricas quando o cabeçalho indicar uma unidade; reconhecer medidas explícitas nas demais células. Preservar dados de rolagem, probabilidades, moedas e números sem unidade. Usar contexto para distinguir onças de massa e de volume; quando a medida for ambígua, preservar a expressão original.
- Respeitar as preferências de unidade vigentes na mesa e na tela da pessoa, inclusive na Biblioteca e na página de fichas. No bestiário, respeitar a escolha de texto original ou convertido que a tela já oferece. Trabalhar a partir dos textos disponíveis, evitando conversão dupla em fichas antigas com descrições previamente convertidas. O tooltip precisa caber na janela, inclusive dentro do painel de magia, e fechar por Escape antes do painel que o contém.

### Compatibilidade

- A apresentação consome os textos e estruturas existentes, com criação de elementos DOM e texto literal. Manter edição de descrições, importação, exportação, referências, dados salvos, regras de jogo, idioma dos conteúdos e comportamento dos dados clicáveis das criaturas. Os recursos de traduções, o modelo de catálogo, a resolução de variantes, a classificação de itens e os preços descritos no anexo pertencem ao contexto do outro projeto.

## Perguntas para o usuário

1. Escopo completo aprovado pelo usuário, incluindo medidas interativas, em todas as telas de leitura de descrições de conteúdo 5e.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/descricao.js` | Renderização compartilhada de parágrafos, listas, rótulos iniciais e tabelas dos textos existentes, com integração das medidas. |
| `js/units.js` | Reconhecimento e apresentação de medidas de descrição com os fatores e preferências existentes. |
| `js/cadastros.js` | Usar a apresentação compartilhada na leitura dos registros e das descrições de níveis superiores. |
| `js/assistente5e.js` | Usar a apresentação compartilhada nas características, antecedentes e talentos expandidos. |
| `js/ficha5e.js` | Usar a apresentação compartilhada em fichas, Resumo, inventário, magias e descrições de criaturas, preservando destaques e rolagens existentes. |
| `js/bestiary.js` | Integrar a formatação das entradas estruturadas e as preferências do bestiário. |
| `src/entries/cadastros.ts`, `src/entries/ficha.ts`, `src/entries/mesa.ts` | Carregar o renderizador nos pontos de entrada. |
| `css/style.css`, `css/cadastros.css`, `css/ficha5e.css` | Compartilhar os estilos de leitura, tabelas e tooltip, integrando-os aos componentes existentes. |
| `.claude/testes/`, `tests/` | Cobrir os casos de formatação, medidas e regressão das telas afetadas. |
| `.claude/docs/tipografia.md`, `wiki/index.html`, `js/tutorial.js` | Documentar e orientar sobre a apresentação das descrições. |

## Tutorial, wiki e README

- Atualizar a orientação de leitura de descrições na Biblioteca, no assistente e na ficha, incluindo uma demonstração do tooltip de medidas e sua ação no teste do tutorial.
- Atualizar as seções da wiki sobre essas telas e as orientações de tipografia para tabelas descritivas.
- A lista geral de recursos do README já inclui a Biblioteca e as fichas, podendo receber uma breve menção à apresentação das descrições quando pertinente.

## Testes

- Conferir rótulos iniciais em inglês e português, rótulo no meio de frase, rótulos terminados em ponto importados anteriormente, parágrafos com quebras de linha, listas e conteúdo com caracteres especiais.
- Usar exemplos do próprio cadastro, como Alchemist's Supplies, Aerenal Trinket e Reality Break, e descrições personalizadas com texto antes e depois da tabela, várias tabelas, células longas e dados numéricos. Conferir negrito, ordem dos blocos e ausência de perda de texto.
- Conferir `30 feet`, `20/60 feet`, `7 feet`, `10 pounds`, `2 mph`, `1 pint`, `½ fluid ounce`, `64 cubic feet`, cabeçalho `Distance (feet)` com células numéricas, e expressões como `1 in 6 chance` e `2d6+3`. Conferir preferências independentes, medidas ambíguas e textos previamente convertidos.
- Testar a abertura e o fechamento das descrições e dos tooltips por mouse, teclado e toque, incluindo tela estreita e tabela com rolagem própria. Conferir o botão de Livro, a cópia editada de conteúdo e as rolagens do bloco de criaturas.
- Executar build, checagem de tipos, testes unitários, testes de navegador da Biblioteca, assistente, ficha e criaturas (página e mesa) e tutorial completo (`walk.js`). Confirmar zero processos temporários de teste ao terminar.

## Resultado

Implementado em 20/12/2026.

- Renderizador compartilhado para Biblioteca, assistente, fichas e bestiário. Parágrafos, listas, rótulos iniciais seminegritos, tabelas semânticas com legendas e cabeçalhos dourados, rolagem local e descrições expandidas completas. A ficha editável apresenta a formatação na aba Características e oferece a opção «Editar o texto».
- Medidas reconhecidas em texto e tabelas, com as quatro preferências de unidade, equivalências imperial/métrica e quadrados de referência de D&D. Tooltip acessível por foco, mouse e toque, com fechamento por Escape antes do painel de magia. O bestiário preserva a grafia das unidades originais quando essa opção é selecionada.
- Descrições salvas e personalizadas mantêm seu texto. Valores já escritos em unidades métricas ou em português, como nas fichas antigas de criaturas, são exibidos literalmente. As tabelas antigas gravadas em texto continuam utilizando a primeira linha como cabeçalho, de acordo com a convenção do editor existente; as tabelas estruturadas do bestiário usam os cabeçalhos presentes nos dados originais.
- Tutorial, wiki, README e documento de tipografia atualizados.
- `npm.cmd run build` concluído (aviso de tamanho de bundles do Vite); `npm.cmd run typecheck` com zero erros e avisos; `npm.cmd test` com 13 testes aprovados, incluindo as conversões e a preservação de dados de jogo.
- `node tests/browser.mjs --descriptions` passou no Edge. Conferiu a Biblioteca com Alchemist's Supplies, Aerenal Trinket e Reality Break, e o painel de magia em viewport de 390 × 667, com mouse, teclado, toque, rolagem de tabela, preservação de texto literal e preferências independentes. A apresentação da tabela de Reality Break foi conferida visualmente em 1280 × 800.
- Testes de navegador `cadastros`, `assist5e`, `assist5e_mesa`, `ficha5e`, `ficha5e_mesa`, `criatura5e`, `bestiario`, `bloco_criatura`, `bloco_criatura_mesa` e `walk` passaram com `erros: []`. O tutorial terminou em Pronto, sem passos pendentes.
- Todos os servidores e navegadores de teste foram encerrados. A consulta de processos por CIM está indisponível por permissão do ambiente. A verificação alternativa por `Get-Process` confirmou ausência de processos de navegador e de novos processos Node após os testes. `git diff --check` passou.
