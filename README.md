# Eixo

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/marca/logotipo-escuro.svg">
  <img src="docs/marca/logotipo-claro.svg" alt="" width="200">
</picture>

Sistema de gestão de projetos para equipes: quadro, backlog, sprints, cronograma, calendário, relatórios, automações e atualização em tempo real.

Os fluxos de trabalho são inspirados em ferramentas como o Jira. O nome, a marca, o visual e o código são próprios, e o projeto não tem vínculo com a Atlassian.

![Quadro do sprint](docs/imagens/quadro.png)

## Documentação

| Documento | Para quem |
|---|---|
| [Guia de uso](docs/guia-de-uso.md) | Quem usa o sistema: telas, permissões, busca e atalhos |
| [Instalação e publicação](docs/instalacao-e-publicacao.md) | Quem roda o sistema: computador, contêineres, Vercel, variáveis e problemas comuns |
| [Arquitetura](docs/arquitetura.md) | Quem altera o código: camadas, banco, segurança, testes e decisões |
| [API](docs/api.md) | Quem altera ou chama as rotas |
| [Identidade visual](docs/identidade-visual.md) | Quem cria telas: marca, cores, letra, formas e peças |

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
| Aparência | Tema claro e escuro, no computador, no tablet e no celular |

![Visão geral](docs/imagens/visao-geral.png)

![Cronograma](docs/imagens/cronograma.png)

## Começar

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

Abra http://localhost:3000 e entre com `admin@demo.local` e a senha `trama-demo-2026`. Essa conta existe só no banco local de demonstração. As outras contas, os contêineres e a Vercel estão em [Instalação e publicação](docs/instalacao-e-publicacao.md).

## Tecnologias

| Tecnologia | Para que serve aqui |
|---|---|
| **Next.js 16** e **React 19** | Páginas, rotas da API e compilação |
| **TypeScript** | Tipos compartilhados entre servidor e interface |
| **Tailwind CSS 4** | Estilos, com a [identidade visual](docs/identidade-visual.md) em variáveis |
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

No computador, um único processo Node atende as páginas, a API e o WebSocket. As regras de negócio ficam em serviços que não dependem da interface.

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

O aviso em tempo real não leva o conteúdo da tarefa. Cada navegador busca os dados pela API, que confere a permissão de novo. O restante está em [Arquitetura](docs/arquitetura.md).

## Testes

```bash
npm test          # 19 testes unitários
npm run test:e2e  # 22 testes no navegador
```

O preparo dos testes no navegador está em [Arquitetura](docs/arquitetura.md#testes).
