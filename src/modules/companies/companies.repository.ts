import { eq } from "drizzle-orm";
import type { Database } from "../../config/database.js";
import { companies, type Company, type NewCompany } from "./companies.schema.js";

/**
 * Camada de acesso a dados. Fina de propósito: sem regra de negócio aqui,
 * só tradução de operações de domínio em queries. Isso é o que permite
 * mockar essa interface inteira no service sem precisar de banco nos testes.
 */
export interface CompaniesRepository {
  create(data: NewCompany): Promise<Company>;
  findById(id: string): Promise<Company | undefined>;
  findBySlug(slug: string): Promise<Company | undefined>;
}

export function createCompaniesRepository(db: Database): CompaniesRepository {
  return {
    async create(data) {
      const [company] = await db.insert(companies).values(data).returning();
      if (!company) {
        throw new Error("Falha inesperada ao criar empresa: insert não retornou registro.");
      }
      return company;
    },

    async findById(id) {
      return db.query.companies.findFirst({ where: eq(companies.id, id) });
    },

    async findBySlug(slug) {
      return db.query.companies.findFirst({ where: eq(companies.slug, slug) });
    },
  };
}
