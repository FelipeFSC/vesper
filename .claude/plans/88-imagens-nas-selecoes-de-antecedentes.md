# Plano 88 · Arte nas seleções de antecedentes

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** "Nas imagens dos antecende, você consegue colocar a imagem no background da seleção, com efeito semelhante da imagem da descrição"

## Objetivo

Na etapa Antecedente, mostrar a ilustração original ao fundo de cada opção da lista, com o nome e a fonte legíveis sobre um degradê escuro semelhante ao da descrição.

## Como funciona hoje

`tabAntecedente` chama `recordList` com a apresentação de miniaturas compartilhada com Espécie. A arte fica em um quadrado de 38 px ao lado do nome. O painel de descrição usa `hero` com arte à direita e degradês horizontais e verticais.

## Proposta

- Adicionar uma apresentação de cartões horizontais à lista de antecedentes. Cada opção terá a arte original ao fundo, visível principalmente à direita e escurecida à esquerda, com o nome e a edição/fonte sobrepostos.
- Dar altura suficiente aos cartões para a arte ser reconhecível, preservando a lista vertical, a busca, os filtros e a rolagem disponíveis hoje.
- Destacar o antecedente escolhido pela borda violeta, manter estados de foco e hover e permitir que o cartão inteiro seja clicável.
- Reaproveitar a animação SVG de três pontos durante o carregamento e a apresentação com ícone padrão se não houver imagem ou se a imagem falhar.
- Manter o botão de visualização da imagem completa no painel de descrição conforme o Plano 87. Aplicar o novo layout apenas aos antecedentes.

## Perguntas para o usuário

Nenhuma além da aprovação do plano.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/assistente5e.js` | Apresentação específica na lista de antecedentes com as artes existentes. |
| `css/ficha5e.css` | Estilo dos cartões, degradê, texto, foco e seleção. |
| `.claude/testes/assist5e.js`, `tests/browser.mjs` | Verificar o layout, a seleção, a imagem e os estados de carregamento e fallback. |

## Tutorial, wiki e README

Atualizar a descrição das ilustrações na wiki para incluir o novo visual da lista. O passo do tutorial sobre ilustrações continua aplicável.

## Testes

- Conferir visualmente os cartões com ilustrações originais, com seleção ativa e em viewport estreita.
- Verificar registros com e sem imagem, carregamento e falha, legibilidade do nome e fonte, busca, filtros de edição e fonte, seleção e painel de detalhes.
- Executar o build, os testes do assistente e o tutorial completo no Edge headless. Encerrar todos os processos de teste.

## Resultado

Implementado em 19/12/2026.

- Cartões de antecedentes com a ilustração original ao fundo, degradê escuro, nome e fonte sobrepostos e borda violeta quando selecionados. Reutilizados o indicador SVG de três pontos e o ícone padrão quando a imagem não está disponível.
- Wiki atualizada. Busca, filtros e modal de imagem completa verificados.
- Conferência visual com as artes originais em 1280 × 800 e 390 × 720, incluindo antecedentes com imagem ausente. Capturas em `.claude/testes/antecedentes88-desktop.png` e `.claude/testes/antecedentes88-mobile.png`.
- `npm run build`, `npm run typecheck` (zero erros e avisos), `npm test` (6 aprovados) e testes de navegador `assist5e`, `assist5e_mesa` e `walk` passaram sem erros no Edge headless. Tutorial terminou em Pronto.
- Zero processos iniciados pelos testes ainda ativos após o encerramento dos navegadores e servidores temporários.
