import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '@shared/schema';
import { sql } from 'drizzle-orm';

let testDb: ReturnType<typeof drizzle> | null = null;
let testPool: Pool | null = null;

export async function setupTestDatabase() {
  if (testDb) return testDb;

  // Create in-memory mock database for testing
  testPool = new Pool({
    host: 'localhost',
    port: 5432,
    user: 'test',
    password: 'test',
    database: 'test_db_' + Date.now(), // Unique database per test run
    max: 5,
  });

  testDb = drizzle(testPool, { schema });
  return testDb;
}

export async function cleanupTestDatabase() {
  if (testPool) {
    await testPool.end();
    testPool = null;
    testDb = null;
  }
}

export async function clearAllTables(db: ReturnType<typeof drizzle>) {
  // Clear all tables in correct order to respect foreign key constraints
  await db.execute(sql`TRUNCATE TABLE training_completions CASCADE`);
  await db.execute(sql`TRUNCATE TABLE training_modules CASCADE`);
  await db.execute(sql`TRUNCATE TABLE compliance_reports CASCADE`);
  await db.execute(sql`TRUNCATE TABLE prompt_templates CASCADE`);
  await db.execute(sql`TRUNCATE TABLE alerts CASCADE`);
  await db.execute(sql`TRUNCATE TABLE ai_usage_logs CASCADE`);
  await db.execute(sql`TRUNCATE TABLE policies CASCADE`);
  await db.execute(sql`TRUNCATE TABLE invitations CASCADE`);
  await db.execute(sql`TRUNCATE TABLE verification_tokens CASCADE`);
  await db.execute(sql`TRUNCATE TABLE users CASCADE`);
  await db.execute(sql`TRUNCATE TABLE organizations CASCADE`);
}

export function getTestDb() {
  if (!testDb) {
    throw new Error('Test database not initialized. Call setupTestDatabase first.');
  }
  return testDb;
}