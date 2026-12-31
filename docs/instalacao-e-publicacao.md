# Instalação e publicação

Para quem vai rodar o sistema, no computador ou na internet.

- [No computador](#no-computador)
- [Em contêineres](#em-contêineres)
- [Na Vercel](#na-vercel)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Envio de e-mail](#envio-de-e-mail)
- [Comandos](#comandos)
- [Atualizar](#atualizar)
- [Problemas comuns](#problemas-comuns)

## No computador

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

Abra http://localhost:3000.

Para desenvolver com recarga automática, troque `npm run build` e `npm start` por `npx prisma generate` e `npm run dev`.

Sem Docker, use qualquer PostgreSQL 16 e ajuste `DATABASE_URL`.

### Contas de demonstração

Senha de todas: `trama-demo-2026`. Existem só no banco em que você rodar `db:seed`.

| E-mail | Perfil |
|---|---|
| admin@demo.local | Administrador |
| gerente@demo.local | Gerente de projeto |
| camila@demo.local, bruno@demo.local, iara@demo.local | Membro |
| visitante@demo.local | Visualizador |

## Em contêineres

```bash
docker compose --profile completo up --build
docker compose exec app npm run db:seed
```

O banco e os anexos ficam nos volumes `dados` e `anexos`. O contêiner aplica as migrações ao iniciar.

## Na Vercel

1. Importe este repositório na Vercel.
2. Em **Storage**, conecte ao projeto um banco PostgreSQL (Neon, região São Paulo) e um armazenamento **Blob** privado. As variáveis são criadas sozinhas.
3. Publique. A compilação de produção aplica as migrações antes de subir a versão.

O `vercel.json` já define a região São Paulo e o comando de compilação. O banco começa vazio: crie a primeira conta pela tela de cadastro.

> **Não rode `db:seed` no banco publicado.** As contas de demonstração têm senha pública.

O que muda em relação ao computador:

| Parte | No computador | Na Vercel |
|---|---|---|
| Tempo real | `server.ts`, em `/tempo-real` | Função em `/conexao`, que reconecta a cada 5 minutos |
| Avisos de prazo | A cada 10 minutos | Quando alguém está usando o sistema, no máximo a cada 10 minutos |
| Anexos | Pasta `uploads` | Armazenamento Blob privado |

Cada integração no ramo `main` publica uma versão nova.

## Variáveis de ambiente

No computador, ficam no arquivo `.env`, que não vai para o repositório.

| Variável | Obrigatória | Para que serve |
|---|:-:|---|
| `DATABASE_URL` | sim | Endereço do PostgreSQL |
| `DATABASE_URL_UNPOOLED` | | Conexão direta, usada nas migrações e no tempo real. Necessária se `DATABASE_URL` agrupar conexões |
| `APP_URL` | | Endereço público, usado nos links e na conferência de origem. Padrão: `http://localhost:3000`, ou o domínio de produção na Vercel |
| `PORT` | | Porta do `server.ts`. Padrão: 3000 |
| `UPLOAD_DIR` | | Pasta dos anexos. Padrão: `./uploads`. Sem efeito na Vercel |
| `SMTP_URL`, `RESEND_API_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` | | [Envio de e-mail](#envio-de-e-mail) |
| `MAIL_FROM` | | Remetente das mensagens |
| `AUTH_RATE_LIMIT` | | Tentativas por minuto nas rotas de entrada. Padrão: 15 |
| `JOBS_INTERVAL_MS` | | Intervalo da verificação de prazos, em milissegundos. Padrão: 600000. Sem efeito na Vercel |

## Envio de e-mail

É opcional e serve para recuperação de senha e convites. Configure uma das opções; se houver mais de uma, vale a primeira desta lista:

| Opção | Variáveis | Observação |
|---|---|---|
| Servidor SMTP | `SMTP_URL` | Qualquer provedor |
| Resend | `RESEND_API_KEY` | Sem domínio próprio, só entrega ao e-mail dono da conta Resend |
| Gmail | `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Usa a senha de app do Google, que não está disponível em todas as contas |

Sem nenhuma delas, a tela de recuperação avisa que o envio não funciona, e a mensagem aparece só no registro do servidor. O link de convite pode ser copiado da tela.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Compila |
| `npm start` | Inicia a versão compilada |
| `npm run typecheck` | Confere os tipos |
| `npm test` | Testes unitários |
| `npm run test:e2e` | Testes no navegador ([preparo](arquitetura.md#testes)) |
| `npm run db:migrate` | Aplica as migrações |
| `npm run db:migrate:prisma` | Aplica as migrações pelo comando oficial do Prisma |
| `npm run db:seed` | Cria a demonstração em um banco vazio |
| `npm run db:reset` | **Apaga** o banco e recria a demonstração |

## Atualizar

```bash
git pull
npm install
npm run build
npm run db:migrate
npm start
```

Faça uma cópia do banco antes, com `pg_dump`. No computador, copie também a pasta de anexos.

## Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| "Origem da requisição não autorizada" | O endereço aberto é diferente do `APP_URL` e do servidor | Corrija `APP_URL` ou abra pelo endereço certo |
| "Could not find a production build" | Falta compilar | Rode `npm run build` |
| As mudanças dos outros só aparecem ao recarregar | A conexão em tempo real não abriu | Veja se o intermediário aceita WebSocket em `/tempo-real` e se `DATABASE_URL_UNPOOLED` aponta para uma conexão direta |
| O e-mail de recuperação não chega | Não há envio configurado, ou o provedor recusou | Confira as variáveis e procure "Falha no envio de e-mail" no registro do servidor |
| "Muitas tentativas em pouco tempo" | Limite de entradas por minuto | Espere um minuto |
| O anexo é recusado | Passa de 4 MB ou o formato não é aceito | Veja os [formatos aceitos](guia-de-uso.md#tarefas) |
