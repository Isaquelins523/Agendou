import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../errors/app-error.js";

/**
 * Handler global de erros. Mantém os controllers livres de try/catch
 * repetitivo: eles só lançam AppError (ou deixam a exceção subir) e aqui a
 * gente traduz para uma resposta HTTP consistente.
 */
export function errorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof AppError) {
    reply.status(error.statusCode).send({
      error: error.code,
      message: error.message,
    });
    return;
  }

  // Erro de validação de schema (Fastify/TypeBox) — já vem com statusCode 400.
  if (error.validation) {
    reply.status(400).send({
      error: "VALIDATION_ERROR",
      message: error.message,
    });
    return;
  }

  request.log.error(error);
  reply.status(500).send({
    error: "INTERNAL_SERVER_ERROR",
    message: "Algo deu errado. Já fomos notificados.",
  });
}
