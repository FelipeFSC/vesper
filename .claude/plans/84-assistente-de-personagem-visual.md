# Plano 84 · Assistente de personagem mais visual, com imagens e ficha completa no Resumo

**Status:** Implementado (testes do usuário)
**Versão:** 1.x
**Pedido do usuário:** "Vamos melhorar a tela de criação de ficha do jogador, se reparar a tela é muito simples falando de desing, não tem nenhuma imagem ilustrativa das classes, se eu não me engano temos esses dados, e também o jogador não consegue adicionar as fotos tanto do personagem quanto do token, e o resumi é realmente um resumo, não tem nada, deveria ser a ficha do jogador completa para ele ter um preview, se achar melhor e ter mais liberdade pode ser uma pagina separada ao invez da modal, mas lembrando se só for melhor para desenvolver, se não muda nada continua na modal."

## Objetivo
O assistente "D&D 5e passo a passo" passa a parecer uma tela de criação de jogo: classes em cartões com ilustração, a arte da escolha no topo de cada etapa, uma etapa para pôr a imagem do personagem e a do token, e um Resumo que mostra a **ficha completa**, igual à que ele vai receber.

## Como funciona hoje
- **`js/assistente5e.js`** (`App.Assist5e.open`): janela (modal) de 1120×820 com as etapas à esquerda (`AssistantSteps.svelte`) e o conteúdo à direita.
  - Classe, Espécie e Antecedente: lista de nomes com busca à esquerda e o texto à direita (`recordList`, `tabClasse`, `tabEspecie`, `tabAntecedente`). Nenhuma imagem.
  - Resumo (`tabResumo`): uma caixa com classe, espécie, PV, CA, atributos e uma linha de texto para perícias, magias etc.
  - Não tem lugar para imagem: o `onDone` devolve só `{ d, name }`.
- **Quem abre o assistente (3 lugares):** página "Criar ficha" (`js/ficha.js:115`), novo personagem na mesa (`js/ui.js:985`) e "Criar pelo assistente" / "Subir de nível" dentro da ficha 5e (`js/ficha5e.js:326-327`).
- **Imagens que já temos:**
  - `imagens/ClassesDefault.png`: uma folha com 12 ilustrações das classes básicas (Guerreiro, Mago, Ladino, Bárbaro / Clérigo, Paladino, Patrulheiro, Druida / Bardo, Monge, Bruxo, Feiticeiro), 4×3. Está no projeto, funciona **sem internet**, mas ninguém usa.
  - **5etools** (`D:\Projetos\5etools-src\data`): os arquivos `fluff-class-*.json`, `fluff-races.json` e `fluff-backgrounds.json` trazem as ilustrações oficiais de classes, subclasses, espécies e antecedentes (ex.: `classes/XPHB/Fighter.webp`). As imagens ficam no mesmo servidor que o bestiário já usa (`IMG_BASE` em `tools/importar-5etools.mjs`), então **precisam de internet**. Os cadastros (`data/cadastros/*.json`) hoje não guardam esse caminho.
- Imagem do personagem e do token na ficha: `a.art` e `a.img`, com o recorte do token em `js/sheetart.js` (Planos 74, 75, 78, 80).

## Proposta

### Modal ou página separada
**Continua na modal, só que maior** (quase a tela toda: até 1440×920, com margem de 16 px). Motivo: o assistente abre de 3 lugares, inclusive de dentro da mesa e da ficha ("Subir de nível"). Numa página separada o jogador sairia da mesa no meio da sessão, e para desenvolver não ganhamos nada: o espaço extra vem só de aumentar a janela.

### Visual geral
- **Topo da etapa com arte:** nas etapas Classe, Espécie e Antecedente, a escolha atual aparece num banner de ~220 px, com a ilustração ao fundo escurecendo para a esquerda e para baixo (o mesmo estilo do topo da ficha, Plano 78), o nome em EB Garamond grande e os dados principais por cima (ex.: "d10 · Salvaguardas Força, Constituição · PHB 2024").
- **Etapas à esquerda:** ganham um cabeçalho com a miniatura do personagem (o token, se já tiver) e o nome; cada etapa mostra embaixo do título o que foi escolhido ("Classe · Paladino 3", "Espécie · Anão").
- Sem imagem (sem internet ou o livro não tem): o banner fica com um fundo em degradê violeta e o ícone Lucide da etapa, nada quebrado.

### Classe
- No lugar da lista de nomes, uma **grade de cartões** (3 a 4 por linha) com a ilustração da classe, o nome, o dado de vida e o livro. Busca, filtro de edição e de fonte continuam em cima da grade.
- Clicou num cartão: a grade encolhe para uma coluna de cartões menores à esquerda e o detalhe abre à direita (banner + subclasses + características, como hoje).
- **Subclasses:** os chips viram cartões pequenos com a ilustração da subclasse quando o 5etools tiver.

### Espécie e Antecedente
- Lista à esquerda ganha uma miniatura (carrega só quando aparece na tela). Detalhe com o banner da ilustração.

### Etapa nova: Aparência (só ao criar; não aparece em "Subir de nível")
- Fica logo antes do Resumo.
- **Nome do personagem** (sai da etapa Regras e vem para cá; continua aparecendo nas duas se preferir, ver pergunta 3).
- **Imagem do personagem:** área grande para soltar um arquivo ou clicar e escolher; prévia como o topo da ficha; Trocar e Remover; barra de Enquadramento (Plano 78).
- **Imagem do token:** círculo com a prévia de como fica no mapa; **Recortar da imagem do personagem** (abre o recorte do `sheetart.js`), **Enviar token**, **Remover**, e a escolha "Retrato (círculo) / Token pronto" (Plano 26).
- Mesmas regras do Plano 74: pôr a arte sem token cria o token por recorte automático; token enviado não muda quando a arte muda.
- As imagens ficam na memória da janela enquanto ela está aberta e só são guardadas ao clicar em **Criar ficha**. Fechar o assistente descarta.

### Resumo com a ficha completa
- O Resumo mostra a **ficha 5e de verdade** (`App.Ficha5e.render`) em **modo só leitura**, montada com as escolhas atuais: topo com a arte e o token, atributos, perícias, salvaguardas, ataques, magias, características, recursos, equipamento, tudo como o jogador vai ver na mesa.
- Em cima da ficha fica a faixa "Ainda falta" com os links para cada etapa (como hoje), ou "Tudo escolhido".
- No "Subir de nível", o Resumo mostra a ficha como vai ficar, com as coisas novas destacadas (contorno dourado e a etiqueta "novo") nas características, magias e talentos.
- O que for clicável na ficha (rolar dados, abrir abas internas) continua funcionando para olhar; o que edita fica desligado.

### O que muda ao terminar
- O `onDone` passa a devolver também as imagens: `{ d, name, art, img, imgStyle, imgFromArt, artCrop, artY }` (arquivos ainda não guardados).
- Os 3 lugares que abrem o assistente guardam as imagens do jeito de cada um: a página com `putAsset` (`js/ficha.js`), a mesa com `App.Images.add` (`js/ui.js`). Em "Subir de nível" nada de imagem muda.

### Dados das ilustrações
- `tools/importar-cadastros.mjs` passa a ler os arquivos `fluff-*` do 5etools e grava em cada classe, subclasse, espécie e antecedente um campo **`img`** com o caminho da primeira ilustração (só o caminho, ~40 bytes por registro; os arquivos dos cadastros crescem pouco).
- Para as 12 classes básicas, o cartão e o banner usam **primeiro** o recorte da `ClassesDefault.png` (sem internet, mesmo estilo nas 12) e, se ela não tiver a classe (Artífice, por exemplo), a ilustração do 5etools. Ver pergunta 2.
- O assistente monta o endereço com a mesma base do bestiário. A imagem é só para olhar: nada disso entra na ficha.

## Perguntas para o usuário
1. **Modal ou página?** (a) **Modal maior, quase a tela toda** (recomendo; abre da mesa e da ficha sem sair do jogo); (b) página separada só para o assistente.
2. **Ilustração das classes:** (a) **as 12 da `ClassesDefault.png` primeiro (sem internet, todas no mesmo estilo) e as do 5etools para o resto** (recomendo); (b) só as do 5etools (oficiais, mas precisam de internet e cada uma tem um estilo); (c) só a `ClassesDefault.png` e as outras ficam com o fundo padrão.
3. **Onde fica o nome do personagem:** (a) **só na etapa Aparência** (recomendo, junta a identidade num lugar só); (b) na Regras e na Aparência.
4. **Sem imagem do personagem:** oferecer o botão "Usar a ilustração da classe" na Aparência (ela vira a imagem do personagem, que o jogador troca depois)? (a) **Sim** (recomendo, a ficha já nasce bonita); (b) não.

## Mudanças por arquivo
| Arquivo | O que muda |
|---|---|
| `tools/importar-cadastros.mjs` (e `tools/cadastros-classes.mjs`, `-subclasses`, `-especies`, `-antecedentes`) | lê os `fluff-*` e grava `img` em cada registro |
| `data/cadastros/{classes,subclasses,species,backgrounds}.{json,js}` | regerados com o campo `img` |
| `js/dados5e.js` | `D5.imgUrl(r)`: endereço da ilustração; recorte da `ClassesDefault.png` para as 12 classes |
| `js/assistente5e.js` | janela maior; banner; grade de cartões de classe; miniaturas; etapa Aparência; Resumo com `Ficha5e.render` só leitura; `onDone` com as imagens |
| `src/ui/AssistantSteps.svelte` | cabeçalho com token e nome; o escolhido embaixo de cada etapa |
| `js/ficha5e.js` | aceitar o modo só leitura vindo do assistente e o destaque "novo" (se ainda não existir) |
| `js/ficha.js`, `js/ui.js` | guardar `art`/`img` que vêm do assistente |
| `css/ficha5e.css` | estilos `.a5-*` novos (banner, cartões, Aparência, Resumo) |

## Tutorial, wiki e README
- Ficam para quando você der a função por finalizada (combinado).

## Testes
- Importador: classes, subclasses, espécies e antecedentes com `img`; nada mais muda nos cadastros (comparar antes e depois sem o campo).
- Assistente na página e na mesa: grade de classes com as 12 ilustrações locais; sem internet, banner com o fundo padrão e nada quebrado.
- Aparência: soltar arte, recorte automático do token, recortar de novo, enviar token, remover; Criar ficha → a ficha nasce com `art` e `img` na página e na mesa.
- Fechar o assistente sem criar: nenhuma imagem fica guardada.
- Resumo: ficha completa igual à criada (comparar PV, CA, perícias e magias do Resumo com os da ficha depois de criar); nada edita.
- Subir de nível: sem etapa Aparência, Resumo com o "novo".
- Fotos de cada etapa para você aprovar o visual.
- Testes atuais do assistente, `ficha.js`, `ficha5e_mesa.js`, `imagens.js`, `imagens_pagina.js` e `walk.js` sem erros; 0 processos no fim.

## Respostas do usuário
1. Modal maior.
2. As 12 da `ClassesDefault.png`; o resto usa o que já existe (5etools) e, se não tiver imagem, fica sem: "não vou me preocupar em gerar ou pegar as imagens do que a gente não tem agora".
3. Nome só na Aparência: "não acho que devemos adicionar o nome em 2 lugares, vai deixar o jogador confuso".
4. Botão "Usar a ilustração da classe": sim.

## Resultado
Implementado em 02/12/2026.

**O que entrou**
- **Ilustrações nos cadastros:** `tools/cadastros-imagens.mjs` (novo) lê os `fluff-*` do 5etools e grava `img` (o caminho da primeira ilustração) em cada registro. Ficaram com imagem 26 de 26 classes, 194 de 324 subclasses, 137 de 160 espécies e 99 de 175 antecedentes. O importador chama esse arquivo e ele também roda sozinho para atualizar os cadastros sem regerar o resto. Conferido: tirando o `img`, os quatro cadastros ficaram iguais aos de antes.
- **`js/dados5e.js`:** `artOf` escolhe a ilustração. As 12 classes básicas saem da `imagens/ClassesDefault.png`, que funciona sem internet. O resto vem do 5etools, que precisa de internet. Sem imagem, aparece o ícone da etapa. Também entraram `tileStyle` e `artBlob` (recorta a ilustração da folha ou baixa a do 5etools).
- **Janela:** até 1440×920. As etapas ganharam um cabeçalho com o token e o nome, e mostram o que foi escolhido embaixo de cada nome ("Paladin · Devotion", "Dwarf").
- **Classe:**
  - Sem classe escolhida, aparece uma grade de cartões com as ilustrações.
  - Depois de escolher, a grade vira uma coluna de cartões menores à esquerda e um banner com a arte à direita.
  - As subclasses ganharam miniatura, e a subclasse escolhida ganha um banner próprio quando tem ilustração.
- **Espécie e Antecedente:** miniatura em cada item da lista e banner no detalhe.
- **Aparência (nova; não aparece em "Subir de nível"):**
  - O nome do personagem saiu da etapa Regras e ficou só aqui.
  - Imagem do personagem: soltar um arquivo ou escolher, "Usar a ilustração da classe", Remover e Enquadramento.
  - Token: recorte automático, "Recortar da imagem", "Enviar token" (token pronto), Remover e "Retrato (círculo) / Token pronto".
  - As imagens ficam só na memória da janela e são guardadas ao clicar em Criar ficha (`App.Assist5eHost`: `putAsset` na página, `Images.addBlob` na mesa). Fechar sem criar não guarda nada.
- **Resumo:**
  - Mostra a ficha 5e de verdade (`Ficha5e.render`, só leitura), com a arte, o token e todas as abas, menos Configurar.
  - O que falta escolher fica numa faixa recolhida no topo.
  - Em "Subir de nível", uma faixa dourada lista o que é novo, e as características e magias novas ficam com contorno dourado e a etiqueta "novo".
- **Quem recebe as imagens:** a página (`js/ficha.js`), a mesa (`js/ui.js`; `SHEET5E_KEYS` aceita `art`, `imgFromArt`, `artCrop`, `imgStyle` e `artY`) e o botão "Criar pelo assistente" da ficha 5e (`js/ficha5e.js`).
- **Ficha 5e:** a aba Configurar só aparece quando quem desenha a ficha tem o que mostrar nela.

**Testes**
- `assist5e.js` (ampliado), sem erros. Ele confere:
  - o nome não fica mais em Regras;
  - a grade tem as 12 classes, e o Wizard usa a ilustração local;
  - o banner e a coluna de cartões aparecem, e a etapa mostra a classe escolhida;
  - soltar uma imagem gera a arte e o token recortado dela;
  - "Usar a ilustração da classe" funciona;
  - remover a arte remove também o token recortado dela;
  - o Resumo mostra a ficha com a arte e o token, só para leitura, e a CA do Resumo é igual à da ficha criada;
  - a ficha nasce com as duas imagens guardadas;
  - em "Subir de nível" não aparece a Aparência, e o Resumo mostra o que é novo;
  - um assistente aberto de novo começa sem imagens.
- `assist5e_mesa.js` (ampliado): a ilustração da classe na mesa vira imagem do personagem e token, e os dois ficam nos assets da campanha.
- Sem erros: `atrib5e`, `multi5e`, `ficha5e`, `ficha5e_mesa`, `criatura5e`, `imagens`, `imagens_pagina`, `pagina_arte`, `janela_arte`, `walk` (Pronto), `npm test` e `npm run typecheck`.
- Fotos de cada etapa conferidas, com as ilustrações do 5etools carregando pela internet.
- 0 processos no fim.

**Limitações**
- As ilustrações do 5etools só aparecem com internet. Sem ela, aparece o ícone da etapa, e "Usar a ilustração da classe" funciona apenas com as 12 classes locais.
- Os textos das classes, espécies e antecedentes continuam em inglês, como nos cadastros.

## Ajuste 1 · Token igual ao da mesa (02/12/2026)
**Pedido do usuário:** "reparei que o token é inferior a criação no tabuleiro, as funções deveriam ser no MINIMO as mesmas, por favor alinhem as duas, não faz sentido a tela expecialista ser inferior a tela de ajuste".

**O que faltava na Aparência, comparando com Configurar → Imagens e Configurar na mesa:**
- Montar e ajustar o token 3D (Plano 76).
- Tamanho do token.
- Cor do token.
- "Imagem no tabuleiro", que na mesa fica sempre à vista.
- Enquadramento de 0 a 60, com "Alto" e "Meio".
- Os mesmos textos e regras dos botões ("Trocar" e "Enviar token", e o texto que diz de onde o token veio, incluindo "Token 3D").

**Feito:**
- A Aparência tem agora todas essas opções, com os mesmos textos da mesa.
- As imagens do assistente ganharam ids temporários (`A5.blobs`), para a janela do token 3D funcionar antes de a ficha existir (o personagem sem fundo e a outra imagem de fundo também).
- Ao criar a ficha, os ids temporários viram ids de verdade, inclusive os de dentro de `token3d`, e o 3D pode ser ajustado depois na ficha.
- `res.look` passou a levar `size`, `color` e `token3d`. A mesa aceita os três em `SHEET5E_KEYS`.
- O círculo do token mostra a cor e a inicial quando não há imagem, como na mesa.

**Testes:**
- `assist5e.js` ganhou os casos novos:
  - as mesmas opções de token da mesa e o enquadramento até 60;
  - tamanho 2×2 e cor;
  - montar o token 3D com o personagem sem fundo e a moldura dourada;
  - a Aparência mostra "Token 3D" e "Ajustar token 3D";
  - a ficha criada tem `imgStyle 'pop'`, `token3d` com a moldura e o recorte guardados nos assets, tamanho 2 e a cor.
- Sem erros: `assist5e_mesa`, `token3d`, `imagens`, `imagens_pagina`, `ficha5e`, `ficha5e_mesa`, `atrib5e`, `walk` (Pronto) e `typecheck`.
- 0 processos no fim.

