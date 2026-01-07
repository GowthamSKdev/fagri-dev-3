/**
 * ISOLATED Two-Factor Authentication for Certification Accounts
 * 
 * COMPLETELY SEPARATE from the legacy users table 2FA system.
 * This module ONLY touches the certification_accounts table.
 * 
 * Zero interaction with legacy users - guaranteed isolation.
 */

import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import { db } from './db';
import { certificationAccounts } from '@shared/schema';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';

/**
 * Generate a new 2FA secret for a certification account
 * ONLY touches certification_accounts table
 */
export async function generateCert2FASecret(accountId: string, accountEmail: string) {
  const secret = speakeasy.generateSecret({
    name: `Fagri Certification (${accountEmail})`,
    issuer: 'Fagri Digital Certification',
    length: 32
  });

  const backupCodes = Array.from({ length: 8 }, () => 
    crypto.randomBytes(4).toString('hex').toUpperCase()
  );

  await db
    .update(certificationAccounts)
    .set({
      twoFactorSecret: secret.base32,
      twoFactorBackupCodes: JSON.stringify(backupCodes),
      twoFactorEnabled: false,
      twoFactorSetupCompleted: false
    })
    .where(eq(certificationAccounts.id, accountId));

  const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url!);

  return {
    secret: secret.base32,
    qrCode: qrCodeUrl,
    backupCodes,
    manualEntryKey: secret.base32
  };
}

/**
 * Verify TOTP token (shared utility - no database access)
 */
function verifyTOTP(token: string, secret: string): boolean {
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token,
    window: 2
  });
}

/**
 * Enable 2FA for a certification account after verification
 * ONLY touches certification_accounts table
 */
export async function enableCert2FA(accountId: string, token: string): Promise<boolean> {
  const [account] = await db
    .select()
    .from(certificationAccounts)
    .where(eq(certificationAccounts.id, accountId));

  if (!account || !account.twoFactorSecret) {
    throw new Error('2FA secret not found');
  }

  const isValid = verifyTOTP(token, account.twoFactorSecret);

  if (isValid) {
    await db
      .update(certificationAccounts)
      .set({
        twoFactorEnabled: true,
        twoFactorSetupCompleted: true,
        twoFactorLastUsed: new Date()
      })
      .where(eq(certificationAccounts.id, accountId));
  }

  return isValid;
}

/**
 * Disable 2FA for a certification account
 * ONLY touches certification_accounts table
 */
export async function disableCert2FA(accountId: string): Promise<void> {
  await db
    .update(certificationAccounts)
    .set({
      twoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorBackupCodes: null,
      twoFactorSetupCompleted: false,
      twoFactorLastUsed: null
    })
    .where(eq(certificationAccounts.id, accountId));
}

/**
 * Verify 2FA token or backup code for certification account
 * ONLY touches certification_accounts table
 */
export async function verifyCert2FA(accountId: string, code: string): Promise<boolean> {
  const [account] = await db
    .select()
    .from(certificationAccounts)
    .where(eq(certificationAccounts.id, accountId));

  if (!account || !account.twoFactorEnabled || !account.twoFactorSecret) {
    return false;
  }

  if (verifyTOTP(code, account.twoFactorSecret)) {
    await db
      .update(certificationAccounts)
      .set({ twoFactorLastUsed: new Date() })
      .where(eq(certificationAccounts.id, accountId));
    return true;
  }

  if (account.twoFactorBackupCodes) {
    const backupCodes = JSON.parse(account.twoFactorBackupCodes) as string[];
    const codeIndex = backupCodes.indexOf(code.toUpperCase());
    
    if (codeIndex !== -1) {
      backupCodes.splice(codeIndex, 1);
      
      await db
        .update(certificationAccounts)
        .set({
          twoFactorBackupCodes: JSON.stringify(backupCodes),
          twoFactorLastUsed: new Date()
        })
        .where(eq(certificationAccounts.id, accountId));
      
      return true;
    }
  }

  return false;
}

/**
 * Check 2FA status for certification account
 * ONLY touches certification_accounts table
 */
export async function checkCert2FAStatus(accountId: string): Promise<{
  enabled: boolean;
  setupCompleted: boolean;
}> {
  const [account] = await db
    .select({
      enabled: certificationAccounts.twoFactorEnabled,
      setupCompleted: certificationAccounts.twoFactorSetupCompleted
    })
    .from(certificationAccounts)
    .where(eq(certificationAccounts.id, accountId));

  return {
    enabled: account?.enabled || false,
    setupCompleted: account?.setupCompleted || false
  };
}

/**
 * Regenerate backup codes for certification account
 * ONLY touches certification_accounts table
 */
export async function regenerateCertBackupCodes(accountId: string): Promise<string[]> {
  const backupCodes = Array.from({ length: 8 }, () => 
    crypto.randomBytes(4).toString('hex').toUpperCase()
  );

  await db
    .update(certificationAccounts)
    .set({ twoFactorBackupCodes: JSON.stringify(backupCodes) })
    .where(eq(certificationAccounts.id, accountId));

  return backupCodes;
}
