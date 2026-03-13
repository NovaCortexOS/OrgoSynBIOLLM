import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const { Pool } = pg;

// Startup diagnostic for Railway/production debugging
console.log('[DB] Checking database configuration...');
console.log('[DB] DATABASE_URL present?', !!process.env.DATABASE_URL);
console.log('[DB] NODE_ENV:', process.env.NODE_ENV);

if (!process.env.DATABASE_URL) {
  console.error('[DB] FATAL: DATABASE_URL environment variable is not set!');
  console.error('[DB] On Railway: Add PostgreSQL database and set DATABASE_URL in Variables');
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Mask the URL for logging (show host only)
const dbUrl = new URL(process.env.DATABASE_URL);
console.log('[DB] Connecting to:', dbUrl.host);

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 10000,
  idle_in_transaction_session_timeout: 15000,
  statement_timeout: 15000,
  max: 15,
  allowExitOnIdle: true,
});
export const db = drizzle(pool, { schema });

console.log(`[DB] Pool created: max=${pool.options.max} idleTimeout=10s stmtTimeout=15s`);

let poolHighWaterMark = 0;

setInterval(() => {
  const waiting = pool.waitingCount;
  const idle = pool.idleCount;
  const total = pool.totalCount;
  if (total > poolHighWaterMark) poolHighWaterMark = total;
  if (waiting > 0 || total >= pool.options.max! - 1) {
    console.warn(`[DB-POOL] total=${total}/${pool.options.max} idle=${idle} waiting=${waiting} hwm=${poolHighWaterMark}`);
  }
}, 15_000);

pool.on('error', (err) => {
  console.error('[DB-POOL] Idle client error:', err.message);
});

export function getPoolDiagnostics() {
  return {
    total: pool.totalCount,
    idle: pool.idleCount,
    waiting: pool.waitingCount,
    max: pool.options.max,
    highWaterMark: poolHighWaterMark,
  };
}
