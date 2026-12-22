# Plano 98 · Cor das unidades de medida e progressão de conjuração

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Ajuste na formatação de texto de unidade de medida no sistema, hoje elas tem um texto amarelo sublinhado. Deixei esse texto branco

**Complemento do usuário:** Mostrar o significado da progressão de conjuração no lugar do identificador e apresentar a progressão também na imagem abaixo da seleção de subclasse, incluindo «Um terço conjurador» e «Meio conjurador, arredondado para cima».

## Objetivo

Exibir em branco as medidas reconhecidas nas descrições do sistema, mantendo o sublinhado e o acesso às equivalências.

Apresentar a progressão de conjuração em português nos detalhes de classes e subclasses do assistente de criação de personagem.

## Como funciona hoje

O renderizador compartilhado em `js/descricao.js` usa a classe `.description-measurement`, definida em `css/style.css` com a cor dourada `var(--gold)` e sublinhado.

Em `js/assistente5e.js`, o banner da classe exibe diretamente `spellcasting.progression` junto do atributo de conjuração. O banner da subclasse selecionada exibe o nome e a fonte. A Biblioteca já possui os mapeamentos `CASTER` e `CASTER_SUM` em `js/cadastros.js`.

O cadastro de subclasses contém `spellcasting.progression: '1/3'` para Warrior of the Mystic Arts, Arcane Trickster e Eldritch Knight. O cálculo em `js/regras5e.js` já distingue `1/2` de `artificer`, inclusive para Paladinos e Patrulheiros das edições de 2014 e 2024.

## Proposta

- Usar a cor branca (`#fff`) no texto sublinhado das medidas em todas as telas que compartilham o renderizador.
- Preservar as conversões e a interação com o tooltip de equivalências.
- Padronizar a apresentação da progressão de conjuração conforme os seguintes rótulos:

  | Identificador | Rótulo |
  |---|---|
  | `full` | Conjurador completo |
  | `1/2` | Meio conjurador |
  | `artificer` | Meio conjurador, arredondado para cima |
  | `1/3` | Um terço conjurador |
  | `pact` | Magia de pacto |

- No banner da classe selecionada, mostrar o atributo de conjuração seguido do rótulo traduzido.
- No banner ilustrado abaixo da seleção de subclasse, mostrar também o atributo e o rótulo da conjuração própria da subclasse, quando houver. Incluir Warrior of the Mystic Arts, Arcane Trickster e Eldritch Knight, em suas respectivas edições e fontes, a partir dos dados de cada registro. Garantir a informação também em subclasses conjuradoras sem ilustração.
- Manter os identificadores internos e os cálculos de progressão, inclusive as diferenças entre 2014 e 2024. Usar os mesmos rótulos nas exibições de progressão da Biblioteca.

## Perguntas para o usuário

- Aprovado pelo usuário com o pedido de execução.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `css/style.css` | Cor da classe `.description-measurement`. |
| `js/assistente5e.js` | Exibir os rótulos de conjuração nos banners de classes e subclasses. |
| `js/cadastros.js`, `js/regras5e.js` | Reutilizar um mapeamento compartilhado de rótulos de progressão para o assistente e a Biblioteca. |
| `src/entries/cadastros.ts` | Carregar a definição compartilhada junto à Biblioteca. |
| `css/ficha5e.css` | Ajustar o espaço dos rótulos nos banners, se necessário. |
| `js/tutorial.js`, `wiki/index.html`, `.claude/docs/tipografia.md` | Atualizar as referências à cor das medidas. |

## Tutorial, wiki e README

- Atualizar as orientações existentes no tutorial e na wiki para mencionar medidas brancas e sublinhadas.
- Atualizar a orientação de seleção de classe e subclasse para mencionar a indicação da progressão de conjuração, quando aplicável.
- README dispensa alteração.

## Testes

- Conferir a cor branca, o sublinhado e a abertura do tooltip no navegador.
- Conferir todos os rótulos de progressão nas classes e a diferenciação entre Paladino e Patrulheiro de 2014 e 2024.
- Selecionar Warrior of the Mystic Arts, Arcane Trickster e Eldritch Knight e conferir «Um terço conjurador» no banner da subclasse. Conferir classes e subclasses com `artificer`, inclusive o rótulo completo em telas estreitas, e subclasses sem conjuração própria.
- Verificar os cálculos de espaços de magia de multiclasse e executar os testes de navegador do assistente e da Biblioteca.
- Executar os testes de descrições e o tutorial completo, verificando o encerramento dos processos de teste.

## Resultado

Implementado em 20/12/2026.

- As medidas das descrições usam texto branco (`#fff`), sublinhado e tooltip de equivalências, com as mesmas conversões.
- O assistente e a Biblioteca compartilham os rótulos de progressão. O banner da subclasse apresenta o atributo e a progressão quando existe conjuração própria, inclusive na ausência de uma ilustração. Os identificadores e as contas de multiclasse foram preservados.
- Warrior of the Mystic Arts, Arcane Trickster e Eldritch Knight foram conferidos com os dados existentes, incluindo as versões disponíveis de 2014 e 2024. O catálogo atual não contém subclasses com progressão `artificer`; o mesmo mapeamento contempla esse valor caso uma subclasse o utilize. Paladin, Ranger e Artificer foram conferidos com o rótulo correspondente à edição.
- Tutorial, wiki e documento de tipografia atualizados.
- `npm.cmd run build` passou, com o aviso de tamanho de bundles do Vite. `npm.cmd run typecheck` passou com zero erros ou avisos. `npm.cmd test` aprovou os 13 testes. `node .claude/testes/regras5e_conf.js` passou com `erros: []`.
- Testes no Edge `--casting-labels` e `--descriptions` passaram, incluindo a cor e o sublinhado computados, as equivalências, os banners em larguras de 1280 e 390 px e a Biblioteca. Testes `assist5e`, `assist5e_mesa`, `cadastros`, `multi5e` e `walk` passaram com `erros: []`. O tutorial percorreu os 47 passos e terminou em Pronto.
- Navegadores e servidores temporários encerrados. A consulta por `Get-Process` confirmou zero processos Edge e apenas processos Node que já existiam antes dos testes. `git diff --check` passou.
