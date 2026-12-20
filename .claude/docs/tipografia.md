# Tipografia do Vésper

O Vésper utiliza uma fonte serifada para os elementos narrativos e nomes do mundo do jogo, uma fonte sem serifa para a interface e uma fonte monoespaçada para dados técnicos, fórmulas e códigos. Essa combinação faz parte da identidade visual do projeto, junto ao fundo grafite, ao violeta de ação e ao dourado de destaque.

## Famílias tipográficas

| Família | Tipo | Uso principal | Variáveis CSS |
|---|---|---|---|
| EB Garamond | Serifa clássica | Títulos, nomes de personagens, classes, criaturas, características e valores de destaque da ficha | `--serif` |
| Inter | Sem serifa | Interface, descrições, navegação, cabeçalhos de controles, botões e campos | `--sans` |
| Cascadia Mono | Monoespaçada | Fórmulas de dados, códigos, resultados detalhados, tabelas e atalhos | `--mono` |
| Consolas | Monoespaçada | Alternativa quando Cascadia Mono não está disponível. É a fonte efetivamente utilizada nesse caso no computador de desenvolvimento. | `--mono` |
| JetBrains Mono | Monoespaçada | Códigos e atalhos de teclado no manual (wiki) | `--mono` da wiki |

### Amostra visual

![EB Garamond, Inter e Consolas renderizadas com a paleta do Vésper](tipografia.png)

A amostra mostra as fontes efetivamente renderizadas no Edge no ambiente de desenvolvimento. A Cascadia Mono é a primeira opção da família monoespaçada da aplicação, mas o navegador utilizou Consolas nesta conferência.

## Definições e carregamento

As famílias da aplicação estão declaradas em [`css/style.css`](../../css/style.css).

```css
--serif: "EB Garamond", Georgia, "Times New Roman", serif;
--sans: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;
--mono: "Cascadia Mono", Consolas, "SF Mono", monospace;
```

EB Garamond e Inter são fornecidas localmente pelos pacotes Fontsource registrados em [`package.json`](../../package.json). O CSS importa os subconjuntos latinos dos seguintes pesos, incluídos no build do Vite.

| Família | Pesos importados |
|---|---|
| EB Garamond | 500 (Medium), 600 (SemiBold), 700 (Bold) |
| Inter | 400 (Regular), 500 (Medium), 600 (SemiBold), 700 (Bold) |

As fontes monoespaçadas da aplicação dependem das fontes disponíveis no sistema do usuário. As alternativas são avaliadas da esquerda para a direita pelas declarações CSS. Os pesos e estilos que não possuem um arquivo de fonte importado, como determinadas aplicações de itálico, podem ser sintetizados pelo navegador.

## Hierarquia visual atual

Os valores abaixo são exemplos de estilos existentes, e representam o padrão usado por cada tipo de conteúdo. Os tamanhos variam conforme o componente e o espaço disponível.

| Elemento | Fonte | Tamanho | Peso | Seletores de referência |
|---|---|---|---|---|
| Marca no menu inicial | EB Garamond | 38 a 58 px | 600 | `.mn-brand` |
| Nome do personagem na ficha D&D 5e | EB Garamond | 24 px | 600 | `.f5-name` |
| Título de classe, espécie ou antecedente no banner do assistente | EB Garamond | 32 px | 600 | `.a5-hero .a5-title` |
| Nome em cartão vertical de classe | EB Garamond | 19 px | 600 | `.a5-v-grid .a5-rcard-txt b` |
| Nome em cartão de seleção de classe, espécie ou antecedente | EB Garamond | 17 px | 600 | `.a5-v-banners .a5-rcard-txt b` |
| Nome em cartão de subclasse | EB Garamond | 17 px | 600 | `.a5-sub-name` |
| Título de seção de características de classe ou subclasse | EB Garamond | 15 px | 600 | `.a5-features-title`, `.a5-subtitle` |
| Título individual de característica de classe ou subclasse | Inter | 13 px | 700 | `.a5-feature-heading` |
| Cabeçalho Proficiências | EB Garamond | 15 px | 700 | `.a5-profs-title` |
| Título de seção na ficha D&D 5e | EB Garamond | 17 px | 600 | `.f5-sec-head h3` |
| Título da descrição de magia | EB Garamond | 18 px | 600 | `.f5-spell-book-title` |
| Texto base da aplicação | Inter | 13 px | 400 | `html, body` |
| Abas do assistente e da ficha | Inter | 13 px | 500 | `.a5-steps button`, `.f5-tabs button` |
| Descrições de características e itens | Inter | 13 px | 400 | `.description-text` |
| Rótulos no início das descrições | Inter | 13 px | 600 | `.description-text strong` |
| Rótulos de proficiência da Classe | Inter | 12,5 px | 700 | `.a5-class-profs strong` |
| Tabelas nas descrições | Inter | 13 px | 400 (corpo), 600 (cabeçalho) | `.description-table` |
| Legendas de tabelas nas descrições | EB Garamond | 16 px | 600 | `.description-table caption` |

As descrições compartilham altura de linha de 1,85 e espaçamento de 18 px entre parágrafos. As tabelas usam cabeçalhos e legendas dourados, linhas alternadas e rolagem horizontal própria. Medidas reconhecidas aparecem em dourado e sublinhadas, com tooltip de equivalências.

A tipografia dos títulos de seção de classe e subclasse no assistente utiliza 600 em EB Garamond, caixa alta e `letter-spacing: .14em`. Os títulos individuais das características utilizam Inter de 13 px em negrito e apresentam o nível antes do nome da característica, como `Nível 3: Artillerist`. Os títulos de características de espécie, antecedente e talento também utilizam negrito. Os nomes nos cartões de subclasse utilizam a caixa do texto original, apresentam peso 600 e ficam em branco sobre o degradê da ilustração.

### Cores dos títulos de características e talentos

Os títulos usam a paleta das informações da descrição de magias, conforme o Plano 91. A mesma origem tem a mesma cor no assistente, no Resumo e nas características da ficha.

| Origem | Cor | Código |
|---|---|---|
| Classe | Amarelo-alaranjado | `#D9A441` (`--warn`) |
| Subclasse | Azul | `#5B8BE0` (`--mana`) |
| Espécie | Verde | `#4FB27A` (`--ok`) |
| Antecedente | Marrom | `#B88763` |
| Talento | Vermelho | `#D9574F` (`--danger`) |

O seletor compartilhado é `.f5-feature-title[data-feature-source]` em [`css/ficha5e.css`](../../css/ficha5e.css). A origem Outro usa a cor padrão do texto.

## Tabuleiro e wiki

O texto desenhado em Canvas no tabuleiro usa as constantes `SERIF` e `SANS` em [`js/board.js`](../../js/board.js), correspondentes a EB Garamond e Inter com suas alternativas. As constantes são necessárias porque o desenho em Canvas configura a fonte diretamente por `ctx.font`.

A [wiki](../../wiki/index.html) é uma página com seu próprio CSS e declara as três famílias de forma independente. EB Garamond, Inter e JetBrains Mono são carregadas pelo Google Fonts quando houver conexão. Os pesos solicitados são 500, 600 e 700 para EB Garamond, 400, 500 e 600 para Inter e 400 e 500 para JetBrains Mono. A wiki usa 15 px com espaçamento de linha de 1,65 como estilo base do texto.

## Orientações para novas interfaces

- Reutilizar `var(--serif)`, `var(--sans)` e `var(--mono)` para preservar a identidade tipográfica do projeto.
- Reservar EB Garamond principalmente para títulos e valores de destaque, Inter para texto de leitura e controles e a monoespaçada para códigos e fórmulas.
- Reutilizar os pesos importados e manter o texto legível em telas estreitas, respeitando a quebra de nomes longos.
- Usar as classes e os atributos existentes de características para preservar as cores por origem e a consistência entre o assistente e a ficha.
- Quando houver alterações nas famílias da aplicação, conferir também as declarações do Canvas e da wiki.
