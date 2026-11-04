import { sqliteTable, text, integer, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

export function defineAuthSchema({ table, text, date, bool, number, uniqueIndex, index }) {
  const user = table('auth_user', {
    id: text('id').primaryKey(), name: text('name').notNull(), email: text('email').notNull().unique(),
    emailVerified: bool('email_verified').notNull(), image: text('image'),
    createdAt: date('created_at').notNull(), updatedAt: date('updated_at').notNull(),
  });
  const session = table('auth_session', {
    id: text('id').primaryKey(), token: text('token').notNull().unique(),
    expiresAt: date('expires_at').notNull(), createdAt: date('created_at').notNull(), updatedAt: date('updated_at').notNull(),
    ipAddress: text('ip_address'), userAgent: text('user_agent'),
    userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  }, t => [index('auth_session_user_idx').on(t.userId)]);
  const account = table('auth_account', {
    id: text('id').primaryKey(), accountId: text('account_id').notNull(), providerId: text('provider_id').notNull(),
    userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'), refreshToken: text('refresh_token'), idToken: text('id_token'),
    accessTokenExpiresAt: date('access_token_expires_at'), refreshTokenExpiresAt: date('refresh_token_expires_at'),
    scope: text('scope'), password: text('password'),
    createdAt: date('created_at').notNull(), updatedAt: date('updated_at').notNull(),
  }, t => [uniqueIndex('auth_account_provider_idx').on(t.providerId, t.accountId), index('auth_account_user_idx').on(t.userId)]);
  const verification = table('auth_verification', {
    id: text('id').primaryKey(), identifier: text('identifier').notNull(), value: text('value').notNull(),
    expiresAt: date('expires_at').notNull(), createdAt: date('created_at').notNull(), updatedAt: date('updated_at').notNull(),
  }, t => [index('auth_verification_identifier_idx').on(t.identifier)]);
  const rateLimit = table('auth_rate_limit', {
    id: text('id').primaryKey(), key: text('key').notNull().unique(),
    count: number('count').notNull(), lastRequest: number('last_request').notNull(),
  });
  return { user, session, account, verification, rateLimit };
}

export const { user, session, account, verification, rateLimit } = defineAuthSchema({
  table: sqliteTable, text, uniqueIndex, index,
  date: name => integer(name, { mode: 'timestamp_ms' }),
  bool: name => integer(name, { mode: 'boolean' }), number: integer,
});
