# Plano 101 · Ajustes na etapa Equipamento

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Adicionar Todos nas tabelas de bugigangas, aumentar a fonte do dado e do valor rolado (em negrito), exibir um ícone de livro ao lado dos itens mágicos selecionados e ajustar o modal de seleção conforme o contexto ITEM_JSON_CONTEXT.md.

## Objetivo

Facilitar a escolha, o sorteio e a consulta dos equipamentos iniciais durante a criação de personagens.

## Como funciona hoje

O Plano 100 apresenta uma tabela de bugigangas por vez, e a seleção de itens mágicos lista diretamente todas as combinações concretas. O ícone de livro das magias abre um painel de descrição compartilhado em `js/ficha5e.js`.

## Proposta

- Adicionar Todos ao seletor de tabelas, com sorteio uniforme entre todas as entradas das tabelas disponíveis, ou escolha manual. Mostrar a tabela e a fonte efetivas, manter Todos selecionado após a escolha e destacar o dado (15 px) e o resultado (18 px, negrito). Em Todos o dado corresponde ao número total de entradas elegíveis; em tabela individual, usar o dado original e seus intervalos.
- Adicionar ícone de livro aos itens mágicos escolhidos e reutilizar o painel das magias para informações do item concreto: descrição formatada, fonte, categoria, raridade, edição, sintonia, peso, preço de referência, dano, alcance, propriedades, CA e bônus disponíveis.
- No seletor, listar itens individuais, grupos e famílias. Resolver grupo, depois versão e depois base no mesmo modal. Exigir escolha explícita de versão e selecionar automaticamente a única base compatível, quando houver. Confirmar a configuração antes de ocupar a vaga. Ocultar membros e variantes concretas da lista principal. Respeitar fontes, edição e raridade; acrescentar filtro de categorias de múltipla seleção e busca por nomes de itens, versões e bases.
- Manter as chances iguais entre os candidatos concretos elegíveis no sorteio de itens mágicos. Reutilizar os registros normalizados e suas relações do Vésper, sem importação ou alteração dos JSONs de origem.

## Perguntas para o usuário

- Todos sorteia uma entrada com chance igual entre todas as entradas; seleção de versão e base no mesmo modal; acrescentar filtro de categoria, mantendo busca e fontes. Confirmado pelo usuário.
- Plano aprovado com o pedido de implementação.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/assistente5e.js`, `src/domain/starting-equipment.mjs` | Sorteios, estado das escolhas, catálogo hierárquico e integração com a etapa. |
| `js/ficha5e.js`, `css/ficha5e.css` | Seletor hierárquico, filtros e painel de informações. |
| `tests/browser.mjs`, `tests/starting-equipment.test.mjs` | Testes das tabelas, agrupamentos, filtros, tooltip e ficha. |

## Tutorial, wiki e README

- Atualizar as orientações existentes sobre o equipamento inicial e o passo correspondente do tutorial.

## Testes

- Conferir Todos e tabela individual, destaque do resultado, seleção de grupo/versão/base, busca/filtros, tooltip e inventário final.
- Executar os testes de domínio, do assistente e o tutorial completo; encerrar os processos temporários.

## Resultado

Implementado em 20/12/2026.

- A opção Todos sorteia uniformemente entre as entradas disponíveis, mostra o dado correspondente ao total de entradas e mantém a tabela de origem do resultado. O dado usa 15 px e o resultado 18 px em negrito. As tabelas individuais conservam os dados e intervalos originais.
- Os itens mágicos selecionados recebem o botão de livro, com descrição formatada e informações do registro concreto. O painel reutiliza a abertura, posicionamento e fechamento do livro de magias.
- O seletor apresenta grupos e famílias com seleção explícita de versão e base compatível no mesmo modal. O filtro de categorias aceita múltiplas opções; pesquisa e fontes continuam disponíveis. A lista de resultados concretos do sorteio é deduplicada e respeita as fontes, edição e raridade. As escolhas continuam usando os identificadores e a montagem do inventário do Plano 100.
- Tutorial e wiki atualizados.
- `npm.cmd run build` passou, com aviso de tamanho de bundles do Vite. `npm.cmd run typecheck` passou com zero erros e avisos. `npm.cmd test` aprovou os 17 testes.
- `--starting-equipment` passou no Edge, verificando Todos, o dado e o valor em negrito, a escolha manual, o filtro Categoria, a seleção de família +1 Weapon e do grupo Armor of Resistance com versão e base, o tooltip e a ficha final.
- `--descriptions`, `assist5e`, `assist5e_mesa` e `walk` passaram. O tutorial completo percorreu 48 passos e terminou em Pronto, com `erros: []`.
- `git diff --check` passou. Todos os processos temporários de teste foram encerrados; restaram apenas os processos Node preexistentes.
