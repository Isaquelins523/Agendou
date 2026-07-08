import { Type, type FastifyPluginAsyncTypebox } from "@fastify/type-provider-typebox";
import { db } from "../../config/database.js";
import { createCompaniesRepository } from "../companies/companies.repository.js";
import { createServicesRepository } from "../services/services.repository.js";
import { createAppointmentsRepository } from "./appointments.repository.js";
import { createAppointmentsService } from "./appointments.service.js";
import { createAppointmentsController } from "./appointments.controller.js";

const statusSchema = Type.Union([
  Type.Literal("pending"),
  Type.Literal("confirmed"),
  Type.Literal("cancelled"),
  Type.Literal("completed"),
  Type.Literal("no_show"),
]);

const appointmentResponseSchema = Type.Object({
  id: Type.String({ format: "uuid" }),
  companyId: Type.String({ format: "uuid" }),
  serviceId: Type.Union([Type.String({ format: "uuid" }), Type.Null()]),
  serviceName: Type.String(),
  servicePriceCents: Type.Number(),
  clientName: Type.String(),
  clientPhone: Type.String(),
  scheduledAt: Type.String({ format: "date-time" }),
  status: statusSchema,
  confirmationSentAt: Type.Union([Type.String({ format: "date-time" }), Type.Null()]),
  reminderSentAt: Type.Union([Type.String({ format: "date-time" }), Type.Null()]),
  createdAt: Type.String({ format: "date-time" }),
  updatedAt: Type.String({ format: "date-time" }),
});

const errorResponseSchema = Type.Object({
  error: Type.String(),
  message: Type.String(),
});

/**
 * `appointments` é sempre um recurso filho de `companies` na URL — reforça
 * na própria API que não existe agendamento fora do contexto de um tenant.
 */
export const appointmentsRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const companiesRepository = createCompaniesRepository(db);
  const servicesRepository = createServicesRepository(db);
  const repository = createAppointmentsRepository(db);
  const service = createAppointmentsService(repository, companiesRepository, servicesRepository);
  const controller = createAppointmentsController(service);

  app.post(
    "/companies/:companyId/appointments",
    {
      schema: {
        description: "Cria um novo agendamento para uma empresa.",
        tags: ["appointments"],
        params: Type.Object({ companyId: Type.String({ format: "uuid" }) }),
        body: Type.Object({
          serviceId: Type.String({ format: "uuid" }),
          clientName: Type.String({ minLength: 2, maxLength: 120 }),
          clientPhone: Type.String({ minLength: 8, maxLength: 20 }),
          scheduledAt: Type.String({ format: "date-time" }),
        }),
        response: {
          201: appointmentResponseSchema,
          400: errorResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    controller.create,
  );

  app.get(
    "/companies/:companyId/appointments",
    {
      schema: {
        description: "Lista os agendamentos de uma empresa, opcionalmente filtrando por status.",
        tags: ["appointments"],
        params: Type.Object({ companyId: Type.String({ format: "uuid" }) }),
        querystring: Type.Object({
          status: Type.Optional(statusSchema),
        }),
        response: {
          200: Type.Array(appointmentResponseSchema),
          404: errorResponseSchema,
        },
      },
    },
    controller.listByCompany,
  );

  app.get(
    "/companies/:companyId/appointments/:id",
    {
      schema: {
        description: "Busca um agendamento pelo ID, escopado à empresa.",
        tags: ["appointments"],
        params: Type.Object({
          companyId: Type.String({ format: "uuid" }),
          id: Type.String({ format: "uuid" }),
        }),
        response: {
          200: appointmentResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    controller.getById,
  );

  app.patch(
    "/companies/:companyId/appointments/:id/status",
    {
      schema: {
        description:
          "Atualiza o status de um agendamento (confirmar, cancelar, concluir, marcar no-show).",
        tags: ["appointments"],
        params: Type.Object({
          companyId: Type.String({ format: "uuid" }),
          id: Type.String({ format: "uuid" }),
        }),
        body: Type.Object({ status: statusSchema }),
        response: {
          200: appointmentResponseSchema,
          400: errorResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    controller.updateStatus,
  );
};
