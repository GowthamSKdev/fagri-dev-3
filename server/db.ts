import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from "@shared/schema";
import 'dotenv/config';

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  max: process.env.NODE_ENV === 'production' ? 8 : 20,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('🔴 Unexpected database pool error (non-fatal):', err);
});

// ✅ RETRY WRAPPER with exponential backoff for DB operations
export async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 1000
): Promise<T> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      
      // Check if error is retryable (connection errors)
      const isRetryable = 
        error instanceof Error && (
          error.message.includes('terminating connection') ||
          error.message.includes('connection') ||
          error.message.includes('ECONNREFUSED') ||
          error.message.includes('ETIMEDOUT')
        );
      
      if (!isRetryable || attempt === maxRetries) {
        console.error(`❌ DB Operation failed after ${attempt + 1} attempts:`, error);
        throw error;
      }
      
      // Exponential backoff: 1s, 2s, 4s
      const delayMs = baseDelayMs * Math.pow(2, attempt);
      console.warn(`⚠️ DB Connection error (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${delayMs}ms...`);
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  
  throw lastError || new Error('Operation failed');
}

export const db = drizzle({ client: pool, schema });

export async function verifyConnection(maxRetries: number = 3): Promise<boolean> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const client = await pool.connect();
      await client.query('SELECT 1');
      client.release();
      console.log('✅ Database connection verified');
      return true;
    } catch (error) {
      const delayMs = 1000 * Math.pow(2, attempt);
      console.warn(`⚠️ Database connection failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${delayMs}ms...`);
      
      if (attempt === maxRetries) {
        console.error('❌ Database connection failed after all retries:', error);
        return false;
      }
      
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  return false;
}