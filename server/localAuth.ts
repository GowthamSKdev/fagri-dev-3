import bcrypt from 'bcrypt';
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import connectPg from "connect-pg-simple";
import { storage } from "./storage";
import type { User } from "@shared/schema";
import { check2FAStatus, verify2FA } from "./twoFactorAuth";
import { normalizeEmail } from "./emailUtils";
import { logActivity } from "./activityLogger";
import { db } from "./db";
import { certificationAccounts } from "@shared/schema";
import { eq } from "drizzle-orm";

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
    // 🔧 ROBUSTNESS: Add error handling and logging
    errorLog: (err) => console.error('🚨 SESSION STORE ERROR:', err),
    disableTouch: false, // Enable session touching for better cleanup
  });
  
  // 🔒 PRODUCTION-READY: Auto-detect secure cookie settings
  const isProduction = process.env.NODE_ENV === 'production';
  const useSecureCookies = isProduction || process.env.USE_SECURE_COOKIES === 'true';
  
  if (useSecureCookies) {
    console.log('🔒 SECURITY: Using secure cookies (HTTPS required)');
  } else {
    console.log('⚠️ SECURITY: Using non-secure cookies (HTTP only - development mode)');
  }
  
  return session({
    secret: process.env.SESSION_SECRET || 'fallback-secret-for-development',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: useSecureCookies, // Auto-detect: true for production/HTTPS, false for development/HTTP
      sameSite: useSecureCookies ? 'strict' : 'lax', // CSRF protection
      maxAge: sessionTtl,
    },
  });
}

export async function setupAuth(app: Express) {
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  // Local strategy for email/password authentication
  passport.use(new LocalStrategy({
    usernameField: 'email',
    passwordField: 'password'
  }, async (email: string, password: string, done) => {
    try {
      // SECURITY: Normalize email for case-insensitive authentication
      const normalizedEmail = normalizeEmail(email);
      const user = await storage.getUserByEmail(normalizedEmail);
      
      if (!user) {
        return done(null, false, { message: 'User not found' });
      }

      if (!user.isActive) {
        return done(null, false, { message: 'Account not activated' });
      }

      // HOTFIX: Trim password hash to handle DB padding issues (Passport LocalStrategy)
      const dbHash = (user.passwordHash || '').trim();
      const isValidPassword = await bcrypt.compare(password, dbHash);
      
      if (!isValidPassword) {
        return done(null, false, { message: 'Invalid password' });
      }
      return done(null, user);
    } catch (error) {
      return done(error);
    }
  }));

  passport.serializeUser((user: Express.User, done) => {
    done(null, (user as User).id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      // First check users table
      let user = await storage.getUser(id);
      
      // If not found, check certification_accounts
      if (!user) {
        const [certAccount] = await db
          .select()
          .from(certificationAccounts)
          .where(eq(certificationAccounts.id, id));
        
        if (certAccount) {
          user = {
            id: certAccount.id,
            email: certAccount.email,
            firstName: certAccount.firstName,
            lastName: certAccount.lastName,
            passwordHash: certAccount.passwordHash,
            role: certAccount.role,
            isActive: certAccount.isActive,
            digitalFingerprintId: certAccount.digitalFingerprintId,
            profileImageUrl: certAccount.profileImageUrl,
            activationCode: null,
            lastLoginAt: certAccount.lastLoginAt,
            createdAt: certAccount.createdAt
          } as User;
        }
      }
      
      done(null, user);
    } catch (error) {
      done(error);
    }
  });

  // Login route - FRONTEND USES /api/auth/login 
  app.post("/api/auth/login", async (req, res, next) => {
    const { email, password, twoFactorCode } = req.body;
    
    try {
      // Step 1: Verify email and password (normalize email for security)
      const normalizedEmail = normalizeEmail(email);
      
      // First check users table, then certification_accounts
      let user = await storage.getUserByEmail(normalizedEmail);
      let userOrigin: 'users' | 'certification_accounts' = 'users';
      
      // If not found in users, check certification_accounts
      if (!user) {
        const [certAccount] = await db
          .select()
          .from(certificationAccounts)
          .where(eq(certificationAccounts.email, normalizedEmail));
        
        if (certAccount) {
          // Map certification account to user-like structure
          user = {
            id: certAccount.id,
            email: certAccount.email,
            firstName: certAccount.firstName,
            lastName: certAccount.lastName,
            passwordHash: certAccount.passwordHash,
            role: certAccount.role,
            isActive: certAccount.isActive,
            digitalFingerprintId: certAccount.digitalFingerprintId,
            profileImageUrl: certAccount.profileImageUrl,
            activationCode: null,
            lastLoginAt: certAccount.lastLoginAt,
            createdAt: certAccount.createdAt
          } as User;
          userOrigin = 'certification_accounts';
        }
      }
      
      if (!user) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }
      
      if (!user.isActive) {
        return res.status(401).json({ message: 'Account not activated' });
      }
      
      // HOTFIX: Trim password hash to handle DB padding issues
      const dbHash = (user.passwordHash || '').trim();
      
      // Log hash issues for debugging
      if (dbHash.length !== 60) {
        console.error(`🚨 PASSWORD HASH LENGTH ERROR: Expected 60, got ${dbHash.length} for user ${email}`);
      }
      
      const isValidPassword = await bcrypt.compare(password, dbHash);
      
      if (!isValidPassword) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }
      
      // Step 2: Check if 2FA is enabled
      const twoFAStatus = await check2FAStatus(user.id);
      
      if (twoFAStatus.enabled) {
        // 2FA is enabled - require code
        if (!twoFactorCode) {
          // No 2FA code provided - tell frontend to ask for it
          return res.status(200).json({ 
            requires2FA: true, 
            message: 'Please enter your 2FA code' 
          });
        }
        
        // Verify 2FA code
        const isValid2FA = await verify2FA(user.id, twoFactorCode);
        
        if (!isValid2FA) {
          return res.status(401).json({ 
            message: 'Invalid 2FA code',
            requires2FA: true 
          });
        }
      }
      
      // Step 3: Complete login (either no 2FA or 2FA verified)
      req.logIn(user, async (err) => {
        if (err) {
          return res.status(500).json({ message: 'Login error' });
        }
        
        // Update last login timestamp based on origin
        if (userOrigin === 'certification_accounts') {
          await db.update(certificationAccounts)
            .set({ lastLoginAt: new Date() })
            .where(eq(certificationAccounts.id, user.id));
        } else {
          await storage.updateLastLogin(user.id);
        }
        
        // Log login activity for audit trail
        await logActivity(
          user.email, // Pass email as userId for activity logging
          user.digitalFingerprintId || user.id,
          {
            action: 'login_success',
            entityType: 'user',
            entityId: user.id,
            description: `User ${user.email} logged in successfully`,
            metadata: {
              twoFactorUsed: twoFAStatus.enabled,
              role: user.role,
              userId: user.id,
              origin: userOrigin
            }
          },
          req
        );
        
        // CRITICAL: Store complete user data in session for legal witness signatures
        (req as any).session.user = {
          id: user.id,
          email: user.email,
          role: user.role,
          firstName: user.firstName,
          lastName: user.lastName,
          digitalFingerprintId: user.digitalFingerprintId || '',
          profileImageUrl: user.profileImageUrl || '',
          origin: userOrigin
        };
        
        return res.json({ 
          success: true, 
          role: user.role, 
          email: user.email,
          twoFAVerified: twoFAStatus.enabled 
        });
      });
    } catch (error) {
      console.error('Login error:', error);
      return res.status(500).json({ message: 'Authentication error' });
    }
  });

  // Logout route
  // Note: Logout handled by session-based auth in routes.ts

  // Account activation route
  app.post("/api/activate", async (req, res) => {
    try {
      const { email, activationCode, password } = req.body;
      
      // SECURITY: Normalize email for case-insensitive activation
      const normalizedEmail = normalizeEmail(email);
      const user = await storage.getUserByEmail(normalizedEmail);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      if (user.isActive) {
        return res.status(400).json({ message: 'Account already activated' });
      }

      if (user.activationCode !== activationCode) {
        return res.status(400).json({ message: 'Invalid activation code' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      await storage.activateUser(user.id, passwordHash);
      
      res.json({ message: 'Account activated successfully' });
    } catch (error) {
      console.error('Activation error:', error);
      res.status(500).json({ message: 'Activation failed' });
    }
  });
}

export const isAuthenticated: RequestHandler = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: "Unauthorized" });
};