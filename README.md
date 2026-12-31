# Eixo

Sistema de gestão de projetos para equipes: quadro, backlog, sprints, cronograma, calendário, relatórios, automações e atualização em tempo real.

Os fluxos de trabalho são inspirados em ferramentas como o Jira. O nome, a marca, o visual e o código são próprios, e o projeto não tem vínculo com a Atlassian.

![Quadro do sprint](docs/quadro.png)

## Conteúdo

- [Funcionalidades](#funcionalidades)
- [Identidade visual](#identidade-visual)
- [Rodar no computador](#rodar-no-computador)
- [Publicar na Vercel](#publicar-na-vercel)
- [Tecnologias](#tecnologias)
- [Arquitetura](#arquitetura)
- [Banco de dados](#banco-de-dados)
- [Segurança](#segurança)
- [Testes](#testes)
- [Decisões](#decisões)
- [Limites conhecidos](#limites-conhecidos)

## Funcionalidades

| Área | O que faz |
|---|---|
| Projetos | Scrum, Kanban ou lista de tarefas, com colunas, limites e fluxo de trabalho configuráveis |
| Tarefas | Epic, Story, Task, Bug e Subtask, com comentários, menções, anexos, dependências e histórico |
| Quadro e backlog | Arrastar e soltar com mouse, toque ou teclado |
| Sprints | Planejar, iniciar e concluir, com destino para o que sobrou |
| Cronograma e calendário | Datas alteradas ao arrastar |
| Relatórios | Dez relatórios calculados do histórico, com exportação em CSV e PDF |
| Busca | Busca rápida e consultas como `project = "DEV" AND status = "In Progress"` |
| Automações | Gatilho, condições e ações, com registro de execuções |
| Equipe | Quatro perfis de permissão e convites por link |

![Visão geral](docs/visao-geral.png)

![Cronograma](docs/cronograma.png)

## Identidade visual

O nome vem da linha que dá direção ao trabalho. A marca e a interface usam só três formas, sempre com pontas redondas: linha, arco e ponto.

| Tema claro | Tema escuro |
|---|---|
| ![Quadro no tema claro](docs/quadro.png) | ![Quadro no tema escuro](docs/quadro-escuro.png) |

![Quadro, backlog e tarefa no celular](docs/celular.png)

### Situação pela forma

A situação da tarefa aparece igual no quadro, nas listas e no cronograma, e não depende só da cor:

| Situação | Forma |
|---|---|
| A fazer | Pontos |
| Em andamento | Linha pela metade, seguida de pontos |
| Em revisão (a última de duas ou mais colunas em andamento) | Linha inteira com nó aberto |
| Concluída | Linha inteira com nó cheio |

### Cores

Três planos separam as áreas no lugar de linhas divisórias. O íon é o único acento: marca ação, seleção e avanço.

| Uso | Variável | Claro | Escuro |
|---|---|---|---|
| Fundo e raias | `--ground` | `#E5ECEC` | `#081113` |
| Folha da tela | `--sheet` | `#F6F9F9` | `#0F1C1F` |
| Cartões e campos | `--card` | `#FFFFFF` | `#1A2A2E` |
| Texto | `--ink` | `#0E1B1F` | `#EAF3F3` |
| Texto de apoio | `--soft` | `#4A5C61` | `#9DB1B5` |
| Íon | `--ion` | `#006F6C` | `#5CEBDD` |
| Aviso | `--alert` | `#A83800` | `#FFA36B` |

### Letra e cantos

A letra é a [SN Pro](https://github.com/supernotes/sn-pro) (licença OFL), servida pelo próprio site. Os cantos seguem uma regra: o de dentro é o de fora menos a folga. Uma raia de 24 com folga de 8 recebe cartões de 16. Botões e campos são pílulas.

### Onde mudar

- Cores, letra e cantos: `src/styles/globals.css`.
- Botões, campos e janelas: `src/components/ui/kit.tsx`.
- Formas de situação, barra do sprint e ícones: `src/components/ui/marks.tsx`.
- Logotipo: `src/components/ui/logo.tsx`.
- Tema: segue o aparelho até a pessoa escolher no pé do menu (`src/hooks/use-theme.ts`).

## Rodar no computador

Precisa de Node 22 ou mais novo e Docker (só para o banco).

```bash
cp .env.example .env
docker compose up -d banco
npm install
npm run build
npm run db:migrate
npm run db:seed
npm start
```

Abra http://localhost:3000. Para desenvolver com recarga automática, troque os dois comandos `build` e `start` por `npx prisma generate` e `npm run dev`.

Tudo em contêineres: `docker compose --profile completo up --build` e depois `docker compose exec app npm run db:seed`.

## Contas de demonstração

Senha de todas: `trama-demo-2026`. Existem só no banco local criado por `db:seed`.

| E-mail | Perfil |
|---|---|
| admin@demo.local | Administrador |
| gerente@demo.local | Gerente de projeto |
| camila@demo.local, bruno@demo.local, iara@demo.local | Membro |
| visitante@demo.local | Visualizador |

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Compila e inicia |
| `npm run db:migrate` | Aplica as migrações |
| `npm run db:seed` | Cria a demonstração em um banco vazio |
| `npm run db:reset` | **Apaga** o banco e recria a demonstração |
| `npm test` | Testes unitários |
| `npm run test:e2e` | Testes no navegador |

## Publicar na Vercel

1. Importe este repositório na Vercel.
2. Em **Storage**, conecte ao projeto um banco PostgreSQL (Neon, região São Paulo) e um armazenamento **Blob** privado. As variáveis são criadas sozinhas.
3. Publique. A compilação de produção aplica as migrações antes de subir a versão.

O `vercel.json` já define a região São Paulo e o comando de compilação. O banco começa vazio: crie a primeira conta pela tela de cadastro. Não rode `db:seed` nele, porque as contas de demonstração têm senha pública.

O que muda em relação ao computador:

| Parte | No computador | Na Vercel |
|---|---|---|
| Tempo real | `server.ts`, em `/tempo-real` | Função em `/conexao`, que reconecta a cada 5 minutos |
| Avisos de prazo | A cada 10 minutos | Quando alguém está usando o sistema, no máximo a cada 10 minutos |
| Anexos | Pasta `uploads` | Armazenamento Blob privado |

## Tecnologias

| Tecnologia | Para que serve aqui |
|---|---|
| **Next.js 16** e **React 19** | Páginas, rotas da API e compilação |
| **TypeScript** | Tipos compartilhados entre servidor e interface |
| **Tailwind CSS 4** | Estilos, com a [identidade visual](#identidade-visual) em variáveis |
| **Radix UI** e **Lucide** | Base acessível de janelas e menus; ícones |
| **TanStack Query** | Busca de dados, memória local e atualização otimista |
| **Zustand** | Estado da interface, como barra lateral e janela de criação |
| **React Hook Form** e **Zod** | Formulários; validação na interface e na API |
| **dnd-kit** | Arrastar e soltar |
| **TipTap** | Editor de texto formatado |
| **Recharts** e **jsPDF** | Gráficos; exportação em PDF |
| **PostgreSQL 16** | Banco de dados e canal de avisos em tempo real |
| **Prisma 7** | Esquema e consultas ao banco |
| **ws** | Conexões WebSocket |
| **bcryptjs** e **sanitize-html** | Hash de senhas; limpeza do HTML das descrições |
| **Vitest** e **Playwright** | Testes unitários; testes no navegador |
| **Docker Compose** | Banco e aplicação em contêineres |

## Arquitetura

Um único processo Node atende as páginas, a API e o WebSocket. As regras de negócio ficam em serviços que não dependem da interface.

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

### Camadas

| Pasta | Responsabilidade |
|---|---|
| `src/app/` | Endereços das páginas e entrada única da API (`api/[...path]`) |
| `src/components/` | Interface: `ui` (base), `layout`, `issue`, `board`, `planning`, `reports`, `project` |
| `src/hooks/` | Dados, tempo real e arrastar e soltar |
| `src/store/` | Estado da interface |
| `src/lib/` | Código sem acesso ao banco: permissões, datas, linguagem de consulta, exportação |
| `src/server/http.ts` | Roteador da API: sessão, origem, limite de requisições e erros |
| `src/server/access.ts` | Quem pode ver e fazer o quê |
| `src/server/routes/` | Recebe a requisição, valida os dados e chama o serviço |
| `src/server/services/` | Regras de negócio e transações |
| `src/server/jobs.ts` | Avisos de prazo próximo e de atraso |
| `prisma/` | Esquema, migrações e dados de demonstração |
| `tests/` | Testes unitários e no navegador |

### O caminho de uma alteração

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

## Banco de dados

O esquema completo está em [`prisma/schema.prisma`](prisma/schema.prisma). Estas são as relações principais:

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
  IssueStatus ||--o{ Issue : "classifica"
  Sprint |o--o{ Issue : "agrupa"
  Issue |o--o{ Issue : "epic ou subtarefa"
  Issue ||--o{ Comment : "recebe"
  Issue ||--o{ Attachment : "recebe"
  Issue ||--o{ ActivityLog : "registra"
  User ||--o{ Notification : "recebe"
```

- `ActivityLog` guarda cada mudança e alimenta o histórico e o fluxo cumulativo.
- `SprintIssue` guarda quando cada tarefa entrou e saiu do sprint. É a base do burndown.
- Projetos e tarefas excluídos são marcados, não apagados.

## Segurança

- Senhas com bcrypt. O token da sessão fica em um cookie `HttpOnly`, e o banco guarda só o hash dele.
- Toda operação confere a permissão no servidor. Um projeto sem acesso responde como inexistente.
- Alterações exigem que a requisição venha do próprio site, e as rotas de entrada têm limite de tentativas.
- O HTML das descrições é limpo antes de ser gravado, e as páginas usam uma política de segurança de conteúdo.
- O tipo dos anexos é decidido pelo conteúdo do arquivo. HTML e SVG são recusados.
- Segredos ficam no `.env`, que não vai para o repositório.

## Testes

São 19 testes unitários e 22 no navegador. Eles cobrem cadastro, permissões, quadro, sprints, relatórios, busca, tempo real, tema escuro e uso no celular.

Os testes no navegador usam o banco `trama_test`, apagado a cada execução. Antes da primeira vez:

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

## Limites conhecidos

- O limite de requisições fica na memória do processo. Com mais de uma instância, use Redis.
- Fora da Vercel e atrás de um proxy, o limite de tentativas de login enxerga o endereço do proxy. Ajuste `x-trama-ip` em `server.ts`.
- Para enviar e-mails (recuperação de senha e convite), defina `RESEND_API_KEY` (sem domínio próprio, só entrega ao e-mail dono da conta Resend), `GMAIL_USER` e `GMAIL_APP_PASSWORD` (senha de app do Google) ou `SMTP_URL`. Sem isso, a tela de recuperação avisa que o envio não funciona e a mensagem aparece só no registro do servidor.
- O quadro carrega todas as tarefas do projeto de uma vez. Serve para alguns milhares; acima disso, será preciso paginar.
- Os gráficos de sprint usam os story points atuais: reestimar uma tarefa muda também os dias anteriores.
- Os anexos têm limite de 4 MB e não passam por verificação de vírus.
- Avatar é cor com iniciais; não há envio de foto.
- Uma ação de automação não dispara outras regras, para evitar ciclos.
- A linha de comando do Prisma 7 traz dependências com avisos de segurança no `npm audit`. A correção exige migrar para o Prisma 8.
