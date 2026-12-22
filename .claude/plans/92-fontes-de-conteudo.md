# Plano 92 · Classificação e seleção de fontes de conteúdo

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** “Ajuste a maneira de como o sistema categoriza e separa os conteudos dos livros e conteudos com base no contexto em anexo.”

## Objetivo

Organizar livros, aventuras e suplementos segundo o contexto `BOOK_SOURCES_CONTEXT.md` do The Arcane Bazaar. Permitir escolher as fontes de conteúdo nas configurações gerais do Vésper e aplicar essa seleção à Biblioteca de Conteúdos, ao assistente, aos seletores das fichas e ao bestiário.

## Como funciona hoje

- Os importadores usam `sourceNames` para consultar nomes. Os cadastros guardam mapas de nomes, enquanto o bestiário também guarda datas e a distinção entre livro e aventura.
- O menu Fonte de `js/dados5e.js` agrupa pelo campo `edition` do conteúdo, podendo repetir uma publicação em duas edições. Na Biblioteca e no bestiário, os filtros atuais são seletores de livro sem subgrupos.
- A página inicial não tem configurações gerais. A mesa tem configurações de campanha e preferências locais, mas nenhuma seleção de publicações.
- Os cadastros, as fichas e as campanhas usam IDs estáveis e referências aos registros existentes. A leitura de dados completos e a disponibilidade para novas escolhas precisam ser independentes.

## Proposta

### Registro de publicações

- Gerar um registro central de metadados usando `books.json` e `adventures.json` do clone local do 5etools. Guardar `source`, `id`, `name`, `published`, `group` e a edição administrativa. Normalizar códigos sem modificar a grafia original ou as referências salvas.
- Processar livros, aventuras e registros adicionais nessa ordem. Consultar nomes por código ou identificador, inclusive de grupos excluídos da seleção. Deduplicar por código normalizado.
- A edição administrativa é 5e para datas iguais ou anteriores a `2024-09-16` e 5.5e para datas posteriores. Preservar a edição mecânica dos conteúdos e a compatibilidade das variantes, independentemente da classificação das fontes.
- Usar os grupos `core` (Básico), `setting` (Cenário), `setting-alt` (Cenário Alternativo), `supplement` (Suplemento) e `supplement-alt` (Suplemento Alternativo), nessa ordem. Excluir `screen`, `organized-play`, `other`, `recipe` e `homecraft` da seleção.
- Adotar os cinco suplementos 5e sem data do contexto (`EET`, `HAT-LMI`, `MCV2DC`, `RoTOS`, `TftYP`) e `MisMV2` como suplemento 5.5e publicado em `2026-12-02`. Registrar explicitamente as demais fontes utilizadas pelo Vésper que não constam nos metadados, usando os nomes e datas do Parser. Conferir a cobertura de fontes dos cadastros e do bestiário na importação. Os totais devem refletir a base efetivamente utilizada pelo Vésper.
- Apresentar 5.5e antes de 5e, com os cinco grupos e suas publicações por data crescente; sem data ao final e desempate pelo código. Omitir grupos vazios.
- Formatar as siglas dos básicos: `PHB'14`, `DMG'14`, `MM'14`, `PHB'24`, `DMG'24` e `MM'25`. Os demais códigos mantêm sua grafia. Exibir nome completo ao passar o mouse.

### Configurações e filtros

- Criar Configurações → Fontes de Conteúdo no menu inicial e disponibilizar a mesma interface no painel Mesa. Usar a identidade visual e os componentes de janela do Vésper, com suporte a teclado, rolagem e telas pequenas.
- Exibir as publicações selecionáveis mesmo quando não têm conteúdos importados. Cada edição tem um contador de fontes habilitadas, seleção individual e botões para selecionar todas ou limpar. As duas edições podem ser habilitadas simultaneamente.
- Salvar uma lista de códigos canônicos nas preferências locais do navegador, compartilhada pelas páginas do Vésper. Sem preferência salva, todas as fontes estão habilitadas. Uma lista explicitamente vazia desabilita as publicações. Descartar códigos obsoletos e manter a ordem canônica; novas fontes precisam ser habilitadas quando já existe seleção salva.
- Reorganizar os filtros locais de Fonte da Biblioteca, do assistente, dos seletores das fichas e do bestiário usando o mesmo registro e os mesmos grupos. Suportar múltipla seleção, combinada com outros filtros. A opção Todos os livros limpa somente o filtro local e mostra as fontes habilitadas globalmente. Preservar o filtro mecânico de edição do assistente.

### Disponibilidade dos conteúdos

- Aplicar a preferência global às listagens e às opções de novos conteúdos nos cadastros, no assistente, nos seletores das fichas e nas duas interfaces do bestiário. Atualizar contagens, filtros e seleções incompatíveis quando a preferência mudar.
- Conservar os registros completos e seus IDs para referências, edição de dados e fichas existentes. Conteúdos personalizados e Meu bestiário continuam disponíveis. Fichas e campanhas podem continuar usando os conteúdos já incorporados, inclusive as referências necessárias para apresentar seus detalhes e executar regras.
- Filtrar versões de grupos e bases de famílias de itens pelos IDs dos registros relacionados, usando a fonte própria de cada um. Ocultar grupos e famílias que perderem todas as opções originalmente existentes; recalcular opções e raridades visíveis. O filtro local de fonte atua sobre a publicação principal e não restringe novamente as bases e versões habilitadas globalmente.
- Filtrar opções novas de subclasses, linhagens, talentos, magias, equipamentos e opções de classe pela fonte própria, mantendo os benefícios fixos dos conteúdos selecionados. Restringir novas escolhas ao elevar o nível, preservando as já incorporadas e a progressão da classe existente.
- Usar projeções de visibilidade para os resultados, sem gravar listas de versões/bases filtradas sobre os cadastros completos. A configuração é pessoal e não altera a campanha compartilhada.

## Perguntas para o usuário

Respondidas:

1. Criar Configurações → Fontes de Conteúdo no menu inicial, com seleção global salva no navegador, além dos filtros locais.
2. Aplicar a seleção à Biblioteca, ao assistente de personagem, aos seletores das fichas e ao bestiário.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `tools/fontes-5etools.mjs` e importadores | Registro central, exceções, metadados e conferência da cobertura das fontes |
| `data/cadastros/` e `data/5etools/` | Metadados gerados e índice local do bestiário |
| Módulo compartilhado de fontes | Consulta, classificação, preferência local e visibilidade |
| `index.html`, `js/main.js`, `js/ui.js` | Entrada das configurações no menu inicial e no painel Mesa |
| `js/dados5e.js`, `js/cadastros.js` | Registro e filtros comuns, listagens de conteúdo e opções de itens |
| `js/assistente5e.js`, `js/ficha5e.js` | Aplicar visibilidade às novas escolhas sem perder referências existentes |
| `js/bestiary.js`, `js/bestiary-window.js`, `js/ficha.js` | Fontes e filtros nas duas interfaces do bestiário |
| CSS e entradas Vite | Compartilhar a interface de fontes entre as páginas |

## Tutorial, wiki e README

- Tutorial: demonstrar o acesso a Fontes de Conteúdo e sua seleção, sem gravar alterações permanentes durante a demonstração; atualizar o teste do tutorial.
- Wiki: nova seção Fontes de Conteúdo com classificação, preferência global e funcionamento dos filtros locais.
- README: incluir a seleção de publicações entre os recursos.

## Testes

- Registro: data de corte, códigos normalizados e aliases (PSA/PS-A), grupos excluídos, exceções, ordenação cronológica, siglas e cobertura dos cadastros/bestiário.
- Preferência: padrão, nenhuma fonte, ambas as edições, persistência após recarregar e fontes novas ou obsoletas.
- Interface: seleção por edição/grupo, filtros locais combinados com busca e categorias, contagens e seleção de registros; conferir os quatro consumidores da preferência.
- Itens: grupo ou família sem opções disponíveis, bases e versões de outras fontes, raridades disponíveis, edição e referências originais preservadas.
- Personagens: classes, subclasses, espécies, linhagens, antecedentes, talentos, magias, equipamento e opções de classe; criação e progressão de fichas já salvas com fontes desabilitadas.
- Bestiário: busca na mesa e na página de ficha, Meu bestiário e criaturas já incorporadas a campanhas.
- Executar `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, testes de navegador específicos e tutorial completo (`walk`, `final: Pronto`, `erros: []`). Conferir `git diff --check` e 0 processos de teste restantes.

## Resultado

- Implementado o registro compartilhado em `data/cadastros/sources.json`, `src/domain/publications.mjs` e `js/fontes.js`. São 184 publicações registradas e 169 selecionáveis, sendo 132 da 5e e 37 da 5.5e. A seleção é salva em `localStorage` por navegador e compartilhada pelas três páginas.
- Além das exceções do contexto, foram cadastradas sete fontes necessárias ao Vésper. `EEPC`, `ESK`, `MisMV1`, `MFF` e `VD` ficaram em Suplemento; `MCV3MC` e `SADS` em Suplemento Alternativo. O índice local do bestiário foi regenerado com 5.060 criaturas de 114 publicações. Todas as fontes dos cadastros, das linhagens e do bestiário têm registro selecionável.
- Configurações acessíveis no menu inicial e na mesa. A Biblioteca, o assistente, os seletores das fichas e o bestiário usam a mesma classificação e seleção, incluindo filtros locais, siglas formatadas, opções de grupos e variantes, linhagens de fontes diferentes e preservação das referências completas. Linhagens homônimas recebem a sigla da publicação para distinguir suas versões.
- Tutorial, wiki e README atualizados. O tutorial usa uma seleção temporária.
- `npm.cmd run typecheck`: 0 erros e 0 avisos. `npm.cmd test`: 10 testes aprovados. `npm.cmd run build`: concluído, com aviso de tamanho de chunks do Vite.
- `node tests/browser.mjs --sources`: passou, incluindo preferência persistida, seleção vazia, Biblioteca, linhagens homônimas, assistente, selos de fonte, seletores e bestiário. Testes de navegador `walk`, `assist5e`, `ficha5e`, `bestiario` e `cadastros`: passaram com `erros: []`. Tutorial completo chegou a `final: Pronto`.
- `git diff --check`: passou. Os processos iniciados pelos testes foram encerrados. A consulta WMI foi bloqueada por permissão do ambiente; a verificação com `Get-Process` encontrou 0 processos recentes de Node, Chrome ou Edge após os testes.
