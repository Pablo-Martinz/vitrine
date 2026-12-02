import pg from 'pg';

const { Pool } = pg;

export const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 12,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    })
  : null;

pool?.on('error', error => {
  console.error('Erro inesperado no pool PostgreSQL:', error.message);
});

export function requireDatabase() {
  if (!pool) {
    const error = new Error('DATABASE_URL não configurada.');
    error.status = 503;
    throw error;
  }
  return pool;
}