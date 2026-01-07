import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import { db } from './db';
import { users } from '@shared/schema';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';

/**
 * Generate a new 2FA secret for a user
 */
export async function generate2FASecret(userId: string, userEmail: string) {
  // Generate secret
  const secret = speakeasy.generateSecret({
    name: `Fagri Digital (${userEmail})`,
    issuer: 'Fagri Digital',
    length: 32
  });

  // Generate backup codes (8 codes of 8 characters each)
  const backupCodes = Array.from({ length: 8 }, () => 
    crypto.randomBytes(4).toString('hex').toUpperCase()
  );

  // Save secret and backup codes to database (but don't enable 2FA yet)
  await db
    .update(users)
    .set({
      twoFactorSecret: secret.base32,
      twoFactorBackupCodes: JSON.stringify(backupCodes),
      twoFactorEnabled: false,
      twoFactorSetupCompleted: false
    })
    .where(eq(users.id, userId));

  // Generate QR code
  const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url!);

  return {
    secret: secret.base32,
    qrCode: qrCodeUrl,
    backupCodes,
    manualEntryKey: secret.base32
  };
}

/**
 * Verify a TOTP token
 */
export function verifyTOTP(token: string, secret: string): boolean {
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token,
    window: 2 // Allow 2 time steps in either direction (±60 seconds)
  });
}

/**
 * Enable 2FA for a user after successful verification
 */
export async function enable2FA(userId: string, token: string): Promise<boolean> {
  // Get user's secret
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId));

  if (!user || !user.twoFactorSecret) {
    throw new Error('2FA secret not found');
  }

  // Verify the token
  const isValid = verifyTOTP(token, user.twoFactorSecret);

  if (isValid) {
    // Enable 2FA
    await db
      .update(users)
      .set({
        twoFactorEnabled: true,
        twoFactorSetupCompleted: true,
        twoFactorLastUsed: new Date()
      })
      .where(eq(users.id, userId));
  }

  return isValid;
}

/**
 * Disable 2FA for a user
 */
export async function disable2FA(userId: string): Promise<void> {
  await db
    .update(users)
    .set({
      twoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorBackupCodes: null,
      twoFactorSetupCompleted: false,
      twoFactorLastUsed: null
    })
    .where(eq(users.id, userId));
}

/**
 * Verify 2FA token or backup code
 */
export async function verify2FA(userId: string, code: string): Promise<boolean> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId));

  if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
    return false;
  }

  // First try to verify as TOTP token
  if (verifyTOTP(code, user.twoFactorSecret)) {
    // Update last used timestamp
    await db
      .update(users)
      .set({
        twoFactorLastUsed: new Date()
      })
      .where(eq(users.id, userId));
    return true;
  }

  // If TOTP fails, check backup codes
  if (user.twoFactorBackupCodes) {
    const backupCodes = JSON.parse(user.twoFactorBackupCodes) as string[];
    const codeIndex = backupCodes.indexOf(code.toUpperCase());
    
    if (codeIndex !== -1) {
      // Remove used backup code
      backupCodes.splice(codeIndex, 1);
      
      await db
        .update(users)
        .set({
          twoFactorBackupCodes: JSON.stringify(backupCodes),
          twoFactorLastUsed: new Date()
        })
        .where(eq(users.id, userId));
      
      return true;
    }
  }

  return false;
}

/**
 * Check if user has 2FA enabled
 */
export async function check2FAStatus(userId: string): Promise<{
  enabled: boolean;
  setupCompleted: boolean;
}> {
  const [user] = await db
    .select({
      enabled: users.twoFactorEnabled,
      setupCompleted: users.twoFactorSetupCompleted
    })
    .from(users)
    .where(eq(users.id, userId));

  return {
    enabled: user?.enabled || false,
    setupCompleted: user?.setupCompleted || false
  };
}

/**
 * Generate new backup codes
 */
export async function regenerateBackupCodes(userId: string): Promise<string[]> {
  const backupCodes = Array.from({ length: 8 }, () => 
    crypto.randomBytes(4).toString('hex').toUpperCase()
  );

  await db
    .update(users)
    .set({
      twoFactorBackupCodes: JSON.stringify(backupCodes)
    })
    .where(eq(users.id, userId));

  return backupCodes;
}