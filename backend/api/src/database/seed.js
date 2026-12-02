import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool as database } from './pool.js';

if (!database) {
  console.error('Configure DATABASE_URL antes de carregar os dados iniciais.');
  process.exitCode = 1;
} else {
  try {
    const seedPath = fileURLToPath(new URL('./seed.sql', import.meta.url));
    await database.query(await readFile(seedPath, 'utf8'));
    console.log('Catálogo de demonstração carregado.');
  } catch (error) {
    console.error('Falha ao carregar o catálogo:', error.message);
    process.exitCode = 1;
  } finally {
    await database.end();
  }
}