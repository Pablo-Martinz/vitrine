import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool as database } from './pool.js';

if (!database) {
  console.error('Configure DATABASE_URL antes de executar as migrations.');
  process.exitCode = 1;
} else {
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(160) PRIMARY KEY,
        executed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const baseline = '001_initial_schema';
    const applied = await client.query('SELECT 1 FROM schema_migrations WHERE version = $1', [baseline]);
    if (!applied.rowCount) {
      const existingSchema = await client.query("SELECT to_regclass('public.usuarios') AS table_name");
      if (!existingSchema.rows[0].table_name) {
        const schemaPath = fileURLToPath(new URL('../../sql.sql', import.meta.url));
        await client.query(await readFile(schemaPath, 'utf8'));
      }
      await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', [baseline]);
    }
    await client.query('COMMIT');

    const migrations = [
      { version: '002_commerce_guards', file: './migrations/002_commerce_guards.sql' },
      { version: '003_password_recovery', file: './migrations/003_password_recovery.sql' },
      { version: '004_newsletter', file: './migrations/004_newsletter.sql' },
    ];
    for (const migration of migrations) {
      const applied = await client.query('SELECT 1 FROM schema_migrations WHERE version = $1', [migration.version]);
      if (applied.rowCount) continue;
      const migrationPath = fileURLToPath(new URL(migration.file, import.meta.url));
      await client.query('BEGIN');
      try {
        await client.query(await readFile(migrationPath, 'utf8'));
        await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', [migration.version]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
    console.log('Migrations aplicadas.');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Falha ao aplicar migrations:', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await database.end();
  }
}