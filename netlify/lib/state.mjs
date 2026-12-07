import { getDatabase } from '@netlify/database';
import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { formLdvState } from '../../db/schema.ts';

let database;

export function centralStore(scope) {
  database ??= drizzle({ client: getDatabase() });
  const key = eq(formLdvState.scope, scope);
  return {
    async getWithMetadata() {
      const [row] = await database.select({ data: formLdvState.data, etag: formLdvState.revision }).from(formLdvState).where(key);
      return row;
    },
    async setJSON(_key, data, options) {
      const query = options.onlyIfNew
        ? database.insert(formLdvState).values({ scope, data }).onConflictDoNothing()
        : database.update(formLdvState).set({ data, revision: sql`${formLdvState.revision} + 1` }).where(and(key, eq(formLdvState.revision, options.onlyIfMatch)));
      const rows = await query.returning({ scope: formLdvState.scope });
      return { modified: rows.length === 1 };
    },
  };
}
