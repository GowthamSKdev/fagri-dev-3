import { nanoid } from "nanoid";
import * as speakeasy from "speakeasy";
import * as QRCode from "qrcode";

/**
 * Digital Fingerprint Generator for Legal Representatives
 * Format: REP-DF-YYYY-MM-XXXXXXXX
 * Each representative gets unique fingerprint that changes on replacement
 */
export function generateRepresentativeDigitalFingerprint(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  
  // Generate 8-character random suffix
  const randomSuffix = nanoid(8).toUpperCase();
  
  return `REP-DF-${year}-${month}-${randomSuffix}`;
}

/**
 * Generate TOTP Secret for Google Authenticator
 * Returns base32 encoded secret for 2FA setup
 */
export function generateTOTPSecret() {
  return speakeasy.generateSecret({
    name: 'Fagri Digital CO2 Platform',
    length: 32,
  });
}

/**
 * Generate QR Code for Google Authenticator Setup
 * @param secret - The base32 encoded TOTP secret
 * @param accountName - Representative name for display
 * @param issuer - Company name or "Fagri Digital"
 */
export async function generateTOTPQRCode(
  secret: string, 
  accountName: string, 
  issuer: string = "Fagri Digital"
): Promise<string> {
  const otpauthURL = speakeasy.otpauthURL({
    secret,
    label: `${issuer}:${accountName}`,
    issuer,
    algorithm: 'sha1',
    period: 30,
    digits: 6,
  });
  
  // Generate QR code as data URL
  return await QRCode.toDataURL(otpauthURL);
}

/**
 * Verify TOTP Token from Google Authenticator
 * @param token - 6-digit code from authenticator app
 * @param secret - Base32 encoded secret from database
 * @param window - Time window tolerance (default 2 = ±1 minute)
 */
export function verifyTOTPToken(
  token: string, 
  secret: string, 
  window: number = 2
): boolean {
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token,
    window,
  });
}

/**
 * Generate Backup Recovery Codes
 * Returns array of 8 single-use backup codes
 */
export function generateBackupCodes(): string[] {
  const codes: string[] = [];
  for (let i = 0; i < 8; i++) {
    const code = nanoid(8).toUpperCase();
    // Format as XXXX-XXXX for better readability
    const formatted = `${code.slice(0, 4)}-${code.slice(4, 8)}`;
    codes.push(formatted);
  }
  return codes;
}

/**
 * Representative Status Management
 * Ensures only one active representative per company
 */
export interface RepresentativeStatus {
  canActivate: boolean;
  message: string;
  conflictingRepId?: string;
}

export function validateRepresentativeActivation(
  companyId: string,
  currentRepId: string,
  existingActiveRep?: { id: string; firstName: string; lastName: string }
): RepresentativeStatus {
  if (!existingActiveRep) {
    return {
      canActivate: true,
      message: "Ready for activation"
    };
  }
  
  if (existingActiveRep.id === currentRepId) {
    return {
      canActivate: true,
      message: "Already active"
    };
  }
  
  return {
    canActivate: false,
    message: `Another representative is active: ${existingActiveRep.firstName} ${existingActiveRep.lastName}`,
    conflictingRepId: existingActiveRep.id
  };
}

/**
 * Security: Representative Account Lockout
 * Implements progressive delays for failed login attempts
 */
export function calculateLockoutPeriod(loginAttempts: number): number {
  if (loginAttempts <= 3) return 0; // No lockout
  if (loginAttempts <= 5) return 5 * 60 * 1000; // 5 minutes
  if (loginAttempts <= 7) return 15 * 60 * 1000; // 15 minutes
  return 60 * 60 * 1000; // 1 hour
}

/**
 * Check if representative account is currently locked
 */
export function isAccountLocked(
  loginAttempts: number, 
  lockedUntil: Date | null
): boolean {
  if (!lockedUntil) return false;
  if (loginAttempts <= 3) return false;
  
  return new Date() < lockedUntil;
}

/**
 * Representative Change Workflow Types
 */
export interface RepresentativeChangeRequest {
  companyId: string;
  newRepresentativeData: {
    firstName: string;
    lastName: string;
    codiceFiscale: string;
    email: string;
    phoneNumber: string;
    birthDate?: string;
    birthPlace?: string;
    birthProvince?: string;
    nationality?: string;
    appointmentDate: string;
    appointmentDocument?: string;
  };
  deactivationReason: 'replaced' | 'resigned' | 'terminated';
  createdBy: string;
}

export interface RepresentativeChangeResult {
  success: boolean;
  oldRepresentative?: {
    id: string;
    digitalFingerprint: string;
    deactivatedAt: Date;
  };
  newRepresentative?: {
    id: string;
    digitalFingerprint: string;
    totpSecret: string;
    qrCode: string;
    backupCodes: string[];
  };
  error?: string;
}