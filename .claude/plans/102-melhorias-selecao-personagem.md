# Plano 102 · Melhorias na seleção de talentos, equipamentos e magias

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Melhorar a seleção de talentos, equipamentos e magias no assistente, com livros de descrição, filtros de edição, Todos nas bugigangas e rolagem e informações das magias.

## Objetivo
Facilitar a consulta das opções e preservar a posição da listagem de magias durante as escolhas.

## Como funciona hoje
O assistente recria a etapa ao escolher magias. O seletor de cadastro tem filtros de edição externos ao menu Fonte e já possui um painel de livro compartilhado para magias e itens mágicos.

## Proposta
- Livros de descrição para talentos e equipamentos durante e após a escolha; remover Texto do talento.
- Filtros de edição de talentos e magias dentro de Fonte; filtro de itens mágicos marcado inicialmente; Todos como tabela de bugigangas inicial.
- Listagens de magias com rolagem independente por nível, até quatro linhas, posição preservada, componentes resumidos, tempo de conjuração, concentração/ritual, origem identificada e chip de publicação ao final.

## Perguntas para o usuário
Confirmado: edição dentro de Fonte no modal e tempo de conjuração junto aos componentes resumidos. Plano aprovado pelo pedido de implementação.

## Mudanças por arquivo
| Arquivo | O que muda |
|---|---|
| `js/assistente5e.js` | Seleções, filtros, rolagem e detalhes das opções |
| `js/ficha5e.js`, `css/ficha5e.css` | Painéis de descrição, modais e grades |
| `tests/browser.mjs` e testes do assistente | Regressões e validação do comportamento |

## Tutorial, wiki e README
Atualizar orientações existentes do assistente.

## Testes
Typecheck, build, testes de navegador do assistente, equipamentos, edição e tutorial completo; conferir encerramento dos processos de teste.

## Resultado
Implementado em 22/12/2026.

- Talentos e equipamentos iniciais têm botão de livro com o painel de descrição compartilhado. O bloco expansível Texto do talento foi removido.
- Filtros de edição de talentos, magias, truques e preparadas ficam em Fonte. O filtro de itens mágicos inicia marcado e a primeira tabela de bugigangas é Todos em ambas as edições.
- As grades de magias limitam a altura a quatro linhas por nível e restauram a rolagem ao selecionar ou desmarcar. Os cartões exibem componentes resumidos, conjuração, concentração, ritual, origem dos benefícios e fonte de publicação ao final.
- Tutorial e wiki atualizados.
- `npm.cmd run typecheck` passou com 0 erros e avisos. `npm.cmd run build` passou com o aviso de tamanho dos bundles do Vite. `npm.cmd test` passou com 17 testes.
- Testes de navegador `assist5e`, `walk`, `--starting-equipment`, `--source-edition` e `--descriptions` passaram. O tutorial percorreu 48 passos, terminou em Pronto e apresentou `erros: []`.
- `git diff --check` passou. Foi confirmado que restaram 0 processos temporários de teste.
