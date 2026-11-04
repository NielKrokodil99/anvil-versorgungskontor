import { pgTable, text, timestamp, boolean, bigint, integer, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { defineAuthSchema } from '../db/auth-schema.mjs';

export const { user, session, account, verification, rateLimit } = defineAuthSchema({
  table: pgTable, text, index, uniqueIndex, bool: boolean,
  date: name => timestamp(name, { withTimezone: true, mode: 'date' }),
  number: name => name === 'last_request' ? bigint(name, { mode: 'number' }) : integer(name),
});
