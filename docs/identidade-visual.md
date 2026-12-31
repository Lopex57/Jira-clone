# Identidade visual

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="marca/logotipo-escuro.svg">
  <img src="marca/logotipo-claro.svg" alt="Eixo" width="260">
</picture>

O nome vem da linha que dá direção ao trabalho. A marca e a interface usam só três formas, sempre com pontas redondas: **linha, arco e ponto**.

- [Princípios](#princípios)
- [Marca](#marca)
- [Cores](#cores)
- [Letra](#letra)
- [Cantos e espaços](#cantos-e-espaços)
- [Situação pela forma](#situação-pela-forma)
- [Peças](#peças)
- [Textos](#textos)
- [Como mudar](#como-mudar)

| Tema claro | Tema escuro |
|---|---|
| ![Quadro no tema claro](imagens/quadro.png) | ![Quadro no tema escuro](imagens/quadro-escuro.png) |

![Quadro, backlog e tarefa no celular](imagens/celular.png)

## Princípios

1. **Planos no lugar de linhas.** Fundo, folha e cartão têm tons diferentes. A diferença de tom separa as áreas.
2. **Um acento só.** O íon marca ação, seleção e avanço. O laranja fica reservado para prazo e erro.
3. **Forma antes da cor.** Toda situação tem um desenho próprio, legível sem distinguir cores.
4. **Pontas redondas.** Traços, barras e botões terminam sempre em curva.

## Marca

| Arquivo | Uso |
|---|---|
| [`marca/logotipo-claro.svg`](marca/logotipo-claro.svg) | Nome, sobre fundo claro |
| [`marca/logotipo-escuro.svg`](marca/logotipo-escuro.svg) | Nome, sobre fundo escuro |
| [`marca/simbolo-claro.svg`](marca/simbolo-claro.svg) | Símbolo, sobre fundo claro |
| [`marca/simbolo-escuro.svg`](marca/simbolo-escuro.svg) | Símbolo, sobre fundo escuro |
| [`src/app/icon.svg`](../src/app/icon.svg) | Ícone da aba do navegador |

O "x" são dois arcos de costas, e o espaço entre eles é o eixo. O arco da direita é sempre íon; o resto usa a cor do texto.

- Use o símbolo quando não couber o nome, como no menu recolhido e no celular.
- Não troque a cor do arco, não feche o espaço entre os arcos e não use pontas retas.

No código, os dois estão em `src/components/ui/logo.tsx` (`Logo` e `Symbol`) e acompanham o tema sozinhos.

## Cores

| Uso | Variável | Classe | Claro | Escuro |
|---|---|---|---|---|
| Fundo da janela e raias | `--ground` | `bg-ground` | `#E5ECEC` | `#081113` |
| Folha da tela e janelas | `--sheet` | `bg-sheet` | `#F6F9F9` | `#0F1C1F` |
| Cartões e campos | `--card` | `bg-card` | `#FFFFFF` | `#1A2A2E` |
| Texto | `--ink` | `text-ink` | `#0E1B1F` | `#EAF3F3` |
| Texto de apoio | `--soft` | `text-soft` | `#4A5C61` | `#9DB1B5` |
| Contorno de campos e pontos | `--edge` | `border-edge` | `#6D8084` | `#728A8F` |
| Linha discreta | `--line` | `border-line` | `#D3DCDD` | `#263A3E` |
| Íon | `--ion` | `bg-ion`, `text-ion` | `#006F6C` | `#5CEBDD` |
| Íon ao passar o mouse | `--ion-strong` | `bg-ion-strong` | `#005856` | `#8DF3E9` |
| Texto sobre íon | `--on-ion` | `text-on-ion` | `#FFFFFF` | `#06201F` |
| Seleção | `--tint` | `bg-tint` | `#CBE8E5` | `#12403F` |
| Aviso | `--alert` | `text-alert` | `#A83800` | `#FFA36B` |
| Fundo de aviso | `--ember` | `bg-ember` | `#FCE7DC` | `#3B2417` |

Os gráficos usam `--todo`, `--doing` e `--done`.

Pessoas e projetos escolhem entre oito cores (`PALETTE`, em `src/lib/labels.ts`): `#006F6C`, `#2B5C8A`, `#5B4FA3`, `#8A3F73`, `#A83800`, `#7A5A00`, `#3B6E32` e `#4A5C61`.

### Contraste

A referência é a WCAG 2.1 no nível AA: 4,5 para texto e 3 para contorno de campo. A tabela traz o menor valor de cada par, calculado a partir das cores acima.

| Par | Claro | Escuro |
|---|---|---|
| Texto sobre fundo, folha, cartão e seleção | 13,57 | 10,17 |
| Texto de apoio sobre fundo, folha e cartão | 5,86 | 6,64 |
| Íon sobre fundo, folha e cartão | 5,03 | 10,17 |
| Texto sobre íon | 6,02 | 11,65 |
| Aviso sobre fundo de aviso | 5,45 | 7,38 |
| Contorno sobre fundo, folha e cartão | 3,46 | 4,06 |

## Letra

[SN Pro](https://github.com/supernotes/sn-pro), de pontas redondas, com licença OFL. Vem do pacote `@fontsource-variable/sn-pro` e é servida pelo próprio site.

| Uso | Tamanho | Peso |
|---|---|---|
| Título da tela | 32 | 300 |
| Números da visão geral | 30 | 300 |
| Título da tarefa aberta | 28 | 300 |
| Título de janela e de seção | 24 | 300 |
| Título de painel e de coluna | 15 a 16 | 600 |
| Texto | 15 | 400 |
| Etiquetas e datas | 13 | 400 a 600 |

O texto comum não fica abaixo de 13. As exceções são as marcas de dia do cronograma, o contador do sino e as iniciais dos avatares.

## Cantos e espaços

O canto de dentro é o de fora menos a folga. Uma raia de 24 com folga de 8 recebe um cartão de 16.

| Peça | Canto |
|---|---|
| Folha e janelas | 32 |
| Raias e painéis | 24 |
| Áreas de texto e avisos | 20 |
| Cartões e faixas de lista | 16 |
| Botões, campos, filtros, etiquetas e itens do menu | Pílula |
| Pessoas e ações só com ícone | Círculo |

Botões e campos têm 40 de altura. No celular, a folha e a raia usam 24.

## Situação pela forma

| Situação | Linha (coluna, lista, tarefa) | Cápsula (barra do sprint) | Barra do cronograma |
|---|---|---|---|
| A fazer | Pontos | Pontos | Contorno pontilhado |
| Em andamento | Parte cheia e pontos | Metade cheia | Metade cheia |
| Em revisão | Inteira com nó aberto | Só contorno | Metade cheia |
| Concluída | Inteira com nó cheio | Cheia | Cheia |

"Em revisão" é a última coluna quando o projeto tem duas ou mais da etapa "em andamento". Com várias colunas assim, a parte cheia da linha cresce a cada uma. No cronograma, a barra de uma epic mostra a proporção de tarefas concluídas.

A regra está em `shapesOf`, em `src/lib/labels.ts`, e vale também no servidor, para telas que juntam vários projetos.

## Peças

| Peça | Onde | Observação |
|---|---|---|
| `Button`, `buttonClass` | `ui/kit.tsx` | Variantes `primary`, `default`, `ghost` e `danger`. Uma ação principal por área |
| `IconButton` | `ui/kit.tsx` | Sempre com nome, que aparece como dica |
| `Segments` | `ui/kit.tsx` | Escolha entre poucas opções. Com `tabs`, funciona como abas |
| `Modal`, `Confirm` | `ui/kit.tsx` | `Confirm` antes de apagar algo |
| `Field` | `ui/kit.tsx` | Rótulo, ajuda e erro ligados ao campo |
| `Avatar`, `Empty`, `Skeleton` | `ui/kit.tsx` | Pessoa, tela vazia e carregamento |
| `Menu`, `Popover`, `MultiFilter` | `ui/menu.tsx` | Menus e filtros |
| `StatusLine`, `StatusChip` | `ui/marks.tsx` | Situação pela forma |
| `Weave` | `ui/marks.tsx` | Barra de cápsulas |
| `TypeIcon`, `PriorityIcon`, `ProjectIcon` | `ui/marks.tsx` | Prioridade em cinco degraus |

Classes prontas em `globals.css`:

| Classe | Uso |
|---|---|
| `.field` | Campo de texto, seleção e área de texto |
| `.panel` | Superfície rebaixada |
| `.rows` | Lista de faixas dentro de uma superfície |
| `.strips` | Tabela com linhas em forma de faixa |
| `.dots` | Linha de pontos |

## Textos

- Diga o que acontece: "Concluir sprint", e não "Confirmar".
- O botão e o aviso usam o mesmo verbo: "Salvar perfil" leva a "Perfil salvo".
- O erro explica como resolver: "Escolha uma data depois do início."
- Tela vazia indica o próximo passo.
- Só a primeira palavra com maiúscula. Sem caixa alta em rótulos.

## Como mudar

- **Cores**: altere as variáveis em `src/styles/globals.css`, nos dois temas. Não use cor fixa nas telas: elas quebram o tema escuro. Recalcule o contraste depois.
- **Letra**: troque o `@import` e `--font-sans` no mesmo arquivo. A política de segurança só aceita fontes servidas pelo próprio site.
- **Tema**: `src/lib/theme-script.ts` aplica o tema antes da primeira pintura, e `src/hooks/use-theme.ts` faz a troca.
- **Gráficos novos**: use as variáveis de cor. A exportação em PDF as converte para o tema claro; uma variável nova precisa entrar na lista de `paperColors`, em `src/lib/export.ts`.
