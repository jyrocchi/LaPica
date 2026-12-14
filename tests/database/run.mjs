import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { postgis } from '@electric-sql/pglite-postgis';

const db = await PGlite.create({ extensions: { postgis, unaccent } });
async function run(path) {
  try {
    await db.exec(await readFile(new URL(path, import.meta.url), 'utf8'));
    console.log(`OK ${path}`);
  } catch (error) {
    throw new Error(`${path}: ${error.message}\n${error.detail || ''}\n${error.where || ''}${error.position ? ` · posición ${error.position}` : ''}`);
  }
}
try {
  await run('./supabase-fixtures.sql');
  const directory = '../../supabase/migrations/';
  for (const migration of (await readdir(new URL(directory, import.meta.url))).sort()) {
    await run(directory + migration);
  }
  await run('../../supabase/seed.sql');
  await run('../../supabase/tests/rls.sql');
} finally {
  await db.close();
}
