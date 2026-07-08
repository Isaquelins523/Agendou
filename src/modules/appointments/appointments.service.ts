import { BadRequestError, NotFoundError } from "../../shared/errors/app-error.js";
import type { CompaniesRepository } from "../companies/companies.repository.js";
import type { ServicesRepository } from "../services/services.repository.js";
import type {
  AppointmentsRepository,
  AppointmentStatus,
} from "./appointments.repository.js";
import type { Appointment } from "./appointments.schema.js";

export interface CreateAppointmentInput {
  companyId: string;
  serviceId: string;
  clientName: string;
  clientPhone: string;
  scheduledAt: Date;
}

export interface AppointmentsService {
  createAppointment(input: CreateAppointmentInput): Promise<Appointment>;
  listByCompany(
    companyId: string,
    options?: { status?: AppointmentStatus | undefined },
  ): Promise<Appointment[]>;
  getById(companyId: string, id: string): Promise<Appointment>;
  updateStatus(companyId: string, id: string, status: AppointmentStatus): Promise<Appointment>;
}

/**
 * Máquina de estados: de onde um agendamento pode ir a partir do status atual.
 * `completed`, `cancelled` e `no_show` são estados terminais — nada de "reabrir"
 * um agendamento já finalizado. Se um dia precisarmos disso, é uma decisão de
 * produto explícita, não um efeito colateral de um bug.
 */
const ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled", "no_show"],
  completed: [],
  cancelled: [],
  no_show: [],
};

export function createAppointmentsService(
  repository: AppointmentsRepository,
  companiesRepository: CompaniesRepository,
  servicesRepository: ServicesRepository,
): AppointmentsService {
  return {
    async createAppointment(input) {
      const company = await companiesRepository.findById(input.companyId);
      if (!company) {
        throw new NotFoundError("Empresa não encontrada.");
      }

      const service = await servicesRepository.findById(input.serviceId);
      if (!service || service.companyId !== input.companyId) {
        throw new NotFoundError("Serviço não encontrado para esta empresa.");
      }
      if (!service.active) {
        throw new BadRequestError("Este serviço não está mais disponível para agendamento.");
      }

      if (input.scheduledAt.getTime() <= Date.now()) {
        throw new BadRequestError("Não é possível agendar em uma data/hora no passado.");
      }

      return repository.create({
        companyId: input.companyId,
        serviceId: service.id,
        serviceName: service.name,
        servicePriceCents: service.priceCents,
        clientName: input.clientName,
        clientPhone: input.clientPhone,
        scheduledAt: input.scheduledAt,
        status: "pending",
      });
    },

    async listByCompany(companyId, options) {
      const company = await companiesRepository.findById(companyId);
      if (!company) {
        throw new NotFoundError("Empresa não encontrada.");
      }
      return repository.listByCompany(companyId, options);
    },

    async getById(companyId, id) {
      const appointment = await repository.findByIdAndCompany(id, companyId);
      if (!appointment) {
        throw new NotFoundError("Agendamento não encontrado.");
      }
      return appointment;
    },

    async updateStatus(companyId, id, status) {
      const appointment = await repository.findByIdAndCompany(id, companyId);
      if (!appointment) {
        throw new NotFoundError("Agendamento não encontrado.");
      }

      const allowed = ALLOWED_TRANSITIONS[appointment.status];
      if (!allowed.includes(status)) {
        throw new BadRequestError(
          `Não é possível mudar o status de "${appointment.status}" para "${status}".`,
        );
      }

      const updated = await repository.updateStatus(id, companyId, { status });
      if (!updated) {
        throw new NotFoundError("Agendamento não encontrado.");
      }
      return updated;
    },
  };
}
