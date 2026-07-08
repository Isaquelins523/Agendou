import type { FastifyReply, FastifyRequest } from "fastify";
import type { AppointmentStatus } from "./appointments.repository.js";
import type { AppointmentsService } from "./appointments.service.js";

interface CreateAppointmentRequest extends FastifyRequest {
  params: { companyId: string };
  body: {
    serviceId: string;
    clientName: string;
    clientPhone: string;
    scheduledAt: string;
  };
}

interface ListAppointmentsRequest extends FastifyRequest {
  params: { companyId: string };
  query: { status?: AppointmentStatus };
}

interface AppointmentParamsRequest extends FastifyRequest {
  params: { companyId: string; id: string };
}

interface UpdateAppointmentStatusRequest extends FastifyRequest {
  params: { companyId: string; id: string };
  body: { status: AppointmentStatus };
}

/**
 * Fina por design: só traduz HTTP <-> Service. Nenhuma regra de negócio mora
 * aqui — isso vive em appointments.service.ts, onde é testável sem Fastify.
 */
export function createAppointmentsController(service: AppointmentsService) {
  return {
    async create(request: CreateAppointmentRequest, reply: FastifyReply) {
      const created = await service.createAppointment({
        companyId: request.params.companyId,
        serviceId: request.body.serviceId,
        clientName: request.body.clientName,
        clientPhone: request.body.clientPhone,
        scheduledAt: new Date(request.body.scheduledAt),
      });
      return reply.status(201).send(created);
    },

    async listByCompany(request: ListAppointmentsRequest, reply: FastifyReply) {
      const list = await service.listByCompany(request.params.companyId, {
        status: request.query.status,
      });
      return reply.send(list);
    },

    async getById(request: AppointmentParamsRequest, reply: FastifyReply) {
      const found = await service.getById(request.params.companyId, request.params.id);
      return reply.send(found);
    },

    async updateStatus(request: UpdateAppointmentStatusRequest, reply: FastifyReply) {
      const updated = await service.updateStatus(
        request.params.companyId,
        request.params.id,
        request.body.status,
      );
      return reply.send(updated);
    },
  };
}

export type AppointmentsController = ReturnType<typeof createAppointmentsController>;
