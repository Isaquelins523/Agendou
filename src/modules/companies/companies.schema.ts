import { pgTable, uuid, varchar, timestamp } from "drizzle-orm/pg-core";

/**
 * `companies` representa o tenant: cada salão/barbearia cadastrado no Agendou.
 * Todo o resto do sistema (appointments, services, etc.) é isolado por `company_id`.
 */
export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().defaultRandom(),

  name: varchar("name", { length: 120 }).notNull(),

  /** Usado na URL pública de agendamento: agendou.app/b/{slug} */
  slug: varchar("slug", { length: 60 }).notNull().unique(),

  /** Número em E.164 (ex: +5581999999999). Nulo até o dono conectar o WhatsApp. */
  whatsappNumber: varchar("whatsapp_number", { length: 20 }),

  /** Identificador da instância criada na Evolution API para este tenant. */
  evolutionInstanceName: varchar("evolution_instance_name", { length: 100 }),

  timezone: varchar("timezone", { length: 50 }).notNull().default("America/Sao_Paulo"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Company = typeof companies.$inferSelect;
export type NewCompany = typeof companies.$inferInsert;
