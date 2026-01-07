/**
 * ISOLATED 2FA Routes for Certification Accounts
 * 
 * API Path: /api/cert/2fa/*
 * 
 * COMPLETELY SEPARATE from legacy /api/2fa/* endpoints.
 * These routes ONLY interact with certification_accounts table.
 * Zero impact on 98+ legacy users.
 */

import { Router } from 'express';
import { db } from './db';
import { certificationAccounts } from '@shared/schema';
import { eq } from 'drizzle-orm';
import {
  generateCert2FASecret,
  enableCert2FA,
  disableCert2FA,
  verifyCert2FA,
  checkCert2FAStatus,
  regenerateCertBackupCodes
} from './certificationTwoFactorAuth';

const router = Router();

const CERTIFICATION_ROLES = [
  'certification_director',
  'certification_manager', 
  'certification_inspector'
];

function isCertificationRole(role: string): boolean {
  return CERTIFICATION_ROLES.includes(role);
}

async function getCertificationAccountByEmail(email: string) {
  const [account] = await db
    .select()
    .from(certificationAccounts)
    .where(eq(certificationAccounts.email, email.toLowerCase()));
  return account;
}

router.get('/status', async (req: any, res) => {
  try {
    const sessionUser = req.session?.user;
    if (!sessionUser) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!isCertificationRole(sessionUser.role)) {
      return res.status(403).json({ message: "Not a certification account" });
    }

    const account = await getCertificationAccountByEmail(sessionUser.email);
    if (!account) {
      return res.status(404).json({ message: "Certification account not found" });
    }

    const status = await checkCert2FAStatus(account.id);
    res.json(status);
  } catch (error) {
    console.error("Error checking cert 2FA status:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post('/setup', async (req: any, res) => {
  try {
    const sessionUser = req.session?.user;
    if (!sessionUser) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!isCertificationRole(sessionUser.role)) {
      return res.status(403).json({ message: "Not a certification account" });
    }

    const account = await getCertificationAccountByEmail(sessionUser.email);
    if (!account) {
      return res.status(404).json({ message: "Certification account not found" });
    }

    const setup = await generateCert2FASecret(account.id, sessionUser.email);
    res.json(setup);
  } catch (error) {
    console.error("Error setting up cert 2FA:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post('/enable', async (req: any, res) => {
  try {
    const sessionUser = req.session?.user;
    if (!sessionUser) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!isCertificationRole(sessionUser.role)) {
      return res.status(403).json({ message: "Not a certification account" });
    }

    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ message: "Token required" });
    }

    const account = await getCertificationAccountByEmail(sessionUser.email);
    if (!account) {
      return res.status(404).json({ message: "Certification account not found" });
    }

    const success = await enableCert2FA(account.id, token);
    if (success) {
      res.json({ message: "2FA enabled successfully" });
    } else {
      res.status(400).json({ message: "Invalid token" });
    }
  } catch (error) {
    console.error("Error enabling cert 2FA:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post('/disable', async (req: any, res) => {
  try {
    const sessionUser = req.session?.user;
    if (!sessionUser) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!isCertificationRole(sessionUser.role)) {
      return res.status(403).json({ message: "Not a certification account" });
    }

    const { password, token } = req.body;
    if (!password) {
      return res.status(400).json({ message: "Password required" });
    }

    const account = await getCertificationAccountByEmail(sessionUser.email);
    if (!account) {
      return res.status(404).json({ message: "Certification account not found" });
    }

    const bcrypt = await import('bcrypt');
    const isValidPassword = await bcrypt.compare(password, account.passwordHash);
    if (!isValidPassword) {
      return res.status(401).json({ message: "Invalid password" });
    }

    if (account.twoFactorEnabled && token) {
      const isValidToken = await verifyCert2FA(account.id, token);
      if (!isValidToken) {
        return res.status(400).json({ message: "Invalid 2FA token" });
      }
    }

    await disableCert2FA(account.id);
    res.json({ message: "2FA disabled successfully" });
  } catch (error) {
    console.error("Error disabling cert 2FA:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post('/verify', async (req: any, res) => {
  try {
    const sessionUser = req.session?.user;
    if (!sessionUser) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!isCertificationRole(sessionUser.role)) {
      return res.status(403).json({ message: "Not a certification account" });
    }

    const { code } = req.body;
    if (!code) {
      return res.status(400).json({ message: "Code required" });
    }

    const account = await getCertificationAccountByEmail(sessionUser.email);
    if (!account) {
      return res.status(404).json({ message: "Certification account not found" });
    }

    const isValid = await verifyCert2FA(account.id, code);
    res.json({ valid: isValid });
  } catch (error) {
    console.error("Error verifying cert 2FA:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post('/regenerate-backup', async (req: any, res) => {
  try {
    const sessionUser = req.session?.user;
    if (!sessionUser) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!isCertificationRole(sessionUser.role)) {
      return res.status(403).json({ message: "Not a certification account" });
    }

    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ message: "Password required" });
    }

    const account = await getCertificationAccountByEmail(sessionUser.email);
    if (!account) {
      return res.status(404).json({ message: "Certification account not found" });
    }

    const bcrypt = await import('bcrypt');
    const isValidPassword = await bcrypt.compare(password, account.passwordHash);
    if (!isValidPassword) {
      return res.status(401).json({ message: "Invalid password" });
    }

    const backupCodes = await regenerateCertBackupCodes(account.id);
    res.json({ backupCodes });
  } catch (error) {
    console.error("Error regenerating cert backup codes:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
