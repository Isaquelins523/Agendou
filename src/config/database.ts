import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { env } from "./env.js";
import * as schema from "../db/schema.js";

/**
 * Driver de conexão com o Postgres (Supabase).
 *
 * - `max: 5`: no plano free do Fly.io (256MB RAM) não faz sentido manter um pool
 *   grande de conexões abertas; 5 é suficiente para o volume de um MVP e evita
 *   estourar o limite de conexões do Supabase.
 * - `prepare: false`: obrigatório quando a DATABASE_URL aponta para o
 *   "Transaction Pooler" do Supabase (porta 6543/pgbouncer), que não suporta
 *   prepared statements. Se um dia migrarmos para conexão direta (porta 5432),
 *   isso pode ser reavaliado.
 */
const client = postgres(env.DATABASE_URL, {
  max: 5,
  idle_timeout: 20,
  prepare: false,
});

export const db = drizzle(client, { schema });

export type Database = typeof db;
