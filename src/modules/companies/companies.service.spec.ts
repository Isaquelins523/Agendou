import { describe, expect, it, vi } from "vitest";
import { NotFoundError } from "../../shared/errors/app-error.js";
import { createCompaniesService } from "./companies.service.js";
import type { CompaniesRepository } from "./companies.repository.js";
import type { Company } from "./companies.schema.js";

function buildCompany(overrides: Partial<Company> = {}): Company {
  return {
    id: "9c6f6f2e-2b7c-4b8b-8e2f-000000000001",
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

function buildRepositoryMock(overrides: Partial<CompaniesRepository> = {}): CompaniesRepository {
  return {
    create: vi.fn(),
    findById: vi.fn(),
    findBySlug: vi.fn(),
    ...overrides,
  };
}

describe("companies.service", () => {
  describe("createCompany", () => {
    it("gera o slug a partir do nome quando ele está livre", async () => {
      const repository = buildRepositoryMock({
        findBySlug: vi.fn().mockResolvedValue(undefined),
        create: vi.fn().mockImplementation(async (data) => buildCompany(data)),
      });
      const service = createCompaniesService(repository);

      const company = await service.createCompany({ name: "Barbearia do Zé" });

      expect(company.slug).toBe("barbearia-do-ze");
      expect(repository.create).toHaveBeenCalledWith({
        name: "Barbearia do Zé",
        slug: "barbearia-do-ze",
      });
    });

    it("acrescenta um sufixo quando o slug base já existe", async () => {
      const repository = buildRepositoryMock({
        // 1ª chamada (slug base) -> ocupado; 2ª chamada (com sufixo) -> livre.
        findBySlug: vi
          .fn()
          .mockResolvedValueOnce(buildCompany())
          .mockResolvedValueOnce(undefined),
        create: vi.fn().mockImplementation(async (data) => buildCompany(data)),
      });
      const service = createCompaniesService(repository);

      const company = await service.createCompany({ name: "Barbearia do Zé" });

      expect(company.slug).toMatch(/^barbearia-do-ze-[a-z0-9]{4}$/);
      expect(repository.findBySlug).toHaveBeenCalledTimes(2);
    });

    it("lança ConflictError se não conseguir gerar um slug único após várias tentativas", async () => {
      const repository = buildRepositoryMock({
        // Toda tentativa (base + sufixos) encontra colisão.
        findBySlug: vi.fn().mockResolvedValue(buildCompany()),
      });
      const service = createCompaniesService(repository);

      await expect(service.createCompany({ name: "Barbearia do Zé" })).rejects.toThrow(
        "Não foi possível gerar uma URL única",
      );
      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe("getCompanyById", () => {
    it("retorna a empresa quando ela existe", async () => {
      const existing = buildCompany();
      const repository = buildRepositoryMock({
        findById: vi.fn().mockResolvedValue(existing),
      });
      const service = createCompaniesService(repository);

      await expect(service.getCompanyById(existing.id)).resolves.toEqual(existing);
    });

    it("lança NotFoundError quando a empresa não existe", async () => {
      const repository = buildRepositoryMock({
        findById: vi.fn().mockResolvedValue(undefined),
      });
      const service = createCompaniesService(repository);

      await expect(service.getCompanyById("id-inexistente")).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });
  });

  describe("getCompanyBySlug", () => {
    it("retorna a empresa quando ela existe", async () => {
      const existing = buildCompany();
      const repository = buildRepositoryMock({
        findBySlug: vi.fn().mockResolvedValue(existing),
      });
      const service = createCompaniesService(repository);

      await expect(service.getCompanyBySlug(existing.slug)).resolves.toEqual(existing);
    });

    it("lança NotFoundError quando a empresa não existe", async () => {
      const repository = buildRepositoryMock({
        findBySlug: vi.fn().mockResolvedValue(undefined),
      });
      const service = createCompaniesService(repository);

      await expect(service.getCompanyBySlug("slug-inexistente")).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });
  });
});
