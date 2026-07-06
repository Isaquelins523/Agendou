import { pgTable, uuid, varchar, timestamp, pgEnum, index } from "drizzle-orm/pg-core";
import { companies } from "../companies/companies.schema.js";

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

    // Idem: `serviceName` como texto livre por enquanto. Uma tabela `services`
    // (com preço/duração por company) é o próximo passo natural, não este.
    serviceName: varchar("service_name", { length: 120 }).notNull(),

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
