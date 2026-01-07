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
  pgEnum,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Import activity schema
export * from "./activitySchema";

// ============================================
// ENUMS - Input Mode Type Safety
// ============================================

// ParcelInput Mode Enum for type safety
export const parcelInputModeEnum = pgEnum('parcel_input_mode', ['excel', 'per_tree', 'monoculture']);

// Project Type Enum for contract templates
export const projectTypeEnum = pgEnum('project_type', ['renewable_energy', 'carbon_farming']);

// Representative Gender Enum for formal address (Herr/Frau, Sig./Sig.ra)
export const representativeGenderEnum = pgEnum('representative_gender', ['male', 'female']);

// Plant Count Status Enum - Tracks how plant_count was determined
export const plantCountStatusEnum = pgEnum('plant_count_status', ['auto_calculated', 'user_confirmed', 'user_overridden']);

// Plant Count Source Enum - Tracks calculation method
export const plantCountSourceEnum = pgEnum('plant_count_source', ['standard_density', 'user_specified', 'spacing_derived']);

// Italian Regions Enum - For regional project assignment
export const italianRegionEnum = pgEnum('italian_region', [
  'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna',
  'Friuli-Venezia Giulia', 'Lazio', 'Liguria', 'Lombardia', 'Marche',
  'Molise', 'Piemonte', 'Puglia', 'Sardegna', 'Sicilia', 'Toscana',
  'Trentino-Alto Adige', 'Umbria', "Valle d'Aosta", 'Veneto'
]);

// Inspector Specialization Enum - What types of projects an inspector can handle
export const inspectorSpecializationEnum = pgEnum('inspector_specialization', [
  'renewable_energy', 'carbon_farming', 'both'
]);

// Assignment Status Enum - Tracks project assignment lifecycle
export const assignmentStatusEnum = pgEnum('assignment_status', [
  'unassigned', 'assigned', 'in_progress', 'completed', 'cancelled'
]);

// Farming Method Enum - For Carbon Farming DAF contract selection
export const farmingMethodEnum = pgEnum('farming_method', ['conventional', 'organic']);

// ============================================
// EX-ANTE/EX-POST SYSTEM - Multi-Year CO2 Planning & Verification
// ============================================

// Ex-Ante Projections - Future CO2 Absorption Predictions
export const exAnteProjections = pgTable("ex_ante_projections", {
  id: uuid("id").primaryKey().defaultRandom(),
  carbonFarmingProjectId: uuid("carbon_farming_project_id").notNull().references(() => carbonFarmingProjects.id),
  
  // Planning year and horizon
  projectionYear: integer("projection_year").notNull(), // 2025, 2026, etc.
  planningHorizon: integer("planning_horizon").notNull(), // How many years ahead (1-5)
  
  // Projected parcel data
  parcelNumber: varchar("parcel_number", { length: 100 }).notNull(),
  cropType: varchar("crop_type", { length: 50 }).notNull(),
  cropCategory: varchar("crop_category", { length: 50 }).notNull(),
  plannedSurfaceHa: decimal("planned_surface_ha", { precision: 10, scale: 4 }).notNull(),
  
  // CO2 predictions with market optimization
  predictedCO2Absorption: decimal("predicted_co2_absorption", { precision: 10, scale: 4 }).notNull(),
  climateAdjustmentFactor: decimal("climate_adjustment_factor", { precision: 3, scale: 2 }).default('1.0'), // Weather adjustments
  marketOptimizationFactor: decimal("market_optimization_factor", { precision: 3, scale: 2 }).default('1.0'), // Price-based crop selection
  
  // Planning metadata
  predictionConfidence: integer("prediction_confidence").default(85), // 0-100 confidence level
  basedOnHistoricalData: boolean("based_on_historical_data").default(false),
  planningAlgorithm: varchar("planning_algorithm", { length: 50 }).default('FAGRI_PREDICTIVE_v1.0'),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  createdByDigitalFingerprint: varchar("created_by_digital_fingerprint", { length: 50 }).notNull(),
});

// Ex-Post Reality Tracking - Historical CO2 Absorption Verification
export const exPostReality = pgTable("ex_post_reality", {
  id: uuid("id").primaryKey().defaultRandom(),
  carbonFarmingProjectId: uuid("carbon_farming_project_id").notNull().references(() => carbonFarmingProjects.id),
  exAnteProjectionId: uuid("ex_ante_projection_id").references(() => exAnteProjections.id), // Link to original prediction
  
  // Reality tracking
  actualYear: integer("actual_year").notNull(), // 2024, 2025, etc.
  parcelNumber: varchar("parcel_number", { length: 100 }).notNull(),
  actualCropType: varchar("actual_crop_type", { length: 50 }).notNull(),
  actualCropCategory: varchar("actual_crop_category", { length: 50 }).notNull(),
  actualSurfaceHa: decimal("actual_surface_ha", { precision: 10, scale: 4 }).notNull(),
  
  // Verified CO2 data
  actualCO2Absorption: decimal("actual_co2_absorption", { precision: 10, scale: 4 }).notNull(),
  certificationStatus: varchar("certification_status", { length: 50 }).default('pending'), // 'pending', 'verified', 'certified'
  
  // Variance analysis against predictions
  predictionVariancePercent: decimal("prediction_variance_percent", { precision: 5, scale: 2 }), // +/- percentage difference
  varianceReasonCode: varchar("variance_reason_code", { length: 50 }), // 'weather', 'market', 'pest_disease', 'farmer_decision'
  varianceExplanation: text("variance_explanation"),
  
  // Source tracking
  sourceType: varchar("source_type", { length: 50 }).notNull().default('excel_import'), // 'excel_import', 'manual_entry', 'sensor_data'
  sourceFileName: varchar("source_file_name", { length: 255 }),
  importBatchId: varchar("import_batch_id", { length: 100 }),
  
  // Verification metadata
  verifiedBy: varchar("verified_by", { length: 100 }),
  verifiedAt: timestamp("verified_at"),
  auditTrail: jsonb("audit_trail"), // Detailed audit information
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  recordedByDigitalFingerprint: varchar("recorded_by_digital_fingerprint", { length: 50 }).notNull(),
});

// EUFD2025-001 - CO2 Renewable Energy Projects Table
export const renewableEnergyProjects = pgTable("renewable_energy_projects", {
  // Primary project identification - EUFD2025-001 compliant
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: varchar("project_id", { length: 50 }).notNull().unique(), // Format: RE-YYYY-XXXXXXXX (Codice Identificativo Progetto)
  projectName: varchar("project_name", { length: 255 }), // ✅ USER-FRIENDLY PROJECT TITLE (like Carbon Farming)
  
  // Company relationship
  companyId: uuid("company_id").notNull().references(() => companies.id),
  
  // Tipologia Impianto - Plant Type (EUFD2025-001 Section 2.2.3)
  plantType: varchar("plant_type", { length: 50 }).notNull(), // 'eolico', 'solare_fotovoltaico', 'idroelettrico', 'biomasse', 'geotermico', 'marino', 'idrogeno'
  
  // Sito dell'impianto - Plant Location
  siteLocation: text("site_location").notNull(),
  siteLatitude: decimal("site_latitude", { precision: 10, scale: 8 }),
  siteLongitude: decimal("site_longitude", { precision: 11, scale: 8 }),
  siteProvince: varchar("site_province", { length: 10 }),
  siteRegion: varchar("site_region", { length: 50 }),
  
  // Data di immissione in rete - Grid Connection Date
  gridConnectionDate: date("grid_connection_date").notNull(),
  
  // Potenza impianto espressa in KW - Plant Power in KW (min 5 KWp validation)
  plantPowerKw: integer("plant_power_kw").notNull(), // Must be >= 5
  
  // Durata del Progetto - Project Duration (min 5 years validation)
  projectDurationYears: integer("project_duration_years").notNull(), // Must be >= 5
  
  // Project Status according to EUFD2025-001 workflow
  status: varchar("status", { length: 50 }).notNull().default('draft'), // 'draft', 'submitted', 'under_review', 'approved', 'active', 'completed', 'rejected'
  
  // UNI EN ISO 14064-1 compliance tracking
  iso14064ComplianceData: jsonb("iso14064_compliance_data"), // Structured data for ISO compliance
  
  // Blockchain traceability (tracciabilità e trasparenza)
  blockchainTxHash: varchar("blockchain_tx_hash", { length: 66 }), // Ethereum transaction hash
  blockchainBlockNumber: integer("blockchain_block_number"),
  blockchainTimestamp: timestamp("blockchain_timestamp"),
  
  // Document references for transparency
  technicalDocumentationPath: varchar("technical_documentation_path", { length: 500 }),
  environmentalAssessmentPath: varchar("environmental_assessment_path", { length: 500 }),
  gridConnectionCertificatePath: varchar("grid_connection_certificate_path", { length: 500 }),
  
  // EUFD2025-001 metadata
  eufdComplianceVersion: varchar("eufd_compliance_version", { length: 20 }).notNull().default('EUFD2025-001'),
  
  // Digital fingerprint for audit trail
  createdByDigitalFingerprint: varchar("created_by_digital_fingerprint", { length: 50 }).notNull(), // FAGRI-DF-YYYY-MM-XXXXXXXX
  
  // ============================================
  // EUFD2025-001 DOCUMENTATION REQUIREMENTS
  // ============================================
  
  // Autorisazione Documentation (EUFD2025-001 Section 4.1)
  autorisazioneStatus: varchar("autorisazione_status", { length: 50 }).default('pending'), // 'pending', 'submitted', 'approved', 'rejected'
  autorisazioneSubmittedAt: timestamp("autorisazione_submitted_at"),
  autorisazioneApprovedAt: timestamp("autorisazione_approved_at"),
  autorisazioneDocumentPath: varchar("autorisazione_document_path", { length: 500 }),
  autorisazioneReferenceNumber: varchar("autorisazione_reference_number", { length: 100 }),
  
  // Kollaudation (Final Technical Validation) - EUFD2025-001 Section 7.3
  kollaudationStatus: varchar("kollaudation_status", { length: 50 }).default('pending'), // 'pending', 'in_progress', 'completed', 'failed'
  kollaudationScheduledDate: date("kollaudation_scheduled_date"),
  kollaudationCompletedDate: date("kollaudation_completed_date"),
  kollaudationCertificatePath: varchar("kollaudation_certificate_path", { length: 500 }),
  kollaudationInspectorName: varchar("kollaudation_inspector_name", { length: 100 }),
  kollaudationReportPath: varchar("kollaudation_report_path", { length: 500 }),
  
  // Ex-Post Data Requirements (5 Years) - EUFD2025-001 Section 9.2
  exPostDataRequired: boolean("ex_post_data_required").default(true),
  
  // Payment tracking fields for admin management
  receiptUploaded: boolean("receipt_uploaded").notNull().default(false),
  receiptFileName: varchar("receipt_file_name", { length: 255 }),
  receiptStorageKey: varchar("receipt_storage_key", { length: 500 }), // Object storage path for Suolo e Salute receipt
  receiptUploadedAt: timestamp("receipt_uploaded_at"),
  receiptUploadedBy: varchar("receipt_uploaded_by", { length: 100 }), // User email who uploaded
  
  paymentConfirmed: boolean("payment_confirmed").notNull().default(false),
  paymentConfirmedAt: timestamp("payment_confirmed_at"),
  paymentConfirmedBy: varchar("payment_confirmed_by", { length: 50 }), // Digital fingerprint of admin
  
  // Contract workflow tracking
  contractStatus: varchar("contract_status", { length: 50 }).default('pending'), // 'pending', 'partially_signed', 'all_signed'
  paymentStatus: varchar("payment_status", { length: 50 }).default('pending'), // 'pending', 'awaiting', 'received'  
  certificateType: varchar("certificate_type", { length: 20 }).default('draft'), // 'draft', 'final'
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  submittedAt: timestamp("submitted_at"),
  approvedAt: timestamp("approved_at"),
  
  // COMPLIANCE CRITICAL: Certificate issuance timestamp (set once when certificate becomes final)
  certificateIssuedAt: timestamp("certificate_issued_at"), // Fixed timestamp for forensic consistency
});

// Zod schemas for validation (only basic fields for now - new fields will be added later)
export const insertRenewableEnergyProjectSchema = createInsertSchema(renewableEnergyProjects, {
  plantPowerKw: z.coerce.number().int().min(5, "Potenza minima richiesta: 5 KWp"),
  projectDurationYears: z.coerce.number().int().min(5, "Durata minima progetto: 5 anni").max(30, "ERRORE: Durata massima secondo EUFD2025-001: 30 anni"),
  plantType: z.enum(['eolico', 'solare_fotovoltaico', 'idroelettrico', 'biomasse', 'geotermico', 'marino', 'idrogeno']),
  status: z.enum(['draft', 'submitted', 'under_review', 'approved', 'active', 'completed', 'rejected']),
  
  // FIX: Convert number coordinates to string for decimal database fields
  siteLatitude: z.number().transform(val => val.toString()),
  siteLongitude: z.number().transform(val => val.toString()),
});

export type InsertRenewableEnergyProject = z.infer<typeof insertRenewableEnergyProjectSchema>;
export type RenewableEnergyProject = typeof renewableEnergyProjects.$inferSelect;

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
  fullName: varchar("full_name"), // Full name from CSV import
  profileImageUrl: varchar("profile_image_url"),
  passwordHash: varchar("password_hash"), // For local authentication
  role: varchar("role").notNull().default('team'), // 'owner', 'admin', 'team_manager', 'team', 'certification', 'certification_director', 'certification_manager', 'certification_inspector', 'certification_officer', 'company_owner', 'employee'
  digitalFingerprintId: varchar("digital_fingerprint_id").unique(), // Format: FAGRI-DF-2025-08-A7B9C2F1
  isActive: boolean("is_active").notNull().default(false),
  activationCode: varchar("activation_code"), // Email activation code
  
  // 2FA FIELDS (Google Authenticator TOTP)
  twoFactorSecret: varchar("two_factor_secret", { length: 64 }), // Base32 encoded secret for TOTP
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  twoFactorBackupCodes: text("two_factor_backup_codes"), // JSON array of backup codes
  twoFactorSetupCompleted: boolean("two_factor_setup_completed").notNull().default(false),
  twoFactorLastUsed: timestamp("two_factor_last_used"),
  
  // DEMO ACCOUNT FLAG (for testing/presentation purposes - bypasses 2FA requirement)
  isDemoAccount: boolean("is_demo_account").notNull().default(false),
  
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
  companyId: uuid("company_id").references(() => companies.id), // Foreign key to companies.id for company_owner role
  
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
  representativeGender: representativeGenderEnum("representative_gender").notNull(),
  representativeCodiceFiscale: varchar("representative_codice_fiscale", { length: 50 }).notNull(),
  representativeEmail: varchar("representative_email", { length: 255 }).notNull(),
  representativePhoneNumber: varchar("representative_phone_number", { length: 50 }).notNull(),
  
  // Legal Representative Personal Data (Dati Personali del Rappresentante Legale)
  representativeBirthDate: date("representative_birth_date"),
  representativeBirthPlace: varchar("representative_birth_place", { length: 100 }),
  representativeBirthProvince: varchar("representative_birth_province", { length: 2 }),
  representativeNationality: varchar("representative_nationality", { length: 100 }).default('italiana'),
  representativeDigitalFingerprint: varchar("representative_digital_fingerprint", { length: 50 }), // Format: FAGRI-DF-YYYY-MM-XXXXXXXX
  
  // Legal Representative Residence Address (Indirizzo di Residenza del Rappresentante Legale)
  representativeResidenceStreet: varchar("representative_residence_street", { length: 255 }),
  representativeResidenceNumber: varchar("representative_residence_number", { length: 50 }),
  representativeResidenceCity: varchar("representative_residence_city", { length: 100 }),
  representativeResidenceProvince: varchar("representative_residence_province", { length: 50 }),
  representativeResidencePostalCode: varchar("representative_residence_postal_code", { length: 20 }),
  representativeResidenceCountry: varchar("representative_residence_country", { length: 50 }).default('Italia'),
  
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
  createdBy: varchar("created_by"), // FK handled via relations to avoid circular reference
});

// ============================================
// LEGAL REPRESENTATIVES HISTORY & 2FA SYSTEM
// ============================================

// Legal Representatives table for historical tracking and 2FA
export const legalRepresentatives = pgTable("legal_representatives", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  
  // Representative Status
  isActive: boolean("is_active").notNull().default(false), // Only one active per company
  activatedAt: timestamp("activated_at"),
  deactivatedAt: timestamp("deactivated_at"),
  deactivationReason: varchar("deactivation_reason", { length: 255 }), // 'replaced', 'resigned', 'terminated'
  
  // Personal Information (same as companies table)
  firstName: varchar("first_name", { length: 255 }).notNull(),
  lastName: varchar("last_name", { length: 255 }).notNull(),
  codiceFiscale: varchar("codice_fiscale", { length: 50 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phoneNumber: varchar("phone_number", { length: 50 }).notNull(),
  
  // Birth Information
  birthDate: date("birth_date"),
  birthPlace: varchar("birth_place", { length: 100 }),
  birthProvince: varchar("birth_province", { length: 50 }),
  nationality: varchar("nationality", { length: 100 }).default('italiana'),
  
  // Digital Identity
  digitalFingerprint: varchar("digital_fingerprint", { length: 50 }).unique(), // Format: REP-DF-YYYY-MM-XXXXXXXX
  
  // 2FA Google Authenticator System
  totpSecret: varchar("totp_secret", { length: 255 }), // Base32 encoded TOTP secret
  totpEnabled: boolean("totp_enabled").default(false),
  totpQrCode: text("totp_qr_code"), // QR code data URL for setup
  totpBackupCodes: jsonb("totp_backup_codes"), // Array of backup codes
  totpVerifiedAt: timestamp("totp_verified_at"), // When 2FA was first verified
  
  // Security & Audit
  lastLoginAt: timestamp("last_login_at"),
  loginAttempts: integer("login_attempts").default(0),
  lockedUntil: timestamp("locked_until"), // Account lockout
  
  // Legal Compliance
  appointmentDate: date("appointment_date"), // When they became representative
  appointmentDocument: varchar("appointment_document", { length: 500 }), // Legal document reference
  signatureAuthorized: boolean("signature_authorized").default(false),
  
  // Metadata
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  createdBy: varchar("created_by", { length: 100 }), // Who added this representative
});

// Relations to resolve circular reference between users and companies
export const usersRelations = relations(users, ({ one }) => ({
  company: one(companies, {
    fields: [users.companyId],
    references: [companies.id],
  }),
}));

export const companiesRelations = relations(companies, ({ many, one }) => ({
  users: many(users),
  legalRepresentatives: many(legalRepresentatives),
  createdByUser: one(users, {
    fields: [companies.createdBy],
    references: [users.id],
  }),
}));

export const legalRepresentativesRelations = relations(legalRepresentatives, ({ one }) => ({
  company: one(companies, { fields: [legalRepresentatives.companyId], references: [companies.id] }),
}));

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

// Task comments for collaboration
export const taskComments = pgTable("task_comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  taskId: uuid("task_id").references(() => tasks.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  content: text("content").notNull(),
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
  gpsMapImageUrl: varchar("gps_map_image_url", { length: 500 }),
  
  // Permanent snapshot storage for geo-location caching
  snapshotKey: varchar("snapshot_key", { length: 255 }), // Object storage key for permanent snapshot
  snapshotUrl: varchar("snapshot_url", { length: 1024 }), // Direct URL to cached snapshot image
}, (table) => ({
  // ✅ PERFORMANCE INDEX: Critical for company asset lookups
  companyIdx: index("idx_company_assets_company").on(table.companyId),
  typeIdx: index("idx_company_assets_type").on(table.type),
}));

// Simple company assets table - Flexible JSONB storage for KYC asset management
export const simpleCompanyAssets = pgTable("simple_company_assets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id).notNull(),
  assetType: varchar("asset_type", { length: 50 }).notNull(), // 'terreni', 'fabbricati', 'veicoli'
  assetData: jsonb("asset_data").notNull(), // Flexible JSON storage for all asset fields
  
  // Status tracking
  isLocked: boolean("is_locked").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// CO2 Projects table
export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  type: varchar("type", { length: 50 }).notNull(), // 'carbon_farming', 'renewable_energy'
  projectType: projectTypeEnum("project_type"), // NEW: Enum for renewable_energy/carbon_farming
  region: italianRegionEnum("region"), // NEW: Italian region for assignment logic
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

// Project activities/milestones
export const projectActivities = pgTable("project_activities", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  type: varchar("type", { length: 50 }).notNull(), // 'milestone', 'document', 'measurement', 'review'
  status: varchar("status", { length: 50 }).notNull().default('pending'),
  dueDate: timestamp("due_date"),
  completedDate: timestamp("completed_date"),
  assignedTo: varchar("assigned_to").references(() => users.id),
  documents: jsonb("documents"),
  notes: text("notes"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ============================================
// CERTIFICATION INSPECTOR ASSIGNMENT SYSTEM
// ============================================

// Inspector Capabilities - Defines what each inspector can handle
export const inspectorCapabilities = pgTable("inspector_capabilities", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: varchar("user_id").references(() => users.id).notNull().unique(), // One capability record per inspector
  specialization: inspectorSpecializationEnum("specialization").notNull().default('both'), // What project types they can inspect
  assignedRegions: italianRegionEnum("assigned_regions").array().notNull(), // Regions they cover
  maxActiveProjects: integer("max_active_projects").default(10), // Workload limit
  currentActiveProjects: integer("current_active_projects").default(0), // Current count
  isAvailable: boolean("is_available").notNull().default(true), // Available for new assignments
  notes: text("notes"), // Any special notes about capabilities
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Project Assignments - Tracks which inspector is assigned to which project
export const projectAssignments = pgTable("project_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id).notNull(),
  inspectorId: varchar("inspector_id").references(() => users.id).notNull(),
  assignedById: varchar("assigned_by_id").references(() => users.id).notNull(), // Manager who made the assignment
  assignmentStatus: assignmentStatusEnum("assignment_status").notNull().default('assigned'),
  assignedAt: timestamp("assigned_at").defaultNow(),
  startedAt: timestamp("started_at"), // When inspector started work
  completedAt: timestamp("completed_at"), // When inspection completed
  notes: text("notes"), // Assignment notes from manager
  inspectorNotes: text("inspector_notes"), // Notes from the inspector
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => {
  return {
    // Ensure only one active assignment per project
    uniqueActiveAssignment: index("unique_active_project_assignment").on(table.projectId, table.assignmentStatus),
  };
});

// Employee accounts with blockchain integration
export const employeeAccounts = pgTable("employee_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  alphag8IdKey: varchar("alphag8_id_key", { length: 30 }).notNull().unique(), // FAGRI-DF-YYYY-MM-XXXXXXXX format
  email: varchar("email", { length: 255 }).notNull(),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  position: varchar("position", { length: 100 }).notNull(), // Certification Manager, Project Manager, Admin, etc.
  phoneNumber: varchar("phone_number", { length: 50 }).notNull(),
  codiceFiscale: varchar("codice_fiscale", { length: 16 }).notNull().unique(),
  role: varchar("role", { length: 50 }).notNull(), // 'certification_manager', 'admin'
  registrationId: varchar("registration_id", { length: 100 }), // G8Chain registration ID
  blockchainAddress: varchar("blockchain_address", { length: 100 }), // G8Chain address
  isActive: boolean("is_active").notNull().default(true),
  passwordHash: varchar("password_hash", { length: 255 }), // For authentication
  lastLoginAt: timestamp("last_login_at"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // SECURITY: Case-insensitive unique constraint on email to prevent duplicate accounts
  emailUniqueIndex: uniqueIndex("employee_accounts_email_unique_idx").on(sql`LOWER(${table.email})`),
}));

// Contracts table - project-specific document management
export const contracts = pgTable("contracts", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").references(() => companies.id).notNull(),
  projectId: uuid("project_id").references(() => projects.id).notNull(),
  projectType: varchar("project_type", { length: 50 }).notNull(), // 'carbon_farming', 'renewable_energy'
  contractType: varchar("contract_type", { length: 100 }).notNull(), // 'land_use_agreement', 'carbon_credit_contract', 'power_purchase_agreement'
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 50 }).notNull().default('draft'), // 'draft', 'pending_signature', 'signed', 'blockchain_verified'
  templateVersion: varchar("template_version", { length: 20 }).default('1.0'),
  digitalSignatures: jsonb("digital_signatures"), // Array of signature data
  signedAt: timestamp("signed_at"),
  signedBy: varchar("signed_by").references(() => users.id),
  blockchainHash: varchar("blockchain_hash", { length: 255 }),
  documentUrl: varchar("document_url", { length: 500 }),
  metadata: jsonb("metadata"), // Additional contract data
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Activity logs for complete traceability and compliance
export const activityLogs = pgTable("activity_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: varchar("user_id").references(() => users.id).notNull(), // Reference to actual user
  userEmail: varchar("user_email", { length: 255 }).notNull(), // Email for quick identification
  action: varchar("action", { length: 100 }).notNull(), // 'login', 'created_company', 'updated_asset', 'generated_certificate'
  entityType: varchar("entity_type", { length: 50 }).notNull(), // 'user', 'company', 'asset', 'project', 'certificate'
  entityId: varchar("entity_id", { length: 255 }), // ID of affected entity
  description: text("description").notNull(), // Human-readable description
  metadata: jsonb("metadata"), // Additional context data (old/new values, etc.)
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  sessionId: varchar("session_id", { length: 255 }), // Session tracking
  createdAt: timestamp("created_at").defaultNow(),
});

// Employee invitations (temporary for account setup)
export const employeeInvitations = pgTable("employee_invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull(),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  position: varchar("position", { length: 100 }).notNull(),
  phoneNumber: varchar("phone_number", { length: 50 }).notNull(),
  codiceFiscale: varchar("codice_fiscale", { length: 16 }).notNull(),
  role: varchar("role", { length: 50 }).notNull(),
  invitationToken: varchar("invitation_token", { length: 255 }).notNull().unique(),
  alphag8IdKey: varchar("alphag8_id_key", { length: 30 }).notNull().unique(), // FAGRI-DF-YYYY-MM-XXXXXXXX format
  isAccepted: boolean("is_accepted").notNull().default(false),
  expiresAt: timestamp("expires_at").notNull(),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  // SECURITY: Case-insensitive unique constraint on email to prevent duplicate accounts
  emailUniqueIndex: uniqueIndex("employee_invitations_email_unique_idx").on(sql`LOWER(${table.email})`),
}));

// NASA-Style Corporate Certificates with G8Chain blockchain verification
export const corporateCertificates = pgTable("corporate_certificates", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").references(() => companies.id).notNull(),
  certificateId: varchar("certificate_id", { length: 100 }).notNull().unique(), // NASA-style unique ID
  type: varchar("type", { length: 50 }).notNull().default('registration'), // 'registration', 'compliance', 'achievement'
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 50 }).notNull().default('active'), // 'active', 'expired', 'revoked'
  
  // Blockchain verification data
  blockchainHash: varchar("blockchain_hash", { length: 255 }).notNull(),
  blockchainTransactionId: varchar("blockchain_transaction_id", { length: 255 }),
  blockHeight: integer("block_height"),
  
  // Certificate metadata
  issuer: varchar("issuer", { length: 255 }).notNull().default('FAGRI DIGITAL AUTHORITY'),
  issuedBy: varchar("issued_by").references(() => users.id),
  validFrom: timestamp("valid_from").notNull().defaultNow(),
  validUntil: timestamp("valid_until"), // Optional expiry date
  metadata: jsonb("metadata"), // Additional certificate data (signatures, seals, etc.)
  
  // System fields
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Create insert schemas
export const insertTaskSchema = createInsertSchema(tasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
  completedByUserId: true,
}).extend({
  dueDate: z.date().optional().nullable(), // Fix: Date object instead of string
  estimatedHours: z.string().optional().nullable(), // Fix: Only string type
});

export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasks.$inferSelect;

export const insertTaskCommentSchema = createInsertSchema(taskComments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Employee Invitation Schema - based on employeeInvitations table
export const insertEmployeeInvitationSchema = createInsertSchema(employeeInvitations).omit({
  id: true,
  createdAt: true,
  isAccepted: true,
});

// Company Owner Registration Schema (SECURITY HARDENED)
export const insertCompanyOwnerRegistrationSchema = z.object({
  pecEmail: z.string()
    .email('Invalid email format')
    .transform(email => email.toLowerCase().trim()),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .refine((password) => {
      // Enterprise password validation
      const hasLower = /[a-z]/.test(password);
      const hasUpper = /[A-Z]/.test(password);
      const hasNumber = /[0-9]/.test(password);
      const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);
      const hasInsecurePatterns = /fagri|alpha|g8|1234|4321|0000|1111|abcd|qwer|asdf|password|passwort/i.test(password);
      
      return hasLower && hasUpper && hasNumber && hasSpecial && !hasInsecurePatterns;
    }, {
      message: 'Password must contain lowercase, uppercase, numbers, special characters and no common patterns'
    }),
  confirmPassword: z.string().min(8, 'Password confirmation required'),
  firstName: z.string()
    .min(1, 'First name required')
    .max(100, 'First name too long')
    .transform(name => name.trim()),
  lastName: z.string()
    .min(1, 'Last name required')
    .max(100, 'Last name too long')
    .transform(name => name.trim())
}).refine(data => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
});

// Company Owner Activation Schema
export const insertCompanyOwnerActivationSchema = z.object({
  email: z.string()
    .email('Invalid email format')
    .transform(email => email.toLowerCase().trim()),
  activationCode: z.string()
    .length(6, 'Activation code must be 6 digits')
    .regex(/^\d{6}$/, 'Activation code must be numeric')
});

// Employee Activation Schema
export const insertEmployeeActivationSchema = z.object({
  email: z.string()
    .email('Invalid email format')
    .transform(email => email.toLowerCase().trim()),
  password: z.string()
    .min(8, 'Password must be at least 8 characters'),
  invitationToken: z.string()
    .min(1, 'Invitation token required')
});

export const insertCompanySchema = createInsertSchema(companies).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCompanyAssetSchema = createInsertSchema(companyAssets, {
  // Snapshot fields are optional for geo-location caching
  snapshotKey: z.string().max(255).optional(),
  snapshotUrl: z.string().max(1024).optional(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProjectActivitySchema = createInsertSchema(projectActivities).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEmployeeAccountSchema = createInsertSchema(employeeAccounts).omit({
  id: true,
  alphag8IdKey: true, // Auto-generated
  blockchainAddress: true, // Generated after blockchain storage
  createdAt: true,
  updatedAt: true,
});

export const insertActivityLogSchema = createInsertSchema(activityLogs).omit({
  id: true,
  createdAt: true,
});

// Removed duplicate - using Employee Invitation Schema at line 542

export const insertCorporateCertificateSchema = createInsertSchema(corporateCertificates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertContractSchema = createInsertSchema(contracts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertContract = z.infer<typeof insertContractSchema>;
export type Contract = typeof contracts.$inferSelect;

// Export types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
// Company types
export type Company = typeof companies.$inferSelect;
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type CompanyAsset = typeof companyAssets.$inferSelect;
export type InsertCompanyAsset = z.infer<typeof insertCompanyAssetSchema>;

// Task types
export type TaskComment = typeof taskComments.$inferSelect;
export type InsertTaskComment = z.infer<typeof insertTaskCommentSchema>;

// Project types
export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type ProjectActivity = typeof projectActivities.$inferSelect;
export type InsertProjectActivity = z.infer<typeof insertProjectActivitySchema>;

// Inspector Capabilities schemas
export const insertInspectorCapabilitiesSchema = createInsertSchema(inspectorCapabilities).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InspectorCapabilities = typeof inspectorCapabilities.$inferSelect;
export type InsertInspectorCapabilities = z.infer<typeof insertInspectorCapabilitiesSchema>;

// Project Assignments schemas
export const insertProjectAssignmentSchema = createInsertSchema(projectAssignments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type ProjectAssignment = typeof projectAssignments.$inferSelect;
export type InsertProjectAssignment = z.infer<typeof insertProjectAssignmentSchema>;

// Employee types
export type EmployeeAccount = typeof employeeAccounts.$inferSelect;
export type InsertEmployeeAccount = z.infer<typeof insertEmployeeAccountSchema>;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type InsertActivityLog = z.infer<typeof insertActivityLogSchema>;
export type EmployeeInvitation = typeof employeeInvitations.$inferSelect;

// ============================================
// CARBON FARMING EXCEL IMPORT SCHEMAS - Mikro-Schritt 2.1
// ============================================

/**
 * Individual row from Excel import for Carbon Farming projects
 * Each row represents a parcel with crop and area information
 */
export const carbonImportRowSchema = z.object({
  // Parcel identification
  parcelName: z.string().min(1, "Parcel name is required"),
  
  // Area measurement (must be positive)
  areaHa: z.number()
    .positive("Area must be positive")
    .max(10000, "Area unreasonably large (max 10000 ha)"),
  
  // Raw crop name from Excel (will be normalized)
  cropRaw: z.string().min(1, "Crop name is required"),
  
  // Optional location data
  gpsCoordinates: z.object({
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  }).optional(),
  
  address: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  
  // Optional additional data
  notes: z.string().optional(),
  
  // Processing metadata (set during import)
  cropKey: z.string().optional(), // Resolved crop key from catalog
  cropUnit: z.enum(['per_ha', 'per_plant']).optional(), // Resolved unit
  plantCount: z.number().positive().optional(), // For per_plant crops
  co2Potential: z.number().min(0).optional(), // Calculated CO2 potential
  
  // Row validation status
  isValid: z.boolean().default(true),
  validationErrors: z.array(z.string()).default([]),
});

/**
 * Complete Excel import payload containing all parsed rows
 */
export const carbonImportPayloadSchema = z.object({
  // Import metadata
  fileName: z.string().min(1, "File name is required"),
  importedAt: z.date().default(() => new Date()),
  importedBy: z.string().min(1, "Importer ID is required"), // Digital fingerprint
  
  // Company association
  companyId: z.string().uuid("Invalid company ID"),
  
  // Project association (optional for new imports)
  projectId: z.string().uuid().optional(),
  
  // Raw Excel data
  rows: z.array(carbonImportRowSchema).min(1, "At least one row is required"),
  
  // Processing summary
  totalRows: z.number().min(1),
  validRows: z.number().min(0),
  invalidRows: z.number().min(0),
  
  // Grouping results (after processing)
  groupedParcels: z.array(z.object({
    cropKey: z.string(),
    cropLabel: z.string(),
    cropUnit: z.enum(['per_ha', 'per_plant']),
    totalArea: z.number().positive(),
    totalPlants: z.number().positive().optional(),
    totalCO2Potential: z.number().min(0),
    parcelCount: z.number().min(1),
  })).optional(),
  
  // Overall summary
  totalAreaHa: z.number().min(0).optional(),
  totalCO2Potential: z.number().min(0).optional(),
  
  // Processing status
  status: z.enum(['pending', 'processing', 'completed', 'error']).default('pending'),
  processingErrors: z.array(z.string()).default([]),
});

// TypeScript types inferred from Zod schemas
export type CarbonImportRow = z.infer<typeof carbonImportRowSchema>;
export type CarbonImportPayload = z.infer<typeof carbonImportPayloadSchema>;

// Insert schemas (omit computed/optional fields for creation)
export const insertCarbonImportRowSchema = carbonImportRowSchema.omit({
  cropKey: true,
  cropUnit: true,
  plantCount: true,
  co2Potential: true,
  isValid: true,
  validationErrors: true,
});

export const insertCarbonImportPayloadSchema = carbonImportPayloadSchema.omit({
  importedAt: true,
  totalRows: true,
  validRows: true,
  invalidRows: true,
  groupedParcels: true,
  totalAreaHa: true,
  totalCO2Potential: true,
  status: true,
  processingErrors: true,
});

export type InsertCarbonImportRow = z.infer<typeof insertCarbonImportRowSchema>;
export type InsertCarbonImportPayload = z.infer<typeof insertCarbonImportPayloadSchema>;

// ============================================
// CROP CATALOG MAPPING HELPERS - Mikro-Schritt 2.1
// ============================================

// Import crop catalog utilities (delayed to avoid circular dependencies)

/**
 * Crop normalization result
 */
export interface CropMappingResult {
  success: boolean;
  cropKey: string;
  cropUnit: 'per_ha' | 'per_plant';
  baseRateTons: number;
  cropLabel: string;
  originalInput: string;
  confidence: 'high' | 'medium' | 'low' | 'unknown';
  suggestions?: string[]; // Alternative matches
}

// TODO: Implement crop normalization functions after resolving circular dependency issues
// These functions will be moved to a separate utils file to avoid import conflicts

/**
 * PLACEHOLDER: Normalize raw crop name from Excel to catalog key
 * Will be implemented in separate utils file to avoid circular dependencies
 */
export function normalizeCrop(
  cropRaw: string, 
  language: 'it' | 'en' = 'it'
): CropMappingResult {
  // Temporary stub implementation - will be moved to utils
  return {
    success: false,
    cropKey: 'default',
    cropUnit: 'per_ha',
    baseRateTons: 0,
    cropLabel: 'Unknown',
    originalInput: cropRaw,
    confidence: 'unknown',
    suggestions: []
  };
}

/**
 * PLACEHOLDER: Validate and enrich a carbon import row
 * Will be implemented in separate utils file to avoid circular dependencies
 */
export function enrichCarbonImportRow(
  row: InsertCarbonImportRow,
  language: 'it' | 'en' = 'it'
): CarbonImportRow {
  // Temporary stub implementation - will be moved to utils
  return {
    ...row,
    cropKey: 'default',
    cropUnit: 'per_ha',
    plantCount: undefined,
    co2Potential: 0,
    isValid: true,
    validationErrors: []
  };
}

/**
 * PLACEHOLDER: Process and group carbon import rows by crop type
 * Will be implemented in separate utils file to avoid circular dependencies
 */
export function groupCarbonImportRows(
  rows: CarbonImportRow[],
  language: 'it' | 'en' = 'it'
): Array<{
  cropKey: string;
  cropLabel: string;
  cropUnit: 'per_ha' | 'per_plant';
  totalArea: number;
  totalPlants?: number;
  totalCO2Potential: number;
  parcelCount: number;
}> {
  // Temporary stub implementation - will be moved to utils
  return [];
}
export type InsertEmployeeInvitation = z.infer<typeof insertEmployeeInvitationSchema>;

// ✅ REMOVED: payment_records table - replaced by ProjectInvoice.tsx system

// Certificate types
export type CorporateCertificate = typeof corporateCertificates.$inferSelect;
export type InsertCorporateCertificate = z.infer<typeof insertCorporateCertificateSchema>;
// ✅ REMOVED: PaymentRecord and InsertPaymentRecord types - use ProjectInvoice.tsx system instead

// Company registration form data type
export type CompanyRegistrationFormData = {
  // Representative
  representativeFirstName: string;
  representativeLastName: string;
  representativeCodiceFiscale: string;
  representativeEmail: string;
  representativePhoneNumber: string;
  
  // Company
  companyName: string;
  legalForm: string;
  address: string;
  partitaIva: string;
  legalRepresentativeName: string;
  legalRepresentativeDetails?: string;
  companyPhone: string;
  companyEmail: string;
  pec?: string;
  
  // Bank info
  iban?: string;
  bankNation?: string;
  bankInstitute?: string;
  bankAgency?: string;
  bicSwift?: string;
  
  // Voucher for free registration
  voucherCode?: string;
  
  // Assets
  terreni: TerreniAsset[];
  fabbricati: FabbricatiAsset[];
  mezziDiProduzione: MezziAsset[];
};

export type TerreniAsset = {
  comune: string;
  provincia: string;
  foglio: string;
  particella: string;
  areaHectares: number;
  managementDetails: string;
};

export type FabbricatiAsset = {
  comune: string;
  provincia: string;
  foglio: string;
  particella: string;
  areaSquareMeters: number;
  ownershipDetails: string;
};

export type MezziAsset = {
  vehicleType: string;
  model: string;
  licensePlate: string;
  engine: string;
  trazione: string; // Drive type: '4x4', 'frontwheel', 'rearwheel', 'manual', 'other'
  equipmentDetails?: string;
};

// Mitigation assessments for companies before CO2 project applications
export const mitigationAssessments = pgTable("mitigation_assessments", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  
  // Assessment metadata
  assessmentDate: timestamp("assessment_date").defaultNow(),
  assessorName: varchar("assessor_name", { length: 255 }).notNull(),
  assessorRole: varchar("assessor_role", { length: 100 }).notNull(),
  status: varchar("status", { length: 50 }).notNull().default('draft'), // draft, submitted, approved, rejected
  
  // Simple 15-question assessment for EUFD2025-001 compliance
  q1FiltriAntipolline: boolean("q1_filtri_antipolline").notNull().default(false),
  q2VeicoliElettrici: boolean("q2_veicoli_elettrici").notNull().default(false),
  q3GestioneRifiuti: boolean("q3_gestione_rifiuti").notNull().default(false),
  q4CorridoiEcologici: boolean("q4_corridoi_ecologici").notNull().default(false),
  q5AreeProtette: boolean("q5_aree_protette").notNull().default(false),
  q6Riforestazione: boolean("q6_riforestazione").notNull().default(false),
  q7IrrigazioneEfficiente: boolean("q7_irrigazione_efficiente").notNull().default(false),
  q8EnergieRinnovabili: boolean("q8_energie_rinnovabili").notNull().default(false),
  q9RiduzioneConsumo: boolean("q9_riduzione_consumo").notNull().default(false),
  q10BarriereErosive: boolean("q10_barriere_erosive").notNull().default(false),
  q11AgricolturaSostenibile: boolean("q11_agricoltura_sostenibile").notNull().default(false),
  q12BarriereAntirumore: boolean("q12_barriere_antirumore").notNull().default(false),
  q13RegolazioneTraffico: boolean("q13_regolazione_traffico").notNull().default(false),
  q14MaterialiPaesaggio: boolean("q14_materiali_paesaggio").notNull().default(false),
  q15FasceVegetali: boolean("q15_fasce_vegetali").notNull().default(false),
  
  // Summary fields
  totalPositiveAnswers: integer("total_positive_answers").notNull().default(0),
  overallCompliant: boolean("overall_compliant").notNull().default(false),
  recommendationsNotes: text("recommendations_notes"),
  
  // Meta
  completed: boolean("completed").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const insertMitigationAssessmentSchema = createInsertSchema(mitigationAssessments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type MitigationAssessment = typeof mitigationAssessments.$inferSelect;
export type InsertMitigationAssessment = z.infer<typeof insertMitigationAssessmentSchema>;

// Digital Contracts Management System
export const digitalContracts = pgTable("digital_contracts", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").notNull().references(() => companies.id),
  contractType: varchar("contract_type", { length: 100 }).notNull(), // 'co2_certification', 'renewable_energy', 'monitoring_agreement', 'carbon_credits_purchase', 'project_development', 'service_agreement'
  contractTitle: varchar("contract_title", { length: 255 }).notNull(),
  contractContent: text("contract_content").notNull(), // HTML content of the contract
  status: varchar("status", { length: 50 }).notNull().default("draft"), // 'draft', 'pending_signature', 'signed', 'expired', 'cancelled'
  projectId: uuid("project_id").references(() => renewableEnergyProjects.id), // Optional reference to renewable energy project
  createdBy: varchar("created_by", { length: 50 }).notNull(), // Digital fingerprint of creator
  signedBy: varchar("signed_by", { length: 50 }), // Digital fingerprint of signer
  signedAt: timestamp("signed_at"),
  expiresAt: timestamp("expires_at"), // Contract expiration date
  digitalSignature: text("digital_signature"), // Encrypted signature hash
  documentHash: varchar("document_hash", { length: 64 }), // SHA-256 hash of contract content for integrity
  blockchainTxId: varchar("blockchain_tx_id", { length: 66 }), // G8Chain transaction ID for immutable record
  priority: varchar("priority", { length: 20 }).notNull().default("medium"), // 'high', 'medium', 'low'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const digitalContractRelations = relations(digitalContracts, ({ one }) => ({
  company: one(companies, {
    fields: [digitalContracts.companyId],
    references: [companies.id],
  }),
  project: one(renewableEnergyProjects, {
    fields: [digitalContracts.projectId],
    references: [renewableEnergyProjects.id],
  }),
}));

// Contract Templates for different types of agreements
export const contractTemplates = pgTable("contract_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  contractType: varchar("contract_type", { length: 100 }).notNull(),
  templateName: varchar("template_name", { length: 255 }).notNull(),
  templateVersion: varchar("template_version", { length: 20 }).notNull().default("1.0"),
  contentTemplate: text("content_template").notNull(), // HTML template with placeholders
  requiredFields: jsonb("required_fields"), // Array of required field names
  isActive: boolean("is_active").notNull().default(true),
  phase: varchar("phase", { length: 10 }).default("phase_1"), // phase_1 (before payment) or phase_2 (after payment)
  projectType: projectTypeEnum("project_type").notNull().default("renewable_energy"), // Which type of project this template applies to
  displayOrder: integer("display_order").default(0),
  witnessRequired: boolean("witness_required").default(false),
  createdBy: varchar("created_by", { length: 50 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertDigitalContractSchema = createInsertSchema(digitalContracts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  signedAt: true,
  digitalSignature: true,
  documentHash: true,
  blockchainTxId: true,
});

export const insertContractTemplateSchema = createInsertSchema(contractTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Annual Energy Production Data for Ex Ante (planned) and Ex Post (actual) tracking
export const projectAnnualProduction = pgTable("project_annual_production", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => renewableEnergyProjects.id, { onDelete: "cascade" }),
  
  // Year information
  productionYear: integer("production_year").notNull(), // 1, 2, 3... up to 30
  calendarYear: integer("calendar_year"), // Actual calendar year (e.g., 2023, 2024)
  
  // Ex Ante (Planned) - from project estimation
  plannedProductionKwh: decimal("planned_production_kwh", { precision: 12, scale: 2 }),
  
  // Ex Post (Actual) - real measured data
  actualProductionKwh: decimal("actual_production_kwh", { precision: 12, scale: 2 }),
  measurementDate: timestamp("measurement_date"), // When the actual data was recorded
  measurementSource: varchar("measurement_source", { length: 255 }), // e.g., "Grid meter", "Inverter data"
  
  // Verification
  isVerified: boolean("is_verified").notNull().default(false),
  verifiedBy: varchar("verified_by", { length: 50 }), // Digital fingerprint of verifier
  verifiedAt: timestamp("verified_at"),
  verificationNotes: text("verification_notes"),
  
  // CO2 calculation based on actual production
  actualCo2Avoided: decimal("actual_co2_avoided", { precision: 12, scale: 2 }), // Calculated: actualProductionKwh * 0.53
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Project Contracts - Links contracts to renewable energy projects AND carbon farming projects with co-signing
export const projectContracts = pgTable("project_contracts", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Support both project types - ONE of these should be filled, not both
  renewableEnergyProjectId: uuid("renewable_energy_project_id").references(() => renewableEnergyProjects.id),
  carbonFarmingProjectId: uuid("carbon_farming_project_id").references(() => carbonFarmingProjects.id),
  // Legacy field - kept for backward compatibility but should be deprecated
  projectId: uuid("project_id").references(() => renewableEnergyProjects.id),
  contractTemplateId: uuid("contract_template_id").notNull().references(() => contractTemplates.id),
  contractNumber: varchar("contract_number", { length: 50 }).notNull().unique(), // Format: FAGRI-CONTRACT-2025-XXXXXXXX
  
  // Contract content with filled data
  filledContent: text("filled_content").notNull(), // HTML with project data filled in
  contractData: jsonb("contract_data"), // JSON with all filled fields
  
  // Customer signature (First signature)
  customerSignedAt: timestamp("customer_signed_at"),
  customerSignatureHash: varchar("customer_signature_hash", { length: 64 }),
  customerDigitalFingerprint: varchar("customer_digital_fingerprint", { length: 50 }),
  customerTotpVerified: boolean("customer_totp_verified").default(false),
  customerIpAddress: varchar("customer_ip_address", { length: 45 }),
  customerBrowserFingerprint: varchar("customer_browser_fingerprint", { length: 255 }),
  
  // Witness signature (Second signature - Fagri Employee)
  witnessSignedAt: timestamp("witness_signed_at"),
  witnessSignatureHash: varchar("witness_signature_hash", { length: 64 }),
  witnessEmail: varchar("witness_email", { length: 255 }),
  witnessName: varchar("witness_name", { length: 255 }), // CRITICAL: Real name of witness for legal validity
  witnessDigitalFingerprint: varchar("witness_digital_fingerprint", { length: 50 }),
  
  // Fagri auto co-signature (Third signature - automatic)
  fagriSignedAt: timestamp("fagri_signed_at"),
  fagriSignatureHash: varchar("fagri_signature_hash", { length: 64 }),
  fagriDigitalFingerprint: varchar("fagri_digital_fingerprint", { length: 50 }), // FAGRI-DF-YYYY-MM-XXXXXXXX
  fagriRepresentativeName: varchar("fagri_representative_name", { length: 255 }), // For contratto-mandato: "Gianfranco Grieci"
  fagriRepresentativeRole: varchar("fagri_representative_role", { length: 255 }), // For contratto-mandato: "Amministratore Unico"
  
  // Blockchain recording
  blockchainTxHash: varchar("blockchain_tx_hash", { length: 66 }),
  blockchainRecordedAt: timestamp("blockchain_recorded_at"),
  
  // Status tracking
  status: varchar("status", { length: 50 }).notNull().default("pending"), // 'pending', 'customer_signed', 'witnessed', 'fully_signed', 'archived'
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
}, (table) => ({
  // ✅ PERFORMANCE INDEXES: Critical for multi-user scalability
  cfProjectIdx: index("idx_project_contracts_cf_project").on(table.carbonFarmingProjectId),
  reProjectIdx: index("idx_project_contracts_re_project").on(table.renewableEnergyProjectId),
  templateIdx: index("idx_project_contracts_template").on(table.contractTemplateId),
  statusIdx: index("idx_project_contracts_status").on(table.status),
}));

// 2FA Settings for Company Owners
export const userTwoFactorAuth = pgTable("user_two_factor_auth", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: varchar("user_id").notNull().references(() => users.id).unique(),
  totpSecret: varchar("totp_secret", { length: 255 }).notNull(), // Encrypted TOTP secret
  backupCodes: jsonb("backup_codes"), // Array of encrypted backup codes
  isEnabled: boolean("is_enabled").notNull().default(false),
  enabledAt: timestamp("enabled_at"),
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Contract Pages for JPG uploads
export const contractPages = pgTable("contract_pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  contractTemplateId: uuid("contract_template_id").notNull().references(() => contractTemplates.id),
  pageNumber: integer("page_number").notNull(),
  imageUrl: varchar("image_url", { length: 500 }).notNull(), // Path to uploaded JPG
  pageTitle: varchar("page_title", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow()
});

export const insertProjectContractSchema = createInsertSchema(projectContracts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  customerSignedAt: true,
  fagriSignedAt: true,
  blockchainRecordedAt: true
});

export const insertUserTwoFactorAuthSchema = createInsertSchema(userTwoFactorAuth).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  enabledAt: true,
  lastUsedAt: true
});

export const insertContractPageSchema = createInsertSchema(contractPages).omit({
  id: true,
  createdAt: true
});

// EUFD2025-001 - Carbon Farming/Forestation Projects Table
export const carbonFarmingProjects = pgTable("carbon_farming_projects", {
  // Primary identification - EUFD2025-001 compliant
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: varchar("project_id", { length: 50 }).notNull().unique(), // Format: CF-YYYY-XXXXXXXX
  
  // Company relationship
  companyId: uuid("company_id").notNull().references(() => companies.id),
  
  // Project category following EUFD2025-001 Allegato C
  projectCategory: varchar("project_category", { length: 50 }).notNull().default('carbon_farming_forestation'),
  
  // Cultivation type (maintained for Excel import compatibility)
  cultivationType: varchar("cultivation_type", { length: 50 }), // 'erbacee', 'arboree', 'agroforestali'
  
  // Farming method - Determines which DAF contract is required (DICHIARAZIONE 2 or 3)
  farmingMethod: farmingMethodEnum("farming_method").notNull().default('conventional'),
  
  // Project description
  projectName: varchar("project_name", { length: 255 }).notNull(),
  projectDescription: text("project_description"),
  
  // Location
  projectLocation: text("project_location").notNull(),
  // Enhanced Google Geocoding data for professional location display
  // GPS Coordinates - same format as renewable energy projects
  projectLatitude: decimal("project_latitude", { precision: 10, scale: 8 }),
  projectLongitude: decimal("project_longitude", { precision: 11, scale: 8 }),
  enhancedLocationData: jsonb("enhanced_location_data"), // EnhancedLocationData from GoogleGeocodingService
  projectRegion: varchar("project_region", { length: 100 }),
  projectProvince: varchar("project_province", { length: 10 }), // Province code (e.g., TA, CE, SA)
  
  // Total area metrics
  totalSurfaceHa: decimal("total_surface_ha", { precision: 10, scale: 2 }), // Total hectares
  totalPlantCount: integer("total_plant_count"), // Total plants (for arboree)
  
  // Project Duration
  projectDurationYears: integer("project_duration_years").notNull(), // Min 1 year
  projectStartDate: date("project_start_date").notNull(),
  projectEndDate: date("project_end_date"),
  
  // CO2 calculations (calculated from parcels)
  annualCO2Absorption: decimal("annual_co2_absorption", { precision: 12, scale: 2 }), // Tonnes/year
  
  // Ex-ante vs Ex-post tracking
  calculationType: varchar("calculation_type", { length: 20 }).notNull().default('ex_ante'), // 'ex_ante' or 'ex_post'
  actualStartDate: date("actual_start_date"), // Actual project start (can differ from planned)
  lastUpdateDate: date("last_update_date"), // Last data update
  nextReviewDate: date("next_review_date"), // Next scheduled review
  totalCO2Absorption: decimal("total_co2_absorption", { precision: 12, scale: 2 }), // Total tonnes
  
  // Project Status
  status: varchar("status", { length: 50 }).notNull().default('draft'), // 'draft', 'submitted', 'approved', 'active', 'completed'
  
  // Import metadata
  dataImportMethod: varchar("data_import_method", { length: 50 }), // 'manual', 'excel_import'
  lastImportFile: varchar("last_import_file", { length: 500 }),
  lastImportDate: timestamp("last_import_date"),
  
  // Blockchain traceability
  blockchainTxHash: varchar("blockchain_tx_hash", { length: 66 }),
  blockchainBlockNumber: integer("blockchain_block_number"),
  blockchainTimestamp: timestamp("blockchain_timestamp"),
  
  // Document references
  technicalDocumentationPath: varchar("technical_documentation_path", { length: 500 }),
  landOwnershipDocumentPath: varchar("land_ownership_document_path", { length: 500 }),
  certificationDocumentPath: varchar("certification_document_path", { length: 500 }),
  
  // EUFD2025-001 metadata
  eufdComplianceVersion: varchar("eufd_compliance_version", { length: 20 }).notNull().default('EUFD2025-001'),
  
  // Digital fingerprint for audit trail
  createdByDigitalFingerprint: varchar("created_by_digital_fingerprint", { length: 50 }).notNull(),
  
  // Payment tracking fields for admin management
  receiptUploaded: boolean("receipt_uploaded").notNull().default(false),
  receiptFileName: varchar("receipt_file_name", { length: 255 }),
  receiptStorageKey: varchar("receipt_storage_key", { length: 500 }), // Object storage path for Suolo e Salute receipt
  receiptUploadedAt: timestamp("receipt_uploaded_at"),
  receiptUploadedBy: varchar("receipt_uploaded_by", { length: 100 }), // User email who uploaded
  
  paymentConfirmed: boolean("payment_confirmed").notNull().default(false),
  paymentConfirmedAt: timestamp("payment_confirmed_at"),
  paymentConfirmedBy: varchar("payment_confirmed_by", { length: 50 }), // Digital fingerprint of admin
  
  // Payment and contract status - EXACTLY like renewable_energy_projects
  paymentStatus: varchar("payment_status", { length: 50 }).notNull().default('pending'), // 'pending', 'awaiting', 'paid'
  contractStatus: varchar("contract_status", { length: 50 }).notNull().default('pending'), // 'pending', 'signed', 'completed'
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  submittedAt: timestamp("submitted_at"),
  approvedAt: timestamp("approved_at")
});

// Carbon Farming Parcel Details Table - EXACT MATCH to Database (19 columns only)
export const carbonFarmingParcelDetails = pgTable("carbon_farming_parcel_details", {
  // PRIMARY KEY
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => carbonFarmingProjects.id),
  parcelId: uuid("parcel_id").references(() => carbonFarmingParcels.id),
  
  // EXACT DATABASE STRUCTURE (only columns that actually exist)
  rowNumber: integer("row_number"),
  importBatchId: varchar("import_batch_id", { length: 50 }),
  cuaa: varchar("cuaa", { length: 50 }),
  foglio: varchar("foglio", { length: 20 }),
  particella: varchar("particella", { length: 50 }),
  subalterno: varchar("subalterno", { length: 20 }),
  superficie: decimal("superficie", { precision: 10, scale: 2 }),
  superficieUtile: decimal("superficie_utile", { precision: 10, scale: 2 }),
  superficieCatastale: decimal("superficie_catastale", { precision: 10, scale: 2 }),
  macrouso: varchar("macrouso", { length: 200 }),
  qualita: varchar("qualita", { length: 200 }),
  destinazione: varchar("destinazione", { length: 200 }),
  varieta: varchar("varieta", { length: 200 }),
  conduzione: varchar("conduzione", { length: 100 }),
  co2AbsorptionRate: decimal("co2_absorption_rate", { precision: 10, scale: 4 }),
  createdAt: timestamp("created_at").defaultNow()
});

// Carbon Farming Parcels Table - EXACT MATCH to Database (19 columns only)
export const carbonFarmingParcels = pgTable("carbon_farming_parcels", {
  // PRIMARY KEY
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => carbonFarmingProjects.id),
  
  // EXACT DATABASE STRUCTURE (only columns that actually exist)
  excelFileUrl: varchar("excel_file_url", { length: 500 }),
  parcelNumber: integer("parcel_number"),
  foglio: varchar("foglio", { length: 20 }),
  particella: varchar("particella", { length: 20 }),
  subalterno: varchar("subalterno", { length: 50 }),
  comune: varchar("comune", { length: 100 }),
  provincia: varchar("provincia", { length: 100 }),
  localita: varchar("localita", { length: 100 }),
  macrouso: varchar("macrouso", { length: 100 }),
  superficieCatastale: decimal("superficie_catastale", { precision: 10, scale: 4 }),
  surfaceHa: decimal("surface_ha", { precision: 10, scale: 4 }),
  cropCategory: varchar("crop_category", { length: 50 }),
  cropType: varchar("crop_type", { length: 50 }),
  treeCount: integer("tree_count"),
  annualCO2Absorption: decimal("annual_co2_absorption", { precision: 18, scale: 6 }),
  
  // ✅ MISSING FIELDS FIX - Safe optional additions for LSP compatibility
  qualita: varchar("qualita", { length: 100 }), // Quality/grade field
  assetId: varchar("asset_id", { length: 50 }), // Asset reference
  googleMapsUrl: varchar("google_maps_url", { length: 500 }), // Maps snapshot URL
  notes: text("notes"), // Additional notes
  // plantCount: integer("plant_count"), // ❌ REMOVED - Column does not exist in database
  // altitude: decimal("altitude", { precision: 8, scale: 2 }), // ❌ REMOVED - Column does not exist in database
  // lastGeocodingDate: timestamp("last_geocoding_date"), // ❌ REMOVED - Column does not exist in database
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
}, (table) => ({
  // ✅ PERFORMANCE INDEX: Critical for project parcel lookups
  projectIdx: index("idx_carbon_farming_parcels_project").on(table.projectId),
  cropTypeIdx: index("idx_carbon_farming_parcels_crop_type").on(table.cropType),
}));

// ============================================
// AUDIT TRAIL SYSTEM - Excel Import Tracking
// ============================================

// Carbon Farming Import Batches - Track Excel file uploads for audit compliance
export const carbonFarmingImportBatches = pgTable("carbon_farming_import_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => carbonFarmingProjects.id),
  
  // File metadata for audit compliance
  fileName: varchar("file_name", { length: 255 }).notNull(),
  originalFileName: varchar("original_file_name", { length: 255 }), // Added for bulk import compatibility
  fileHash: varchar("file_hash", { length: 64 }).notNull(), // SHA-256 for tamper detection
  fileSize: integer("file_size").notNull(), // File size in bytes
  storageKey: varchar("storage_key", { length: 500 }).notNull(), // Object storage path
  
  // Import statistics
  rowCount: integer("row_count").notNull(),
  parcelCount: integer("parcel_count").notNull(),
  successfulRows: integer("successful_rows").default(0), // Added for tracking successful imports
  failedRows: integer("failed_rows").default(0), // Added for tracking failed imports
  
  // Audit trail
  uploadedBy: varchar("uploaded_by", { length: 255 }).notNull().references(() => users.id),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
  processedAt: timestamp("processed_at"), // Added for tracking when processing completed
  digitalFingerprint: varchar("digital_fingerprint", { length: 50 }).notNull(),
  
  // Processing status
  status: varchar("status", { length: 20 }).notNull().default('processing'), // 'processing', 'completed', 'error'
  errorMessage: text("error_message"),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Carbon Farming Import Rows - Store original Excel row details for audit
// ✅ ENHANCED FOR 1:1 ROW MAPPING - Each Excel row = 1 DB row (no aggregation)
// ✅ ARCHITECT REVIEWED - Complete schema with indexes and constraints
export const carbonFarmingImportRows = pgTable("carbon_farming_import_rows", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => carbonFarmingProjects.id, { onDelete: "cascade" }),
  batchId: uuid("batch_id"),  // Nullable for manual entries
  parcelId: uuid("parcel_id").references(() => carbonFarmingParcels.id, { onDelete: "set null" }), // Optional - for backward compatibility
  
  // ============================================
  // ORIGINAL EXCEL DATA (As-is from file)
  // ============================================
  originalRowNumber: integer("original_row_number").notNull(),
  rawRowData: jsonb("raw_row_data").notNull(), // Complete Excel row as JSON for audit trail
  
  // Cadastral identifiers (original from Excel) - Required for parcel grouping
  cuaa: varchar("cuaa", { length: 50 }), // Codice Unico Azienda Agricola (farm identifier)
  originalComune: varchar("original_comune", { length: 100 }),
  originalProvincia: varchar("original_provincia", { length: 10 }), // Province code (e.g. "FI", "RM")
  originalFoglio: varchar("original_foglio", { length: 50 }),
  originalParticella: varchar("original_particella", { length: 50 }),
  originalSubalterno: varchar("original_subalterno", { length: 50 }),
  
  // Surface data (original from Excel, in m²) - Must be positive
  originalSuperficieCatastale: decimal("original_superficie_catastale", { precision: 12, scale: 2 }),
  originalSuperficieUtile: decimal("original_superficie_utile", { precision: 12, scale: 2 }),
  
  // Land use classifications (original from Excel) - Complete preservation
  originalMacrouso: varchar("original_macrouso", { length: 200 }),
  originalQualita: varchar("original_qualita", { length: 200 }),
  originalOccupation: varchar("original_occupation", { length: 200 }), // ✅ NEW: OCCUPATION column (COD_OCCUPAZIONE) - Primary data source for crop recognition
  originalOccupationDescription: varchar("original_occupation_description", { length: 200 }), // ✅ OCCUPATION description from Excel (e.g. "SUPERFICI AGRICOLE RITIRATE DALLA PRODUZIONE") for UX transparency
  originalDestinazione: varchar("original_destinazione", { length: 200 }),
  originalVarieta: varchar("original_varieta", { length: 200 }),
  originalConduzione: varchar("original_conduzione", { length: 100 }),
  
  // ============================================
  // NORMALIZED DATA (System-processed for calculations)
  // ============================================
  
  // Standardized cadastral (cleaned for grouping)
  normalizedComune: varchar("normalized_comune", { length: 100 }),
  normalizedProvincia: varchar("normalized_provincia", { length: 10 }),
  normalizedFoglio: varchar("normalized_foglio", { length: 50 }),
  normalizedParticella: varchar("normalized_particella", { length: 50 }),
  
  // Standardized crop identification (EUFD2025-001 compliant)
  normalizedCropType: varchar("normalized_crop_type", { length: 100 }), // e.g. "FRUMENTO", "OLIVETO"
  cropCategory: varchar("crop_category", { length: 50 }), // 'erbacee', 'arboree', 'agroforestali'
  
  // Calculated surface (converted to hectares) - Must be positive
  surfaceHa: decimal("surface_ha", { precision: 12, scale: 6 }),
  
  // Per-plant calculations (for arboree/agroforestali)
  plantCount: integer("plant_count"), // Number of trees/plants on this row
  rowSpacingM: decimal("row_spacing_m", { precision: 6, scale: 2 }), // Row spacing in meters
  plantSpacingM: decimal("plant_spacing_m", { precision: 6, scale: 2 }), // Plant spacing in meters
  
  // ============================================
  // PLANT DENSITY STATUS TRACKING (October 2025)
  // ============================================
  plantCountStatus: plantCountStatusEnum("plant_count_status"), // How was plant_count determined?
  plantCountSource: plantCountSourceEnum("plant_count_source"), // Calculation method used
  standardDensityUsed: decimal("standard_density_used", { precision: 10, scale: 2 }), // Plants/ha from standard (e.g., 400 for oliveto)
  userDensity: decimal("user_density", { precision: 10, scale: 2 }), // Plants/ha if user overrode
  treeSpacingX: decimal("tree_spacing_x", { precision: 6, scale: 2 }), // Meters between trees (X direction)
  treeSpacingY: decimal("tree_spacing_y", { precision: 6, scale: 2 }), // Meters between trees (Y direction)
  densityConfirmationTimestamp: timestamp("density_confirmation_timestamp"), // When user confirmed/changed density
  densityConfirmedBy: varchar("density_confirmed_by", { length: 255 }), // User ID who confirmed/changed
  densityNotes: text("density_notes"), // Optional: user notes about density
  
  // CO2 calculations (EUFD2025-001 standard)
  co2RatePerHa: decimal("co2_rate_per_ha", { precision: 10, scale: 4 }), // t CO2/ha/year
  co2RatePerPlant: decimal("co2_rate_per_plant", { precision: 10, scale: 6 }), // t CO2/plant/year (for per-plant crops)
  annualCO2Absorption: decimal("annual_co2_absorption", { precision: 12, scale: 6 }), // Total t CO2/year for this row
  
  // ============================================
  // SEMANTIC MAPPING METADATA (Transparency)
  // ============================================
  recognitionStatus: varchar("recognition_status", { length: 50 }).notNull().default('pending'), 
  // Values: 'auto_matched', 'needs_review', 'manual_override', 'unrecognized'
  
  matchedSynonym: varchar("matched_synonym", { length: 200 }), // Which exact synonym was matched
  confidenceScore: decimal("confidence_score", { precision: 3, scale: 2 }), // 0.00-1.00
  
  // ✅ NEW: Multi-layer resolver diagnostics
  recognitionStrategy: varchar("recognition_strategy", { length: 50 }), // 'exact_text', 'fuzzy_match', 'secondary_column_qualita', etc.
  recognitionDetail: text("recognition_detail"), // Additional info (disambiguation hints, similarity %, etc.)
  exclusionReason: varchar("exclusion_reason", { length: 500 }), // If excluded, why (e.g., "Tare - Non-agricultural land")
  reasonCode: varchar("reason_code", { length: 50 }), // Structured exclusion code (NON_AGR_ORNAMENTAL, BOTANICAL_MISMATCH, etc.)
  normalizedCropValue: varchar("normalized_crop_value", { length: 200 }), // Normalized input for tracing
  requiresDisambiguation: boolean("requires_disambiguation").default(false), // True if needs manual review
  
  // User interaction flags
  userEdited: boolean("user_edited").notNull().default(false),
  editedAt: timestamp("edited_at"),
  editedBy: varchar("edited_by", { length: 255 }), // User ID who made the edit
  userNotes: text("user_notes"),
  
  // ============================================
  // VALIDATION & STATUS
  // ============================================
  validationStatus: varchar("validation_status", { length: 20 }).notNull().default('pending'), // 'pending', 'valid', 'invalid'
  validationErrors: jsonb("validation_errors"), // Changed to JSONB for structured errors
  isValid: boolean("is_valid").notNull().default(true),
  
  // Processing metadata
  processed: boolean("processed").notNull().default(false),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
}, (table) => ({
  // ============================================
  // INDEXES FOR PERFORMANCE (5000 rows support)
  // ============================================
  batchRowIdx: index("carbon_farming_import_rows_batch_row_idx").on(table.batchId, table.originalRowNumber),
  batchCropIdx: index("carbon_farming_import_rows_batch_crop_idx").on(table.batchId, table.normalizedCropType),
  recognitionStatusIdx: index("carbon_farming_import_rows_recognition_idx").on(table.recognitionStatus),
  validationStatusIdx: index("carbon_farming_import_rows_validation_idx").on(table.validationStatus),
  cadastralIdx: index("carbon_farming_import_rows_cadastral_idx").on(table.normalizedComune, table.normalizedFoglio, table.normalizedParticella)
}));

// Annual data tracking for Ex-post calculations
export const projectAnnualData = pgTable("project_annual_data", {
  id: uuid("id").primaryKey().defaultRandom(),
  carbonFarmingProjectId: uuid("carbon_farming_project_id").notNull().references(() => carbonFarmingProjects.id, { onDelete: "cascade" }),
  
  // Measurement period
  year: integer("year").notNull(), // e.g., 2024, 2025
  measurementDate: date("measurement_date").notNull(),
  dataType: varchar("data_type", { length: 20 }).notNull().default('actual'), // 'planned' or 'actual'
  
  // Actual measurements
  actualSurfaceHa: decimal("actual_surface_ha", { precision: 10, scale: 2 }), // Actual cultivated area
  actualPlantCount: integer("actual_plant_count"), // Actual plant count (for arboree)
  actualCO2Absorption: decimal("actual_co2_absorption", { precision: 12, scale: 2 }), // Actual CO2 absorbed (tonnes)
  
  // Productivity metrics
  biomassGrowthPercent: decimal("biomass_growth_percent", { precision: 5, scale: 2 }), // Growth % vs baseline
  mortalityRate: decimal("mortality_rate", { precision: 5, scale: 2 }), // Plant mortality %
  yieldData: jsonb("yield_data"), // Additional yield metrics
  
  // Verification
  verificationStatus: varchar("verification_status", { length: 50 }).notNull().default('pending'), // 'pending', 'verified', 'rejected'
  verificationDate: date("verification_date"),
  verifiedBy: varchar("verified_by", { length: 255 }),
  verificationDocuments: text("verification_documents").array(), // Array of document URLs
  
  // Compliance
  complianceChecked: boolean("compliance_checked").notNull().default(false),
  complianceNotes: text("compliance_notes"),
  
  // Photos and evidence
  photoUrls: text("photo_urls").array(), // Semestral photos as required
  satelliteImageUrl: text("satellite_image_url"),
  
  // Notes
  notes: text("notes"),
  weatherConditions: text("weather_conditions"),
  interventions: text("interventions"), // Any interventions done this year
  
  // Metadata
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  submittedBy: varchar("submitted_by", { length: 255 })
});

// Official CO2 absorption rates table (restored to original working schema)
export const co2AbsorptionRates = pgTable("co2_absorption_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // CO2 rate value
  co2Rate: decimal("co2_rate", { precision: 18, scale: 6 }),
  
  // Validity period
  validFrom: timestamp("valid_from"),
  validUntil: timestamp("valid_until"),
  
  // Status
  isActive: boolean("is_active").default(true),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  
  // EUFD Reference  
  allegatoReference: varchar("allegato_reference", { length: 50 }),
  
  // Cultivation details
  cultivationType: varchar("cultivation_type", { length: 100 }),
  category: varchar("category", { length: 50 }),
  regime: varchar("regime", { length: 50 }),
  
  // Measurement and metadata
  measurementUnit: varchar("measurement_unit", { length: 20 }),
  notes: text("notes"),
  source: varchar("source", { length: 100 })
});

// Carbon farming cultivation plan (yearly planning)
export const carbonFarmingCultivationPlan = pgTable("carbon_farming_cultivation_plan", {
  id: uuid("id").primaryKey().defaultRandom(),
  carbonFarmingProjectId: uuid("carbon_farming_project_id").notNull().references(() => carbonFarmingProjects.id),
  parcelGroupId: varchar("parcel_group_id", { length: 100 }), // Group identifier for bulk planning
  
  // Year of cultivation
  planYear: integer("plan_year").notNull(), // 1, 2, 3... up to 8
  
  // Planned cultivation
  plannedCultivationType: varchar("planned_cultivation_type", { length: 100 }).notNull(), // References co2_absorption_rates.cultivation_type
  regime: varchar("regime", { length: 50 }).notNull().default('conventional'), // 'conventional' or 'biological'
  
  // Area planning
  plannedHectares: decimal("planned_hectares", { precision: 10, scale: 4 }),
  plannedPlantCount: integer("planned_plant_count"),
  affectedParcels: integer("affected_parcels"), // Number of parcels in this group
  
  // CO2 projections
  projectedCo2Absorption: decimal("projected_co2_absorption", { precision: 10, scale: 2 }), // tonnes
  projectedCarbonCredits: decimal("projected_carbon_credits", { precision: 10, scale: 2 }),
  
  // Tracking
  co2Segregata: decimal("co2_segregata", { precision: 10, scale: 2 }), // Sequestered CO2
  co2Emessa: decimal("co2_emessa", { precision: 10, scale: 2 }), // Emitted CO2
  netCo2: decimal("net_co2", { precision: 10, scale: 2 }), // Net CO2 (segregata - emessa)
  
  // GPS Coordinates - for automatic satellite thumbnail generation  
  latitude: decimal("latitude", { precision: 10, scale: 8 }), // GPS latitude (automatic geocoding)
  longitude: decimal("longitude", { precision: 11, scale: 8 }), // GPS longitude (automatic geocoding)
  
  // Satellite thumbnail caching (professional "super tech platform" feature)
  snapshotKey: varchar("snapshot_key", { length: 255 }), // Object storage key for permanent satellite snapshot
  snapshotUrl: varchar("snapshot_url", { length: 1024 }), // Direct URL to cached satellite thumbnail
  
  // Status
  status: varchar("status", { length: 50 }).default('planned'), // 'planned', 'active', 'completed', 'modified'
  actualCultivationType: varchar("actual_cultivation_type", { length: 100 }), // What was actually planted
  notes: text("notes"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Parcel grouping for efficient management
export const carbonFarmingParcelGroups = pgTable("carbon_farming_parcel_groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  carbonFarmingProjectId: uuid("carbon_farming_project_id").notNull().references(() => carbonFarmingProjects.id),
  groupId: varchar("group_id", { length: 100 }).notNull(), // e.g., "GRP-OLIVETO-001"
  
  // Group characteristics
  groupName: varchar("group_name", { length: 255 }).notNull(), // "Olivenhaine Nordseite"
  baseCultivationType: varchar("base_cultivation_type", { length: 100 }), // Current cultivation
  totalParcels: integer("total_parcels").notNull().default(0),
  totalHectares: decimal("total_hectares", { precision: 10, scale: 4 }),
  totalPlants: integer("total_plants"),
  
  // Aggregated CO2
  annualCo2Absorption: decimal("annual_co2_absorption", { precision: 10, scale: 2 }),
  
  // Metadata
  createdBy: varchar("created_by", { length: 100 }), // 'auto' or user ID
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Zod schemas for Carbon Farming
export const insertCarbonFarmingParcelDetailsSchema = createInsertSchema(carbonFarmingParcelDetails).omit({
  id: true,
  createdAt: true
});

export const insertCarbonFarmingProjectSchema = createInsertSchema(carbonFarmingProjects, {
  projectDurationYears: z.coerce.number().int().min(1, "Durata minima progetto: 1 anno"),
  status: z.enum(['draft', 'submitted', 'approved', 'active', 'completed']),
  dataImportMethod: z.enum(['manual', 'excel_import']).optional(),
  // Convert number coordinates to string for decimal database fields
  projectLatitude: z.number().transform(val => val.toString()).optional(),
  projectLongitude: z.number().transform(val => val.toString()).optional(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  submittedAt: true,
  approvedAt: true
});

export const insertCarbonFarmingParcelSchema = createInsertSchema(carbonFarmingParcels, {
  cropCategory: z.enum(['erbacee', 'arboree', 'agroforestali']),
  cropType: z.enum([
    // Erbacee
    'frumento', 'orzo', 'mais', 'riso', 'segale', 'avena', 'farro', 
    'sorgo', 'miglio', 'colza', 'quinoa', 'orticole', 'foraggere',
    'seminativo', // ✅ ADD: Default for generic agricultural land
    // Arboree
    'vigneto', 'oliveto', 'frutteto', 'caffe', 'cacao',
    // Agroforestali
    'boschi'
  ]),
  surfaceHa: z.coerce.number().positive().optional(),
  treeCount: z.coerce.number().int().positive().optional(), // Fixed: actual DB has treeCount, not plantCount
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true
});

// Schema for annual data
export const insertProjectAnnualDataSchema = createInsertSchema(projectAnnualData, {
  year: z.coerce.number().int().min(2020).max(2100),
  dataType: z.enum(['planned', 'actual']),
  verificationStatus: z.enum(['pending', 'verified', 'rejected']),
  actualSurfaceHa: z.coerce.number().positive().optional(),
  actualCO2Absorption: z.coerce.number().positive().optional(),
  biomassGrowthPercent: z.coerce.number().optional(),
  mortalityRate: z.coerce.number().min(0).max(100).optional()
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true
});

export type InsertCarbonFarmingProject = z.infer<typeof insertCarbonFarmingProjectSchema>;
export type CarbonFarmingProject = typeof carbonFarmingProjects.$inferSelect;
export type InsertCarbonFarmingParcelDetails = z.infer<typeof insertCarbonFarmingParcelDetailsSchema>;
export type CarbonFarmingParcelDetails = typeof carbonFarmingParcelDetails.$inferSelect;
export type InsertCarbonFarmingParcel = z.infer<typeof insertCarbonFarmingParcelSchema>;
export type CarbonFarmingParcel = typeof carbonFarmingParcels.$inferSelect;
export type InsertProjectAnnualData = z.infer<typeof insertProjectAnnualDataSchema>;
export type ProjectAnnualData = typeof projectAnnualData.$inferSelect;

// New CO2 Rates and Planning Types
export const insertCo2AbsorptionRateSchema = createInsertSchema(co2AbsorptionRates, {
  category: z.enum(['erbacee', 'arboree', 'agroforestali']),
  measurementUnit: z.enum(['ha', 'plant'])
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true
});

export const insertCarbonFarmingCultivationPlanSchema = createInsertSchema(carbonFarmingCultivationPlan, {
  planYear: z.coerce.number().int().min(1).max(8),
  regime: z.enum(['conventional', 'biological']),
  status: z.enum(['planned', 'active', 'completed', 'modified']).optional()
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true
});

export const insertCarbonFarmingParcelGroupSchema = createInsertSchema(carbonFarmingParcelGroups).omit({
  id: true,
  createdAt: true,
  updatedAt: true
});

// ✅ ZOD VALIDATION: Carbon Farming Import Rows with Minimum 1 Plant Rule
export const insertCarbonFarmingImportRowSchema = createInsertSchema(carbonFarmingImportRows).omit({
  id: true,
  createdAt: true,
  updatedAt: true
}).refine((data) => {
  // ✅ MINIMUM 1 PLANT RULE: If plantCount is provided and > 0, enforce minimum of 1
  if (data.plantCount !== undefined && data.plantCount !== null && data.plantCount < 1) {
    return false;
  }
  return true;
}, {
  message: "Plant count must be at least 1 for per-plant crops",
  path: ["plantCount"]
});

export type InsertCo2AbsorptionRate = z.infer<typeof insertCo2AbsorptionRateSchema>;
export type Co2AbsorptionRate = typeof co2AbsorptionRates.$inferSelect;
export type InsertCarbonFarmingCultivationPlan = z.infer<typeof insertCarbonFarmingCultivationPlanSchema>;
export type CarbonFarmingCultivationPlan = typeof carbonFarmingCultivationPlan.$inferSelect;
export type InsertCarbonFarmingParcelGroup = z.infer<typeof insertCarbonFarmingParcelGroupSchema>;
export type CarbonFarmingParcelGroup = typeof carbonFarmingParcelGroups.$inferSelect;
export type InsertCarbonFarmingImportRow = z.infer<typeof insertCarbonFarmingImportRowSchema>;
export type CarbonFarmingImportRow = typeof carbonFarmingImportRows.$inferSelect;

// ============================================
// UNIFIED PARCEL BATCH SYSTEM - Three Input Modes
// ============================================

// ParcelBatch Table - Batch-level information for unified parcel input
export const parcelBatches = pgTable("parcel_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  carbonFarmingProjectId: uuid("carbon_farming_project_id").notNull().references(() => carbonFarmingProjects.id),
  
  // Batch metadata
  batchName: varchar("batch_name", { length: 255 }).notNull(),
  inputMode: parcelInputModeEnum("input_mode").notNull(), // Type-safe enum for input modes
  importId: varchar("import_id", { length: 100 }), // Unique identifier for this import session
  
  // Source information
  sourceType: varchar("source_type", { length: 50 }), // 'excel_file', 'manual_entry', 'api_import'
  sourceFileName: varchar("source_file_name", { length: 500 }), // Original file name for excel imports
  sourceFileUrl: varchar("source_file_url", { length: 500 }), // Object storage URL
  
  // Batch statistics
  totalParcels: integer("total_parcels").notNull().default(0),
  totalSurfaceHa: decimal("total_surface_ha", { precision: 12, scale: 4 }).default('0'),
  totalPlantCount: integer("total_plant_count").default(0),
  totalCO2Absorption: decimal("total_co2_absorption", { precision: 12, scale: 4 }).default('0'),
  
  // Processing status
  status: varchar("status", { length: 50 }).notNull().default('draft'), // 'draft', 'processing', 'completed', 'error'
  processingStartedAt: timestamp("processing_started_at"),
  processingCompletedAt: timestamp("processing_completed_at"),
  errorMessage: text("error_message"),
  
  // GPS data aggregation
  boundingBox: jsonb("bounding_box"), // Geographic bounds for all parcels in batch
  centerLatitude: decimal("center_latitude", { precision: 10, scale: 8 }),
  centerLongitude: decimal("center_longitude", { precision: 11, scale: 8 }),
  
  // Metadata
  createdBy: varchar("created_by", { length: 100 }).notNull(),
  notes: text("notes"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ParcelInput Table - Individual parcel data supporting all three input modes
export const parcelInputs = pgTable("parcel_inputs", {
  id: uuid("id").primaryKey().defaultRandom(),
  batchId: uuid("batch_id").notNull().references(() => parcelBatches.id, { onDelete: "cascade" }),
  carbonFarmingProjectId: uuid("carbon_farming_project_id").notNull().references(() => carbonFarmingProjects.id),
  
  // Input mode context
  inputMode: parcelInputModeEnum("input_mode").notNull(), // Type-safe enum for input modes
  rowNumber: integer("row_number"), // Original row number for excel imports
  
  // ============================================
  // UNIVERSAL FIELDS - Used by all input modes
  // ============================================
  
  // Basic identification
  parcelName: varchar("parcel_name", { length: 255 }),
  
  // Agricultural data - CORE FIELDS for all modes
  cropType: varchar("crop_type", { length: 50 }).notNull(), // Required for all modes
  cropCategory: varchar("crop_category", { length: 50 }).notNull(), // 'erbacee', 'arboree', 'agroforestali'
  
  // Surface/Area data - FLEXIBLE for different modes
  surfaceHa: decimal("surface_ha", { precision: 10, scale: 4 }), // General surface area
  plantCount: integer("plant_count"), // For per_tree and arboree cultivation
  
  // Location data - GPS coordinates
  latitude: decimal("latitude", { precision: 10, scale: 8 }),
  longitude: decimal("longitude", { precision: 11, scale: 8 }),
  municipality: varchar("municipality", { length: 100 }),
  province: varchar("province", { length: 50 }),
  region: varchar("region", { length: 50 }),
  address: text("address"),
  
  // ============================================
  // EXCEL-SPECIFIC FIELDS - Only for Excel imports
  // ============================================
  
  // Complete cadastral identification (Italian land registry)
  foglio: varchar("foglio", { length: 20 }), // Sheet number
  particella: varchar("particella", { length: 20 }), // Parcel number
  subalterno: varchar("subalterno", { length: 20 }), // Sub-unit (optional)
  comune: varchar("comune", { length: 100 }), // Municipality (Italian)
  localita: varchar("localita", { length: 100 }), // Locality (optional)
  
  // Detailed surface measurements from cadastre
  superficieCatastale: decimal("superficie_catastale", { precision: 10, scale: 4 }),
  superficieUtile: decimal("superficie_utile", { precision: 10, scale: 4 }),
  
  // Agricultural quality details
  qualita: varchar("qualita", { length: 100 }), // Quality/Type from cadastre
  varieta: varchar("varieta", { length: 100 }), // Variety/Cultivar
  conduzione: varchar("conduzione", { length: 50 }), // Management type
  macrouso: varchar("macrouso", { length: 200 }), // Macro land use
  destinazione: varchar("destinazione", { length: 200 }), // Land destination
  
  // Owner information (from Excel)
  cuaa: varchar("cuaa", { length: 20 }), // CUAA fiscal code
  denominazione: varchar("denominazione", { length: 255 }), // Owner name
  
  // ============================================
  // PER-TREE SPECIFIC FIELDS - Tree cultivation
  // ============================================
  
  // Tree spacing for automated calculations
  rowSpacingM: decimal("row_spacing_m", { precision: 6, scale: 2 }), // Row spacing in meters
  plantSpacingM: decimal("plant_spacing_m", { precision: 6, scale: 2 }), // Plant spacing in meters
  treeCountSource: varchar("tree_count_source", { length: 20 }), // 'manual' or 'calculated'
  plantingDate: date("planting_date"),
  
  // Tree management details
  treeAge: integer("tree_age"), // Age of trees in years
  treeSpecies: varchar("tree_species", { length: 100 }), // Specific tree species
  
  // ============================================
  // MONOCULTURE SPECIFIC FIELDS - Large area cultivation
  // ============================================
  
  // Large area management
  fieldSize: decimal("field_size", { precision: 12, scale: 4 }), // Total field size for monoculture
  plantingDensity: decimal("planting_density", { precision: 8, scale: 2 }), // Plants per hectare
  irrigationSystem: varchar("irrigation_system", { length: 50 }), // Irrigation type
  soilType: varchar("soil_type", { length: 100 }), // Soil classification
  
  // ============================================
  // CO2 CALCULATION FIELDS - All modes
  // ============================================
  
  // CO2 absorption calculations
  co2AbsorptionRate: decimal("co2_absorption_rate", { precision: 10, scale: 4 }), // Rate per unit
  annualCO2Absorption: decimal("annual_co2_absorption", { precision: 10, scale: 2 }), // Total annual CO2
  calculationType: varchar("calculation_type", { length: 20 }), // 'per_hectare' | 'per_tree'
  
  // Advanced CO2 calculations
  co2Base: decimal("co2_base", { precision: 12, scale: 4 }), // Base CO2 before deductions
  co2AfterBuffer: decimal("co2_after_buffer", { precision: 12, scale: 4 }), // After 2% buffer
  co2Certifiable: decimal("co2_certifiable", { precision: 12, scale: 4 }), // After 5% guarantee fund
  
  // ============================================
  // VALIDATION & STATUS FIELDS
  // ============================================
  
  // Data validation
  isValidated: boolean("is_validated").notNull().default(false),
  validationErrors: jsonb("validation_errors"), // Array of validation error messages
  validationWarnings: jsonb("validation_warnings"), // Array of warnings
  
  // Processing status
  status: varchar("status", { length: 50 }).notNull().default('pending'), // 'pending', 'validated', 'processed', 'error'
  
  // Asset linking
  assetId: uuid("asset_id").references(() => companyAssets.id), // Link to company asset if exists
  
  // Notes and additional info
  notes: text("notes"),
  additionalData: jsonb("additional_data"), // Flexible field for mode-specific data
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ============================================
// ZOD VALIDATION SCHEMAS
// ============================================

// Base ParcelInput schema - supports all three input modes
export const baseParcelInputSchema = z.object({
  // Universal required fields
  inputMode: z.enum(['excel', 'per_tree', 'monoculture']),
  cropType: z.enum([
    // Erbacee
    'frumento', 'orzo', 'mais', 'riso', 'segale', 'avena', 'farro', 
    'sorgo', 'miglio', 'colza', 'quinoa', 'orticole', 'foraggere',
    // Arboree
    'vigneto', 'oliveto', 'frutteto', 'caffe', 'cacao',
    // Agroforestali
    'boschi'
  ]),
  cropCategory: z.enum(['erbacee', 'arboree', 'agroforestali']),
  
  // Universal optional fields
  parcelName: z.string().max(255).optional(),
  surfaceHa: z.coerce.number().positive().optional(),
  plantCount: z.coerce.number().int().positive().optional(),
  
  // Location fields
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  municipality: z.string().max(100).optional(),
  province: z.string().max(50).optional(),
  region: z.string().max(50).optional(),
  address: z.string().optional(),
  
  // Notes
  notes: z.string().optional(),
});

// Excel-specific validation
export const excelParcelInputSchema = baseParcelInputSchema.extend({
  inputMode: z.literal('excel'),
  
  // Required for Excel imports
  foglio: z.string().max(20),
  particella: z.string().max(20),
  comune: z.string().max(100),
  
  // Optional Excel fields
  subalterno: z.string().max(20).optional(),
  localita: z.string().max(100).optional(),
  superficieCatastale: z.coerce.number().positive().optional(),
  superficieUtile: z.coerce.number().positive().optional(),
  qualita: z.string().max(100).optional(),
  varieta: z.string().max(100).optional(),
  conduzione: z.string().max(50).optional(),
  macrouso: z.string().max(200).optional(),
  destinazione: z.string().max(200).optional(),
  cuaa: z.string().max(20).optional(),
  denominazione: z.string().max(255).optional(),
});

// Per-tree specific validation
export const perTreeParcelInputSchema = baseParcelInputSchema.extend({
  inputMode: z.literal('per_tree'),
  
  // Required for per-tree
  plantCount: z.coerce.number().int().positive().min(1, "Plant count must be at least 1"),
  
  // Optional per-tree fields
  rowSpacingM: z.coerce.number().positive().optional(),
  plantSpacingM: z.coerce.number().positive().optional(),
  treeCountSource: z.enum(['manual', 'calculated']).optional(),
  plantingDate: z.coerce.date().optional(),
  treeAge: z.coerce.number().int().min(0).max(100).optional(),
  treeSpecies: z.string().max(100).optional(),
});

// Monoculture specific validation
export const monocultureParcelInputSchema = baseParcelInputSchema.extend({
  inputMode: z.literal('monoculture'),
  
  // Required for monoculture
  surfaceHa: z.coerce.number().positive().min(0.1, "Surface area must be at least 0.1 hectares"),
  
  // Optional monoculture fields
  fieldSize: z.coerce.number().positive().optional(),
  plantingDensity: z.coerce.number().positive().optional(),
  irrigationSystem: z.string().max(50).optional(),
  soilType: z.string().max(100).optional(),
});

// Unified ParcelInput schema - discriminated union
export const parcelInputSchema = z.discriminatedUnion('inputMode', [
  excelParcelInputSchema,
  perTreeParcelInputSchema,
  monocultureParcelInputSchema
]);

// ParcelBatch schema
export const insertParcelBatchSchema = createInsertSchema(parcelBatches, {
  inputMode: z.enum(['excel', 'per_tree', 'monoculture']),
  status: z.enum(['draft', 'processing', 'completed', 'error']).optional(),
  totalParcels: z.coerce.number().int().min(0).optional(),
  totalSurfaceHa: z.coerce.number().min(0).optional(),
  totalPlantCount: z.coerce.number().int().min(0).optional(),
  totalCO2Absorption: z.coerce.number().min(0).optional(),
  centerLatitude: z.coerce.number().min(-90).max(90).optional(),
  centerLongitude: z.coerce.number().min(-180).max(180).optional(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true
});

// Complete ParcelInput schema for database insertion
export const insertParcelInputSchema = createInsertSchema(parcelInputs, {
  inputMode: z.enum(['excel', 'per_tree', 'monoculture']),
  cropCategory: z.enum(['erbacee', 'arboree', 'agroforestali']),
  cropType: z.enum([
    // Erbacee
    'frumento', 'orzo', 'mais', 'riso', 'segale', 'avena', 'farro', 
    'sorgo', 'miglio', 'colza', 'quinoa', 'orticole', 'foraggere',
    // Arboree
    'vigneto', 'oliveto', 'frutteto', 'caffe', 'cacao',
    // Agroforestali
    'boschi'
  ]),
  status: z.enum(['pending', 'validated', 'processed', 'error']).optional(),
  surfaceHa: z.coerce.number().positive().optional(),
  plantCount: z.coerce.number().int().positive().optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  treeCountSource: z.enum(['manual', 'calculated']).optional(),
  calculationType: z.enum(['per_hectare', 'per_tree']).optional(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true
});

// ============================================
// TYPESCRIPT TYPES
// ============================================

// Basic types
export type ParcelInput = z.infer<typeof parcelInputSchema>;
export type ExcelParcelInput = z.infer<typeof excelParcelInputSchema>;
export type PerTreeParcelInput = z.infer<typeof perTreeParcelInputSchema>;
export type MonocultureParcelInput = z.infer<typeof monocultureParcelInputSchema>;

// Database types
export type InsertParcelBatch = z.infer<typeof insertParcelBatchSchema>;
export type ParcelBatch = typeof parcelBatches.$inferSelect;
export type InsertParcelInput = z.infer<typeof insertParcelInputSchema>;
export type ParcelInputRecord = typeof parcelInputs.$inferSelect;

// Composite types for API usage
export type ParcelBatchWithInputs = ParcelBatch & {
  parcelInputs: ParcelInputRecord[];
};

export type ParcelBatchSummary = {
  batchId: string;
  batchName: string;
  inputMode: 'excel' | 'per_tree' | 'monoculture';
  totalParcels: number;
  totalSurfaceHa: number;
  totalPlantCount: number;
  totalCO2Absorption: number;
  status: 'draft' | 'processing' | 'completed' | 'error';
  createdAt: Date;
};

export type InsertDigitalContract = z.infer<typeof insertDigitalContractSchema>;
export type DigitalContract = typeof digitalContracts.$inferSelect;
export type InsertContractTemplate = z.infer<typeof insertContractTemplateSchema>;
export type ContractTemplate = typeof contractTemplates.$inferSelect;
export type InsertProjectContract = z.infer<typeof insertProjectContractSchema>;
export type ProjectContract = typeof projectContracts.$inferSelect;
export type InsertUserTwoFactorAuth = z.infer<typeof insertUserTwoFactorAuthSchema>;
export type UserTwoFactorAuth = typeof userTwoFactorAuth.$inferSelect;
export type InsertContractPage = z.infer<typeof insertContractPageSchema>;
export type ContractPage = typeof contractPages.$inferSelect;

// Payment receipts table for invoice management
export const paymentReceipts = pgTable("payment_receipts", {
  id: varchar("id").primaryKey(),
  companyId: varchar("company_id").notNull().references(() => companies.id),
  
  // File information (match database)
  fileName: varchar("file_name", { length: 500 }),
  filePath: varchar("file_path", { length: 500 }), // Object storage path
  fileSize: integer("file_size").notNull(), // Size in bytes
  mimeType: varchar("mime_type", { length: 100 }), // e.g., 'image/jpeg', 'application/pdf'
  
  // Receipt details (match database)
  receiptType: varchar("receipt_type", { length: 100 }),
  description: text("description"),
  amount: decimal("amount", { precision: 10, scale: 2 }),
  receiptNumber: varchar("receipt_number", { length: 100 }), // Invoice number
  receiptDate: date("receipt_date"),
  
  // ✅ CRITICAL: Add status column for payment workflow
  status: varchar("status", { length: 20 }).notNull().default('pending'), // pending, approved, rejected
  currency: varchar("currency", { length: 10 }),
  
  // Project relationship
  projectId: varchar("project_id", { length: 255 }),
  
  // Audit trail
  uploadedBy: varchar("uploaded_by", { length: 255 }),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ============================================
// ALPHA INVOICING SYSTEM - Consolidated invoices to Fagri Digital
// ISOLATED: Only for Alpha@ALPHAG8.COM - External accountant
// ============================================

// Alpha Invoices - Consolidated invoices from Alpha to Fagri Digital
export const alphaInvoices = pgTable("alpha_invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Invoice identification
  invoiceNumber: varchar("invoice_number", { length: 50 }).notNull().unique(), // e.g., "ALPHA-2025-001"
  
  // Invoice dates
  issueDate: date("issue_date").notNull(), // When invoice was created
  dueDate: date("due_date").notNull(), // When Fagri should pay
  sentAt: timestamp("sent_at"), // When invoice was sent to Fagri
  paidAt: timestamp("paid_at"), // When Fagri paid Alpha
  
  // Invoice status workflow
  status: varchar("status", { length: 20 }).notNull().default('draft'), // 'draft', 'sent', 'paid', 'overdue'
  
  // Financial details
  totalAmount: decimal("total_amount", { precision: 12, scale: 2 }).notNull().default('0.00'), // Sum of all line items
  vatAmount: decimal("vat_amount", { precision: 12, scale: 2 }), // Optional VAT
  currency: varchar("currency", { length: 10 }).notNull().default('EUR'),
  
  // Reminder system
  reminderLeadDays: integer("reminder_lead_days").notNull().default(14), // Days before due date to remind (default 14)
  nextReminderDate: date("next_reminder_date"), // Calculated: dueDate - reminderLeadDays
  lastReminderSent: timestamp("last_reminder_sent"), // When last reminder was shown
  
  // Notes and metadata
  notes: text("notes"), // Alpha's private notes for this invoice
  pdfFileName: varchar("pdf_file_name", { length: 500 }), // Optional: uploaded PDF invoice
  pdfFilePath: varchar("pdf_file_path", { length: 500 }), // Object storage path
  
  // Audit trail
  createdBy: varchar("created_by", { length: 255 }).notNull().default('alpha@alphag8.com'),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Alpha Invoice Items - Junction table linking invoices to certificates (line items)
export const alphaInvoiceItems = pgTable("alpha_invoice_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Relationships
  invoiceId: uuid("invoice_id").notNull().references(() => alphaInvoices.id, { onDelete: 'cascade' }),
  
  // Certificate reference - blockchain certificates that were paid by companies
  certificateId: uuid("certificate_id").references(() => corporateCertificates.id),
  
  // Legacy project references (kept for backward compatibility)
  renewableEnergyProjectId: uuid("renewable_energy_project_id").references(() => renewableEnergyProjects.id),
  carbonFarmingProjectId: uuid("carbon_farming_project_id").references(() => carbonFarmingProjects.id),
  
  // Snapshot of company data at time of invoicing (immutable)
  companyName: varchar("company_name", { length: 255 }).notNull(),
  companyVat: varchar("company_vat", { length: 50 }),
  companyCity: varchar("company_city", { length: 100 }),
  companyDigitalFingerprint: varchar("company_digital_fingerprint", { length: 50 }), // FAGRI-DF-YYYY-MM-XXXXXXXX
  
  // Certificate snapshots (immutable) - Both KYC and Conformity certificate numbers
  kycCertificateNumber: varchar("kyc_certificate_number", { length: 100 }), // EUFD2025-001-XXXXXXXXXXXXX
  conformityCertificateNumber: varchar("conformity_certificate_number", { length: 100 }), // FAGRI-CERT-XXXXXXXXXXXXX
  
  // Certificate/Project details snapshot
  projectType: varchar("project_type", { length: 50 }).notNull(), // 'certificate', 'renewable_energy', 'carbon_farming'
  projectTitle: varchar("project_title", { length: 500 }),
  
  // Financial details for this line item
  feeAmount: decimal("fee_amount", { precision: 10, scale: 2 }).notNull(), // Amount for this specific certificate/project (42.00 EUR for blockchain certificates)
  invoiceLineAmount: decimal("invoice_line_amount", { precision: 10, scale: 2 }), // Snapshot of line amount at time of invoicing (immutable for audit trail)
  
  // Optional memo per line item
  memo: text("memo"), // Optional note for this specific item
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  // CRITICAL: Prevent double-invoicing the same certificate or project
  uniqueCertificate: uniqueIndex("unique_certificate_invoice").on(table.certificateId).where(sql`${table.certificateId} IS NOT NULL`),
  uniqueRenewableProject: uniqueIndex("unique_renewable_project_invoice").on(table.renewableEnergyProjectId).where(sql`${table.renewableEnergyProjectId} IS NOT NULL`),
  uniqueCarbonProject: uniqueIndex("unique_carbon_project_invoice").on(table.carbonFarmingProjectId).where(sql`${table.carbonFarmingProjectId} IS NOT NULL`),
}));

// Project Documents table for renewable energy project documentation (EUFD2025-001 compliant)
export const projectDocuments = pgTable("project_documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Project relationship (supports both renewable energy and carbon farming projects)
  renewableEnergyProjectId: uuid("renewable_energy_project_id").references(() => renewableEnergyProjects.id),
  carbonFarmingProjectId: uuid("carbon_farming_project_id").references(() => carbonFarmingProjects.id),
  
  // Document type as per EUFD2025-001 requirements
  documentType: varchar("document_type", { length: 100 }).notNull(), // 'photo_documentation', 'technical_specs', 'environmental_assessment', 'cost_analysis', 'permits'
  documentCategory: varchar("document_category", { length: 50 }).notNull().default('audit'), // 'audit', 'certification', 'technical'
  
  // File information
  fileName: varchar("file_name", { length: 500 }).notNull(),
  filePath: varchar("file_path", { length: 500 }).notNull(), // Object storage path
  fileSize: integer("file_size").notNull(), // Size in bytes
  mimeType: varchar("mime_type", { length: 100 }).notNull(), // e.g., 'image/jpeg', 'application/pdf'
  
  // Description and notes
  description: text("description"),
  notes: text("notes"),
  
  // Upload tracking - Future-proof for customer uploads
  uploadedById: varchar("uploaded_by_id").notNull(), // User ID
  uploadedByRole: varchar("uploaded_by_role", { length: 20 }).notNull(), // 'team', 'customer', 'admin'
  uploadedByName: varchar("uploaded_by_name", { length: 255 }).notNull(), // Display name
  uploadedByCompany: varchar("uploaded_by_company", { length: 255 }), // Company name if customer uploaded
  uploadedByEmail: varchar("uploaded_by_email", { length: 255 }).notNull(),
  
  // Document status
  status: varchar("status", { length: 50 }).notNull().default('uploaded'), // 'uploaded', 'verified', 'rejected', 'archived'
  verifiedAt: timestamp("verified_at"),
  verifiedBy: varchar("verified_by", { length: 255 }),
  rejectionReason: text("rejection_reason"),
  
  // Audit trail
  isDeleted: boolean("is_deleted").notNull().default(false), // Soft delete for audit trail
  deletedAt: timestamp("deleted_at"),
  deletedBy: varchar("deleted_by", { length: 255 }),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Zod schemas for project documents
export const insertProjectDocumentSchema = createInsertSchema(projectDocuments, {
  documentType: z.string().min(1, "Document type required"),
  fileName: z.string().min(1, "File name required"),
  filePath: z.string().min(1, "File path required"),
  fileSize: z.number().min(1, "File size required"),
  mimeType: z.string().min(1, "MIME type required"),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  verifiedAt: true,
  deletedAt: true,
});

export type InsertProjectDocument = z.infer<typeof insertProjectDocumentSchema>;
export type ProjectDocument = typeof projectDocuments.$inferSelect;

// Zod schemas for payment receipts
export const insertPaymentReceiptSchema = createInsertSchema(paymentReceipts, {
  fileName: z.string().min(1, "Dateiname erforderlich").optional(),
  filePath: z.string().min(1, "Dateipfad erforderlich").optional(),
  amount: z.coerce.number().positive("Betrag muss positiv sein").optional(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true
});

export type InsertPaymentReceipt = z.infer<typeof insertPaymentReceiptSchema>;
export type PaymentReceipt = typeof paymentReceipts.$inferSelect;

// ============================================
// ALPHA INVOICING SYSTEM - Zod Schemas & Types
// ============================================

// Zod schemas for Alpha Invoices
export const insertAlphaInvoiceSchema = createInsertSchema(alphaInvoices, {
  invoiceNumber: z.string().min(1, "Invoice number required"),
  issueDate: z.string().min(1, "Issue date required"),
  dueDate: z.string().min(1, "Due date required"),
  totalAmount: z.coerce.number().nonnegative("Total amount must be non-negative"),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  sentAt: true,
  paidAt: true,
  lastReminderSent: true,
});

export const updateAlphaInvoiceSchema = insertAlphaInvoiceSchema.partial();

export type InsertAlphaInvoice = z.infer<typeof insertAlphaInvoiceSchema>;
export type UpdateAlphaInvoice = z.infer<typeof updateAlphaInvoiceSchema>;
export type AlphaInvoice = typeof alphaInvoices.$inferSelect;

// Zod schemas for Alpha Invoice Items
export const insertAlphaInvoiceItemSchema = createInsertSchema(alphaInvoiceItems, {
  invoiceId: z.string().uuid("Valid invoice ID required"),
  companyName: z.string().min(1, "Company name required"),
  projectType: z.enum(['renewable_energy', 'carbon_farming']),
  feeAmount: z.coerce.number().positive("Fee amount must be positive"),
}).omit({
  id: true,
  createdAt: true,
});

export type InsertAlphaInvoiceItem = z.infer<typeof insertAlphaInvoiceItemSchema>;
export type AlphaInvoiceItem = typeof alphaInvoiceItems.$inferSelect;

// ============================================
// ITALIAN MUNICIPALITIES - PLZ-Based Municipality System  
// ============================================
export const italianMunicipalities = pgTable("italian_municipalities", {
  id: serial("id").primaryKey(),
  municipality: varchar("municipality", { length: 100 }).notNull(), // Roma, Milano, Napoli
  province: varchar("province", { length: 2 }).notNull(),           // RM, MI, NA  
  region: varchar("region", { length: 50 }).notNull(),             // Lazio, Lombardia, Campania
  postalCode: varchar("postal_code", { length: 5 }).notNull(),     // 00100, 20100, 80100
  cadastralCode: varchar("cadastral_code", { length: 4 }),         // H501, F205, F839 (for official references)
  population: integer("population"),                                // Optional: for sorting by size
  createdAt: timestamp("created_at").defaultNow(),
});

// Zod schema for Italian municipalities
export const insertItalianMunicipalitySchema = createInsertSchema(italianMunicipalities).omit({
  id: true,
  createdAt: true,
});

export type InsertItalianMunicipality = z.infer<typeof insertItalianMunicipalitySchema>;
export type ItalianMunicipality = typeof italianMunicipalities.$inferSelect;

// ============================================
// SMART GEOLOCATION CACHE - Google API Integration  
// ============================================
export const geoLocationCache = pgTable("geo_location_cache", {
  id: serial("id").primaryKey(),
  
  // Input normalization for smart matching
  inputText: varchar("input_text", { length: 500 }).notNull().unique(), // Original input from user
  normalizedInput: varchar("normalized_input", { length: 500 }).notNull(), // Normalized for matching
  
  // Google API Response Data
  latitude: decimal("latitude", { precision: 10, scale: 8 }).notNull(),   // Precise coordinates
  longitude: decimal("longitude", { precision: 11, scale: 8 }).notNull(),  // Precise coordinates
  
  // Structured address components
  municipality: varchar("municipality", { length: 100 }).notNull(),
  province: varchar("province", { length: 50 }).notNull(),
  region: varchar("region", { length: 50 }).notNull(),
  postalCode: varchar("postal_code", { length: 10 }),
  country: varchar("country", { length: 50 }).notNull().default('Italia'),
  
  // Additional Google API data
  googlePlaceId: varchar("google_place_id", { length: 255 }), // Google's unique place identifier
  addressType: varchar("address_type", { length: 100 }), // 'street_address', 'locality', 'administrative_area'
  
  // Italian-specific data
  cadastralCode: varchar("cadastral_code", { length: 10 }), // Codice Catastale
  istatCode: varchar("istat_code", { length: 10 }), // ISTAT municipality code
  
  // Performance & Quality metrics
  confidenceScore: decimal("confidence_score", { precision: 3, scale: 2 }).default('1.0'), // 0.0-1.0 Google confidence
  usageCount: integer("usage_count").notNull().default(1), // Popularity tracking
  lastUsed: timestamp("last_used").defaultNow(),
  
  // Cache metadata
  googleApiVersion: varchar("google_api_version", { length: 20 }).default('v1'), // API version tracking
  dataSource: varchar("data_source", { length: 50 }).notNull().default('google_geocoding'), // 'google_geocoding', 'manual_entry'
  isVerified: boolean("is_verified").default(false), // Human verification flag
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Enhanced location data type for projects
export interface ProjectLocationData {
  coordinates: {
    latitude: number;
    longitude: number;
  };
  address: {
    municipality: string;
    province: string;
    region: string;
    postalCode?: string;
    country: string;
  };
  metadata: {
    googlePlaceId?: string;
    cadastralCode?: string;
    confidenceScore: number;
    addressType?: string;
  };
}

// Zod schemas for geo location cache
export const insertGeoLocationCacheSchema = createInsertSchema(geoLocationCache, {
  inputText: z.string().min(3, "Standort muss mindestens 3 Zeichen haben"),
  latitude: z.coerce.number().min(-90).max(90, "Ungültiger Breitengrad"),
  longitude: z.coerce.number().min(-180).max(180, "Ungültiger Längengrad"),
  municipality: z.string().min(1, "Gemeinde erforderlich"),
  province: z.string().min(1, "Provinz erforderlich"),
  region: z.string().min(1, "Region erforderlich"),
  confidenceScore: z.coerce.number().min(0).max(1).default(1.0),
  usageCount: z.coerce.number().int().positive().default(1),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastUsed: true,
});

export type InsertGeoLocationCache = z.infer<typeof insertGeoLocationCacheSchema>;
export type GeoLocationCache = typeof geoLocationCache.$inferSelect;

// ============================================
// UNIFIED PROJECT CERTIFICATE SUMMARY DTO
// ============================================

export interface ProjectCertificateSummary {
  id: string;
  projectId: string;
  companyId: string;
  projectType: 'renewable_energy' | 'carbon_farming';
  
  // Core project info
  title: string;
  status: string;
  
  // Certificate status (unified logic)
  paymentStatus: 'pending' | 'awaiting' | 'paid' | 'received';
  certificateType: 'draft' | 'final';
  certificateStatus: 'provisional' | 'active' | 'expired';
  
  // Payment & receipt tracking
  paymentConfirmed: boolean;
  receiptUploaded: boolean;
  receiptFileName?: string;
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;
  paymentConfirmedAt?: Date;
}

// Helper function to build consistent certificate summary from project data
export function buildProjectCertificateSummary(
  project: RenewableEnergyProject | CarbonFarmingProject,
  projectType: 'renewable_energy' | 'carbon_farming'
): ProjectCertificateSummary {
  // Unified certificate status logic
  const getCertificateStatus = (paymentStatus: string, certificateType: string): 'provisional' | 'active' | 'expired' => {
    if (paymentStatus === 'paid' || paymentStatus === 'received') {
      return 'active';
    }
    // For draft certificates or unpaid projects
    return 'provisional';
  };
  
  // Handle renewable energy projects
  if (projectType === 'renewable_energy') {
    const renewableProject = project as RenewableEnergyProject;
    return {
      id: renewableProject.id,
      projectId: renewableProject.projectId,
      companyId: renewableProject.companyId,
      projectType: 'renewable_energy',
      title: `${renewableProject.plantType?.toUpperCase()} - ${renewableProject.plantPowerKw}KW`,
      status: renewableProject.status,
      paymentStatus: (renewableProject.paymentStatus as 'pending' | 'awaiting' | 'paid' | 'received') || 'pending',
      certificateType: (renewableProject.certificateType as 'draft' | 'final') || 'draft',
      certificateStatus: getCertificateStatus(
        renewableProject.paymentStatus || 'pending', 
        renewableProject.certificateType || 'draft'
      ),
      paymentConfirmed: renewableProject.paymentConfirmed || false,
      receiptUploaded: renewableProject.receiptUploaded || false,
      receiptFileName: renewableProject.receiptFileName || undefined,
      createdAt: renewableProject.createdAt!,
      updatedAt: renewableProject.updatedAt!,
      paymentConfirmedAt: renewableProject.paymentConfirmedAt || undefined,
    };
  }
  
  // Handle carbon farming projects
  const carbonProject = project as CarbonFarmingProject;
  return {
    id: carbonProject.id,
    projectId: carbonProject.projectId,
    companyId: carbonProject.companyId,
    projectType: 'carbon_farming',
    title: `${carbonProject.cultivationType?.toUpperCase()} - ${carbonProject.projectName}`,
    status: carbonProject.status,
    paymentStatus: carbonProject.paymentConfirmed ? 'paid' : 'pending', // Derive from paymentConfirmed
    certificateType: carbonProject.status === 'approved' ? 'final' : 'draft', // Derive from status
    certificateStatus: getCertificateStatus(
      carbonProject.paymentConfirmed ? 'paid' : 'pending',
      carbonProject.status === 'approved' ? 'final' : 'draft'
    ),
    paymentConfirmed: carbonProject.paymentConfirmed || false,
    receiptUploaded: carbonProject.receiptUploaded || false,
    receiptFileName: carbonProject.receiptFileName || undefined,
    createdAt: carbonProject.createdAt!,
    updatedAt: carbonProject.updatedAt!,
    paymentConfirmedAt: carbonProject.paymentConfirmedAt || undefined,
  };
}

// ============================================
// GPS SYSTEM TYPES - Shared between V1 and V2
// ============================================

/**
 * Basic GPS coordinates interface
 * Used for single point locations (buildings, markers)
 */
export interface Coordinates {
  lat: number;
  lng: number;
}

/**
 * Extended polygon point with unique identifier
 * Used for polygon/area drawing (terreni fields)
 */
export interface PolygonPoint {
  id: string;
  lat: number;
  lng: number;
}

/**
 * GPS data structure for form persistence
 * Supports both point mode (buildings) and polygon mode (fields)
 */
export interface GpsData {
  type: 'point' | 'polygon';
  coordinates: Coordinates[] | PolygonPoint[];
}

/**
 * Zod schemas for GPS data validation
 */
export const coordinatesSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const polygonPointSchema = z.object({
  id: z.string(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const gpsDataSchema = z.object({
  type: z.enum(['point', 'polygon']),
  coordinates: z.union([
    z.array(coordinatesSchema),
    z.array(polygonPointSchema),
  ]),
});

// Type exports for TypeScript inference
export type CoordinatesType = z.infer<typeof coordinatesSchema>;
export type PolygonPointType = z.infer<typeof polygonPointSchema>;
export type GpsDataType = z.infer<typeof gpsDataSchema>;

// ============================================
// LEGAL REPRESENTATIVES SYSTEM - Insert/Select Schemas
// ============================================

// Legal Representatives insert schema (for adding new representatives)
export const insertLegalRepresentativeSchema = createInsertSchema(legalRepresentatives).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  digitalFingerprint: true, // Auto-generated
  totpQrCode: true, // Auto-generated  
  totpVerifiedAt: true, // Auto-generated
  lastLoginAt: true, // Auto-generated
  loginAttempts: true, // Auto-generated
  lockedUntil: true, // Auto-generated
});

export type InsertLegalRepresentative = z.infer<typeof insertLegalRepresentativeSchema>;
export type LegalRepresentative = typeof legalRepresentatives.$inferSelect;

// ============================================
// EUFD GOVERNANCE SYSTEM - Relational Catalog Management
// ============================================

/**
 * EUFD Crop Master - Single Source of Truth for EUFD2025-001 Catalog
 * Versioned, append-only catalog entries for audit compliance
 */
export const eufdCropMaster = pgTable("eufd_crop_master", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Version control for regulatory updates
  version: varchar("version", { length: 50 }).notNull(), // e.g., "EUFD-FINAL-NOV-2025"
  
  // Core crop identification
  cropKey: varchar("crop_key", { length: 100 }).notNull(), // e.g., "frumento", "oliveto"
  italianName: varchar("italian_name", { length: 200 }).notNull(), // e.g., "Frumento", "Oliveto"
  
  // EUFD classification
  category: varchar("category", { length: 100 }).notNull(), // COLTURE_AGRARIE_ERBACEE, COLTURE_AGRARIE_ARBOREE, COLTURE_AGROFORESTALI
  subcategory: varchar("subcategory", { length: 100 }), // ORTICOLE_INDUSTRIALI, FORAGGERE, FRUTTETO
  
  // CO2 base parameters
  baseRateTons: decimal("base_rate_tons", { precision: 10, scale: 4 }).notNull(), // CO2 tons per unit
  unit: varchar("unit", { length: 10 }).notNull(), // 'ha' or 'plant'
  
  // Audit trail
  sourceReference: varchar("source_reference", { length: 500 }), // "Allegato C, Zeile 1267"
  effectiveDate: date("effective_date").notNull(), // When this version became effective
  complianceFlags: jsonb("compliance_flags"), // Additional regulatory metadata
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // Unique index for version + cropKey combination
  versionCropKeyIdx: index("eufd_crop_master_version_crop_key_idx").on(table.version, table.cropKey),
  // Index for category lookups
  categoryIdx: index("eufd_crop_master_category_idx").on(table.category),
}));

/**
 * EUFD Crop Synonym Variants - Normalized Mapping Table
 * Maps Excel input variations to official EUFD cropKey
 */
export const eufdCropSynonymVariants = pgTable("eufd_crop_synonym_variants", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Foreign key to crop master
  cropId: uuid("crop_id").notNull().references(() => eufdCropMaster.id, { onDelete: 'cascade' }),
  
  // Synonym data
  variantText: varchar("variant_text", { length: 300 }).notNull(), // e.g., "780-TARE", "GRANO", "WHEAT"
  normalizedText: varchar("normalized_text", { length: 300 }).notNull(), // Lowercase, no accents, trimmed
  
  // Mapping metadata
  confidenceLevel: varchar("confidence_level", { length: 20 }).notNull().default('exact'), // 'exact' or 'fuzzy'
  provenance: varchar("provenance", { length: 100 }).notNull(), // 'official_catalog', 'user_added', 'admin_override'
  
  // Audit trail
  addedBy: varchar("added_by", { length: 100 }), // Digital fingerprint or 'system'
  addedReason: text("added_reason"), // Why was this synonym added?
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  // Trigram index for fuzzy text search
  normalizedTextIdx: index("eufd_synonym_normalized_text_idx").on(table.normalizedText),
  // Foreign key index for joins
  cropIdIdx: index("eufd_synonym_crop_id_idx").on(table.cropId),
}));

/**
 * EUFD Classification Rules - Multi-Field Crop Recognition Logic
 * Encodes business rules from STANDARD FAGRI DIGITAL for crop classification
 */
export const eufdClassificationRules = pgTable("eufd_classification_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Rule identification
  ruleName: varchar("rule_name", { length: 200 }).notNull(),
  ruleDescription: text("rule_description"),
  priority: integer("priority").notNull().default(100), // Lower number = higher priority
  
  // Pattern matching (SQL LIKE patterns or RegEx)
  macrousoPattern: varchar("macrouso_pattern", { length: 300 }), // e.g., "%PASCOLO%"
  qualitaPattern: varchar("qualita_pattern", { length: 300 }), // e.g., "%TARE%"
  conduzionePattern: varchar("conduzione_pattern", { length: 300 }), // e.g., "PROPRIETA%"
  surfaceTypePattern: varchar("surface_type_pattern", { length: 100 }), // e.g., "CATASTALE", "UTILE"
  
  // Target crop mapping
  cropId: uuid("crop_id").notNull().references(() => eufdCropMaster.id),
  
  // Eligibility calculation formula
  eligibilityFormula: text("eligibility_formula"), // e.g., "superficie_utile * 0.8" for 20% TARA
  
  // Rule status
  isActive: boolean("is_active").notNull().default(true),
  validFrom: date("valid_from").notNull(),
  validTo: date("valid_to"),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // Composite index for rule lookup
  rulePatternIdx: index("eufd_rule_pattern_idx").on(table.macrousoPattern, table.qualitaPattern),
  // Index for active rules only
  activeRulesIdx: index("eufd_rule_active_idx").on(table.isActive, table.validFrom),
}));

/**
 * EUFD CO2 Factors History - Temporal Tracking of Rate Changes
 * Maintains historical CO2 factor values for audit and recalculation
 */
export const eufdCo2FactorsHistory = pgTable("eufd_co2_factors_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Foreign key to crop master
  cropId: uuid("crop_id").notNull().references(() => eufdCropMaster.id, { onDelete: 'cascade' }),
  
  // Version tracking
  version: varchar("version", { length: 50 }).notNull(), // e.g., "EUFD-FINAL-NOV-2025"
  
  // CO2 factor data
  baseRateTons: decimal("base_rate_tons", { precision: 10, scale: 4 }).notNull(),
  unit: varchar("unit", { length: 10 }).notNull(), // 'ha' or 'plant'
  
  // Validity period
  validFrom: date("valid_from").notNull(),
  validTo: date("valid_to"), // NULL = currently valid
  
  // Change audit
  changeReason: text("change_reason"), // Why was this factor updated?
  changedBy: varchar("changed_by", { length: 100 }), // Digital fingerprint
  regulatoryReference: varchar("regulatory_reference", { length: 500 }), // ISO standard, law reference
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  // Partial index for active factors only
  activeFactorsIdx: index("eufd_co2_active_factors_idx")
    .on(table.cropId, table.validFrom)
    .where(sql`valid_to IS NULL`),
  // Index for version lookups
  versionIdx: index("eufd_co2_version_idx").on(table.version),
}));

// ============================================
// COMMUNICATIONS SYSTEM - Professional Internal Messaging & Task Management
// ============================================

/**
 * Communication Threads - Conversation containers
 * Each thread can be: direct message (1-1), group chat, project-based, or company-based
 */
export const communicationThreads = pgTable("communication_threads", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Thread identification
  subject: varchar("subject", { length: 255 }), // Optional subject/title
  threadType: varchar("thread_type", { length: 50 }).notNull().default('direct'), // 'direct', 'group', 'project', 'company', 'broadcast'
  
  // Context linking (optional - links thread to project/company)
  contextType: varchar("context_type", { length: 50 }), // 'project', 'company', null for general
  contextId: uuid("context_id"), // References projects.id or companies.id
  
  // Thread metadata
  isUrgent: boolean("is_urgent").notNull().default(false), // Priority flag
  isArchived: boolean("is_archived").notNull().default(false),
  lastMessageAt: timestamp("last_message_at"), // For sorting threads by recent activity
  
  // Creator
  createdByUserId: varchar("created_by_user_id").notNull().references(() => users.id),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // Index for listing user's threads (via participants join)
  threadTypeIdx: index("comm_thread_type_idx").on(table.threadType),
  contextIdx: index("comm_thread_context_idx").on(table.contextType, table.contextId),
  lastMessageIdx: index("comm_thread_last_message_idx").on(table.lastMessageAt),
  urgentIdx: index("comm_thread_urgent_idx").on(table.isUrgent).where(sql`is_urgent = true`),
}));

/**
 * Thread Participants - Who has access to each thread
 * Manages permissions and thread membership
 */
export const threadParticipants = pgTable("thread_participants", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  threadId: uuid("thread_id").notNull().references(() => communicationThreads.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // Participant role in thread
  participantRole: varchar("participant_role", { length: 50 }).notNull().default('member'), // 'owner', 'admin', 'member'
  
  // Notification preferences per thread
  muteNotifications: boolean("mute_notifications").notNull().default(false),
  
  // Last read tracking
  lastReadAt: timestamp("last_read_at"),
  
  // Timestamps
  joinedAt: timestamp("joined_at").defaultNow(),
}, (table) => ({
  // Composite unique: one user can only join a thread once
  threadUserUnique: index("thread_participants_thread_user_unique").on(table.threadId, table.userId),
  // Index for fetching user's threads
  userThreadsIdx: index("thread_participants_user_idx").on(table.userId),
}));

/**
 * Messages - All messages in threads
 * Supports text, system messages, and task assignments
 */
export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  threadId: uuid("thread_id").notNull().references(() => communicationThreads.id, { onDelete: 'cascade' }),
  senderUserId: varchar("sender_user_id").notNull().references(() => users.id), // Who sent it
  
  // Message content
  messageBody: text("message_body").notNull(),
  messageType: varchar("message_type", { length: 50 }).notNull().default('text'), // 'text', 'task', 'system', 'file'
  
  // Task integration (if messageType = 'task')
  taskId: uuid("task_id").references(() => tasks.id), // Links to existing tasks table
  
  // Message metadata
  isEdited: boolean("is_edited").notNull().default(false),
  editedAt: timestamp("edited_at"),
  isDeleted: boolean("is_deleted").notNull().default(false), // Soft delete
  deletedAt: timestamp("deleted_at"),
  
  // Reply/threading (self-reference)
  replyToMessageId: uuid("reply_to_message_id"),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  // Index for fetching thread messages (sorted by time)
  threadMessagesIdx: index("messages_thread_idx").on(table.threadId, table.createdAt),
  senderIdx: index("messages_sender_idx").on(table.senderUserId),
  taskIdx: index("messages_task_idx").on(table.taskId),
  // Self-referencing foreign key defined separately
  replyToMessageFk: index("messages_reply_to_idx").on(table.replyToMessageId),
}));

/**
 * Message Attachments - Files shared in messages
 * Stores references to files in object storage
 */
export const messageAttachments = pgTable("message_attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  messageId: uuid("message_id").notNull().references(() => messages.id, { onDelete: 'cascade' }),
  
  // File metadata
  fileName: varchar("file_name", { length: 255 }).notNull(),
  fileType: varchar("file_type", { length: 100 }).notNull(), // MIME type
  fileSize: integer("file_size").notNull(), // Bytes
  fileUrl: varchar("file_url", { length: 500 }).notNull(), // Object storage URL
  
  // File categorization
  attachmentType: varchar("attachment_type", { length: 50 }).notNull().default('document'), // 'document', 'image', 'video', 'other'
  
  // Thumbnails for images/videos
  thumbnailUrl: varchar("thumbnail_url", { length: 500 }),
  
  // Timestamps
  uploadedAt: timestamp("uploaded_at").defaultNow(),
}, (table) => ({
  messageAttachmentsIdx: index("message_attachments_message_idx").on(table.messageId),
}));

/**
 * Message Recipients - Track read/unread status per user
 * Enables read receipts and unread counts
 */
export const messageRecipients = pgTable("message_recipients", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  messageId: uuid("message_id").notNull().references(() => messages.id, { onDelete: 'cascade' }),
  recipientUserId: varchar("recipient_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // Read tracking
  isRead: boolean("is_read").notNull().default(false),
  readAt: timestamp("read_at"),
  
  // Archive per user
  isArchived: boolean("is_archived").notNull().default(false),
  
  // Timestamps
  deliveredAt: timestamp("delivered_at").defaultNow(),
}, (table) => ({
  // Composite index for unread count queries
  recipientUnreadIdx: index("message_recipients_unread_idx").on(table.recipientUserId, table.isRead),
  messageRecipientsIdx: index("message_recipients_message_idx").on(table.messageId),
}));

/**
 * Notifications - User notification queue
 * Powers sidebar badge and notification center
 */
export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // Notification content
  notificationType: varchar("notification_type", { length: 50 }).notNull(), // 'new_message', 'task_assigned', 'urgent_message', 'mention'
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message"),
  
  // Entity linking (what triggered this notification)
  entityType: varchar("entity_type", { length: 50 }), // 'message', 'thread', 'task'
  entityId: uuid("entity_id"), // ID of the entity
  
  // Action URL
  actionUrl: varchar("action_url", { length: 500 }), // Where to go when clicked
  
  // Status
  isRead: boolean("is_read").notNull().default(false),
  readAt: timestamp("read_at"),
  
  // Priority
  priority: varchar("priority", { length: 20 }).notNull().default('normal'), // 'low', 'normal', 'high', 'urgent'
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  // Index for fetching user's unread notifications
  userUnreadIdx: index("notifications_user_unread_idx").on(table.userId, table.isRead),
  entityIdx: index("notifications_entity_idx").on(table.entityType, table.entityId),
  priorityIdx: index("notifications_priority_idx").on(table.priority).where(sql`priority IN ('high', 'urgent')`),
}));

/**
 * Message Reactions - Emoji reactions to messages
 * Enables 👍 ❤️ 😂 reactions (optional feature for Phase 2)
 */
export const messageReactions = pgTable("message_reactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  messageId: uuid("message_id").notNull().references(() => messages.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // Emoji reaction
  emoji: varchar("emoji", { length: 10 }).notNull(), // Unicode emoji
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  // Unique: one user can only react with same emoji once per message
  messageUserEmojiUnique: index("message_reactions_unique").on(table.messageId, table.userId, table.emoji),
}));

/**
 * Communication Audit Logs - Compliance logging for all communication actions
 * Tracks message sends, edits, deletes for audit trail
 */
export const communicationAuditLogs = pgTable("communication_audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  actionType: varchar("action_type", { length: 100 }).notNull(), // 'message_sent', 'message_edited', 'message_deleted', 'thread_created'
  entityType: varchar("entity_type", { length: 50 }).notNull(), // 'message', 'thread'
  entityId: varchar("entity_id").notNull(),
  
  details: jsonb("details").default(sql`'{}'::jsonb`),
  ipAddress: varchar("ip_address", { length: 45 }),
  
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userIdx: index("comm_audit_user_idx").on(table.userId),
  createdIdx: index("comm_audit_created_idx").on(table.createdAt),
  entityIdx: index("comm_audit_entity_idx").on(table.entityType, table.entityId),
}));

// ============================================
// INSPECTOR ASSIGNMENTS - Project Assignment System
// ============================================

/**
 * Inspector Assignments - Tracks which projects are assigned to which inspectors
 * Enables the 3-tier certification hierarchy:
 * - Director assigns Managers to Regions
 * - Manager assigns Inspectors to Projects
 * - Inspector sees only assigned projects
 */
export const inspectorAssignments = pgTable("inspector_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Assignment relationships - references certification_accounts (not users)
  inspectorId: uuid("inspector_id").notNull().references(() => certificationAccounts.id, { onDelete: 'cascade' }),
  projectId: varchar("project_id").notNull(), // UUID of RE or CF project
  projectType: varchar("project_type", { length: 50 }).notNull(), // 'renewable_energy' or 'carbon_farming'
  
  // Assignment metadata - references certification_accounts (not users)
  assignedBy: uuid("assigned_by").notNull().references(() => certificationAccounts.id), // Manager/Director who assigned
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
  deadline: date("deadline"), // Optional deadline for inspection
  
  // Status tracking
  status: assignmentStatusEnum("status").notNull().default('assigned'),
  
  // Audit trail
  startedAt: timestamp("started_at"), // When inspector started work
  completedAt: timestamp("completed_at"), // When inspection completed
  
  // Notes
  notes: text("notes"), // Assignment-specific notes from manager
  
  // Payment Receipt Upload (Suolo e Salute invoice payment proof)
  paymentReceiptStorageKey: varchar("payment_receipt_storage_key", { length: 500 }), // Object storage path
  paymentReceiptFileName: varchar("payment_receipt_file_name", { length: 255 }), // Original filename
  paymentReceiptUploadedAt: timestamp("payment_receipt_uploaded_at"),
  paymentReceiptUploadedBy: varchar("payment_receipt_uploaded_by", { length: 100 }), // User email or digital fingerprint
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // Index for inspector's assigned projects
  inspectorIdx: index("inspector_assignments_inspector_idx").on(table.inspectorId, table.status),
  // Index for project assignments
  projectIdx: index("inspector_assignments_project_idx").on(table.projectType, table.projectId),
  // Unique: one inspector per project (no double assignments)
  inspectorProjectUnique: uniqueIndex("inspector_project_unique").on(table.inspectorId, table.projectId, table.projectType),
}));

// Zod Schema & TypeScript Types
export const insertInspectorAssignmentSchema = createInsertSchema(inspectorAssignments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertInspectorAssignment = z.infer<typeof insertInspectorAssignmentSchema>;
export type InspectorAssignment = typeof inspectorAssignments.$inferSelect;

// ============================================
// INSPECTOR-MANAGER ASSIGNMENTS - Group Membership System
// ============================================

/**
 * Inspector Manager Assignments - Links inspectors to managers (groups)
 * Enables group-based project visibility:
 * - Inspectors in a group see ALL projects of that group
 * - Unassigned inspectors see ONLY their own projects
 * - Managers see their own projects + all inspector projects
 */
export const inspectorManagerAssignments = pgTable("inspector_manager_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Relationship (using certificationAccounts for isolated system)
  inspectorId: uuid("inspector_id").notNull(),
  managerId: uuid("manager_id").notNull(),
  
  // Assignment metadata
  assignedBy: uuid("assigned_by").notNull(), // Director who made the assignment
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
  
  // Status
  isActive: boolean("is_active").notNull().default(true),
  
  // Validity period (for historical tracking)
  activeFrom: timestamp("active_from").defaultNow().notNull(),
  activeTo: timestamp("active_to"), // null = currently active
  
  // Notes
  notes: text("notes"),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // Index for finding inspector's manager
  inspectorIdx: index("inspector_manager_inspector_idx").on(table.inspectorId, table.isActive),
  // Index for finding manager's inspectors
  managerIdx: index("inspector_manager_manager_idx").on(table.managerId, table.isActive),
  // Unique: one active assignment per inspector (can only be in one group at a time)
  inspectorActiveUnique: uniqueIndex("inspector_active_unique").on(table.inspectorId).where(sql`is_active = true`),
}));

// Zod Schema & TypeScript Types
export const insertInspectorManagerAssignmentSchema = createInsertSchema(inspectorManagerAssignments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertInspectorManagerAssignment = z.infer<typeof insertInspectorManagerAssignmentSchema>;
export type InspectorManagerAssignment = typeof inspectorManagerAssignments.$inferSelect;

// ============================================
// COMMUNICATIONS - Zod Schemas & TypeScript Types
// ============================================

// Communication Threads
export const insertCommunicationThreadSchema = createInsertSchema(communicationThreads).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastMessageAt: true,
});
export type InsertCommunicationThread = z.infer<typeof insertCommunicationThreadSchema>;
export type CommunicationThread = typeof communicationThreads.$inferSelect;

// Thread Participants
export const insertThreadParticipantSchema = createInsertSchema(threadParticipants).omit({
  id: true,
  joinedAt: true,
});
export type InsertThreadParticipant = z.infer<typeof insertThreadParticipantSchema>;
export type ThreadParticipant = typeof threadParticipants.$inferSelect;

// Messages
export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
  isEdited: true,
  editedAt: true,
  isDeleted: true,
  deletedAt: true,
});
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

// Message Attachments
export const insertMessageAttachmentSchema = createInsertSchema(messageAttachments).omit({
  id: true,
  uploadedAt: true,
});
export type InsertMessageAttachment = z.infer<typeof insertMessageAttachmentSchema>;
export type MessageAttachment = typeof messageAttachments.$inferSelect;

// Message Recipients
export const insertMessageRecipientSchema = createInsertSchema(messageRecipients).omit({
  id: true,
  deliveredAt: true,
});
export type InsertMessageRecipient = z.infer<typeof insertMessageRecipientSchema>;
export type MessageRecipient = typeof messageRecipients.$inferSelect;

// Notifications
export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

// Message Reactions
export const insertMessageReactionSchema = createInsertSchema(messageReactions).omit({
  id: true,
  createdAt: true,
});
export type InsertMessageReaction = z.infer<typeof insertMessageReactionSchema>;
export type MessageReaction = typeof messageReactions.$inferSelect;

// Communication Audit Logs
export const insertCommunicationAuditLogSchema = createInsertSchema(communicationAuditLogs).omit({
  id: true,
  createdAt: true,
});
export type InsertCommunicationAuditLog = z.infer<typeof insertCommunicationAuditLogSchema>;
export type CommunicationAuditLog = typeof communicationAuditLogs.$inferSelect;

// ============================================
// CERTIFICATION SYSTEM - ISOLATED (Suolo e Salute ISO 14067/14064)
// ============================================
// WICHTIG: Diese Tabellen sind KOMPLETT ISOLIERT vom bestehenden System.
// Sie greifen NICHT in den Onboarding-Prozess ein.
// Suolo e Salute hat nur READ-Zugriff auf Projektdaten.

// Certification Role Enum
export const certificationRoleEnum = pgEnum('certification_role', [
  'certification_director',
  'certification_manager', 
  'certification_inspector'
]);

// Transfer Reason Category Enum (für Statistik)
export const transferReasonCategoryEnum = pgEnum('transfer_reason_category', [
  'illness',
  'accident', 
  'pregnancy',
  'vacation',
  'resignation',
  'death',
  'overload',
  'conflict_of_interest',
  'reorganization',
  'other'
]);

// Certification Action Enum (für Audit Logs)
export const certificationActionEnum = pgEnum('certification_action', [
  'assign',
  'transfer',
  'accept',
  'reject',
  'start_stage1',
  'complete_stage1',
  'start_stage2', 
  'complete_stage2',
  'add_nc',
  'close_nc',
  'update_checklist',
  'upload_document',
  'submit_for_review',
  'approve_certificate',
  'issue_certificate',
  'view'
]);

// Certification Project Status Enum
export const certificationProjectStatusEnum = pgEnum('certification_project_status', [
  'pending',
  'rejected',
  'accepted',
  'stage1_in_progress',
  'stage1_completed',
  'stage2_in_progress',
  'stage2_completed',
  'under_review',
  'certified',
  'expired'
]);

// ============================================
// CERTIFICATION ACCOUNTS - Isolated account management for certification staff
// Completely separate from users table - Director manages these accounts
// ============================================

// Certification Account Role Enum
export const certificationAccountRoleEnum = pgEnum('certification_account_role', [
  'certification_manager',
  'certification_inspector'
]);

export const certificationAccounts = pgTable("certification_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Personal Information
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  codiceFiscale: varchar("codice_fiscale", { length: 16 }).notNull(),
  phoneNumber: varchar("phone_number", { length: 20 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  
  // Authentication
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  
  // Role & Status
  role: certificationAccountRoleEnum("role").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  
  // Digital Fingerprint (auto-generated on creation)
  digitalFingerprintId: varchar("digital_fingerprint_id", { length: 50 }).unique(),
  
  // Profile Image (GCS URL)
  profileImageUrl: varchar("profile_image_url", { length: 500 }),
  
  // Two-Factor Authentication (ISOLATED - separate from users table)
  twoFactorSecret: varchar("two_factor_secret", { length: 64 }),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  twoFactorBackupCodes: text("two_factor_backup_codes"), // JSON array
  twoFactorSetupCompleted: boolean("two_factor_setup_completed").notNull().default(false),
  twoFactorLastUsed: timestamp("two_factor_last_used"),
  
  // Audit Trail
  createdById: uuid("created_by_id").notNull(), // Director who created this account
  createdByFingerprint: varchar("created_by_fingerprint", { length: 50 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  lastLoginAt: timestamp("last_login_at"),
}, (table) => ({
  emailUniqueIdx: uniqueIndex("certification_accounts_email_unique_idx").on(sql`LOWER(${table.email})`),
  codiceFiscaleUniqueIdx: uniqueIndex("certification_accounts_cf_unique_idx").on(sql`UPPER(${table.codiceFiscale})`),
  roleIdx: index("certification_accounts_role_idx").on(table.role, table.isActive),
}));

// Zod schemas for certification accounts
export const insertCertificationAccountSchema = createInsertSchema(certificationAccounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastLoginAt: true,
  digitalFingerprintId: true,
});

export type InsertCertificationAccount = z.infer<typeof insertCertificationAccountSchema>;
export type CertificationAccount = typeof certificationAccounts.$inferSelect;

// ============================================
// CERTIFICATION MESSAGES - Simple direct messaging for certification team
// ============================================
export const certificationMessages = pgTable("certification_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Sender & Recipient (both reference certification_accounts)
  senderId: uuid("sender_id").notNull(),
  recipientId: uuid("recipient_id").notNull(),
  
  // Message content
  body: text("body").notNull(),
  
  // Read status
  readAt: timestamp("read_at"),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  senderIdx: index("cert_msg_sender_idx").on(table.senderId, table.createdAt),
  recipientIdx: index("cert_msg_recipient_idx").on(table.recipientId, table.createdAt),
  threadIdx: index("cert_msg_thread_idx").on(table.senderId, table.recipientId),
}));

export const insertCertificationMessageSchema = createInsertSchema(certificationMessages).omit({
  id: true,
  createdAt: true,
  readAt: true,
});
export type InsertCertificationMessage = z.infer<typeof insertCertificationMessageSchema>;
export type CertificationMessage = typeof certificationMessages.$inferSelect;

// ============================================
// CERTIFICATION REGIONS - Italian Regions for Manager Assignment
// ============================================
export const certificationRegions = pgTable("certification_regions", {
  id: uuid("id").primaryKey().defaultRandom(),
  regionCode: varchar("region_code", { length: 5 }).notNull().unique(),
  regionName: varchar("region_name", { length: 100 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// ============================================
// MANAGER REGION ASSIGNMENTS - Many-to-Many: Manager can have multiple regions
// ============================================
export const managerRegionAssignments = pgTable("manager_region_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  managerId: varchar("manager_id").notNull(), // References certification_accounts.id (no FK due to type mismatch)
  regionId: uuid("region_id").notNull().references(() => certificationRegions.id),
  assignedBy: varchar("assigned_by").notNull(), // References certification_accounts.id (no FK due to type mismatch)
  assignedByFingerprint: varchar("assigned_by_fingerprint", { length: 50 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  deactivatedAt: timestamp("deactivated_at"),
}, (table) => ({
  managerRegionIdx: index("manager_region_idx").on(table.managerId, table.isActive),
  regionManagerIdx: index("region_manager_idx").on(table.regionId, table.isActive),
}));

// ============================================
// CERTIFICATION PROJECTS - Links to existing projects (READ-ONLY reference)
// ============================================
export const certificationProjects = pgTable("certification_projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Reference to existing project (READ-ONLY - no modification)
  projectId: uuid("project_id").notNull(),
  projectType: projectTypeEnum("project_type").notNull(),
  projectRegion: varchar("project_region", { length: 100 }),
  
  // Current assignment - WHO can WRITE/ACT
  currentAssignedTo: varchar("current_assigned_to").references(() => users.id),
  currentAssignedRole: certificationRoleEnum("current_assigned_role"),
  currentAssignedFingerprint: varchar("current_assigned_fingerprint", { length: 50 }),
  
  // Certification status
  status: certificationProjectStatusEnum("status").notNull().default('pending'),
  statusChangedAt: timestamp("status_changed_at").defaultNow(),
  statusChangedBy: varchar("status_changed_by").references(() => users.id),
  statusChangedByFingerprint: varchar("status_changed_by_fingerprint", { length: 50 }),
  
  // Rejection info (if rejected)
  rejectionReason: text("rejection_reason"),
  rejectionInstructions: text("rejection_instructions"),
  
  // Certification dates
  acceptedAt: timestamp("accepted_at"),
  stage1StartedAt: timestamp("stage1_started_at"),
  stage1CompletedAt: timestamp("stage1_completed_at"),
  stage2StartedAt: timestamp("stage2_started_at"),
  stage2CompletedAt: timestamp("stage2_completed_at"),
  certifiedAt: timestamp("certified_at"),
  certificateExpiresAt: timestamp("certificate_expires_at"),
  
  // Certificate info
  certificateNumber: varchar("certificate_number", { length: 50 }),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  projectTypeIdx: index("cert_project_type_idx").on(table.projectType, table.projectId),
  assignedToIdx: index("cert_assigned_to_idx").on(table.currentAssignedTo, table.status),
  statusIdx: index("cert_status_idx").on(table.status),
  regionIdx: index("cert_region_idx").on(table.projectRegion),
}));

// ============================================
// CERTIFICATION ASSIGNMENTS - Full history of all assignments
// ============================================
export const certificationAssignments = pgTable("certification_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // Project reference
  certificationProjectId: uuid("certification_project_id").notNull().references(() => certificationProjects.id),
  
  // Assignment details
  assignedToUserId: varchar("assigned_to_user_id").notNull().references(() => users.id),
  assignedToFingerprint: varchar("assigned_to_fingerprint", { length: 50 }).notNull(),
  assignedRole: certificationRoleEnum("assigned_role").notNull(),
  
  // Assignment metadata
  assignedByUserId: varchar("assigned_by_user_id").notNull().references(() => users.id),
  assignedByFingerprint: varchar("assigned_by_fingerprint", { length: 50 }).notNull(),
  
  // Previous assignment (for transfers)
  previousAssignedUserId: varchar("previous_assigned_user_id").references(() => users.id),
  previousAssignedFingerprint: varchar("previous_assigned_fingerprint", { length: 50 }),
  
  // Transfer reason (if this is a transfer)
  transferReasonCategory: transferReasonCategoryEnum("transfer_reason_category"),
  transferReasonText: text("transfer_reason_text"),
  
  // Status tracking
  isActive: boolean("is_active").notNull().default(true),
  effectiveFrom: timestamp("effective_from").defaultNow().notNull(),
  effectiveTo: timestamp("effective_to"),
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  projectIdx: index("cert_assign_project_idx").on(table.certificationProjectId, table.isActive),
  userIdx: index("cert_assign_user_idx").on(table.assignedToUserId, table.isActive),
  activeIdx: index("cert_assign_active_idx").on(table.isActive, table.effectiveFrom),
}));

// ============================================
// CERTIFICATION AUDIT LOGS - IMMUTABLE append-only log
// ============================================
export const certificationAuditLogs = pgTable("certification_audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // What was affected
  certificationProjectId: uuid("certification_project_id").references(() => certificationProjects.id),
  projectId: uuid("project_id"), // Original project reference
  projectType: projectTypeEnum("project_type"),
  
  // Who performed the action (references certification_accounts)
  userId: uuid("user_id").notNull().references(() => certificationAccounts.id),
  userEmail: varchar("user_email", { length: 255 }).notNull(),
  userRole: certificationRoleEnum("user_role").notNull(),
  digitalFingerprint: varchar("digital_fingerprint", { length: 50 }).notNull(),
  
  // What action was performed
  action: certificationActionEnum("action").notNull(),
  
  // Before/After state (JSON)
  oldValue: jsonb("old_value"),
  newValue: jsonb("new_value"),
  
  // Reason (free text - PFLICHT for transfers)
  reasonCategory: transferReasonCategoryEnum("reason_category"),
  reasonText: text("reason_text"),
  
  // Technical metadata
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  sessionId: varchar("session_id", { length: 255 }),
  
  // Hash chain for tamper detection
  recordHash: varchar("record_hash", { length: 64 }),
  previousHash: varchar("previous_hash", { length: 64 }),
  
  // Timestamp (immutable)
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  projectIdx: index("audit_project_idx").on(table.certificationProjectId),
  userIdx: index("audit_user_idx").on(table.userId, table.createdAt),
  actionIdx: index("audit_action_idx").on(table.action, table.createdAt),
  fingerprintIdx: index("audit_fingerprint_idx").on(table.digitalFingerprint),
  dateIdx: index("audit_date_idx").on(table.createdAt),
}));

// ============================================
// CERTIFICATION SYSTEM - Zod Schemas & TypeScript Types
// ============================================

// Certification Regions
export const insertCertificationRegionSchema = createInsertSchema(certificationRegions).omit({
  id: true,
  createdAt: true,
});
export type InsertCertificationRegion = z.infer<typeof insertCertificationRegionSchema>;
export type CertificationRegion = typeof certificationRegions.$inferSelect;

// Manager Region Assignments
export const insertManagerRegionAssignmentSchema = createInsertSchema(managerRegionAssignments).omit({
  id: true,
  createdAt: true,
});
export type InsertManagerRegionAssignment = z.infer<typeof insertManagerRegionAssignmentSchema>;
export type ManagerRegionAssignment = typeof managerRegionAssignments.$inferSelect;

// Certification Projects
export const insertCertificationProjectSchema = createInsertSchema(certificationProjects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertCertificationProject = z.infer<typeof insertCertificationProjectSchema>;
export type CertificationProject = typeof certificationProjects.$inferSelect;

// Certification Assignments
export const insertCertificationAssignmentSchema = createInsertSchema(certificationAssignments).omit({
  id: true,
  createdAt: true,
});
export type InsertCertificationAssignment = z.infer<typeof insertCertificationAssignmentSchema>;
export type CertificationAssignment = typeof certificationAssignments.$inferSelect;

// Certification Audit Logs
export const insertCertificationAuditLogSchema = createInsertSchema(certificationAuditLogs).omit({
  id: true,
  createdAt: true,
});
export type InsertCertificationAuditLog = z.infer<typeof insertCertificationAuditLogSchema>;
export type CertificationAuditLog = typeof certificationAuditLogs.$inferSelect;
