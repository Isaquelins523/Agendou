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

O tenant do sistema. Todo o restante do domínio (agendamentos, serviços, etc.) será isolado por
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

### Infraestrutura transversal (não é uma feature, mas sustenta todas)

- **Tratamento de erros centralizado** (`src/shared/http/error-handler.ts`): qualquer
  `AppError` lançado em um service vira uma resposta HTTP consistente (`{ error, message }`) com
  o status code correto. Erros de validação de schema viram `400` automaticamente. Erros não
  tratados viram `500` sem vazar detalhes internos para o cliente.
- **Validação de ambiente** (`src/config/env.ts`): o processo falha no boot (não em produção, no
  meio da madrugada) se uma variável de ambiente obrigatória (`DATABASE_URL`) estiver ausente.

## Roadmap (próximos módulos)

- [ ] `appointments` — CRUD de agendamentos + página pública de booking
- [ ] `services` — catálogo de serviços por empresa (nome, preço, duração)
- [ ] Integração com Evolution API — conexão via QR Code e envio de mensagens
- [ ] Cron job de confirmação e lembretes de recorrência
- [ ] Autenticação (dono do salão)
