import { pgTable, uuid, varchar, integer, timestamp, pgEnum, index } from "drizzle-orm/pg-core";
import { companies } from "../companies/companies.schema.js";
import { services } from "../services/services.schema.js";

export const appointmentStatusEnum = pgEnum("appointment_status", [
  "pending", // aguardando confirmação do cliente via WhatsApp
  "confirmed", // cliente confirmou presença
  "cancelled", // cancelado pelo cliente ou pelo salão
  "completed", // atendimento realizado
  "no_show", // cliente não apareceu
]);

export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    /** Chave de isolamento multi-tenant. NUNCA consultar/alterar sem filtrar por ela. */
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),

    // MVP: cliente final não é uma entidade própria ainda (evita join/tabela extra
    // no caminho mais quente do sistema). Se precisarmos de histórico/CRM do
    // cliente, extraímos para uma tabela `clients` depois sem quebrar nada aqui.
    clientName: varchar("client_name", { length: 120 }).notNull(),
    clientPhone: varchar("client_phone", { length: 20 }).notNull(),

    /**
     * `SET NULL` (não `CASCADE`): se o serviço for removido/desativado depois,
     * o agendamento histórico continua existindo — por isso o nome/preço do
     * serviço também são "fotografados" abaixo em vez de depender de um join.
     */
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    serviceName: varchar("service_name", { length: 120 }).notNull(),
    servicePriceCents: integer("service_price_cents").notNull(),

    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),

    status: appointmentStatusEnum("status").notNull().default("pending"),

    /** Marcado pelo cron job ao disparar a mensagem de confirmação. Evita reenvio. */
    confirmationSentAt: timestamp("confirmation_sent_at", { withTimezone: true }),

    /** Marcado ao disparar o lembrete de recorrência (retorno do cliente). */
    reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Índice composto: é exatamente assim que o cron job vai perguntar
    // "quais agendamentos pendentes desta empresa estão próximos?".
    index("appointments_company_scheduled_idx").on(table.companyId, table.scheduledAt),
  ],
);

export type Appointment = typeof appointments.$inferSelect;
export type NewAppointment = typeof appointments.$inferInsert;
