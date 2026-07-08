import Fastify, { type FastifyLoggerOptions } from "fastify";
import type { TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import type { PinoLoggerOptions } from "fastify/types/logger.js";
import { env } from "./config/env.js";
import { errorHandler } from "./shared/http/error-handler.js";
import { companiesRoutes } from "./modules/companies/companies.routes.js";
import { servicesRoutes } from "./modules/services/services.routes.js";
import { appointmentsRoutes } from "./modules/appointments/appointments.routes.js";

type LoggerOptions = FastifyLoggerOptions & PinoLoggerOptions;

/**
 * Monta e configura a instância do Fastify, sem dar `listen`.
 * Mantida separada do server.ts para permitir testes de integração via
 * `app.inject(...)` (sem precisar abrir uma porta de rede de verdade).
 */
export function buildApp() {
  // Em produção, logs em uma linha só (JSON), sem pino-pretty: menos CPU/RAM.
  const logger: LoggerOptions =
    env.NODE_ENV === "development"
      ? { level: env.LOG_LEVEL, transport: { target: "pino-pretty" } }
      : { level: env.LOG_LEVEL };

  const app = Fastify({
    logger,
    trustProxy: true, // necessário atrás do proxy do Fly.io para IP/protocolo corretos
  }).withTypeProvider<TypeBoxTypeProvider>();

  app.setErrorHandler(errorHandler);

  app.get("/health", async () => {
    return { status: "ok", uptime: process.uptime() };
  });

  app.register(companiesRoutes, { prefix: "/companies" });
  // services e appointments definem seus próprios paths completos (ex:
  // /companies/:companyId/services) por serem recursos filhos de companies.
  app.register(servicesRoutes);
  app.register(appointmentsRoutes);

  return app;
}
