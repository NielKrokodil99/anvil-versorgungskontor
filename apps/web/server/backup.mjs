import Database from 'better-sqlite3';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
if (process.env.KONTOR_ENV_FILE) process.loadEnvFile(resolve(process.env.KONTOR_ENV_FILE));
if ((process.env.DATABASE_PROVIDER || 'sqlite') !== 'sqlite') throw new Error('Use pg_dump for PostgreSQL.');
const source = resolve(process.env.SQLITE_PATH || './data/kontor.sqlite');
if (!process.argv[2]) throw new Error('Provide a new backup filename.');
const destination = resolve(process.argv[2]);
if (source === destination || existsSync(destination)) throw new Error('Backup destination must be a new file.');
mkdirSync(dirname(destination), { recursive: true });
const db = new Database(source, { readonly: true, fileMustExist: true });
try {
  await db.backup(destination);
  const check = new Database(destination, { readonly: true });
  try { if (check.pragma('quick_check', { simple: true }) !== 'ok') throw new Error('Backup integrity check failed.'); }
  finally { check.close(); }
  console.log('SQLite backup completed and integrity checked.');
} finally { db.close(); }
