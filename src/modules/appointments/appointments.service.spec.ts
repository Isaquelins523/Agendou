import { describe, expect, it, vi } from "vitest";
import { BadRequestError, NotFoundError } from "../../shared/errors/app-error.js";
import { createAppointmentsService } from "./appointments.service.js";
import type { AppointmentsRepository } from "./appointments.repository.js";
import type { CompaniesRepository } from "../companies/companies.repository.js";
import type { ServicesRepository } from "../services/services.repository.js";
import type { Appointment } from "./appointments.schema.js";
import type { Company } from "../companies/companies.schema.js";
import type { Service } from "../services/services.schema.js";

const COMPANY_ID = "c0000000-0000-0000-0000-000000000001";
const SERVICE_ID = "s0000000-0000-0000-0000-000000000001";

function buildCompany(overrides: Partial<Company> = {}): Company {
  return {
    id: COMPANY_ID,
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
    id: SERVICE_ID,
    companyId: COMPANY_ID,
    name: "Corte de cabelo",
    durationMinutes: 30,
    priceCents: 4000,
    active: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

function buildAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: "a0000000-0000-0000-0000-000000000001",
    companyId: COMPANY_ID,
    serviceId: SERVICE_ID,
    serviceName: "Corte de cabelo",
    servicePriceCents: 4000,
    clientName: "João",
    clientPhone: "+5581999999999",
    scheduledAt: new Date("2099-01-01T12:00:00Z"),
    status: "pending",
    confirmationSentAt: null,
    reminderSentAt: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

function buildRepositoryMock(
  overrides: Partial<AppointmentsRepository> = {},
): AppointmentsRepository {
  return {
    create: vi.fn(),
    findByIdAndCompany: vi.fn(),
    listByCompany: vi.fn(),
    updateStatus: vi.fn(),
    ...overrides,
  };
}

function buildCompaniesRepositoryMock(
  overrides: Partial<CompaniesRepository> = {},
): CompaniesRepository {
  return {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(buildCompany()),
    findBySlug: vi.fn(),
    ...overrides,
  };
}

function buildServicesRepositoryMock(
  overrides: Partial<ServicesRepository> = {},
): ServicesRepository {
  return {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(buildService()),
    listByCompany: vi.fn(),
    update: vi.fn(),
    ...overrides,
  };
}

describe("appointments.service", () => {
  describe("createAppointment", () => {
    const futureDate = new Date("2099-01-01T12:00:00Z");

    it("cria o agendamento com snapshot do nome/preço do serviço", async () => {
      const repository = buildRepositoryMock({
        create: vi.fn().mockImplementation(async (data) => buildAppointment(data)),
      });
      const service = createAppointmentsService(
        repository,
        buildCompaniesRepositoryMock(),
        buildServicesRepositoryMock(),
      );

      const created = await service.createAppointment({
        companyId: COMPANY_ID,
        serviceId: SERVICE_ID,
        clientName: "João",
        clientPhone: "+5581999999999",
        scheduledAt: futureDate,
      });

      expect(created.serviceName).toBe("Corte de cabelo");
      expect(created.servicePriceCents).toBe(4000);
      expect(created.status).toBe("pending");
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          companyId: COMPANY_ID,
          serviceId: SERVICE_ID,
          serviceName: "Corte de cabelo",
          servicePriceCents: 4000,
          status: "pending",
        }),
      );
    });

    it("lança NotFoundError se a empresa não existe", async () => {
      const repository = buildRepositoryMock();
      const service = createAppointmentsService(
        repository,
        buildCompaniesRepositoryMock({ findById: vi.fn().mockResolvedValue(undefined) }),
        buildServicesRepositoryMock(),
      );

      await expect(
        service.createAppointment({
          companyId: COMPANY_ID,
          serviceId: SERVICE_ID,
          clientName: "João",
          clientPhone: "+5581999999999",
          scheduledAt: futureDate,
        }),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("lança NotFoundError se o serviço não existe ou não pertence à empresa", async () => {
      const repository = buildRepositoryMock();
      const service = createAppointmentsService(
        repository,
        buildCompaniesRepositoryMock(),
        buildServicesRepositoryMock({
          findById: vi.fn().mockResolvedValue(buildService({ companyId: "outra-empresa" })),
        }),
      );

      await expect(
        service.createAppointment({
          companyId: COMPANY_ID,
          serviceId: SERVICE_ID,
          clientName: "João",
          clientPhone: "+5581999999999",
          scheduledAt: futureDate,
        }),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("lança BadRequestError se o serviço está inativo", async () => {
      const repository = buildRepositoryMock();
      const service = createAppointmentsService(
        repository,
        buildCompaniesRepositoryMock(),
        buildServicesRepositoryMock({
          findById: vi.fn().mockResolvedValue(buildService({ active: false })),
        }),
      );

      await expect(
        service.createAppointment({
          companyId: COMPANY_ID,
          serviceId: SERVICE_ID,
          clientName: "João",
          clientPhone: "+5581999999999",
          scheduledAt: futureDate,
        }),
      ).rejects.toBeInstanceOf(BadRequestError);
    });

    it("lança BadRequestError se a data é no passado", async () => {
      const repository = buildRepositoryMock();
      const service = createAppointmentsService(
        repository,
        buildCompaniesRepositoryMock(),
        buildServicesRepositoryMock(),
      );

      await expect(
        service.createAppointment({
          companyId: COMPANY_ID,
          serviceId: SERVICE_ID,
          clientName: "João",
          clientPhone: "+5581999999999",
          scheduledAt: new Date("2020-01-01T00:00:00Z"),
        }),
      ).rejects.toBeInstanceOf(BadRequestError);
    });
  });

  describe("getById", () => {
    it("retorna o agendamento quando existe e pertence à empresa", async () => {
      const appointment = buildAppointment();
      const repository = buildRepositoryMock({
        findByIdAndCompany: vi.fn().mockResolvedValue(appointment),
      });
      const service = createAppointmentsService(
        repository,
        buildCompaniesRepositoryMock(),
        buildServicesRepositoryMock(),
      );

      await expect(service.getById(COMPANY_ID, appointment.id)).resolves.toEqual(appointment);
      expect(repository.findByIdAndCompany).toHaveBeenCalledWith(appointment.id, COMPANY_ID);
    });

    it("lança NotFoundError quando não encontrado", async () => {
      const repository = buildRepositoryMock({
        findByIdAndCompany: vi.fn().mockResolvedValue(undefined),
      });
      const service = createAppointmentsService(
        repository,
        buildCompaniesRepositoryMock(),
        buildServicesRepositoryMock(),
      );

      await expect(service.getById(COMPANY_ID, "id-qualquer")).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });
  });

  describe("updateStatus (máquina de estados)", () => {
    it.each([
      ["pending", "confirmed"],
      ["pending", "cancelled"],
      ["confirmed", "completed"],
      ["confirmed", "cancelled"],
      ["confirmed", "no_show"],
    ] as const)("permite transição de %s para %s", async (from, to) => {
      const appointment = buildAppointment({ status: from });
      const repository = buildRepositoryMock({
        findByIdAndCompany: vi.fn().mockResolvedValue(appointment),
        updateStatus: vi.fn().mockResolvedValue({ ...appointment, status: to }),
      });
      const service = createAppointmentsService(
        repository,
        buildCompaniesRepositoryMock(),
        buildServicesRepositoryMock(),
      );

      const result = await service.updateStatus(COMPANY_ID, appointment.id, to);
      expect(result.status).toBe(to);
    });

    it.each([
      ["pending", "completed"],
      ["pending", "no_show"],
      ["completed", "pending"],
      ["cancelled", "confirmed"],
      ["no_show", "confirmed"],
    ] as const)("bloqueia transição inválida de %s para %s", async (from, to) => {
      const appointment = buildAppointment({ status: from });
      const repository = buildRepositoryMock({
        findByIdAndCompany: vi.fn().mockResolvedValue(appointment),
      });
      const service = createAppointmentsService(
        repository,
        buildCompaniesRepositoryMock(),
        buildServicesRepositoryMock(),
      );

      await expect(service.updateStatus(COMPANY_ID, appointment.id, to)).rejects.toBeInstanceOf(
        BadRequestError,
      );
      expect(repository.updateStatus).not.toHaveBeenCalled();
    });

    it("lança NotFoundError se o agendamento não existe para a empresa", async () => {
      const repository = buildRepositoryMock({
        findByIdAndCompany: vi.fn().mockResolvedValue(undefined),
      });
      const service = createAppointmentsService(
        repository,
        buildCompaniesRepositoryMock(),
        buildServicesRepositoryMock(),
      );

      await expect(
        service.updateStatus(COMPANY_ID, "id-inexistente", "confirmed"),
      ).rejects.toBeInstanceOf(NotFoundError);
    });
  });
});
