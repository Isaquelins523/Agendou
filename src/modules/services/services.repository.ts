import { and, eq } from "drizzle-orm";
import type { Database } from "../../config/database.js";
import { services, type Service, type NewService } from "./services.schema.js";

export interface UpdateServiceData {
  name?: string;
  durationMinutes?: number;
  priceCents?: number;
  active?: boolean;
}

export interface ServicesRepository {
  create(data: NewService): Promise<Service>;
  findById(id: string): Promise<Service | undefined>;
  listByCompany(companyId: string, options?: { onlyActive?: boolean | undefined }): Promise<Service[]>;
  update(id: string, data: UpdateServiceData): Promise<Service | undefined>;
}

export function createServicesRepository(db: Database): ServicesRepository {
  return {
    async create(data) {
      const [service] = await db.insert(services).values(data).returning();
      if (!service) {
        throw new Error("Falha inesperada ao criar serviço: insert não retornou registro.");
      }
      return service;
    },

    async findById(id) {
      return db.query.services.findFirst({ where: eq(services.id, id) });
    },

    async listByCompany(companyId, options) {
      const onlyActive = options?.onlyActive ?? false;
      return db.query.services.findMany({
        where: onlyActive
          ? and(eq(services.companyId, companyId), eq(services.active, true))
          : eq(services.companyId, companyId),
        orderBy: (fields, { asc }) => asc(fields.name),
      });
    },

    async update(id, data) {
      const [service] = await db
        .update(services)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(services.id, id))
        .returning();
      return service;
    },
  };
}
