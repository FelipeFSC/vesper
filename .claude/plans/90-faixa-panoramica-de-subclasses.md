# Plano 90 · Faixa panorâmica de subclasses

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** "Aplique esse de Faixa panorâmica"

## Objetivo

Aplicar a proposta visual 3 da comparação, com cartões verticais ilustrados em uma faixa horizontal de subclasses.

## Como funciona hoje

O assistente usa chips com miniaturas circulares em `tabClasse`. O método `artEl` já carrega a ilustração original e trata a ausência ou falha de imagem.

## Proposta

- Cartões verticais com arte ao fundo, degradê inferior e nome dourado, com borda violeta na seleção.
- Faixa horizontal responsiva com setas nas extremidades, rolagem por toque, teclado ou barra de rolagem. As setas avançam ou recuam um cartão e indicam os limites da faixa.
- Ao selecionar ou redesenhar a etapa, manter a subclasse escolhida visível, sem deslocar verticalmente a descrição.
- Preservar o carregamento SVG, o fallback de imagem, os filtros, as regras de seleção e a modal de imagem completa da descrição.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/assistente5e.js` | Apresentação em faixa horizontal, navegação e posição da seleção. |
| `css/ficha5e.css` | Cartões ilustrados, degradês, responsividade e setas. |
| `wiki/index.html`, `js/tutorial.js` | Orientação sobre a faixa de subclasses. |
| `.claude/testes/assist5e.js` | Navegação, seleção, carregamento e imagem original. |

## Testes

- Conferir a faixa em desktop e mobile, incluindo nomes longos, seleção e imagens indisponíveis.
- Validar as setas, os limites da rolagem, o filtro de edição e a descrição.
- Executar build, testes do assistente na página e na mesa e tutorial completo. Encerrar os processos temporários.

## Resultado

Implementado em 19/12/2026.

- Cartões verticais ilustrados em faixa horizontal, com degradê inferior, nomes dourados e borda violeta na seleção. As setas avançam um cartão, indicam os limites e a faixa mantém a seleção visível ao ser redesenhada.
- Verificados os estados de carregamento, o ícone padrão, os filtros e a modal de imagem completa. Tutorial e wiki atualizados.
- Conferência visual com artes originais em desktop e mobile, incluindo nomes longos. Capturas em `.claude/testes/faixa90-*.png`.
- O teste inicial encontrou um desalinhamento no início da rolagem. Corrigido com espaçamento de encaixe da faixa e verificado novamente o início, avanço e retorno.
- Build, checagem de tipos (zero erros e avisos), 6 testes unitários, `assist5e`, `assist5e_mesa` e tutorial completo (`walk`) passaram. O tutorial terminou em Pronto, sem erros.
- Zero processos iniciados pelos testes ainda ativos após o encerramento dos navegadores e servidores temporários.

## Ajuste 1 · Barra de rolagem e nomes

**Pedido do usuário:** "Remova o scroll horizontal e deixei o texto com o nome da subclasse branco". Reaproveitamento do Plano 90 solicitado pelo usuário.

- Ocultar a barra de rolagem horizontal e manter a navegação da faixa pelas setas e deslize.
- Alterar para branco o texto dos nomes, inclusive na subclasse selecionada.

**Resultado:** barra horizontal oculta, navegação pelas setas e toque preservada, nomes brancos. Conferido em 1280 × 800 e 390 × 720 nas capturas `faixa90-ajuste-*.png`. Build, checagem de tipos, 6 testes unitários, `assist5e`, `assist5e_mesa` e `walk` passaram sem erros. Zero processos de teste restantes.
