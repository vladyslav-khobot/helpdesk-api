import process from 'node:process';
import { runner } from 'node-pg-migrate';
import pg from 'pg';

export default async function setup() {
  const databaseURL = process.env.DATABASE_URL;
  if (!databaseURL) {
    throw new Error('DATABASE_URL is not set. Create .env.test (see .env.test.example).');
  }

  // Tests delete all rows before each test. Refuse to touch anything but a test database.
  const url = new URL(databaseURL);
  const databaseName = url.pathname.slice(1);
  if (!databaseName.endsWith('_test')) {
    throw new Error(`Refusing to run tests against "${databaseName}": the database name must end with _test.`);
  }

  // Create the test database if it does not exist yet.
  // CREATE DATABASE cannot run inside the database it creates, so connect to the default "postgres" one.
  const adminURL = new URL(databaseURL);
  adminURL.pathname = '/postgres';
  const admin = new pg.Client({ connectionString: adminURL.toString() });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${databaseName}"`);
  } catch (error) {
    // 42P04 duplicate_database: it already exists, that is fine
    if ((error as { code?: string }).code !== '42P04') throw error;
  } finally {
    await admin.end();
  }

  // Apply the same migrations as in development: the test schema can never drift from the real one.
  await runner({
    databaseUrl: databaseURL,
    dir: 'db/migrations',
    direction: 'up',
    migrationsTable: 'pgmigrations',
    log: () => {},
  });
}
