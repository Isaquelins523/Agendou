import { ConflictError, NotFoundError } from "../../shared/errors/app-error.js";
import { randomSlugSuffix, slugify } from "../../shared/utils/slugify.js";
import type { CompaniesRepository } from "./companies.repository.js";
import type { Company } from "./companies.schema.js";

export interface CreateCompanyInput {
  name: string;
}

const MAX_SLUG_ATTEMPTS = 5;

export interface CompaniesService {
  createCompany(input: CreateCompanyInput): Promise<Company>;
  getCompanyById(id: string): Promise<Company>;
  getCompanyBySlug(slug: string): Promise<Company>;
}

export function createCompaniesService(repository: CompaniesRepository): CompaniesService {
  async function generateUniqueSlug(name: string): Promise<string> {
    const baseSlug = slugify(name);

    if (!(await repository.findBySlug(baseSlug))) {
      return baseSlug;
    }

    for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
      const candidate = `${baseSlug}-${randomSlugSuffix()}`;
      if (!(await repository.findBySlug(candidate))) {
        return candidate;
      }
    }

    throw new ConflictError(
      "Não foi possível gerar uma URL única para esta empresa. Tente um nome diferente.",
    );
  }

  return {
    async createCompany(input) {
      const slug = await generateUniqueSlug(input.name);

      return repository.create({
        name: input.name,
        slug,
      });
    },

    async getCompanyById(id) {
      const company = await repository.findById(id);
      if (!company) {
        throw new NotFoundError("Empresa não encontrada.");
      }
      return company;
    },

    async getCompanyBySlug(slug) {
      const company = await repository.findBySlug(slug);
      if (!company) {
        throw new NotFoundError("Empresa não encontrada.");
      }
      return company;
    },
  };
}
