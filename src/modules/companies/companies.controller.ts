import type { FastifyReply, FastifyRequest } from "fastify";
import type { CompaniesService } from "./companies.service.js";

interface CreateCompanyRequest extends FastifyRequest {
  body: { name: string };
}

interface CompanyParamsRequest extends FastifyRequest {
  params: { id: string };
}

interface CompanySlugParamsRequest extends FastifyRequest {
  params: { slug: string };
}

/**
 * Fina por design: só traduz HTTP <-> Service. Nenhuma regra de negócio mora
 * aqui — isso vive em companies.service.ts, onde é testável sem Fastify.
 */
export function createCompaniesController(service: CompaniesService) {
  return {
    async create(request: CreateCompanyRequest, reply: FastifyReply) {
      const company = await service.createCompany(request.body);
      return reply.status(201).send(company);
    },

    async getById(request: CompanyParamsRequest, reply: FastifyReply) {
      const company = await service.getCompanyById(request.params.id);
      return reply.send(company);
    },

    async getBySlug(request: CompanySlugParamsRequest, reply: FastifyReply) {
      const company = await service.getCompanyBySlug(request.params.slug);
      return reply.send(company);
    },
  };
}

export type CompaniesController = ReturnType<typeof createCompaniesController>;
