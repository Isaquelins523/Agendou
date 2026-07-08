import type { FastifyReply, FastifyRequest } from "fastify";
import type { ServicesService } from "./services.service.js";

interface CreateServiceRequest extends FastifyRequest {
  params: { companyId: string };
  body: { name: string; durationMinutes: number; priceCents: number };
}

interface ListServicesRequest extends FastifyRequest {
  params: { companyId: string };
  query: { onlyActive?: boolean };
}

interface ServiceParamsRequest extends FastifyRequest {
  params: { id: string };
}

interface UpdateServiceRequest extends FastifyRequest {
  params: { id: string };
  body: { name?: string; durationMinutes?: number; priceCents?: number; active?: boolean };
}

/**
 * Fina por design: só traduz HTTP <-> Service. Nenhuma regra de negócio mora
 * aqui — isso vive em services.service.ts, onde é testável sem Fastify.
 */
export function createServicesController(service: ServicesService) {
  return {
    async create(request: CreateServiceRequest, reply: FastifyReply) {
      const created = await service.createService({
        companyId: request.params.companyId,
        ...request.body,
      });
      return reply.status(201).send(created);
    },

    async listByCompany(request: ListServicesRequest, reply: FastifyReply) {
      const list = await service.listByCompany(request.params.companyId, {
        onlyActive: request.query.onlyActive,
      });
      return reply.send(list);
    },

    async getById(request: ServiceParamsRequest, reply: FastifyReply) {
      const found = await service.getById(request.params.id);
      return reply.send(found);
    },

    async update(request: UpdateServiceRequest, reply: FastifyReply) {
      const updated = await service.updateService(request.params.id, request.body);
      return reply.send(updated);
    },

    async deactivate(request: ServiceParamsRequest, reply: FastifyReply) {
      const updated = await service.deactivateService(request.params.id);
      return reply.send(updated);
    },
  };
}

export type ServicesController = ReturnType<typeof createServicesController>;
