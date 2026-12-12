// Crea/actualiza las tablas en la base de datos (Neon u otro Postgres).
// Uso: npm run db:setup   (lee DATABASE_URL de .env.local o del entorno)
import { readFileSync, existsSync } from 'node:fs';
import { Pool } from '@neondatabase/serverless';

for (const file of ['.env.local', '.env']) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (match && !process.env[match[1]] && match[2]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.error('✖ Falta DATABASE_URL. Pegala en .env.local y volvé a correr: npm run db:setup');
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
try {
  await pool.query(readFileSync('db/schema.sql', 'utf8'));
  const { rows } = await pool.query(
    "select table_name from information_schema.tables where table_schema = 'public' order by 1",
  );
  console.log('✔ Esquema aplicado. Tablas:', rows.map((r) => r.table_name).join(', '));
  if (process.argv.includes('--seed')) {
    await pool.query(readFileSync('db/seed.sql', 'utf8'));
    console.log('✔ Datos de ejemplo cargados (db/seed.sql).');
  }
} catch (error) {
  console.error('✖ No se pudo aplicar el esquema:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
