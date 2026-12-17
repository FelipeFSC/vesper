# Plano 85 · Avisos com a modal do sistema

**Status:** Implementado (testes do usuário)
**Versão:** 1.x
**Pedido do usuário:** "Isso é preguiça, precisamo remover qualquer tipo de aviso dessa forma, o sistema tem todo um design definido, precisamos adicionar uma modal á nivel do sistema, mais bonito e que faça mais sentido com a identidade visual do sistema."

## Objetivo
Nenhuma pergunta ou aviso usa mais a caixa do navegador ("localhost:5173 diz"). Todas as confirmações, avisos e campos de texto rápidos passam a usar uma modal da Vésper, com o visual do sistema, em todas as páginas: mesa, Criar ficha, Cadastros e assistente.

## Como funciona hoje
- Existe uma modal do sistema, `UI.modal(title, body, buttons)` ([js/ui.js:4298](../../js/ui.js#L4298)), com classes `.modal-back`, `.modal`, `.modal-head`, `.modal-body` e `.modal-foot` ([css/style.css:774](../../css/style.css#L774)). Só existe na **mesa**: `ficha.html` e `cadastros.html` não carregam o `ui.js`.
- Ainda há **24 `confirm()`** e **2 `prompt()`** do navegador:
  - `js/assistente5e.js:602`: "Ainda há N aviso(s)… Continuar mesmo assim?" (o caso da foto)
  - `js/ficha.js:608`: excluir ficha
  - `js/ficha5e.js:431`: tirar classe da ficha
  - `js/cadastros.js:841, 850, 858`: excluir, desfazer e restaurar cadastros
  - `js/bestiary-window.js:90`: tirar do meu bestiário
  - `js/main.js:425`: apagar história
  - `js/ui.js`: voltar ao menu, remover jogador, excluir cena, esquecer o explorado, apagar paredes (2x), apagar desenhos, limpar chat, apagar entrega, excluir ficha, ligações de portal (4x), encerrar combate, campanha nova
  - `js/ui.js:3621` e `3713` (`prompt`): nome do grupo, nome de condição personalizada
- O `confirm()` do navegador trava o código até a resposta. A modal nova responde depois (Promise), então algumas funções que devolvem `true`/`false` na hora precisam virar `async` (remover jogador, ligação de portal, a caixa de portal que desmarca se cancelar).

## Proposta
- **Uma modal única em `js/util.js`** (carregado em todas as páginas), chamada `App.Dialog`:
  - `App.Dialog.confirm({ title, text, ok, cancel, danger })` devolve `true` ou `false`.
  - `App.Dialog.prompt({ title, label, value, ok })` devolve o texto, ou `null` se cancelar.
  - `App.Dialog.alert({ title, text })` para avisos que só têm "OK" (para usar no futuro; hoje não há `alert()`).
- **Visual**: o mesmo da modal da mesa (painel escuro, borda, título na fonte serifada, rodapé com botões), com:
  - ícone Lucide à esquerda do título: `triangle-alert` em avisos, `trash-2` em exclusões, `circle-help` em perguntas comuns;
  - botões com texto que diz o que acontece ("Excluir", "Continuar assim", "Apagar paredes"), nunca "OK";
  - botão vermelho (`btn danger`) quando a ação apaga algo; roxo (`btn primary`) nas outras;
  - **listas viram lista de verdade**: no caso da foto, os avisos aparecem em itens com o ícone de alerta, agrupados por passo (ex.: "Origem"), e o passo é clicável para ir direto a ele.
- **Teclado**: Enter confirma, Esc cancela, o foco começa no botão de cancelar quando a ação apaga algo e no de confirmar nas outras. Clicar fora **não fecha** (decisão do usuário).
- Fica **acima de tudo**, inclusive do assistente e das janelas (z-index maior que `.a5-back`).
- `UI.modal` da mesa continua existindo para as modais com conteúdo próprio (importar, entregas, cena); só passa a usar o mesmo estilo de cabeçalho com ícone.
- Troca todos os 26 usos. Depois disso, `confirm(`, `alert(` e `prompt(` não aparecem mais em `js/` (vou conferir com uma busca no teste).

Exemplo do caso da foto:

```
[!] Ainda faltam escolhas
    Origem
      · Aumento de atributo (Archaeologist)
      · Perícia, ferramenta ou idioma (Talento: Skilled)
    Você pode criar a ficha assim e completar depois.
                              [Voltar e escolher]  [Criar assim]
```

## Perguntas para o usuário
Respostas: 1 = **sim** ("é uma boa ideia"); 2 = **não fecha** ("esse tipo de ação normalmente gera diversos bugs").

1. **Clicar num aviso leva ao passo dele** (no assistente): (a) **sim** (recomendo: resolve o aviso em um clique); (b) não, só a lista.
2. **Clicar fora da modal**: (a) **fecha como cancelar** (recomendo, igual à modal da mesa hoje); (b) não fecha, só pelos botões.

## Mudanças por arquivo
| Arquivo | O que muda |
|---|---|
| `js/util.js` | `App.Dialog.confirm`, `prompt` e `alert` (Promise), teclado, foco |
| `css/style.css` | ícone no cabeçalho, lista de avisos, z-index acima do assistente |
| `js/assistente5e.js` | aviso de "ainda há avisos" com lista por passo e link para o passo |
| `js/ui.js` | 18 `confirm` e 2 `prompt` trocados; remover jogador e portais viram `async` |
| `js/ficha.js`, `js/ficha5e.js`, `js/cadastros.js`, `js/bestiary-window.js`, `js/main.js` | `confirm` trocados |

## Tutorial, wiki e README
- Não é função nova, é visual: sem passo de tutorial. Se alguma foto da wiki mostra a caixa do navegador, troco a foto.
- README: não muda.

## Testes
- Cada confirmação: cancelar não faz nada; confirmar faz a ação (excluir ficha, cena, história, cadastro, limpar chat, encerrar combate, campanha nova, portais).
- Prompt do grupo e da condição: cancelar não cria; confirmar cria com o nome digitado.
- Enter, Esc e clique fora.
- Assistente: criar com avisos mostra a lista; "Voltar e escolher" fica no assistente.
- Busca em `js/` por `confirm(`, `alert(`, `prompt(` sem resultado.
- Tutorial completo (`walk.js`) sem erros.
- 0 processos de teste no fim.

## Resultado
- `App.Dialog.confirm / prompt / alert` em `js/util.js` (todas as páginas), estilo `.dlg*` em `css/style.css` (z-index 400). Só fecha pelos botões, Esc ou Enter; Tab fica dentro da modal; os atalhos da mesa não rodam com ela aberta; o foco volta para onde estava.
- Trocados os 24 `confirm` e os 2 `prompt`: busca em `js/` e `src/` sem nenhum restante. Cada pergunta ganhou título, texto e botão que diz a ação (ex.: "Excluir ficha", "Apagar paredes", "Encerrar combate"); vermelho quando apaga.
- Funções que viraram `async`: `UI.removePlayer`, `UI.linkPortals`, `newGroup`, os dois `deleteActor`, `del`/`restoreOne`/`restoreAll` dos cadastros, `backToMenu`.
- Assistente: "Ainda faltam N escolhas" com os avisos agrupados por passo; clicar no passo fecha a modal e abre o passo. Botões "Voltar e escolher" e "Criar assim" ("Aplicar assim" ao subir de nível).
- Teste novo `.claude/testes/dialogo.js` (modal de verdade: botões, foco, Enter, Esc, Tab, clique fora, prompt, excluir ficha, aviso do assistente). Os testes que trocavam `window.confirm` agora trocam `App.Dialog.confirm`.
- Passaram: dialogo, ficha, ficha_acoes, cadastros, assist5e, atrib5e, criatura5e, multi5e, walk (`final: Pronto`), ficha_acoes_mesa, nofile, paredes57, assist5e_mesa, portal3. 0 processos de teste no fim.
- Sem passo de tutorial nem seção de wiki (é visual, não função nova).
