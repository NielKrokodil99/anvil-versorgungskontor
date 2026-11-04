import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle as sqliteDrizzle } from 'drizzle-orm/better-sqlite3';
import { drizzle as pgDrizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as sqliteSchema from '../db/auth-schema.mjs';
import * as postgresSchema from './postgres-schema.mjs';
import { createAuth } from '../lib/server/auth.mjs';
import { createApplication } from '../lib/server/application.mjs';
import { validateDeployment } from '../lib/server/config.mjs';

function migrations(directory) {
  return readdirSync(directory).filter(file => /^\d.*\.sql$/.test(file)).sort().map(name => ({ name, sql: readFileSync(new URL(name, directory), 'utf8') }));
}

export async function createNodeRuntime(env, { fetcher = fetch } = {}) {
  validateDeployment(env);
  const provider = env.DATABASE_PROVIDER || 'sqlite';
  let database, store, close, migrate, schema;
  if (provider === 'sqlite') {
    const filename = env.SQLITE_PATH || './data/kontor.sqlite';
    if (filename !== ':memory:') mkdirSync(dirname(resolve(filename)), { recursive: true });
    const db = new Database(filename);
    db.pragma('journal_mode = WAL'); db.pragma('foreign_keys = ON'); db.pragma('busy_timeout = 5000');
    database = sqliteDrizzle(db); schema = sqliteSchema;
    close = () => db.close();
    migrate = () => {
      db.exec('CREATE TABLE IF NOT EXISTS app_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
      for (const migration of migrations(new URL('../drizzle/', import.meta.url))) {
        db.transaction(() => {
          if (db.prepare('SELECT name FROM app_migrations WHERE name=?').get(migration.name)) return;
          db.exec(migration.sql);
          db.prepare('INSERT INTO app_migrations VALUES (?,?)').run(migration.name, new Date().toISOString());
        })();
      }
    };
    store = {
      async initialize(payload) { db.prepare('INSERT OR IGNORE INTO kontor_state(id,revision,payload) VALUES (?,0,?)').run('kontor', payload); },
      async read() { return db.prepare('SELECT revision,payload FROM kontor_state WHERE id=?').get('kontor'); },
      async compareAndSwap(revision, payload) { return db.prepare('UPDATE kontor_state SET payload=?,revision=revision+1 WHERE id=? AND revision=?').run(payload, 'kontor', revision).changes === 1; },
    };
  } else if (provider === 'postgres') {
    if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required for PostgreSQL.');
    const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 5 });
    database = pgDrizzle(pool); schema = postgresSchema; close = () => pool.end();
    migrate = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(719042600)');
        await client.query('CREATE TABLE IF NOT EXISTS app_migrations(name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL)');
        for (const migration of migrations(new URL('./migrations/postgres/', import.meta.url))) {
          if ((await client.query('SELECT name FROM app_migrations WHERE name=$1', [migration.name])).rowCount) continue;
          await client.query(migration.sql);
          await client.query('INSERT INTO app_migrations VALUES ($1,$2)', [migration.name, new Date()]);
        }
        await client.query('COMMIT');
      } catch (error) { await client.query('ROLLBACK'); throw error; }
      finally { client.release(); }
    };
    store = {
      async initialize(payload) { await pool.query('INSERT INTO kontor_state(id,revision,payload) VALUES ($1,0,$2) ON CONFLICT(id) DO NOTHING', ['kontor', payload]); },
      async read() { return (await pool.query('SELECT revision,payload FROM kontor_state WHERE id=$1', ['kontor'])).rows[0]; },
      async compareAndSwap(revision, payload) { return (await pool.query('UPDATE kontor_state SET payload=$1,revision=revision+1 WHERE id=$2 AND revision=$3', [payload, 'kontor', revision])).rowCount === 1; },
    };
  } else throw new Error('DATABASE_PROVIDER must be sqlite or postgres.');
  // Better Auth uses async transaction callbacks. better-sqlite3 transactions
  // are synchronous, so use the adapter's sequential fallback for SQLite.
  // PostgreSQL supports the async callback; migration transactions above remain.
  const auth = createAuth(env, database, schema, provider === 'postgres' ? 'pg' : 'sqlite', provider === 'postgres');
  const handler = createApplication({ env, store, getAuth: () => auth, fetcher });
  return { handler, auth, store, migrate, close, database, schema };
}
