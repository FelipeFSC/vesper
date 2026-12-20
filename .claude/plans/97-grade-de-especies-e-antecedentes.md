# Plano 97 · Grade inicial de espécies e antecedentes

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Na criação de personagem, antes de selecionar a classe é possivel ter uma visualização completa delas em um grid. Aplique isso também para espécie e antecedente.

## Objetivo

Mostrar uma grade de cartões ilustrados nas etapas Espécie e Antecedente antes da primeira seleção, utilizando a mesma apresentação da etapa Classe.

## Como funciona hoje

`tabClasse()` em `js/assistente5e.js` alterna a apresentação de `recordList()` entre `grid`, quando não há classe, e `banners`, quando há uma classe selecionada. `tabEspecie()` e `tabAntecedente()` sempre usam `banners` em duas colunas, inclusive antes de escolher um registro. Os estilos da grade já existem em `css/ficha5e.css`.

## Proposta

- Quando não houver uma espécie ou antecedente selecionado, ocupar toda a área da etapa com o mesmo grid responsivo de cartões verticais ilustrados de Classe. Exibir a arte original, nome, edição, chip de fonte e ícone padrão em caso de imagem indisponível.
- Ao selecionar um cartão, apresentar a coluna de cartões horizontais e os detalhes do registro selecionado, como já funciona atualmente.
- Permitir que nomes longos sejam lidos na grade. Preservar busca, filtros, fontes habilitadas, ordem alfabética, escolhas e a abertura da ilustração completa.
- Ao invalidar uma seleção por mudança de edição ou fontes habilitadas, voltar automaticamente à grade inicial.

## Perguntas para o usuário

Nenhuma decisão adicional. O modelo de referência é a grade inicial de Classe.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/assistente5e.js` | Alternar entre grade e lista conforme a seleção em Espécie e Antecedente. |
| `css/ficha5e.css` | Reutilizar os estilos da grade e acomodar nomes extensos. |
| `.claude/testes/assist5e.js`, `tests/browser.mjs` | Testar a grade inicial, a transição após selecionar, filtros e telas estreitas. |
| `wiki/index.html`, `js/tutorial.js` | Atualizar as orientações sobre os cartões ilustrados do assistente. |

## Tutorial, wiki e README

Atualizar o passo do tutorial sobre ilustrações e o manual para explicar a grade inicial nas três etapas. Atualizar a ação correspondente no teste do tutorial. O README já menciona os cartões ilustrados do assistente.

## Testes

- Conferir as grades iniciais de Espécie e Antecedente em 5e e 5.5e, arte original e fallback, busca e filtro Fonte.
- Selecionar cartões e verificar a transição para a lista lateral e os detalhes, incluindo sub-raças e talentos do antecedente. Conferir a volta à grade após invalidar a seleção.
- Conferir desktop e viewport estreito, sem rolagem horizontal. Executar build, typecheck, testes unitários, testes do assistente e tutorial completo. Encerrar processos de teste.

## Resultado

Implementado em 20/12/2026.

- Espécie e Antecedente usam a mesma grade inicial de cartões ilustrados de Classe. Ao escolher um cartão, a etapa exibe a lista lateral e o painel de detalhes, com a rolagem inicial ajustada. A grade permite quebra de linha em nomes extensos e reaparece quando a seleção é invalidada.
- Busca, filtros, edição, imagens, chips de fonte, sub-raças e demais escolhas preservados. Tutorial e wiki atualizados.
- `npm.cmd run build` concluído, `npm.cmd run typecheck` com zero erros e avisos e `npm.cmd test` com 13 testes aprovados. O teste `--origin-grid` passou em desktop e viewport de 390 px, confirmando a transição e a invalidação por fonte desabilitada.
- Testes `assist5e`, `assist5e_mesa` e `walk` passaram com `erros: []`; tutorial completo terminou em Pronto. `git diff --check` passou. Servidores e navegadores temporários encerrados.
