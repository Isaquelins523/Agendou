import { describe, expect, it, vi } from "vitest";
import { BadRequestError, NotFoundError } from "../../shared/errors/app-error.js";
import { createServicesService } from "./services.service.js";
import type { ServicesRepository } from "./services.repository.js";
import type { CompaniesRepository } from "../companies/companies.repository.js";
import type { Service } from "./services.schema.js";
import type { Company } from "../companies/companies.schema.js";

function buildCompany(overrides: Partial<Company> = {}): Company {
  return {
    id: "c0000000-0000-0000-0000-000000000001",
    name: "Barbearia do Zé",
    slug: "barbearia-do-ze",
    whatsappNumber: null,
    evolutionInstanceName: null,
    timezone: "America/Sao_Paulo",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

function buildService(overrides: Partial<Service> = {}): Service {
  return {
    id: "s0000000-0000-0000-0000-000000000001",
    companyId: "c0000000-0000-0000-0000-000000000001",
    name: "Corte de cabelo",
    durationMinutes: 30,
    priceCents: 4000,
    active: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

function buildRepositoryMock(overrides: Partial<ServicesRepository> = {}): ServicesRepository {
  return {
    create: vi.fn(),
    findById: vi.fn(),
    listByCompany: vi.fn(),
    update: vi.fn(),
    ...overrides,
  };
}

function buildCompaniesRepositoryMock(
  overrides: Partial<CompaniesRepository> = {},
): CompaniesRepository {
  return {
    create: vi.fn(),
    findById: vi.fn(),
    findBySlug: vi.fn(),
    ...overrides,
  };
}

describe("services.service", () => {
  describe("createService", () => {
    it("cria o serviço quando a empresa existe e os dados são válidos", async () => {
      const company = buildCompany();
      const repository = buildRepositoryMock({
        create: vi.fn().mockImplementation(async (data) => buildService(data)),
      });
      const companiesRepository = buildCompaniesRepositoryMock({
        findById: vi.fn().mockResolvedValue(company),
      });
      const service = createServicesService(repository, companiesRepository);

      const created = await service.createService({
        companyId: company.id,
        name: "Corte de cabelo",
        durationMinutes: 30,
        priceCents: 4000,
      });

      expect(created.name).toBe("Corte de cabelo");
      expect(repository.create).toHaveBeenCalledWith({
        companyId: company.id,
        name: "Corte de cabelo",
        durationMinutes: 30,
        priceCents: 4000,
      });
    });

    it("lança NotFoundError quando a empresa não existe", async () => {
      const repository = buildRepositoryMock();
      const companiesRepository = buildCompaniesRepositoryMock({
        findById: vi.fn().mockResolvedValue(undefined),
      });
      const service = createServicesService(repository, companiesRepository);

      await expect(
        service.createService({
          companyId: "empresa-inexistente",
          name: "Corte",
          durationMinutes: 30,
          priceCents: 1000,
        }),
      ).rejects.toBeInstanceOf(NotFoundError);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it("lança BadRequestError para duração zero ou negativa", async () => {
      const repository = buildRepositoryMock();
      const companiesRepository = buildCompaniesRepositoryMock({
        findById: vi.fn().mockResolvedValue(buildCompany()),
      });
      const service = createServicesService(repository, companiesRepository);

      await expect(
        service.createService({
          companyId: buildCompany().id,
          name: "Corte",
          durationMinutes: 0,
          priceCents: 1000,
        }),
      ).rejects.toBeInstanceOf(BadRequestError);
    });

    it("lança BadRequestError para preço negativo", async () => {
      const repository = buildRepositoryMock();
      const companiesRepository = buildCompaniesRepositoryMock({
        findById: vi.fn().mockResolvedValue(buildCompany()),
      });
      const service = createServicesService(repository, companiesRepository);

      await expect(
        service.createService({
          companyId: buildCompany().id,
          name: "Corte",
          durationMinutes: 30,
          priceCents: -1,
        }),
      ).rejects.toBeInstanceOf(BadRequestError);
    });
  });

  describe("listByCompany", () => {
    it("lança NotFoundError quando a empresa não existe", async () => {
      const repository = buildRepositoryMock();
      const companiesRepository = buildCompaniesRepositoryMock({
        findById: vi.fn().mockResolvedValue(undefined),
      });
      const service = createServicesService(repository, companiesRepository);

      await expect(service.listByCompany("empresa-inexistente")).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    it("retorna a lista de serviços da empresa", async () => {
      const company = buildCompany();
      const list = [buildService(), buildService({ id: "s2", name: "Barba" })];
      const repository = buildRepositoryMock({
        listByCompany: vi.fn().mockResolvedValue(list),
      });
      const companiesRepository = buildCompaniesRepositoryMock({
        findById: vi.fn().mockResolvedValue(company),
      });
      const service = createServicesService(repository, companiesRepository);

      await expect(service.listByCompany(company.id)).resolves.toEqual(list);
    });
  });

  describe("updateService", () => {
    it("atualiza um serviço existente", async () => {
      const existing = buildService();
      const updated = { ...existing, name: "Corte + Barba" };
      const repository = buildRepositoryMock({
        findById: vi.fn().mockResolvedValue(existing),
        update: vi.fn().mockResolvedValue(updated),
      });
      const companiesRepository = buildCompaniesRepositoryMock();
      const service = createServicesService(repository, companiesRepository);

      await expect(
        service.updateService(existing.id, { name: "Corte + Barba" }),
      ).resolves.toEqual(updated);
    });

    it("lança NotFoundError se o serviço não existe", async () => {
      const repository = buildRepositoryMock({
        findById: vi.fn().mockResolvedValue(undefined),
      });
      const companiesRepository = buildCompaniesRepositoryMock();
      const service = createServicesService(repository, companiesRepository);

      await expect(
        service.updateService("id-inexistente", { name: "Novo nome" }),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("valida duração/preço combinando com os valores existentes quando parciais", async () => {
      const existing = buildService({ durationMinutes: 30, priceCents: 4000 });
      const repository = buildRepositoryMock({
        findById: vi.fn().mockResolvedValue(existing),
      });
      const companiesRepository = buildCompaniesRepositoryMock();
      const service = createServicesService(repository, companiesRepository);

      await expect(
        service.updateService(existing.id, { priceCents: -100 }),
      ).rejects.toBeInstanceOf(BadRequestError);
    });
  });

  describe("deactivateService", () => {
    it("desativa um serviço existente", async () => {
      const existing = buildService({ active: true });
      const deactivated = { ...existing, active: false };
      const repository = buildRepositoryMock({
        findById: vi.fn().mockResolvedValue(existing),
        update: vi.fn().mockResolvedValue(deactivated),
      });
      const companiesRepository = buildCompaniesRepositoryMock();
      const service = createServicesService(repository, companiesRepository);

      const result = await service.deactivateService(existing.id);
      expect(result.active).toBe(false);
      expect(repository.update).toHaveBeenCalledWith(existing.id, { active: false });
    });

    it("lança NotFoundError se o serviço não existe", async () => {
      const repository = buildRepositoryMock({
        findById: vi.fn().mockResolvedValue(undefined),
      });
      const companiesRepository = buildCompaniesRepositoryMock();
      const service = createServicesService(repository, companiesRepository);

      await expect(service.deactivateService("id-inexistente")).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });
  });
});
