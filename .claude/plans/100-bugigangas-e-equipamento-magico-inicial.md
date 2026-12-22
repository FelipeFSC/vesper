# Plano 100 · Bugigangas e equipamento mágico inicial

**Status:** Concluído
**Versão:** 1.x
**Pedido do usuário:** Faça a implementação da escolha de Equipamento Magico Inicial e Bugigangas na criação de personagem. No Step de Regras: adicionar dois checkboxes que já começam marcados para Bugigangas e Equipamento mágico inicial. Caso Equipamento mágico inicial seja marcado na versão 5e, perguntar Nivel de magia no cenário em input checkbox. No Step de equipamentos: caso ativo no Step de Regras, deixa o jogador rolar ou escolher o Equipamentos de Bugigangas e Equipamento mágico inicial.

## Objetivo

Permitir que personagens recebam uma bugiganga e os itens mágicos iniciais previstos nas tabelas da sua edição e nível, por escolha ou sorteio, no assistente de criação. Os itens recebidos entram no inventário final do personagem.

## Como funciona hoje

- `js/assistente5e.js` monta o equipamento de classe e antecedente na etapa Equipamento e em `equipInto`, e carrega o catálogo de itens sob demanda. O Resumo utiliza a mesma montagem da ficha final.
- `data/cadastros/items.json` contém as tabelas de bugigangas dos PHBs e de fontes temáticas como descrições tabulares, além dos registros de itens mágicos, grupos e famílias de variantes.
- `App.Dados5e.visible('items')` aplica as fontes habilitadas. `App.Ficha5e.pick` é o seletor de registros; `App.Ficha5e.addItem` monta o inventário e ataques de armas. A Biblioteca possui a resolução de famílias em `famResolve`.
- As tabelas oficiais de equipamento inicial estão nos dados locais do Dungeon Master's Guide de 2014 e do Player's Handbook de 2024. Ambas funcionam como orientação para o mestre.

## Proposta

### Regras

- Incluir uma seção Equipamento inicial, com checkboxes Bugigangas e Equipamento mágico inicial, inicialmente marcados em ambas as edições.
- Na edição 5e (2014), quando Equipamento mágico inicial estiver ativo, mostrar três checkboxes mutuamente exclusivos para Pouca magia, Magia padrão e Muita magia. Magia padrão é a seleção inicial. Selecionar outro nível substitui a escolha atual. Na edição 2024, ocultar essa escolha.
- As opções e a concessão de equipamentos novos aplicam-se apenas à criação de personagem, incluindo criação em níveis superiores.

### Bugigangas

- Na etapa Equipamento, mostrar o grupo Bugigangas se a regra estiver marcada. Usar a tabela do PHB da edição atual por padrão, quando disponível; permitir escolher uma tabela temática de fonte habilitada, identificada pelo nome e pela fonte. Respeitar as fontes habilitadas, inclusive quando a tabela padrão estiver indisponível, e mostrar a indisponibilidade em caso de lista vazia.
- Reutilizar as tabelas dos cadastros, com seus dados e intervalos originais. Reconhecer d6, d8, d10, d12 e d100, faixas numeradas e o resultado `00` como 100 no d100. Validar a cobertura da tabela e permitir uma escolha individual ou rolagem com o dado correspondente.
- Exibir o resultado e os controles Rolar, Escolher e Remover. Guardar apenas uma bugiganga selecionada por personagem, com o texto daquele resultado, quantidade 1 e a fonte respectiva. O inventário deve receber a bugiganga individual, não a tabela completa.

### Equipamento mágico inicial

As vagas são determinadas pelo nível inicial e pela edição. Cada vaga tem uma raridade específica.

**5e (2014)** — tabela Starting Equipment do DMG.

| Nível | Pouca magia | Magia padrão | Muita magia |
|---|---|---|---|
| 1–4 | Nenhum | Nenhum | Nenhum |
| 5–10 | Nenhum | Nenhum | 1 incomum |
| 11–16 | 1 incomum | 2 incomuns | 3 incomuns, 1 raro |
| 17–20 | 2 incomuns | 2 incomuns, 1 raro | 3 incomuns, 2 raros, 1 muito raro |

**5.5e (2024)** — tabela Starting Equipment at Higher Levels do PHB.

| Nível | Comum | Incomum | Raro | Muito raro |
|---|---:|---:|---:|---:|
| 1 | 0 | 0 | 0 | 0 |
| 2–4 | 1 | 0 | 0 | 0 |
| 5–10 | 1 | 1 | 0 | 0 |
| 11–16 | 2 | 3 | 1 | 0 |
| 17–20 | 2 | 4 | 3 | 1 |

- Na etapa Equipamento, quando a opção estiver ativa, apresentar as vagas agrupadas por raridade. Cada vaga permite rolar, escolher na Biblioteca, substituir ou remover um item sem afetar outras vagas. Informar quando o personagem não tiver direito a itens mágicos pelo nível escolhido.
- Usar os itens mágicos concretos da raridade exata, considerando fontes habilitadas e a edição do personagem por padrão, com opção de incluir outras edições compatíveis como nos seletores existentes. Oferecer busca e filtro de fonte na seleção manual; o sorteio usa a lista elegível para a vaga, com a mesma probabilidade para cada resultado concreto. Permitir repetições entre vagas.
- Disponibilizar também versões concretas de grupos e famílias de variantes, como uma Longsword +1. Reutilizar a resolução de bases e bônus da Biblioteca, incluindo a fonte mágica, a descrição e os dados de arma ou armadura na cópia usada para criar a ficha.
- O ouro adicional das tabelas de nível superior não faz parte deste pedido.

### Estado e inventário

- Manter as escolhas no estado do assistente, independentemente dos pacotes de classe e antecedente. Guardar referência à tabela e ao resultado da bugiganga, e referências aos itens concretos (incluindo a base de variantes quando aplicável) nas vagas.
- Rolar apenas mediante ação da pessoa. Navegar, abrir o Resumo ou recalcular a prévia não consome novas rolagens nem duplica equipamentos. As escolhas válidas são mantidas ao alterar o nível ou cenário, conforme as vagas restantes de cada raridade; remover escolhas em vagas excedentes. Ao trocar a edição, limpar os resultados antigos e reiniciar a escolha de magia padrão; conservar as preferências dos dois checkboxes. Desmarcar uma regra remove seus resultados. Se uma fonte deixar de estar habilitada, remover escolhas que se tornarem indisponíveis. Não alterar itens já incorporados a fichas existentes.
- Integrar o inventário e os ataques das armas com a lógica existente, copiando os dados necessários para a ficha funcionar offline. Exibir as escolhas na prévia do Resumo e na ficha final, sem alterar o equipamento normal da classe e do antecedente. Manter a possibilidade existente de criar com escolhas pendentes após aviso, sem gerar itens automaticamente.

## Perguntas para o usuário

1. Ouro adicional: incluir somente itens mágicos, conforme resposta do usuário.
2. Bugigangas: tabela do PHB da edição escolhida e tabelas temáticas de fontes habilitadas, conforme resposta do usuário.
3. Sorteio: chances iguais entre itens elegíveis da Biblioteca, conforme resposta do usuário.
4. Repetição: permitir selecionar ou sortear cada vaga de forma independente, inclusive itens repetidos, conforme resposta do usuário.
5. Nível de magia padrão e famílias de variantes: proposta de Magia padrão inicialmente marcada e inclusão das variantes concretas no catálogo elegível.

## Mudanças por arquivo

| Arquivo | O que muda |
|---|---|
| `js/assistente5e.js` | Regras, controles de Equipamento, estado de novas escolhas, avisos e montagem do inventário. |
| `src/domain/starting-equipment.mjs` | Tabelas de níveis e raridades, leitura de tabelas de bugigangas e candidatos concretos para os sorteios. |
| `src/domain/item-variants.mjs`, `js/cadastros.js` | Compartilhar a resolução das variantes da Biblioteca com o assistente. |
| `js/ficha5e.js`, `js/regras5e.js` | Reutilizar o seletor pesquisável e a montagem de itens da ficha, inclusive variantes. |
| `css/ficha5e.css` | Grupos e vagas responsivos, seguindo os estilos existentes. |
| `tests/browser.mjs` e testes de domínio, quando necessário | Verificação de tabelas, sorteios, seleção, ficha final e regressões. |
| `js/tutorial.js`, `.claude/testes/walk.js`, `wiki/index.html`, `README.md` | Documentar o novo fluxo e cobrir o passo no tutorial. |

## Tutorial, wiki e README

- Novo passo do tutorial sobre ativação das opções, tabelas, escolha e rolagem das vagas, com atualização do teste `walk.js`.
- Seção na wiki da criação passo a passo, com as regras de ambas as edições e explicação da seleção.
- Atualizar a linha sobre as fichas de D&D 5e no README.

## Testes

- Conferir todos os intervalos de nível e seus extremos, os três níveis de magia de 2014, a independência das opções e o modo subir de nível.
- Verificar bugigangas de 2014 e 2024, tabelas temáticas, intervalos e resultado 00/100, escolhas, rolagens e persistência na ficha.
- Testar seleção e sorteio de itens de cada raridade, fontes, repetição, variantes e armas com bônus, remoção, desativação e troca de nível/edição/cenário. Verificar que não há duplicação, que a prévia e a ficha final correspondem e que não se adiciona ouro de nível superior.
- Conferir avisos quando faltarem escolhas ou não houver resultados elegíveis. Verificar o layout em desktop e 390 × 667.
- Executar build, checagem de tipos, testes unitários pertinentes, navegador (assistente de ficha e da mesa) e tutorial completo. Confirmar 0 processos temporários de teste no fim.

## Resultado

Implementado em 20/12/2026, após aprovação do usuário.

- A etapa Regras oferece os dois checkboxes inicialmente marcados e o nível de magia exclusivo de 2014, com Magia padrão selecionada. O equipamento mágico segue as tabelas de 2014 e 2024, sem acréscimo de ouro.
- A etapa Equipamento oferece 45 tabelas de bugigangas dos dados locais (respeitando a edição do PHB e as fontes habilitadas), com escolha e rolagem pelo dado e intervalos originais. Cada vaga mágica permite escolha e sorteio uniforme dos candidatos concretos de sua raridade, incluindo as variantes resolvidas e as versões de grupos. As repetições são permitidas. O filtro de edição pode ser ampliado pela pessoa.
- As escolhas válidas são mantidas na navegação e na alteração do nível/cenário, com limpeza das vagas excedentes e fontes desabilitadas. As opções desmarcadas e a troca de edição removem as escolhas anteriores correspondentes. O Resumo e a ficha final utilizam a mesma montagem do inventário. Os bônus das variantes de armas e armaduras são preservados pelos modelos existentes da ficha.
- Tutorial, wiki e README atualizados.
- `npm.cmd run build` passou, com aviso de tamanho de bundles do Vite. `npm.cmd run typecheck` passou com zero erros e avisos. `npm.cmd test` passou com 16 testes, incluindo todas as progressões por nível, leitura de dados e variantes concretas.
- `node tests/browser.mjs --starting-equipment` passou no Edge, incluindo escolha manual, rolagem, repetição, troca de nível/edição, remoção de fonte, variante +1 com ataque, desativação, preservação das moedas, tela estreita e comparação da prévia com a ficha criada. `--house-rules` também passou.
- Regressões `assist5e`, `assist5e_mesa`, `cadastros` e `walk` passaram com `erros: []`. O tutorial percorreu 48 passos e terminou em Pronto. As fichas criadas na página e na mesa receberam bugigangas e itens mágicos.
- `git diff --check` passou. Todos os processos temporários de teste foram encerrados; `Get-Process` confirmou apenas os três processos Node preexistentes e nenhum Edge.

## Ajuste 1 · Ordem das seções

- Mover Equipamento inicial para acima de Regras da Casa na etapa Regras e conferir a ordem nas duas edições.

Implementado em 20/12/2026. O build e o teste `--starting-equipment` no Edge passaram, confirmando a ordem Regras, Equipamento inicial e Regras da Casa nas duas edições. O tutorial completo terminou em Pronto, com `erros: []`. Os processos de teste foram encerrados.
