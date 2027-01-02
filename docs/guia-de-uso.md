# Guia de uso

Para quem vai usar o Eixo no dia a dia. Não exige conhecimento técnico.

- [Começar](#começar)
- [Projetos](#projetos)
- [Tarefas](#tarefas)
- [Quadro](#quadro)
- [Backlog e sprints](#backlog-e-sprints)
- [Cronograma e calendário](#cronograma-e-calendário)
- [Relatórios](#relatórios)
- [Busca](#busca)
- [Automações](#automações)
- [GitHub](#github)
- [Avisos](#avisos)
- [Equipe e permissões](#equipe-e-permissões)
- [Sua conta e o tema](#sua-conta-e-o-tema)
- [Atalhos de teclado](#atalhos-de-teclado)

## Começar

1. Crie sua conta em **Criar conta**. Você recebe um espaço próprio e vira administrador dele.
2. Em **Projetos**, use **Criar projeto**. Escolha um nome, uma chave curta (como `DEV`) e o tipo.
3. No **Quadro** ou no **Backlog**, crie as primeiras tarefas.

A chave identifica as tarefas (`DEV-1`, `DEV-2`) e não pode ser trocada depois.

## Projetos

| Tipo | Quando usar | Telas a mais |
|---|---|---|
| Scrum | Trabalho em ciclos com começo e fim | Backlog e Sprints |
| Kanban | Fluxo contínuo, com limite de tarefas por coluna | |
| Gerenciamento de tarefas | Lista simples | |

Em **Configurações** do projeto:

- **Geral**: nome, descrição, ícone, cor, responsável e tipo. Também arquiva ou exclui o projeto. Um projeto arquivado só pode ser consultado, e dá para reativar.
- **Pessoas**: quem participa e com qual permissão.
- **Colunas**: nome, ordem, etapa e limite de cada coluna. Ao remover uma coluna com tarefas, você escolhe para onde elas vão.
- **Fluxo de trabalho**: se ligado, só as mudanças de situação marcadas são aceitas.

A estrela ao lado do projeto o coloca nos favoritos da visão geral.

## Tarefas

Abra uma tarefa clicando nela em qualquer tela. As mudanças nos campos são salvas na hora; só a descrição e os comentários têm botão para confirmar.

| Tipo | Uso |
|---|---|
| Epic | Objetivo grande, que reúne outras tarefas |
| Story | Algo que a pessoa usuária ganha |
| Task | Trabalho comum |
| Bug | Defeito |
| Subtask | Parte de uma story, task ou bug. Acompanha o sprint da principal |

Uma tarefa também pode ter:

- **Dependências**: digite o identificador da tarefa que bloqueia esta. O sistema recusa ciclos.
- **Anexos**: até 4 MB cada. Aceita imagem (PNG, JPEG, GIF, WebP), PDF, Word, Excel, PowerPoint, ZIP e texto (TXT, LOG, MD, CSV, JSON, SQL).
- **Comentários**: digite `@` para mencionar alguém do projeto.
- **Histórico**: quem mudou o quê e quando.

Se duas pessoas editarem a descrição ao mesmo tempo, a segunda recebe um aviso em vez de apagar o texto da primeira.

## Quadro

Arraste os cartões entre as colunas com o mouse ou o toque. Pelo teclado, foque o cartão, aperte Espaço, use as setas e aperte Espaço de novo.

A linha no topo de cada coluna mostra a situação pela forma:

| Forma | Situação |
|---|---|
| Pontos | A fazer |
| Linha pela metade | Em andamento |
| Linha inteira com nó aberto | Em revisão |
| Linha inteira com nó cheio | Concluída |

- A barra acima do quadro tem uma cápsula por tarefa do sprint. Com mais de 24 tarefas, ela junta as cápsulas por situação.
- Uma coluna acima do limite fica laranja. O limite avisa, mas não impede.
- Os prazos aparecem como "Vence hoje", "Vence amanhã" ou "Atrasada".
- Dá para filtrar por texto, responsável, prioridade, epic e tipo, e agrupar por responsável, epic ou prioridade.

Em projetos Scrum, o quadro mostra só o sprint ativo.

## Backlog e sprints

1. No **Backlog**, use **Criar sprint**.
2. Arraste as tarefas para dentro dele.
3. Use **Iniciar sprint** e defina início e término.
4. Ao terminar, use **Concluir sprint** e escolha para onde vão as tarefas abertas: backlog, um sprint novo ou um já planejado.

Só um sprint fica ativo por projeto. Sprints concluídos não podem ser editados.

A tela **Sprints** mostra o histórico e a velocidade, que é a média de pontos dos três últimos concluídos.

## Cronograma e calendário

- **Cronograma**: arraste a barra para mudar o período ou as pontas para mudar uma data. Escolha a escala em semanas, meses ou trimestres. A linha laranja marca uma dependência com datas sobrepostas.
- **Calendário**: mostra as tarefas pelo vencimento, por mês ou semana. Arraste para outro dia para mudar o prazo.

## Relatórios

Escolha um período de até um ano. São dez relatórios:

| Relatório | O que responde |
|---|---|
| Burndown | Quanto falta do sprint a cada dia |
| Burnup | Quanto foi concluído em relação ao total do sprint |
| Relatório do sprint | O que foi concluído, ficou em aberto ou foi removido |
| Velocidade | Pontos planejados e concluídos por sprint |
| Fluxo cumulativo | Quantas tarefas havia em cada etapa |
| Criadas e resolvidas | Entrada e saída de tarefas por dia |
| Tempo médio de conclusão | Dias entre criar e concluir, por tipo |
| Tarefas por status | Distribuição por coluna |
| Distribuição por prioridade | Distribuição por prioridade |
| Distribuição por responsável | Distribuição por pessoa |

**Exportar CSV** gera os números para planilha. **Exportar PDF** gera os gráficos, sempre nas cores claras.

## Busca

A barra do topo encontra tarefas e projetos a partir de duas letras. A **Busca avançada** tem filtros prontos e aceita consultas escritas:

```
project = "DEV" AND status = "In Progress"
assignee = currentUser() AND due <= 7d ORDER BY due
priority >= High AND resolved IS EMPTY
type IN (Bug, Story) AND label NOT IN ("interno")
sprint = openSprints() AND points IS EMPTY
```

Combine as partes com `AND`, `OR`, `NOT` e parênteses.

| Campos | Operadores aceitos |
|---|---|
| `project`, `status`, `assignee`, `reporter`, `sprint`, `type`, `epic`, `label`, `component`, `version`, `key` | `=`, `!=`, `IN`, `NOT IN` |
| `title`, `description`, `text` | os de cima, mais `~` (contém) e `!~` (não contém). `text` procura no título, na descrição e nos comentários |
| `priority`, `points`, `created`, `updated`, `due`, `resolved` | os da primeira linha, mais `>`, `>=`, `<`, `<=` |

- `IS EMPTY` e `IS NOT EMPTY` valem para `assignee`, `reporter`, `sprint`, `epic`, `version`, `points`, `due`, `resolved`, `label`, `component` e `description`.
- Datas: `2026-12-31`, `today()` ou relativas, como `-7d`, `2w` e `1m`.
- `currentUser()` é você. `openSprints()` são os sprints ativos.
- Termine com `ORDER BY campo`, seguido de `ASC` ou `DESC`, para ordenar.

## Automações

Cada regra tem um acontecimento, condições opcionais e uma ou mais ações.

| Quando | Então |
|---|---|
| Tarefa criada, status alterado, tarefa concluída, prioridade alterada, responsável alterado, tarefa atrasada | Notificar o responsável, quem criou ou o responsável pelo projeto; mudar a prioridade; adicionar uma label; registrar no histórico |
| Sprint iniciado, sprint concluído | Notificar o responsável pelo projeto; registrar no histórico |

As condições olham prioridade, tipo, status e responsável, e valem só para acontecimentos de tarefa. Cada regra mostra as 20 últimas execuções. A ação de uma regra não dispara outra regra.

## GitHub

Ligue um projeto a um ou mais repositórios para ver os commits dentro das tarefas.

1. Em **Configurações → GitHub**, adicione o repositório. É preciso ter permissão para editar o projeto.
2. Siga os passos da tela para cadastrar o aviso (webhook) no GitHub, com o endereço e o segredo mostrados.
3. Cite a tarefa na mensagem do commit, como em `DEV-12: corrige o login`.

O commit aparece na seção **Código** da tarefa e no histórico. Uma mensagem pode citar várias tarefas do projeto. Commits enviados antes da ligação não entram, e o status da tarefa não muda sozinho.

## Avisos

O sino mostra quando você:

- recebe uma tarefa ou é mencionado;
- tem uma tarefa sua, ou criada por você, movida por outra pessoa;
- tem um prazo para amanhã, para hoje ou vencido;
- participa de um projeto em que um sprint começou;
- é o destino de uma automação.

Os avisos aparecem dentro do sistema. Não há envio deles por e-mail.

## Equipe e permissões

O administrador convida pessoas em **Equipe**. O sistema gera um link válido por sete dias e de uso único. Se o envio de e-mail não estiver configurado, copie o link e mande você mesmo.

| O que pode fazer | Administrador | Gerente de projeto | Membro | Visualizador |
|---|:-:|:-:|:-:|:-:|
| Consultar | sim | sim | sim | sim |
| Criar e editar tarefas, comentar, anexar | sim | sim | sim | |
| Excluir tarefas | sim | sim | | |
| Gerenciar sprints | sim | sim | | |
| Criar e configurar projetos | sim | sim | | |
| Excluir projetos | sim | | | |
| Convidar e gerenciar pessoas | sim | | | |

- O administrador vê todos os projetos do espaço. Os demais veem só aqueles em que participam.
- Cada projeto define a permissão da pessoa dentro dele. Quem é visualizador no espaço continua só visualizador em qualquer projeto.
- Cada pessoa edita e exclui apenas os próprios comentários.

## Sua conta e o tema

Em **Perfil e segurança** você muda nome, cargo, cor do avatar e senha, e encerra sessões abertas em outros aparelhos. Trocar a senha encerra as outras sessões.

O sistema segue o tema do seu aparelho. Para fixar um, use **Usar tema escuro** ou **Usar tema claro** no pé do menu. A escolha vale para aquele navegador.

## Atalhos de teclado

| Tecla | Ação |
|---|---|
| `c` | Criar tarefa |
| `/` | Buscar |
| `g` e depois `i` | Visão geral |
| `g` e depois `p` | Projetos |
| `g` e depois `q` | Quadro do projeto atual |
| `g` e depois `b` | Backlog do projeto atual |
| `[` | Recolher ou abrir o menu |
| `?` | Ver os atalhos |
| Espaço, setas, Espaço | Mover o cartão em foco |
