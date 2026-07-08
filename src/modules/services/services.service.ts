import { BadRequestError, NotFoundError } from "../../shared/errors/app-error.js";
import type { CompaniesRepository } from "../companies/companies.repository.js";
import type { ServicesRepository } from "./services.repository.js";
import type { Service } from "./services.schema.js";

export interface CreateServiceInput {
  companyId: string;
  name: string;
  durationMinutes: number;
  priceCents: number;
}

export interface UpdateServiceInput {
  name?: string;
  durationMinutes?: number;
  priceCents?: number;
  active?: boolean;
}

export interface ServicesService {
  createService(input: CreateServiceInput): Promise<Service>;
  listByCompany(companyId: string, options?: { onlyActive?: boolean | undefined }): Promise<Service[]>;
  getById(id: string): Promise<Service>;
  updateService(id: string, input: UpdateServiceInput): Promise<Service>;
  deactivateService(id: string): Promise<Service>;
}

function assertValidPricing(durationMinutes: number, priceCents: number) {
  if (durationMinutes <= 0) {
    throw new BadRequestError("A duração do serviço deve ser maior que zero.");
  }
  if (priceCents < 0) {
    throw new BadRequestError("O preço do serviço não pode ser negativo.");
  }
}

export function createServicesService(
  repository: ServicesRepository,
  companiesRepository: CompaniesRepository,
): ServicesService {
  return {
    async createService(input) {
      const company = await companiesRepository.findById(input.companyId);
      if (!company) {
        throw new NotFoundError("Empresa não encontrada.");
      }

      assertValidPricing(input.durationMinutes, input.priceCents);

      return repository.create({
        companyId: input.companyId,
        name: input.name,
        durationMinutes: input.durationMinutes,
        priceCents: input.priceCents,
      });
    },

    async listByCompany(companyId, options) {
      const company = await companiesRepository.findById(companyId);
      if (!company) {
        throw new NotFoundError("Empresa não encontrada.");
      }
      return repository.listByCompany(companyId, options);
    },

    async getById(id) {
      const service = await repository.findById(id);
      if (!service) {
        throw new NotFoundError("Serviço não encontrado.");
      }
      return service;
    },

    async updateService(id, input) {
      const existing = await repository.findById(id);
      if (!existing) {
        throw new NotFoundError("Serviço não encontrado.");
      }

      assertValidPricing(
        input.durationMinutes ?? existing.durationMinutes,
        input.priceCents ?? existing.priceCents,
      );

      const updated = await repository.update(id, input);
      if (!updated) {
        throw new NotFoundError("Serviço não encontrado.");
      }
      return updated;
    },

    async deactivateService(id) {
      const existing = await repository.findById(id);
      if (!existing) {
        throw new NotFoundError("Serviço não encontrado.");
      }

      const updated = await repository.update(id, { active: false });
      if (!updated) {
        throw new NotFoundError("Serviço não encontrado.");
      }
      return updated;
    },
  };
}
