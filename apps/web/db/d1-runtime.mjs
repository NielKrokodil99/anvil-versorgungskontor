import { drizzle } from 'drizzle-orm/d1';
import * as schema from './auth-schema.mjs';
import { createAuth } from '../lib/server/auth.mjs';
import { createApplication } from '../lib/server/application.mjs';

export function d1Store(db) {
  return {
    async initialize(payload) {
      await db.prepare('INSERT OR IGNORE INTO kontor_state(id,revision,payload) VALUES (?,0,?)').bind('kontor', payload).run();
    },
    read: () => db.prepare('SELECT revision,payload FROM kontor_state WHERE id=?').bind('kontor').first(),
    async compareAndSwap(revision, payload) {
      const result = await db.prepare('UPDATE kontor_state SET payload=?,revision=revision+1 WHERE id=? AND revision=?').bind(payload, 'kontor', revision).run();
      return result.meta.changes === 1;
    },
  };
}
export function createWorkerApplication(env, { fetcher = fetch } = {}) {
  // Bindings and authentication instances are request-scoped, never globally cached.
  let auth;
  return createApplication({ env, fetcher, store: d1Store(env.DB), getAuth: () => auth ??= createAuth(env, drizzle(env.DB), schema, 'sqlite', false, ['cf-connecting-ip']) });
}
