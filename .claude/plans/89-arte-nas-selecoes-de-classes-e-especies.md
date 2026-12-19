# Plano 89 · Arte nas seleções de classes e espécies

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** "Faça a mesma coisa para Classe (listagem após selecionar a primeira) e espécie"

## Objetivo

Aplicar às listas de classes e espécies o mesmo estilo de cartões ilustrados dos antecedentes, com arte ao fundo, degradê escuro e texto sobreposto.

## Como funciona hoje

`recordList` já oferece a apresentação `banners` usada pelos antecedentes. A lista de classes usa `cards` após a primeira seleção e a lista de espécies usa `thumbs`. Antes da seleção da primeira classe, a tela apresenta a grade `grid`.

## Proposta

- Reutilizar a apresentação `banners` para a lista de classes depois da primeira escolha e para a lista de espécies.
- Preservar a grade inicial de classes e a lista específica de multiclasse do fluxo de subir de nível.
- Usar a arte original conforme a edição e fonte, com o mesmo degradê, altura, legibilidade, destaque da seleção, indicador de carregamento de três pontos e ícone padrão dos antecedentes.
- Preservar os filtros, a busca, a mudança de classe ou espécie e seus respectivos painéis de descrição e modais de imagem completa.

## Perguntas para o usuário

Nenhuma além da aprovação do plano.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/assistente5e.js` | Reaproveitar a apresentação dos cartões ilustrados para os dois tipos de lista solicitados. |
| `css/ficha5e.css` | Compartilhar o estilo e remover a apresentação de cartões compactos que ficou sem uso. |
| `.claude/testes/assist5e.js` | Verificar a grade inicial e os novos cartões de classe e espécie, seleção e estados das imagens. |
| `wiki/index.html` | Descrever os cartões com arte nas três listas. |

## Tutorial, wiki e README

Atualizar a seção de ilustrações do assistente na wiki. O passo existente do tutorial sobre visualização de ilustrações continua aplicável.

## Testes

- Verificar a grade inicial de classes e a troca para a lista ilustrada após selecionar uma classe; conferir seleção de outra classe e troca de edição.
- Verificar a lista de espécies com imagem original, fallback quando faltar imagem, seleção, filtros e busca.
- Conferir os três tipos de cartões em telas desktop e estreitas, utilizando as artes originais.
- Executar build, testes do assistente e tutorial completo no Edge headless, encerrando todos os processos temporários.

## Resultado

Implementado em 19/12/2026.

- As listas de classes após a primeira seleção e de espécies reutilizam os cartões ilustrados de antecedentes. A arte original, o degradê, a borda de seleção, o indicador de carregamento e o ícone padrão são compartilhados pelas três listas.
- A grade inicial de classes e o seletor específico de multiclasse foram preservados. Removido o estilo de cartões compactos de classe que ficou sem uso. Wiki atualizada.
- Verificadas busca, filtros, troca de seleção, arte original, espécies sem ilustração e modais de imagem. Conferência visual com as artes originais em 1280 × 800 e 390 × 720, com capturas `classes89-*.png`, `especies89-*.png` e `antecedentes89-*.png`.
- `npm run build`, `npm run typecheck` (zero erros e avisos), `npm test` (6 aprovados), `assist5e`, `assist5e_mesa`, `multi5e` e `walk` passaram sem erros. O tutorial terminou em Pronto.
- Zero processos iniciados pelos testes ainda ativos após o encerramento dos servidores e navegadores temporários.
