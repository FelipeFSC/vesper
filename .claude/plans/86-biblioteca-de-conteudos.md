# Plano 86 · Biblioteca de Conteúdos no menu principal

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Renomeie o item do Menu Principal "test" para Biblioteca de Conteudos, inclusivel em código se houver.

## Objetivo
Exibir o nome Biblioteca de Conteúdos no menu principal e alinhar a identificação do botão no código.

## Como funciona hoje
O botão `lb-cad`, em `index.html`, exibe o texto `test`. Seu evento de clique é registrado em `js/main.js` e abre `cadastros.html`.

## Proposta
- Alterar o rótulo para Biblioteca de Conteúdos, com a acentuação em português.
- Renomear o ID do botão e a referência JavaScript para `lb-content`, conforme ajuste solicitado pelo usuário.
- Preservar a navegação para a página de cadastros existente.

## Perguntas para o usuário
Nenhuma além da aprovação do plano.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `index.html` | Rótulo e ID do botão. |
| `js/main.js` | Seletor do botão no evento de clique. |
| `.claude/docs/funcionalidades.md` | Nome da opção no resumo do menu principal. |

## Tutorial, wiki e README
Conferir menções à opção do menu e atualizar aquelas que utilizem o nome anterior. A alteração é uma renomeação de recurso existente.

## Testes
- Verificar o rótulo no menu e a navegação para `cadastros.html`.
- Executar o build e os testes de navegador aplicáveis, incluindo o tutorial.
- Conferir o encerramento dos processos de teste.

## Resultado
- Rótulo alterado para Biblioteca de Conteúdos, com ID `lb-content` e seletor correspondente em `js/main.js`.
- Documentação do menu atualizada. A opção continua abrindo `cadastros.html`.
- Build (`npm.cmd run build`) concluído com sucesso.
- Teste específico no Edge headless confirmou o rótulo, ID e navegação sem erros de página.
- Tutorial completo (`npm.cmd run test:browser -- --legacy=walk`, com `VESPER_BROWSER=msedge`): 44 passos, `final: Pronto`, `erros: []`.
- Processos iniciados pelos testes encerrados, conforme a listagem de processos por horário de início.
- Após o ajuste para `lb-content`, o build e o teste de navegação no Edge headless passaram novamente, com os processos de teste encerrados.
