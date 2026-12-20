# Plano 93 · Chips de fontes de publicação

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** “Agora faça a implementação para que onde no sistema apareça no nomes das fontes, aparecer o chip com a sigla. Siga o arquivo de contexto em anexo”

## Objetivo

Padronizar a apresentação das fontes de publicação do Vésper com chips informativos de sigla colorida e tooltip do nome completo, seguindo `SOURCE_CHIP_CONTEXT.md` do The Arcane Bazaar.

## Como funciona hoje

- O Plano 92 centralizou o registro de publicações, as siglas formatadas e as preferências de fontes em `App.Fontes`.
- As configurações usam botões de sigla com a cor comum de seleção. Os filtros locais exibem sigla e nome completo. A Biblioteca, o assistente, as fichas e o bestiário ainda exibem códigos ou nomes de publicação como textos comuns.
- A lista virtualizada da Biblioteca é um componente Svelte. As demais interfaces usam os elementos DOM construídos por `U.h`.
- Não existe um tooltip compartilhado de fontes, com posicionamento fora de contêineres roláveis.

## Proposta

- Criar a apresentação compartilhada do chip com `formatSourceLabel`, consulta ao registro do Plano 92 e o algoritmo `getSourceChipColors` do contexto (hash FNV-1a de código normalizado, mesmos cálculos de matiz, saturação, luminosidade e transparência). As siglas especiais são `PHB'14`, `PHB'24`, `DMG'14`, `DMG'24`, `MM'14` e `MM'25`.
- Adotar borda, cantos arredondados, texto compacto em maiúsculas e sem quebra. Usar 10 px em listas e 12 px nos detalhes completos, com a tipografia do Vésper. O código desconhecido é exibido conforme recebido, com tooltip usando a sigla quando o nome estiver indisponível. Conteúdo personalizado continua identificado como criado pelo usuário; fonte vazia não gera chip.
- Implementar tooltip único por página, criado diretamente no corpo do documento e acima de janelas e contêineres roláveis. O texto será `Fonte: <nome>`. Abrir ao passar o mouse ou focar pelo teclado; fechar ao sair, perder foco, clicar, pressionar fora ou pressionar Esc. Reposicionar ao rolar/redimensionar e manter dentro da janela. Usar `role="tooltip"` e `aria-describedby` enquanto aberto; remover tooltip órfão quando houver redesenho ou virtualização.
- Chips estáticos independentes recebem foco. Dentro de botões, links, cartões ou da lista virtualizada, manter o foco e a navegação do controle existente e permitir a consulta do nome completo por foco do controle e mouse sobre o chip, evitando tabulações aninhadas. O chip não adiciona ação de seleção própria.
- Substituir nomes e siglas de fontes de publicação nos resultados, detalhes e referências da Biblioteca, famílias e bases de variantes, versões de grupos, assistente de criação e progressão (incluindo cartões de subclasses e magias), seletores de fichas, descrição de magia, fichas de criaturas e bestiário, tanto na mesa como na página independente. Preservar a indicação de página e os demais metadados exibidos.
- Aplicar cores e tooltip aos chips em Configurações → Fontes de Conteúdo e nos filtros locais. Conforme a correção solicitada, apresentar cada opção com caixa de seleção, nome completo e chip colorido, nessa ordem. Usar uma coluna nos filtros locais e três nas configurações, adaptando a quantidade de colunas em telas estreitas.
- Nos `select` nativos, formatar as siglas nos textos das opções e manter os valores de identificação. Nos campos de texto e datalists que recebem referências nome/código, preservar o valor que o campo interpreta. Preservar texto das descrições, notas e arquivos exportados, nomes de classes que concedem benefícios e a categoria de origem das características.
- Manter o código original da publicação, IDs, preferências, buscas e dados dos conteúdos. Nenhuma migração de dados será necessária.

## Perguntas para o usuário

- Filtros e configurações: somente chip, com o nome completo no tooltip.
- Fichas e detalhes: chip e número da página quando disponível, com o nome completo no tooltip.

O usuário respondeu “1” após a apresentação das duas opções e da recomendação da primeira em ambas.

Na correção posterior, o usuário solicitou que as telas de seleção exibam caixa de seleção, nome completo da fonte e chip, com uma coluna no filtro Fonte e três em Fontes de Conteúdo.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `src/domain/publications.mjs` | Cálculo compartilhado das cores por fonte |
| `js/fontes.js` e módulo visual compartilhado | Chip e tooltip, controles de seleção de fontes |
| `src/ui/CatalogList.svelte`, `js/cadastros.js` | Chips nas listas, detalhes, referências, grupos e variantes |
| `js/assistente5e.js`, `js/ficha5e.js`, `js/ficha.js`, `js/bestiary-window.js` | Chips nos cartões, listas, seletores, fichas e detalhes |
| CSS compartilhado e estilos locais | Aparência, estados de seleção, acessibilidade e comportamento responsivo |

## Tutorial, wiki e README

- Atualizar o passo de Fontes de Conteúdo no tutorial para explicar como consultar o nome da fonte pelo chip e ajustar a ação correspondente no teste.
- Atualizar a seção Fontes de Conteúdo da wiki com instruções sobre as siglas e o tooltip.
- Atualizar a linha de Fontes de Conteúdo do README.

## Testes

- Conferir as seis siglas especiais, uma fonte de suplemento, uma aventura, fonte desconhecida, fonte vazia e consistência de cores com casing e espaços externos.
- Conferir tooltip por mouse/teclado, fechamento e reposicionamento em janelas, lista virtualizada e modais, sem tooltip órfão ao redesenhar ou trocar de conteúdo.
- Conferir filtros e configurações, seleção global e local, uso de teclado e mouse, distinção visual de fontes habilitadas/desabilitadas e manuseio de controles nativos.
- Validar chips nas interfaces citadas, incluindo fonte da base de variante e da versão efetivamente mostrada, fichas já salvas e layout em telas estreitas.
- Executar `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run build`, testes de navegador específicos e tutorial completo (`walk`, `final: Pronto`, `erros: []`). Conferir `git diff --check` e encerrar processos de teste.

## Resultado

- Implementado `getSourceChipColors` com o mesmo algoritmo do Arcane Bazaar e o componente DOM compartilhado `js/source-chip.js`. O tooltip exibe `Fonte: <nome>` e é posicionado na janela, com abertura por mouse e foco, fechamento por Esc, clique e perda de foco, reposicionamento em rolagem e limpeza quando o elemento sai da tela ou é desmontado.
- A Biblioteca (incluindo lista virtualizada, detalhes, grupos e bases de variantes), o assistente, as fichas, o inventário, os seletores, o bestiário e os controles de fontes usam os chips. A aparência é consistente em todas as telas; configurações preservam a seleção por fonte, e filtros usam as caixas de seleção junto às siglas. Páginas aparecem quando disponíveis. Campos nativos apresentam as siglas em texto, preservando seus valores e referências.
- Preservada a navegação por teclado da lista virtualizada e das opções clicáveis, com nome completo acessível pelo tooltip e identificação dos controles. O fechamento por Esc permanece em vigor durante o redesenho da lista.
- Tutorial, wiki e README atualizados. Testes existentes foram ajustados à apresentação por sigla, e a espera pelo indicador de carregamento de imagens no teste do assistente passou a verificar explicitamente sua remoção.
- `npm.cmd test`: 11 testes aprovados, incluindo siglas e cores. `npm.cmd run typecheck`: 0 erros e 0 avisos. `npm.cmd run build`: concluído, com aviso de tamanho de chunks do Vite.
- `node tests/browser.mjs --sources`: passou, com consistência das cores em diferentes telas, tooltip por mouse e teclado, fechamento, navegação da lista, variantes, filtros, configurações e tela de 390 px. Testes `walk`, `assist5e`, `ficha5e`, `bestiario` e `cadastros`: passaram com `erros: []`. Tutorial completo chegou a `final: Pronto`.
- `git diff --check`: passou. Todos os processos de teste foram encerrados e a verificação com `Get-Process` encontrou 0 processos recentes de Node, Chrome ou Edge.

### Correção das telas de seleção

- Criado o controle compartilhado que exibe checkbox, nome completo da publicação e chip colorido, nessa ordem. O filtro Fonte usa uma coluna e a janela Fontes de Conteúdo usa três por grupo em desktop, duas até 820 px e uma até 540 px. O nome quebra linha quando necessário.
- A seleção individual nas configurações agora usa caixas de seleção, com a mesma persistência e atualização das contagens. O chip permanece informativo e a navegação por teclado inclui as caixas. Tutorial, wiki e README atualizados para a nova apresentação.
- `npm.cmd test`: 11 testes aprovados. `npm.cmd run typecheck`: sem erros ou avisos. `npm.cmd run build`: concluído, com o aviso de tamanho dos chunks do Vite.
- `node tests/browser.mjs --sources`: passou, incluindo ordem dos três elementos, nome completo, seleção pelo nome, três colunas em desktop, uma no filtro e uma nas configurações em tela de 390 px. Testes `walk`, `assist5e`, `bestiario` e `cadastros` passaram com `erros: []`, e o tutorial terminou em `final: Pronto`.
- `git diff --check`: passou. Nenhum processo de Node, Chrome ou Edge iniciado nesta rodada de testes permaneceu ativo.

### Correção do filtro no assistente

- Em `css/ficha5e.css`, o menu Fonte passou a se posicionar em relação à linha de busca e respeitar sua largura disponível, evitando o corte do checkbox e dos nomes pelo painel do assistente.
- O teste `--sources` verifica os limites horizontais do menu e a visibilidade do checkbox por meio de `elementFromPoint`. Passaram também os testes `walk` (final Pronto, sem erros) e `assist5e`, os 11 testes unitários, a verificação de tipos e o build (aviso de tamanho dos chunks do Vite).
- `git diff --check` passou e nenhum processo iniciado nesta rodada de testes permaneceu ativo.
