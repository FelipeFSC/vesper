# Plano 95 · Corrigir o filtro de edição das fontes

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** «Um bug que encontrei na criação de personagem, porque as fontes abaixo aparecem quando a opção “Só da edição 5.5e” se eles são conteudos da 5e? Plane Shift: Zendikar (PSZ), Innistrad (PSI), Kaladesh (PSK), Amonkhet (PSA), Ixalan (PSX), Dominaria (PSD) e Elemental Evil Player's Companion.»

## Objetivo

Corrigir o filtro de edição na criação de personagem para que sejam exibidos os conteúdos e as fontes da edição escolhida. Recuperar a edição do registro de publicações quando o conteúdo importado não contém esse campo.

## Como funciona hoje

- `data/cadastros/sources.json` já classifica PSZ, PSI, PSK, PSA, PSX, PSD e EEPC como 5e. As seis publicações Plane Shift são de 2016 a 2018 e EEPC é de 2015.
- Há 22 espécies, cinco antecedentes e três talentos dessas fontes com `edition: ''` no cadastro. Em `js/assistente5e.js`, `recordList()` usa a condição `!edOnly || !r.edition || r.edition === st.edicao`, portanto um registro sem edição passa pelos dois filtros. O menu Fonte recebe esses mesmos resultados e inclui os livros antigos.
- O seletor compartilhado `F5.pick()` de `js/ficha5e.js` repete a condição. A seleção de equipamento genérico do assistente já usa a edição da publicação como alternativa ao campo vazio.

## Proposta

- Centralizar a consulta da edição efetiva do conteúdo em `App.Dados5e`, usando a edição mecânica explícita do registro quando disponível e, se estiver vazia, a classificação do registro central da publicação (5e → 2014, 5.5e → 2024).
- Aplicar a consulta em Classe, Espécie e Antecedente, no filtro de subclasses e nos seletores compartilhados que o assistente e as fichas utilizam. Usar a mesma edição efetiva nos rótulos dos registros. Verificar as outras escolhas do assistente que consultam a edição, inclusive equipamentos, preservando suas regras específicas.
- Com “Só da edição 5.5e (2024)” marcado, ocultar as sete fontes de 5e e seus registros. Com “Só da edição 5e (2014)” marcado, permitir os registros desses livros quando atendem às demais condições. Desmarcar a opção volta a oferecer ambas as edições, conforme as fontes habilitadas.
- Preservar os filtros locais de fonte ao alternar a edição e as escolhas já incorporadas nas fichas. Conteúdos personalizados sem edição ou publicação conhecida continuam disponíveis nas duas edições. Manter a regra de remoção da seleção de subclasse incompatível prevista no Plano 61.
- Trabalhar com os metadados existentes em tempo de leitura, preservando o registro das fontes, os IDs e os dados dos cadastros, inclusive as variantes que têm edição mecânica explícita.

## Perguntas para o usuário

Nenhuma decisão de regra pendente. A edição já está corretamente definida no registro de publicações e o filtro deve respeitá-la quando faltar a informação no conteúdo.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/dados5e.js` | Consulta compartilhada da edição efetiva do registro. |
| `js/assistente5e.js` | Listas, fontes, rótulos e escolhas do assistente. |
| `js/ficha5e.js` | Filtro de edição dos seletores compartilhados e rótulos correspondentes. |
| `.claude/testes/assist5e.js`, `tests/browser.mjs` | Testes de regressão para as fontes relatadas e os seletores compartilhados. |

## Tutorial, wiki e README

Correção de um filtro já descrito na documentação, com verificação do tutorial completo.

## Testes

- Abrir o assistente em 5.5e e conferir que PSZ, PSI, PSK, PSA, PSX, PSD e EEPC não aparecem no filtro Fonte nem entre as espécies. Desmarcar o filtro e confirmar que voltam; repetir com 5e exclusivo.
- Conferir os antecedentes de PSA/PSI e os talentos de PSK/PSX nos seletores compartilhados. Testar registros com edição explícita, edição vazia e fonte conhecida, e conteúdo personalizado sem edição.
- Conferir a combinação com a habilitação global de fontes, o filtro local, busca, seleção de classes e subclasses e equipamento genérico.
- Executar `npm.cmd run build`, `npm.cmd run typecheck`, `npm.cmd test`, testes de navegador do assistente e ficha, tutorial completo (`walk.js`) e conferir zero processos temporários de teste.

## Resultado

Implementado em 20/12/2026.

- Centralizada a resolução de edição em `App.Dados5e`. Registros com edição vazia usam a edição da publicação, inclusive os aliases do registro central. A edição mecânica explícita prevalece e o registro original é preservado.
- As listas de classe, espécie e antecedente, subclasses, equipamentos e magias do assistente, seletores das fichas e rótulos de edição passaram a consultar essa resolução. Conteúdo personalizado sem edição conhecida continua neutro nos filtros de edição.
- Confirmado que PSZ, PSI, PSK, PSA, PSX, PSD e EEPC desaparecem do menu Fonte e da lista de espécies com 5.5e exclusivo, voltam ao mostrar ambas as edições e aparecem com 5e exclusivo. Conferidos também os antecedentes de PSA/PSI e talentos de PSK/PSX, as preferências globais e a preservação de filtros locais.
- `npm.cmd run build` concluído (aviso de tamanho dos bundles do Vite), `npm.cmd run typecheck` com 0 erros e avisos e `npm.cmd test` com 13 testes aprovados.
- `node tests/browser.mjs --source-edition` e `--sources` passaram no Edge. Testes de navegador `assist5e`, `assist5e_mesa`, `ficha5e`, `ficha5e_mesa` e `walk` passaram com `erros: []`; tutorial finalizou em Pronto.
- `git diff --check` passou. Servidores e navegadores de teste encerrados e nenhum processo iniciado durante a rodada permaneceu ativo.
