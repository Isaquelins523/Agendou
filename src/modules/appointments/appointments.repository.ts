import { and, eq } from "drizzle-orm";
import type { Database } from "../../config/database.js";
import { appointments, type Appointment, type NewAppointment } from "./appointments.schema.js";

export type AppointmentStatus = Appointment["status"];

export interface AppointmentStatusUpdate {
  status: AppointmentStatus;
  confirmationSentAt?: Date;
  reminderSentAt?: Date;
}

export interface AppointmentsRepository {
  create(data: NewAppointment): Promise<Appointment>;
  /** Sempre escopado por companyId — nunca exponha um agendamento de outro tenant. */
  findByIdAndCompany(id: string, companyId: string): Promise<Appointment | undefined>;
  listByCompany(
    companyId: string,
    options?: { status?: AppointmentStatus | undefined },
  ): Promise<Appointment[]>;
  updateStatus(
    id: string,
    companyId: string,
    data: AppointmentStatusUpdate,
  ): Promise<Appointment | undefined>;
}

export function createAppointmentsRepository(db: Database): AppointmentsRepository {
  return {
    async create(data) {
      const [appointment] = await db.insert(appointments).values(data).returning();
      if (!appointment) {
        throw new Error("Falha inesperada ao criar agendamento: insert não retornou registro.");
      }
      return appointment;
    },

    async findByIdAndCompany(id, companyId) {
      return db.query.appointments.findFirst({
        where: and(eq(appointments.id, id), eq(appointments.companyId, companyId)),
      });
    },

    async listByCompany(companyId, options) {
      return db.query.appointments.findMany({
        where: options?.status
          ? and(eq(appointments.companyId, companyId), eq(appointments.status, options.status))
          : eq(appointments.companyId, companyId),
        orderBy: (fields, { asc }) => asc(fields.scheduledAt),
      });
    },

    async updateStatus(id, companyId, data) {
      const [appointment] = await db
        .update(appointments)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(appointments.id, id), eq(appointments.companyId, companyId)))
        .returning();
      return appointment;
    },
  };
}
