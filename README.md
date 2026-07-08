# Agendou

Plataforma de agendamento automatizado via WhatsApp para salões de beleza e barbearias.

Resolve dois problemas do dono do salão: **no-shows** (cliente marca e não aparece) e a
**sobrecarga de responder WhatsApp manualmente** para marcar horários. O fluxo é:

1. O barbeiro se cadastra e conecta o WhatsApp (QR Code via Evolution API).
2. O sistema gera uma página pública de agendamento para o salão dele.
3. O cliente final acessa a página, escolhe serviço e horário — sem precisar falar com ninguém.
4. O agendamento é salvo no banco.
5. Um cron job varre agendamentos pendentes e dispara confirmação/lembretes via WhatsApp.

## Stack

| Camada         | Escolha                          | Por quê                                                                 |
| -------------- | --------------------------------- | ------------------------------------------------------------------------ |
| Runtime        | Node.js 20+ / TypeScript          | Tipagem forte, ecossistema maduro                                       |
| Framework web  | [Fastify](https://fastify.dev)    | Baixo overhead de RAM/CPU — essencial no plano free do Fly.io (256MB)   |
| Banco de dados | PostgreSQL ([Supabase](https://supabase.com)) | Gerenciado, free tier generoso                              |
| ORM/Query      | [Drizzle ORM](https://orm.drizzle.team) + `postgres` (postgres.js) | Sem query engine externo (ao contrário do Prisma) — só uma lib TS fina sobre SQL |
| Validação HTTP | [TypeBox](https://github.com/sinclair-typebox/typebox) via `@fastify/type-provider-typebox` | Integração nativa do Fastify: compila para JSON Schema e reaproveita o `ajv` que o Fastify já carrega, sem lib de validação extra rodando em paralelo |
| Testes         | [Vitest](https://vitest.dev)      | Rápido, nativo em ESM/TS, sem necessidade de Babel                      |

### Decisões de arquitetura que valem lembrar

- **Multi-tenant desde a primeira tabela**: tudo que pertence a um salão carrega `company_id`.
  Nenhuma query de dados de negócio pode existir sem filtrar por essa coluna.
- **Feature-first**: código organizado por domínio (`src/modules/<feature>`), não por tipo de
  arquivo. Cada módulo é dono do seu schema, repository, service, controller, rotas e testes.
- **Regra de negócio isolada de I/O**: todo `*.service.ts` recebe seu repository por injeção
  (função construtora simples, sem framework de DI) para ser 100% testável com mocks, sem
  precisar de banco de dados real nos testes unitários.
- **Orçamento de RAM é restrição de arquitetura**: o backend roda no plano free do Fly.io
  (256MB). Isso descarta ORMs com engine própria (Prisma), pools de conexão grandes, e
  bibliotecas com footprint alto. Preferimos poucas dependências e bem escolhidas.

## Como rodar localmente

### Pré-requisitos

- Node.js 20 ou superior
- Uma instância Postgres (recomendado: projeto grátis no [Supabase](https://supabase.com))

### Passo a passo

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env
# Edite o .env e preencha DATABASE_URL com a connection string do Supabase
# (Settings > Database > Connection string > "Transaction pooler", porta 6543)

# 3. Aplicar o schema no banco
npm run db:migrate

# 4. Rodar em modo desenvolvimento (hot reload)
npm run dev

# 5. Rodar a suíte de testes
npm test
```

O servidor sobe em `http://localhost:3333` (configurável via `PORT` no `.env`).
Health check disponível em `GET /health`.

## Scripts disponíveis

| Comando               | O que faz                                                              |
| ---------------------- | ------------------------------------------------------------------------ |
| `npm run dev`          | Sobe o servidor em modo watch (recompila a cada mudança)                |
| `npm run build`        | Compila TypeScript -> `dist/`                                          |
| `npm start`            | Roda a versão compilada (usado em produção)                            |
| `npm run typecheck`    | Checa tipos sem gerar arquivos                                         |
| `npm test`             | Roda a suíte de testes uma vez                                         |
| `npm run test:watch`   | Roda os testes em modo watch                                           |
| `npm run test:coverage`| Roda os testes com relatório de cobertura                              |
| `npm run db:generate`  | Gera uma nova migration SQL a partir de mudanças em `src/**/*.schema.ts` |
| `npm run db:migrate`   | Aplica as migrations pendentes no banco configurado em `DATABASE_URL`   |
| `npm run db:studio`    | Abre o Drizzle Studio (explorador visual do banco)                     |

## Estrutura de pastas

```
src/
  ├── config/          # Env, client do banco (config/database.ts)
  ├── shared/
  │     ├── errors/    # Classes de erro de domínio (AppError e subclasses)
  │     ├── http/      # Error handler global do Fastify
  │     └── utils/     # Utilitários puros (ex: slugify)
  ├── db/
  │     └── schema.ts  # Barrel: reúne o schema de todos os módulos p/ o drizzle-kit
  ├── modules/
  │     └── <feature>/
  │           ├── <feature>.schema.ts      # Tabelas Drizzle + tipos inferidos
  │           ├── <feature>.repository.ts  # Acesso a dados (única camada que fala SQL)
  │           ├── <feature>.service.ts     # Regras de negócio puras, testáveis com mocks
  │           ├── <feature>.controller.ts  # Tradução HTTP <-> Service
  │           ├── <feature>.routes.ts      # Rotas Fastify + schemas de validação
  │           └── <feature>.spec.ts        # Testes unitários do service
  ├── app.ts           # Fábrica do Fastify (sem dar listen — usado em testes com app.inject)
  └── server.ts         # Sobe a porta + shutdown gracioso (SIGTERM/SIGINT)
```

## Funcionalidades implementadas

Esta seção é viva: toda funcionalidade nova entra aqui, junto do que precisa ser validado/testado.

### Módulo `companies` (empresas/salões)

O tenant do sistema. Todo o restante do domínio (agendamentos, serviços, etc.) é isolado por
`company_id`.

**Endpoints:**

| Método | Rota                     | Descrição                                                        |
| ------ | ------------------------- | ------------------------------------------------------------------- |
| POST   | `/companies`              | Cadastra uma nova empresa. Body: `{ "name": "Barbearia do Zé" }`   |
| GET    | `/companies/:id`          | Busca uma empresa pelo ID (uuid)                                  |
| GET    | `/companies/slug/:slug`   | Busca uma empresa pelo slug (usado na página pública de agendamento) |

**Regras de negócio:**

- O `slug` é gerado automaticamente a partir do `name` (ex: "Barbearia do Zé" -> `barbearia-do-ze`).
- Se o slug já existir, um sufixo aleatório de 4 caracteres é anexado (`barbearia-do-ze-a1b2`).
  Após 5 tentativas sem sucesso, a criação falha com `409 Conflict`.
- Buscar por ID ou slug inexistente retorna `404 Not Found`.

**Tabela `companies`:** `id`, `name`, `slug` (único), `whatsapp_number` (nulo até conectar o
WhatsApp), `evolution_instance_name`, `timezone` (default `America/Sao_Paulo`), `created_at`,
`updated_at`.

**O que testar manualmente:**

1. `POST /companies` com um nome válido -> deve retornar `201` com o objeto da empresa e um slug.
2. Repetir o mesmo `POST /companies` com o mesmo nome -> deve retornar `201` com um slug
   diferente (sufixo), não um erro.
3. `POST /companies` com `name` de 1 caractere -> deve retornar `400` (validação).
4. `GET /companies/:id` com um ID existente -> `200`. Com um ID aleatório -> `404`.
5. `GET /companies/slug/:slug` com um slug existente -> `200`. Com um slug inexistente -> `404`.

**Testes automatizados:** `src/modules/companies/companies.service.spec.ts` (regras de negócio,
com repository mockado) e `src/shared/utils/slugify.spec.ts` (geração de slug).

### Módulo `services` (catálogo de serviços)

Os serviços que um salão oferece (corte, barba, escova...), cada um com duração e preço. É filho
de `companies` — todo serviço pertence a uma empresa.

**Endpoints:**

| Método | Rota                                    | Descrição                                                  |
| ------ | ---------------------------------------- | -------------------------------------------------------------- |
| POST   | `/companies/:companyId/services`        | Cadastra um serviço. Body: `{ "name", "durationMinutes", "priceCents" }` |
| GET    | `/companies/:companyId/services`        | Lista os serviços da empresa (`?onlyActive=true` para filtrar) |
| GET    | `/services/:id`                          | Busca um serviço pelo ID                                       |
| PATCH  | `/services/:id`                          | Atualiza nome/duração/preço/ativo (todos os campos opcionais)  |
| DELETE | `/services/:id`                          | Desativa o serviço (soft delete — não apaga do banco)          |

**Regras de negócio:**

- `priceCents` é sempre inteiro (preço em centavos — nunca usamos float para dinheiro).
- `durationMinutes` deve ser > 0 e `priceCents` não pode ser negativo, tanto na criação quanto
  na atualização parcial.
- Desativar um serviço (`DELETE`) não remove o registro — só marca `active: false`, para não
  quebrar o histórico de agendamentos que já referenciam esse serviço.
- Criar/listar serviços para uma empresa inexistente retorna `404`.

**Tabela `services`:** `id`, `company_id` (FK -> companies, cascade), `name`, `duration_minutes`,
`price_cents`, `active` (default `true`), `created_at`, `updated_at`.

**O que testar manualmente:**

1. `POST /companies/:companyId/services` com dados válidos -> `201`.
2. `POST` com `durationMinutes: 0` ou `priceCents: -1` -> `400`.
3. `POST` para uma empresa inexistente -> `404`.
4. `GET /companies/:companyId/services?onlyActive=true` após desativar um serviço -> ele some da lista.
5. `DELETE /services/:id` -> `active` vira `false`, mas o registro continua existindo (`GET` ainda funciona).

**Testes automatizados:** `src/modules/services/services.service.spec.ts`.

### Módulo `appointments` (agendamentos)

O coração do produto: o cliente final marca um horário para um serviço de uma empresa. Sempre
escopado por `company_id` — nenhuma query busca um agendamento sem saber de qual empresa ele é.

**Endpoints:**

| Método | Rota                                                      | Descrição                                                    |
| ------ | ----------------------------------------------------------- | ----------------------------------------------------------------- |
| POST   | `/companies/:companyId/appointments`                        | Cria um agendamento. Body: `{ "serviceId", "clientName", "clientPhone", "scheduledAt" }` |
| GET    | `/companies/:companyId/appointments`                        | Lista agendamentos da empresa (`?status=pending` para filtrar)     |
| GET    | `/companies/:companyId/appointments/:id`                    | Busca um agendamento pelo ID                                      |
| PATCH  | `/companies/:companyId/appointments/:id/status`              | Muda o status. Body: `{ "status": "confirmed" \| "cancelled" \| "completed" \| "no_show" }` |

**Regras de negócio:**

- Ao criar, o `serviceId` precisa existir **e pertencer à mesma empresa** (`404` caso contrário)
  e estar **ativo** (`400` caso contrário).
- O nome e o preço do serviço são **fotografados** (`service_name`, `service_price_cents`) no
  momento da criação — se o dono mudar o preço ou desativar o serviço depois, agendamentos já
  feitos não são afetados retroativamente.
- Não é possível agendar para uma data/hora no passado (`400`).
- **Máquina de estados** para o campo `status` — só são permitidas estas transições:
  - `pending` → `confirmed` ou `cancelled`
  - `confirmed` → `completed`, `cancelled` ou `no_show`
  - `completed`, `cancelled`, `no_show` são estados terminais (não saem para lugar nenhum)
  - Qualquer transição fora dessa lista retorna `400`.

**Tabela `appointments`:** `id`, `company_id` (FK -> companies, cascade), `service_id` (FK ->
services, `SET NULL` se o serviço for removido — o histórico não se perde), `service_name`,
`service_price_cents` (snapshot), `client_name`, `client_phone`, `scheduled_at`, `status` (enum),
`confirmation_sent_at`, `reminder_sent_at` (preenchidos futuramente pelo módulo de WhatsApp),
`created_at`, `updated_at`.

**O que testar manualmente:**

1. Criar uma empresa, um serviço, e então um agendamento referenciando esse serviço -> `201`.
2. Criar agendamento com `scheduledAt` no passado -> `400`.
3. Criar agendamento com um `serviceId` de outra empresa -> `404`.
4. Desativar o serviço e tentar criar um novo agendamento com ele -> `400`.
5. `PATCH .../status` de `pending` para `confirmed` -> `200`. Tentar depois voltar para `pending`
   -> `400` (transição inválida).
6. `GET /companies/:companyId/appointments?status=pending` -> só retorna os pendentes.

**Testes automatizados:** `src/modules/appointments/appointments.service.spec.ts` (inclui casos
parametrizados cobrindo todas as transições válidas e inválidas da máquina de estados).

### Infraestrutura transversal (não é uma feature, mas sustenta todas)

- **Tratamento de erros centralizado** (`src/shared/http/error-handler.ts`): qualquer
  `AppError` lançado em um service vira uma resposta HTTP consistente (`{ error, message }`) com
  o status code correto. Erros de validação de schema viram `400` automaticamente. Erros não
  tratados viram `500` sem vazar detalhes internos para o cliente.
- **Validação de ambiente** (`src/config/env.ts`): o processo falha no boot (não em produção, no
  meio da madrugada) se uma variável de ambiente obrigatória (`DATABASE_URL`) estiver ausente.

## Roadmap (próximos módulos)

- [x] `services` — catálogo de serviços por empresa (nome, preço, duração)
- [x] `appointments` — CRUD de agendamentos com máquina de estados
- [ ] Página pública de booking (o cliente final escolhe serviço/horário sem precisar de login)
- [ ] Integração com Evolution API — conexão via QR Code e envio de mensagens
- [ ] Cron job de confirmação e lembretes de recorrência
- [ ] Autenticação (dono do salão)
