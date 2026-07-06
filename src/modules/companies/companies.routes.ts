import { Type, type FastifyPluginAsyncTypebox } from "@fastify/type-provider-typebox";
import { db } from "../../config/database.js";
import { createCompaniesRepository } from "./companies.repository.js";
import { createCompaniesService } from "./companies.service.js";
import { createCompaniesController } from "./companies.controller.js";

const companyResponseSchema = Type.Object({
  id: Type.String({ format: "uuid" }),
  name: Type.String(),
  slug: Type.String(),
  whatsappNumber: Type.Union([Type.String(), Type.Null()]),
  evolutionInstanceName: Type.Union([Type.String(), Type.Null()]),
  timezone: Type.String(),
  createdAt: Type.String({ format: "date-time" }),
  updatedAt: Type.String({ format: "date-time" }),
});

const errorResponseSchema = Type.Object({
  error: Type.String(),
  message: Type.String(),
});

export const companiesRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const repository = createCompaniesRepository(db);
  const service = createCompaniesService(repository);
  const controller = createCompaniesController(service);

  app.post(
    "/",
    {
      schema: {
        description: "Cadastra uma nova empresa (salão/barbearia) no Agendou.",
        tags: ["companies"],
        body: Type.Object({
          name: Type.String({ minLength: 2, maxLength: 120 }),
        }),
        response: {
          201: companyResponseSchema,
        },
      },
    },
    controller.create,
  );

  app.get(
    "/:id",
    {
      schema: {
        description: "Busca uma empresa pelo ID.",
        tags: ["companies"],
        params: Type.Object({
          id: Type.String({ format: "uuid" }),
        }),
        response: {
          200: companyResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    controller.getById,
  );

  app.get(
    "/slug/:slug",
    {
      schema: {
        description: "Busca uma empresa pelo slug (usado na página pública de agendamento).",
        tags: ["companies"],
        params: Type.Object({
          slug: Type.String(),
        }),
        response: {
          200: companyResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    controller.getBySlug,
  );
};
