# Plano 91 · Formatação das características no assistente e na ficha

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Destacar em negrito os rótulos Armadura, Arma, Ferramenta e Perícia e adicionar o título Perícias na etapa Classe. Padronizar a tipografia dos títulos de características de classe e subclasse com a de suas seções, colocando o nível antes do nome. Colorir os títulos das características e talentos no assistente inteiro e na ficha conforme sua origem.

**Decisões:** Classe usa o amarelo-alaranjado das magias (`#D9A441`). Os títulos das escolhas de regras conservam a formatação atual. O documento de contexto anexado é referência para o destaque de rótulos em negrito, sem ampliação do escopo para tradução ou processamento de descrições.

## Objetivo

Deixar os dados de proficiência e as características mais legíveis e reconhecíveis pela origem.

## Proposta

- Título Perícias e rótulos solicitados em negrito na etapa Classe, inclusive ao selecionar uma nova classe na multiclasse.
- Títulos das características da classe e subclasse com a mesma fonte, tamanho, peso, capitalização e espaçamento de seus títulos de seção. Formato `Nível 1 · Primal Order`, preservando a indicação de novidade ao subir de nível.
- Paleta compartilhada com as descrições de magias: Classe `#D9A441`, Subclasse `#5B8BE0`, Espécie `#4FB27A`, Antecedente `#B88763`, Talento `#D9574F`. Outro conserva a cor padrão.
- Aplicar aos títulos das características e talentos no assistente, no Resumo e na aba Características da ficha. Preservar as regras e textos originais, sem alterar os dados persistidos.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/assistente5e.js` | Rótulos de proficiência e identificação da origem dos títulos de características e talentos. |
| `js/ficha5e.js` | Identificação da origem nos títulos das características e talentos da ficha (inclusive prévia). |
| `css/ficha5e.css` | Paleta e tipografia compartilhadas, mantendo a apresentação neutra dos demais títulos. |
| `.claude/testes/assist5e.js`, `.claude/testes/ficha5e.js` | Conferência visual e funcional da formatação. |
| `wiki/index.html`, `js/tutorial.js` | Orientação sobre as cores dos títulos. |

## Testes

- Validar Druida 8 com Circle of the Land, as quatro proficiências destacadas, os níveis antes dos nomes e a equivalência tipográfica.
- Conferir características e talentos das cinco origens, inclusive fichas antigas, feitas à mão e a prévia no Resumo, em desktop e mobile.
- Confirmar que títulos genéricos de escolhas permanecem neutros e que abrir, editar e remover características continua funcionando.
- Executar build, checagem de tipos, testes do assistente, ficha e tutorial completo. Encerrar os processos de teste.

## Resultado

Implementado em 19/12/2026.

- Título Perícias e quatro rótulos em negrito na etapa Classe, preservando o conteúdo e as indicações de multiclasse.
- Características de classe e subclasse com nível antes do nome e a tipografia de suas seções. Paleta compartilhada com os títulos da descrição de magias e aplicada aos títulos de características e talentos, inclusive ao editar a origem na ficha e no Resumo. Títulos das escolhas genéricas preservados.
- Conferência com Druida 8 / Circle of the Land e capturas em desktop e mobile (`.claude/testes/textos91-*.png`). Wiki e tutorial atualizados.
- Build, checagem de tipos (zero erros e avisos), 6 testes unitários, `assist5e`, `assist5e_mesa`, `ficha5e`, `ficha5e_mesa` e `walk` passaram sem erros. O teste também verificou as cinco cores ao alterar a origem de uma característica manualmente e sua remoção.
- Tutorial completo terminou em Pronto. Zero processos de testes restantes após o encerramento dos servidores e navegadores temporários.

## Ajuste 1 · Separador entre nível e característica

**Pedido do usuário:** "No mesmo plano, ajuste Nível 3 · Artillerist para Nível 3: Artillerist".

- Usar dois-pontos entre o nível e o nome nas características de classe e subclasse.

**Resultado:** separador alterado para `Nível 3: Artillerist`, incluindo os títulos de classe e subclasse. Build, `assist5e` e `walk` passaram sem erros, com zero processos de teste restantes.

## Ajuste 2 · Tipografia das proficiências e características

**Pedido do usuário:** Substituir o título Perícias por Proficiências, com EB Garamond. Voltar os títulos das características de classe e subclasse para Inter e o tamanho anterior, em negrito. Destacar em negrito os títulos de características de espécies, antecedentes e talentos.

- Título Proficiências em EB Garamond, 15 px, peso 700. Os rótulos permanecem em Inter e negrito.
- Na etapa Classe, os títulos individuais de características de classe e subclasse usam Inter, 13 px, peso 700, capitalização e espaçamento normais. Preservar a formatação dos títulos das seções, cores e o nível seguido de dois-pontos.
- Aplicar negrito aos títulos das características de espécie, antecedente e talento também na ficha e no Resumo. Atualizar a documentação da tipografia.

**Resultado:** ajustes aplicados conforme os estilos acima, com cores e ordem dos títulos preservadas. Conferência visual em desktop e mobile com Druida 8 nas capturas `textos91-ajuste-*.png`. Documento de tipografia atualizado. Build, checagem de tipos, 6 testes unitários, `assist5e`, `assist5e_mesa`, `ficha5e`, `ficha5e_mesa` e `walk` passaram sem erros. Zero processos de teste restantes.
