import { sql } from 'drizzle-orm';
import { pgTable, timestamp, varchar, text, jsonb, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Employee Activity Log - tracks all actions performed by team members
// SCHEMA ANGEPASST AN BESTEHENDE DATABASE STRUKTUR + MULTI-LANGUAGE SEARCH
export const employeeActivities = pgTable("employee_activities", {
  id: varchar("id").primaryKey(), // varchar wie in bestehender Database
  employeeId: varchar("employee_id").notNull(), // REAL: employee_id statt employee_account_id
  companyId: uuid("company_id"), // Optional company ID
  activityType: varchar("activity_type").notNull(), // REAL: activity_type statt action
  activityDescription: text("activity_description"), // REAL: activity_description statt description
  metadata: jsonb("metadata"), // Additional structured data
  createdAt: timestamp("created_at"), // Existing timestamp field
  
  // ✅ DEVICE & SECURITY TRACKING - Enhanced Audit Trail
  ipAddress: varchar("ip_address", { length: 45 }), // IPv4/IPv6 address support
  userAgent: text("user_agent"), // Complete browser/device user agent string
  deviceFingerprint: varchar("device_fingerprint", { length: 100 }), // Generated device identifier
  deviceInfo: jsonb("device_info"), // Screen resolution, timezone, platform, etc.
  
  // MULTI-LANGUAGE SEARCH COLUMNS
  activityLanguage: text("activity_language"), // Language tracking (de/en/it)
  tsvDe: text("tsv_de"), // German full-text search vector  
  tsvEn: text("tsv_en"), // English full-text search vector
  tsvIt: text("tsv_it"), // Italian full-text search vector
});

export const insertEmployeeActivitySchema = createInsertSchema(employeeActivities);
export type InsertEmployeeActivity = z.infer<typeof insertEmployeeActivitySchema>;
export type EmployeeActivity = typeof employeeActivities.$inferSelect;