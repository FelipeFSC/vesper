# Plano 96 · Regras da Casa na criação de personagem

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Adicionar a seção Regras da Casa à etapa Regras. Mover as opções de distribuição livre dos bônus de atributo do antecedente e Talento de Origem livre (5.5e) de Antecedente para Regras. Acrescentar a distribuição livre dos bônus de atributos da raça (5e).

## Objetivo

Definir as regras opcionais no início da criação de personagem e permitir a distribuição livre dos aumentos de atributos raciais de 2014, mantendo as quantidades de cada aumento.

## Como funciona hoje

- `js/assistente5e.js` tem os estados `bgFreeAbility` e `bgFreeFeat`, com os checkboxes dentro de Antecedente, condicionados ao registro selecionado. Trocar o antecedente desativa esses estados.
- `speciesBenefits()` combina os benefícios da espécie com a sub-raça escolhida. `benefitChoices()` oferece escolhas ponderadas na etapa Atributos e `fixedBenefits()` aplica bônus fixos na montagem da ficha.
- Os dados de espécies incluem bônus fixos, alternativas ponderadas, bônus fixos acompanhados de escolhas e penalidades. Por exemplo, Anão da Montanha tem +2/+2 e Meio-Elfo tem +2/+1/+1.

## Proposta

- Inserir uma seção **Regras da Casa** na etapa Regras, apenas na criação. Em 5.5e, apresentar os dois checkboxes já existentes. Em 5e, apresentar o checkbox de bônus raciais livres. Todos começam desmarcados; trocar de edição reinicia as regras incompatíveis.
- As escolhas ficam no assistente da criação; o jogador seleciona o talento livre na etapa Antecedente e distribui os bônus na etapa Atributos. Conservar o estado das regras ao mudar de antecedente, espécie ou sub-raça da mesma edição, limpando as escolhas dependentes.
- Em 5e, conservar cada valor positivo individual da raça/sub-raça e permitir mover cada um a qualquer atributo distinto. Exemplos: Elfo +2/+1; Anão da Montanha +2/+2; Meio-Elfo +2/+1/+1; Humano +1 em cada um dos seis atributos. Preservar as alternativas que a raça já oferece. Penalidades permanecem nos atributos originais e podem coexistir com um bônus reassociado.
- Usar uma representação de benefícios em memória para as escolhas livres, compartilhada pela etapa Atributos e pela montagem da ficha, preservando os dados originais e evitando aplicação simultânea do bônus fixo e do redistribuído. Manter os limites existentes e o orçamento de 27 pontos separado dos aumentos de origem.
- A regra de antecedentes de 5.5e mantém a quantidade dos aumentos e permite qualquer atributo. O talento livre continua restrito à categoria Origem e conserva suas subescolhas. Antecedentes de outra edição escolhidos por compatibilidade conservam seus benefícios próprios.
- O resultado final fica registrado na ficha. A seção é exclusiva da criação; subir de nível conserva os valores e talentos já incorporados.

## Perguntas para o usuário

1. Distribuição dos bônus raciais: conservar os valores individuais e escolher atributos distintos livremente. Confirmado.
2. Manter penalidades raciais nos atributos originais. Confirmado.
3. Plano aprovado com o pedido de implementação.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/assistente5e.js` | Seção Regras da Casa, estado e limpeza de escolhas dependentes, distribuição e aplicação de bônus de origem. |
| `css/ficha5e.css` | Ajustes de apresentação da seção, reutilizando os componentes existentes. |
| `.claude/testes/assist5e.js`, `tests/browser.mjs` | Testes de regressão das regras de 5.5e e 5e, seleção e ficha final. |
| `js/tutorial.js`, `.claude/testes/walk.js`, `wiki/index.html`, `README.md` | Orientações sobre as regras da casa. |

## Tutorial, wiki e README

- Acrescentar orientação na criação de personagem e ação de verificação no tutorial.
- Documentar a seção no manual e mencionar as opções na lista de recursos do README.

## Testes

- Verificar as opções por edição, padrão desmarcado, persistência no mesmo fluxo e limpeza das escolhas ao trocar a origem ou a edição e desativar uma regra.
- Conferir os bônus livres de 5.5e e o Talento de Origem livre, incluindo subescolhas. Confirmar ausência dos controles duplicados em Antecedente.
- Conferir Elfo, Anão da Montanha, Meio-Elfo, Humano, linhagem com bônus já flexíveis e Kobold do DMG com penalidade fixa, inclusive antes de concluir a distribuição. Impedir repetição de atributo e bônus duplicados. Testar compra de pontos, ficha criada e progressão.
- Executar build, checagem de tipos, testes unitários, testes do assistente, atributos, fichas e tutorial completo. Encerrar os processos temporários.

## Resultado

Implementado em 20/12/2026.

- Nova seção Regras da Casa na etapa Regras da criação, com as opções específicas de 5.5e e 5e inicialmente desmarcadas. Os checkboxes do antecedente foram transferidos e a escolha do talento continua na etapa Antecedente. Alternar a regra ou trocar a origem limpa as escolhas dependentes; trocar de edição reinicia as regras.
- A distribuição livre usa os valores de aumento do registro da espécie/sub-raça, convertendo os aumentos fixos e as escolhas em uma lista ponderada de atributos distintos. Penalidades fixas são preservadas inclusive enquanto os aumentos estão pendentes. A compra de pontos continua limitada aos valores base e a montagem da ficha usa a mesma origem de benefícios, evitando bônus duplicados.
- O cadastro `human-base-phb` (Human (Base) do PHB de 2014) já estava sem bônus de atributo definidos. A regra utiliza os valores registrados; o exemplo de Humano com +1 em todos os atributos foi verificado com Human (Ixalan). Os dados originais das espécies permanecem preservados.
- Tutorial, wiki e README atualizados.
- `npm.cmd run build` concluído (aviso de tamanho de bundles do Vite), `npm.cmd run typecheck` com 0 erros e avisos e `npm.cmd test` com 13 testes aprovados.
- `node tests/browser.mjs --house-rules` passou no Edge. Validou Anão da Montanha e da Colina, Meio-Elfo, Kobold com penalidade fixa (inclusive bônus no mesmo atributo penalizado), Humano de Ixalan, Custom Lineage, Aasimar com duas distribuições alternativas e layout de 390 × 667.
- Testes de navegador `assist5e`, `atrib5e`, `assist5e_mesa`, `ficha5e`, `ficha5e_mesa` e `walk` passaram com `erros: []`. O assistente confirmou bônus e talento livres de 5.5e, alteração de origem, regra racial de 5e e os atributos finais da ficha criada. O tutorial completo terminou em Pronto.
- `git diff --check` passou. Servidores e navegadores de teste encerrados; nenhum processo temporário da rodada permaneceu ativo.

## Ajuste 1 · Textos dos checkboxes

Rótulos atualizados conforme o pedido do usuário: “Escolha de pontos atributos livres para os bônus do antecedente”, “Escolha de talento de origem livre para o antecedente” e “Escolha de pontos de atributos livres para os bônus da raça”. Build, teste `--house-rules` com conferência dos textos exatos e tutorial completo `walk` passaram sem erros.
