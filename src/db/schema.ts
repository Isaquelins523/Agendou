/**
 * Barrel file: ponto único de verdade do schema do banco.
 * Usado pelo drizzle-kit (migrations) e pelo client do Drizzle (config/database.ts)
 * para inferência de tipos em `db.query.*`.
 */
export * from "../modules/companies/companies.schema.js";
export * from "../modules/services/services.schema.js";
export * from "../modules/appointments/appointments.schema.js";
