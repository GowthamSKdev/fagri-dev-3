import * as crypto from 'crypto';
import { normalizeEmail, validateAndNormalizeEmail } from './emailUtils';

// Import pgTable definitions from server/db/schema (moved tables)
import {
  users,
  tasks,
  projects,
  companyAssets,
} from "./db/schema";

// Import remaining pgTable definitions from shared/schema (not yet moved)
import {
  companies,
  projectActivities,
  employeeInvitations,
  employeeActivities,
  taskComments,
  corporateCertificates,
  mitigationAssessments,
  renewableEnergyProjects,
  digitalContracts,
  contractTemplates,
  projectContracts,
  carbonFarmingProjects,
  carbonFarmingParcels,
  carbonFarmingParcelDetails,
  carbonFarmingImportRows,
  paymentReceipts,
  legalRepresentatives,
  eufdCropMaster,
  eufdCropSynonymVariants,
  eufdCo2FactorsHistory,
  eufdClassificationRules,
  // Communications System
  communicationThreads,
  threadParticipants,
  messages,
  messageAttachments,
  messageRecipients,
  messageReactions,
  notifications,
  communicationAuditLogs,
  // Inspector Assignment System
  inspectorCapabilities,
  projectAssignments,
  // Alpha Invoicing System
  alphaInvoices,
  alphaInvoiceItems,
} from "@shared/schema";

// Import types from shared/types (select types only)
import {
  type User,
  type UpsertUser,
  type Company,
  type CompanyAsset,
  type Project,
  type ProjectActivity,
  type EmployeeInvitation,
  type EmployeeActivity,
  type Task,
  type TaskComment,
  type CorporateCertificate,
  type MitigationAssessment,
  type RenewableEnergyProject,
  type DigitalContract,
  type ContractTemplate,
  type CarbonFarmingProject,
  type CarbonFarmingParcel,
  type CarbonFarmingParcelDetails,
  type PaymentReceipt,
  // Communications System
  type CommunicationThread,
  type ThreadParticipant,
  type Message,
  type MessageAttachment,
  type MessageRecipient,
  type MessageReaction,
  type Notification,
} from "@shared/types";

// Import Insert types from shared/schema where they exist
import {
  type InsertRenewableEnergyProject,
  type InsertMitigationAssessment,
  type InsertDigitalContract,
  type InsertContractTemplate,
  type InsertProjectContract,
  type InsertPaymentReceipt,
  type InsertLegalRepresentative,
  type LegalRepresentative,
  // Alpha Invoicing System Types
  type AlphaInvoice,
  type AlphaInvoiceItem,
  type InsertAlphaInvoice,
  type InsertAlphaInvoiceItem,
} from "@shared/schema";

// Create Insert types for tables moved to server/db/schema using drizzle $inferInsert
type InsertCompany = typeof companies.$inferInsert;
type InsertCompanyAsset = typeof companyAssets.$inferInsert;
type InsertProject = typeof projects.$inferInsert;
type InsertTask = typeof tasks.$inferInsert;

// Create Insert types for tables still in shared/schema using drizzle $inferInsert
type InsertProjectActivity = typeof projectActivities.$inferInsert;
type InsertEmployeeInvitation = typeof employeeInvitations.$inferInsert;
type InsertEmployeeActivity = typeof employeeActivities.$inferInsert;
type InsertTaskComment = typeof taskComments.$inferInsert;
type InsertCorporateCertificate = typeof corporateCertificates.$inferInsert;
type InsertCarbonFarmingProject = typeof carbonFarmingProjects.$inferInsert;
type InsertCarbonFarmingParcel = typeof carbonFarmingParcels.$inferInsert;
type InsertCarbonFarmingParcelDetails = typeof carbonFarmingParcelDetails.$inferInsert;

// Communications System Insert types
type InsertCommunicationThread = typeof communicationThreads.$inferInsert;
type InsertThreadParticipant = typeof threadParticipants.$inferInsert;
type InsertMessage = typeof messages.$inferInsert;
type InsertMessageAttachment = typeof messageAttachments.$inferInsert;
type InsertMessageRecipient = typeof messageRecipients.$inferInsert;
type InsertMessageReaction = typeof messageReactions.$inferInsert;
type InsertNotification = typeof notifications.$inferInsert;
type InsertCommunicationAuditLog = typeof communicationAuditLogs.$inferInsert;

// =============================================================================
// CARBON FARMING IMPORT SESSION TYPES - Phase 1, Step 2
// =============================================================================

export interface ImportedParcel {
  id?: string;
  parcelId: string; // e.g., "F10-P123" 
  cropRaw: string; // Raw crop from Excel
  cropType?: string; // Normalized crop key
  cropUnit?: 'per_ha' | 'per_plant';
  areaHa: number;
  plantCount?: number;
  co2Potential?: number;
  isValid: boolean;
  validationErrors: string[];
  // Additional Excel fields
  foglio?: string;
  particella?: string;
  comune?: string;
  superficie?: number;
}

export interface GroupedCropEntry {
  cropType: string;
  cropKey: string;
  cropUnit: 'per_ha' | 'per_plant';
  totalArea: number;
  totalPlants?: number;
  co2Rate: number;
  co2Subtotal: number;
  parcelCount: number;
  parcels: ImportedParcel[];
}

export interface ImportSessionData {
  sessionId: string;
  userId: string; // Added for Phase 1, Step 5
  companyId?: string;
  fileName: string;
  fileSize?: number; // Added for Phase 1, Step 5
  importedBy?: string;
  
  // Raw data from Excel
  parcels?: ImportedParcel[];
  metadata: {
    cuaa?: string;
    denominazione?: string;
    totalRows: number;
    headerRow: number;
    // Extended metadata for Phase 1, Step 5
    uploadedFileName?: string;
    uploadedFileSize?: number;
    uploadedAt?: string;
    parcelsCount?: number;
    ownerName?: string;
    parsedAt?: string;
    error?: string;
    errorDetails?: string | string[];
    errorAt?: string;
  };
  
  // Processed data (optional for Phase 1)
  groups?: GroupedCropEntry[];
  totals?: {
    totalArea: number;
    totalCO2: number;
    parcelCount: number;
  };
  
  // Issues requiring resolution (optional for Phase 1)
  unknownCrops?: string[];
  duplicates?: any[];
  requiresDensity?: string[]; // crop types needing tree density
  
  // Status - Extended for Phase 1, Step 5-7
  status: 'pending' | 'validated' | 'completed' | 'created' | 'processing' | 'error' | 'parsed' | 'grouped' | 'co2_calculated';
  validationErrors?: string[];
  
  // Timestamps
  createdAt?: Date;
  updatedAt?: Date;
}
import { db, pool } from "./db";
import { eq, desc, asc, and, sql, isNull, isNotNull, or, ne, ilike, like, count, not, inArray } from "drizzle-orm";
import { nanoid, customAlphabet } from 'nanoid';

// ✅ ENTERPRISE-GRADE ID GENERATION - Safe alphabet without problematic chars
const generateProjectIdSuffix = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 8);
import { generateSafeUUID, isUUIDv7, getUUIDVersion } from './utils/uuidHelper';
import { generateDigitalFingerprintId } from "./digitalFingerprint";
import { generateCleanBlockchainReport } from "./clean-blockchain-report";

export interface IStorage {
  // User operations 
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<UpsertUser>): Promise<User>;
  activateUser(id: string, passwordHash: string): Promise<User>;
  updateLastLogin(userId: string): Promise<void>;

  // Team hierarchy operations
  getUsersByTeamLeader(teamLeaderId: string): Promise<User[]>;
  getTeamMemberCompanies(userId: string): Promise<Company[]>;
  getTeamLeaderCompanies(teamLeaderId: string): Promise<Company[]>;
  assignTeamMember(memberId: string, teamLeaderId: string): Promise<void>;
  getCompaniesVisibleToUser(userId: string, userRole: string): Promise<Company[]>;

  // Company operations
  getCompanies(limit?: number, offset?: number, search?: string): Promise<{companies: Company[], total: number}>;
  getCompaniesInSetup(limit?: number, offset?: number): Promise<{companies: Company[], total: number}>;
  getCompletedCompanies(limit?: number, offset?: number, search?: string): Promise<{companies: Company[], total: number}>;
  getCompanyById(id: string): Promise<Company | undefined>;
  getCompanyByEmail(email: string): Promise<Company | undefined>;
  getCompaniesByOwner(userId: string): Promise<Company[]>;
  createCompany(company: InsertCompany): Promise<Company>;
  createCompanyWithAssets(companyData: any, assets: { terreni: any[], fabbricati: any[], mezziDiProduzione: any[] }): Promise<Company>;
  updateCompany(id: string, updates: Partial<InsertCompany>): Promise<Company>;
  
  // NEW: Company Status Management
  getCompaniesByStatus(status: string, limit?: number, offset?: number): Promise<{companies: Company[], total: number}>;
  getCompaniesByCreatedBy(createdBy: string): Promise<Company[]>;
  getCompletedCompaniesByCreatedBy(createdBy: string): Promise<Company[]>;
  calculateCompanyStatus(companyId: string): Promise<string>;
  updateCompanyStatus(companyId: string): Promise<Company>;

  // Company Assets operations
  getCompanyAssets(companyId: string): Promise<CompanyAsset[]>;
  createCompanyAsset(asset: InsertCompanyAsset): Promise<CompanyAsset>;
  updateCompanyAsset(id: string, updates: Partial<InsertCompanyAsset>): Promise<CompanyAsset>;
  deleteCompanyAssets(companyId: string): Promise<void>;
  
  // Simple Company Assets operations
  saveSimpleCompanyAssets(companyId: string, assets: { terreni?: any[], fabbricati?: any[], veicoli?: any[] }): Promise<any>;
  getSimpleCompanyAssets(companyId: string): Promise<any[]>;

  // Project operations
  getProjects(): Promise<Project[]>;
  getProjectsVisibleToUser(userId: string, userRole: string): Promise<Project[]>;
  getProjectById(id: string): Promise<Project | undefined>;
  getProjectsByCompany(companyId: string): Promise<Project[]>;
  getProjectsByCompanyId(companyId: string): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, updates: Partial<InsertProject>): Promise<Project>;
  
  // NEW: Inspector Assignment System
  getProjectsWithFilters(filters: {
    projectType?: string;
    region?: string;
    assignmentStatus?: string;
    search?: string;
    inspectorId?: string;
  }): Promise<any[]>;
  assignProjectToInspector(projectId: string, inspectorId: string, assignedById: string, notes?: string): Promise<any>;
  getInspectorCapabilities(userId: string): Promise<any | undefined>;
  getAvailableInspectors(projectType?: string, region?: string): Promise<any[]>;
  updateProjectAssignmentStatus(assignmentId: string, status: string): Promise<any>;
  
  // Contract operations
  getContractsByCompanyId(companyId: string): Promise<any[]>;
  getProjectContracts(projectId: string): Promise<any[]>;

  // Project Activity operations
  getProjectActivities(projectId: string): Promise<ProjectActivity[]>;
  createProjectActivity(activity: InsertProjectActivity): Promise<ProjectActivity>;
  updateProjectActivity(id: string, updates: Partial<InsertProjectActivity>): Promise<ProjectActivity>;

  // Employee Invitation operations
  getEmployeeInvitations(): Promise<EmployeeInvitation[]>;
  getEmployeeInvitationByToken(token: string): Promise<EmployeeInvitation | undefined>;
  createEmployeeInvitation(invitation: InsertEmployeeInvitation): Promise<EmployeeInvitation>;
  updateEmployeeInvitation(id: string, updates: Partial<InsertEmployeeInvitation>): Promise<EmployeeInvitation>;
  
  // Employee Activities operations
  getEmployeeActivities(limit: number, offset: number): Promise<EmployeeActivity[]>;
  getEmployeeActivitiesForUser(employeeId: string, limit: number, offset: number): Promise<EmployeeActivity[]>;
  // SCALABLE: Advanced activity search with multi-language support and cursor pagination
  getEmployeeActivitiesAdvanced(options: {
    employeeId: string;
    userDigitalFingerprint?: string;
    userId?: string;
    limit: number;
    cursor?: string;
    actionFilter?: string;
    entityFilter?: string;
    dateFilter?: string;
    searchQuery?: string;
    searchLanguage?: string;
  }): Promise<{
    activities: EmployeeActivity[];
    hasMore: boolean;
    nextCursor?: string;
    total: number;
  }>;

  // Task operations
  getTasks(userId?: string): Promise<Task[]>;
  getTaskById(id: string): Promise<Task | undefined>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: string, updates: Partial<InsertTask>): Promise<Task>;
  deleteTask(id: string): Promise<void>;
  completeTask(id: string, userId: string): Promise<Task>;

  // Employee Activity operations
  logEmployeeActivity(activity: InsertEmployeeActivity): Promise<void>;
  
  // Task Comments operations
  getTaskComments(taskId: string): Promise<TaskComment[]>;
  createTaskComment(comment: InsertTaskComment): Promise<TaskComment>;

  // Corporate Certificate operations
  getCompanyCertificates(companyId: string): Promise<CorporateCertificate[]>;
  createCorporateCertificate(certificate: InsertCorporateCertificate): Promise<CorporateCertificate>;
  getCorporateCertificateById(id: string): Promise<CorporateCertificate | undefined>;

  // Dashboard stats
  getDashboardStats(): Promise<{
    activeCompanies: number;
    activeProjects: number;
    totalCO2Captured: number;
    completedCertifications: number;
  }>;

  // Fagri Family Regional Stats (NEW - ZERO RISK)
  getFagriRegionalStats?(): Promise<{
    region: string;
    carbonFarming: { projects: number; totalCO2: number };
    renewableEnergy: { projects: number; totalCO2: number };
    totals: { projects: number; totalCO2: number };
  }[]>;

  // Mitigation operations
  getMitigationAssessmentsByCompany(companyId: string): Promise<MitigationAssessment[]>;
  createMitigationAssessment(assessment: InsertMitigationAssessment): Promise<MitigationAssessment>;

  // Activity Log operations

  // EUFD2025-001 Renewable Energy Projects operations
  createRenewableEnergyProject(project: InsertRenewableEnergyProject): Promise<RenewableEnergyProject>;
  getRenewableEnergyProject(id: string): Promise<RenewableEnergyProject | undefined>;
  getRenewableEnergyProjectsByCompany(companyId: string): Promise<RenewableEnergyProject[]>;
  updateRenewableEnergyProject(id: string, updates: Partial<InsertRenewableEnergyProject>): Promise<RenewableEnergyProject>;
  
  // EUFD2025-001 Carbon Farming/Forestation Projects operations
  createCarbonFarmingProject(project: InsertCarbonFarmingProject): Promise<CarbonFarmingProject>;
  getCarbonFarmingProject(id: string): Promise<CarbonFarmingProject | undefined>;
  getCarbonFarmingProjectsByCompany(companyId: string): Promise<CarbonFarmingProject[]>;
  updateCarbonFarmingProject(id: string, updates: Partial<InsertCarbonFarmingProject>): Promise<CarbonFarmingProject>;
  deleteCarbonFarmingProject(id: string): Promise<void>;
  
  // Carbon Farming Parcels operations
  createCarbonFarmingParcel(parcel: InsertCarbonFarmingParcel): Promise<CarbonFarmingParcel>;
  getCarbonFarmingParcelsByProject(projectId: string): Promise<CarbonFarmingParcel[]>;
  getCarbonFarmingParcelById(id: string): Promise<CarbonFarmingParcel | null>;
  updateCarbonFarmingParcel(id: string, updates: Partial<InsertCarbonFarmingParcel>): Promise<CarbonFarmingParcel>;
  deleteCarbonFarmingParcel(id: string): Promise<void>;
  bulkCreateCarbonFarmingParcels(parcels: InsertCarbonFarmingParcel[]): Promise<CarbonFarmingParcel[]>;
  recalculateCarbonFarmingProjectTotals(projectId: string): Promise<void>;
  
  // Carbon Farming Parcel Details operations (for transparency)
  createCarbonFarmingParcelDetails(details: InsertCarbonFarmingParcelDetails): Promise<CarbonFarmingParcelDetails>;
  bulkCreateCarbonFarmingParcelDetails(details: InsertCarbonFarmingParcelDetails[]): Promise<CarbonFarmingParcelDetails[]>;
  getCarbonFarmingParcelDetailsByProject(projectId: string): Promise<CarbonFarmingParcelDetails[]>;
  getCarbonFarmingParcelDetailsByParcel(parcelId: string): Promise<CarbonFarmingParcelDetails[]>;
  deleteCarbonFarmingParcelDetailsByProject(projectId: string): Promise<void>;
  
  // Dashboard operations for Carbon Farming
  getAllCarbonFarmingProjects(filters: {
    search?: string;
    status?: string;
    type?: string;
    year?: string;
    limit: number;
    offset: number;
  }): Promise<{ projects: CarbonFarmingProject[]; total: number }>;
  getCarbonFarmingStats(): Promise<{
    totalProjects: number;
    activeProjects: number;
    totalCO2: number;
    totalHectares: number;
    exAnteProjects: number;
    exPostProjects: number;
    pendingReviews: number;
    verifiedProjects: number;
    upcomingReviews: number;
    reportsGenerated: number;
  }>;
  
  // CO2 Absorption Rates operations
  getCO2AbsorptionRates(): Promise<any[]>;
  
  // Company Owner operations (NEW - SECURITY HARDENED)
  getCompanyByPec(pec: string): Promise<Company | undefined>;
  getUserByCompanyId(companyId: string): Promise<User | undefined>;
  createCompanyOwner(data: {
    email: string;
    firstName: string;
    lastName: string;
    passwordHash: string;
    digitalFingerprintId: string;
    companyId: string;
    // SECURITY: Role removed from interface, hardcoded in implementation
    // NOTE: activationCode removed - accounts are immediately active (no email confirmation)
  }): Promise<User>;
  activateCompanyOwner(userId: string, activationCode: string): Promise<User | null>;
  
  // Employee operations (NEW - Account Activation)
  activateEmployee(email: string, invitationToken: string, passwordHash: string): Promise<User | null>;
  createEmployeeDirect(data: {
    email: string;
    firstName: string;
    lastName: string;
    passwordHash: string;
    digitalFingerprintId: string;
    role: string;
    assignedRegion?: string;
    phoneNumber?: string;
    codiceFiscale?: string;
    department?: string;
  }): Promise<User>;
  
  // Carbon Farming Import Session operations (Phase 1, Step 2)
  createImportSession(data: ImportSessionData): Promise<string>; // returns sessionId
  updateImportSession(sessionId: string, updates: Partial<ImportSessionData>): Promise<boolean>;
  getImportSession(sessionId: string): Promise<ImportSessionData | null>;

  // Payment Readiness System
  paymentReadiness(projectId: string, projectType: 'renewable' | 'carbon_farming'): Promise<{
    ready: boolean;
    blockers: Array<{
      type: 'missing_contracts' | 'missing_receipt' | 'project_inactive' | 'missing_project_data' | 'insufficient_capacity';
      message: string;
      details: string[];
    }>;
    missingContracts: string[];
    missingReceipt: boolean;
    summary: string;
  }>;

  // Unified Pending Payment Operations
  getUnifiedPendingPaymentProjects(limit?: number, offset?: number, search?: string, includeBlocked?: boolean): Promise<{
    projects: Array<{
      projectId: string;
      projectUuid: string;
      projectType: 'renewable' | 'carbon_farming';
      companyName: string;
      companyId: string;
      partitaIva?: string;
      projectName?: string;
      createdAt: Date;
      paymentStatus: string;
      contractStatus: string;
      ready: boolean;
      amount?: number;
      missingContracts?: string[];
      blockers?: Array<{ type: string; message: string; details: string[] }>;
    }>;
    total: number;
  }>;

  // Legacy method compatibility (to be deprecated)
  confirmProjectPayment(projectId: string, confirmedByEmail: string): Promise<boolean>;
  
  // ============================================
  // LEGAL REPRESENTATIVES OPERATIONS - CEO/Representative Change System
  // ============================================
  
  // Create new legal representative (for CEO changes)
  createLegalRepresentative(representative: InsertLegalRepresentative): Promise<LegalRepresentative>;
  
  // Get active representative for company 
  getActiveLegalRepresentative(companyId: string): Promise<LegalRepresentative | undefined>;
  
  // Get all representatives for company (active + historical)
  getLegalRepresentativesByCompany(companyId: string): Promise<LegalRepresentative[]>;
  
  // Get representative by ID
  getLegalRepresentativeById(id: string): Promise<LegalRepresentative | undefined>;
  
  // Update representative information
  updateLegalRepresentative(id: string, updates: Partial<LegalRepresentative>): Promise<LegalRepresentative>;
  
  // Deactivate representative (when replaced/resigned)
  deactivateLegalRepresentative(
    id: string, 
    reason: 'replaced' | 'resigned' | 'terminated',
    deactivatedBy: string
  ): Promise<LegalRepresentative>;
  
  // Activate representative (make them the active one, deactivating others)
  activateLegalRepresentative(id: string, activatedBy: string): Promise<{
    activated: LegalRepresentative;
    deactivated?: LegalRepresentative[];
  }>;
  
  // 2FA Management - TOTP Operations
  enableTOTPForRepresentative(
    representativeId: string, 
    totpSecret: string, 
    qrCode: string, 
    backupCodes: string[]
  ): Promise<LegalRepresentative>;
  
  // Verify TOTP token
  verifyRepresentativeTOTP(representativeId: string, token: string): Promise<{
    valid: boolean;
    representative?: LegalRepresentative;
    locked?: boolean;
    attemptsRemaining?: number;
  }>;
  
  // Security: Handle failed login attempts and lockouts
  recordRepresentativeLoginAttempt(
    representativeId: string, 
    success: boolean, 
    ipAddress?: string
  ): Promise<void>;
  
  // Reset representative security (for emergency access)
  resetRepresentativeSecurity(
    representativeId: string, 
    resetBy: string
  ): Promise<LegalRepresentative>;
  
  // EUFD Catalog operations (M1 Step 3)
  getEufdCrops(params: {
    version?: string;
    category?: string;
    page: number;
    pageSize: number;
  }): Promise<{
    crops: Array<typeof eufdCropMaster.$inferSelect>;
    total: number;
  }>;
  
  getEufdSynonyms(cropKey: string): Promise<Array<typeof eufdCropSynonymVariants.$inferSelect>>;
  
  getEufdCo2Factors(params: {
    cropKey: string;
    includeHistory: boolean;
  }): Promise<Array<typeof eufdCo2FactorsHistory.$inferSelect>>;
  
  getEufdClassificationRules(params: {
    cropKey?: string;
    category?: string;
    version?: string;
    includeInactive?: boolean;
  }): Promise<Array<typeof eufdClassificationRules.$inferSelect>>;

  // ============================================
  // COMMUNICATIONS SYSTEM - Professional Messenger & Tasks
  // ============================================
  
  // Thread operations
  getThreadsByUser(userId: string): Promise<Array<CommunicationThread & { 
    participants: ThreadParticipant[];
    lastMessage?: Message;
    unreadCount: number;
  }>>;
  getThreadById(threadId: string): Promise<CommunicationThread | undefined>;
  createThread(thread: InsertCommunicationThread, participantIds: string[]): Promise<CommunicationThread>;
  updateThread(threadId: string, updates: Partial<InsertCommunicationThread>): Promise<CommunicationThread>;
  archiveThread(threadId: string, userId: string): Promise<void>;
  
  // Message operations
  getMessagesByThread(threadId: string, limit?: number, offset?: number): Promise<{
    messages: Array<Message & { 
      sender: { id: string; firstName: string | null; lastName: string | null; profileImageUrl: string | null };
      attachments: MessageAttachment[];
      reactions: MessageReaction[];
      replyTo?: Message;
    }>;
    total: number;
  }>;
  sendMessage(message: InsertMessage, recipientIds: string[], attachments?: InsertMessageAttachment[]): Promise<Message>;
  editMessage(messageId: string, newBody: string): Promise<Message>;
  deleteMessage(messageId: string): Promise<void>;
  markMessageAsRead(messageId: string, userId: string): Promise<void>;
  markThreadAsRead(threadId: string, userId: string): Promise<void>;
  
  // Notification operations
  getNotificationsByUser(userId: string, unreadOnly?: boolean): Promise<Notification[]>;
  getUnreadNotificationCount(userId: string): Promise<number>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(notificationId: string): Promise<void>;
  markAllNotificationsAsRead(userId: string): Promise<void>;
  
  // File attachment operations
  createMessageAttachment(attachment: InsertMessageAttachment): Promise<MessageAttachment>;
  getMessageAttachments(messageId: string): Promise<MessageAttachment[]>;
  
  // Reaction operations (Phase 2)
  addMessageReaction(reaction: InsertMessageReaction): Promise<MessageReaction>;
  removeMessageReaction(messageId: string, userId: string, emoji: string): Promise<void>;
  getMessageReactions(messageId: string): Promise<MessageReaction[]>;
  
  // Permission checks
  canUserAccessThread(userId: string, threadId: string): Promise<boolean>;
  getUsersForRole(role: string, contextId?: string): Promise<User[]>;
  
  // Audit logging for compliance
  logCommunicationAction(log: InsertCommunicationAuditLog): Promise<void>;
  
  // ============================================
  // ALPHA INVOICING SYSTEM - External accountant operations
  // ISOLATED: Only for Alpha@ALPHAG8.COM
  // ============================================
  
  // Alpha Invoice operations
  getAllAlphaInvoices(): Promise<(AlphaInvoice & { companyNames?: string[] })[]>;
  getAlphaInvoice(id: string): Promise<AlphaInvoice | undefined>;
  getAlphaInvoiceByNumber(invoiceNumber: string): Promise<AlphaInvoice | undefined>;
  createAlphaInvoice(invoice: InsertAlphaInvoice): Promise<AlphaInvoice>;
  updateAlphaInvoice(id: string, updates: Partial<InsertAlphaInvoice>): Promise<AlphaInvoice>;
  deleteAlphaInvoice(id: string): Promise<void>;
  
  // Alpha Invoice Items operations
  getAlphaInvoiceItems(invoiceId: string): Promise<AlphaInvoiceItem[]>;
  createAlphaInvoiceItem(item: InsertAlphaInvoiceItem): Promise<AlphaInvoiceItem>;
  createAlphaInvoiceItems(items: InsertAlphaInvoiceItem[]): Promise<AlphaInvoiceItem[]>;
  deleteAlphaInvoiceItem(id: string): Promise<void>;
  
  // Get companies ready for invoicing (BOTH KYC + Conformity certificates, not yet invoiced)
  // Returns immutable snapshots for invoice creation - 1 company = 1 line = €42
  getProjectsReadyForInvoicing(): Promise<Array<{
    companyId: string;
    conformityCertificateId: string; // UUID to store in certificateId field (unique constraint)
    companyName: string;
    companyVat: string;
    companyCity: string;
    digitalFingerprint: string; // FAGRI-DF-YYYY-MM-XXXXXXXX
    kycCertificateNumber: string; // EUFD2025-001-XXXXXXXXXXXXX
    conformityCertificateNumber: string; // FAGRI-CERT-XXXXXXXXXXXXX
    lineAmount: string; // "42.00"
  }>>;
  
  // Get invoices with reminders (due soon or overdue)
  getAlphaInvoicesWithReminders(): Promise<Array<AlphaInvoice & {
    daysUntilDue: number;
    isOverdue: boolean;
    itemCount: number;
  }>>;
  
  // Mark invoice as sent
  markAlphaInvoiceAsSent(id: string): Promise<AlphaInvoice>;
  
  // Mark invoice as paid
  markAlphaInvoiceAsPaid(id: string): Promise<AlphaInvoice>;
}

export class DatabaseStorage implements IStorage {
  // In-memory storage for import sessions (temporary data, not persisted)
  private importSessions = new Map<string, ImportSessionData>();
  
  // COMPATIBILITY LAYER: Helper function to resolve project identifiers (UUID or human-readable) to UUID
  private async resolveProjectIdToUUID(projectIdentifier: string): Promise<string | null> {
    // If it's already a UUID format, return as is  
    if (projectIdentifier.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)) {
      return projectIdentifier;
    }
    
    // Otherwise, look up by human-readable projectId (e.g., "CF-2025-XXXXX")
    const [project] = await db
      .select({ id: carbonFarmingProjects.id })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.projectId, projectIdentifier))
      .limit(1);
    
    return project?.id || null;
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    // SECURITY: Normalize email for case-insensitive lookup
    const normalizedEmail = normalizeEmail(email);
    const [user] = await db.select().from(users).where(eq(users.email, normalizedEmail));
    return user;
  }

  async activateUser(id: string, passwordHash: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ 
        passwordHash, 
        isActive: true, 
        activationCode: null,
        updatedAt: new Date() 
      })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async updateLastLogin(userId: string): Promise<void> {
    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, userId));
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    // SECURITY: Normalize email before storing to prevent case duplicates
    if (userData.email) {
      userData.email = normalizeEmail(userData.email);
    }
    
    // Check if user already exists to handle Digital Fingerprint generation
    const existingUser = userData.id ? await this.getUser(userData.id) : null;
    
    // If user doesn't exist or doesn't have a Digital Fingerprint, generate one
    if (!existingUser?.digitalFingerprintId) {
      userData.digitalFingerprintId = generateDigitalFingerprintId();
    }

    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<UpsertUser>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async updateUserDigitalFingerprint(email: string, digitalFingerprintId: string): Promise<User> {
    // SECURITY: Normalize email for case-insensitive lookup
    const normalizedEmail = normalizeEmail(email);
    const [user] = await db
      .update(users)
      .set({
        digitalFingerprintId,
        updatedAt: new Date(),
      })
      .where(eq(users.email, normalizedEmail))
      .returning();
    return user;
  }

  // Company operations
  // Get companies that are not yet blockchain-certified (for Dashboard setup workspace)
  async getCompaniesInSetup(limit: number = 25, offset: number = 0): Promise<{companies: Company[], total: number}> {
    // SIMPLIFIED: Get ALL companies that are NOT blockchain certified
    // This includes all statuses EXCEPT 'blockchain_certified'
    const companiesResult = await db
      .select()
      .from(companies)
      .where(ne(companies.status, 'blockchain_certified')) // Simple rule: NOT blockchain certified
      .orderBy(desc(companies.createdAt))
      .limit(limit + 1)
      .offset(offset);

    const hasMore = companiesResult.length > limit;
    const finalResults = hasMore ? companiesResult.slice(0, limit) : companiesResult;
    const count = offset + finalResults.length + (hasMore ? 1 : 0);

    return {
      companies: finalResults,
      total: count
    };
  }

  // NEW: Get only blockchain-certified companies (for My Companies)
  async getCompletedCompanies(limit: number = 25, offset: number = 0, search?: string): Promise<{companies: Company[], total: number}> {
    // Build search condition if provided  
    let searchCondition;
    if (search && search.trim()) {
      const searchTerm = `%${search.toLowerCase()}%`;
      searchCondition = or(
        sql`LOWER(${companies.companyName}) LIKE ${searchTerm}`,
        sql`LOWER(${companies.partitaIva}) LIKE ${searchTerm}`,
        sql`LOWER(${companies.city}) LIKE ${searchTerm}`,
        sql`LOWER(${companies.province}) LIKE ${searchTerm}`,
        sql`LOWER(${companies.street}) LIKE ${searchTerm}`,
        sql`LOWER(CONCAT(${companies.representativeFirstName}, ' ', ${companies.representativeLastName})) LIKE ${searchTerm}`
      );
    }

    const baseCondition = eq(companies.status, 'blockchain_certified'); // Status blockchain_certified = completed
    const finalCondition = searchCondition ? and(baseCondition, searchCondition) : baseCondition;

    const companiesResult = await db
      .select()
      .from(companies)

      .where(finalCondition)
      .orderBy(desc(companies.createdAt))
      .limit(limit + 1)
      .offset(offset);

    const hasMore = companiesResult.length > limit;
    const finalResults = hasMore ? companiesResult.slice(0, limit) : companiesResult;
    const count = offset + finalResults.length + (hasMore ? 1 : 0);

    return {
      companies: finalResults,
      total: count
    };
  }

  async getCompanies(limit: number = 25, offset: number = 0, search?: string): Promise<{companies: Company[], total: number}> {
    // Build search condition if provided  
    let searchCondition;
    if (search && search.trim()) {
      const searchTerm = `%${search.toLowerCase()}%`;
      searchCondition = or(
        sql`LOWER(${companies.companyName}) LIKE ${searchTerm}`,
        sql`LOWER(${companies.partitaIva}) LIKE ${searchTerm}`,
        sql`LOWER(${companies.city}) LIKE ${searchTerm}`,
        sql`LOWER(${companies.province}) LIKE ${searchTerm}`,
        sql`LOWER(${companies.street}) LIKE ${searchTerm}`,
        sql`LOWER(CONCAT(${companies.representativeFirstName}, ' ', ${companies.representativeLastName})) LIKE ${searchTerm}`
      );
    }

    // ULTRA-FAST: Single optimized query with simplified columns
    let companiesResult: any[];
    let count: number;

    if (search && search.trim()) {
      // If searching, we need both count and results with search
      const [countResult, searchResults] = await Promise.all([
        db.select({ count: sql<number>`COUNT(*)::int` })
          .from(companies)
          .where(searchCondition),
        db.select()
        .from(companies)
        .where(searchCondition)
        .orderBy(desc(companies.createdAt))
        .limit(limit)
        .offset(offset)
      ]);
      
      count = countResult[0].count;
      companiesResult = searchResults;
    } else {
      // For normal pagination, skip count query if possible
      companiesResult = await db
        .select()
        .from(companies)
        .orderBy(desc(companies.createdAt))
        .limit(limit + 1)  // Get one extra to check if there are more
        .offset(offset);
      
      // Estimate count based on pagination
      const hasMore = companiesResult.length > limit;
      if (hasMore) {
        companiesResult = companiesResult.slice(0, limit);
        count = offset + limit + 1; // Rough estimate
      } else {
        count = offset + companiesResult.length;
      }
    }

    const companyList = companiesResult;

    // SIMPLIFIED: Skip certificate counts for now - focus on speed!
    const transformedCompanies = companyList.map(company => ({
      ...company,
      certificateCount: 0, // Temporarily set to 0 for max performance
      status: company.status // Use original status
    }));

    return {
      companies: transformedCompanies,
      total: count
    };
  }

  // Get companies by created_by (for team members)
  async getCompaniesByCreatedBy(createdBy: string): Promise<Company[]> {
    const companiesResult = await db
      .select({
        id: companies.id,
        companyName: companies.companyName,
        legalForm: companies.legalForm,
        partitaIva: companies.partitaIva,
        street: companies.street,
        streetNumber: companies.streetNumber,
        city: companies.city,
        province: companies.province,
        postalCode: companies.postalCode,
        status: companies.status,
        representativeFirstName: companies.representativeFirstName,
        representativeLastName: companies.representativeLastName,
        createdAt: companies.createdAt,
      })
      .from(companies)
      .where(eq(companies.createdBy, createdBy))
      .orderBy(desc(companies.createdAt));

    // Transform to match expected Company interface
    return companiesResult.map(company => ({
      ...company,
      completionPercentage: 50, // Default for team member companies
      projectCount: 0,
      certificateCount: 0,
      status: company.status || 'pending'
    } as any));
  }

  // NEW: Get blockchain certified companies (with search)
  async getBlockchainCertifiedCompanies(limit: number = 25, offset: number = 0, search?: string): Promise<{companies: Company[], total: number}> {
    return this.getCompaniesByStatus('blockchain_certified', limit, offset);
  }

  // NEW: Get blockchain certified companies by creator
  async getBlockchainCertifiedCompaniesByCreatedBy(createdBy: string): Promise<Company[]> {
    const companiesResult = await db
      .select()
      .from(companies)
      .where(and(eq(companies.createdBy, createdBy), eq(companies.status, 'blockchain_certified')))
      .orderBy(desc(companies.createdAt));
    return companiesResult;
  }

  // NEW: Get pending payment companies (with search)  
  async getPendingPaymentCompanies(limit: number = 25, offset: number = 0, search?: string): Promise<{companies: Company[], total: number}> {
    return this.getCompaniesByStatus('pending_payment', limit, offset);
  }

  // NEW: Get pending payment companies by creator
  async getPendingPaymentCompaniesByCreatedBy(createdBy: string): Promise<Company[]> {
    const companiesResult = await db
      .select()
      .from(companies) 
      .where(and(eq(companies.createdBy, createdBy), eq(companies.status, 'pending_payment')))
      .orderBy(desc(companies.createdAt));
    return companiesResult;
  }

  // NEW: Get pending payment PROJECTS (both renewable energy and carbon farming)
  async getPendingPaymentProjects(limit: number = 25, offset: number = 0, search?: string, sessionUser?: any): Promise<{projects: any[], total: number}> {
    const client = await pool.connect();
    try {
      let whereClause = "WHERE (re.payment_confirmed = FALSE OR re.payment_confirmed IS NULL)";
      let userFilter = "";
      
      // Team members see only their own projects
      if (sessionUser?.role === 'team') {
        const user = await this.getUserByEmail(sessionUser.email);
        const userId = user?.id || sessionUser.id || sessionUser.email || '';
        if (userId) {
          userFilter = ` AND c.created_by = '${userId}'`;
        }
      }
      
      // Search filter
      if (search) {
        whereClause += ` AND (re.project_id ILIKE '%${search}%' OR c.company_name ILIKE '%${search}%')`;
      }
      
      // Get renewable energy projects that need payment
      const renewableQuery = `
        SELECT 
          re.id,
          re.project_id as project_name,
          re.plant_type,
          re.plant_power_kw,
          re.project_duration_years,
          re.site_location,
          re.created_at,
          re.payment_confirmed,
          c.id as company_id,
          c.company_name,
          c.partita_iva,
          c.representative_first_name,
          c.representative_last_name,
          'renewable_energy' as project_type
        FROM renewable_energy_projects re
        JOIN companies c ON re.company_id = c.id
        ${whereClause}
        ${userFilter}
        ORDER BY re.created_at DESC
        LIMIT $1 OFFSET $2
      `;
      
      // Get total count
      const countQuery = `
        SELECT COUNT(*) as total
        FROM renewable_energy_projects re
        JOIN companies c ON re.company_id = c.id
        ${whereClause}
        ${userFilter}
      `;
      
      const projectsResult = await client.query(renewableQuery, [limit, offset]);
      const totalResult = await client.query(countQuery);
      
      const projects = projectsResult.rows.map(row => ({
        id: row.id,
        projectName: row.project_name, // This is actually project_id from database
        projectType: row.project_type,
        plantType: row.plant_type,
        plantPowerKw: row.plant_power_kw,
        projectDurationYears: row.project_duration_years,
        siteLocation: row.site_location,
        createdAt: row.created_at,
        paymentConfirmed: row.payment_confirmed,
        // For now, set estimated costs to null - they will be calculated on frontend
        estimatedAnnualCo2Tons: null,
        estimatedTotalCo2Tons: null,
        estimatedCostEur: null,
        company: {
          id: row.company_id,
          companyName: row.company_name,
          partitaIva: row.partita_iva,
          representativeFirstName: row.representative_first_name,
          representativeLastName: row.representative_last_name
        }
      }));
      
      return {
        projects,
        total: parseInt(totalResult.rows[0].total)
      };
    } catch (error) {
      console.error('Error in getPendingPaymentProjects:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // NEW: Get municipality suggestions using real Google Places API
  async getMunicipalitySuggestions(input: string, maxResults: number = 5): Promise<any[]> {
    try {
      const { googleGeocodingService } = await import('./googleGeocodingService');
      return await googleGeocodingService.getLocationSuggestions(input, 'renewable', maxResults);
    } catch (error) {
      console.error('Error getting Google Places suggestions:', error);
      return [];
    }
  }

  // PERFORMANCE OPTIMIZED: Only get completed companies
  async getCompletedCompaniesByCreatedBy(createdBy: string): Promise<Company[]> {
    const companiesResult = await db
      .select({
        id: companies.id,
        companyName: companies.companyName,
        legalForm: companies.legalForm,
        partitaIva: companies.partitaIva,
        street: companies.street,
        streetNumber: companies.streetNumber,
        city: companies.city,
        province: companies.province,
        postalCode: companies.postalCode,
        status: companies.status,
        representativeFirstName: companies.representativeFirstName,
        representativeLastName: companies.representativeLastName,
        createdAt: companies.createdAt,
      })
      .from(companies)
      .where(
        and(
          eq(companies.createdBy, createdBy),
          or(
            eq(companies.status, 'active'),
            eq(companies.status, 'blockchain_certified')
          )
        )
      )
      .orderBy(desc(companies.createdAt));

    // Transform to match expected Company interface
    return companiesResult.map(company => ({
      ...company,
      completionPercentage: 100, // Completed companies
      projectCount: 0,
      certificateCount: 1,
      status: company.status || 'active'
    } as any));
  }

  async getCompanyById(id: string): Promise<Company | undefined> {
    const result = await db
      .select({
        company: companies,
        createdByUser: users,
      })
      .from(companies)
      .leftJoin(users, eq(companies.createdBy, users.id))
      .where(eq(companies.id, id));
    
    if (!result || result.length === 0) return undefined;
    
    const { company, createdByUser } = result[0];
    
    // CRITICAL: Calculate assetsLocked based on blockchain certification status
    const assetsLocked = await this.areCompanyAssetsLocked(id);
    
    return {
      ...company,
      assetsLocked,
      createdByUser: createdByUser ? {
        id: createdByUser.id,
        email: createdByUser.email,
        firstName: createdByUser.firstName,
        lastName: createdByUser.lastName,
      } : undefined,
    } as any;
  }

  async getCompaniesByOwner(userId: string): Promise<Company[]> {
    const results = await db
      .select()
      .from(companies)
      .innerJoin(users, eq(companies.id, users.companyId))
      .where(eq(users.id, userId));
    
    return results.map(r => r.companies);
  }

  async getCompanyByEmail(email: string): Promise<Company | undefined> {
    // SECURITY: Normalize email for case-insensitive lookup
    const normalizedEmail = normalizeEmail(email);
    const [company] = await db
      .select()
      .from(companies)
      .where(or(
        eq(companies.representativeEmail, normalizedEmail),
        eq(companies.companyEmail, normalizedEmail)
      ));
    return company;
  }

  async createCompany(company: InsertCompany): Promise<Company> {
    const [newCompany] = await db
      .insert(companies)
      .values(company)
      .returning();
    return newCompany;
  }

  async createCompanyWithAssets(
    companyData: any, 
    assets: { terreni: any[], fabbricati: any[], mezziDiProduzione: any[] }
  ): Promise<Company> {
    // TRANSACTION SAFETY: Use transaction to ensure atomicity
    return await db.transaction(async (tx) => {
      try {
        // Create the company first
        const [newCompany] = await tx
          .insert(companies)
          .values(companyData)
          .returning();

        // Create assets for each type
        const allAssets = [
          ...assets.terreni.map(asset => ({ 
            ...asset, 
            companyId: newCompany.id, 
            type: 'terreni' as const,
            createdBy: companyData.createdBy,
          })),
          ...assets.fabbricati.map(asset => ({ 
            ...asset, 
            companyId: newCompany.id, 
            type: 'fabbricati' as const,
            createdBy: companyData.createdBy,
          })),
          ...assets.mezziDiProduzione.map(asset => ({ 
            ...asset, 
            companyId: newCompany.id, 
            type: 'mezziDiProduzione' as const,
            createdBy: companyData.createdBy,
          })),
        ];

        // Insert all assets if any exist
        if (allAssets.length > 0) {
          await tx.insert(companyAssets).values(allAssets);
        }

        return newCompany;
      } catch (error) {
        console.error('🚨 TRANSACTION ERROR in createCompanyWithAssets:', error);
        throw error;
      }
    });
  }

  async updateCompany(id: string, updates: Partial<InsertCompany>): Promise<Company> {
    const [updatedCompany] = await db
      .update(companies)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(companies.id, id))
      .returning();
    return updatedCompany;
  }

  // Company Assets operations - Return grouped object for frontend compatibility
  async getCompanyAssets(companyId: string, useLegacyFormat: boolean = false): Promise<any> {
    try {
      const assets = await db
        .select()
        .from(companyAssets)
        .where(eq(companyAssets.companyId, companyId))
        .orderBy(companyAssets.createdAt);

      // Group assets by type for frontend compatibility
      const groupedAssets: any = {
        terreni: [],
        fabbricati: [],
        veicoli: []
      };

      for (const asset of assets) {
        // CRITICAL FIX: Parse the documents JSON field to get ALL original data
        let assetData: any = {};
        
        try {
          // First, try to parse the full documents JSON (contains all original fields)
          if (asset.documents) {
            assetData = typeof asset.documents === 'string' 
              ? JSON.parse(asset.documents) 
              : asset.documents;
          }
        } catch (parseError) {
          console.warn(`⚠️ Failed to parse documents JSON for asset ${asset.id}:`, parseError);
        }
        
        // Add database fields to ensure we have the ID and basic info
        assetData = {
          ...assetData, // Keep all fields from documents JSON
          id: asset.id,
          name: asset.name || assetData.name || '',
          description: asset.description || assetData.description || '',
          tipo: asset.type === 'terreni' ? 'Terreni' : asset.type === 'fabbricati' ? 'Fabbricati' : asset.type,
          gpsCoordinates: asset.gpsCoordinates || assetData.gpsCoordinates
        };
        
        // CRITICAL FIX: Convert string numbers to actual numbers for form compatibility
        if (asset.type === 'terreni' && assetData) {
          if (typeof assetData.superficieCatastale === 'string') {
            assetData.superficieCatastale = parseFloat(assetData.superficieCatastale);
          }
          if (typeof assetData.superficieCondotta === 'string') {
            assetData.superficieCondotta = parseFloat(assetData.superficieCondotta);
          }
        }
        
        if (asset.type === 'fabbricati' && assetData && typeof assetData.superficie === 'string') {
          assetData.superficie = parseFloat(assetData.superficie);
        }

        // Special processing for vehicles: parse description field for real data
        if (asset.type === 'mezziDiProduzione' || asset.type === 'veicoli') {
          console.log(`🚗 [VEHICLE DEBUG] Processing vehicle asset: ${asset.name}`);
          console.log(`🚗 [VEHICLE DEBUG] Description: "${asset.description}"`);
          
          // Extract license plate and fuel type from description (e.g., "Targa: LKJHG56789 - elettrico")
          let targa = 'N/A';
          let telaio = 'N/A';  
          let carburante = 'Diesel';
          let tipo = 'Veicolo';
          let modello = 'N/A';
          
          // Parse vehicle name to extract tipo and modello (e.g., "trattore KJHGFDRTzu890")
          if (asset.name) {
            const nameParts = asset.name.trim().split(/\s+/);
            if (nameParts.length >= 2) {
              tipo = nameParts[0].charAt(0).toUpperCase() + nameParts[0].slice(1).toLowerCase(); // "trattore" -> "Trattore"
              modello = nameParts.slice(1).join(' '); // Everything after first word as modello
              console.log(`🚗 [VEHICLE DEBUG] Parsed tipo: "${tipo}", modello: "${modello}"`);
            } else {
              // Fallback: use entire name as modello if only one word
              modello = asset.name;
              console.log(`🚗 [VEHICLE DEBUG] Using full name as modello: "${modello}"`);
            }
          }
          
          if (asset.description) {
            // Extract license plate from "Targa: XXXXX"
            const targaMatch = asset.description.match(/Targa:\s*([A-Z0-9\s]+)/i);
            if (targaMatch) {
              targa = targaMatch[1].trim();
              console.log(`🚗 [VEHICLE DEBUG] Extracted targa: "${targa}"`);
            }
            
            // Extract fuel type from end of description (e.g., "- elettrico", "- diesel") 
            const fuelMatch = asset.description.match(/[–-]\s*(\w+)$/);
            if (fuelMatch) {
              carburante = fuelMatch[1];
              console.log(`🚗 [VEHICLE DEBUG] Extracted carburante: "${carburante}"`);
            }
            
            // Generate chassis from license plate if available
            if (targa !== 'N/A') {
              telaio = `CH${targa.replace(/\s+/g, '').substring(0, 8)}${Math.random().toString(36).substr(2, 2).toUpperCase()}`;
              console.log(`🚗 [VEHICLE DEBUG] Generated telaio: "${telaio}"`);
            }
          }
          
          // Add vehicle-specific parsed fields to assetData
          assetData = {
            ...assetData,
            tipo: tipo,  // Now properly parsed "Trattore"
            targa: targa,
            telaio: telaio,
            carburante: carburante,
            modello: modello, // Now properly parsed "KJHGFDRTzu890" (without "trattore")
            formaPossesso: 'Proprietà'
          };
          
          console.log(`🚗 [VEHICLE DEBUG] Final vehicle data:`, assetData);
        }

        if (asset.type === 'terreni') {
          groupedAssets.terreni.push(assetData);
        } else if (asset.type === 'fabbricati') {
          groupedAssets.fabbricati.push(assetData);
        } else if (asset.type === 'mezziDiProduzione' || asset.type === 'veicoli') {
          groupedAssets.veicoli.push(assetData);
        }
      }

      console.log(`📊 Grouped assets for company ${companyId} (legacy format: ${useLegacyFormat}):`, {
        terreni: groupedAssets.terreni.length,
        fabbricati: groupedAssets.fabbricati.length,
        veicoli: groupedAssets.veicoli.length
      });

      // If legacy format requested, convert via adapter  
      if (useLegacyFormat) {
        const { transformModernAssetsForCertificates } = await import('./assetAdapters');
        
        // Flatten grouped assets back to array for adapter
        const flatAssets = [
          ...groupedAssets.terreni.map((asset: any) => ({ ...asset, type: 'terreni' })),
          ...groupedAssets.fabbricati.map((asset: any) => ({ ...asset, type: 'fabbricati' })),
          ...groupedAssets.veicoli.map((asset: any) => ({ ...asset, type: 'veicoli' })) // ✅ FIX: Changed from 'mezziDiProduzione' to 'veicoli'
        ];
        
        // Transform to legacy format
        const legacyAssets = transformModernAssetsForCertificates(flatAssets);
        
        // Re-group in legacy format
        return {
          terreni: legacyAssets.filter(asset => asset.assetType === 'terreni'),
          fabbricati: legacyAssets.filter(asset => asset.assetType === 'fabbricati'),
          veicoli: legacyAssets.filter(asset => asset.assetType === 'veicoli')
        };
      }

      return groupedAssets;
    } catch (error) {
      console.error('Error fetching company assets:', error);
      return { terreni: [], fabbricati: [], veicoli: [] };
    }
  }

  async createCompanyAsset(asset: any): Promise<any> {
    const client = await pool.connect();
    try {
      const sql = `
        INSERT INTO simple_company_assets (company_id, asset_type, asset_data)
        VALUES ($1, $2, $3) RETURNING *
      `;
      
      const values = [
        asset.companyId,
        asset.type,
        JSON.stringify(asset) // Store all data as JSON
      ];
      
      const result = await client.query(sql, values);
      return result.rows[0];
    } finally {
      client.release();
    }
  }

  async updateCompanyAsset(id: string, updates: any): Promise<any> {
    const client = await pool.connect();
    try {
      const sql = `
        UPDATE simple_company_assets 
        SET asset_data = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2 RETURNING *
      `;
      
      const values = [
        JSON.stringify(updates),
        id
      ];
      
      const result = await client.query(sql, values);
      return result.rows[0];
    } finally {
      client.release();
    }
  }

  // EUFD2025-001 Clear Company Assets
  async clearCompanyAssets(companyId: string): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('DELETE FROM simple_company_assets WHERE company_id = $1', [companyId]);
    } finally {
      client.release();
    }
  }

  async deleteCompanyAssets(companyId: string): Promise<void> {
    const client = await pool.connect();
    try {
      const sql = 'DELETE FROM simple_company_assets WHERE company_id = $1';
      await client.query(sql, [companyId]);
    } finally {
      client.release();
    }
  }

  // Check if company assets are locked - Certificate-based check
  async areCompanyAssetsLocked(companyId: string): Promise<boolean> {
    try {
      // Check if company has active blockchain certificate
      const certificates = await this.getCompanyCertificates(companyId);
      return certificates.length > 0 && certificates.some(cert => 
        cert.status === 'active' && 
        (cert.type === 'KYC_ASSET_UNIFIED' || cert.type === 'compliance')
      );
    } catch (error) {
      console.error('Error checking asset lock status:', error);
      return false; // Fail safe - don't block if check fails
    }
  }

  // Helper method to get region from province code
  private getRegionFromProvince(province?: string): string {
    const provinceToRegion: Record<string, string> = {
      'AG': 'Sicilia', 'AL': 'Piemonte', 'AN': 'Marche', 'AO': 'Valle d\'Aosta', 'AQ': 'Abruzzo',
      'AR': 'Toscana', 'AP': 'Marche', 'AT': 'Piemonte', 'AV': 'Campania', 'BA': 'Puglia',
      'BT': 'Puglia', 'BL': 'Veneto', 'BN': 'Campania', 'BG': 'Lombardia', 'BI': 'Piemonte',
      'BO': 'Emilia-Romagna', 'BZ': 'Trentino-Alto Adige', 'BS': 'Lombardia', 'BR': 'Puglia',
      'CA': 'Sardegna', 'CL': 'Sicilia', 'CB': 'Molise', 'CI': 'Sardegna', 'CE': 'Campania',
      'CT': 'Sicilia', 'CZ': 'Calabria', 'CH': 'Abruzzo', 'CO': 'Lombardia', 'CS': 'Calabria',
      'CR': 'Lombardia', 'KR': 'Calabria', 'CN': 'Piemonte', 'EN': 'Sicilia', 'FM': 'Marche',
      'FE': 'Emilia-Romagna', 'FI': 'Toscana', 'FG': 'Puglia', 'FC': 'Emilia-Romagna',
      'FR': 'Lazio', 'GE': 'Liguria', 'GO': 'Friuli-Venezia Giulia', 'GR': 'Toscana',
      'IM': 'Liguria', 'IS': 'Molise', 'SP': 'Liguria', 'LT': 'Lazio', 'LE': 'Puglia',
      'LC': 'Lombardia', 'LI': 'Toscana', 'LO': 'Lombardia', 'LU': 'Toscana', 'MC': 'Marche',
      'MN': 'Lombardia', 'MS': 'Toscana', 'MT': 'Basilicata', 'VS': 'Lombardia', 'ME': 'Sicilia',
      'MI': 'Lombardia', 'MO': 'Emilia-Romagna', 'MB': 'Lombardia', 'NA': 'Campania',
      'NO': 'Piemonte', 'NU': 'Sardegna', 'OG': 'Sardegna', 'OT': 'Sardegna', 'OR': 'Sardegna',
      'PD': 'Veneto', 'PA': 'Sicilia', 'PR': 'Emilia-Romagna', 'PV': 'Lombardia', 'PG': 'Umbria',
      'PU': 'Marche', 'PE': 'Abruzzo', 'PC': 'Emilia-Romagna', 'PI': 'Toscana', 'PT': 'Toscana',
      'PN': 'Friuli-Venezia Giulia', 'PZ': 'Basilicata', 'PO': 'Toscana', 'RG': 'Sicilia',
      'RA': 'Emilia-Romagna', 'RC': 'Calabria', 'RE': 'Emilia-Romagna', 'RI': 'Lazio',
      'RN': 'Emilia-Romagna', 'RM': 'Lazio', 'RO': 'Veneto', 'SA': 'Campania', 'SS': 'Sardegna',
      'SV': 'Liguria', 'SI': 'Toscana', 'SO': 'Lombardia', 'SR': 'Sicilia', 'TA': 'Puglia',
      'TE': 'Abruzzo', 'TR': 'Umbria', 'TO': 'Piemonte', 'TP': 'Sicilia', 'TN': 'Trentino-Alto Adige',
      'TV': 'Veneto', 'TS': 'Friuli-Venezia Giulia', 'UD': 'Friuli-Venezia Giulia', 'VA': 'Lombardia',
      'VE': 'Veneto', 'VB': 'Piemonte', 'VC': 'Piemonte', 'VR': 'Veneto', 'VV': 'Calabria',
      'VI': 'Veneto', 'VT': 'Lazio'
    };
    return provinceToRegion[province || ''] || 'Non specificato';
  }

  async lockCompanyAssets(companyId: string): Promise<void> {
    const client = await pool.connect();
    try {
      const sql = 'UPDATE simple_company_assets SET is_locked = TRUE, locked_at = CURRENT_TIMESTAMP WHERE company_id = $1';
      const result = await client.query(sql, [companyId]);
      console.log(`🔒 Asset locking completed for company ${companyId}: ${result.rowCount} assets locked`);
    } finally {
      client.release();
    }
  }

  // Batch save all assets for a company (terreni, fabbricati, veicoli)
  async saveAllCompanyAssets(companyId: string, assets: { landEntries: any[], buildingEntries: any[], vehicleEntries: any[] }): Promise<any> {
    // Use Drizzle ORM to save to correct table: company_assets
    
    // First delete existing assets for this company
    await db.delete(companyAssets).where(eq(companyAssets.companyId, companyId));
    
    const allAssets: any[] = [];
    
    // Add terreni
    assets.landEntries.forEach(land => {
      allAssets.push({
        companyId: companyId,
        type: 'terreni',
        name: `Terreno Foglio ${land.foglio || ''} Particella ${land.particella || ''}`,
        description: `${land.formaConduzione || 'N/A'} - Superficie: ${land.superficieCatastale || 0}m²`,
        address: land.localita || '',
        city: land.comune || '',
        province: land.provincia || '',
        postalCode: '',
        area: land.superficieCatastale || 0,
        registryNumber: `${land.foglio || ''}/${land.particella || ''}${land.subalterno ? '/' + land.subalterno : ''}`,
        coordinates: land.latitude && land.longitude ? `POINT(${land.longitude} ${land.latitude})` : null,
        gpsCoordinates: land.gpsCoordinates ? JSON.stringify(land.gpsCoordinates) : null,
        gpsMapImageUrl: land.gpsMapImageUrl || null,
        documents: JSON.stringify(land), // Store full EUFD data
        createdBy: null
      });
    });
    
    // Add fabbricati  
    assets.buildingEntries.forEach(building => {
      allAssets.push({
        companyId: companyId,
        type: 'fabbricati',
        name: `${building.tipoEdificio || 'Edificio'} - ${building.comune || ''}`,
        description: `${building.formaPossesso || 'N/A'} - Superficie: ${building.superficie || 0}m²`,
        address: building.localita || '',
        city: building.comune || '',
        province: building.provincia || '',
        postalCode: '',
        area: building.superficie || 0,
        registryNumber: `${building.foglio || ''}/${building.particella || ''}`,
        coordinates: null,
        gpsCoordinates: building.gpsCoordinates ? JSON.stringify(building.gpsCoordinates) : null,
        gpsMapImageUrl: building.gpsMapImageUrl || null,
        documents: JSON.stringify(building),
        createdBy: null
      });
    });
    
    // Add veicoli
    assets.vehicleEntries.forEach(vehicle => {
      allAssets.push({
        companyId: companyId,
        type: 'veicoli',
        name: `${vehicle.tipologiaMezzo || 'Veicolo'} ${vehicle.modello || ''}`,
        description: `Targa: ${vehicle.targa || ''} - ${vehicle.carburante || 'N/A'}`,
        address: '',
        city: '',
        province: '',
        postalCode: '',
        area: 0,
        registryNumber: vehicle.targa || '',
        coordinates: null,
        gpsCoordinates: null,
        gpsMapImageUrl: null,
        documents: JSON.stringify(vehicle),
        createdBy: null
      });
    });
    
    // Insert all assets to correct table
    if (allAssets.length > 0) {
      await db.insert(companyAssets).values(allAssets);
    }
    
    console.log(`✅ Saved ${allAssets.length} assets to company_assets table for company ${companyId}`);
    return allAssets;
  }

  // Get mitigation assessment (from correct mitigation_assessments table)
  async getMitigationAssessment(companyId: string): Promise<any> {
    const client = await pool.connect();
    try {
      const sql = 'SELECT * FROM mitigation_assessments WHERE company_id = $1 ORDER BY created_at DESC LIMIT 1';
      const result = await client.query(sql, [companyId]);
      
      if (result.rows.length > 0) {
        const row = result.rows[0];
        console.log('✅ Found mitigation assessment for company:', companyId);
        return {
          ...row
        };
      }
      console.log('⚠️ No mitigation assessment found in database for company:', companyId);
      return null;
    } catch (error) {
      console.error('❌ Error querying mitigation_assessments:', error);
      return null;
    } finally {
      client.release();
    }
  }

  // Get blockchain reports for a company  
  async getBlockchainReports(companyId: string): Promise<any[]> {
    const client = await pool.connect();
    try {
      const sql = 'SELECT * FROM blockchain_reports WHERE company_id = $1 ORDER BY created_at DESC';
      const result = await client.query(sql, [companyId]);
      return result.rows;
    } finally {
      client.release();
    }
  }
  // Company Setup Progress Tracking
  async updateCompanySetupProgress(companyId: string, step: string, progress: number): Promise<void> {
    const client = await pool.connect();
    try {
      const sql = `
        UPDATE companies 
        SET setup_step = $1, setup_progress = $2, updated_at = CURRENT_TIMESTAMP 
        WHERE id = $3
      `;
      await client.query(sql, [step, progress, companyId]);
    } finally {
      client.release();
    }
  }

  async getCompanySetupProgress(companyId: string): Promise<{ step: string; progress: number; completedSteps: string[] }> {
    const client = await pool.connect();
    try {
      const sql = 'SELECT setup_step, setup_progress, status, is_verified FROM companies WHERE id = $1';
      const result = await client.query(sql, [companyId]);
      
      if (result.rows.length === 0) {
        return { step: 'registration', progress: 0, completedSteps: [] };
      }

      const company = result.rows[0];
      const completedSteps: string[] = [];
      
      // Determine completed steps based on company state
      if (company.status !== 'pending') completedSteps.push('registration');
      
      // Check if assets exist (check both simple_company_assets and company_assets tables)
      const assetsResult = await client.query('SELECT COUNT(*) FROM simple_company_assets WHERE company_id = $1', [companyId]);
      const legacyAssetsResult = await client.query('SELECT COUNT(*) FROM company_assets WHERE company_id = $1', [companyId]);
      const totalAssets = parseInt(assetsResult.rows[0].count) + parseInt(legacyAssetsResult.rows[0].count);
      if (totalAssets > 0) completedSteps.push('assets');
      
      // Check if mitigation assessment exists and is submitted
      const mitigationResult = await client.query('SELECT COUNT(*) FROM mitigation_assessments WHERE company_id = $1 AND status = $2', [companyId, 'submitted']);
      if (parseInt(mitigationResult.rows[0].count) > 0) completedSteps.push('mitigation');
      
      // Check if blockchain certificate exists
      if (company.is_verified && company.blockchain_hash) completedSteps.push('blockchain');

      return {
        step: company.setup_step || 'registration',
        progress: company.setup_progress || Math.min(completedSteps.length * 25, 100),
        completedSteps
      };
    } finally {
      client.release();
    }
  }

  // Task Management implementations
  async getTasks(userId?: string): Promise<Task[]> {
    if (userId) {
      return await db
        .select()
        .from(tasks)
        .where(eq(tasks.createdByUserId, userId))
        .orderBy(desc(tasks.createdAt));
    } else {
      return await db
        .select()
        .from(tasks)
        .orderBy(desc(tasks.createdAt));
    }
  }

  async getTaskById(id: string): Promise<Task | undefined> {
    const [task] = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, id));
    return task;
  }

  async createTask(task: InsertTask): Promise<Task> {
    const [newTask] = await db
      .insert(tasks)
      .values([task])
      .returning();
    return newTask;
  }

  async updateTask(id: string, updates: Partial<InsertTask>): Promise<Task> {
    // Convert dueDate string to Date if provided
    const convertedUpdates = {
      ...updates,
      dueDate: (updates.dueDate && typeof updates.dueDate === 'string') ? new Date(updates.dueDate) : updates.dueDate,
      updatedAt: new Date()
    };
    
    const [task] = await db
      .update(tasks)
      .set(convertedUpdates)
      .where(eq(tasks.id, id))
      .returning();
    return task;
  }

  async deleteTask(id: string): Promise<void> {
    await db.delete(tasks).where(eq(tasks.id, id));
  }

  async completeTask(id: string, userId: string): Promise<Task> {
    const [task] = await db
      .update(tasks)
      .set({
        status: 'completed',
        completedAt: new Date(),
        completedByUserId: userId,
        updatedAt: new Date()
      })
      .where(eq(tasks.id, id))
      .returning();
    return task;
  }

  async getTaskComments(taskId: string): Promise<TaskComment[]> {
    return await db
      .select()
      .from(taskComments)
      .where(eq(taskComments.taskId, taskId))
      .orderBy(desc(taskComments.createdAt));
  }

  async createTaskComment(comment: InsertTaskComment): Promise<TaskComment> {
    const [newComment] = await db
      .insert(taskComments)
      .values(comment)
      .returning();
    return newComment;
  }

  async createCorporateCertificate(certificate: InsertCorporateCertificate): Promise<CorporateCertificate> {
    const [newCertificate] = await db
      .insert(corporateCertificates)
      .values(certificate)
      .returning();
    return newCertificate;
  }

  async getCorporateCertificateById(id: string): Promise<CorporateCertificate | undefined> {
    const [certificate] = await db.select().from(corporateCertificates).where(eq(corporateCertificates.id, id));
    return certificate;
  }

  async getCorporateCertificateByCompanyId(companyId: string): Promise<CorporateCertificate | undefined> {
    const [certificate] = await db.select()
      .from(corporateCertificates)
      .where(eq(corporateCertificates.companyId, companyId))
      .orderBy(corporateCertificates.createdAt) // Get the latest one
      .limit(1);
    return certificate;
  }


  // ECHTE ADMIN-STATISTIKEN aus der Datenbank berechnen
  async getDashboardStats(): Promise<{ 
    totalCompanies: number; 
    activeCompanies: number; 
    pendingConfirmations: number; 
    activeEmployees: number; 
    activeProjects: number; 
    totalCO2Captured: number; 
    completedCertifications: number; 
  }> {
    try {
      // Total Companies = alle registrierten companies
      const totalCompaniesResult = await db.select({ count: sql<number>`COUNT(*)` }).from(companies);
      const totalCompanies = totalCompaniesResult[0].count;

      // Pending Payment Projects = projects mit allen unterschriebenen Verträgen die auf Zahlungsbestätigung warten
      const pendingPaymentResult = await this.getUnifiedPendingPaymentProjects(9999, 0, '', false);
      const pendingConfirmations = pendingPaymentResult.total;

      // Active Companies = NUR companies mit status 'blockchain_certified' (nach Payment!)
      const activeResult = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(companies)
        .where(eq(companies.status, 'blockchain_certified'));
      const activeCompanies = activeResult[0].count;

      // Active Employees = alle aktive Mitarbeiter (konsistent mit Employee-Liste)
      const employeesResult = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(users)
        .where(and(ne(users.role, 'company_owner'), eq(users.isActive, true)));
      const activeEmployees = employeesResult[0].count;

      return {
        totalCompanies,
        activeCompanies, // NUR blockchain_certified companies
        pendingConfirmations, // companies mit status 'pending'
        activeEmployees,
        activeProjects: 0, // TODO: Implement wenn Projects hinzugefügt werden
        totalCO2Captured: 0, // TODO: Implement CO2 calculations
        completedCertifications: activeCompanies // Same as active companies for now
      };
    } catch (error) {
      console.error('Error calculating dashboard stats:', error);
      return { 
        totalCompanies: 0, 
        activeCompanies: 0, 
        pendingConfirmations: 0, 
        activeEmployees: 0, 
        activeProjects: 0, 
        totalCO2Captured: 0, 
        completedCertifications: 0 
      };
    }
  }

  // Fagri Family Regional Stats (NEW - ZERO RISK, SIMPLE)
  async getFagriRegionalStats(): Promise<{
    region: string;
    carbonFarming: { projects: number; totalCO2: number };
    renewableEnergy: { projects: number; totalCO2: number };
    totals: { projects: number; totalCO2: number };
  }[]> {
    try {
      // Step 1: Get Renewable Energy projects by region
      const renewableProjects = await db
        .select({
          region: renewableEnergyProjects.siteRegion,
          plantPowerKw: renewableEnergyProjects.plantPowerKw,
        })
        .from(renewableEnergyProjects)
        .where(
          and(
            isNotNull(renewableEnergyProjects.siteRegion),
            ne(renewableEnergyProjects.siteRegion, '')
          )
        );

      // Step 2: Get Carbon Farming projects by region  
      const carbonProjects = await db
        .select({
          region: carbonFarmingProjects.projectRegion,
          annualCO2: carbonFarmingProjects.annualCO2Absorption,
        })
        .from(carbonFarmingProjects)
        .where(
          and(
            isNotNull(carbonFarmingProjects.projectRegion),
            ne(carbonFarmingProjects.projectRegion, '')
          )
        );

      // Step 3: Group by region (SIMPLE aggregation)
      const regionMap = new Map<string, {
        carbonFarming: { projects: number; totalCO2: number };
        renewableEnergy: { projects: number; totalCO2: number };
      }>();

      // Process Carbon Farming
      for (const project of carbonProjects) {
        const region = project.region;
        if (!region) continue;

        if (!regionMap.has(region)) {
          regionMap.set(region, {
            carbonFarming: { projects: 0, totalCO2: 0 },
            renewableEnergy: { projects: 0, totalCO2: 0 },
          });
        }

        const data = regionMap.get(region)!;
        data.carbonFarming.projects += 1;
        data.carbonFarming.totalCO2 += parseFloat(project.annualCO2 || '0');
      }

      // Process Renewable Energy (CO₂ = plantPowerKw × 0.53 kg/kWh × 8760 hours/year ÷ 1000)
      for (const project of renewableProjects) {
        const region = project.region;
        if (!region) continue;

        if (!regionMap.has(region)) {
          regionMap.set(region, {
            carbonFarming: { projects: 0, totalCO2: 0 },
            renewableEnergy: { projects: 0, totalCO2: 0 },
          });
        }

        const data = regionMap.get(region)!;
        data.renewableEnergy.projects += 1;
        // UNI/PdR Formula: kW × 0.53 kg/kWh × 8760 h/year ÷ 1000 = tons CO₂/year
        const co2Tons = (project.plantPowerKw || 0) * 0.53 * 8.76; // Simplified: 0.53 × 8.76 = ~4.64 tons per kW/year
        data.renewableEnergy.totalCO2 += co2Tons;
      }

      // Step 4: Convert to array and calculate totals
      const results = Array.from(regionMap.entries()).map(([region, data]) => ({
        region,
        carbonFarming: {
          projects: data.carbonFarming.projects,
          totalCO2: Math.round(data.carbonFarming.totalCO2 * 100) / 100, // Round to 2 decimals
        },
        renewableEnergy: {
          projects: data.renewableEnergy.projects,
          totalCO2: Math.round(data.renewableEnergy.totalCO2 * 100) / 100,
        },
        totals: {
          projects: data.carbonFarming.projects + data.renewableEnergy.projects,
          totalCO2: Math.round((data.carbonFarming.totalCO2 + data.renewableEnergy.totalCO2) * 100) / 100,
        },
      }));

      // Sort by total CO2 descending
      results.sort((a, b) => b.totals.totalCO2 - a.totals.totalCO2);

      return results;
    } catch (error) {
      console.error('❌ Error calculating Fagri regional stats:', error);
      return []; // Graceful fallback - empty array
    }
  }

  // Project operations implementation
  async getProjects(): Promise<Project[]> {
    return await db.select().from(projects).orderBy(desc(projects.createdAt));
  }

  async getProjectsVisibleToUser(userId: string, userRole: string): Promise<Project[]> {
    if (userRole === 'admin' || userRole === 'certification' || userRole === 'certification_director' || userRole === 'certification_manager') {
      // Admin and certification roles see all projects
      return await this.getProjects();
    }
    
    // Team members see only their own projects
    return await db
      .select()
      .from(projects)
      .where(eq(projects.createdBy, userId))
      .orderBy(desc(projects.createdAt));
  }

  async getProjectById(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async getProjectsByCompany(companyId: string): Promise<Project[]> {
    return await db.select().from(projects).where(eq(projects.companyId, companyId)).orderBy(desc(projects.createdAt));
  }

  async getProjectsByCompanyId(companyId: string): Promise<Project[]> {
    // Alias for getProjectsByCompany for backwards compatibility
    return this.getProjectsByCompany(companyId);
  }

  async createProject(project: InsertProject): Promise<Project> {
    const [newProject] = await db.insert(projects).values(project).returning();
    return newProject;
  }

  async updateProject(id: string, updates: Partial<InsertProject>): Promise<Project> {
    const [updatedProject] = await db
      .update(projects)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return updatedProject;
  }

  // ============================================
  // INSPECTOR ASSIGNMENT SYSTEM - NEW METHODS
  // ============================================

  async getProjectsWithFilters(filters: {
    projectType?: string;
    region?: string;
    assignmentStatus?: string;
    search?: string;
    inspectorId?: string;
  }): Promise<any[]> {
    const allProjects: any[] = [];

    // ✅ Fetch Renewable Energy Projects
    if (!filters.projectType || filters.projectType === 'renewable_energy') {
      const reQuery = db
        .select({
          project: renewableEnergyProjects,
          company: companies,
          assignment: projectAssignments,
          inspector: users,
        })
        .from(renewableEnergyProjects)
        .leftJoin(companies, eq(renewableEnergyProjects.companyId, companies.id))
        .leftJoin(projectAssignments, eq(renewableEnergyProjects.id, projectAssignments.projectId))
        .leftJoin(users, eq(projectAssignments.inspectorId, users.id))
        .$dynamic();

      // Apply filters for RE projects
      const reConditions = [];
      
      if (filters.region) {
        reConditions.push(ilike(renewableEnergyProjects.siteLocation, `%${filters.region}%`));
      }
      
      if (filters.inspectorId) {
        reConditions.push(eq(projectAssignments.inspectorId, filters.inspectorId));
      }
      
      if (filters.search) {
        reConditions.push(
          or(
            ilike(renewableEnergyProjects.projectName, `%${filters.search}%`),
            ilike(companies.companyName, `%${filters.search}%`)
          )
        );
      }

      const reResults = reConditions.length > 0 
        ? await reQuery.where(and(...reConditions))
        : await reQuery;

      allProjects.push(...reResults.map(r => ({
        id: r.project.id,
        projectName: r.project.projectName,
        projectType: 'renewable_energy',
        region: r.project.siteLocation,
        companyId: r.project.companyId,
        companyName: r.company?.companyName,
        assignmentStatus: r.assignment?.assignmentStatus || 'unassigned',
        inspectorName: r.inspector ? `${r.inspector.firstName} ${r.inspector.lastName}` : null,
        assignmentId: r.assignment?.id,
      })));
    }

    // ✅ Fetch Carbon Farming Projects
    if (!filters.projectType || filters.projectType === 'carbon_farming') {
      const cfQuery = db
        .select({
          project: carbonFarmingProjects,
          company: companies,
          assignment: projectAssignments,
          inspector: users,
        })
        .from(carbonFarmingProjects)
        .leftJoin(companies, eq(carbonFarmingProjects.companyId, companies.id))
        .leftJoin(projectAssignments, eq(carbonFarmingProjects.id, projectAssignments.projectId))
        .leftJoin(users, eq(projectAssignments.inspectorId, users.id))
        .$dynamic();

      // Apply filters for CF projects
      const cfConditions = [];
      
      if (filters.region) {
        cfConditions.push(ilike(carbonFarmingProjects.projectRegion, `%${filters.region}%`));
      }
      
      if (filters.inspectorId) {
        cfConditions.push(eq(projectAssignments.inspectorId, filters.inspectorId));
      }
      
      if (filters.search) {
        cfConditions.push(
          or(
            ilike(carbonFarmingProjects.projectName, `%${filters.search}%`),
            ilike(companies.companyName, `%${filters.search}%`)
          )
        );
      }

      const cfResults = cfConditions.length > 0 
        ? await cfQuery.where(and(...cfConditions))
        : await cfQuery;

      allProjects.push(...cfResults.map(r => ({
        id: r.project.id,
        projectName: r.project.projectName,
        projectType: 'carbon_farming',
        region: r.project.projectRegion,
        companyId: r.project.companyId,
        companyName: r.company?.companyName,
        assignmentStatus: r.assignment?.assignmentStatus || 'unassigned',
        inspectorName: r.inspector ? `${r.inspector.firstName} ${r.inspector.lastName}` : null,
        assignmentId: r.assignment?.id,
      })));
    }

    // ✅ Filter by assignment status
    if (filters.assignmentStatus) {
      return allProjects.filter(p => p.assignmentStatus === filters.assignmentStatus);
    }

    return allProjects;
  }

  async assignProjectToInspector(
    projectId: string,
    inspectorId: string,
    assignedById: string,
    notes?: string
  ): Promise<any> {
    // Check if assignment already exists
    const [existing] = await db
      .select()
      .from(projectAssignments)
      .where(eq(projectAssignments.projectId, projectId))
      .limit(1);

    if (existing) {
      // Update existing assignment
      const [updated] = await db
        .update(projectAssignments)
        .set({
          inspectorId,
          assignedById,
          notes,
          assignmentStatus: 'assigned',
          assignedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(projectAssignments.id, existing.id))
        .returning();
      return updated;
    } else {
      // Create new assignment
      const [assignment] = await db
        .insert(projectAssignments)
        .values({
          projectId,
          inspectorId,
          assignedById,
          notes,
          assignmentStatus: 'assigned',
          assignedAt: new Date(),
        })
        .returning();
      return assignment;
    }
  }

  async getInspectorCapabilities(userId: string): Promise<any | undefined> {
    const [capabilities] = await db
      .select()
      .from(inspectorCapabilities)
      .where(eq(inspectorCapabilities.userId, userId))
      .limit(1);
    return capabilities;
  }

  async getAvailableInspectors(projectType?: string, region?: string): Promise<any[]> {
    let query = db
      .select({
        user: users,
        capabilities: inspectorCapabilities,
      })
      .from(users)
      .leftJoin(inspectorCapabilities, eq(users.id, inspectorCapabilities.userId))
      .where(
        and(
          inArray(users.role, ['certification', 'certification_officer', 'certification_manager']),
          eq(users.isActive, true)
        )
      )
      .$dynamic();

    const results = await query;

    // Filter by specialization and region if provided
    return results
      .filter(r => {
        if (!r.capabilities) return false;
        
        // Check specialization
        if (projectType && r.capabilities.specialization !== 'both' && r.capabilities.specialization !== projectType) {
          return false;
        }
        
        // Check region
        if (region && !r.capabilities.assignedRegions?.includes(region as any)) {
          return false;
        }
        
        return r.capabilities.isAvailable;
      })
      .map(r => ({
        ...r.user,
        capabilities: r.capabilities,
      }));
  }

  async updateProjectAssignmentStatus(assignmentId: string, status: string): Promise<any> {
    const [updated] = await db
      .update(projectAssignments)
      .set({
        assignmentStatus: status as any,
        updatedAt: new Date(),
        ...(status === 'in_progress' ? { startedAt: new Date() } : {}),
        ...(status === 'completed' ? { completedAt: new Date() } : {}),
      })
      .where(eq(projectAssignments.id, assignmentId))
      .returning();
    return updated;
  }

  async getContractsByCompanyId(companyId: string): Promise<any[]> { 
    // project_contracts doesn't have companyId directly, need to join via projects
    const contracts = await db.select()
      .from(projectContracts)
      .leftJoin(renewableEnergyProjects, eq(projectContracts.renewableEnergyProjectId, renewableEnergyProjects.id))
      .leftJoin(carbonFarmingProjects, eq(projectContracts.carbonFarmingProjectId, carbonFarmingProjects.id))
      .where(
        or(
          eq(renewableEnergyProjects.companyId, companyId),
          eq(carbonFarmingProjects.companyId, companyId)
        )
      );
    
    return contracts.map((row: any) => row.project_contracts);
  }

  async getProjectContracts(projectId: string): Promise<any[]> {
    const contracts = await db.select()
      .from(projectContracts)
      .leftJoin(contractTemplates, eq(projectContracts.contractTemplateId, contractTemplates.id))
      .where(
        or(
          eq(projectContracts.carbonFarmingProjectId, projectId),
          eq(projectContracts.renewableEnergyProjectId, projectId)
        )
      );
    
    return contracts.map((row: any) => ({
      id: row.project_contracts.id,
      status: row.project_contracts.status,
      contractType: row.contract_templates?.contract_type || row.contract_templates?.contractType,
      templateType: row.contract_templates?.contract_type || row.contract_templates?.contractType,
      templateName: row.contract_templates?.template_name || row.contract_templates?.templateName,
      customerSignedAt: row.project_contracts.customer_signed_at || row.project_contracts.customerSignedAt,
      fagriSignedAt: row.project_contracts.fagri_signed_at || row.project_contracts.fagriSignedAt,
      witnessSignedAt: row.project_contracts.witness_signed_at || row.project_contracts.witnessSignedAt,
      contractData: { 
        templateType: row.contract_templates?.contract_type || row.contract_templates?.contractType 
      }
    }));
  }

  // Project Activity operations implementation
  async getProjectActivities(projectId: string): Promise<ProjectActivity[]> {
    return await db.select().from(projectActivities).where(eq(projectActivities.projectId, projectId)).orderBy(desc(projectActivities.createdAt));
  }

  async createProjectActivity(activity: InsertProjectActivity): Promise<ProjectActivity> {
    const [newActivity] = await db.insert(projectActivities).values(activity).returning();
    return newActivity;
  }

  async updateProjectActivity(id: string, updates: Partial<InsertProjectActivity>): Promise<ProjectActivity> {
    const [updatedActivity] = await db
      .update(projectActivities)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(projectActivities.id, id))
      .returning();
    return updatedActivity;
  }

  // Employee Invitation operations implementation
  async getEmployeeInvitations(): Promise<EmployeeInvitation[]> {
    return await db.select().from(employeeInvitations).orderBy(desc(employeeInvitations.createdAt));
  }

  async getEmployeeInvitationByToken(token: string): Promise<EmployeeInvitation | undefined> {
    const [invitation] = await db.select().from(employeeInvitations).where(eq(employeeInvitations.invitationToken, token));
    return invitation;
  }

  async createEmployeeInvitation(invitation: InsertEmployeeInvitation): Promise<EmployeeInvitation> {
    const [newInvitation] = await db.insert(employeeInvitations).values(invitation).returning();
    return newInvitation;
  }

  async updateEmployeeInvitation(id: string, updates: Partial<InsertEmployeeInvitation>): Promise<EmployeeInvitation> {
    const [updatedInvitation] = await db
      .update(employeeInvitations)
      .set(updates)
      .where(eq(employeeInvitations.id, id))
      .returning();
    return updatedInvitation;
  }
  
  async getEmployeeActivities(limit: number, offset: number): Promise<EmployeeActivity[]> {
    const activities = await db
      .select()
      .from(employeeActivities)
      .orderBy(desc(employeeActivities.createdAt))
      .limit(limit)
      .offset(offset);
    return activities;
  }

  async getEmployeeActivitiesForUser(employeeId: string, limit: number, offset: number): Promise<EmployeeActivity[]> {
    const activities = await db
      .select()
      .from(employeeActivities)
      .where(eq(employeeActivities.employeeId, employeeId))
      .orderBy(desc(employeeActivities.createdAt))
      .limit(limit)
      .offset(offset);
    return activities;
  }

  // BUSINESS METRICS - Efficient aggregation for motivational dashboard (USER-FILTERED)
  async getBusinessMetrics(employeeId: string): Promise<any> {
    try {
      // Try to get user by ID, digital fingerprint, or email
      let userId = employeeId;
      
      // If employeeId looks like an email, get user by email
      if (employeeId.includes('@')) {
        const user = await this.getUserByEmail(employeeId);
        userId = user?.id || employeeId;
      } else if (employeeId.startsWith('FAGRI-DF-')) {
        // Try to find user by digital fingerprint using raw SQL
        const userResult = await db.execute(sql`
          SELECT id FROM users WHERE digital_fingerprint_id = ${employeeId} LIMIT 1
        `);
        userId = (userResult.rows[0] as any)?.id || employeeId;
      } else {
        // Try to get user by ID
        const user = await this.getUser(employeeId);
        userId = user?.id || employeeId;
      }
      
      // ✅ DUAL-FILTER: Support both userId AND digitalFingerprintId for legacy compatibility
      const actualProjectCounts = await db.execute(sql`
        SELECT 
          (SELECT COUNT(*) FROM companies WHERE created_by = ${userId} OR created_by = ${employeeId}) as companies_created,
          (SELECT COUNT(*) FROM carbon_farming_projects WHERE company_id IN (
            SELECT id FROM companies WHERE created_by = ${userId} OR created_by = ${employeeId}
          )) as carbon_farming_projects,  
          (SELECT COUNT(*) FROM renewable_energy_projects WHERE company_id IN (
            SELECT id FROM companies WHERE created_by = ${userId} OR created_by = ${employeeId}
          )) as renewable_energy_projects,
          (SELECT COUNT(*) FROM corporate_certificates WHERE company_id IN (
            SELECT id FROM companies WHERE created_by = ${userId} OR created_by = ${employeeId}
          )) as co2_certificates
      `);
      
      // Get activity-based metrics (today/week activities)
      const activityMetricsQuery = sql`
        SELECT 
          -- Today's activities
          COUNT(CASE WHEN DATE(created_at) = CURRENT_DATE THEN 1 END) as today_activities,
          -- This week's activities  
          COUNT(CASE WHEN created_at >= DATE_TRUNC('week', CURRENT_DATE) THEN 1 END) as week_activities
        FROM employee_activities 
        WHERE employee_id = ${employeeId}
      `;
      
      // ✅ DUAL-FILTER: Get current assets count for both userId and digitalFingerprintId
      const currentAssetsQuery = sql`
        SELECT 
          (SELECT COUNT(*) FROM company_assets WHERE company_id IN (
            SELECT id FROM companies WHERE created_by = ${userId} OR created_by = ${employeeId}
          )) as total_assets_managed
      `;

      const activityResult = await db.execute(activityMetricsQuery);
      const assetsResult = await db.execute(currentAssetsQuery);
      const projectCounts = actualProjectCounts.rows[0] as any;
      const activityMetrics = activityResult.rows[0] as any;
      const assetsCounts = assetsResult.rows[0] as any;
      
      return {
        companies: parseInt(projectCounts.companies_created) || 0,
        carbonFarming: parseInt(projectCounts.carbon_farming_projects) || 0,  
        renewableEnergy: parseInt(projectCounts.renewable_energy_projects) || 0,
        co2Certificates: parseInt(projectCounts.co2_certificates) || 0,
        todayActivities: parseInt(activityMetrics.today_activities) || 0,
        weekActivities: parseInt(activityMetrics.week_activities) || 0,
        totalAssetsManaged: parseInt(assetsCounts.total_assets_managed) || 0
      };
    } catch (error) {
      console.error("Error fetching business metrics:", error);
      throw error;
    }
  }

  // SCALABLE: Advanced employee activities with filtering and pagination for 1M+ users
  async getEmployeeActivitiesAdvanced(options: {
    employeeId: string;
    userDigitalFingerprint?: string;
    userId?: string;
    limit: number;
    cursor?: string;
    actionFilter?: string;
    entityFilter?: string;
    dateFilter?: string;
    searchQuery?: string;
    searchLanguage?: string;
  }): Promise<{
    activities: EmployeeActivity[];
    hasMore: boolean;
    nextCursor?: string;
    total: number;
  }> {
    try {
      const { employeeId, userDigitalFingerprint, userId, limit, actionFilter, entityFilter, dateFilter, searchQuery } = options;
      
      // ✅ FIX: Build WHERE conditions to check BOTH digital fingerprint AND user ID
      const employeeConditions = [];
      
      // ALWAYS add digital fingerprint if available
      if (userDigitalFingerprint) {
        employeeConditions.push(eq(employeeActivities.employeeId, userDigitalFingerprint));
      }
      
      // ALWAYS add user ID if available
      if (userId) {
        employeeConditions.push(eq(employeeActivities.employeeId, userId));
      }
      
      // Fallback to primary employeeId if no specific IDs
      if (employeeConditions.length === 0) {
        employeeConditions.push(eq(employeeActivities.employeeId, employeeId));
      }
      
      // Use OR condition for employee matching
      const conditions: any[] = [or(...employeeConditions)];
      
      console.log(`🔍 Activity Search: Digital Fingerprint: ${userDigitalFingerprint}, User ID: ${userId}, Total conditions: ${employeeConditions.length}`);
      
      // Add action filter
      if (actionFilter && actionFilter !== 'all') {
        conditions.push(like(employeeActivities.activityType, `%${actionFilter}%`));
      }
      
      // Add entity filter (activity type based - no UUID issues)
      if (entityFilter && entityFilter !== 'all') {
        conditions.push(like(employeeActivities.activityType, `%${entityFilter}%`));
      }
      
      // Add date filter
      if (dateFilter && dateFilter !== 'all') {
        const now = new Date();
        let startDate: Date;
        
        switch (dateFilter) {
          case 'today':
            startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            break;
          case 'week':
            startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            break;
          case 'month':
            startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            break;
          default:
            startDate = new Date(0);
        }
        
        if (startDate.getTime() > 0) {
          conditions.push(sql`${employeeActivities.createdAt} >= ${startDate.toISOString()}`);
        }
      }
      
      // Add search filter (simple text search for now)
      if (searchQuery && searchQuery.trim()) {
        const searchTerm = `%${searchQuery.trim()}%`;
        conditions.push(like(employeeActivities.activityDescription, searchTerm));
      }
      
      // Execute query with combined conditions
      const activities = await db
        .select()
        .from(employeeActivities)
        .where(and(...conditions))
        .orderBy(desc(employeeActivities.createdAt))
        .limit(limit + 1); // Get one extra to check if there are more
      
      // Check if there are more results
      const hasMore = activities.length > limit;
      const resultActivities = hasMore ? activities.slice(0, limit) : activities;
      
      // Generate next cursor from last item
      const nextCursor = hasMore && resultActivities.length > 0 
        ? resultActivities[resultActivities.length - 1].createdAt?.toISOString()
        : undefined;
      
      // Get total count (simple version for now)
      const countResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(employeeActivities)
        .where(eq(employeeActivities.employeeId, employeeId));
      
      const total = countResult[0]?.count || 0;
      
      return {
        activities: resultActivities,
        hasMore,
        nextCursor,
        total
      };
      
    } catch (error) {
      console.error('Advanced activities query failed:', error);
      // Fallback to basic query
      const fallbackActivities = await this.getEmployeeActivitiesForUser(options.employeeId, options.limit, 0);
      return {
        activities: fallbackActivities,
        hasMore: fallbackActivities.length === options.limit,
        nextCursor: undefined,
        total: fallbackActivities.length
      };
    }
  }

  // NEW: Log employee activity - SAFE ASYNC LOGGING
  async logEmployeeActivity(activity: InsertEmployeeActivity): Promise<void> {
    try {
      await db.insert(employeeActivities).values(activity);
    } catch (error) {
      console.error('Failed to log employee activity:', error);
      // Silent fail - NEVER break user actions due to logging issues
    }
  }
  async getMitigationAssessmentsByCompany(companyId: string): Promise<MitigationAssessment[]> {
    const results = await db
      .select()
      .from(mitigationAssessments)
      .where(eq(mitigationAssessments.companyId, companyId))
      .orderBy(desc(mitigationAssessments.createdAt));
    return results;
  }
  async createMitigationAssessment(assessment: InsertMitigationAssessment): Promise<MitigationAssessment> {
    const [result] = await db
      .insert(mitigationAssessments)
      .values(assessment)
      .returning();
    return result;
  }

  async getCompanyCertificates(companyId: string): Promise<any[]> {
    // FIXED: Direct DB query to avoid circular dependency with getCompanyById
    const [company] = await db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId));
    
    if (!company) return [];
    
    const certificates = [];
    
    // If company has blockchain certificate data, return it
    if (company.unifiedCertificate) {
      certificates.push({
        id: `${companyId}-unified`,
        type: 'KYC_ASSET_UNIFIED',
        title: 'EUFD2025-001 Compliance Certificate',
        status: 'active',
        issuedAt: company.verifiedAt || company.createdAt,
        validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
        data: company.unifiedCertificate,
        blockchainHash: company.blockchainHash
      });
    }
    
    return certificates;
  }


  // Create unified certificate combining KYC + Asset data
  // CRITICAL FIX: Ensure assets are properly transferred to certificates
  async generateUnifiedCertificate(companyId: string, reportAuthor?: any): Promise<any> {
    let client;
    try {
      // TIMEOUT PROTECTION: Prevent hanging connections
      client = await Promise.race([
        pool.connect(),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Database connection timeout')), 10000)
        )
      ]) as any;
      
      console.log(`🔍 Starting certificate generation for company ${companyId}`);
      
      // PREFLIGHT CHECK: Verify assets exist before certificate generation
      console.log('🔍 Preflight: Checking asset availability...');
      const preflightAssetCheck = await this.getSimpleCompanyAssets(companyId);
      if (!preflightAssetCheck || preflightAssetCheck.length === 0) {
        console.error(`❌ PREFLIGHT FAILED: No assets found for company ${companyId}`);
        throw new Error('Certificate generation failed: No company assets found. Please ensure company has registered assets (terreni, fabbricati, or veicoli) before generating blockchain certificate.');
      }
      console.log(`✅ Preflight: Found ${preflightAssetCheck.length} assets`);
      
      // CRITICAL FIX: Replace Promise.allSettled with Promise.all to fail on any error
      // This ensures certificate generation fails if any asset data retrieval fails
      console.log('🔍 Fetching company data, assets, and mitigation assessment...');
      const [companyData, assetsData, mitigationData, simpleAssetsData] = await Promise.all([
        this.getCompanyById(companyId),
        this.getCompanyAssets(companyId),
        this.getMitigationAssessment(companyId),
        this.getSimpleCompanyAssets(companyId)
      ]);
      
      // VALIDATION: Ensure all critical data is present
      if (!companyData) {
        throw new Error('Certificate generation failed: Company data not found or inaccessible');
      }
      
      if (!simpleAssetsData || simpleAssetsData.length === 0) {
        throw new Error('Certificate generation failed: Asset data retrieval failed or no assets available. Company must have registered assets to generate blockchain certificate.');
      }
      
      console.log(`✅ Successfully retrieved: Company data, ${assetsData.length} legacy assets, ${simpleAssetsData.length} simple assets`);
      console.log(`✅ Mitigation assessment: ${mitigationData ? 'Available' : 'Not available'}`);
      
      // CRITICAL FIX: Group assets by type with proper validation
      // Ensure asset data is properly parsed and accessible
      const terreni = simpleAssetsData.filter(a => a.asset_type === 'terreni' || a.type === 'terreni');
      const fabbricati = simpleAssetsData.filter(a => a.asset_type === 'fabbricati' || a.type === 'fabbricati');
      const veicoli = simpleAssetsData.filter(a => a.asset_type === 'veicoli' || a.type === 'veicoli');
      
      console.log(`📊 Asset breakdown: ${terreni.length} terreni, ${fabbricati.length} fabbricati, ${veicoli.length} veicoli`);
      
      // VALIDATION: Ensure we have actual asset data, not empty placeholders
      const totalAssetCount = terreni.length + fabbricati.length + veicoli.length;
      if (totalAssetCount === 0) {
        throw new Error('Certificate generation failed: Asset data parsing failed or all asset categories are empty. Please verify company assets are properly saved.');
      }
      
      // CRITICAL FIX: Properly extract and validate asset data for certificate
      const parseAssetData = (asset: any) => {
        // Handle both old format (data field) and new format (asset_data field)
        if (asset.asset_data) {
          return typeof asset.asset_data === 'string' ? JSON.parse(asset.asset_data) : asset.asset_data;
        }
        return asset.data || {};
      };
      
      const assetsSummary = {
        terreni: {
          count: terreni.length,
          totalSurface: terreni.reduce((sum, t) => {
            const data = parseAssetData(t);
            const surface = parseFloat(data?.superficieCatastale || data?.superficieCondotta || '0');
            return sum + (isNaN(surface) ? 0 : surface);
          }, 0),
          details: terreni.map(t => {
            const data = parseAssetData(t);
            return {
              foglio: data?.foglio || 'N/A',
              particella: data?.particella || 'N/A',
              comune: data?.municipality || data?.comune || 'N/A',
              superficie: data?.superficieCatastale || data?.superficieCondotta || '0'
            };
          })
        },
        fabbricati: {
          count: fabbricati.length,
          totalSurface: fabbricati.reduce((sum, f) => {
            const data = parseAssetData(f);
            const superficie = parseFloat(data?.superficie || '0');
            return sum + (isNaN(superficie) ? 0 : superficie);
          }, 0),
          details: fabbricati.map(f => {
            const data = parseAssetData(f);
            return {
              tipoBene: data?.tipoEdificio === 'altro' && data?.tipoEdificioCustom ? 
                        data.tipoEdificioCustom : 
                        data?.tipoEdificio || 'N/A',
              comune: data?.comune || 'N/A',
              indirizzo: `${data?.foglio || ''} - ${data?.particella || ''}`,
              foglio: data?.foglio || 'N/A',
              superficie: data?.superficie || '0'
            };
          })
        },
        veicoli: {
          count: veicoli.length,
          types: veicoli.map(v => {
            const data = parseAssetData(v);
            return data?.vehicleType || data?.tipo || 'Veicolo';
          }).filter(Boolean),
          details: veicoli.map(v => {
            const data = parseAssetData(v);
            return {
              tipo: data?.vehicleType || data?.tipo || 'N/A',
              targa: data?.licensePlate || data?.targa || 'N/A',
              modello: data?.model || data?.modello || 'N/A'
            };
          })
        }
      };
      
      console.log('📋 Asset Summary Generated:', {
        terreni: `${assetsSummary.terreni.count} items, ${assetsSummary.terreni.totalSurface.toFixed(2)} m²`,
        fabbricati: `${assetsSummary.fabbricati.count} items, ${assetsSummary.fabbricati.totalSurface.toFixed(2)} m²`,
        veicoli: `${assetsSummary.veicoli.count} items`
      });
      
      // VALIDATION: Ensure asset summary contains actual data
      if (assetsSummary.terreni.count === 0 && assetsSummary.fabbricati.count === 0 && assetsSummary.veicoli.count === 0) {
        throw new Error('Certificate generation failed: All asset categories are empty after processing. Asset data may be corrupted or incorrectly formatted.');
      }

      // Generate unified certificate combining KYC professional look + Asset details
      const unifiedCertificate = {
        // KYC Section (Professional appearance preserved)
        kyc: {
          certificateId: `FAGRI-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${companyData.id.substr(-8).toUpperCase()}`,
          type: 'CORPORATE_KYC_ASSET_CERTIFICATE',
          title: 'Corporate KYC & Asset Certificate',
          companyName: companyData.companyName,
          legalRepresentative: companyData.legalRepresentativeName,
          taxId: companyData.partitaIva,
          address: `${companyData.street} ${companyData.streetNumber}, ${companyData.city}`,
          status: 'verified',
          validFrom: new Date().toISOString(),
          validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(), // 1 year
          
          // Professional signatures (Marco Loi & Stella La Porta preserved)
          signatures: {
            marcoLoi: {
              signatureId: 'ML-918187',
              name: 'Marco Loi',
              role: 'Head of Fagri Digital Management',
              timestamp: new Date().toISOString()
            },
            stellaLaPorta: {
              signatureId: 'SLP-918187', 
              name: 'Stella La Porta',
              role: 'Head of Administration Board',
              timestamp: new Date().toISOString()
            }
          }
        },
        
        // Asset Section (Detailed inventory)
        assets: {
          summary: assetsSummary,
          totalAssets: assetsData.length,
          compliance: {
            iso14064: true,
            assessmentComplete: !!mitigationData,
            compliancePercentage: mitigationData ? Math.round((mitigationData.total_positive_answers || 0) / 15 * 100) : 0
          },
          inventory: [
            ...terreni.map((asset: any) => {
              const data = parseAssetData(asset);
              return {
                id: asset.id,
                type: 'terreni',
                location: {
                  municipality: data?.municipality || data?.comune || 'N/A',
                  province: data?.province || data?.provincia || 'N/A',
                  foglio: data?.foglio || 'N/A',
                  particella: data?.particella || 'N/A'
                },
                key_data: { 
                  surface: data?.superficieCatastale || data?.superficieCondotta || '0',
                  formaConduzione: data?.formaConduzione || 'N/A'
                }
              };
            }),
            ...fabbricati.map((asset: any) => {
              const data = parseAssetData(asset);
              return {
                id: asset.id,
                type: 'fabbricati',
                location: {
                  municipality: data?.comune || 'N/A',
                  province: data?.province || data?.provincia || 'N/A',
                  foglio: data?.foglio || 'N/A',
                  particella: data?.particella || 'N/A'
                },
                key_data: { 
                  surface: data?.superficie || '0',
                  tipoEdificio: data?.tipoEdificio || 'N/A'
                }
              };
            }),
            ...veicoli.map((asset: any) => {
              const data = parseAssetData(asset);
              return {
                id: asset.id,
                type: 'veicoli',
                location: {
                  municipality: 'N/A', // Vehicles don't have fixed locations
                  province: 'N/A'
                },
                key_data: { 
                  type: data?.vehicleType || data?.tipo || 'N/A',
                  model: data?.model || data?.modello || 'N/A',
                  licensePlate: data?.licensePlate || data?.targa || 'N/A'
                }
              };
            })
          ]
        },

        // Blockchain Section (Unified hash)
        blockchain: {
          hash: companyData.blockchainHash || `0x${Math.random().toString(36).substr(2, 64)}`,
          network: 'G8Chain Enterprise',
          timestamp: new Date().toISOString(),
          reportAuthor: reportAuthor || {
            digitalFingerprint: `FAGRI-DF-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
            name: 'Sistema Fagri Digital',
            role: 'Automated Certification System'
          }
        },

        metadata: {
          generatedAt: new Date().toISOString(),
          version: '2.0-unified',
          standard: 'EUFD2025-001',
          type: 'KYC_ASSET_UNIFIED'
        }
      };

      // FINAL VALIDATION: Ensure certificate contains actual asset data before saving
      const assetValidationErrors = [];
      if (!unifiedCertificate.assets.summary || 
          (unifiedCertificate.assets.summary.terreni.count === 0 && 
           unifiedCertificate.assets.summary.fabbricati.count === 0 && 
           unifiedCertificate.assets.summary.veicoli.count === 0)) {
        assetValidationErrors.push('No assets found in certificate summary');
      }
      
      if (!unifiedCertificate.assets.inventory || unifiedCertificate.assets.inventory.length === 0) {
        assetValidationErrors.push('Asset inventory is empty');
      }
      
      if (assetValidationErrors.length > 0) {
        console.error('❌ FINAL VALIDATION FAILED:', assetValidationErrors);
        throw new Error(`Certificate validation failed: ${assetValidationErrors.join(', ')}. Certificate would be generated with empty asset data.`);
      }
      
      console.log('✅ FINAL VALIDATION PASSED: Certificate contains valid asset data');
      console.log('📊 Certificate Summary:', {
        terreni: `${unifiedCertificate.assets.summary.terreni.count} items`,
        fabbricati: `${unifiedCertificate.assets.summary.fabbricati.count} items`,
        veicoli: `${unifiedCertificate.assets.summary.veicoli.count} items`,
        inventory: `${unifiedCertificate.assets.inventory.length} total assets`
      });
      
      // Save unified certificate and update company
      const updateSql = `
        UPDATE companies 
        SET unified_certificate = $1, assets_summary = $2, setup_progress = 100, setup_step = 'completed', status = 'blockchain_certified'
        WHERE id = $3
      `;
      await client.query(updateSql, [JSON.stringify(unifiedCertificate), JSON.stringify(assetsSummary), companyId]);

      // Lock assets after certificate generation
      await this.lockCompanyAssets(companyId);

      console.log('✅ CERTIFICATE GENERATION SUCCESS: Unified blockchain certificate generated successfully');
      console.log('🔐 Certificate ID:', unifiedCertificate.kyc.certificateId);
      console.log('📋 Total Assets Included:', unifiedCertificate.assets.inventory.length);
      
      return unifiedCertificate;
    } catch (error: unknown) {
      console.error('🚨 CRITICAL ERROR in generateUnifiedCertificate:', error);
      
      // Enhanced error handling with specific asset-related error messages
      if (error instanceof Error) {
        if (error.message.includes('No company assets found') || 
            error.message.includes('Asset data retrieval failed') ||
            error.message.includes('Asset data parsing failed') ||
            error.message.includes('Certificate validation failed')) {
          // These are asset-related errors that should be shown to user
          throw error;
        }
        if (error.message.includes('timeout')) {
          throw new Error('Certificate generation is temporarily unavailable due to high load. Please try again in a moment.');
        }
      }
      
      // Generic fallback error
      throw new Error('Certificate generation failed due to technical issues. Please verify company assets are properly saved and try again. If the problem persists, contact support.');
    } finally {
      // ENTERPRISE SAFETY: Always release connection, even on error
      if (client && client.release) {
        try {
          client.release();
        } catch (releaseError) {
          console.error('🚨 CONNECTION RELEASE ERROR:', releaseError);
        }
      }
    }
  }

  // Simple Company Assets operations
  async saveSimpleCompanyAssets(companyId: string, assets: { terreni?: any[], fabbricati?: any[], veicoli?: any[] }): Promise<any> {
    const client = await pool.connect();
    try {
      console.log(`🗂️ saveSimpleCompanyAssets called for company ${companyId}`);
      console.log(`📊 Assets to save:`, { 
        terreni: assets.terreni?.length || 0,
        fabbricati: assets.fabbricati?.length || 0,
        veicoli: assets.veicoli?.length || 0
      });
      
      const results = [];
      
      // Save terreni assets
      if (assets.terreni && assets.terreni.length > 0) {
        console.log(`💾 Saving ${assets.terreni.length} terreni assets...`);
        for (const terreno of assets.terreni) {
          const insertSql = `
            INSERT INTO simple_company_assets (company_id, asset_type, asset_data, created_at, updated_at, is_locked)
            VALUES ($1, $2, $3, NOW(), NOW(), false)
            RETURNING id
          `;
          try {
            const result = await client.query(insertSql, [companyId, 'terreni', JSON.stringify(terreno)]);
            results.push({ type: 'terreni', id: result.rows[0].id });
          } catch (insertError) {
            console.error(`❌ Error inserting terreno:`, insertError);
            console.error(`❌ Terreno data:`, terreno);
            throw insertError;
          }
        }
      }
      
      // Save fabbricati assets  
      if (assets.fabbricati && assets.fabbricati.length > 0) {
        for (const fabbricato of assets.fabbricati) {
          const insertSql = `
            INSERT INTO simple_company_assets (company_id, asset_type, asset_data, created_at, updated_at, is_locked)
            VALUES ($1, $2, $3, NOW(), NOW(), false)
            RETURNING id
          `;
          const result = await client.query(insertSql, [companyId, 'fabbricati', JSON.stringify(fabbricato)]);
          results.push({ type: 'fabbricati', id: result.rows[0].id });
        }
      }
      
      // Save veicoli assets
      if (assets.veicoli && assets.veicoli.length > 0) {
        for (const veicolo of assets.veicoli) {
          const insertSql = `
            INSERT INTO simple_company_assets (company_id, asset_type, asset_data, created_at, updated_at, is_locked)
            VALUES ($1, $2, $3, NOW(), NOW(), false)
            RETURNING id
          `;
          const result = await client.query(insertSql, [companyId, 'veicoli', JSON.stringify(veicolo)]);
          results.push({ type: 'veicoli', id: result.rows[0].id });
        }
      }
      
      return { success: true, saved: results.length, results };
    } catch (error) {
      console.error('Error in saveSimpleCompanyAssets:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Get Simple Company Assets (for Excel imported data)
  async getSimpleCompanyAssets(companyId: string): Promise<any[]> {
    const client = await pool.connect();
    try {
      const sql = `
        SELECT id, asset_type, asset_data, created_at, is_locked
        FROM simple_company_assets 
        WHERE company_id = $1 
        ORDER BY asset_type, created_at
      `;
      const result = await client.query(sql, [companyId]);
      
      return result.rows.map(row => ({
        id: row.id,
        type: row.asset_type,
        data: row.asset_data,
        createdAt: row.created_at,
        isLocked: row.is_locked
      }));
    } catch (error) {
      console.error('Error in getSimpleCompanyAssets:', error);
      throw error;
    } finally {
      client.release();
    }
  }


  // EUFD2025-001 Renewable Energy Projects operations
  async createRenewableEnergyProject(project: InsertRenewableEnergyProject): Promise<RenewableEnergyProject> {
    // Generate ID if not provided
    const projectWithId = {
      ...project,
      id: project.id || crypto.randomUUID()
    };
    
    // Insert without returning (avoids column mismatch issues)
    await db
      .insert(renewableEnergyProjects)
      .values(projectWithId);
    
    // Fetch the created project directly
    const [result] = await db
      .select()
      .from(renewableEnergyProjects)
      .where(eq(renewableEnergyProjects.projectId, project.projectId))
      .limit(1);
    
    return result;
  }

  /**
   * FAGRI DIGITAL CO2 ECOSYSTEM - FINAL SYSTEM  
   * Get renewable energy project by projectId (Display ID) OR UUID
   * ✅ FIXED: Handle both UUID and Display ID for contract signing compatibility
   * ✅ FIXED: Include creator information for signature authority
   */
  async getRenewableEnergyProject(projectId: string): Promise<RenewableEnergyProject | undefined> {
    // Check if it's a UUID format first
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId);
    
    // First get the base project
    const [baseProject] = await db
      .select()
      .from(renewableEnergyProjects)
      .where(
        isUUID
          ? eq(renewableEnergyProjects.id, projectId)         // UUID (für Frontend URLs)
          : eq(renewableEnergyProjects.projectId, projectId)  // Display ID (RE-2025-xxx)
      );
    
    if (!baseProject) return undefined;
    
    // Then get creator info via separate query
    const [creatorInfo] = await db
      .select({
        creatorName: sql<string>`CONCAT(${users.firstName}, ' ', ${users.lastName})`,
        creatorFingerprint: users.digitalFingerprintId,
      })
      .from(companies)
      .leftJoin(users, eq(companies.createdBy, users.id))
      .where(eq(companies.id, baseProject.companyId));
    
    // Merge creator info into base project
    return {
      ...baseProject,
      createdByName: creatorInfo?.creatorName || null,
      createdByFingerprint: creatorInfo?.creatorFingerprint || null,
    } as any;
  }

  /**
   * FAGRI DIGITAL CO2 ECOSYSTEM - FINAL SYSTEM
   * Alternative method to get project by UUID (internal database ID)
   * Use only for internal operations, not for user-facing navigation
   * ✅ FIXED: Include creator information for signature authority
   */
  async getRenewableEnergyProjectByUUID(id: string): Promise<RenewableEnergyProject | undefined> {
    // First get the base project
    const [baseProject] = await db
      .select()
      .from(renewableEnergyProjects)
      .where(eq(renewableEnergyProjects.id, id));
    
    if (!baseProject) return undefined;
    
    // Then get creator info via separate query
    const [creatorInfo] = await db
      .select({
        creatorName: sql<string>`CONCAT(${users.firstName}, ' ', ${users.lastName})`,
        creatorFingerprint: users.digitalFingerprintId,
      })
      .from(companies)
      .leftJoin(users, eq(companies.createdBy, users.id))
      .where(eq(companies.id, baseProject.companyId));
    
    // Merge creator info into base project
    return {
      ...baseProject,
      createdByName: creatorInfo?.creatorName || null,
      createdByFingerprint: creatorInfo?.creatorFingerprint || null,
    } as any;
  }

  async getRenewableEnergyProjectsByCompany(companyId: string): Promise<RenewableEnergyProject[]> {
    const results = await db
      .select()
      .from(renewableEnergyProjects)
      .where(eq(renewableEnergyProjects.companyId, companyId))
      .orderBy(desc(renewableEnergyProjects.createdAt));
    
    // Ensure critical payment fields are included in response
    console.log(`📊 STORAGE: Fetched ${results.length} renewable energy projects for company ${companyId}`);
    
    return results;
  }

  /**
   * FAGRI DIGITAL CO2 ECOSYSTEM - FINAL SYSTEM
   * Update renewable energy project by projectId (human-readable string)
   * This is the standard method for updating projects
   */
  async updateRenewableEnergyProject(projectId: string, updates: Partial<InsertRenewableEnergyProject>): Promise<RenewableEnergyProject> {
    const [result] = await db
      .update(renewableEnergyProjects)
      .set({ 
        ...updates, 
        updatedAt: new Date() 
      })
      .where(eq(renewableEnergyProjects.projectId, projectId))
      .returning();
    return result;
  }

  // Digital Contracts Management
  async createDigitalContract(contract: InsertDigitalContract): Promise<DigitalContract> {
    const [result] = await db
      .insert(digitalContracts)
      .values(contract)
      .returning();
    return result;
  }

  async getDigitalContract(id: string): Promise<DigitalContract | undefined> {
    const [result] = await db
      .select()
      .from(digitalContracts)
      .where(eq(digitalContracts.id, id))
      .limit(1);
    return result;
  }

  async getCompanyContracts(companyId: string): Promise<DigitalContract[]> {
    return db
      .select()
      .from(digitalContracts)
      .where(eq(digitalContracts.companyId, companyId))
      .orderBy(desc(digitalContracts.createdAt));
  }

  async getContractsByStatus(companyId: string, status: string): Promise<DigitalContract[]> {
    return db
      .select()
      .from(digitalContracts)
      .where(and(
        eq(digitalContracts.companyId, companyId),
        eq(digitalContracts.status, status)
      ))
      .orderBy(desc(digitalContracts.createdAt));
  }

  async updateDigitalContract(
    id: string, 
    updates: Partial<InsertDigitalContract>
  ): Promise<DigitalContract | undefined> {
    const [result] = await db
      .update(digitalContracts)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(digitalContracts.id, id))
      .returning();
    return result;
  }

  async signDigitalContract(
    id: string, 
    signedBy: string, 
    digitalSignature: string,
    documentHash: string
  ): Promise<DigitalContract | undefined> {
    const [result] = await db
      .update(digitalContracts)
      .set({ 
        status: 'signed',
        signedBy,
        signedAt: new Date(),
        digitalSignature,
        documentHash,
        updatedAt: new Date()
      })
      .where(eq(digitalContracts.id, id))
      .returning();
    return result;
  }

  async deleteDigitalContract(id: string): Promise<boolean> {
    const result = await db
      .delete(digitalContracts)
      .where(eq(digitalContracts.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Contract Templates Management
  async createContractTemplate(template: InsertContractTemplate): Promise<ContractTemplate> {
    const [result] = await db
      .insert(contractTemplates)
      .values(template)
      .returning();
    return result;
  }

  async getContractTemplates(contractType?: string): Promise<ContractTemplate[]> {
    const query = db.select().from(contractTemplates);
    
    if (contractType) {
      return query.where(and(
        eq(contractTemplates.contractType, contractType),
        eq(contractTemplates.isActive, true)
      ));
    }
    
    return query.where(eq(contractTemplates.isActive, true));
  }

  // EUFD2025-001 Carbon Farming/Forestation Projects operations
  async createCarbonFarmingProject(project: InsertCarbonFarmingProject): Promise<CarbonFarmingProject> {
    // ✅ ENTERPRISE-SAFE ID GENERATION - No hyphens or underscores
    const projectId = `CF-${new Date().getFullYear()}-${generateProjectIdSuffix()}`;
    
    // ✅ VALIDATION: Ensure proper format CF-YYYY-XXXXXXXX
    if (!/^CF-\d{4}-[A-Z0-9]{8}$/.test(projectId)) {
      throw new Error(`Invalid project ID format generated: ${projectId}`);
    }
    
    // SAFE UUIDv7 IMPLEMENTATION - Only for NEW projects
    // This does NOT affect existing data!
    const newUUID = generateSafeUUID(); // Will be v7 if enabled, v4 otherwise
    
    // Log for monitoring (can be removed later)
    if (process.env.ENABLE_UUIDV7 === 'true') {
      console.log(`📊 Creating Carbon Farming Project with ${getUUIDVersion(newUUID)}: ${projectId}`);
    }
    
    const [result] = await db
      .insert(carbonFarmingProjects)
      .values({
        ...project,
        id: newUUID, // Explicitly set the UUID (overrides defaultRandom)
        projectId
      })
      .returning();
    return result;
  }

  /**
   * FAGRI DIGITAL CO2 ECOSYSTEM - FINAL SYSTEM
   * Get carbon farming project by projectId (Display ID) OR UUID
   * ✅ FIXED: Handle both UUID and Display ID for contract signing compatibility
   * 🔧 SMART UUID DETECTION: Prevents PostgreSQL UUID parsing errors
   */
  async getCarbonFarmingProject(projectId: string): Promise<CarbonFarmingProject | undefined> {
    // Smart UUID detection - only use UUID condition if it looks like a UUID
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId);
    
    const [result] = await db
      .select({
        project: carbonFarmingProjects,
        creatorName: sql<string>`CONCAT(${users.firstName}, ' ', ${users.lastName})`,
        creatorFingerprint: users.digitalFingerprintId,
      })
      .from(carbonFarmingProjects)
      .leftJoin(companies, eq(carbonFarmingProjects.companyId, companies.id))
      .leftJoin(users, eq(companies.createdBy, users.id))
      .where(
        isUUID 
          ? eq(carbonFarmingProjects.id, projectId)         // UUID (für Frontend URLs)
          : eq(carbonFarmingProjects.projectId, projectId) // Display ID (CF-2025-xxx)
      );
    
    if (!result) return undefined;
    
    return {
      ...result.project,
      createdByName: result.creatorName,
      createdByFingerprint: result.creatorFingerprint,
    } as any;
  }

  /**
   * FAGRI DIGITAL CO2 ECOSYSTEM - FINAL SYSTEM
   * Alternative method to get carbon farming project by UUID (internal database ID)
   * Use only for internal operations, not for user-facing navigation
   */
  async getCarbonFarmingProjectByUUID(id: string): Promise<CarbonFarmingProject | undefined> {
    const [result] = await db
      .select({
        project: carbonFarmingProjects,
        creatorName: sql<string>`CONCAT(${users.firstName}, ' ', ${users.lastName})`,
        creatorFingerprint: users.digitalFingerprintId,
      })
      .from(carbonFarmingProjects)
      .leftJoin(companies, eq(carbonFarmingProjects.companyId, companies.id))
      .leftJoin(users, eq(companies.createdBy, users.id))
      .where(eq(carbonFarmingProjects.id, id));
    
    if (!result) return undefined;
    
    return {
      ...result.project,
      createdByName: result.creatorName,
      createdByFingerprint: result.creatorFingerprint,
    } as any;
  }

  async getCarbonFarmingProjectsByCompany(companyId: string): Promise<CarbonFarmingProject[]> {
    return db
      .select()
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.companyId, companyId))
      .orderBy(desc(carbonFarmingProjects.createdAt));
  }

  /**
   * FAGRI DIGITAL CO2 ECOSYSTEM - FINAL SYSTEM
   * Update carbon farming project by projectId (human-readable string)
   * This is the standard method for updating projects
   */
  async updateCarbonFarmingProject(projectId: string, updates: Partial<InsertCarbonFarmingProject>): Promise<CarbonFarmingProject> {
    const [result] = await db
      .update(carbonFarmingProjects)
      .set({
        ...updates,
        updatedAt: new Date()
      })
      .where(eq(carbonFarmingProjects.projectId, projectId))
      .returning();
    return result;
  }

  /**
   * FAGRI DIGITAL CO2 ECOSYSTEM - FINAL SYSTEM
   * Delete carbon farming project by projectId (human-readable string)
   */
  async deleteCarbonFarmingProject(projectId: string): Promise<void> {
    await db
      .delete(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.projectId, projectId));
  }

  // Carbon Farming Parcels operations
  async createCarbonFarmingParcel(parcel: InsertCarbonFarmingParcel): Promise<CarbonFarmingParcel> {
    // Convert numeric fields to strings for decimal columns
    const convertedParcel = {
      ...parcel,
      surfaceHa: parcel.surfaceHa?.toString(),
      annualCO2Absorption: parcel.annualCO2Absorption?.toString(),
      // 🔧 FIX: Convert spacing fields to strings for decimal columns
      rowSpacingM: parcel.rowSpacingM?.toString(),
      plantSpacingM: parcel.plantSpacingM?.toString()
    };
    
    console.log(`🌱 SAVING PARCEL: tree_count=${parcel.treeCount}, rowSpacing=${parcel.rowSpacingM}m, plantSpacing=${parcel.plantSpacingM}m`);
    
    const [result] = await db
      .insert(carbonFarmingParcels)
      .values([convertedParcel])
      .returning();
    return result;
  }

  async getCarbonFarmingParcelsByProject(projectId: string): Promise<CarbonFarmingParcel[]> {
    // Use compatibility layer to resolve projectId to UUID
    const projectUuid = await this.resolveProjectIdToUUID(projectId);
    
    if (!projectUuid) return [];
    
    return db
      .select()
      .from(carbonFarmingParcels)
      .where(eq(carbonFarmingParcels.projectId, projectUuid));
  }

  async getCarbonFarmingParcelById(id: string): Promise<CarbonFarmingParcel | null> {
    const result = await db
      .select()
      .from(carbonFarmingParcels)
      .where(eq(carbonFarmingParcels.id, id))
      .limit(1);
    return result[0] || null;
  }

  async updateCarbonFarmingParcel(id: string, updates: Partial<InsertCarbonFarmingParcel>): Promise<CarbonFarmingParcel> {
    // Convert numeric fields to strings for decimal columns with validation
    const convertedUpdates = {
      ...updates,
      surfaceHa: updates.surfaceHa !== undefined ? 
        (isNaN(Number(updates.surfaceHa)) ? '0' : Number(updates.surfaceHa).toString()) : undefined,
      annualCO2Absorption: (updates.annualCO2Absorption !== undefined && updates.annualCO2Absorption !== null) ? 
        (isNaN(Number(updates.annualCO2Absorption)) ? '0' : Number(updates.annualCO2Absorption).toString()) : undefined,
      // 🔧 FIX: Convert spacing fields to strings for decimal columns
      rowSpacingM: updates.rowSpacingM !== undefined ? 
        (isNaN(Number(updates.rowSpacingM)) ? null : Number(updates.rowSpacingM).toString()) : undefined,
      plantSpacingM: updates.plantSpacingM !== undefined ? 
        (isNaN(Number(updates.plantSpacingM)) ? null : Number(updates.plantSpacingM).toString()) : undefined,
      // ✅ CRITICAL FIX: Explicitly pass through location/municipality fields
      comune: updates.comune !== undefined ? updates.comune : undefined,
      provincia: updates.provincia !== undefined ? updates.provincia : undefined,
      localita: updates.localita !== undefined ? updates.localita : undefined,
      notes: updates.notes !== undefined ? updates.notes : undefined,
      updatedAt: new Date()
    };
    
    console.log(`🔄 UPDATING PARCEL: id=${id}, comune=${updates.comune}, localita=${updates.localita}, notes=${updates.notes?.substring(0,50)}`);
    
    const [result] = await db
      .update(carbonFarmingParcels)
      .set(convertedUpdates)
      .where(eq(carbonFarmingParcels.id, id))
      .returning();
    return result;
  }

  async deleteCarbonFarmingParcel(id: string): Promise<void> {
    await db
      .delete(carbonFarmingParcels)
      .where(eq(carbonFarmingParcels.id, id));
  }

  async recalculateCarbonFarmingProjectTotals(projectId: string): Promise<void> {
    // ✅ CRITICAL FIX: Use IMPORT ROWS as source of truth (not old parcels!)
    const importRows = await db
      .select()
      .from(carbonFarmingImportRows)
      .where(eq(carbonFarmingImportRows.projectId, projectId));
    
    // Calculate totals with validation
    let totalHectares = 0;
    let totalCO2 = 0;
    
    for (const row of importRows) {
      if (row.surfaceHa) {
        const ha = parseFloat(row.surfaceHa);
        if (!isNaN(ha) && ha >= 0) {
          totalHectares += ha;
        }
      }
      if (row.annualCO2Absorption) {
        const co2 = parseFloat(row.annualCO2Absorption);
        if (!isNaN(co2) && co2 >= 0) {
          totalCO2 += co2;
        }
      }
    }
    
    console.log(`📊 TOTALS CALCULATED: ${totalHectares.toFixed(2)} ha, ${totalCO2.toFixed(2)} t CO2 (from ${importRows.length} import rows)`);
    
    // Update project with new totals (UPDATE BOTH annual AND total CO2 fields!)
    await db
      .update(carbonFarmingProjects)
      .set({
        totalSurfaceHa: totalHectares.toFixed(2),
        annualCO2Absorption: totalCO2.toFixed(2),  // Annual CO2 per year
        totalCO2Absorption: totalCO2.toFixed(2),   // Total CO2 (same for now - used by invoices!)
        updatedAt: new Date()
      })
      .where(eq(carbonFarmingProjects.id, projectId));
      
    console.log(`✅ Project ${projectId} updated: ${totalHectares.toFixed(2)} ha, ${totalCO2.toFixed(2)} t CO2 (both annual & total)`);
  }

  async bulkCreateCarbonFarmingParcels(parcels: InsertCarbonFarmingParcel[]): Promise<CarbonFarmingParcel[]> {
    if (parcels.length === 0) return [];
    
    // Convert numeric fields to strings for decimal columns
    const convertedParcels = parcels.map(parcel => ({
      ...parcel,
      surfaceHa: parcel.surfaceHa?.toString(),
      annualCO2Absorption: parcel.annualCO2Absorption?.toString()
    }));
    
    const results = await db
      .insert(carbonFarmingParcels)
      .values(convertedParcels)
      .returning();
    return results;
  }

  // Carbon Farming Parcel Details operations (for transparency)
  async createCarbonFarmingParcelDetails(details: InsertCarbonFarmingParcelDetails): Promise<CarbonFarmingParcelDetails> {
    const [result] = await db
      .insert(carbonFarmingParcelDetails)
      .values(details)
      .returning();
    return result;
  }

  async bulkCreateCarbonFarmingParcelDetails(details: InsertCarbonFarmingParcelDetails[]): Promise<CarbonFarmingParcelDetails[]> {
    if (details.length === 0) return [];
    
    const results = await db
      .insert(carbonFarmingParcelDetails)
      .values(details)
      .returning();
    return results;
  }

  async getCarbonFarmingParcelDetailsByProject(projectId: string): Promise<CarbonFarmingParcelDetails[]> {
    // Use compatibility layer to resolve projectId to UUID
    const projectUuid = await this.resolveProjectIdToUUID(projectId);
    
    if (!projectUuid) return [];
    
    return db
      .select()
      .from(carbonFarmingParcelDetails)
      .where(eq(carbonFarmingParcelDetails.projectId, projectUuid))
      .orderBy(carbonFarmingParcelDetails.rowNumber);
  }

  async getCarbonFarmingParcelDetailsByParcel(parcelId: string): Promise<CarbonFarmingParcelDetails[]> {
    return db
      .select()
      .from(carbonFarmingParcelDetails)
      .where(eq(carbonFarmingParcelDetails.parcelId, parcelId))
      .orderBy(carbonFarmingParcelDetails.rowNumber);
  }

  async deleteCarbonFarmingParcelDetailsByProject(projectId: string): Promise<void> {
    // Use compatibility layer to resolve projectId to UUID
    const projectUuid = await this.resolveProjectIdToUUID(projectId);
    
    if (!projectUuid) return;
    
    await db
      .delete(carbonFarmingParcelDetails)
      .where(eq(carbonFarmingParcelDetails.projectId, projectUuid));
  }

  // Dashboard operations for Carbon Farming
  async getAllCarbonFarmingProjects(filters: {
    search?: string;
    status?: string;
    type?: string;
    year?: string;
    limit: number;
    offset: number;
  }): Promise<{ projects: CarbonFarmingProject[]; total: number }> {
    // Build base queries
    const conditions = [];
    
    if (filters.search) {
      conditions.push(
        or(
          ilike(carbonFarmingProjects.projectName, `%${filters.search}%`),
          ilike(carbonFarmingProjects.projectId, `%${filters.search}%`)
        )
      );
    }
    
    if (filters.status && filters.status !== 'all') {
      conditions.push(eq(carbonFarmingProjects.status, filters.status));
    }
    
    if (filters.type && filters.type !== 'all') {
      conditions.push(eq(carbonFarmingProjects.cultivationType, filters.type));
    }
    
    if (filters.year && filters.year !== 'all') {
      conditions.push(sql`EXTRACT(YEAR FROM ${carbonFarmingProjects.projectStartDate}) = ${filters.year}`);
    }
    
    // Build where condition
    const whereCondition = conditions.length > 0 ? and(...conditions) : undefined;
    
    // Execute queries
    const [countResult, projects] = await Promise.all([
      db.select({ count: sql<number>`count(*)` })
        .from(carbonFarmingProjects)
        .where(whereCondition),
      db.select()
        .from(carbonFarmingProjects)
        .where(whereCondition)
        .orderBy(desc(carbonFarmingProjects.createdAt))
        .limit(filters.limit)
        .offset(filters.offset)
    ]);
    
    return { projects, total: countResult[0].count };
  }

  async getCarbonFarmingStats(): Promise<{
    totalProjects: number;
    activeProjects: number;
    totalCO2: number;
    totalHectares: number;
    exAnteProjects: number;
    exPostProjects: number;
    pendingReviews: number;
    verifiedProjects: number;
    upcomingReviews: number;
    reportsGenerated: number;
  }> {
    // Get basic counts
    const [totalResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(carbonFarmingProjects);
    
    const [activeResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.status, 'active'));
    
    // Get CO2 and hectares totals
    const [co2Result] = await db
      .select({
        totalCO2: sql<number>`COALESCE(SUM(${carbonFarmingProjects.annualCO2Absorption}), 0)`,
        totalHectares: sql<number>`COALESCE(SUM(${carbonFarmingProjects.totalSurfaceHa}), 0)`
      })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.status, 'active'));
    
    // Get ex-ante vs ex-post counts
    const [exAnteResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.calculationType, 'ex_ante'));
    
    const [exPostResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.calculationType, 'ex_post'));
    
    // Get pending reviews
    const [pendingResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.status, 'submitted'));
    
    // Get verified projects
    const [verifiedResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.status, 'approved'));
    
    // Get upcoming reviews (projects with nextReviewDate in next 30 days)
    const [upcomingResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(carbonFarmingProjects)
      .where(
        and(
          isNotNull(carbonFarmingProjects.nextReviewDate),
          sql`${carbonFarmingProjects.nextReviewDate} >= CURRENT_DATE`,
          sql`${carbonFarmingProjects.nextReviewDate} <= CURRENT_DATE + INTERVAL '30 days'`
        )
      );
    
    return {
      totalProjects: totalResult?.count || 0,
      activeProjects: activeResult?.count || 0,
      totalCO2: Number(co2Result?.totalCO2) || 0,
      totalHectares: Number(co2Result?.totalHectares) || 0,
      exAnteProjects: exAnteResult?.count || 0,
      exPostProjects: exPostResult?.count || 0,
      pendingReviews: pendingResult?.count || 0,
      verifiedProjects: verifiedResult?.count || 0,
      upcomingReviews: upcomingResult?.count || 0,
      reportsGenerated: 0 // TODO: Implement when reports table is ready
    };
  }

  // Get CO2 absorption rates from database
  async getCO2AbsorptionRates(): Promise<any[]> {
    const client = await pool.connect();
    try {
      const sql = `
        SELECT 
          id,
          category,
          cultivation_type as "cultivationType",
          cultivation_name_it as "cultivationNameIt",
          cultivation_name_en as "cultivationNameEn",
          co2_rate_per_ha as "co2RatePerHa",
          co2_rate_per_plant as "co2RatePerPlant",
          carbon_credits_per_unit as "carbonCreditsPerUnit",
          measurement_unit as "measurementUnit",
          source,
          standard,
          valid_from as "validFrom",
          valid_until as "validUntil"
        FROM co2_absorption_rates
        ORDER BY category, cultivation_name_it
      `;
      const result = await client.query(sql);
      return result.rows;
    } finally {
      client.release();
    }
  }

  // === PAYMENT RECEIPTS METHODS ===
  
  async createPaymentReceipt(data: InsertPaymentReceipt): Promise<PaymentReceipt> {
    // Convert number fields to strings for decimal columns
    const convertedData = {
      ...data,
      amount: data.amount?.toString()
    };
    
    const [receipt] = await db
      .insert(paymentReceipts)
      .values({ 
        id: generateSafeUUID(),
        ...convertedData 
      })
      .returning();
    return receipt;
  }

  // UPSERT: Update existing receipt by receiptNumber (replaces old receipt)
  async updatePaymentReceiptByNumber(receiptNumber: string, data: InsertPaymentReceipt): Promise<PaymentReceipt | undefined> {
    // Convert number fields to strings for decimal columns
    const convertedData = {
      ...data,
      amount: data.amount?.toString(),
      updatedAt: new Date()
    };
    
    const [receipt] = await db
      .update(paymentReceipts)
      .set(convertedData)
      .where(eq(paymentReceipts.receiptNumber, receiptNumber))
      .returning();
    return receipt;
  }

  async getPaymentReceipt(id: string): Promise<PaymentReceipt | undefined> {
    const [receipt] = await db
      .select()
      .from(paymentReceipts)
      .where(eq(paymentReceipts.id, id))
      .limit(1);
    return receipt;
  }

  async getPaymentReceiptsByCompany(companyId: string): Promise<PaymentReceipt[]> {
    const receipts = await db
      .select()
      .from(paymentReceipts)
      .where(eq(paymentReceipts.companyId, companyId))
      .orderBy(desc(paymentReceipts.createdAt));
    return receipts;
  }

  async getPaymentReceiptsByInvoice(companyId: string, invoiceNumber: string): Promise<PaymentReceipt[]> {
    const receipts = await db
      .select()
      .from(paymentReceipts)
      .where(
        and(
          eq(paymentReceipts.companyId, companyId),
          eq(paymentReceipts.receiptNumber, invoiceNumber)
        )
      )
      .orderBy(desc(paymentReceipts.createdAt));
    return receipts;
  }

  async updatePaymentReceipt(id: string, data: Partial<InsertPaymentReceipt>): Promise<PaymentReceipt> {
    // Convert number fields to strings for decimal columns
    const convertedData = {
      ...data,
      amount: data.amount?.toString(),
      updatedAt: new Date()
    };
    
    const [receipt] = await db
      .update(paymentReceipts)
      .set(convertedData)
      .where(eq(paymentReceipts.id, id))
      .returning();
    return receipt;
  }

  async deletePaymentReceipt(id: string): Promise<void> {
    await db
      .delete(paymentReceipts)
      .where(eq(paymentReceipts.id, id));
  }

  // === ADMIN METHODS ===
  
  async getEmployees(segment?: 'internal' | 'customers' | 'all'): Promise<any[]> {
    console.log(`🔍 getEmployees called with segment: "${segment}"`);
    
    // Apply filtering based on segment parameter
    if (segment === 'internal') {
      // INTERNAL EMPLOYEES: All non-company-owner roles (Mitarbeiter-Konten)
      // Filter: role != 'company_owner' (team, admin, team_manager, certification, etc.)
      const employees = await db
        .select()
        .from(users)
        .where(ne(users.role, 'company_owner'))
        .orderBy(users.firstName, users.lastName);
      console.log(`✅ INTERNAL: Found ${employees.length} employees (role != company_owner)`);
      return employees;
    } else if (segment === 'customers') {
      // CUSTOMERS: Company owners only (Kunden-Konten)
      // JOIN with companies table to get company data (phone, region, etc.)
      const customersWithCompany = await db
        .select({
          id: users.id,
          email: users.email,
          firstName: users.firstName,
          lastName: users.lastName,
          role: users.role,
          isActive: users.isActive,
          createdAt: users.createdAt,
          lastLoginAt: users.lastLoginAt,
          digitalFingerprintId: users.digitalFingerprintId,
          alphag8IdKey: users.digitalFingerprintId, // Alias for UI compatibility
          companyId: users.companyId,
          codiceFiscale: users.codiceFiscale,
          // Map company data to expected field names
          phoneNumber: companies.companyPhone,
          region: companies.province,
          // Add company-specific fields
          companyName: companies.companyName,
          partitaIva: companies.partitaIva,
          pec: companies.pec
        })
        .from(users)
        .leftJoin(companies, eq(users.companyId, companies.id))
        .where(eq(users.role, 'company_owner'))
        .orderBy(users.firstName, users.lastName);
      console.log(`✅ CUSTOMERS: Found ${customersWithCompany.length} customers (role = company_owner)`);
      console.log(`🔍 FIRST CUSTOMER companyId:`, customersWithCompany[0]?.companyId);
      return customersWithCompany;
    } else {
      // DEFAULT/ALL: Legacy behavior - exclude company_owner role
      const employees = await db
        .select()
        .from(users)
        .where(ne(users.role, 'company_owner'))
        .orderBy(users.firstName, users.lastName);
      console.log(`✅ ALL/DEFAULT: Found ${employees.length} employees (role != company_owner)`);
      return employees;
    }
  }

  async getCompaniesForAdmin(): Promise<Company[]> {
    const companiesData = await db
      .select()
      .from(companies)
      .orderBy(companies.companyName);
    return companiesData;
  }

  async getAdminStats(): Promise<{
    totalCompanies: number;
    activeEmployees: number;
    pendingConfirmations: number;
    activeCompanies: number;
  }> {
    const [totalCompaniesResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(companies);

    const [activeEmployeesResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(ne(users.role, 'company_owner'));

    // Count companies with status 'pending' (not projects)
    const [pendingResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(companies)
      .where(eq(companies.status, 'pending'));
    const pendingConfirmations = pendingResult.count;

    // Count companies with at least one payment-confirmed project
    const renewablePaymentConfirmed = await db
      .select({ 
        companyId: renewableEnergyProjects.companyId 
      })
      .from(renewableEnergyProjects)
      .where(eq(renewableEnergyProjects.paymentConfirmed, true))
      .groupBy(renewableEnergyProjects.companyId);
    
    const carbonPaymentConfirmed = await db
      .select({ 
        companyId: carbonFarmingProjects.companyId 
      })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.paymentConfirmed, true))
      .groupBy(carbonFarmingProjects.companyId);
    
    // Get unique company IDs with confirmed payments
    const confirmedCompanyIds = new Set([
      ...renewablePaymentConfirmed.map(r => r.companyId),
      ...carbonPaymentConfirmed.map(c => c.companyId)
    ]);
    
    const activeCompaniesCount = confirmedCompanyIds.size;

    return {
      totalCompanies: totalCompaniesResult.count,
      activeEmployees: activeEmployeesResult.count,
      pendingConfirmations: pendingConfirmations,
      activeCompanies: activeCompaniesCount
    };
  }

  // Get projects with payment_status = 'awaiting' (automatically set when all contracts are signed)
  async getProjectsPendingPayment(): Promise<any[]> {
    const projectsAwaitingPayment: any[] = [];

    // ✅ AUTOMATIC WORKFLOW: Get renewable energy projects awaiting payment
    const renewableProjects = await db
      .select({
        id: renewableEnergyProjects.id,
        projectId: renewableEnergyProjects.projectId,
        plantType: renewableEnergyProjects.plantType,
        companyId: renewableEnergyProjects.companyId,
        paymentStatus: renewableEnergyProjects.paymentStatus,
        contractStatus: renewableEnergyProjects.contractStatus,
        status: renewableEnergyProjects.status,
        plantPowerKw: renewableEnergyProjects.plantPowerKw,
        paymentConfirmed: renewableEnergyProjects.paymentConfirmed,
        createdAt: renewableEnergyProjects.createdAt
      })
      .from(renewableEnergyProjects)
      .where(
        and(
          eq(renewableEnergyProjects.paymentStatus, 'awaiting'),
          eq(renewableEnergyProjects.paymentConfirmed, false)
        )
      ); // Projects automatically awaiting payment after contracts signed

    // Process renewable energy projects
    for (const project of renewableProjects) {
      // Get company info
      const company = await db
        .select({
          companyName: companies.companyName,
          partitaIva: companies.partitaIva
        })
        .from(companies)
        .where(eq(companies.id, project.companyId))
        .limit(1);
      
      // Calculate certification costs for renewable energy
      const calculateCertificationCosts = (powerKw: number) => {
        let pricePerKw = 0;
        
        if (powerKw <= 1000) {
          pricePerKw = 10.00; // €10,00/kw up to 1.000 kw
        } else if (powerKw <= 10000) {
          pricePerKw = 5.00;  // €5,00/kw from 1.001 to 10.000 kw
        } else if (powerKw <= 100000) {
          pricePerKw = 2.50;  // €2,50/kw from 10.001 to 100.000 kw
        } else {
          pricePerKw = 0.50;  // €0,50/kw over 100.000 kw
        }
        
        const netAmount = powerKw * pricePerKw;
        const vatAmount = netAmount * 0.22; // 22% VAT
        const totalAmount = netAmount + vatAmount;
        
        return {
          pricePerKw,
          netAmount,
          vatAmount,
          totalAmount,
          powerKw
        };
      };
      
      const plantPowerKw = Number(project.plantPowerKw) || 0;
      const certCosts = calculateCertificationCosts(plantPowerKw);
      
      projectsAwaitingPayment.push({
        id: project.id,
        projectId: project.projectId,
        projectType: 'renewable',
        companyId: project.companyId,
        companyName: company[0]?.companyName || 'Unknown',
        partitaIva: company[0]?.partitaIva || 'Unknown',
        projectName: `Renewable Energy - ${project.plantType}`,
        receiptFileName: null, // No receipt yet - awaiting payment
        receiptUploadedAt: null,
        amount: certCosts.totalAmount,
        currency: 'EUR',
        status: project.status,
        receiptId: null
      });
    }
    
    // ✅ AUTOMATIC WORKFLOW: Get carbon farming projects awaiting payment
    const carbonProjects = await db
      .select({
        id: carbonFarmingProjects.id,
        projectId: carbonFarmingProjects.projectId,
        projectName: carbonFarmingProjects.projectName,
        companyId: carbonFarmingProjects.companyId,
        paymentStatus: carbonFarmingProjects.paymentStatus,
        contractStatus: carbonFarmingProjects.contractStatus,
        status: carbonFarmingProjects.status,
        totalCO2Absorption: carbonFarmingProjects.totalCO2Absorption,
        paymentConfirmed: carbonFarmingProjects.paymentConfirmed,
        createdAt: carbonFarmingProjects.createdAt
      })
      .from(carbonFarmingProjects)
      .where(
        and(
          eq(carbonFarmingProjects.paymentStatus, 'awaiting'),
          eq(carbonFarmingProjects.paymentConfirmed, false)
        )
      ); // Projects automatically awaiting payment after contracts signed
    
    // Process carbon farming projects - EXACTLY like renewable energy
    for (const project of carbonProjects) {
      // Get company info
      const company = await db
        .select({
          companyName: companies.companyName,
          partitaIva: companies.partitaIva
        })
        .from(companies)
        .where(eq(companies.id, project.companyId))
        .limit(1);
      
      // Calculate certification costs for carbon farming
      // Using CO2 absorption as basis: €50 per tonne of CO2
      const co2Tonnes = Number(project.totalCO2Absorption) || 0;
      const pricePerTonne = 50.00; // €50 per tonne of CO2
      const netAmount = co2Tonnes * pricePerTonne;
      const vatAmount = netAmount * 0.22; // 22% VAT
      const totalAmount = netAmount + vatAmount;
      
      projectsAwaitingPayment.push({
        id: project.id,
        projectId: project.projectId,
        projectType: 'carbon_farming',
        companyId: project.companyId,
        companyName: company[0]?.companyName || 'Unknown',
        partitaIva: company[0]?.partitaIva || 'Unknown',
        projectName: project.projectName || 'Carbon Farming Project',
        receiptFileName: null, // No receipt yet - awaiting payment
        receiptUploadedAt: null,
        amount: totalAmount,
        currency: 'EUR',
        status: project.status,
        receiptId: null
      });
    }
    
    return projectsAwaitingPayment;
  }


  // NEW: Company Status Management - SAFE IMPLEMENTATION
  async getCompaniesByStatus(status: string, limit: number = 25, offset: number = 0): Promise<{companies: Company[], total: number}> {
    const companiesResult = await db
      .select()
      .from(companies)
      .where(eq(companies.status, status))
      .limit(limit)
      .offset(offset);

    const totalResult = await db
      .select({ count: sql<number>`cast(count(*) as integer)` })
      .from(companies)
      .where(eq(companies.status, status));

    return {
      companies: companiesResult,
      total: totalResult[0]?.count ?? 0
    };
  }

  async calculateCompanyStatus(companyId: string): Promise<string> {
    // Check if company has any projects
    const renewableProjects = await db
      .select()
      .from(renewableEnergyProjects)
      .where(eq(renewableEnergyProjects.companyId, companyId));

    const carbonProjects = await db
      .select()
      .from(carbonFarmingProjects)  
      .where(eq(carbonFarmingProjects.companyId, companyId));

    const hasProjects = renewableProjects.length > 0 || carbonProjects.length > 0;

    // If no projects, return inactive
    if (!hasProjects) {
      return 'inactive';
    }

    // Check if any project has confirmed payment
    // NOTE: Only renewable energy projects have paymentConfirmed field
    const hasConfirmedPayment = 
      renewableProjects.some(p => p.paymentConfirmed === true);

    if (hasConfirmedPayment) {
      return 'active';
    }

    // Check if 30 days passed since creation for blocking
    const company = await db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId))
      .limit(1);

    if (company.length > 0 && company[0].createdAt) {
      const daysSinceCreation = Math.floor((Date.now() - company[0].createdAt.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceCreation > 30) {
        return 'blocked';
      }
    }

    // Has projects but no payment yet
    return 'pending_payment';
  }

  async updateCompanyStatus(companyId: string): Promise<Company> {
    // CRITICAL RULE: Prevent status from going backwards
    const [currentCompany] = await db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId))
      .limit(1);
    
    if (!currentCompany) {
      throw new Error('Company not found');
    }
    
    // IMMUTABLE RULE: Once blockchain_certified, ALWAYS blockchain_certified
    if (currentCompany.status === 'blockchain_certified') {
      return currentCompany; // Status can NEVER go back from blockchain_certified
    }
    
    const newStatus = await this.calculateCompanyStatus(companyId);
    
    // Status progression hierarchy (from lowest to highest)
    const statusHierarchy = [
      'inactive',
      'setup_incomplete',
      'pending',
      'pending_payment',
      'registration_confirmed',
      'active',
      'blockchain_certified',
      'blocked' // Special status
    ];
    
    const currentLevel = statusHierarchy.indexOf(currentCompany.status || 'inactive');
    const newLevel = statusHierarchy.indexOf(newStatus);
    
    // Don't allow backwards progression (except for 'blocked' which is special)
    if (newStatus !== 'blocked' && newLevel < currentLevel) {
      console.warn(`⚠️ Attempted to move company ${companyId} from ${currentCompany.status} to ${newStatus} - BLOCKED`);
      return currentCompany; // Keep current status
    }
    
    const [updatedCompany] = await db
      .update(companies)
      .set({
        status: newStatus,
        updatedAt: new Date()
      })
      .where(eq(companies.id, companyId))
      .returning();

    return updatedCompany;
  }

  // ============================================
  // PAYMENT CONFIRMATION (ATOMIC TRANSACTION)
  // ============================================

  async confirmProjectPayment(projectId: string, confirmedByEmail: string): Promise<boolean> {
    try {
      console.log(`🔥 Starting atomic payment confirmation for project: ${projectId}`);

      // PRE-TRANSACTION CHECKS: Get user ID from email for foreign key constraint
      const adminUser = await db
        .select()
        .from(users)
        .where(eq(users.email, confirmedByEmail))
        .limit(1);
        
      if (adminUser.length === 0) {
        console.error(`❌ Admin user not found for email: ${confirmedByEmail}`);
        return false;
      }
      
      const adminUserId = adminUser[0].id;
      console.log(`✅ Found admin user ID: ${adminUserId} for email: ${confirmedByEmail}`);

      // PRE-TRANSACTION CHECKS: Find project by both renewable and carbon farming
      const renewableProject = await db
        .select({ id: renewableEnergyProjects.id, companyId: renewableEnergyProjects.companyId })
        .from(renewableEnergyProjects)
        .where(eq(renewableEnergyProjects.projectId, projectId))
        .limit(1);

      const carbonProject = await db
        .select({ id: carbonFarmingProjects.id, companyId: carbonFarmingProjects.companyId })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.projectId, projectId))
        .limit(1);

      const project = renewableProject[0] || carbonProject[0];
      if (!project) {
        console.log(`❌ Project not found: ${projectId}`);
        return false;
      }

      // ATOMIC TRANSACTION: Payment confirmation + Certificate generation (all-or-nothing)
      return await db.transaction(async (tx) => {
        const certificateIssuanceDate = new Date();

        // 1. Update payment receipts status from pending to approved
        await tx
          .update(paymentReceipts)
          .set({ 
            status: 'approved',
            updatedAt: new Date()
          })
          .where(
            and(
              eq(paymentReceipts.companyId, project.companyId),
              like(paymentReceipts.receiptNumber, `%${projectId}%`),
              eq(paymentReceipts.status, 'pending')
            )
          );
        console.log(`✅ [TX] Updated payment receipts to approved for project: ${projectId}`);

        // 2. Update project paymentConfirmed status AND payment_status to 'paid'
        if (renewableProject[0]) {
          await tx
            .update(renewableEnergyProjects)
            .set({ 
              paymentConfirmed: true, 
              paymentStatus: 'paid',
              status: 'active',
              paymentConfirmedAt: certificateIssuanceDate,
              paymentConfirmedBy: confirmedByEmail,
              updatedAt: certificateIssuanceDate 
            })
            .where(eq(renewableEnergyProjects.id, renewableProject[0].id));
          console.log(`✅ [TX] Updated renewable project paymentConfirmed and paymentStatus to 'paid': ${projectId}`);
        }

        if (carbonProject[0]) {
          await tx
            .update(carbonFarmingProjects)
            .set({ 
              paymentConfirmed: true, 
              paymentStatus: 'paid',
              status: 'active',
              paymentConfirmedAt: certificateIssuanceDate,
              paymentConfirmedBy: confirmedByEmail,
              updatedAt: certificateIssuanceDate 
            })
            .where(eq(carbonFarmingProjects.id, carbonProject[0].id));
          console.log(`✅ [TX] Updated carbon farming project paymentConfirmed and paymentStatus to 'paid': ${projectId}`);
        }

        // 3. Activate compliance certificate (required for Alpha invoicing)
        const existingComplianceCertificate = await tx
          .select()
          .from(corporateCertificates)
          .where(
            and(
              eq(corporateCertificates.companyId, project.companyId),
              eq(corporateCertificates.type, 'compliance')
            )
          )
          .limit(1);

        if (existingComplianceCertificate.length === 0) {
          await tx.insert(corporateCertificates).values({
            companyId: project.companyId,
            certificateId: `FAGRI-CERT-${Date.now()}`,
            type: 'compliance',
            title: 'EUFD2025-001 Compliance Certificate',
            description: `Certificate activated upon payment confirmation for project ${projectId}`,
            status: 'active',
            blockchainHash: `BC-${Date.now()}`,
            blockchainTransactionId: `TX-${Date.now()}`,
            issuer: 'FAGRI DIGITAL AUTHORITY',
            validFrom: new Date(),
            validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
            issuedBy: adminUserId
          });
          console.log(`✅ [TX] Created and activated compliance certificate for company: ${project.companyId}`);
        } else {
          await tx
            .update(corporateCertificates)
            .set({ 
              status: 'active',
              issuedBy: adminUserId
            })
            .where(eq(corporateCertificates.id, existingComplianceCertificate[0].id));
          console.log(`✅ [TX] Activated existing compliance certificate for company: ${project.companyId}`);
        }

        console.log(`🎉 ATOMIC TRANSACTION COMMITTED: Payment confirmed + Compliance certificate active for ${projectId}`);
        return true;
      });

    } catch (error) {
      console.error('❌ Error in confirmProjectPayment (transaction rolled back):', error);
      return false;
    }
  }

  // ============================================
  // CONTRACT VALIDATION HELPERS (for getProjectsPendingPayment)
  // ============================================

  async checkRenewablePhase1Contracts(projectId: string): Promise<boolean> {
    try {
      // Get ALL active contract templates for RENEWABLE ENERGY (all 9 must be signed together)
      const phase1Templates = await db
        .select({
          id: contractTemplates.id,
          contractType: contractTemplates.contractType,
          templateName: contractTemplates.templateName
        })
        .from(contractTemplates)
        .where(
          and(
            eq(contractTemplates.projectType, 'renewable_energy'),
            eq(contractTemplates.isActive, true)
          )
        );
      
      // Get signed contracts for this renewable project WITH template info
      const signedContracts = await db
        .select({
          contractTemplateId: projectContracts.contractTemplateId,
          status: projectContracts.status,
          templateContractType: contractTemplates.contractType
        })
        .from(projectContracts)
        .leftJoin(contractTemplates, eq(projectContracts.contractTemplateId, contractTemplates.id))
        .where(
          and(
            eq(projectContracts.renewableEnergyProjectId, projectId),
            eq(projectContracts.status, 'fully_signed')
          )
        );
      
      // FIXED: Match by contract_type instead of template ID (same logic as Carbon Farming)
      const signedContractTypes = signedContracts
        .map(c => c.templateContractType)
        .filter((type): type is string => type !== null);
      
      // Check if all Phase 1 contract types are signed
      const missingContracts = phase1Templates.filter(
        template => !signedContractTypes.includes(template.contractType)
      );
      
      console.log(`🔍 DEBUG Renewable Templates Found: ${phase1Templates.length}`);
      console.log(`🔍 DEBUG Required Types:`, phase1Templates.map(t => t.contractType));
      console.log(`🔍 DEBUG Signed Types:`, signedContractTypes);
      console.log(`✅ Renewable Energy CONTRACT check: ${phase1Templates.length} required (all phases), ${signedContractTypes.length} signed, ${missingContracts.length} missing`);
      
      return missingContracts.length === 0;
    } catch (error) {
      console.error('Error checking renewable Phase 1 contracts:', error);
      return false; // If error, don't show in pending payment list
    }
  }

  async checkCarbonFarmingPhase1Contracts(projectId: string): Promise<boolean> {
    try {
      // First, get the project to determine farming method
      const project = await this.getCarbonFarmingProjectByUUID(projectId);
      if (!project) {
        console.error(`Project ${projectId} not found`);
        return false;
      }
      
      const farmingMethod = project.farmingMethod || 'conventional';
      
      // Get active contract templates for CARBON FARMING
      // NOTE: We exclude the non-applicable DAF contract based on farming method
      const allTemplates = await db
        .select()
        .from(contractTemplates)
        .where(
          and(
            eq(contractTemplates.projectType, 'carbon_farming'),
            eq(contractTemplates.isActive, true)
          )
        );
      
      // Filter out the wrong DAF contract based on farming method
      const phase1Templates = allTemplates.filter(template => {
        if (farmingMethod === 'conventional' && template.contractType === 'cf-dichiarazione-3') {
          return false; // Exclude DAF Biologico for conventional farming
        }
        if (farmingMethod === 'organic' && template.contractType === 'cf-dichiarazione-2') {
          return false; // Exclude DAF Tradizionale for organic farming
        }
        return true; // Include all other contracts
      });
      
      // Get signed contracts for this carbon farming project WITH template info
      const signedContracts = await db
        .select({
          contractTemplateId: projectContracts.contractTemplateId,
          templateContractType: contractTemplates.contractType
        })
        .from(projectContracts)
        .leftJoin(contractTemplates, eq(projectContracts.contractTemplateId, contractTemplates.id))
        .where(
          and(
            eq(projectContracts.carbonFarmingProjectId, projectId),
            eq(projectContracts.status, 'fully_signed')
          )
        );
      
      // FIXED: Match by contract_type instead of template ID
      // This allows contracts created with Renewable Energy templates to count for Carbon Farming
      const signedContractTypes = signedContracts
        .map(c => c.templateContractType)
        .filter((type): type is string => type !== null);
      
      const missingContracts = phase1Templates.filter(
        template => !signedContractTypes.includes(template.contractType)
      );
      
      // Log for debugging
      console.log(`🔍 DEBUG Carbon Farming Templates Found: ${phase1Templates.length}`);
      console.log(`🔍 DEBUG Required Types:`, phase1Templates.map(t => t.contractType));
      console.log(`🔍 DEBUG Signed Types:`, signedContractTypes);
      console.log(`✅ Carbon Farming CONTRACT check: ${phase1Templates.length} required (all phases), ${signedContracts.length} signed, ${missingContracts.length} missing`);
      
      return missingContracts.length === 0;
    } catch (error) {
      console.error('Error checking carbon farming Phase 1 contracts:', error);
      return false; // If error, don't show in pending payment list
    }
  }

  // ============================================
  // PAYMENT READINESS SYSTEM - COMPREHENSIVE VALIDATION
  // ============================================

  /**
   * COMPREHENSIVE PAYMENT READINESS VALIDATION
   * Checks all requirements before allowing payment confirmation
   */
  async paymentReadiness(projectId: string, projectType: 'renewable' | 'carbon_farming'): Promise<{
    ready: boolean;
    blockers: Array<{
      type: 'missing_contracts' | 'missing_receipt' | 'project_inactive' | 'missing_project_data' | 'insufficient_capacity';
      message: string;
      details: string[];
    }>;
    missingContracts: string[];
    missingReceipt: boolean;
    summary: string;
  }> {
    console.log(`🔍 PAYMENT READINESS CHECK: ${projectId} (${projectType})`);
    
    const blockers: Array<{
      type: 'missing_contracts' | 'missing_receipt' | 'project_inactive' | 'missing_project_data' | 'insufficient_capacity';
      message: string;
      details: string[];
    }> = [];
    const missingContracts: string[] = [];
    let missingReceipt = false;

    try {
      // Step 1: Verify project exists and get project data
      let project: any = null;
      let projectUUID: string | null = null;
      
      if (projectType === 'renewable') {
        project = await this.getRenewableEnergyProject(projectId);
        if (project) projectUUID = project.id;
      } else if (projectType === 'carbon_farming') {
        project = await this.getCarbonFarmingProject(projectId);
        if (project) projectUUID = project.id;
      }

      if (!project || !projectUUID) {
        blockers.push({
          type: 'project_inactive',
          message: 'Project not found or inactive',
          details: [`Project ${projectId} does not exist or is not accessible`]
        });
        return {
          ready: false,
          blockers,
          missingContracts: [],
          missingReceipt: false,
          summary: `Project ${projectId} not found`
        };
      }

      // Step 2: Check contract validation (ONLY contracts matter for payment!)
      let contractsReady = false;
      if (projectType === 'renewable') {
        contractsReady = await this.checkRenewablePhase1Contracts(projectUUID);
        if (!contractsReady) {
          // Get specific missing contracts for renewable projects - FIXED: Match by contract_type, not template ID
          const phase1Templates = await db
            .select({ 
              id: contractTemplates.id,
              templateName: contractTemplates.templateName,
              contractType: contractTemplates.contractType
            })
            .from(contractTemplates)
            .where(
              and(
                eq(contractTemplates.phase, 'phase_1'),
                eq(contractTemplates.projectType, 'renewable_energy'),
                eq(contractTemplates.isActive, true)
              )
            );
          
          const signedContracts = await db
            .select({ 
              contractTemplateId: projectContracts.contractTemplateId,
              templateContractType: contractTemplates.contractType
            })
            .from(projectContracts)
            .leftJoin(contractTemplates, eq(projectContracts.contractTemplateId, contractTemplates.id))
            .where(
              and(
                eq(projectContracts.renewableEnergyProjectId, projectUUID),
                eq(projectContracts.status, 'fully_signed')
              )
            );

          // FIXED: Match by contract_type instead of template ID (same fix as Carbon Farming)
          const signedContractTypes = signedContracts
            .map(c => c.templateContractType)
            .filter((type): type is string => type !== null);
          
          const missingTemplates = phase1Templates.filter(template =>
            !signedContractTypes.includes(template.contractType)
          );

          const missingContractNames = missingTemplates.map(t => t.templateName);
          missingContracts.push(...missingContractNames);
          
          blockers.push({
            type: 'missing_contracts',
            message: `${missingContractNames.length} Phase 1 contracts must be signed before payment`,
            details: missingContractNames
          });
        }
      } else if (projectType === 'carbon_farming') {
        contractsReady = await this.checkCarbonFarmingPhase1Contracts(projectUUID);
        if (!contractsReady) {
          // DYNAMIC APPROACH: Get specific missing contracts for carbon farming projects
          // Phase 1 includes dichiarazione-1, 4, 5, plus richiesta and mandato
          // IMPORTANT: dichiarazione-2 (DAF Tradizionale) OR dichiarazione-3 (DAF Biologico) based on farmingMethod
          const farmingMethod = project.farmingMethod || 'conventional'; // Default to conventional for existing projects
          
          const carbonFarmingContractPatterns = [
            'dichiarazione-1',
            farmingMethod === 'conventional' ? 'dichiarazione-2' : 'dichiarazione-3', // Only ONE DAF contract based on farming method
            'dichiarazione-4',
            'dichiarazione-5',
            'richiesta-%',
            'contratto-mandato',
            'accordo-certificazione'
          ];
          
          // Build the OR condition for Carbon Farming contract types
          const carbonFarmingConditions = carbonFarmingContractPatterns.map(pattern => {
            // Use exact match for specific contracts, like() for patterns with %
            if (pattern.includes('%')) {
              return like(contractTemplates.contractType, pattern);
            } else {
              return eq(contractTemplates.contractType, pattern);
            }
          });
          
          // Get Phase 1 templates for Carbon Farming from database
          const phase1Templates = await db
            .select({ 
              id: contractTemplates.id,
              templateName: contractTemplates.templateName,
              contractType: contractTemplates.contractType 
            })
            .from(contractTemplates)
            .where(
              and(
                or(...carbonFarmingConditions), // Carbon Farming specific contracts
                eq(contractTemplates.phase, 'phase_1'), // Phase 1 contracts only
                eq(contractTemplates.isActive, true) // Active templates only
              )
            );
          
          // Get signed contracts for this carbon farming project WITH template info
          const signedContracts = await db
            .select({ 
              contractTemplateId: projectContracts.contractTemplateId,
              status: projectContracts.status,
              templateContractType: contractTemplates.contractType
            })
            .from(projectContracts)
            .leftJoin(contractTemplates, eq(projectContracts.contractTemplateId, contractTemplates.id))
            .where(
              and(
                eq(projectContracts.carbonFarmingProjectId, projectUUID),
                eq(projectContracts.status, 'fully_signed')
              )
            );

          // FIXED: Match by contract_type instead of template ID
          const signedContractTypes = signedContracts
            .map(c => c.templateContractType)
            .filter((type): type is string => type !== null);
          
          const missingTemplates = phase1Templates.filter(template =>
            !signedContractTypes.includes(template.contractType)
          );

          const missingContractNames = missingTemplates.map(t => t.templateName);
          missingContracts.push(...missingContractNames);
          
          blockers.push({
            type: 'missing_contracts',
            message: `${missingContractNames.length} Phase 1 contracts must be signed before payment`,
            details: missingContractNames
          });
        }
      }

      // Step 4: Receipt upload is no longer required
      // FAGRI Digital is the payment receiver, they don't need to upload receipts
      // Admin can directly confirm payment once contracts are signed
      missingReceipt = false;

      // Step 5: Generate summary
      const ready = blockers.length === 0;
      let summary = '';
      
      if (ready) {
        summary = `✅ Project ${projectId} is ready for payment confirmation`;
      } else {
        const contractBlocker = blockers.find(b => b.type === 'missing_contracts');
        const dataBlocker = blockers.find(b => b.type === 'missing_project_data');
        const capacityBlocker = blockers.find(b => b.type === 'insufficient_capacity');
        
        const parts = [];
        if (dataBlocker) parts.push(dataBlocker.message);
        if (capacityBlocker) parts.push(capacityBlocker.message);
        if (contractBlocker) parts.push(`${contractBlocker.details.length} contracts missing`);
        
        summary = `❌ Payment blocked: ${parts.join(', ')}`;
      }

      console.log(`🔍 PAYMENT READINESS RESULT: ${summary}`);
      
      return {
        ready,
        blockers,
        missingContracts,
        missingReceipt,
        summary
      };

    } catch (error) {
      console.error('Error in paymentReadiness:', error);
      return {
        ready: false,
        blockers: [{
          type: 'project_inactive',
          message: 'Error checking payment readiness',
          details: ['System error occurred during validation']
        }],
        missingContracts: [],
        missingReceipt: false,
        summary: 'System error during payment readiness check'
      };
    }
  }

  /**
   * UNIFIED PENDING PAYMENT PROJECTS - REPLACES CONFLICTING METHODS
   * Single source of truth for pending payment project lists
   */
  async getUnifiedPendingPaymentProjects(
    limit: number = 25, 
    offset: number = 0, 
    search: string = '', 
    includeBlocked: boolean = false
  ): Promise<{
    projects: Array<{
      projectId: string; // Display ID
      projectUuid: string; // UUID for navigation
      projectType: 'renewable' | 'carbon_farming';
      companyName: string;
      companyId: string;
      createdAt: Date;
      paymentStatus: string;
      contractStatus: string;
      ready: boolean;
      amount: number; // Add amount field to TypeScript interface
      blockers?: Array<{ type: string; message: string; details: string[] }>;
    }>;
    total: number;
  }> {
    console.log(`🔍 UNIFIED PENDING PAYMENT QUERY: limit=${limit}, offset=${offset}, search='${search}', includeBlocked=${includeBlocked}`);
    
    try {
      const projects: Array<{
        projectId: string; // Display ID
        projectUuid: string; // UUID for navigation
        projectType: 'renewable' | 'carbon_farming';
        companyName: string;
        companyId: string;
        createdAt: Date;
        paymentStatus: string;
        contractStatus: string;
        ready: boolean;
        amount: number; // Add amount field to internal array type
        blockers?: Array<{ type: string; message: string; details: string[] }>;
      }> = [];

      // Query 1: Renewable Energy Projects
      const renewableQuery = db
        .select({
          projectId: renewableEnergyProjects.projectId, // Display ID like "RE-2025-GV2WLYC2"
          projectUuid: renewableEnergyProjects.id, // UUID for navigation
          companyId: renewableEnergyProjects.companyId,
          paymentStatus: renewableEnergyProjects.paymentStatus,
          contractStatus: renewableEnergyProjects.contractStatus,
          createdAt: renewableEnergyProjects.createdAt,
          companyName: companies.companyName,
          partitaIva: companies.partitaIva,
          projectName: renewableEnergyProjects.projectName,
        })
        .from(renewableEnergyProjects)
        .innerJoin(companies, eq(renewableEnergyProjects.companyId, companies.id))
        .where(
          and(
            or(
              eq(renewableEnergyProjects.paymentStatus, 'awaiting'),
              eq(renewableEnergyProjects.paymentStatus, 'pending')
            ),
            ne(renewableEnergyProjects.paymentConfirmed, true),
            // PERFORMANCE FIX: Only fetch projects with all contracts signed
            includeBlocked ? sql`1=1` : eq(renewableEnergyProjects.contractStatus, 'all_signed'),
            search ? ilike(companies.companyName, `%${search}%`) : sql`1=1`
          )
        )
        .orderBy(desc(renewableEnergyProjects.createdAt));

      const renewableResults = await renewableQuery;

      // Query 2: Carbon Farming Projects  
      const carbonQuery = db
        .select({
          projectId: carbonFarmingProjects.projectId, // Display ID
          projectUuid: carbonFarmingProjects.id, // UUID for navigation
          companyId: carbonFarmingProjects.companyId,
          paymentStatus: carbonFarmingProjects.paymentStatus,
          contractStatus: carbonFarmingProjects.contractStatus,
          createdAt: carbonFarmingProjects.createdAt,
          companyName: companies.companyName,
          partitaIva: companies.partitaIva,
          projectName: carbonFarmingProjects.projectName,
        })
        .from(carbonFarmingProjects)
        .innerJoin(companies, eq(carbonFarmingProjects.companyId, companies.id))
        .where(
          and(
            or(
              eq(carbonFarmingProjects.paymentStatus, 'awaiting'),
              eq(carbonFarmingProjects.paymentStatus, 'pending')
            ),
            ne(carbonFarmingProjects.paymentConfirmed, true),
            // PERFORMANCE FIX: Only fetch projects with all contracts signed
            includeBlocked ? sql`1=1` : eq(carbonFarmingProjects.contractStatus, 'all_signed'),
            search ? ilike(companies.companyName, `%${search}%`) : sql`1=1`
          )
        )
        .orderBy(desc(carbonFarmingProjects.createdAt));

      const carbonResults = await carbonQuery;

      // Process results and check payment readiness for each project
      const allCandidates = [
        ...renewableResults.map(p => ({ ...p, projectType: 'renewable' as const })),
        ...carbonResults.map(p => ({ ...p, projectType: 'carbon_farming' as const }))
      ];

      console.log(`🔍 Found ${allCandidates.length} candidate projects (${renewableResults.length} renewable, ${carbonResults.length} carbon farming)`);

      // Check payment readiness for each project
      for (const candidate of allCandidates) {
        const readiness = await this.paymentReadiness(candidate.projectId, candidate.projectType);
        
        // Calculate project amount based on project type
        let calculatedAmount = 0;
        
        if (candidate.projectType === 'renewable') {
          // Get project power for renewable energy cost calculation
          const renewableProject = await db
            .select({ plantPowerKw: renewableEnergyProjects.plantPowerKw })
            .from(renewableEnergyProjects)
            .where(eq(renewableEnergyProjects.projectId, candidate.projectId))
            .limit(1);
            
          if (renewableProject.length > 0) {
            const powerKw = Number(renewableProject[0].plantPowerKw) || 0;
            
            // Calculate certification costs for renewable energy (same logic as old function)
            let pricePerKw = 0;
            if (powerKw <= 1000) {
              pricePerKw = 10.00; // €10,00/kw up to 1.000 kw
            } else if (powerKw <= 10000) {
              pricePerKw = 5.00;  // €5,00/kw from 1.001 to 10.000 kw
            } else if (powerKw <= 100000) {
              pricePerKw = 2.50;  // €2,50/kw from 10.001 to 100.000 kw
            } else {
              pricePerKw = 0.50;  // €0,50/kw over 100.000 kw
            }
            
            const netAmount = powerKw * pricePerKw;
            const vatAmount = netAmount * 0.22; // 22% VAT
            calculatedAmount = netAmount + vatAmount;
          }
        } else if (candidate.projectType === 'carbon_farming') {
          // Get project surface area for carbon farming cost calculation (hectare-based pricing)
          const carbonProject = await db
            .select({ totalSurfaceHa: carbonFarmingProjects.totalSurfaceHa })
            .from(carbonFarmingProjects)
            .where(eq(carbonFarmingProjects.projectId, candidate.projectId))
            .limit(1);
            
          if (carbonProject.length > 0) {
            const hectares = Number(carbonProject[0].totalSurfaceHa) || 0;
            
            // Calculate certification costs for carbon farming (tiered hectare pricing)
            let pricePerHa = 0;
            if (hectares <= 1000) {
              pricePerHa = 10.00; // €10,00/ha up to 1.000 ha
            } else if (hectares <= 10000) {
              pricePerHa = 5.00;  // €5,00/ha from 1.001 to 10.000 ha
            } else if (hectares <= 100000) {
              pricePerHa = 2.50;  // €2,50/ha from 10.001 to 100.000 ha
            } else {
              pricePerHa = 0.50;  // €0,50/ha over 100.000 ha
            }
            
            const netAmount = hectares * pricePerHa;
            const vatAmount = netAmount * 0.22; // 22% VAT
            calculatedAmount = netAmount + vatAmount;
          }
        }
        
        const projectData = {
          projectId: candidate.projectId, // Display ID like "RE-2025-GV2WLYC2"
          projectUuid: candidate.projectUuid, // UUID for navigation like "895cfcc6-4939-4295-8e9e-2faa9e8e62a4"
          projectType: candidate.projectType,
          companyName: candidate.companyName,
          companyId: candidate.companyId,
          partitaIva: candidate.partitaIva,
          projectName: candidate.projectName,
          createdAt: candidate.createdAt || new Date(), // Ensure Date type, fallback to current date
          paymentStatus: candidate.paymentStatus || '',
          contractStatus: candidate.contractStatus || '',
          ready: readiness.ready,
          blockers: readiness.blockers,
          amount: calculatedAmount, // Add calculated amount
          missingContracts: readiness.missingContracts
        };

        // Include project based on readiness and includeBlocked flag
        if (readiness.ready || includeBlocked) {
          projects.push(projectData);
        }
      }

      // Apply pagination to final results
      const total = projects.length;
      const paginatedProjects = projects
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(offset, offset + limit);

      console.log(`🔍 UNIFIED PENDING PAYMENT RESULT: ${paginatedProjects.length} projects (${paginatedProjects.filter(p => p.ready).length} ready, ${paginatedProjects.filter(p => !p.ready).length} blocked)`);

      return {
        projects: paginatedProjects,
        total
      };

    } catch (error) {
      console.error('Error in getUnifiedPendingPaymentProjects:', error);
      return {
        projects: [],
        total: 0
      };
    }
  }

  // ============================================
  // TEAM HIERARCHY IMPLEMENTATION
  // ============================================

  async getUsersByTeamLeader(teamLeaderId: string): Promise<User[]> {
    const teamMembers = await db
      .select()
      .from(users)
      .where(eq(users.teamLeaderId, teamLeaderId))
      .orderBy(asc(users.firstName));
    
    return teamMembers;
  }

  async getTeamMemberCompanies(userId: string): Promise<Company[]> {
    // Team members see only companies they created
    const userCompanies = await db
      .select()
      .from(companies)
      .where(eq(companies.createdBy, userId))
      .orderBy(desc(companies.createdAt));
    
    return userCompanies;
  }

  async getTeamLeaderCompanies(teamLeaderId: string): Promise<Company[]> {
    // Team leaders see companies created by themselves AND their team members
    const teamMembers = await this.getUsersByTeamLeader(teamLeaderId);
    const teamMemberIds = teamMembers.map(m => m.id);
    teamMemberIds.push(teamLeaderId); // Include team leader's own companies
    
    const teamCompanies = await db
      .select()
      .from(companies)
      .where(or(...teamMemberIds.map(id => eq(companies.createdBy, id))))
      .orderBy(desc(companies.createdAt));
    
    return teamCompanies;
  }

  async assignTeamMember(memberId: string, teamLeaderId: string): Promise<void> {
    await db
      .update(users)
      .set({ 
        teamLeaderId: teamLeaderId,
        updatedAt: new Date()
      })
      .where(eq(users.id, memberId));
  }

  async getCompaniesVisibleToUser(userId: string, userRole: string): Promise<Company[]> {
    switch (userRole) {
      case 'admin':
      case 'certification':
        // Admins and certification managers see all companies
        const allCompanies = await db
          .select()
          .from(companies)
          .orderBy(desc(companies.createdAt));
        return allCompanies;
        
      case 'team':
        // First check if this user is a team leader
        const teamMembers = await this.getUsersByTeamLeader(userId);
        if (teamMembers.length > 0) {
          // User is a team leader - see own + team member companies
          return await this.getTeamLeaderCompanies(userId);
        } else {
          // Regular team member - see only own companies
          return await this.getTeamMemberCompanies(userId);
        }
        
      case 'company_owner':
        // Company owners see only their own company (FIXED: use getUserById not getUserByEmail)
        const user = await this.getUser(userId);
        if (!user || !user.companyId) return [];
        
        const ownCompany = await db
          .select()
          .from(companies)
          .where(eq(companies.id, user.companyId))
          .limit(1);
        return ownCompany;
        
      default:
        return [];
    }
  }

  // ============================================
  // COMPANY OWNER IMPLEMENTATION (NEW)
  // ============================================

  async getCompanyByPec(pec: string): Promise<Company | undefined> {
    // SECURITY: Case-insensitive PEC lookup with normalization
    const normalizedPec = normalizeEmail(pec);
    const [company] = await db
      .select()
      .from(companies)
      .where(sql`LOWER(TRIM(${companies.pec})) = ${normalizedPec}`)
      .limit(1);
    return company;
  }

  async getUserByCompanyId(companyId: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.companyId, companyId))
      .limit(1);
    return user;
  }

  async createCompanyOwner(data: {
    email: string;
    firstName: string;
    lastName: string;
    passwordHash: string;
    digitalFingerprintId: string;
    companyId: string;
  }): Promise<User> {
    // SECURITY: Drizzle transaction with uniqueness check
    return await db.transaction(async (tx) => {
      // Check if company owner already exists (race condition protection)
      const existingOwner = await tx
        .select()
        .from(users)
        .where(and(eq(users.companyId, data.companyId), eq(users.role, 'company_owner')))
        .limit(1);
      
      if (existingOwner.length > 0) {
        throw new Error('Company owner already exists for this company');
      }
      
      // Create company owner with HARDCODED role using Drizzle - IMMEDIATELY ACTIVE (no email confirmation)
      const [user] = await tx
        .insert(users)
        .values({
          email: normalizeEmail(data.email), // SECURITY: Normalize email to prevent case duplicates
          firstName: data.firstName,
          lastName: data.lastName,
          passwordHash: data.passwordHash,
          activationCode: null, // No activation needed - account immediately active
          digitalFingerprintId: data.digitalFingerprintId,
          companyId: data.companyId,
          role: 'company_owner', // SECURITY: Role hardcoded server-side
          isActive: true, // IMMEDIATELY ACTIVE - Company owner registers at desk with employee
          activatedAt: new Date(), // Set activation timestamp immediately
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();
      
      return user;
    });
  }

  async activateCompanyOwner(userId: string, activationCode: string): Promise<User | null> {
    // SECURITY: Drizzle transaction with activation code verification
    return await db.transaction(async (tx) => {
      // Verify activation code and activate in single atomic operation
      const [user] = await tx
        .update(users)
        .set({ 
          isActive: true, 
          activationCode: null,
          activatedAt: new Date(),
          updatedAt: new Date() 
        })
        .where(and(
          eq(users.id, userId),
          eq(users.activationCode, activationCode),
          eq(users.role, 'company_owner'),
          eq(users.isActive, false)
        ))
        .returning();
      
      return user || null; // Return null if no user was updated
    });
  }

  async activateEmployee(email: string, invitationToken: string, passwordHash: string): Promise<User | null> {
    // SECURITY: Verify invitation and create user account in atomic transaction
    return await db.transaction(async (tx) => {
      // 1. Verify invitation exists and is not expired
      const [invitation] = await tx
        .select()
        .from(employeeInvitations)
        .where(and(
          eq(employeeInvitations.email, normalizeEmail(email)),
          eq(employeeInvitations.invitationToken, invitationToken),
          eq(employeeInvitations.isAccepted, false),
          sql`${employeeInvitations.expiresAt} > NOW()`
        ))
        .limit(1);
      
      if (!invitation) {
        return null; // Invalid or expired invitation
      }
      
      // 2. Check if user already exists
      const [existingUser] = await tx
        .select()
        .from(users)
        .where(eq(users.email, normalizeEmail(email)))
        .limit(1);
      
      if (existingUser) {
        return null; // User already exists
      }
      
      // 3. Create user account with data from invitation
      const [user] = await tx
        .insert(users)
        .values({
          email: normalizeEmail(email),
          firstName: invitation.fullName.split(' ')[0] || '',
          lastName: invitation.fullName.split(' ').slice(1).join(' ') || '',
          passwordHash,
          role: invitation.role,
          phoneNumber: invitation.phoneNumber,
          codiceFiscale: invitation.codiceFiscale,
          department: invitation.position,
          digitalFingerprintId: invitation.alphag8IdKey,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();
      
      // 4. Mark invitation as accepted
      await tx
        .update(employeeInvitations)
        .set({ 
          isAccepted: true
        })
        .where(eq(employeeInvitations.id, invitation.id));
      
      return user;
    });
  }

  async createEmployeeDirect(data: {
    email: string;
    firstName: string;
    lastName: string;
    passwordHash: string;
    digitalFingerprintId: string;
    role: string;
    assignedRegion?: string;
    phoneNumber?: string;
    codiceFiscale?: string;
    department?: string;
  }): Promise<User> {
    // Create employee account directly without invitation workflow
    return await db.transaction(async (tx) => {
      // Check if user already exists
      const existingUser = await tx
        .select()
        .from(users)
        .where(eq(users.email, normalizeEmail(data.email)))
        .limit(1);
      
      if (existingUser.length > 0) {
        throw new Error('An employee with this email already exists');
      }
      
      // Create employee with immediate activation
      const [user] = await tx
        .insert(users)
        .values({
          email: normalizeEmail(data.email),
          firstName: data.firstName,
          lastName: data.lastName,
          passwordHash: data.passwordHash,
          activationCode: null,
          digitalFingerprintId: data.digitalFingerprintId,
          role: data.role,
          assignedRegion: data.assignedRegion,
          phoneNumber: data.phoneNumber,
          codiceFiscale: data.codiceFiscale,
          department: data.department,
          isActive: true,
          activatedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();
      
      return user;
    });
  }
  
  // =============================================================================
  // CARBON FARMING IMPORT SESSION OPERATIONS - Phase 1, Step 2
  // =============================================================================
  
  async createImportSession(data: ImportSessionData): Promise<string> {
    // Generate unique session ID
    const sessionId = `CF-IMPORT-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    
    // Store session data with generated ID and timestamps
    const sessionData: ImportSessionData = {
      ...data,
      sessionId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    this.importSessions.set(sessionId, sessionData);
    return sessionId;
  }
  
  async updateImportSession(sessionId: string, updates: Partial<ImportSessionData>): Promise<boolean> {
    const existingSession = this.importSessions.get(sessionId);
    if (!existingSession) {
      return false;
    }
    
    // Merge updates with existing data
    const updatedSession: ImportSessionData = {
      ...existingSession,
      ...updates,
      sessionId, // Preserve sessionId
      createdAt: existingSession.createdAt, // Preserve creation time
      updatedAt: new Date(), // Update modification time
    };
    
    this.importSessions.set(sessionId, updatedSession);
    return true;
  }
  
  async getImportSession(sessionId: string): Promise<ImportSessionData | null> {
    const session = this.importSessions.get(sessionId);
    return session || null;
  }

  // USER WORK STATISTICS - Real counts from database tables (not activities)
  async getUserWorkStatistics(userId: string): Promise<{
    companies: number;
    projects: number;
    certificates: number;
  }> {
    try {
      // Count real companies created by this user
      const companiesCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(companies)
        .where(eq(companies.createdBy, userId));
      
      // Count renewable energy projects created by this user
      const renewableProjectsCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(renewableEnergyProjects)
        .where(eq(renewableEnergyProjects.createdByDigitalFingerprint, userId));
      
      // Count carbon farming projects created by this user
      const carbonProjectsCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.createdByDigitalFingerprint, userId));
      
      // Count certificates issued by this user (blockchain certified companies)
      const certificatesCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(companies)
        .where(
          and(
            eq(companies.createdBy, userId),
            eq(companies.status, 'blockchain_certified')
          )
        );

      const totalProjects = (renewableProjectsCount[0]?.count || 0) + (carbonProjectsCount[0]?.count || 0);
      
      return {
        companies: companiesCount[0]?.count || 0,
        projects: totalProjects,
        certificates: certificatesCount[0]?.count || 0
      };
    } catch (error) {
      console.error("Error fetching user work statistics:", error);
      return {
        companies: 0,
        projects: 0,
        certificates: 0
      };
    }
  }

  // ============================================
  // LEGAL REPRESENTATIVES OPERATIONS IMPLEMENTATION
  // ============================================

  async createLegalRepresentative(representative: InsertLegalRepresentative): Promise<LegalRepresentative> {
    const [created] = await db
      .insert(legalRepresentatives)
      .values(representative)
      .returning();
    return created;
  }

  async getActiveLegalRepresentative(companyId: string): Promise<LegalRepresentative | undefined> {
    const [active] = await db
      .select()
      .from(legalRepresentatives)
      .where(and(
        eq(legalRepresentatives.companyId, companyId),
        eq(legalRepresentatives.isActive, true)
      ));
    return active;
  }

  async getLegalRepresentativesByCompany(companyId: string): Promise<LegalRepresentative[]> {
    return await db
      .select()
      .from(legalRepresentatives)
      .where(eq(legalRepresentatives.companyId, companyId))
      .orderBy(desc(legalRepresentatives.createdAt));
  }

  async getLegalRepresentativeById(id: string): Promise<LegalRepresentative | undefined> {
    const [representative] = await db
      .select()
      .from(legalRepresentatives)
      .where(eq(legalRepresentatives.id, id));
    return representative;
  }

  async updateLegalRepresentative(id: string, updates: Partial<LegalRepresentative>): Promise<LegalRepresentative> {
    const [updated] = await db
      .update(legalRepresentatives)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(legalRepresentatives.id, id))
      .returning();
    return updated;
  }

  async deactivateLegalRepresentative(
    id: string, 
    reason: 'replaced' | 'resigned' | 'terminated',
    deactivatedBy: string
  ): Promise<LegalRepresentative> {
    const [deactivated] = await db
      .update(legalRepresentatives)
      .set({
        isActive: false,
        deactivatedAt: new Date(),
        deactivationReason: reason,
        updatedAt: new Date(),
        totpEnabled: false,
      })
      .where(eq(legalRepresentatives.id, id))
      .returning();
    
    console.log(`🔒 Representative deactivated: ${deactivated.firstName} ${deactivated.lastName} (${reason}) by ${deactivatedBy}`);
    return deactivated;
  }

  async activateLegalRepresentative(id: string, activatedBy: string): Promise<{
    activated: LegalRepresentative;
    deactivated?: LegalRepresentative[];
  }> {
    return await db.transaction(async (tx) => {
      const [toActivate] = await tx
        .select()
        .from(legalRepresentatives)
        .where(eq(legalRepresentatives.id, id));
        
      if (!toActivate) {
        throw new Error('Representative not found');
      }

      const deactivatedReps = await tx
        .update(legalRepresentatives)
        .set({
          isActive: false,
          deactivatedAt: new Date(),
          deactivationReason: 'replaced',
          updatedAt: new Date(),
          totpEnabled: false,
        })
        .where(and(
          eq(legalRepresentatives.companyId, toActivate.companyId),
          eq(legalRepresentatives.isActive, true),
          not(eq(legalRepresentatives.id, id))
        ))
        .returning();

      const [activated] = await tx
        .update(legalRepresentatives)
        .set({
          isActive: true,
          activatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(legalRepresentatives.id, id))
        .returning();

      console.log(`✅ Representative activated: ${activated.firstName} ${activated.lastName} by ${activatedBy}`);
      return { activated, deactivated: deactivatedReps.length > 0 ? deactivatedReps : undefined };
    });
  }

  async enableTOTPForRepresentative(
    representativeId: string, 
    totpSecret: string, 
    qrCode: string, 
    backupCodes: string[]
  ): Promise<LegalRepresentative> {
    const [updated] = await db
      .update(legalRepresentatives)
      .set({
        totpSecret,
        totpQrCode: qrCode,
        totpBackupCodes: backupCodes,
        totpEnabled: true,
        totpVerifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(legalRepresentatives.id, representativeId))
      .returning();
    
    console.log(`🔐 2FA enabled for representative: ${updated.firstName} ${updated.lastName}`);
    return updated;
  }

  async verifyRepresentativeTOTP(representativeId: string, token: string): Promise<{
    valid: boolean;
    representative?: LegalRepresentative;
    locked?: boolean;
    attemptsRemaining?: number;
  }> {
    const [rep] = await db
      .select()
      .from(legalRepresentatives)
      .where(eq(legalRepresentatives.id, representativeId));
      
    if (!rep) {
      return { valid: false };
    }

    if (rep.lockedUntil && new Date() < rep.lockedUntil) {
      return { valid: false, locked: true, attemptsRemaining: 0 };
    }

    const { verifyTOTPToken } = await import('./utils/representativeSystem');
    const isValid = rep.totpSecret ? verifyTOTPToken(token, rep.totpSecret) : false;

    await this.recordRepresentativeLoginAttempt(representativeId, isValid);

    if (isValid) {
      return { valid: true, representative: rep };
    }

    const newAttempts = (rep.loginAttempts || 0) + 1;
    return { valid: false, attemptsRemaining: Math.max(0, 5 - newAttempts) };
  }

  async recordRepresentativeLoginAttempt(
    representativeId: string, 
    success: boolean, 
    ipAddress?: string
  ): Promise<void> {
    const [rep] = await db
      .select()
      .from(legalRepresentatives)
      .where(eq(legalRepresentatives.id, representativeId));
      
    if (!rep) return;

    if (success) {
      await db
        .update(legalRepresentatives)
        .set({
          loginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(legalRepresentatives.id, representativeId));
    } else {
      const newAttempts = (rep.loginAttempts || 0) + 1;
      const lockoutMs = newAttempts <= 3 ? 0 : newAttempts <= 5 ? 5 * 60 * 1000 : 60 * 60 * 1000;
      const lockedUntil = lockoutMs > 0 ? new Date(Date.now() + lockoutMs) : null;

      await db
        .update(legalRepresentatives)
        .set({
          loginAttempts: newAttempts,
          lockedUntil,
          updatedAt: new Date(),
        })
        .where(eq(legalRepresentatives.id, representativeId));

      if (lockedUntil) {
        console.log(`🔒 Representative account locked until ${lockedUntil.toISOString()}`);
      }
    }
  }

  async resetRepresentativeSecurity(
    representativeId: string, 
    resetBy: string
  ): Promise<LegalRepresentative> {
    const [reset] = await db
      .update(legalRepresentatives)
      .set({
        loginAttempts: 0,
        lockedUntil: null,
        totpEnabled: false,
        totpSecret: null,
        totpQrCode: null,
        totpBackupCodes: null,
        totpVerifiedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(legalRepresentatives.id, representativeId))
      .returning();
    
    console.log(`🔓 Representative security reset for ${reset.firstName} ${reset.lastName} by ${resetBy}`);
    return reset;
  }

  // =========================================================================
  // EUFD CATALOG OPERATIONS (M1 Step 3)
  // =========================================================================

  async getEufdCrops(params: {
    version?: string;
    category?: string;
    page: number;
    pageSize: number;
  }): Promise<{
    crops: Array<typeof eufdCropMaster.$inferSelect>;
    total: number;
  }> {
    const { version = 'EUFD-FINAL-NOV-2025', category, page, pageSize } = params;
    const offset = (page - 1) * pageSize;

    // Build where conditions
    const conditions = [eq(eufdCropMaster.version, version)];
    if (category) {
      conditions.push(eq(eufdCropMaster.category, category));
    }

    // Get total count
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(eufdCropMaster)
      .where(and(...conditions));
    
    const total = countResult?.count || 0;

    // Get crops with pagination
    const crops = await db
      .select()
      .from(eufdCropMaster)
      .where(and(...conditions))
      .orderBy(eufdCropMaster.cropKey)
      .limit(pageSize)
      .offset(offset);

    return { crops, total };
  }

  async getEufdSynonyms(cropKey: string): Promise<Array<typeof eufdCropSynonymVariants.$inferSelect>> {
    const synonyms = await db
      .select({
        id: eufdCropSynonymVariants.id,
        cropId: eufdCropSynonymVariants.cropId,
        variantText: eufdCropSynonymVariants.variantText,
        normalizedText: eufdCropSynonymVariants.normalizedText,
        confidenceLevel: eufdCropSynonymVariants.confidenceLevel,
        provenance: eufdCropSynonymVariants.provenance,
        addedBy: eufdCropSynonymVariants.addedBy,
        addedReason: eufdCropSynonymVariants.addedReason,
        createdAt: eufdCropSynonymVariants.createdAt,
      })
      .from(eufdCropSynonymVariants)
      .innerJoin(eufdCropMaster, eq(eufdCropSynonymVariants.cropId, eufdCropMaster.id))
      .where(eq(eufdCropMaster.cropKey, cropKey))
      .orderBy(eufdCropSynonymVariants.variantText);

    return synonyms;
  }

  async getEufdCo2Factors(params: {
    cropKey: string;
    includeHistory: boolean;
  }): Promise<Array<typeof eufdCo2FactorsHistory.$inferSelect>> {
    const { cropKey, includeHistory } = params;

    const factors = await db
      .select({
        id: eufdCo2FactorsHistory.id,
        cropId: eufdCo2FactorsHistory.cropId,
        version: eufdCo2FactorsHistory.version,
        baseRateTons: eufdCo2FactorsHistory.baseRateTons,
        unit: eufdCo2FactorsHistory.unit,
        validFrom: eufdCo2FactorsHistory.validFrom,
        validTo: eufdCo2FactorsHistory.validTo,
        changeReason: eufdCo2FactorsHistory.changeReason,
        changedBy: eufdCo2FactorsHistory.changedBy,
        regulatoryReference: eufdCo2FactorsHistory.regulatoryReference,
        createdAt: eufdCo2FactorsHistory.createdAt,
      })
      .from(eufdCo2FactorsHistory)
      .innerJoin(eufdCropMaster, eq(eufdCo2FactorsHistory.cropId, eufdCropMaster.id))
      .where(eq(eufdCropMaster.cropKey, cropKey))
      .orderBy(desc(eufdCo2FactorsHistory.validFrom));

    // If not including history, return only the latest factor
    if (!includeHistory && factors.length > 0) {
      return [factors[0]];
    }

    return factors;
  }

  async getEufdClassificationRules(params: {
    cropKey?: string;
    category?: string;
    version?: string;
    includeInactive?: boolean;
  }): Promise<Array<typeof eufdClassificationRules.$inferSelect>> {
    const { cropKey, includeInactive = false } = params;

    const conditions = [];
    if (!includeInactive) conditions.push(eq(eufdClassificationRules.isActive, true));

    // If cropKey is provided, join with eufdCropMaster to filter
    if (cropKey) {
      const rules = await db
        .select({
          id: eufdClassificationRules.id,
          ruleName: eufdClassificationRules.ruleName,
          ruleDescription: eufdClassificationRules.ruleDescription,
          priority: eufdClassificationRules.priority,
          macrousoPattern: eufdClassificationRules.macrousoPattern,
          qualitaPattern: eufdClassificationRules.qualitaPattern,
          conduzionePattern: eufdClassificationRules.conduzionePattern,
          surfaceTypePattern: eufdClassificationRules.surfaceTypePattern,
          cropId: eufdClassificationRules.cropId,
          eligibilityFormula: eufdClassificationRules.eligibilityFormula,
          isActive: eufdClassificationRules.isActive,
          validFrom: eufdClassificationRules.validFrom,
          validTo: eufdClassificationRules.validTo,
          createdAt: eufdClassificationRules.createdAt,
          updatedAt: eufdClassificationRules.updatedAt,
        })
        .from(eufdClassificationRules)
        .innerJoin(eufdCropMaster, eq(eufdClassificationRules.cropId, eufdCropMaster.id))
        .where(and(eq(eufdCropMaster.cropKey, cropKey), ...conditions))
        .orderBy(desc(eufdClassificationRules.priority));

      return rules;
    }

    // Otherwise return all rules matching conditions
    const rules = await db
      .select()
      .from(eufdClassificationRules)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(eufdClassificationRules.priority));

    return rules;
  }

  // ============================================
  // COMMUNICATIONS SYSTEM IMPLEMENTATION
  // ============================================

  async getThreadsByUser(userId: string): Promise<Array<CommunicationThread & { 
    participants: ThreadParticipant[];
    lastMessage?: Message;
    unreadCount: number;
  }>> {
    // Get all threads where user is a participant
    const threads = await db
      .select()
      .from(communicationThreads)
      .innerJoin(
        threadParticipants,
        eq(communicationThreads.id, threadParticipants.threadId)
      )
      .where(eq(threadParticipants.userId, userId))
      .orderBy(desc(communicationThreads.lastMessageAt));

    // Enrich each thread with participants, last message, and unread count
    const enrichedThreads = await Promise.all(
      threads.map(async (row) => {
        const thread = row.communication_threads;

        // Get all participants
        const participants = await db
          .select()
          .from(threadParticipants)
          .where(eq(threadParticipants.threadId, thread.id));

        // Get last message
        const [lastMessage] = await db
          .select()
          .from(messages)
          .where(eq(messages.threadId, thread.id))
          .orderBy(desc(messages.createdAt))
          .limit(1);

        // Get unread count for this user
        const [unreadResult] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(messageRecipients)
          .innerJoin(messages, eq(messageRecipients.messageId, messages.id))
          .where(
            and(
              eq(messages.threadId, thread.id),
              eq(messageRecipients.recipientUserId, userId),
              eq(messageRecipients.isRead, false)
            )
          );

        return {
          ...thread,
          participants,
          lastMessage,
          unreadCount: unreadResult?.count || 0,
        };
      })
    );

    return enrichedThreads;
  }

  async getThreadById(threadId: string): Promise<CommunicationThread | undefined> {
    const [thread] = await db
      .select()
      .from(communicationThreads)
      .where(eq(communicationThreads.id, threadId));
    
    return thread;
  }

  async createThread(
    thread: InsertCommunicationThread, 
    participantIds: string[]
  ): Promise<CommunicationThread> {
    const [newThread] = await db
      .insert(communicationThreads)
      .values(thread)
      .returning();

    // Add all participants
    await db.insert(threadParticipants).values(
      participantIds.map(userId => ({
        threadId: newThread.id,
        userId,
        participantRole: 'member',
        muteNotifications: false,
        joinedAt: new Date(),
      }))
    );

    return newThread;
  }

  async updateThread(
    threadId: string, 
    updates: Partial<InsertCommunicationThread>
  ): Promise<CommunicationThread> {
    const [updated] = await db
      .update(communicationThreads)
      .set(updates)
      .where(eq(communicationThreads.id, threadId))
      .returning();

    return updated;
  }

  async archiveThread(threadId: string, userId: string): Promise<void> {
    await db
      .update(threadParticipants)
      .set({ hasLeft: true, leftAt: new Date() })
      .where(
        and(
          eq(threadParticipants.threadId, threadId),
          eq(threadParticipants.userId, userId)
        )
      );
  }

  async getMessagesByThread(
    threadId: string, 
    limit: number = 50, 
    offset: number = 0
  ): Promise<{
    messages: Array<Message & { 
      sender: { id: string; firstName: string | null; lastName: string | null; profileImageUrl: string | null };
      attachments: MessageAttachment[];
      reactions: MessageReaction[];
      replyTo?: Message;
    }>;
    total: number;
  }> {
    // Get total count
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(messages)
      .where(eq(messages.threadId, threadId));

    const total = countResult?.count || 0;

    // Get messages with sender info
    const messagesWithSender = await db
      .select({
        message: messages,
        sender: {
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          profileImageUrl: users.profileImageUrl,
        },
      })
      .from(messages)
      .innerJoin(users, eq(messages.senderUserId, users.id))
      .where(eq(messages.threadId, threadId))
      .orderBy(desc(messages.createdAt))
      .limit(limit)
      .offset(offset);

    // Enrich with attachments, reactions, and replyTo
    const enrichedMessages = await Promise.all(
      messagesWithSender.map(async ({ message, sender }) => {
        // Get attachments
        const attachments = await db
          .select()
          .from(messageAttachments)
          .where(eq(messageAttachments.messageId, message.id));

        // Get reactions
        const reactions = await db
          .select()
          .from(messageReactions)
          .where(eq(messageReactions.messageId, message.id));

        // Get replyTo message if exists
        let replyTo: Message | undefined;
        if (message.replyToMessageId) {
          const [replyToMsg] = await db
            .select()
            .from(messages)
            .where(eq(messages.id, message.replyToMessageId));
          replyTo = replyToMsg;
        }

        return {
          ...message,
          sender,
          attachments,
          reactions,
          replyTo,
        };
      })
    );

    return { messages: enrichedMessages, total };
  }

  async sendMessage(
    message: InsertMessage, 
    recipientIds: string[], 
    attachments?: InsertMessageAttachment[]
  ): Promise<Message> {
    // Insert message
    const [newMessage] = await db
      .insert(messages)
      .values(message)
      .returning();

    // Insert recipients
    await db.insert(messageRecipients).values(
      recipientIds.map(recipientUserId => ({
        messageId: newMessage.id,
        recipientUserId,
        isRead: recipientUserId === message.senderUserId, // Sender automatically read
        readAt: recipientUserId === message.senderUserId ? new Date() : null,
      }))
    );

    // Insert attachments if any
    if (attachments && attachments.length > 0) {
      await db.insert(messageAttachments).values(
        attachments.map(att => ({ ...att, messageId: newMessage.id }))
      );
    }

    // Update thread last message timestamp
    await db
      .update(communicationThreads)
      .set({ lastMessageAt: newMessage.createdAt })
      .where(eq(communicationThreads.id, newMessage.threadId));

    // Create notifications for recipients (excluding sender)
    const notificationsToCreate = recipientIds
      .filter(id => id !== message.senderId)
      .map(userId => ({
        userId,
        type: 'new_message' as const,
        title: 'New message',
        content: message.body.substring(0, 100),
        relatedEntityType: 'message' as const,
        relatedEntityId: newMessage.id,
        isRead: false,
        createdAt: new Date(),
      }));

    if (notificationsToCreate.length > 0) {
      await db.insert(notifications).values(notificationsToCreate);
    }

    return newMessage;
  }

  async editMessage(messageId: string, newBody: string): Promise<Message> {
    const [updated] = await db
      .update(messages)
      .set({ 
        body: newBody, 
        isEdited: true, 
        editedAt: new Date() 
      })
      .where(eq(messages.id, messageId))
      .returning();

    return updated;
  }

  async deleteMessage(messageId: string): Promise<void> {
    await db
      .update(messages)
      .set({ isDeleted: true, deletedAt: new Date() })
      .where(eq(messages.id, messageId));
  }

  async markMessageAsRead(messageId: string, userId: string): Promise<void> {
    await db
      .update(messageRecipients)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(
          eq(messageRecipients.messageId, messageId),
          eq(messageRecipients.userId, userId)
        )
      );
  }

  async markThreadAsRead(threadId: string, userId: string): Promise<void> {
    // Get all messages in thread
    const threadMessages = await db
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.threadId, threadId));

    const messageIds = threadMessages.map(m => m.id);

    if (messageIds.length === 0) return;

    // Mark all as read for this user
    await db
      .update(messageRecipients)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(
          inArray(messageRecipients.messageId, messageIds),
          eq(messageRecipients.userId, userId)
        )
      );
  }

  async getNotificationsByUser(userId: string, unreadOnly?: boolean): Promise<Notification[]> {
    const conditions = [eq(notifications.userId, userId)];
    
    if (unreadOnly) {
      conditions.push(eq(notifications.isRead, false));
    }

    const result = await db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt));

    return result;
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const [result] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false)
        )
      );

    return result?.count || 0;
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [newNotification] = await db
      .insert(notifications)
      .values(notification)
      .returning();

    return newNotification;
  }

  async markNotificationAsRead(notificationId: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(eq(notifications.id, notificationId));
  }

  async markAllNotificationsAsRead(userId: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false)
        )
      );
  }

  async createMessageAttachment(attachment: InsertMessageAttachment): Promise<MessageAttachment> {
    const [newAttachment] = await db
      .insert(messageAttachments)
      .values(attachment)
      .returning();

    return newAttachment;
  }

  async getMessageAttachments(messageId: string): Promise<MessageAttachment[]> {
    return await db
      .select()
      .from(messageAttachments)
      .where(eq(messageAttachments.messageId, messageId));
  }

  async addMessageReaction(reaction: InsertMessageReaction): Promise<MessageReaction> {
    const [newReaction] = await db
      .insert(messageReactions)
      .values(reaction)
      .returning();

    return newReaction;
  }

  async removeMessageReaction(messageId: string, userId: string, emoji: string): Promise<void> {
    await db
      .delete(messageReactions)
      .where(
        and(
          eq(messageReactions.messageId, messageId),
          eq(messageReactions.userId, userId),
          eq(messageReactions.emoji, emoji)
        )
      );
  }

  async getMessageReactions(messageId: string): Promise<MessageReaction[]> {
    return await db
      .select()
      .from(messageReactions)
      .where(eq(messageReactions.messageId, messageId));
  }

  async canUserAccessThread(userId: string, threadId: string): Promise<boolean> {
    const [participant] = await db
      .select()
      .from(threadParticipants)
      .where(
        and(
          eq(threadParticipants.threadId, threadId),
          eq(threadParticipants.userId, userId)
        )
      );

    return !!participant;
  }

  async getUsersForRole(role: string, contextId?: string): Promise<User[]> {
    // Admin sees everyone
    if (role === 'admin') {
      return await db.select().from(users);
    }

    // Team Manager sees ONLY themselves + their team members (strict team isolation)
    if (role === 'team_manager') {
      return await db
        .select()
        .from(users)
        .where(
          or(
            eq(users.id, contextId || ''),  // The team manager themselves
            eq(users.teamLeaderId, contextId || '')  // Their team members
          )
        );
    }

    // Owner sees Admin + Certification + their Employees
    if (role === 'owner' && contextId) {
      const ownedCompanies = await db
        .select({ id: companies.id })
        .from(companies)
        .where(eq(companies.createdBy, contextId));

      const companyIds = ownedCompanies.map(c => c.id);

      return await db
        .select()
        .from(users)
        .where(
          or(
            eq(users.role, 'admin'),
            eq(users.role, 'certification_account'),
            companyIds.length > 0 ? inArray(users.id, companyIds) : sql`false`
          )
        );
    }

    // Certification sees Admin + Owners + Team Managers
    if (role === 'certification_account') {
      return await db
        .select()
        .from(users)
        .where(
          or(
            eq(users.role, 'admin'),
            eq(users.role, 'owner'),
            eq(users.role, 'team_manager')
          )
        );
    }

    // Default: return admins only
    return await db
      .select()
      .from(users)
      .where(eq(users.role, 'admin'));
  }

  async logCommunicationAction(log: InsertCommunicationAuditLog): Promise<void> {
    try {
      await db.insert(communicationAuditLogs).values(log);
    } catch (error) {
      console.error('[AUDIT LOG ERROR] Failed to log communication action:', error);
      // Silent fail - never break user actions due to logging failures
    }
  }

  // ============================================
  // ALPHA INVOICING SYSTEM - Implementation
  // ISOLATED: Only for Alpha@ALPHAG8.COM
  // ============================================

  async getAllAlphaInvoices(): Promise<(AlphaInvoice & { companyNames?: string[] })[]> {
    // First get all invoices
    const invoices = await db
      .select()
      .from(alphaInvoices)
      .orderBy(desc(alphaInvoices.createdAt));
    
    // Then get distinct company names for each invoice
    const invoicesWithCompanies = await Promise.all(
      invoices.map(async (invoice) => {
        const items = await db
          .selectDistinct({ companyName: alphaInvoiceItems.companyName })
          .from(alphaInvoiceItems)
          .where(eq(alphaInvoiceItems.invoiceId, invoice.id));
        
        return {
          ...invoice,
          companyNames: items.map(item => item.companyName).filter(Boolean)
        };
      })
    );
    
    return invoicesWithCompanies;
  }

  async getAlphaInvoice(id: string): Promise<AlphaInvoice | undefined> {
    const [invoice] = await db
      .select()
      .from(alphaInvoices)
      .where(eq(alphaInvoices.id, id))
      .limit(1);
    return invoice;
  }

  async getAlphaInvoiceByNumber(invoiceNumber: string): Promise<AlphaInvoice | undefined> {
    const [invoice] = await db
      .select()
      .from(alphaInvoices)
      .where(eq(alphaInvoices.invoiceNumber, invoiceNumber))
      .limit(1);
    return invoice;
  }

  async createAlphaInvoice(invoice: InsertAlphaInvoice): Promise<AlphaInvoice> {
    const [created] = await db
      .insert(alphaInvoices)
      .values(invoice)
      .returning();
    return created;
  }

  async updateAlphaInvoice(id: string, updates: Partial<InsertAlphaInvoice>): Promise<AlphaInvoice> {
    const [updated] = await db
      .update(alphaInvoices)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(alphaInvoices.id, id))
      .returning();
    return updated;
  }

  async deleteAlphaInvoice(id: string): Promise<void> {
    await db
      .delete(alphaInvoices)
      .where(eq(alphaInvoices.id, id));
  }

  async getAlphaInvoiceItems(invoiceId: string): Promise<AlphaInvoiceItem[]> {
    const items = await db
      .select()
      .from(alphaInvoiceItems)
      .where(eq(alphaInvoiceItems.invoiceId, invoiceId))
      .orderBy(alphaInvoiceItems.createdAt);
    return items;
  }

  async createAlphaInvoiceItem(item: InsertAlphaInvoiceItem): Promise<AlphaInvoiceItem> {
    const [created] = await db
      .insert(alphaInvoiceItems)
      .values(item)
      .returning();
    return created;
  }

  async createAlphaInvoiceItems(items: InsertAlphaInvoiceItem[]): Promise<AlphaInvoiceItem[]> {
    const created = await db
      .insert(alphaInvoiceItems)
      .values(items)
      .returning();
    return created;
  }

  async deleteAlphaInvoiceItem(id: string): Promise<void> {
    await db
      .delete(alphaInvoiceItems)
      .where(eq(alphaInvoiceItems.id, id));
  }

  async getProjectsReadyForInvoicing(): Promise<Array<{
    companyId: string;
    projectId: string;
    carbonFarmingProjectDbId: string;
    companyName: string;
    companyVat: string;
    companyCity: string;
    digitalFingerprint: string;
    kycCertificateNumber: string;
    conformityCertificateNumber: string;
    lineAmount: string;
  }>> {
    // Show all paid projects with certificate info for invoicing
    const results = await db.execute(sql`
      SELECT DISTINCT
        c.id as company_id,
        cf.id as carbon_farming_project_db_id,
        cf.project_id,
        c.company_name,
        COALESCE(c.partita_iva, '') as partita_iva,
        COALESCE(c.city, '') as city,
        COALESCE(u.digital_fingerprint_id, '') as digital_fingerprint,
        COALESCE(kyc.certificate_id, '') as kyc_cert_number,
        COALESCE(conf.certificate_id, '') as conformity_cert_number
      FROM companies c
      JOIN users u ON c.created_by = u.id
      JOIN carbon_farming_projects cf ON cf.company_id = c.id
      LEFT JOIN corporate_certificates kyc 
        ON kyc.company_id = c.id 
        AND kyc.type = 'KYC_ASSET_UNIFIED' 
        AND kyc.status = 'active'
      LEFT JOIN corporate_certificates conf 
        ON conf.company_id = c.id 
        AND conf.type = 'compliance' 
        AND conf.status = 'active'
      WHERE cf.payment_confirmed = true
        AND cf.id NOT IN (
          SELECT carbon_farming_project_id 
          FROM alpha_invoice_items 
          WHERE carbon_farming_project_id IS NOT NULL
        )
      ORDER BY c.company_name
    `);

    return results.rows.map((row: any) => ({
      companyId: row.company_id,
      projectId: row.project_id,
      carbonFarmingProjectDbId: row.carbon_farming_project_db_id,
      companyName: row.company_name,
      companyVat: row.partita_iva,
      companyCity: row.city,
      digitalFingerprint: row.digital_fingerprint,
      kycCertificateNumber: row.kyc_cert_number,
      conformityCertificateNumber: row.conformity_cert_number,
      lineAmount: '42.00',
    }));
  }

  async getAlphaInvoicesWithReminders(): Promise<Array<AlphaInvoice & {
    daysUntilDue: number;
    isOverdue: boolean;
    itemCount: number;
  }>> {
    const invoices = await db
      .select()
      .from(alphaInvoices)
      .where(
        or(
          eq(alphaInvoices.status, 'draft'),
          eq(alphaInvoices.status, 'sent')
        )
      )
      .orderBy(alphaInvoices.dueDate);

    const now = new Date();
    const result = [];

    for (const invoice of invoices) {
      const items = await this.getAlphaInvoiceItems(invoice.id);
      const dueDate = new Date(invoice.dueDate);
      const diffTime = dueDate.getTime() - now.getTime();
      const daysUntilDue = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      result.push({
        ...invoice,
        daysUntilDue,
        isOverdue: daysUntilDue < 0,
        itemCount: items.length,
      });
    }

    return result;
  }

  async markAlphaInvoiceAsSent(id: string): Promise<AlphaInvoice> {
    const [updated] = await db
      .update(alphaInvoices)
      .set({
        status: 'sent',
        sentAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(alphaInvoices.id, id))
      .returning();
    return updated;
  }

  async markAlphaInvoiceAsPaid(id: string): Promise<AlphaInvoice> {
    const [updated] = await db
      .update(alphaInvoices)
      .set({
        status: 'paid',
        paidAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(alphaInvoices.id, id))
      .returning();
    return updated;
  }
}

export const storage = new DatabaseStorage();
