/**
 * Erro de domínio/aplicação base. Toda regra de negócio que precisa comunicar
 * uma falha "esperada" (não um bug) deve lançar uma subclasse desta, nunca um
 * Error genérico. O errorHandler global do Fastify sabe traduzir isso em HTTP.
 */
export abstract class AppError extends Error {
  abstract readonly statusCode: number;
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends AppError {
  readonly statusCode = 404;
  readonly code = "NOT_FOUND";
}

export class ConflictError extends AppError {
  readonly statusCode = 409;
  readonly code = "CONFLICT";
}

export class BadRequestError extends AppError {
  readonly statusCode = 400;
  readonly code = "BAD_REQUEST";
}
