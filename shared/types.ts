import {
  users,
  companies,
  companyAssets,
  projects,
  projectActivities,
  employeeInvitations,
  employeeAccounts,
  activityLogs,
  tasks,
  taskComments,
  corporateCertificates,
  contracts,
  mitigationAssessments,
  digitalContracts,
  contractTemplates,
  projectContracts,
  userTwoFactorAuth,
  contractPages,
  carbonFarmingProjects,
  carbonFarmingParcels,
  carbonFarmingParcelDetails,
  projectAnnualData,
  co2AbsorptionRates,
  carbonFarmingCultivationPlan,
  carbonFarmingParcelGroups,
  projectDocuments,
  paymentReceipts,
  italianMunicipalities,
  geoLocationCache,
  renewableEnergyProjects,
  // Communications System
  communicationThreads,
  threadParticipants,
  messages,
  messageAttachments,
  messageRecipients,
  messageReactions,
  notifications,
  communicationAuditLogs,
} from "./schema";

// Import employeeActivities from activitySchema  
import {
  employeeActivities,
} from "./activitySchema";

// ============================================
// TYPESCRIPT TYPES ONLY - NO INSERT SCHEMAS
// ============================================
// Per architect guidance: All insert schemas are in shared/schema.ts
// This file only provides TypeScript type definitions

// ============================================
// CUSTOM TYPES
// ============================================

// Import session management types
export type ImportSession = {
  id: string;
  userId: string;
  status: 'uploading' | 'parsing' | 'grouping' | 'calculating' | 'completed' | 'failed';
  cuaa?: string;
  denominazione?: string; 
  totalRows: number;
  headerRow: number;
  uploadedFileName?: string;
  uploadedFileSize?: number;
  createdAt: Date;
  updatedAt: Date;
  parsedAt?: string;
  groupedAt?: string;
  co2CalculatedAt?: string;
  completedAt?: string;
  errorAt?: string;
};

// ============================================
// INFERRED TYPESCRIPT TYPES (from database schema)
// ============================================

// Users
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// Companies
export type Company = typeof companies.$inferSelect;
export type CompanyAsset = typeof companyAssets.$inferSelect;

// Projects
export type Project = typeof projects.$inferSelect;
export type ProjectActivity = typeof projectActivities.$inferSelect;

// Tasks
export type Task = typeof tasks.$inferSelect;
export type TaskComment = typeof taskComments.$inferSelect;

// Employees
export type EmployeeAccount = typeof employeeAccounts.$inferSelect;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type EmployeeActivity = typeof employeeActivities.$inferSelect;
export type EmployeeInvitation = typeof employeeInvitations.$inferSelect;

// Contracts
export type Contract = typeof contracts.$inferSelect;
export type CorporateCertificate = typeof corporateCertificates.$inferSelect;
export type MitigationAssessment = typeof mitigationAssessments.$inferSelect;

// Digital Contracts
export type DigitalContract = typeof digitalContracts.$inferSelect;
export type ContractTemplate = typeof contractTemplates.$inferSelect;
export type ProjectContract = typeof projectContracts.$inferSelect;

// Two Factor Auth
export type UserTwoFactorAuth = typeof userTwoFactorAuth.$inferSelect;

// Contract Pages
export type ContractPage = typeof contractPages.$inferSelect;

// Carbon Farming
export type CarbonFarmingProject = typeof carbonFarmingProjects.$inferSelect;
export type CarbonFarmingParcelDetails = typeof carbonFarmingParcelDetails.$inferSelect;
export type CarbonFarmingParcel = typeof carbonFarmingParcels.$inferSelect;
export type ProjectAnnualData = typeof projectAnnualData.$inferSelect;

// CO2 and Cultivation
export type Co2AbsorptionRate = typeof co2AbsorptionRates.$inferSelect;
export type CarbonFarmingCultivationPlan = typeof carbonFarmingCultivationPlan.$inferSelect;
export type CarbonFarmingParcelGroup = typeof carbonFarmingParcelGroups.$inferSelect;

// Documents and Receipts
export type ProjectDocument = typeof projectDocuments.$inferSelect;
export type PaymentReceipt = typeof paymentReceipts.$inferSelect;

// Geo and Municipalities
export type ItalianMunicipality = typeof italianMunicipalities.$inferSelect;
export type GeoLocationCache = typeof geoLocationCache.$inferSelect;

// Renewable Energy Projects
export type RenewableEnergyProject = typeof renewableEnergyProjects.$inferSelect;

// ============================================
// COMMUNICATIONS SYSTEM TYPES
// ============================================

export type CommunicationThread = typeof communicationThreads.$inferSelect;
export type ThreadParticipant = typeof threadParticipants.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type MessageAttachment = typeof messageAttachments.$inferSelect;
export type MessageRecipient = typeof messageRecipients.$inferSelect;
export type MessageReaction = typeof messageReactions.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type CommunicationAuditLog = typeof communicationAuditLogs.$inferSelect;