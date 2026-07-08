import { Type, type FastifyPluginAsyncTypebox } from "@fastify/type-provider-typebox";
import { db } from "../../config/database.js";
import { createCompaniesRepository } from "../companies/companies.repository.js";
import { createServicesRepository } from "./services.repository.js";
import { createServicesService } from "./services.service.js";
import { createServicesController } from "./services.controller.js";

const serviceResponseSchema = Type.Object({
  id: Type.String({ format: "uuid" }),
  companyId: Type.String({ format: "uuid" }),
  name: Type.String(),
  durationMinutes: Type.Number(),
  priceCents: Type.Number(),
  active: Type.Boolean(),
  createdAt: Type.String({ format: "date-time" }),
  updatedAt: Type.String({ format: "date-time" }),
});

const errorResponseSchema = Type.Object({
  error: Type.String(),
  message: Type.String(),
});

/**
 * `services` é um recurso filho de `companies` (criação e listagem vivem sob
 * /companies/:companyId/services), mas leitura/edição de um serviço
 * específico não precisa do companyId na URL — o :id já é único globalmente.
 */
export const servicesRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const companiesRepository = createCompaniesRepository(db);
  const repository = createServicesRepository(db);
  const service = createServicesService(repository, companiesRepository);
  const controller = createServicesController(service);

  app.post(
    "/companies/:companyId/services",
    {
      schema: {
        description: "Cadastra um novo serviço para uma empresa.",
        tags: ["services"],
        params: Type.Object({ companyId: Type.String({ format: "uuid" }) }),
        body: Type.Object({
          name: Type.String({ minLength: 2, maxLength: 120 }),
          durationMinutes: Type.Integer({ minimum: 1 }),
          priceCents: Type.Integer({ minimum: 0 }),
        }),
        response: {
          201: serviceResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    controller.create,
  );

  app.get(
    "/companies/:companyId/services",
    {
      schema: {
        description: "Lista os serviços de uma empresa.",
        tags: ["services"],
        params: Type.Object({ companyId: Type.String({ format: "uuid" }) }),
        querystring: Type.Object({
          onlyActive: Type.Optional(Type.Boolean()),
        }),
        response: {
          200: Type.Array(serviceResponseSchema),
          404: errorResponseSchema,
        },
      },
    },
    controller.listByCompany,
  );

  app.get(
    "/services/:id",
    {
      schema: {
        description: "Busca um serviço pelo ID.",
        tags: ["services"],
        params: Type.Object({ id: Type.String({ format: "uuid" }) }),
        response: {
          200: serviceResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    controller.getById,
  );

  app.patch(
    "/services/:id",
    {
      schema: {
        description: "Atualiza dados de um serviço (nome, duração, preço ou ativo/inativo).",
        tags: ["services"],
        params: Type.Object({ id: Type.String({ format: "uuid" }) }),
        body: Type.Object({
          name: Type.Optional(Type.String({ minLength: 2, maxLength: 120 })),
          durationMinutes: Type.Optional(Type.Integer({ minimum: 1 })),
          priceCents: Type.Optional(Type.Integer({ minimum: 0 })),
          active: Type.Optional(Type.Boolean()),
        }),
        response: {
          200: serviceResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    controller.update,
  );

  app.delete(
    "/services/:id",
    {
      schema: {
        description: "Desativa um serviço (soft delete — preserva o histórico de agendamentos).",
        tags: ["services"],
        params: Type.Object({ id: Type.String({ format: "uuid" }) }),
        response: {
          200: serviceResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    controller.deactivate,
  );
};
