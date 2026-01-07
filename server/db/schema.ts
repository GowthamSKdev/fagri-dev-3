import { sql, relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  boolean,
  integer,
  decimal,
  uuid,
  serial,
  date,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ============================================
// DATABASE SCHEMA DEFINITIONS - Server Only
// All pgTable definitions moved from shared/schema.ts for clean architecture
// ============================================

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table for employee authentication
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").notNull(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  passwordHash: varchar("password_hash"), // For local authentication
  role: varchar("role").notNull().default('team'), // 'owner', 'admin', 'team', 'certification', 'company_owner', 'employee'
  digitalFingerprintId: varchar("digital_fingerprint_id").unique(), // Format: FAGRI-DF-2025-08-A7B9C2F1
  isActive: boolean("is_active").notNull().default(false),
  activationCode: varchar("activation_code"), // Email activation code
  
  // 2FA FIELDS (Google Authenticator TOTP)
  twoFactorSecret: varchar("two_factor_secret", { length: 64 }), // Base32 encoded secret for TOTP
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  twoFactorBackupCodes: text("two_factor_backup_codes"), // JSON array of backup codes
  twoFactorSetupCompleted: boolean("two_factor_setup_completed").notNull().default(false),
  twoFactorLastUsed: timestamp("two_factor_last_used"),
  
  // EMPLOYEE MANAGEMENT FIELDS
  phoneNumber: varchar("phone_number", { length: 20 }), // Telefon Nummer
  codiceFiscale: varchar("codice_fiscale", { length: 16 }), // Italian Tax Code
  assignedRegion: varchar("assigned_region", { length: 100 }), // Arbeitsregion
  teamLeaderId: varchar("team_leader_id"), // Reference to team leader (for hierarchical management)
  department: varchar("department", { length: 100 }), // Abteilung/Department
  invitedByAdminId: varchar("invited_by_admin_id"), // Who invited this employee - reference added later
  invitationSentAt: timestamp("invitation_sent_at"), // When invitation was sent
  activatedAt: timestamp("activated_at"), // When employee activated account
  lastLoginAt: timestamp("last_login_at"), // Last login tracking
  
  // COMPANY OWNER MANAGEMENT (NEW - Company Owner Account linking)
  companyId: uuid("company_id"), // Foreign key to companies.id for company_owner role - reference will be added later
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // SECURITY: Case-insensitive unique constraint on email to prevent duplicate accounts
  emailUniqueIndex: uniqueIndex("users_email_unique_idx").on(sql`LOWER(${table.email})`),
}));

// Companies table with complete registration fields
export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Company Representative (Firmenvertreter)
  representativeFirstName: varchar("representative_first_name", { length: 255 }).notNull(),
  representativeLastName: varchar("representative_last_name", { length: 255 }).notNull(),
  representativeCodiceFiscale: varchar("representative_codice_fiscale", { length: 50 }).notNull(),
  representativeEmail: varchar("representative_email", { length: 255 }).notNull(),
  representativePhoneNumber: varchar("representative_phone_number", { length: 50 }).notNull(),
  
  // Legal Representative Personal Data (Dati Personali del Rappresentante Legale)
  representativeBirthDate: date("representative_birth_date"),
  representativeBirthPlace: varchar("representative_birth_place", { length: 100 }),
  representativeBirthProvince: varchar("representative_birth_province", { length: 2 }),
  representativeNationality: varchar("representative_nationality", { length: 100 }).default('italiana'),
  
  // Company Information (Anagrafica Azienda) - EXACT mapping to My Companies screen
  companyName: varchar("company_name", { length: 255 }).notNull(),
  legalForm: varchar("legal_form", { length: 100 }).notNull(),
  street: varchar("street", { length: 255 }).notNull(),
  streetNumber: varchar("street_number", { length: 50 }).notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  postalCode: varchar("postal_code", { length: 20 }).notNull(),
  province: varchar("province", { length: 50 }).notNull(),
  country: varchar("country", { length: 50 }).notNull(),
  partitaIva: varchar("partita_iva", { length: 50 }).notNull().unique(),
  legalRepresentativeName: varchar("legal_representative_name", { length: 255 }).notNull(),
  companyPhone: varchar("company_phone", { length: 50 }).notNull(),
  companyEmail: varchar("company_email", { length: 255 }).notNull(),
  pec: varchar("pec", { length: 255 }).notNull(),
  

  
  // Bank Information (Coordinate Bancarie) - EXACT form fields
  bank: varchar("bank", { length: 255 }).notNull(), // Nome Banca (bank name)
  iban: varchar("iban", { length: 50 }).notNull(),
  bicSwift: varchar("bic_swift", { length: 50 }).notNull(),
  bankCity: varchar("bank_city", { length: 100 }).notNull(), // Città Banca
  
  // System fields - Company Status Workflow  
  status: varchar("status", { length: 50 }).default("inactive"), // inactive, pending_payment, active, blockchain_certified, blocked
  isVerified: boolean("is_verified").default(false),
  voucherCode: varchar("voucher_code", { length: 100 }),
  blockchainHash: varchar("blockchain_hash", { length: 255 }),
  verifiedBy: varchar("verified_by"), // ALPHAG8 ID of verifying employee
  verifiedAt: timestamp("verified_at"),
  
  // Setup Progress Tracking
  setupProgress: integer("setup_progress").default(0), // 0-100, tracks completion
  setupStep: varchar("setup_step", { length: 50 }).default("registration"), // registration, assets, mitigation, blockchain
  unifiedCertificate: jsonb("unified_certificate"), // Combined KYC + Asset certificate data
  assetsSummary: jsonb("assets_summary"), // Quick access asset counts and totals
  assetsLocked: boolean("assets_locked").default(false), // Lock all data after mitigation completion
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  createdBy: varchar("created_by"), // Reference to users.id - relation will be added later
});

// Tasks table for professional task management
export const tasks = pgTable("tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  type: varchar("type", { length: 50 }).notNull().default('general'), // 'document_upload', 'report', 'review', 'meeting', 'general'
  priority: varchar("priority", { length: 20 }).notNull().default('medium'), // 'low', 'medium', 'high', 'urgent'
  status: varchar("status", { length: 20 }).notNull().default('pending'), // 'pending', 'in_progress', 'completed', 'cancelled'
  dueDate: timestamp("due_date"),
  dueDateAllDay: boolean("due_date_all_day").default(true),
  startDate: timestamp("start_date"),
  estimatedHours: decimal("estimated_hours", { precision: 5, scale: 2 }),
  actualHours: decimal("actual_hours", { precision: 5, scale: 2 }),
  
  // Project/Company associations
  projectId: uuid("project_id").references(() => projects.id),
  companyId: uuid("company_id").references(() => companies.id),
  
  // Assignment and ownership
  assignedToUserId: varchar("assigned_to_user_id").references(() => users.id),
  createdByUserId: varchar("created_by_user_id").references(() => users.id).notNull(),
  
  // Task completion tracking
  completedAt: timestamp("completed_at"),
  completedByUserId: varchar("completed_by_user_id").references(() => users.id),
  
  // System fields
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// CO2 Projects table
export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  type: varchar("type", { length: 50 }).notNull(), // 'carbon_farming', 'renewable_energy'
  companyId: uuid("company_id").references(() => companies.id).notNull(),
  assetIds: jsonb("asset_ids"), // Array of asset IDs involved in the project
  status: varchar("status", { length: 50 }).notNull().default('draft'), // 'draft', 'in_progress', 'completed', 'certified'
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  estimatedCO2Capture: decimal("estimated_co2_capture", { precision: 12, scale: 2 }),
  actualCO2Capture: decimal("actual_co2_capture", { precision: 12, scale: 2 }),
  certificationStatus: varchar("certification_status", { length: 50 }).default('pending'), // 'pending', 'in_review', 'approved', 'rejected'
  methodology: text("methodology"),
  documents: jsonb("documents"),
  createdBy: varchar("created_by").references(() => users.id),
  assignedTo: varchar("assigned_to").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Company assets - Company Assets (land, buildings, vehicles) - English schema matching DB
export const companyAssets = pgTable("company_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").references(() => companies.id).notNull(),
  type: varchar("type", { length: 50 }).notNull(), // 'terreni', 'fabbricati', 'mezziDiProduzione'
  name: varchar("name", { length: 255 }),
  description: text("description"),
  address: text("address"),
  city: varchar("city", { length: 255 }),
  province: varchar("province", { length: 255 }),
  postalCode: varchar("postal_code", { length: 20 }),
  coordinates: varchar("coordinates", { length: 255 }),
  area: decimal("area", { precision: 12, scale: 4 }),
  registryNumber: varchar("registry_number", { length: 100 }),
  documents: jsonb("documents"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  isLocked: boolean("is_locked").default(false),
  gpsCoordinates: jsonb("gps_coordinates"),
  gpsMapImageUrl: varchar("gps_map_image_url", { length: 500 })
});

// TODO: Add remaining pgTable definitions incrementally for safety
// Next candidates: renewableEnergyProjects, corporateCertificates