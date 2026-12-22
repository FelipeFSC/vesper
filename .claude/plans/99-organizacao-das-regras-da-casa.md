# Plano 99 · Organização das Regras da Casa

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Agrupar os inputs de Regras da Casa por tema (Espécie e Antecedente) e renomear os rótulos das três opções de escolha livre.

## Objetivo

Organizar os checkboxes da etapa Regras do assistente de criação de personagem sob subtítulos temáticos, com rótulos mais curtos.

## Como funciona hoje

`tabRegras` em `js/assistente5e.js` mostra as opções em uma coluna, selecionadas conforme a edição de D&D.

## Proposta

- Em 5e (2014), exibir o grupo Espécie, com «Escolha livre de pontos de atributo bônus».
- Em 5.5e (2024), exibir o grupo Antecedente, com «Escolha livre de distribuição de pontos de atributo bônus» e «Escolha livre para talento de origem».
- Usar grupos semânticos de formulário com subtítulos e espaçamento. Preservar as regras de edição, seleção e distribuição de bônus existentes.

## Perguntas para o usuário

- Plano aprovado com o pedido de implementação. Grafia e acentuação dos rótulos padronizadas conforme a proposta.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/assistente5e.js` | Agrupar e renomear os checkboxes. |
| `css/ficha5e.css` | Estilizar os subtítulos e grupos. |
| `tests/browser.mjs` | Conferir grupos, textos, seleção e layout nas duas edições. |

## Tutorial, wiki e README

- A orientação existente já explica as opções por edição; atualizar a identificação dos grupos no tutorial e na wiki.
- README dispensa alteração.

## Testes

- Conferir subtítulos, rótulos, estados dos checkboxes e troca de edição.
- Conferir layout em 390 × 667 nas duas edições.
- Executar o teste de Regras da Casa e o tutorial inteiro, com encerramento dos processos temporários.

## Resultado

Implementado em 20/12/2026.

- Os checkboxes foram agrupados em `fieldset` com subtítulos Espécie (5e) e Antecedente (5.5e), conforme a edição selecionada, e receberam os rótulos aprovados. O tutorial e a wiki foram atualizados.
- `npm.cmd run build` passou, com aviso de tamanho de bundles do Vite. `npm.cmd run typecheck` passou com zero erros e avisos.
- `node tests/browser.mjs --house-rules` passou no Edge, conferindo subtítulos, rótulos, estados, troca de edição, distribuição de bônus e layout em 390 × 667 nas duas edições.
- `node tests/browser.mjs --legacy=walk` passou com os 47 passos, `final: Pronto` e `erros: []`.
- `git diff --check` passou. Zero processos temporários de teste restantes, conforme comparação por `Get-Process` com os processos existentes antes da rodada.

## Ajuste 1 · Grid de opções

- Pedido do usuário: organizar os itens dentro dos subtítulos em um grid de três colunas.
- Usar três colunas de largura igual em cada grupo, com os checkboxes alinhados no início da linha. Em telas de até 650 px, usar uma coluna para permitir a leitura dos rótulos.
- Conferir a distribuição em três colunas, alinhamento dos itens e adaptação em 390 × 667 nas duas edições. Executar novamente o teste de Regras da Casa e o tutorial completo.

Implementado em 20/12/2026. O grid interno de cada grupo utiliza três colunas equivalentes e passa para uma coluna em telas de até 650 px. A primeira verificação de colunas pelo estilo computado do `fieldset` foi corrigida usando um grid interno dedicado. O build, o teste `--house-rules` no Edge (incluindo o alinhamento dos itens e as larguras de 1280 e 390 px), o tutorial completo (`final: Pronto`, `erros: []`) e `git diff --check` passaram. Os processos de teste foram encerrados.

## Ajuste 2 · Rótulo de Espécie

- Pedido do usuário: renomear «Escolha livre de pontos de atributo bônus» para «Escolha livre de distribuição de pontos de atributo bônus» no grupo Espécie.
- Atualizar o rótulo e sua conferência no teste de Regras da Casa.

Implementado em 20/12/2026. Build e teste `--house-rules` no Edge passaram, com conferência do novo texto. O tutorial completo (`walk`) terminou em Pronto, com `erros: []`. Os processos temporários de teste foram encerrados.
