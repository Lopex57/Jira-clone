# Arquitetura

Para quem vai ler ou alterar o código.

- [Visão geral](#visão-geral)
- [Camadas](#camadas)
- [O caminho de uma alteração](#o-caminho-de-uma-alteração)
- [Tempo real](#tempo-real)
- [Ordem dos cartões](#ordem-dos-cartões)
- [Automações e prazos](#automações-e-prazos)
- [Banco de dados](#banco-de-dados)
- [Segurança](#segurança)
- [Testes](#testes)
- [Decisões](#decisões)
- [Limites conhecidos](#limites-conhecidos)

## Visão geral

No computador, um único processo Node atende as páginas, a API e o WebSocket. Na Vercel, funções fazem o mesmo papel. As regras de negócio ficam em serviços que não dependem da interface.

```mermaid
flowchart LR
  subgraph Navegador
    UI["Telas em React"] --> Q["TanStack Query"]
    WSC["Cliente WebSocket"] -->|"pede dados de novo"| Q
  end
  subgraph Servidor["Processo Node (server.ts)"]
    API["Rotas da API"] --> ACC["Sessão e permissões"] --> SRV["Serviços"]
    AUTO["Automações"]
    SRV --> AUTO
    JOBS["Rotina de prazos"] --> AUTO
    WSS["Servidor WebSocket"]
  end
  DB[("PostgreSQL")]
  FILES[("Pasta de anexos")]
  Q -->|"HTTP"| API
  SRV --> DB
  AUTO --> DB
  JOBS --> DB
  API --> FILES
  DB -->|"NOTIFY"| WSS -->|"aviso"| WSC
```

## Camadas

| Pasta | Responsabilidade |
|---|---|
| `src/app/` | Endereços das páginas e entrada única da API (`api/[...path]`) |
| `src/components/` | Interface: `ui` (base), `layout`, `issue`, `board`, `planning`, `reports`, `project` |
| `src/hooks/` | Dados, tempo real e arrastar e soltar |
| `src/store/` | Estado da interface |
| `src/styles/` | Cores, letra, cantos e classes prontas |
| `src/lib/` | Código sem acesso ao banco: permissões, datas, linguagem de consulta, exportação |
| `src/server/http.ts` | Roteador da API: sessão, origem, limite de requisições e erros |
| `src/server/access.ts` | Quem pode ver e fazer o quê |
| `src/server/routes/` | Recebe a requisição, valida os dados e chama o serviço |
| `src/server/services/` | Regras de negócio e transações |
| `src/server/jobs.ts` | Avisos de prazo próximo e de atraso |
| `prisma/` | Esquema, migrações e dados de demonstração |
| `server.ts` | Servidor para computador e contêiner. A Vercel não o usa |
| `tests/` | Testes unitários e no navegador |

## O caminho de uma alteração

O exemplo é mover um cartão no quadro.

```mermaid
sequenceDiagram
  actor A as Pessoa A
  participant T as Tela de A
  participant S as API e serviços
  participant P as PostgreSQL
  participant B as Tela de B
  A->>T: Solta o cartão em outra coluna
  T->>T: Mostra a mudança na hora
  T->>S: POST /api/issues/:id/move
  S->>S: Confere sessão, permissão e fluxo
  S->>P: Transação: tarefa, histórico, notificação e NOTIFY
  P-->>S: Gravado
  S->>S: Executa automações
  S-->>T: Confirma (se falhar, o cartão volta)
  P-->>S: Aviso entregue após a gravação
  S-->>B: WebSocket: "uma tarefa mudou"
  B->>S: Busca os dados pela API
```

O aviso não leva o conteúdo da tarefa. Cada navegador busca os dados pela API, que confere a permissão de novo.

No código, `useMoveIssue` mostra a mudança na hora e desfaz se falhar, e `useAction` cobre as demais alterações, que só aparecem depois da confirmação. Os dois estão em `src/hooks/queries.ts`. O arrastar entre listas fica em `src/hooks/use-lists-dnd.ts`.

## Tempo real

1. A alteração chama `emit` dentro da transação, que executa `pg_notify`. O aviso só sai se os dados forem gravados.
2. `src/server/realtime.ts` escuta o canal e repassa o aviso às pessoas com acesso ao projeto.
3. `src/hooks/use-realtime.ts` agrupa os avisos próximos e pede os dados de novo pela API.

A escuta usa `DATABASE_URL_UNPOOLED`, porque endereços com agrupamento de conexões não entregam avisos. Ela só fica aberta enquanto há alguém conectado. A sessão é conferida a cada 30 segundos, e quem perde o acesso é desconectado. Se a conexão cair, o navegador tenta de novo em intervalos de até 30 segundos.

| Onde | Endereço |
|---|---|
| Computador e contêiner | `/tempo-real`, em `server.ts` |
| Vercel | `/conexao`, em `src/app/conexao/route.ts`, que reconecta a cada 5 minutos |

## Ordem dos cartões

Cada tarefa tem uma posição numérica (`rank`). Ao soltar um cartão, a tela envia os vizinhos de cima e de baixo, e o servidor grava o ponto médio entre eles. Quando não sobra espaço, ele redistribui as posições do projeto na mesma transação. Assim, mover um cartão quase sempre altera uma linha só. A regra está em `src/server/services/rank.ts`.

## Automações e prazos

As regras rodam depois que a alteração original foi gravada, cada uma em sua transação. Uma falha fica registrada em `AutomationExecution` e não desfaz a alteração. Ações de regras não disparam outras regras.

`runDueJobs`, em `src/server/jobs.ts`, avisa sobre prazos de hoje, de amanhã e vencidos. Uma chave única por tarefa e data impede avisos repetidos.

## Banco de dados

O esquema completo está em [`prisma/schema.prisma`](../prisma/schema.prisma). Estas são as relações principais:

```mermaid
erDiagram
  Workspace ||--o{ WorkspaceMember : "tem"
  User ||--o{ WorkspaceMember : "participa"
  Workspace ||--o{ Project : "contém"
  Project ||--o{ ProjectMember : "tem"
  User ||--o{ ProjectMember : "participa"
  Project ||--o{ IssueStatus : "define"
  Project ||--o{ Sprint : "planeja"
  Project ||--o{ Issue : "contém"
  Project ||--o{ Automation : "executa"
  Project ||--o{ GithubRepo : "liga"
  GithubRepo ||--o{ IssueCommit : "envia"
  IssueStatus ||--o{ Issue : "classifica"
  Sprint |o--o{ Issue : "agrupa"
  Issue |o--o{ Issue : "epic ou subtarefa"
  Issue ||--o{ Comment : "recebe"
  Issue ||--o{ Attachment : "recebe"
  Issue ||--o{ ActivityLog : "registra"
  Issue ||--o{ IssueCommit : "recebe"
  User ||--o{ Notification : "recebe"
```

- `ActivityLog` guarda cada mudança e alimenta o histórico e o fluxo cumulativo.
- `SprintIssue` guarda quando cada tarefa entrou e saiu do sprint. É a base do burndown.
- Projetos e tarefas excluídos são marcados, não apagados.
- A chave de um projeto excluído fica livre para outro projeto.
- Datas de início e vencimento são dias, sem hora. O dia corrente segue o fuso `America/Sao_Paulo`, definido em `src/lib/dates.ts`.

### Mudar o esquema

1. Altere `prisma/schema.prisma`.
2. Crie `prisma/migrations/<data>_<nome>/migration.sql` com o SQL correspondente.
3. Rode `npm run db:migrate` e `npx prisma generate`.

Nunca altere uma migração já aplicada. Crie outra.

## Segurança

- Senhas com bcrypt. O token da sessão fica em um cookie `HttpOnly`, e o banco guarda só o hash dele.
- Toda operação confere a permissão no servidor. Um projeto sem acesso responde como inexistente.
- Alterações exigem que a requisição venha do próprio site, e as rotas de entrada têm limite de tentativas.
- O HTML das descrições é limpo antes de ser gravado, e as páginas usam uma política de segurança de conteúdo.
- O tipo dos anexos é decidido pelo conteúdo do arquivo. HTML e SVG são recusados.
- Segredos ficam no `.env`, que não vai para o repositório.
- A sessão dura 14 dias e pode ser encerrada pela pessoa em qualquer aparelho.
- As rotas de entrada aceitam 15 tentativas por minuto por endereço (`AUTH_RATE_LIMIT`), e cada pessoa pode fazer 1.200 requisições por minuto.
- Os links de recuperação valem uma hora, e os convites, sete dias. Os dois só podem ser usados uma vez.

## Testes

| Comando | O que cobre |
|---|---|
| `npm test` | 19 testes unitários: permissões, consultas, datas, posição, relatórios e outras regras |
| `npm run test:e2e` | 22 testes no navegador: cadastro, permissões, quadro, sprints, relatórios, busca, tempo real, tema e uso em celular e tablet |
| `npm run typecheck` | Tipos |

Os testes no navegador usam o banco `trama_test`, apagado a cada execução, e a versão compilada. Antes da primeira vez:

```bash
docker compose exec banco createdb -U trama trama_test
npx playwright install chromium
npm run build
```

## Decisões

- **Sessões próprias em vez de Auth.js.** O login por senha do Auth.js só trabalha com JWT, que não permite encerrar uma sessão na hora. Aqui a sessão fica no banco (só o hash do token) e pode ser revogada.
- **Componentes no estilo shadcn/ui, escritos no projeto** sobre Radix UI, porque o gerador precisava de um site bloqueado no ambiente de criação.
- **`db:migrate` usa um script próprio** que aplica os mesmos arquivos SQL e grava o controle no formato do Prisma, sem baixar o motor de migrações. `npm run db:migrate:prisma` faz o mesmo pelo comando oficial.
- **Epic é um tipo de tarefa**, não uma tabela separada. Assim ela tem comentários, histórico e datas como as demais. `IssueType` é uma enumeração pelo mesmo motivo.
- **Tempo real por LISTEN/NOTIFY do PostgreSQL.** O aviso sai na mesma transação da alteração e não leva conteúdo; cada navegador busca os dados pela API, que confere a permissão.
- **Nomes internos antigos.** O projeto se chamava Trama. O cookie `trama_sessao`, o canal `trama_eventos`, o cabeçalho `x-trama-ip` e os nomes dos bancos locais foram mantidos: trocar o cookie, por exemplo, encerraria todas as sessões.

## Limites conhecidos

- O limite de requisições fica na memória do processo. Com mais de uma instância, use Redis.
- Fora da Vercel e atrás de um proxy, o limite de tentativas de login enxerga o endereço do proxy. Ajuste `x-trama-ip` em `server.ts`.
- O quadro carrega todas as tarefas do projeto de uma vez. Serve para alguns milhares; acima disso, será preciso paginar.
- Os gráficos de sprint usam os story points atuais: reestimar uma tarefa muda também os dias anteriores.
- Os anexos têm limite de 4 MB e não passam por verificação de vírus.
- Avatar é cor com iniciais; não há envio de foto.
- Uma ação de automação não dispara outras regras, para evitar ciclos.
- A linha de comando do Prisma 7 traz dependências com avisos de segurança no `npm audit`. A correção exige migrar para o Prisma 8.
- Pelo teclado, a seta para a direita não leva o cartão para uma coluna vizinha vazia.
