# API

Referência das rotas usadas pela interface. Todas ficam em `/api`, recebem e devolvem JSON e são tratadas por `src/server/http.ts`.

- [Como chamar](#como-chamar)
- [Erros](#erros)
- [Entrada e conta](#entrada-e-conta)
- [Projetos](#projetos)
- [Tarefas](#tarefas)
- [Sprints](#sprints)
- [Automações](#automações)
- [GitHub](#github)
- [Pessoas](#pessoas)
- [Painel, relatórios, busca e avisos](#painel-relatórios-busca-e-avisos)

## Como chamar

A sessão fica no cookie `trama_sessao`, criado ao entrar. Não há chave de acesso para programas externos.

Toda requisição que não seja `GET` precisa do cabeçalho `Origin` com o endereço do próprio site. O navegador envia sozinho; em outras ferramentas, informe à mão:

```bash
SITE=http://localhost:3000

curl -c sessao.txt -H "Origin: $SITE" -H "Content-Type: application/json" \
  -d '{"email":"admin@demo.local","password":"trama-demo-2026"}' $SITE/api/auth/login

curl -b sessao.txt $SITE/api/projects

curl -b sessao.txt -H "Origin: $SITE" -H "Content-Type: application/json" \
  -d '{"title":"Revisar textos","type":"TASK","priority":"HIGH"}' $SITE/api/projects/DEV/issues
```

Esses dados de entrada existem só no banco local de demonstração.

Nas rotas abaixo:

- `:ref` de projeto aceita o identificador interno ou a chave (`DEV`).
- `:ref` de tarefa aceita o identificador interno ou a chave visível (`DEV-12`).
- Datas de início e vencimento usam `AAAA-MM-DD`.
- Rotas sem resposta própria devolvem `{ "ok": true }`.

A permissão exigida segue a tabela do [guia de uso](guia-de-uso.md#equipe-e-permissões). A regra completa está em `src/lib/permissions.ts`.

## Erros

```json
{ "error": "Escreva um título para a tarefa.", "field": "title" }
```

`field` só aparece nos erros de validação, quando é possível apontar o campo.

| Código | Quando |
|---|---|
| 400 | Pedido contraria uma regra, como iniciar um segundo sprint |
| 401 | Sem sessão, sessão vencida ou senha errada |
| 403 | Sem permissão, ou requisição vinda de outro site |
| 404 | Não existe, ou a pessoa não tem acesso ao projeto |
| 409 | Nome repetido, item em uso ou texto alterado por outra pessoa |
| 422 | Dados inválidos |
| 429 | Requisições demais em um minuto |
| 500 | Falha no servidor |

## Entrada e conta

As rotas `/auth`, menos a de saída, não exigem sessão.

| Rota | O que faz |
|---|---|
| `POST /auth/register` | Cria conta e espaço. `name`, `email`, `password`; opcionais `jobTitle` e `workspace` |
| `POST /auth/login` | Entra. `email`, `password` |
| `POST /auth/logout` | Encerra a sessão atual |
| `POST /auth/forgot` | Pede o link de recuperação. `email`. A resposta não revela se a conta existe |
| `POST /auth/reset` | Define a nova senha. `token`, `password` |
| `GET /auth/invite/:token` | Dados do convite |
| `POST /auth/invite/:token` | Aceita o convite. `password`; `name` para quem ainda não tem conta |
| `GET /me` | Pessoa, permissões, espaços e quantidade de avisos não lidos |
| `PATCH /me` | `name`, `jobTitle`, `avatarColor`, `prefs`; para trocar a senha, `currentPassword` e `newPassword` |
| `POST /me/workspace` | Muda de espaço. `workspaceId` |
| `GET /me/sessions` | Sessões abertas |
| `DELETE /me/sessions/:id` | Encerra uma sessão |

## Projetos

| Rota | O que faz |
|---|---|
| `GET /projects` | Projetos visíveis |
| `POST /projects` | Cria. `name`, `key`, `type` (`SCRUM`, `KANBAN` ou `TASKS`); opcionais `description`, `icon`, `color`, `methodology`, `leadId`, `memberIds` |
| `GET /projects/:ref` | Detalhe com pessoas, colunas, sprints, componentes, versões, fluxo e labels |
| `PATCH /projects/:ref` | Edita os campos acima, menos a chave. `archived` arquiva ou reativa |
| `DELETE /projects/:ref` | Exclui. `confirm` com a chave do projeto |
| `PUT /projects/:ref/favorite` | `favorite` |
| `PUT /projects/:ref/members/:userId` | Inclui a pessoa ou muda a permissão. `role`: `MANAGER`, `MEMBER` ou `VIEWER` |
| `DELETE /projects/:ref/members/:userId` | Remove. As tarefas dela ficam sem responsável |
| `PUT /projects/:ref/statuses` | Substitui a lista de colunas. `statuses` completa e `moveTo` com o destino das tarefas de cada coluna removida |
| `PUT /projects/:ref/workflow` | `restricted` e `transitions`, com pares `fromId` e `toId` |
| `POST /projects/:ref/components` | Cria componente. `name`, `description` |
| `PATCH`, `DELETE /projects/:ref/components/:id` | Edita ou exclui |
| `POST /projects/:ref/versions` | Cria versão. `name`, `description`, `releaseDate`, `released` |
| `PATCH`, `DELETE /projects/:ref/versions/:id` | Edita ou exclui |
| `GET /projects/:ref/activity` | As 60 atividades mais recentes |

O projeto precisa de 2 a 15 colunas, com ao menos uma de conclusão e uma de trabalho aberto.

## Tarefas

| Rota | O que faz |
|---|---|
| `GET /projects/:ref/issues` | Todas as tarefas do projeto, na ordem do quadro |
| `POST /projects/:ref/issues` | Cria. `title`; os demais campos são opcionais. Com `parentId`, cria uma subtarefa |
| `GET /issues/:ref` | Detalhe com subtarefas, dependências, anexos, comentários e histórico |
| `PATCH /issues/:ref` | Edita só os campos enviados |
| `DELETE /issues/:ref` | Exclui a tarefa e as subtarefas |
| `POST /issues/:ref/move` | Muda coluna, sprint e posição. `statusId`, `sprintId`, `aboveId`, `belowId` |
| `POST /issues/:ref/dependencies` | `blocker`: tarefa que bloqueia esta |
| `DELETE /issues/:ref/dependencies/:blockerId` | Remove a dependência |
| `POST /issues/:ref/comments` | `body`. `@Nome` menciona a pessoa |
| `PATCH`, `DELETE /comments/:id` | Só quem escreveu |
| `POST /issues/:ref/attachments` | Formulário com o arquivo em `file`, até 4 MB |
| `GET`, `DELETE /attachments/:id` | Baixa ou exclui. Exclui quem enviou ou quem gerencia o projeto |

Campos da tarefa:

| Campo | Valor |
|---|---|
| `title` | Até 255 caracteres |
| `description` | HTML, limpo no servidor |
| `type` | `EPIC`, `STORY`, `TASK`, `BUG` |
| `priority` | `HIGHEST`, `HIGH`, `MEDIUM`, `LOW`, `LOWEST` |
| `statusId`, `assigneeId`, `epicId`, `sprintId`, `versionId` | Identificadores. Os quatro últimos aceitam `null` |
| `storyPoints` | De 0 a 999, ou `null` |
| `startDate`, `dueDate` | Data ou `null` |
| `labels` | Até 20, sem espaços |
| `componentIds` | Até 30 |

Ao editar `title` ou `description`, envie em `baseUpdatedAt` o `updatedAt` que você leu. Se outra pessoa tiver alterado o texto depois disso, a resposta é 409.

## Sprints

| Rota | O que faz |
|---|---|
| `POST /projects/:ref/sprints` | Cria. Tudo opcional: `name`, `goal`, `startDate`, `endDate` |
| `PATCH /sprints/:id` | Edita, menos os concluídos |
| `DELETE /sprints/:id` | Exclui um sprint planejado. As tarefas voltam ao backlog |
| `POST /sprints/:id/start` | Inicia. `name`, `goal`, `startDate`, `endDate` |
| `POST /sprints/:id/complete` | Conclui. `destination`: `backlog`, `new` ou o identificador de um sprint planejado |
| `GET /sprints/:id/report` | Burndown, burnup e tarefas do sprint |

## Automações

| Rota | O que faz |
|---|---|
| `GET /projects/:ref/automations` | Regras com as 20 últimas execuções de cada uma |
| `POST /projects/:ref/automations` | Cria |
| `PUT /projects/:ref/automations/:id` | Substitui |
| `DELETE /projects/:ref/automations/:id` | Exclui |

```json
{
  "name": "Prioridade máxima vai ao gerente",
  "trigger": "PRIORITY_CHANGED",
  "conditions": [{ "field": "priority", "op": "eq", "value": "HIGHEST" }],
  "actions": [{ "type": "NOTIFY_LEAD" }],
  "enabled": true
}
```

- `trigger`: `ISSUE_CREATED`, `STATUS_CHANGED`, `ISSUE_DONE`, `PRIORITY_CHANGED`, `ASSIGNEE_CHANGED`, `ISSUE_OVERDUE`, `SPRINT_STARTED`, `SPRINT_COMPLETED`.
- `field`: `priority`, `type`, `status`, `assignee`. `op`: `eq` ou `neq`.
- `actions`: `NOTIFY_ASSIGNEE`, `NOTIFY_REPORTER`, `NOTIFY_LEAD`, `SET_PRIORITY` e `ADD_LABEL` (com `value`), `LOG_EVENT`.
- Acontecimentos de sprint não têm condições e só aceitam `NOTIFY_LEAD` e `LOG_EVENT`.

## GitHub

As três primeiras exigem permissão para editar o projeto.

| Rota | O que faz |
|---|---|
| `GET /projects/:ref/github` | Repositórios ligados, com endereço e segredo do aviso |
| `POST /projects/:ref/github` | Liga um repositório. `repo`: `dono/nome` ou o endereço |
| `DELETE /projects/:ref/github/:id` | Desliga e tira os commits das tarefas |
| `POST /github/:id` | Recebe o aviso do GitHub. Não usa sessão nem `Origin`: confere a assinatura `X-Hub-Signature-256` |

## Pessoas

Menos a primeira, exigem o perfil de administrador.

| Rota | O que faz |
|---|---|
| `GET /people` | Pessoas do espaço |
| `POST /people/invites` | Cria convite. `email`, `role`. Devolve o `link` |
| `PATCH /people/:id` | `role`: `ADMIN`, `MANAGER`, `MEMBER` ou `VIEWER` |
| `DELETE /people/:id` | Remove do espaço |

O espaço nunca fica sem administrador.

## Painel, relatórios, busca e avisos

| Rota | O que faz |
|---|---|
| `GET /dashboard` | Visão geral. `project` (identificador interno) e `days`, de 7 a 365 |
| `GET /projects/:ref/reports` | `from` e `to`, até um ano. Sem eles, os últimos 60 dias |
| `GET /search` | `q` com a [consulta](guia-de-uso.md#busca) e `page`, a partir de 0. São 50 por página |
| `GET /search/quick` | `q` com duas letras ou mais |
| `GET /notifications` | Os 60 avisos mais recentes |
| `POST /notifications/read` | Marca como lido. `id`, ou nada para marcar todos |

Para receber mudanças em tempo real, veja a [arquitetura](arquitetura.md#tempo-real).
