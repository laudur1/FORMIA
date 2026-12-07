import { bigint, jsonb, pgTable, text } from 'drizzle-orm/pg-core';

export const formLdvState = pgTable('form_ldv_state', {
  scope: text('scope').primaryKey(),
  revision: bigint('revision', { mode: 'number' }).notNull().default(1),
  data: jsonb('data').notNull(),
});
