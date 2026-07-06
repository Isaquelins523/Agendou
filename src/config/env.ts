import "dotenv/config";
import envSchema from "env-schema";
import { Type, type Static } from "typebox";

const schema = Type.Object({
  NODE_ENV: Type.Union(
    [Type.Literal("development"), Type.Literal("test"), Type.Literal("production")],
    { default: "development" },
  ),
  PORT: Type.Number({ default: 3333 }),
  HOST: Type.String({ default: "0.0.0.0" }),
  LOG_LEVEL: Type.String({ default: "info" }),
  DATABASE_URL: Type.String(),
});

type Env = Static<typeof schema>;

/**
 * Valida e carrega as variáveis de ambiente uma única vez, no boot da aplicação.
 * Se algo obrigatório faltar (ex: DATABASE_URL), o processo falha imediatamente
 * em vez de quebrar de forma obscura em uma request no meio da madrugada.
 */
export const env: Env = envSchema<Env>({
  schema,
  dotenv: false, // já carregado acima via "dotenv/config"
});
