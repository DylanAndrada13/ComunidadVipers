import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

let client: NeonQueryFunction<false, false> | null = null;

export function databaseUrl(): string | undefined {
  // Vercel + Neon inyecta DATABASE_URL; se aceptan alias comunes por las dudas.
  return (
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.NEON_DATABASE_URL?.trim() ||
    undefined
  );
}

export function isDatabaseConfigured(): boolean {
  return Boolean(databaseUrl());
}

export function db(): NeonQueryFunction<false, false> {
  const url = databaseUrl();
  if (!url) throw new HttpError(503, 'La base de datos no está configurada (falta DATABASE_URL).');
  if (!client) client = neon(url);
  return client;
}

/** Consulta parametrizada: q('select * from x where id = $1', [id]) */
export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const rows = await db().query(text, params);
  return rows as T[];
}

export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
