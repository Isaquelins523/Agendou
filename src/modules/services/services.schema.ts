import { pgTable, uuid, varchar, integer, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { companies } from "../companies/companies.schema.js";

/**
 * `services` é o catálogo de serviços que um salão oferece (corte, barba, etc.).
 * Cada agendamento referencia um serviço, mas guarda uma "foto" (snapshot) do
 * nome/preço no momento da marcação — assim, se o dono mudar o preço ou
 * desativar o serviço depois, o histórico de agendamentos antigos não muda.
 */
export const services = pgTable(
  "services",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),

    name: varchar("name", { length: 120 }).notNull(),

    durationMinutes: integer("duration_minutes").notNull(),

    /** Preço em centavos (nunca usar float para dinheiro). */
    priceCents: integer("price_cents").notNull(),

    /** Desativação lógica: mantém histórico de agendamentos íntegro. */
    active: boolean("active").notNull().default(true),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("services_company_idx").on(table.companyId)],
);

export type Service = typeof services.$inferSelect;
export type NewService = typeof services.$inferInsert;
