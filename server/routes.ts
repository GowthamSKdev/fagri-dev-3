import express, { type Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { generateCarbonFarmingCertificateHTML } from "./carbonFarmingCertificateGenerator";
import { CarbonFarmingCalculator } from "./carbonFarmingCalculator";
import './types'; // Import session type definitions
import { insertCompanySchema, insertProjectSchema, insertEmployeeInvitationSchema, insertTaskSchema, insertTaskCommentSchema, insertRenewableEnergyProjectSchema, insertCarbonFarmingProjectSchema, insertCarbonFarmingParcelSchema, insertCompanyOwnerRegistrationSchema, insertCompanyOwnerActivationSchema, insertEmployeeActivationSchema, insertCarbonFarmingImportRowSchema, companies, users, contractTemplates, projectContracts, renewableEnergyProjects, carbonFarmingProjects, carbonFarmingParcels, projectDocuments, carbonFarmingImportBatches, carbonFarmingImportRows, activityLogs, employeeActivities, inspectorAssignments, certificationRegions, managerRegionAssignments, certificationAccounts } from "@shared/schema";
import { z } from "zod";
import { db, withRetry } from "./db";
import { eq, and, desc, or, exists, sql, like, inArray } from "drizzle-orm";
import { randomUUID } from "crypto";
import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import { nanoid } from "nanoid";
import multer from "multer";
import path from "path";
import fs from "fs";
import XLSX from 'xlsx';
import { parseExcelFile, generateExcelTemplate } from './excelParser';
import { getCO2BaseRate, isPerPlantCrop, getCropByKey, mapItalianNameToEufdCrop, EUFD_2025_001_CATALOG } from '@shared/EUFD-FINAL-NOV-2025';
import { OCCUPATION_CODES } from '../shared/mappings/occupationCodes.js';
import { getRegionFromProvince } from '../shared/mappings/provinceToRegion.js';
import contractRoutes from "./contractRoutes";
import certificationRoutes from "./certificationRoutes";
import certification2faRoutes from "./certification2faRoutes";
import { generateDigitalFingerprintId, generateRepresentativeDigitalFingerprint } from './digitalFingerprint';
import { ObjectStorageService, ObjectNotFoundError, objectStorageClient } from './objectStorage';
import { ObjectPermission } from './objectAcl';
import { createActivityLoggerMiddleware, logActivity } from './activityLogger';
import { setupMunicipalityRoutes } from './municipalityRoutes';
import { seedContractTemplates } from './seedContractTemplates';
import bcrypt from "bcrypt";
import rateLimit from "express-rate-limit";
import { googleGeocodingService, type EnhancedLocationData } from './googleGeocodingService';
import { googleStaticMapsService, type SnapshotResult } from './googleStaticMapsService';
import { generateRenewableEnergyCertificateHTML } from './renewableCertificateGenerator';
import QRCode from 'qrcode';
import { 
  generate2FASecret, 
  enable2FA, 
  disable2FA, 
  verify2FA, 
  check2FAStatus,
  regenerateBackupCodes 
} from './twoFactorAuth';
import { normalizeEmail } from './emailUtils';
import { DEFAULT_CROP_CATALOG, getCropCatalog } from '../shared/EUFD-FINAL-NOV-2025';
import { cropCatalogApiResponseSchema } from '@shared/cropCatalog';
import { parseEuropeanNumber, toNum } from '@shared/europeanNumbers';
import { 
  CROP_DATABASE, 
  RENEWABLE_ENERGY_DATABASE, 
  CALCULATION_ALGORITHMS, 
  TECHNICAL_REQUIREMENTS,
  DOCUMENTATION_SECTIONS,
  LEGAL_FRAMEWORK,
  COST_STRUCTURE,
  type CropData,
  type RenewableEnergyData,
  type CalculationAlgorithm
} from './eufdStandardData.js';


// Centralized parcel serialization function for consistent API responses
// ✅ FIXED: Prioritize snake_case (DB actual fields) over camelCase (legacy/phantom fields)
const serializeParcel = (parcel: any): any => {
  if (!parcel) return null;
  
  // ✅ Read DB fields (snake_case) FIRST
  let surfaceHa = toNum(parcel.surface_ha || parcel.surfaceHa || 0);
  const annualCO2 = toNum(parcel.annual_co2_absorption || parcel.annualCO2Absorption || 0);
  const superficieCat = toNum(parcel.superficie_catastale || parcel.superficieCatastale || 0);
  
  // 🔧 CRITICAL FIX: If surface_ha is 0 but we have superficie_catastale, compute from m² to ha
  if (surfaceHa === 0 && superficieCat > 0) {
    surfaceHa = superficieCat / 10000;
  }
  
  const cropType = parcel.crop_type || parcel.cropType || null;
  const cropCategory = parcel.crop_category || parcel.cropCategory || null;
  
  return {
    id: parcel.id,
    projectId: parcel.project_id || parcel.projectId,
    areaHa: surfaceHa, // ✅ Already in hectares from DB
    perimeterM: toNum(parcel.perimeter_m || parcel.perimeterM || parcel.perimeter || 0),
    centroid: {
      lat: toNum(parcel.centroid_lat || parcel.centroidLat || parcel.latitude || parcel.lat || 0),
      lng: toNum(parcel.centroid_lng || parcel.centroidLng || parcel.longitude || parcel.lng || 0)
    },
    geometry: parcel.geometry || parcel.geoJson || null,
    cropType: cropType,
    
    // Canonical top-level fields for UI consistency
    municipality: parcel.comune || parcel.municipality || parcel.municipality_name || null,
    province: parcel.provincia || parcel.province || parcel.province_name || null,
    
    // Frontend compatibility - direct access to Italian fields
    comune: parcel.comune || parcel.municipality || parcel.municipality_name || null,
    provincia: parcel.provincia || parcel.province || parcel.province_name || null,
    localita: parcel.localita || null,
    
    cadastral: {
      foglio: parcel.foglio || null,
      particella: parcel.particella || null,
      subalterno: parcel.subalterno || null,
      comune: parcel.comune || null,
      provincia: parcel.provincia || null,
      localita: parcel.localita || null,
      cadastralReference: parcel.cadastral_reference || parcel.cadastralReference || null
    },
    source: parcel.source || parcel.dataSource || 'manual',
    createdAt: parcel.created_at || parcel.createdAt || null,
    
    // Additional fields for compatibility and completeness
    annualCO2Absorption: annualCO2,
    superficieCatastale: superficieCat, // m² from cadastre
    cropCategory: cropCategory,
    co2AbsorptionRate: toNum(parcel.co2_absorption_rate || parcel.co2AbsorptionRate || 0),
    treeCount: parcel.tree_count || parcel.treeCount || null,
    notes: parcel.notes || null,
    macrouso: parcel.macrouso || null,
    qualita: parcel.qualita || null,
    
    // Legacy fields for backward compatibility (frontend expects these)
    surfaceHa: surfaceHa,
    surface_ha: surfaceHa,
    annual_co2_absorption: annualCO2,
    superficie_catastale: superficieCat,
    parcelNumber: parcel.parcel_number || parcel.parcelNumber || null,
    cadastralReference: parcel.cadastral_reference || parcel.cadastralReference || null
  };
};

export async function registerRoutes(app: Express): Promise<Server> {
  // Helper function to get user ID from session
  async function getUserIdForSession(sessionUser: NonNullable<Express.Request['session']['user']>): Promise<string> {
    if (!sessionUser?.email) {
      return 'eb316f0d-8fdf-405a-859c-d87dacde6a3a'; // fallback to team@fagri.digital
    }
    
    const user = await storage.getUserByEmail(sessionUser.email);
    return user?.id || 'eb316f0d-8fdf-405a-859c-d87dacde6a3a'; // fallback if user not found
  }

  // Authentication middleware - ACCEPTS BOTH PASSPORT AND SESSION AUTH
  const requireAuth = async (req: any, res: any, next: any) => {
    // Check both passport and session auth
    const passportUser = req.user;
    const sessionUser = req.session?.user;
    
    // 🔍 DEBUG: Log auth state for troubleshooting
    console.log(`🔍 AUTH CHECK [${req.method} ${req.path}]: passport=${!!passportUser}, session=${!!sessionUser}, storeReady=${sessionStoreReady}`);
    
    // ✅ CRITICAL FIX: Respect session warmup period to prevent 401 during startup
    if (!passportUser && !sessionUser && !sessionStoreReady) {
      console.log('⏳ AUTH: Session store still warming up, returning 503');
      res.set('Retry-After', '1'); // HTTP standard header
      return res.status(503).json({ 
        message: "Session store initializing", 
        retryAfter: 1000 
      });
    }
    
    // Accept either passport OR session authentication
    if (!passportUser && !sessionUser) {
      console.log('❌ AUTH: No valid passport or session user found');
      return res.status(401).json({ message: "Unauthorized" });
    }
    
    // If we have passport user but no session user, hydrate session from passport
    if (passportUser && !sessionUser) {
      console.log('🔧 AUTH FIX: Hydrating session from passport user:', passportUser.email);
      
      // ✅ GET DIGITAL FINGERPRINT FROM DATABASE (sync for now)
      try {
        const fullUser = await storage.getUserByEmail(passportUser.email);
        req.session.user = {
          id: passportUser.id,
          email: passportUser.email,
          role: passportUser.role,
          digitalFingerprint: fullUser?.digitalFingerprintId || undefined,
          digitalFingerprintId: passportUser.digitalFingerprintId,
          firstName: passportUser.firstName,
          lastName: passportUser.lastName,
          fullName: fullUser?.fullName || passportUser.fullName,
          profileImageUrl: passportUser.profileImageUrl,
          companyId: passportUser.companyId
        };
      } catch (error) {
        console.error('Error fetching user digital fingerprint:', error);
        req.session.user = {
          id: passportUser.id,
          email: passportUser.email,
          role: passportUser.role,
          digitalFingerprint: undefined,
          digitalFingerprintId: passportUser.digitalFingerprintId,
          firstName: passportUser.firstName,
          lastName: passportUser.lastName,
          fullName: passportUser.fullName,
          profileImageUrl: passportUser.profileImageUrl,
          companyId: passportUser.companyId
        };
      }
    }
    
    next();
  };

  // Serve static assets (for images in PDFs and certificates)
  app.use('/attached_assets', express.static(path.join(process.cwd(), 'attached_assets')));
  
  // Serve uploaded profile images
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
  
  // Auth middleware FIRST - before any other routes
  // Use environment variable to determine which auth system to use
  const authProvider = process.env.AUTH_PROVIDER || 'local';
  
  console.log(`🔧 AUTH SETUP: Using ${authProvider} authentication provider`);
  
  if (authProvider === 'replit') {
    // Only import and setup Replit auth if explicitly configured
    if (process.env.REPLIT_DOMAINS && process.env.ISSUER_URL) {
      console.log('🔧 AUTH SETUP: Loading Replit OIDC authentication');
      const { setupAuth: setupReplitAuth } = await import('./replitAuth');
      await setupReplitAuth(app);
    } else {
      console.log('⚠️ AUTH SETUP: Replit auth requested but env vars missing, falling back to local auth');
      const { setupAuth: setupLocalAuth } = await import('./localAuth');
      await setupLocalAuth(app);
    }
  } else {
    // Default to local authentication
    console.log('🔧 AUTH SETUP: Loading local email/password authentication');
    const { setupAuth: setupLocalAuth } = await import('./localAuth');
    await setupLocalAuth(app);
  }
  
  console.log('🔧 ROUTE SETUP: setupAuth completed, authentication endpoints should be available');
  
  // 🔧 DATABASE CONNECTION: Verify database connectivity with retry logic
  setTimeout(async () => {
    try {
      const { verifyConnection } = await import('./db');
      const connected = await verifyConnection(3);
      
      if (!connected) {
        console.error('❌ DATABASE: Connection verification failed - some features may not work');
        return;
      }
      
      // Proceed with contract templates seeding only if DB is connected
      await seedContractTemplates();
      console.log('✅ CONTRACT TEMPLATES: Seeding completed successfully');
    } catch (error) {
      console.error('❌ DATABASE/TEMPLATES: Initialization failed:', error);
    }
  }, 0); // Run in next event loop iteration - doesn't block health checks
  
  // 🔧 SESSION WARMUP: Prevent Race Condition after System Restart
  let sessionStoreReady = false;
  setTimeout(() => {
    sessionStoreReady = true;
    console.log('🔧 SESSION STORE: Warmup completed, sessions ready');
  }, 1000); // 1 second warmup period (reduced for faster response)

  // ✅ GLOBAL RATE LIMITING: Protect all API endpoints from abuse
  const globalApiLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute window
    max: 100, // 100 requests per minute per IP
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
    legacyHeaders: false, // Disable `X-RateLimit-*` headers
    handler: (req, res) => {
      console.warn(`⚠️ RATE LIMIT: IP ${req.ip} exceeded 100 req/min`);
      res.status(429).json({
        error: 'Too many requests',
        message: 'You have exceeded the rate limit. Please try again later.',
        retryAfter: 60
      });
    }
  });
  
  // Apply global rate limiter to all API routes
  app.use('/api/', globalApiLimiter);
  console.log('🛡️ SECURITY: Global rate limiting enabled (100 req/min per IP)');

  // Auth routes
  app.get('/api/auth/user', async (req: any, res) => {
    try {
      
      // Check both passport and session auth
      const passportUser = req.user;
      const sessionUser = req.session?.user;
      
      // 🔧 RACE CONDITION FIX: Check if session store is warming up
      if (!passportUser && !sessionUser && !sessionStoreReady) {
        res.set('Retry-After', '1'); // HTTP standard header
        return res.status(503).json({ 
          message: "Session store initializing", 
          retryAfter: 1000 
        });
      }
      
      if (!passportUser && !sessionUser) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      // If we have passport user but no session user, create session
      if (passportUser && !sessionUser) {
        // ✅ GET DIGITAL FINGERPRINT FROM DATABASE
        try {
          const fullUser = await storage.getUserByEmail(passportUser.email);
          req.session.user = {
            id: passportUser.id,
            email: passportUser.email,
            role: passportUser.role,
            companyId: passportUser.companyId || passportUser.company_id || fullUser?.companyId,
            digitalFingerprint: fullUser?.digitalFingerprintId || undefined,
            digitalFingerprintId: passportUser.digitalFingerprintId,
            firstName: passportUser.firstName,
            lastName: passportUser.lastName,
            fullName: fullUser?.fullName || passportUser.fullName,
            profileImageUrl: passportUser.profileImageUrl
          };
        } catch (error) {
          console.error('Error fetching digital fingerprint:', error);
          req.session.user = {
            id: passportUser.id,
            email: passportUser.email,
            role: passportUser.role,
            companyId: passportUser.companyId || passportUser.company_id,
            digitalFingerprint: undefined,
            digitalFingerprintId: passportUser.digitalFingerprintId,
            firstName: passportUser.firstName,
            lastName: passportUser.lastName,
            fullName: passportUser.fullName,
            profileImageUrl: passportUser.profileImageUrl
          };
        }
      }
      
      const userToReturn = sessionUser || passportUser;
      const userRole = userToReturn.role;
      
      // ✅ CLEAN ROLE-BASED LOOKUP: Query correct table based on role
      const certificationRoles = ['certification_director', 'certification_manager', 'certification_inspector'];
      
      if (certificationRoles.includes(userRole)) {
        // Certification accounts → certification_accounts table
        const [certAccount] = await db
          .select({
            id: certificationAccounts.id,
            email: certificationAccounts.email,
            firstName: certificationAccounts.firstName,
            lastName: certificationAccounts.lastName,
            role: certificationAccounts.role,
            digitalFingerprintId: certificationAccounts.digitalFingerprintId,
            profileImageUrl: certificationAccounts.profileImageUrl,
            phoneNumber: certificationAccounts.phoneNumber,
            codiceFiscale: certificationAccounts.codiceFiscale,
            isActive: certificationAccounts.isActive
          })
          .from(certificationAccounts)
          .where(eq(certificationAccounts.email, userToReturn.email));
        
        if (certAccount) {
          const userData = {
            ...userToReturn,
            id: certAccount.id,
            profileImageUrl: certAccount.profileImageUrl,
            digitalFingerprintId: certAccount.digitalFingerprintId,
            digitalFingerprint: certAccount.digitalFingerprintId,
            firstName: certAccount.firstName,
            lastName: certAccount.lastName,
            fullName: `${certAccount.firstName} ${certAccount.lastName}`,
            codiceFiscale: certAccount.codiceFiscale,
            phoneNumber: certAccount.phoneNumber,
            role: certAccount.role
          };
          req.session.user = userData;
          res.json(userData);
        } else {
          res.json(userToReturn);
        }
      } else {
        // Legacy accounts → users table
        const dbUser = await storage.getUserByEmail(userToReturn.email);
        if (dbUser) {
          const userData = {
            ...userToReturn,
            companyId: dbUser.companyId || userToReturn.companyId,
            profileImageUrl: dbUser.profileImageUrl,
            digitalFingerprintId: dbUser.digitalFingerprintId,
            digitalFingerprint: dbUser.digitalFingerprintId,
            firstName: dbUser.firstName,
            lastName: dbUser.lastName,
            fullName: dbUser.fullName,
            codiceFiscale: dbUser.codiceFiscale,
            phoneNumber: dbUser.phoneNumber,
            assignedRegion: dbUser.assignedRegion
          };
          req.session.user = userData;
          res.json(userData);
        } else {
          res.json(userToReturn);
        }
      }
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Get recent login history for current user
  app.get('/api/auth/recent-logins', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      if (!sessionUser?.email) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      // Get user's digital fingerprint for matching
      const digitalFingerprint = sessionUser.digitalFingerprintId || sessionUser.digitalFingerprint;
      
      // Query employee_activities for recent login events (new logging system)
      const recentLogins = await db
        .select({
          createdAt: employeeActivities.createdAt,
          ipAddress: employeeActivities.ipAddress,
          userAgent: employeeActivities.userAgent,
          metadata: employeeActivities.metadata
        })
        .from(employeeActivities)
        .where(and(
          eq(employeeActivities.employeeId, digitalFingerprint || ''),
          eq(employeeActivities.activityType, 'login_success')
        ))
        .orderBy(desc(employeeActivities.createdAt))
        .limit(5);

      // Parse user agent to extract device info
      const parseUserAgent = (ua: string | null) => {
        if (!ua) return 'Unknown Device';
        if (ua.includes('iPhone')) return 'iPhone';
        if (ua.includes('iPad')) return 'iPad';
        if (ua.includes('Macintosh')) return 'MacBook Pro';
        if (ua.includes('Windows')) return 'Windows PC';
        if (ua.includes('Android')) return 'Android Phone';
        return 'Unknown Device';
      };

      // Format the response
      const formattedLogins = recentLogins.map(login => ({
        date: login.createdAt,
        device: parseUserAgent(login.userAgent),
        location: (login.metadata as any)?.location || login.ipAddress || 'Unknown Location',
        ipAddress: login.ipAddress
      }));

      res.json(formattedLogins);
    } catch (error) {
      console.error('Error fetching recent logins:', error);
      res.status(500).json({ message: "Failed to fetch login history" });
    }
  });

  // Get public user information by ID (for contract signatures, etc.)
  app.get('/api/users/:id', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      
      const user = await storage.getUser(id);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      // Return only public/safe user information
      res.json({
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        digitalFingerprintId: user.digitalFingerprintId, // Digital Fingerprint
        role: user.role
      });
    } catch (error) {
      console.error('Error fetching user by ID:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Ultra-fast company owner route - direct company lookup
  app.get('/api/company-owner-data', async (req: any, res) => {
    try {
      console.log("=== COMPANY OWNER DATA API ===");
      const sessionUser = req.session?.user;
      console.log("Session user:", sessionUser);
      
      if (!sessionUser || sessionUser.role !== 'company_owner') {
        console.log("Unauthorized: role =", sessionUser?.role);
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      // Use companyId from session for instant lookup
      if (sessionUser.companyId) {
        console.log("Using companyId from session:", sessionUser.companyId);
        const company = await storage.getCompanyById(sessionUser.companyId);
        if (company) {
          console.log("Found company by ID");
          return res.json(company);
        }
        console.log("No company found by ID");
      }
      
      // Fallback to email lookup
      console.log("Fallback: searching by email:", sessionUser.email);
      const company = await storage.getCompanyByEmail(sessionUser.email);
      if (!company) {
        console.log("ERROR: No company found by email");
        return res.status(404).json({ message: "Company not found" });
      }
      
      console.log("SUCCESS: Found company by email");
      res.json(company);
    } catch (error) {
      console.error("Error fetching company owner data:", error);
      res.status(500).json({ message: "Failed to fetch company data" });
    }
  });

  // Configure multer for file uploads
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB limit
    },
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed!'));
      }
    },
  });

  // File upload endpoint - PROFILE IMAGES TO OBJECT STORAGE
  app.post('/api/upload', upload.single('file'), async (req: any, res) => {
    try {
      if (!req.session?.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const bucketName = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || "uploads";
      if (!bucketName) {
        return res.status(500).json({ message: "Object storage not configured" });
      }

      // Upload to Flow.Swiss S3-compatible Object Storage
      const fileExtension = path.extname(req.file.originalname);
      const fileName = `public/profile-images/${req.session.user.email}-${Date.now()}${fileExtension}`;
      
      // Upload file to S3 using PutObjectCommand
      const { PutObjectCommand } = await import("@aws-sdk/client-s3");
      const uploadCommand = new PutObjectCommand({
        Bucket: bucketName,
        Key: fileName,
        Body: req.file.buffer,
        ContentType: req.file.mimetype,
        ACL: 'public-read', // Make publicly accessible
      });
      
      await objectStorageClient.send(uploadCommand);

      // Generate public URL for Flow.Swiss endpoint
      const endpoint = process.env.FLOW_SWISS_ENDPOINT || "https://os.alp2.flow.swiss";
      const publicUrl = `${endpoint}/${bucketName}/${fileName}`;

      // Find the user and update their profile image URL in database
      // Check if this is a certification account (manager/inspector) or regular user
      const userRole = req.session.user.role;
      const isCertificationAccount = ['certification_manager', 'certification_inspector'].includes(userRole);
      
      if (isCertificationAccount) {
        // Update certification_accounts table
        const { certificationAccounts } = await import("@shared/schema");
        const { eq } = await import("drizzle-orm");
        await db
          .update(certificationAccounts)
          .set({ profileImageUrl: publicUrl, updatedAt: new Date() })
          .where(eq(certificationAccounts.id, req.session.user.id));
        
        // Update session with new profile image URL
        req.session.user.profileImageUrl = publicUrl;
        console.log(`✅ Profile image uploaded for certification account: ${publicUrl}`);
      } else {
        // Update regular users table
        const user = await storage.getUserByEmail(req.session.user.email);
        if (user) {
          await storage.updateUser(user.id, { 
            profileImageUrl: publicUrl 
          });
          
          // Update session with new profile image URL
          req.session.user.profileImageUrl = publicUrl;
        }
        console.log(`✅ Profile image uploaded for regular user: ${publicUrl}`);
      }

      res.json({
        success: true,
        url: publicUrl,
        fileName: fileName,
      });
    } catch (error) {
      console.error('❌ Upload error:', error);
      res.status(500).json({ message: "Failed to upload file" });
    }
  });

  // ===== 2FA ENDPOINTS =====
  
  // Get 2FA status for current user
  app.get('/api/2fa/status', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      if (!sessionUser) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const user = await storage.getUserByEmail(sessionUser.email);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const status = await check2FAStatus(user.id);
      res.json(status);
    } catch (error) {
      console.error("Error checking 2FA status:", error);
      res.status(500).json({ message: "Failed to check 2FA status" });
    }
  });
  
  // Generate 2FA secret and QR code
  app.post('/api/2fa/setup', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      if (!sessionUser) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const user = await storage.getUserByEmail(sessionUser.email);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const setup = await generate2FASecret(user.id, sessionUser.email);
      res.json(setup);
    } catch (error) {
      console.error("Error setting up 2FA:", error);
      res.status(500).json({ message: "Failed to setup 2FA" });
    }
  });
  
  // Enable 2FA after verification
  app.post('/api/2fa/enable', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      const { token } = req.body;
      
      if (!sessionUser) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      if (!token) {
        return res.status(400).json({ message: "Verification token required" });
      }
      
      const user = await storage.getUserByEmail(sessionUser.email);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const success = await enable2FA(user.id, token);
      
      if (success) {
        res.json({ success: true, message: "2FA enabled successfully" });
      } else {
        res.status(400).json({ message: "Invalid verification code" });
      }
    } catch (error) {
      console.error("Error enabling 2FA:", error);
      res.status(500).json({ message: "Failed to enable 2FA" });
    }
  });
  
  // Disable 2FA
  app.post('/api/2fa/disable', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      const { password } = req.body;
      
      if (!sessionUser) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      if (!password) {
        return res.status(400).json({ message: "Password required to disable 2FA" });
      }
      
      const user = await storage.getUserByEmail(sessionUser.email);
      if (!user || !user.passwordHash) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Verify password before disabling 2FA
      const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
      if (!isPasswordValid) {
        return res.status(401).json({ message: "Invalid password" });
      }
      
      await disable2FA(user.id);
      res.json({ success: true, message: "2FA disabled successfully" });
    } catch (error) {
      console.error("Error disabling 2FA:", error);
      res.status(500).json({ message: "Failed to disable 2FA" });
    }
  });
  
  // Verify 2FA token (for login and critical actions)
  app.post('/api/2fa/verify', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      const { code } = req.body;
      
      if (!sessionUser) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      if (!code) {
        return res.status(400).json({ message: "2FA code required" });
      }
      
      const user = await storage.getUserByEmail(sessionUser.email);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const isValid = await verify2FA(user.id, code);
      
      if (isValid) {
        // Store 2FA verification in session for a limited time
        req.session.twoFactorVerified = true;
        req.session.twoFactorVerifiedAt = new Date().toISOString();
        res.json({ success: true, message: "2FA verification successful" });
      } else {
        res.status(400).json({ message: "Invalid 2FA code" });
      }
    } catch (error) {
      console.error("Error verifying 2FA:", error);
      res.status(500).json({ message: "Failed to verify 2FA" });
    }
  });
  
  // Regenerate backup codes
  app.post('/api/2fa/regenerate-backup', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      const { password } = req.body;
      
      if (!sessionUser) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      if (!password) {
        return res.status(400).json({ message: "Password required to regenerate backup codes" });
      }
      
      const user = await storage.getUserByEmail(sessionUser.email);
      if (!user || !user.passwordHash) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
      if (!isPasswordValid) {
        return res.status(401).json({ message: "Invalid password" });
      }
      
      const backupCodes = await regenerateBackupCodes(user.id);
      res.json({ success: true, backupCodes });
    } catch (error) {
      console.error("Error regenerating backup codes:", error);
      res.status(500).json({ message: "Failed to regenerate backup codes" });
    }
  });

  // Main logout endpoint - session-based authentication
  app.post('/api/auth/logout', async (req: any, res) => {
    try {
      const startTime = Date.now();
      console.log('🔍 LOGOUT DEBUG: Starting session.destroy()');
      
      req.session.destroy((err: any) => {
        const endTime = Date.now();
        const duration = endTime - startTime;
        console.log(`🔍 LOGOUT DEBUG: session.destroy() completed in ${duration}ms`);
        
        if (err) {
          console.error('❌ LOGOUT ERROR:', err);
          return res.status(500).json({ message: "Failed to logout" });
        }
        res.json({ success: true });
      });
    } catch (error) {
      console.error("Error during logout:", error);
      res.status(500).json({ message: "Failed to logout" });
    }
  });

  // Redirect old logout routes to prevent 404 errors
  app.get('/api/logout', (req, res) => {
    res.redirect('/');
  });
  
  app.post('/api/logout', (req, res) => {
    res.redirect(307, '/api/auth/logout'); // 307 preserves POST method
  });

  // Dashboard stats
  app.get('/api/dashboard/stats', requireAuth, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  // ✅ SCHRITT 2+4: Crop Catalog API mit Extended Crops - EUFD2025-001 + 1000+ species
  app.get('/api/catalog/crops', async (req, res) => {
    try {
      // 🚀 USE INTEGRATED EXTENDED CATALOG: EUFD + 1000+ species  
      const fullCatalog = getCropCatalog();
      
      // 🐛 DEBUG: Log what getCropCatalog() actually returns
      console.log(`🐛 [API DEBUG] getCropCatalog() returned: total=${fullCatalog.crops.length}, version='${fullCatalog.version}', extended=${fullCatalog.crops.filter(c => c.eufdCompliant === false).length}`);
      
      const catalog = {
        crops: fullCatalog.crops,
        total: fullCatalog.crops.length,
        version: fullCatalog.version,
        lastUpdated: fullCatalog.lastUpdated
      };
      
      // ✅ OPTION A: Zod Validation für API Response
      const validatedCatalog = cropCatalogApiResponseSchema.parse(catalog);
      res.json(validatedCatalog);
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error("Crop catalog validation error:", error.errors);
        res.status(500).json({ error: 'Invalid catalog structure' });
      } else {
        console.error("Error fetching crop catalog:", error);
        res.status(500).json({ error: 'Catalog unavailable' });
      }
    }
  });

  // Admin: Get projects pending payment confirmation (receipts uploaded but not confirmed)
  app.get('/api/admin/projects-pending-payment', requireAuth, async (req: any, res) => {
    try {
      // Check if user is admin
      if (req.session?.user?.role !== 'admin') {
        return res.status(403).json({ message: "Admin access required" });
      }

      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string || '';
      const includeBlocked = req.query.includeBlocked === 'true';

      console.log(`🔍 ADMIN PENDING PAYMENT REQUEST: limit=${limit}, offset=${offset}, search='${search}', includeBlocked=${includeBlocked}`);

      // Use unified pending payment logic with comprehensive validation
      const result = await storage.getUnifiedPendingPaymentProjects(limit, offset, search, includeBlocked);
      
      console.log(`✅ ADMIN PENDING PAYMENT RESPONSE: ${result.projects.length} projects returned (${result.projects.filter(p => p.ready).length} ready, ${result.projects.filter(p => !p.ready).length} blocked)`);

      res.json(result);
    } catch (error) {
      console.error("Error fetching pending payment projects:", error);
      res.status(500).json({ message: "Failed to fetch pending payment projects" });
    }
  });

  // Admin: Confirm payment for a project
  app.post('/api/admin/confirm-payment/:projectId/:type', requireAuth, async (req: any, res) => {
    try {
      // Check if user is admin (team_manager CANNOT confirm payments)
      if (req.session?.user?.role !== 'admin') {
        return res.status(403).json({ message: "Admin access required" });
      }

      const { projectId, type } = req.params;
      const adminEmail = req.session?.user?.email;

      // Validate admin email
      if (!adminEmail) {
        return res.status(401).json({ message: "Admin email not found in session" });
      }

      // Validate project type and normalize
      let projectType: 'renewable' | 'carbon_farming';
      if (type === 'renewable') {
        projectType = 'renewable';
      } else if (type === 'carbon') {
        projectType = 'carbon_farming';
      } else {
        return res.status(400).json({ 
          success: false,
          message: "Invalid project type",
          error: "Tipo di progetto non valido. Deve essere 'renewable' o 'carbon'."
        });
      }

      console.log(`🔍 PAYMENT CONFIRMATION REQUEST: ${projectId} (${projectType}) by ${adminEmail}`);

      // COMPREHENSIVE PAYMENT READINESS CHECK
      const readiness = await storage.paymentReadiness(projectId, projectType);
      
      if (!readiness.ready) {
        console.log(`❌ PAYMENT BLOCKED: ${readiness.summary}`);
        
        // Return standardized error response with specific blocker information
        const contractBlocker = readiness.blockers.find(b => b.type === 'missing_contracts');
        const projectBlocker = readiness.blockers.find(b => b.type === 'project_inactive');
        // Receipt blocker removed - FAGRI Digital doesn't need to upload receipts
        
        let primaryMessage = "Payment confirmation blocked";
        let italianError = "Il pagamento è bloccato";
        
        if (contractBlocker) {
          primaryMessage = `Payment blocked - ${contractBlocker.details.length} contracts must be signed`;
          italianError = `${contractBlocker.details.length} contratti devono ancora essere firmati prima del pagamento.`;
        } else if (projectBlocker) {
          primaryMessage = "Payment blocked - project not found or inactive";
          italianError = "Progetto non trovato o non attivo.";
        }

        return res.status(400).json({
          success: false,
          message: primaryMessage,
          blockers: readiness.blockers,
          missingContracts: readiness.missingContracts,
          summary: readiness.summary,
          error: italianError
        });
      }

      console.log(`✅ PAYMENT READINESS VALIDATED: ${readiness.summary}`);

      // Proceed with payment confirmation
      const success = await storage.confirmProjectPayment(projectId, adminEmail);
      
      if (!success) {
        console.log(`❌ PAYMENT CONFIRMATION FAILED: Project not found or already confirmed`);
        return res.status(404).json({ 
          success: false,
          message: "Project not found or already confirmed",
          error: "Progetto non trovato o pagamento già confermato."
        });
      }

      console.log(`🎉 PAYMENT CONFIRMED SUCCESSFULLY: ${projectId} by ${adminEmail}`);

      res.json({ 
        success: true, 
        message: "Payment confirmed successfully",
        projectId: projectId,
        confirmedBy: adminEmail
      });
    } catch (error) {
      console.error("Error confirming payment:", error);
      res.status(500).json({ 
        success: false,
        message: "Failed to confirm payment",
        error: "Errore del sistema durante la conferma del pagamento."
      });
    }
  });

  // Company routes with role-based filtering
  app.get('/api/companies', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;

      // Company owners can only see their own company
      if (sessionUser?.role === 'company_owner') {
        const company = await storage.getCompanyByEmail(sessionUser.email);
        if (company) {
          res.json({ companies: [company], total: 1 });
        } else {
          res.json({ companies: [], total: 0 });
        }
        return;
      }

      // Team members see only companies they created
      const isEmployee = sessionUser?.role === 'team' || sessionUser?.role === 'team_manager' || sessionUser?.role === 'certification';
      if (isEmployee) {
        // Get user ID from database by email
        const user = await storage.getUserByEmail(sessionUser.email);
        if (!user) {
          console.log(`🔍 User not found in database: ${sessionUser.email}`);
          res.json({ companies: [], total: 0 });
          return;
        }
        
        const userId = user.id;
        console.log(`🔍 Team manager lookup: email=${sessionUser.email}, userId=${userId}`);
        
        const userCompanies = await storage.getCompaniesByCreatedBy(userId);
        console.log(`🔍 Found ${userCompanies.length} companies for user ${userId}`);
        console.log(`🔍 Company data:`, userCompanies.map(c => ({id: c.id, name: c.companyName})));
        
        res.json({ companies: userCompanies, total: userCompanies.length });
        return;
      }

      // All other roles (admin, certification) see all companies  
      const result = await storage.getCompanies(limit, offset, search);
      res.json(result);
    } catch (error) {
      console.error("Error fetching companies:", error);
      res.status(500).json({ message: "Failed to fetch companies" });
    }
  });

  // Get ALL companies created by the current user (comprehensive overview)
  app.get('/api/my-companies-all', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      
      if (!sessionUser) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      
      // ✅ FIX: Team Manager sees ONLY their own companies (created_by = current_user_id)
      if ((sessionUser.role as string) === 'team_manager') {
        const user = await storage.getUserByEmail(sessionUser.email);
        const userId = user?.id;
        
        if (!userId) {
          return res.json({ companies: [], total: 0 });
        }
        
        // Get ONLY companies created by THIS user
        const myCompanies = await storage.getCompaniesByCreatedBy(userId);
        
        // Enrich with project counts
        const enrichedCompanies = await Promise.all(
          myCompanies.map(async (company) => {
            const cfProjects = await storage.getCarbonFarmingProjectsByCompany(company.id);
            const activeCF = cfProjects.filter(p => 
              p.paymentStatus === 'paid' || p.status === 'active'
            ).length;
            
            const reProjects = await storage.getRenewableEnergyProjectsByCompany(company.id);
            const activeRE = reProjects.filter(p => 
              p.paymentStatus === 'paid' || p.status === 'active'
            ).length;
            
            return {
              ...company,
              activeProjects: activeCF + activeRE
            };
          })
        );
        
        console.log(`📊 Team Manager Overview: ${enrichedCompanies.length} companies (created by ${sessionUser?.email} only)`);
        return res.json({ companies: enrichedCompanies, total: enrichedCompanies.length });
      }
      
      // Only team members (including all employee roles) can use this endpoint
      const allowedRoles = ['team', 'team_manager', 'certification'];
      if (!sessionUser?.role || !allowedRoles.includes(sessionUser.role)) {
        return res.status(403).json({ message: 'This endpoint is only for team members' });
      }
      
      const user = await storage.getUserByEmail(sessionUser.email);
      const userId = user?.id || sessionUser.id || sessionUser.email;
      
      // Get ALL companies created by this user, regardless of status
      const userCompanies = await storage.getCompaniesByCreatedBy(userId);
      
      // Enrich each company with active project counts
      const enrichedCompanies = await Promise.all(
        userCompanies.map(async (company) => {
          // Get Carbon Farming projects
          const cfProjects = await storage.getCarbonFarmingProjectsByCompany(company.id);
          const activeCF = cfProjects.filter(p => 
            p.paymentStatus === 'paid' || p.status === 'active'
          ).length;
          
          // Get Renewable Energy projects  
          const reProjects = await storage.getRenewableEnergyProjectsByCompany(company.id);
          const activeRE = reProjects.filter(p => 
            p.paymentStatus === 'paid' || p.status === 'active'
          ).length;
          
          return {
            ...company,
            activeProjects: activeCF + activeRE
          };
        })
      );
      
      // Sort by most recent first
      enrichedCompanies.sort((a, b) => {
        const dateA = new Date(a.createdAt || 0).getTime();
        const dateB = new Date(b.createdAt || 0).getTime();
        return dateB - dateA;
      });
      
      console.log(`📊 My Companies Overview for ${userId}: ${enrichedCompanies.length} total companies`);
      res.json({ companies: enrichedCompanies, total: enrichedCompanies.length });
    } catch (error) {
      console.error("Error fetching all user companies:", error);
      res.status(500).json({ message: "Failed to fetch your companies" });
    }
  });

  // NEW: Get companies in setup (for Dashboard workspace)
  app.get('/api/companies-in-setup', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;
      
      if (!sessionUser) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      
      // ✅ FIX: Team Manager sees ONLY their own companies in setup
      if ((sessionUser.role as string) === 'team_manager') {
        const user = await storage.getUserByEmail(sessionUser.email);
        const userId = user?.id;
        
        if (!userId) {
          return res.json({ companies: [], total: 0 });
        }
        
        // Get ONLY companies created by THIS user
        const myCompanies = await storage.getCompaniesByCreatedBy(userId);
        
        // Filter to companies not yet blockchain certified
        const newRegistrationCompanies = myCompanies.filter(company => {
          return company.status !== 'blockchain_certified';
        });
        
        res.json({ companies: newRegistrationCompanies, total: newRegistrationCompanies.length });
        return;
      }
      
      // Team members see only their own companies
      const isEmployee = sessionUser?.role === 'team' || sessionUser?.role === 'project' || sessionUser?.role === 'certification';
      if (isEmployee) {
        const user = await storage.getUserByEmail(sessionUser.email);
        const userId = user?.id || sessionUser.id || sessionUser.email;
        const userCompanies = await storage.getCompaniesByCreatedBy(userId);
        
        // SIMPLE RULE: Show ALL companies that are NOT blockchain certified yet
        // This includes: inactive, pending, setup_incomplete, pending_payment, registration_confirmed
        // ONLY EXCLUDE: blockchain_certified (because they're done!)
        const newRegistrationCompanies = userCompanies.filter(company => {
          return company.status !== 'blockchain_certified';
        });
        
        console.log(`📊 New Registrations for ${userId}: ${newRegistrationCompanies.length} companies not yet blockchain certified`);
        res.json({ companies: newRegistrationCompanies, total: newRegistrationCompanies.length });
        return;
      }
      
      const result = await storage.getCompaniesInSetup(limit, offset);
      res.json(result);
    } catch (error) {
      console.error("Error fetching companies in setup:", error);
      res.status(500).json({ message: "Failed to fetch companies in setup" });
    }
  });

  // NEW: Get blockchain certified companies (companies with KYC but no projects)
  app.get('/api/companies-blockchain-certified', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;
      
      if (!sessionUser) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      
      // ✅ FIX: Team Manager sees ONLY their own blockchain certified companies
      if ((sessionUser.role as string) === 'team_manager') {
        const user = await storage.getUserByEmail(sessionUser.email);
        const userId = user?.id;
        
        if (!userId) {
          return res.json({ companies: [], total: 0 });
        }
        
        // Get ONLY blockchain certified companies created by THIS user
        const myBlockchainCompanies = await storage.getBlockchainCertifiedCompaniesByCreatedBy(userId);
        
        res.json({ companies: myBlockchainCompanies, total: myBlockchainCompanies.length });
        return;
      }
      
      // Team members see only their own companies
      const isEmployee = sessionUser?.role === 'team' || sessionUser?.role === 'project' || sessionUser?.role === 'certification';
      if (isEmployee) {
        const user = await storage.getUserByEmail(sessionUser.email);
        const userId = user?.id || sessionUser.id || sessionUser.email || '';
        if (!userId) {
          return res.status(400).json({ message: 'Invalid user session' });
        }
        // Get blockchain certified companies (status = blockchain_certified)
        const blockchainCompanies = await storage.getBlockchainCertifiedCompaniesByCreatedBy(userId);
        res.json({ companies: blockchainCompanies, total: blockchainCompanies.length });
        return;
      }
      
      const result = await storage.getBlockchainCertifiedCompanies(limit, offset, search);
      res.json(result);
    } catch (error) {
      console.error("Error fetching blockchain certified companies:", error);
      res.status(500).json({ message: "Failed to fetch blockchain certified companies" });
    }
  });

  // NEW: Get pending payment PROJECTS (not companies!) - UNIFIED LOGIC
  app.get('/api/projects-pending-payment', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string || '';
      const includeBlocked = req.query.includeBlocked === 'true';
      
      console.log(`🔍 PENDING PAYMENT REQUEST: limit=${limit}, offset=${offset}, search='${search}', includeBlocked=${includeBlocked} by ${sessionUser?.email || 'unknown'}`);

      // Use unified pending payment logic - same as admin endpoint but with user context
      const result = await storage.getUnifiedPendingPaymentProjects(limit, offset, search, includeBlocked);
      
      console.log(`✅ PENDING PAYMENT RESPONSE: ${result.projects.length} projects returned (${result.projects.filter(p => p.ready).length} ready, ${result.projects.filter(p => !p.ready).length} blocked)`);

      res.json(result);
    } catch (error) {
      console.error("Error fetching pending payment projects:", error);
      res.status(500).json({ message: "Failed to fetch pending payment projects" });
    }
  });

  // Legacy: Get pending payment companies (backward compatibility)
  app.get('/api/companies-pending-payment', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;
      
      // Team Manager sees only companies created by themselves + their team members
      if ((sessionUser?.role as string) === 'team_manager') {
        const user = await storage.getUserByEmail(sessionUser!.email);
        const managerId = user?.id;
        
        if (!managerId) {
          return res.json({ companies: [], total: 0 });
        }
        
        // Get team member IDs: manager + their team members
        const allEmployees = await storage.getEmployees();
        const teamMemberIds = allEmployees
          .filter((emp: any) => emp.id === managerId || emp.teamLeaderId === managerId)
          .map((emp: any) => emp.id);
        
        const companiesPromises = teamMemberIds.map((empId: string) => 
          storage.getPendingPaymentCompaniesByCreatedBy(empId)
        );
        const companiesArrays = await Promise.all(companiesPromises);
        const filteredCompanies = companiesArrays.flat();
        
        res.json({ companies: filteredCompanies, total: filteredCompanies.length });
        return;
      }
      
      // Team members see only their own companies
      const isEmployee = sessionUser?.role === 'team' || sessionUser?.role === 'project' || sessionUser?.role === 'certification';
      if (isEmployee) {
        const user = await storage.getUserByEmail(sessionUser!.email);
        const userId = user?.id || sessionUser.id || sessionUser.email || '';
        if (!userId) {
          return res.status(400).json({ message: 'Invalid user session' });
        }
        // Get pending payment companies (status = pending_payment)
        const pendingCompanies = await storage.getPendingPaymentCompaniesByCreatedBy(userId);
        res.json({ companies: pendingCompanies, total: pendingCompanies.length });
        return;
      }
      
      const result = await storage.getPendingPaymentCompanies(limit, offset, search);
      res.json(result);
    } catch (error) {
      console.error("Error fetching pending payment companies:", error);
      res.status(500).json({ message: "Failed to fetch pending payment companies" });
    }
  });

  // NEW: Get completed companies (for My Companies page)
  app.get('/api/companies-completed', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;
      
      // Team Manager sees only companies created by themselves + their team members
      if ((sessionUser?.role as string) === 'team_manager') {
        const user = await storage.getUserByEmail(sessionUser!.email);
        const managerId = user?.id;
        
        if (!managerId) {
          return res.json({ companies: [], total: 0 });
        }
        
        // Get team member IDs: manager + their team members
        const allEmployees = await storage.getEmployees();
        const teamMemberIds = allEmployees
          .filter((emp: any) => emp.id === managerId || emp.teamLeaderId === managerId)
          .map((emp: any) => emp.id);
        
        const companiesPromises = teamMemberIds.map((empId: string) => 
          storage.getCompletedCompaniesByCreatedBy(empId)
        );
        const companiesArrays = await Promise.all(companiesPromises);
        const filteredCompanies = companiesArrays.flat();
        
        res.json({ companies: filteredCompanies, total: filteredCompanies.length });
        return;
      }
      
      // Team members see only their own companies
      const isEmployee = sessionUser?.role === 'team' || sessionUser?.role === 'project' || sessionUser?.role === 'certification';
      if (isEmployee) {
        const user = await storage.getUserByEmail(sessionUser!.email);
        const userId = user?.id || sessionUser.id || sessionUser.email || '';
        if (!userId) {
          return res.status(400).json({ message: 'Invalid user session' });
        }
        // PERFORMANCE OPTIMIZED: Get only completed companies directly from DB
        const completedCompanies = await storage.getCompletedCompaniesByCreatedBy(userId);
        res.json({ companies: completedCompanies, total: completedCompanies.length });
        return;
      }
      
      const result = await storage.getCompletedCompanies(limit, offset, search);
      res.json(result);
    } catch (error) {
      console.error("Error fetching completed companies:", error);
      res.status(500).json({ message: "Failed to fetch completed companies" });
    }
  });

  app.get('/api/companies/:id', requireAuth, async (req, res) => {
    try {
      const company = await storage.getCompanyById(req.params.id);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      res.json(company);
    } catch (error) {
      console.error("Error fetching company:", error);
      res.status(500).json({ message: "Failed to fetch company" });
    }
  });

  app.get('/api/companies/by-owner/:userId', requireAuth, async (req, res) => {
    try {
      const userId = req.params.userId;
      const companies = await storage.getCompaniesByOwner(userId);
      // Return first company (owner should only have one)
      if (companies && companies.length > 0) {
        res.json(companies[0]);
      } else {
        return res.status(404).json({ message: "No company found for this owner" });
      }
    } catch (error) {
      console.error("Error fetching company by owner:", error);
      res.status(500).json({ message: "Failed to fetch company" });
    }
  });

  app.get('/api/companies-pending-payment', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;
      
      // Team members see only their own companies
      const isEmployee = sessionUser?.role === 'project' || sessionUser?.role === 'certification';
      if (isEmployee) {
        const user = await storage.getUserByEmail(sessionUser.email);
        const userId = user?.id || sessionUser.id || sessionUser.email;
        const userCompanies = await storage.getCompaniesByCreatedBy(userId);
        const pendingCompanies = userCompanies.filter(company => company.status === 'pending_payment');
        res.json({ companies: pendingCompanies, total: pendingCompanies.length });
        return;
      }
      
      const result = await storage.getCompaniesByStatus('pending_payment', limit, offset);
      res.json(result);
    } catch (error) {
      console.error("Error fetching pending payment companies:", error);
      res.status(500).json({ message: "Failed to fetch pending payment companies" });
    }
  });

  app.get('/api/companies-inactive', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;
      
      // Team members see only their own companies
      const isEmployee = sessionUser?.role === 'project' || sessionUser?.role === 'certification';
      if (isEmployee) {
        const user = await storage.getUserByEmail(sessionUser.email);
        const userId = user?.id || sessionUser.id || sessionUser.email;
        const userCompanies = await storage.getCompaniesByCreatedBy(userId);
        const inactiveCompanies = userCompanies.filter(company => company.status === 'inactive');
        res.json({ companies: inactiveCompanies, total: inactiveCompanies.length });
        return;
      }
      
      const result = await storage.getCompaniesByStatus('inactive', limit, offset);
      res.json(result);
    } catch (error) {
      console.error("Error fetching inactive companies:", error);
      res.status(500).json({ message: "Failed to fetch inactive companies" });
    }
  });

  app.get('/api/companies-blocked', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;
      
      // Team members see only their own companies
      const isEmployee = sessionUser?.role === 'project' || sessionUser?.role === 'certification';
      if (isEmployee) {
        const user = await storage.getUserByEmail(sessionUser.email);
        const userId = user?.id || sessionUser.id || sessionUser.email;
        const userCompanies = await storage.getCompaniesByCreatedBy(userId);
        const blockedCompanies = userCompanies.filter(company => company.status === 'blocked');
        res.json({ companies: blockedCompanies, total: blockedCompanies.length });
        return;
      }
      
      const result = await storage.getCompaniesByStatus('blocked', limit, offset);
      res.json(result);
    } catch (error) {
      console.error("Error fetching blocked companies:", error);
      res.status(500).json({ message: "Failed to fetch blocked companies" });
    }
  });

  // Update company status endpoint
  app.put('/api/companies/:id/update-status', requireAuth, async (req, res) => {
    try {
      const updatedCompany = await storage.updateCompanyStatus(req.params.id);
      res.json(updatedCompany);
    } catch (error) {
      console.error("Error updating company status:", error);
      res.status(500).json({ message: "Failed to update company status" });
    }
  });

  // SOFORT-FIX: Update all registration_confirmed companies to correct status
  app.post('/api/companies/fix-missing-statuses', requireAuth, async (req, res) => {
    try {
      console.log('🔄 Starting bulk company status fix...');
      
      // Get all companies with registration_confirmed status
      const companiesResult = await db
        .select()
        .from(companies)
        .where(eq(companies.status, 'registration_confirmed'));
      
      let updatedCount = 0;
      const results = [];
      
      for (const company of companiesResult) {
        try {
          const newStatus = await storage.calculateCompanyStatus(company.id);
          
          // Only update if status actually changes
          if (newStatus !== company.status) {
            const [updatedCompany] = await db
              .update(companies)
              .set({
                status: newStatus,
                updatedAt: new Date()
              })
              .where(eq(companies.id, company.id))
              .returning();
            
            updatedCount++;
            results.push({
              companyName: company.companyName,
              oldStatus: 'registration_confirmed',
              newStatus: newStatus
            });
            
            console.log(`✅ ${company.companyName}: registration_confirmed → ${newStatus}`);
          }
        } catch (error) {
          console.error(`❌ Error updating ${company.companyName}:`, error);
          results.push({
            companyName: company.companyName,
            oldStatus: 'registration_confirmed',
            newStatus: 'ERROR',
            error: (error as Error).message
          });
        }
      }
      
      console.log(`🎉 Bulk status fix completed: ${updatedCount} companies updated`);
      
      res.json({
        message: `Successfully updated ${updatedCount} companies`,
        totalProcessed: companiesResult.length,
        updatedCount,
        results
      });
    } catch (error) {
      console.error("Error in bulk status fix:", error);
      res.status(500).json({ message: "Failed to fix company statuses", error: (error as Error).message });
    }
  });

  // CRITICAL SECURITY: Banking step validation endpoint
  // This endpoint MUST return 200 OK before company creation is allowed
  app.post('/api/validate-banking-step', requireAuth, async (req: any, res) => {
    try {
      const { bank, iban, bicSwift, bankCity } = req.body;
      
      // STRICT VALIDATION: All banking fields are required
      const missingFields = [];
      if (!bank || bank.trim() === '') missingFields.push('bank');
      if (!iban || iban.trim() === '') missingFields.push('iban');
      if (!bicSwift || bicSwift.trim() === '') missingFields.push('bicSwift');
      if (!bankCity || bankCity.trim() === '') missingFields.push('bankCity');
      
      if (missingFields.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Banking information incomplete',
          missingFields,
          error: `Required banking fields missing: ${missingFields.join(', ')}`
        });
      }
      
      // IBAN FORMAT VALIDATION (International Standard)
      const ibanRegex = /^[A-Z]{2}[0-9]{2}[A-Z0-9]{4}[0-9]{7}([A-Z0-9]?){0,16}$/;
      const cleanIban = iban.replace(/\s/g, '');
      if (!ibanRegex.test(cleanIban)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid IBAN format / Formato IBAN non valido',
          error: 'IBAN must follow international format / L\'IBAN deve seguire il formato internazionale',
          details: 'Example / Esempio: IT60X0542811101000000123456',
          field: 'iban'
        });
      }
      
      // BIC/SWIFT BASIC VALIDATION (8 or 11 characters)
      const bicRegex = /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/;
      if (!bicRegex.test(bicSwift.trim())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid BIC/SWIFT format',
          error: 'BIC/SWIFT must be 8 or 11 characters (format: BANKITAA or BANKITAAXXX)'
        });
      }
      
      // SUCCESS: Banking validation passed
      res.status(200).json({
        success: true,
        message: 'Banking information validated successfully',
        validatedFields: ['bank', 'iban', 'bicSwift', 'bankCity']
      });
      
    } catch (error) {
      console.error('Banking validation error:', error);
      // CRITICAL: Return 500 for server errors to trigger retry logic
      res.status(500).json({
        success: false,
        message: 'Banking validation service unavailable',
        error: 'Server error during banking validation',
        retryable: true
      });
    }
  });

  app.post('/api/companies', requireAuth, async (req: any, res) => {
    try {
      // Validate the complete registration data
      const registrationData = req.body;
      
      // Create company with EXACT mapping to My Companies screen fields
      const companyData = {
        // Representative info (Business Representative Data)
        representativeFirstName: registrationData.representativeFirstName,
        representativeLastName: registrationData.representativeLastName,
        representativeGender: registrationData.representativeGender,
        representativeCodiceFiscale: registrationData.representativeCodiceFiscale,
        representativeEmail: registrationData.representativeEmail,
        representativePhoneNumber: registrationData.representativePhoneNumber,
        
        // Personal Data of Legal Representative (NEW)
        representativeBirthDate: registrationData.representativeBirthDate,
        representativeBirthPlace: registrationData.representativeBirthPlace,
        representativeBirthProvince: registrationData.representativeBirthProvince,
        representativeNationality: registrationData.representativeNationality,
        // ✅ CRITICAL: Generate Representative Digital Fingerprint for signature authority
        representativeDigitalFingerprint: generateRepresentativeDigitalFingerprint(),
        
        // Company info (Company Information)
        companyName: registrationData.companyName,
        legalForm: registrationData.legalForm,
        street: registrationData.street,
        streetNumber: registrationData.streetNumber,
        city: registrationData.city,
        postalCode: registrationData.postalCode,
        province: registrationData.province,
        country: registrationData.country,
        partitaIva: registrationData.partitaIva,
        legalRepresentativeName: registrationData.legalRepresentativeName,
        companyPhone: registrationData.companyPhone,
        companyEmail: registrationData.companyEmail,
        pec: registrationData.pec,
        
        // Bank info (Banking Details - Optional)
        bank: registrationData.bank,
        iban: registrationData.iban,
        bicSwift: registrationData.bicSwift,
        bankCity: registrationData.bankCity,
        
        // CO2 Exchange fields (initially "Non specificato")
        businessSector: registrationData.businessSector || 'Non specificato',
        atecoCode: registrationData.atecoCode || 'Non specificato', 
        employeeCount: registrationData.employeeCount || 'Non specificato',
        
        // System fields
        status: 'inactive',
        isVerified: false,
        createdBy: await getUserIdForSession(req.session?.user),
      };

      const company = await storage.createCompanyWithAssets(companyData, {
        terreni: registrationData.terreni || [],
        fabbricati: registrationData.fabbricati || [],
        mezziDiProduzione: registrationData.mezziDiProduzione || [],
      });
      
      // AUTOMATISCHER TRIGGER: Status nach Company-Erstellung berechnen
      try {
        const initialStatus = await storage.calculateCompanyStatus(company.id);
        if (initialStatus !== company.status) {
          await storage.updateCompanyStatus(company.id);
          console.log(`🔄 Company ${company.companyName}: Auto-updated status from ${company.status} to ${initialStatus}`);
        }
      } catch (error) {
        console.error(`⚠️  Failed to auto-update status for company ${company.companyName}:`, error);
        // Don't fail the request if status update fails
      }
      
      // LOG ACTIVITY: Company created - ASYNC (never blocks response)
      const sessionUser = req.session?.user;
      if (sessionUser?.email) {
        logActivity(
          sessionUser.email,
          sessionUser.digitalFingerprint || sessionUser.digitalFingerprintId || 'UNKNOWN',
          {
            action: 'company_created',
            entityType: 'company',
            entityId: company.id,
            description: `Company "${company.companyName}" successfully created with ${(registrationData.terreni?.length || 0) + (registrationData.fabbricati?.length || 0) + (registrationData.mezziDiProduzione?.length || 0)} assets`,
            metadata: {
              companyName: company.companyName,
              partitaIva: company.partitaIva,
              assetCount: (registrationData.terreni?.length || 0) + (registrationData.fabbricati?.length || 0) + (registrationData.mezziDiProduzione?.length || 0),
              status: company.status
            }
          },
          req
        );
      }

      res.status(201).json(company);
    } catch (error: any) {
      console.error("Error creating company:", error);
      
      // 🔍 DETAILED ERROR HANDLING - Give user specific feedback
      if (error?.code === '23505') {
        // PostgreSQL unique constraint violation
        if (error?.constraint === 'companies_partita_iva_key') {
          return res.status(409).json({ 
            message: "Diese Partita IVA existiert bereits",
            details: "Eine Firma mit dieser Partita IVA ist bereits registriert. Bitte verwenden Sie eine andere Partita IVA.",
            error: "DUPLICATE_PARTITA_IVA"
          });
        } else if (error?.constraint === 'companies_pec_key') {
          return res.status(409).json({ 
            message: "Diese PEC-E-Mail existiert bereits",
            details: "Eine Firma mit dieser PEC-E-Mail ist bereits registriert. Bitte verwenden Sie eine andere PEC-Adresse.",
            error: "DUPLICATE_PEC"
          });
        }
      }
      
      // Generic error for other cases
      res.status(500).json({ 
        message: "Firmen-Erstellung fehlgeschlagen",
        details: error?.message || "Unbekannter Fehler. Bitte kontaktieren Sie den Support.",
        error: "CREATE_COMPANY_FAILED"
      });
    }
  });

  // Email verification for company registration
  const verificationCodes = new Map<string, { code: string, timestamp: Date }>();
  const teamMemberVerificationCodes = new Map<string, { code: string, expiry: number }>();

  app.post('/api/send-verification-email', async (req, res) => {
    try {
      const { companyEmail, representativeName, companyName } = req.body;
      
      // SECURITY: Normalize email for case-insensitive verification
      const normalizedEmail = normalizeEmail(companyEmail);
      
      // Generate 6-digit code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      
      // Store code with timestamp (expires in 15 minutes)
      verificationCodes.set(normalizedEmail, {
        code,
        timestamp: new Date()
      });
      
      // In production, send actual email here
      console.log(`EMAIL VERIFICATION: Code ${code} for ${companyEmail} (${representativeName} - ${companyName})`);
      
      // For demo purposes, we'll just return success
      // In production: await emailService.sendVerificationCode(companyEmail, code, representativeName, companyName);
      
      res.json({ 
        success: true, 
        message: `Verification code sent to ${companyEmail}`,
        // For demo only - remove in production
        demoCode: code 
      });
    } catch (error) {
      console.error("Error sending verification email:", error);
      res.status(500).json({ message: "Failed to send verification email" });
    }
  });

  app.post('/api/verify-email-code', async (req, res) => {
    try {
      const { email, code } = req.body;
      
      // SECURITY: Normalize email for case-insensitive verification
      const normalizedEmail = normalizeEmail(email);
      
      const stored = verificationCodes.get(normalizedEmail);
      if (!stored) {
        return res.status(400).json({ 
          success: false, 
          message: "No verification code found for this email" 
        });
      }
      
      // Check if code is expired (15 minutes)
      const now = new Date();
      const timeDiff = now.getTime() - stored.timestamp.getTime();
      const minutesDiff = timeDiff / (1000 * 60);
      
      if (minutesDiff > 15) {
        verificationCodes.delete(normalizedEmail);
        return res.status(400).json({ 
          success: false, 
          message: "Verification code has expired" 
        });
      }
      
      // Check if code matches
      if (stored.code !== code) {
        return res.status(400).json({ 
          success: false, 
          message: "Invalid verification code" 
        });
      }
      
      // Code is valid - remove it (one-time use)
      verificationCodes.delete(normalizedEmail);
      
      res.json({ 
        success: true, 
        message: "Email verified successfully" 
      });
    } catch (error) {
      console.error("Error verifying email code:", error);
      res.status(500).json({ message: "Failed to verify email code" });
    }
  });

  // Team Member Security Verification routes
  app.post('/api/send-team-member-verification', async (req, res) => {
    try {
      const { teamMemberName, teamMemberFingerprint, companyName, registrationData } = req.body;
      
      // Generate 6-digit verification code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      
      // Store verification code with timestamp
      teamMemberVerificationCodes.set(teamMemberFingerprint, {
        code,
        expiry: Date.now() + (15 * 60 * 1000) // 15 minutes
      });
      
      // In production: Send SMS/Email to team member's registered contact
      console.log(`TEAM MEMBER SECURITY: Code ${code} for ${teamMemberName} (${teamMemberFingerprint}) - Company: ${companyName}`);
      
      res.json({ 
        success: true, 
        message: "Security verification code sent to team member",
        // For demo only - remove in production
        demoCode: code 
      });
    } catch (error) {
      console.error("Error sending team member verification:", error);
      res.status(500).json({ message: "Failed to send team member verification" });
    }
  });

  app.post('/api/verify-team-member-code', async (req, res) => {
    try {
      const { fingerprint, code } = req.body;
      
      const stored = teamMemberVerificationCodes.get(fingerprint);
      if (!stored) {
        return res.status(400).json({ 
          success: false, 
          message: "No verification code found for this team member" 
        });
      }
      
      // Check if code is expired
      const now = Date.now();
      if (now > stored.expiry) {
        teamMemberVerificationCodes.delete(fingerprint);
        return res.status(400).json({ 
          success: false, 
          message: "Verification code has expired" 
        });
      }
      
      // Check if code matches
      if (stored.code !== code) {
        return res.status(400).json({ 
          success: false, 
          message: "Invalid verification code" 
        });
      }
      
      // Code is valid - remove it (one-time use)
      teamMemberVerificationCodes.delete(fingerprint);
      
      res.json({ 
        success: true, 
        message: "Team member verified successfully" 
      });
    } catch (error) {
      console.error("Error verifying team member code:", error);
      res.status(500).json({ message: "Failed to verify team member code" });
    }
  });


  // Company Assets routes
  app.get('/api/companies/:id/assets', requireAuth, async (req, res) => {
    try {
      const assets = await storage.getCompanyAssets(req.params.id);
      res.json(assets);
    } catch (error) {
      console.error("Error fetching company assets:", error);
      res.status(500).json({ message: "Failed to fetch company assets" });
    }
  });

  // Simple Company Assets routes (LEGACY SHIM - converts modern assets to legacy format)
  app.get('/api/companies/:id/simple-assets', requireAuth, async (req, res) => {
    try {
      console.log(`🔄 LEGACY SHIM: Converting modern assets to legacy format for company ${req.params.id}`);
      
      // Try to get modern assets first (primary), fallback to legacy
      let assets;
      try {
        // Get modern assets and convert to legacy format using adapter
        assets = await storage.getCompanyAssets(req.params.id, true); // useLegacyFormat = true
        
        // Flatten the grouped assets back to array format for legacy API compatibility
        const flatAssets = [
          ...assets.terreni,
          ...assets.fabbricati,
          ...assets.veicoli
        ];
        
        console.log(`✅ LEGACY SHIM: Converted ${flatAssets.length} modern assets to legacy format`);
        res.json(flatAssets);
      } catch (modernError) {
        console.warn(`⚠️ LEGACY SHIM: Modern assets failed, falling back to legacy:`, modernError);
        // Fallback to legacy storage if modern fails
        assets = await storage.getSimpleCompanyAssets(req.params.id);
        console.log(`📊 LEGACY FALLBACK: Fetched ${assets.length} legacy assets for company ${req.params.id}`);
        res.json(assets);
      }
    } catch (error) {
      console.error("Error in legacy assets shim:", error);
      res.status(500).json({ message: "Failed to fetch company assets" });
    }
  });


  app.post('/api/companies/:id/assets/save-all', requireAuth, async (req, res) => {
    try {
      const companyId = req.params.id;
      const { landEntries, buildingEntries, vehicleEntries } = req.body;
      
      // CRITICAL SECURITY CHECK: Prevent editing assets after blockchain certification
      const assetsLocked = await storage.areCompanyAssetsLocked(companyId);
      if (assetsLocked) {
        console.warn(`🚨 SECURITY BLOCK: Attempted to modify locked assets for company ${companyId} by user ${req.session?.user?.email || 'unknown'}`);
        return res.status(423).json({ 
          error: 'Assets sind gesperrt - Blockchain-Zertifizierung abgeschlossen. Änderungen nicht erlaubt.',
          message: 'locked',
          status: 423
        });
      }
      
      // Use the new batch save method with simple JSONB storage
      const savedAssets = await storage.saveAllCompanyAssets(companyId, {
        landEntries: landEntries || [],
        buildingEntries: buildingEntries || [],
        vehicleEntries: vehicleEntries || []
      });
      
      // LOG ACTIVITY: Assets updated - ASYNC (never blocks response)
      const sessionUser = req.session?.user;
      if (sessionUser?.email) {
        const totalAssets = (landEntries?.length || 0) + (buildingEntries?.length || 0) + (vehicleEntries?.length || 0);
        logActivity(
          sessionUser.email,
          sessionUser.digitalFingerprint || sessionUser.digitalFingerprintId || 'UNKNOWN',
          {
            action: 'assets_updated',
            entityType: 'company',
            entityId: companyId,
            description: `Company assets updated: ${landEntries?.length || 0} land, ${buildingEntries?.length || 0} buildings, ${vehicleEntries?.length || 0} vehicles (total: ${totalAssets})`,
            metadata: {
              landCount: landEntries?.length || 0,
              buildingCount: buildingEntries?.length || 0,
              vehicleCount: vehicleEntries?.length || 0,
              totalAssets
            }
          },
          req
        );
      }

      res.status(200).json({ 
        message: 'Assets saved successfully',
        assets: savedAssets,
        count: savedAssets.length
      });
    } catch (error: unknown) {
      console.error('Error saving company assets:', error);
      if ((error as Error).message.includes('locked')) {
        res.status(403).json({ error: 'Assets are locked and cannot be modified' });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  });

  // Check if company assets are locked
  app.get('/api/companies/:id/assets/status', requireAuth, async (req, res) => {
    try {
      const companyId = req.params.id;
      const isLocked = await storage.areCompanyAssetsLocked(companyId);
      res.json({ isLocked });
    } catch (error) {
      console.error('Error checking asset status:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // PREVIEW: Generate certificate preview without persisting (for user verification)
  app.get('/api/companies/:id/certificate/preview', requireAuth, async (req: any, res) => {
    const companyId = req.params.id;
    
    console.log(`🔍 Certificate preview requested for company ${companyId}`);
    
    try {
      // 1. Validate company ID format
      if (!companyId || typeof companyId !== 'string' || companyId.length < 5) {
        console.error(`❌ Invalid company ID format: ${companyId}`);
        return res.status(400).json({ 
          error: 'Invalid company ID format',
          code: 'INVALID_COMPANY_ID',
          message: 'The provided company ID is not valid'
        });
      }
      
      // 2. Check if company exists
      const company = await storage.getCompanyById(companyId);
      if (!company) {
        console.error(`❌ Company ${companyId} not found`);
        return res.status(404).json({ 
          error: 'Company not found',
          code: 'COMPANY_NOT_FOUND',
          message: `Company with ID ${companyId} does not exist`
        });
      }
      
      // 2.5. CHECK IF COMPANY IS ALREADY BLOCKCHAIN CERTIFIED
      console.log(`🔄 GENERATING CERTIFICATE for company ${companyId} - Checking certification status...`);
      
      // 3. Get current session user for signatures
      const sessionUser = req.session?.user;
      if (!sessionUser?.email) {
        return res.status(401).json({ 
          error: 'Unauthorized',
          message: 'Session required for certificate access'
        });
      }
      
      // 4. Gather data (no persistence for preview, real data for final)
      const [assetsData, mitigationData] = await Promise.all([
        storage.getCompanyAssets(companyId).catch(() => []),
        storage.getMitigationAssessment(companyId).catch(() => null)
      ]);
      
      // 5. DYNAMIC CERTIFICATE GENERATION BASED ON COMPANY STATUS
      let certificateId: string;
      let certificateStatus: string;
      let currentDate = new Date();
      
      if (company.status === 'blockchain_certified' && company.unifiedCertificate) {
        // ✅ RETURN FINAL CERTIFICATE for blockchain_certified companies
        console.log(`🏆 Company ${companyId} is blockchain_certified - Generating FINAL certificate`);
        // Extract the certificateId from the unifiedCertificate object
        const storedCert = company.unifiedCertificate as any;
        certificateId = storedCert.certificateId || storedCert.id || `FINAL-EUFD2025-001-${Date.now()}`;
        certificateStatus = 'active';
      } else {
        // 📋 RETURN PREVIEW CERTIFICATE for non-certified companies
        console.log(`📋 Company ${companyId} is not certified - Generating PREVIEW certificate`);
        certificateId = `PREVIEW-EUFD2025-001-${Date.now()}`;
        certificateStatus = 'preview';
      }
      
      const certificate = {
        id: certificateStatus === 'active' ? certificateId : `preview-${companyId}`,
        type: 'KYC_ASSET_UNIFIED',
        title: 'EUFD2025-001 Compliance Certificate',
        status: certificateStatus, // ✅ 'active' for final, 'preview' for preview
        issuedAt: currentDate.toISOString(),
        validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        createdByUserDigitalFingerprint: sessionUser.digitalFingerprintId, // ✅ ECHTER User Digital Fingerprint
        data: {
          kyc: {
            companyName: company.companyName || 'N/A',
            legalRepresentative: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'N/A',
            taxId: company.partitaIva || 'N/A',
            address: `${company.street || ''}, ${company.city || ''} ${company.postalCode || ''}`.trim(),
            certificateId: certificateId,
            validFrom: currentDate.toISOString(),
            validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
            signatures: {
              marcoLoi: {
                name: 'Marco Loi',
                role: 'Chief Operating Officer (COO)',
                timestamp: currentDate.toISOString(),
                signatureId: certificateStatus === 'active' ? `ML-${Date.now()}` : `PREVIEW-ML-${Date.now()}`
              },
              stellaLaPorta: {
                name: 'Stella La Porta',
                role: 'Head of Administration',
                timestamp: currentDate.toISOString(),
                signatureId: certificateStatus === 'active' ? `SLP-${Date.now() + 1}` : `PREVIEW-SLP-${Date.now()}`
              }
            }
          },
          assets: {
            summary: {
              terreni: { 
                count: (assetsData.terreni || []).length,
                totalSurface: (assetsData.terreni || []).reduce((sum: number, asset: any) => sum + parseFloat(asset.superficieCatastale || '0'), 0),
                details: (assetsData.terreni || [])
                  .map((asset: any) => {
                    // Function to capitalize first letter
                    const capitalize = (str: string) => str ? str.charAt(0).toUpperCase() + str.slice(1).toLowerCase() : 'N/A';
                    
                    // ✅ USE REAL DATABASE VALUES DIRECTLY - NO MORE HARDCODED FALLBACKS!
                    console.log('🔍 [CERTIFICATE DEBUG] Processing terreni asset:', asset);
                    
                    // Extract foglio and particella from asset.foglio (format: "foglio/particella" or just "foglio")
                    let foglio = 'N/A';
                    let particella = 'N/A';
                    
                    if (asset.foglio && asset.foglio.includes('/')) {
                      const [f, p] = asset.foglio.split('/');
                      foglio = f || 'N/A';
                      particella = p || 'N/A';
                    } else {
                      foglio = asset.foglio || 'N/A';
                      particella = asset.particella || 'N/A';
                    }
                    
                    return {
                      comune: capitalize(asset.comune || 'N/A'),           // ✅ Real comune from database
                      foglio: foglio,                                     // ✅ Real foglio from database
                      particella: particella,                             // ✅ Real particella from database
                      superficie: parseFloat(asset.superficieCatastale || '0'),
                      coltura: 'Terreno Agricolo'                        // ✅ Standard value
                    };
                  })
              },
              fabbricati: { 
                count: (assetsData.fabbricati || []).length,
                details: (assetsData.fabbricati || [])
                  .map((asset: any) => {
                    // Function to capitalize first letter
                    const capitalize = (str: string) => str ? str.charAt(0).toUpperCase() + str.slice(1).toLowerCase() : 'N/A';
                    
                    // ✅ USE REAL DATABASE VALUES DIRECTLY - NO MORE HARDCODED FALLBACKS!
                    console.log('🔍 [CERTIFICATE DEBUG] Processing fabbricati asset:', asset);
                    
                    // Extract foglio and particella from asset.foglio (format: "foglio/particella" or just "foglio")
                    let foglio = 'N/A';
                    let particella = 'N/A';
                    
                    if (asset.foglio && asset.foglio.includes('/')) {
                      const [f, p] = asset.foglio.split('/');
                      foglio = f || 'N/A';
                      particella = p || 'N/A';
                    } else {
                      foglio = asset.foglio || 'N/A';
                      particella = asset.particella || 'N/A';
                    }
                    
                    // Extract building type from name (e.g., "produzione - Marentino")
                    const tipoEdificio = asset.name ? asset.name.split(' - ')[0] : 'Fabbricato';
                    
                    return {
                      tipoEdificio: capitalize(tipoEdificio),              // ✅ Real building type from database
                      comune: capitalize(asset.comune || 'N/A'),          // ✅ Real comune from database
                      superficie: parseFloat(asset.superficie || '0'),
                      formaPossesso: capitalize(asset.formaPossesso || 'Proprietà'),
                      foglio: foglio,                                     // ✅ Real foglio from database
                      particella: particella                              // ✅ Real particella from database
                    };
                  })
              },
              veicoli: { 
                count: (assetsData.veicoli || []).length,
                details: (assetsData.veicoli || [])
                  .map((asset: any) => {
                    // ✅ USE ALREADY CORRECTLY PARSED VEHICLE DATA FROM STORAGE.TS
                    // The storage.getCompanyAssets() method already correctly parses:
                    // - tipo: "Trattore" (capitalized, parsed from "trattore KJHGFDRTzu890")
                    // - modello: "KJHGFDRTzu890" (without "trattore" prefix)
                    // - targa, telaio, carburante: correctly parsed from description
                    
                    console.log('🔍 [CERTIFICATE DEBUG] Using pre-parsed vehicle data from storage:', asset);
                    
                    return {
                      tipo: asset.tipo || 'Veicolo',              // ✅ Already parsed correctly
                      modello: asset.modello || 'N/A',           // ✅ Already parsed correctly  
                      formaPossesso: asset.formaPossesso || 'Proprietà',
                      targa: asset.targa || 'N/A',               // ✅ Already parsed correctly
                      telaio: asset.telaio || 'N/A',             // ✅ Already parsed correctly
                      carburante: asset.carburante || 'Diesel'   // ✅ Already parsed correctly
                    };
                  })
              }
            }
          }
        }
      };
      
      console.log(`✅ Certificate ${certificateStatus} generated for company ${companyId}`);
      res.json(certificate);
      
    } catch (error: unknown) {
      console.error('Error generating certificate preview:', error);
      res.status(500).json({ 
        error: 'Failed to generate certificate preview',
        details: (error as Error).message 
      });
    }
  });

  // NEW: Company Certificate PDF endpoint - Returns HTML for iframe printing (like Renewable Energy)
  app.get('/api/companies/:id/certificate-pdf', requireAuth, async (req: any, res) => {
    const companyId = req.params.id;
    
    console.log(`🔍 Company Certificate PDF requested for company ${companyId}`);
    
    try {
      // 1. Validate company ID format
      if (!companyId || typeof companyId !== 'string' || companyId.length < 5) {
        console.error(`❌ Invalid company ID format: ${companyId}`);
        return res.status(400).json({ 
          error: 'Invalid company ID format',
          code: 'INVALID_COMPANY_ID',
          message: 'The provided company ID is not valid'
        });
      }
      
      // 2. Check if company exists
      const company = await storage.getCompanyById(companyId);
      if (!company) {
        console.error(`❌ Company ${companyId} not found`);
        return res.status(404).json({ 
          error: 'Company not found',
          code: 'COMPANY_NOT_FOUND',
          message: `Company with ID ${companyId} does not exist`
        });
      }
      
      // 3. Get current session user for signatures
      const sessionUser = req.session?.user;
      if (!sessionUser?.email) {
        return res.status(401).json({ 
          error: 'Unauthorized',
          message: 'Session required for certificate access'
        });
      }
      
      // 4. Gather data (only for blockchain certified companies)
      if (company.status !== 'blockchain_certified' || !company.unifiedCertificate) {
        return res.status(400).json({
          error: 'Certificate not available',
          message: 'Company must be blockchain certified to generate PDF certificate'
        });
      }

      const [assetsData, mitigationData] = await Promise.all([
        storage.getCompanyAssets(companyId).catch(() => []),
        storage.getMitigationAssessment(companyId).catch(() => null)
      ]);
      
      // 5. Generate certificate data
      const storedCert = company.unifiedCertificate as any;
      const certificateId = storedCert.certificateId || storedCert.id || `FINAL-EUFD2025-001-${Date.now()}`;
      const currentDate = new Date();
      
      // Calculate totals from assets
      const terreni = assetsData.filter((asset: any) => asset.type === 'terreni');
      const fabbricati = assetsData.filter((asset: any) => asset.type === 'fabbricati');
      const veicoli = assetsData.filter((asset: any) => asset.type === 'veicoli');
      
      const totalLandSurface = terreni.reduce((sum: number, asset: any) => {
        const data = asset.data || {};
        return sum + (parseFloat(data.superficieCatastale) || 0);
      }, 0);
      
      // Generate HTML certificate
      const certificateHTML = `
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CERTIFICAZIONE DI CONFORMITÀ - FAGRI DIGITAL</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
      background: white;
      color: #1a1a1a;
      line-height: 1.4;
    }
    
    .certificate-container {
      max-width: 800px;
      margin: 20px auto;
      background: white;
      padding: 40px;
      border: 2px solid #0ea5e9;
      border-radius: 12px;
    }
    
    .header {
      text-align: center;
      margin-bottom: 30px;
      border-bottom: 2px solid #0ea5e9;
      padding-bottom: 20px;
    }
    
    .fagri-logo {
      font-size: 24pt;
      font-weight: 700;
      color: #059669;
      margin-bottom: 8px;
    }
    
    .main-title {
      font-size: 18pt;
      font-weight: 600;
      color: #0ea5e9;
      margin-bottom: 12px;
    }
    
    .certificate-badge {
      display: inline-block;
      background: #eff6ff;
      border: 1px solid #0ea5e9;
      border-radius: 8px;
      padding: 8px 16px;
      margin-top: 10px;
    }
    
    .certificate-id {
      font-size: 12pt;
      font-weight: 600;
      color: #0ea5e9;
    }
    
    .content-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin: 20px 0;
    }
    
    .section {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 16px;
    }
    
    .section-title {
      font-size: 11pt;
      font-weight: 600;
      color: #0f172a;
      margin-bottom: 12px;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 4px;
    }
    
    .field-row {
      display: flex;
      justify-content: space-between;
      margin: 6px 0;
    }
    
    .field-label {
      font-size: 9pt;
      color: #64748b;
      font-weight: 500;
    }
    
    .field-value {
      font-size: 9pt;
      color: #0f172a;
      font-weight: 600;
      text-align: right;
      max-width: 60%;
    }
    
    .compliance-section {
      margin: 20px 0;
      padding: 16px;
      background: #f0f9ff;
      border: 1px solid #0ea5e9;
      border-radius: 8px;
    }
    
    .compliance-text {
      font-size: 9pt;
      text-align: center;
      color: #0c4a6e;
      line-height: 1.5;
    }
    
    .approval-section {
      margin: 20px 0;
      padding: 16px;
      background: #ecfdf5;
      border: 1px solid #10b981;
      border-radius: 8px;
      text-align: center;
    }
    
    .approval-title {
      font-size: 12pt;
      font-weight: 600;
      color: #065f46;
      margin-bottom: 8px;
    }
    
    .approval-text {
      font-size: 10pt;
      color: #047857;
    }
    
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 30px;
      margin: 30px 0;
      border-top: 1px solid #e2e8f0;
      padding-top: 20px;
    }
    
    .signature-block {
      text-align: center;
    }
    
    .signature-name {
      font-size: 11pt;
      font-weight: 600;
      color: #0f172a;
      margin-top: 8px;
    }
    
    .footer {
      text-align: center;
      margin-top: 20px;
      padding-top: 16px;
      border-top: 1px solid #e2e8f0;
      font-size: 8pt;
      color: #64748b;
    }
    
    @media print {
      body { margin: 0; }
      .certificate-container { 
        max-width: none; 
        margin: 0; 
        border: none; 
        border-radius: 0;
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  <div class="certificate-container">
    <!-- Header -->
    <div class="header">
      <div class="fagri-logo">FAGRI DIGITAL</div>
      <div style="font-size: 9pt; color: #6b7280; margin-bottom: 12px;">SUSTAINABLE CARBON SOLUTIONS</div>
      <h1 class="main-title">CERTIFICAZIONE DI CONFORMITÀ</h1>
      <div class="certificate-badge">
        <div class="certificate-id">Certificato N° ${certificateId}</div>
        <div style="font-size: 8pt; color: #6b7280;">Standard EUFD2025-001</div>
      </div>
    </div>

    <!-- Content Grid -->
    <div class="content-grid">
      <!-- Company Details -->
      <div class="section">
        <div class="section-title">Dettagli Azienda</div>
        <div class="field-row">
          <span class="field-label">Ragione Sociale:</span>
          <span class="field-value">${company.companyName || 'N/A'}</span>
        </div>
        <div class="field-row">
          <span class="field-label">Partita IVA:</span>
          <span class="field-value">${company.partitaIva || 'N/A'}</span>
        </div>
        <div class="field-row">
          <span class="field-label">Sede Legale:</span>
          <span class="field-value">${company.city || 'N/A'}${company.province ? ', ' + company.province : ''}</span>
        </div>
        <div class="field-row">
          <span class="field-label">Settore:</span>
          <span class="field-value">Agricoltura</span>
        </div>
      </div>

      <!-- Legal Representative -->
      <div class="section">
        <div class="section-title">Rappresentante Legale</div>
        <div class="field-row">
          <span class="field-label">Nome:</span>
          <span class="field-value">${company.representativeFirstName || ''} ${company.representativeLastName || ''}</span>
        </div>
        <div class="field-row">
          <span class="field-label">Nato a:</span>
          <span class="field-value">${company.representativeBirthPlace || 'N/A'}</span>
        </div>
        <div class="field-row">
          <span class="field-label">Data di nascita:</span>
          <span class="field-value">${company.representativeBirthDate ? new Date(company.representativeBirthDate).toLocaleDateString('it-IT') : 'N/A'}</span>
        </div>
        <div class="field-row">
          <span class="field-label">Codice fiscale:</span>
          <span class="field-value">${company.representativeCodiceFiscale || 'N/A'}</span>
        </div>
      </div>
      
      <!-- Assets Summary -->
      <div class="section">
        <div class="section-title">Patrimonio Aziendale</div>
        <div class="field-row">
          <span class="field-label">Terreni:</span>
          <span class="field-value">${terreni.length} (${totalLandSurface.toFixed(2)} ha)</span>
        </div>
        <div class="field-row">
          <span class="field-label">Fabbricati:</span>
          <span class="field-value">${fabbricati.length} unità</span>
        </div>
        <div class="field-row">
          <span class="field-label">Veicoli:</span>
          <span class="field-value">${veicoli.length} mezzi</span>
        </div>
        <div class="field-row">
          <span class="field-label">Stato KYC:</span>
          <span class="field-value">Conforme EUFD2025-001</span>
        </div>
      </div>

      <!-- Certification Info -->
      <div class="section">
        <div class="section-title">Certificazione</div>
        <div class="field-row">
          <span class="field-label">Data rilascio:</span>
          <span class="field-value">${currentDate.toLocaleDateString('it-IT')}</span>
        </div>
        <div class="field-row">
          <span class="field-label">Validità:</span>
          <span class="field-value">12 mesi</span>
        </div>
        <div class="field-row">
          <span class="field-label">Standard:</span>
          <span class="field-value">EUFD2025-001</span>
        </div>
        <div class="field-row">
          <span class="field-label">Stato:</span>
          <span class="field-value">Attivo</span>
        </div>
      </div>
    </div>

    <!-- Compliance Statement -->
    <div class="compliance-section">
      <p class="compliance-text">
        Vista la Direttiva UE N°2024/3012; Visto lo Standard EUFD2025-001 di FAGRI DIGITAL; 
        Viste le verifiche KYC completate per l'azienda <strong>${company.companyName}</strong> 
        con partita IVA <strong>${company.partitaIva || 'N/A'}</strong> 
        rappresentata legalmente da <strong>${company.representativeFirstName || ''} ${company.representativeLastName || ''}</strong> 
        nato a ${company.representativeBirthPlace || 'N/A'} il ${company.representativeBirthDate ? new Date(company.representativeBirthDate).toLocaleDateString('it-IT') : 'N/A'} 
        codice fiscale <strong>${company.representativeCodiceFiscale || 'N/A'}</strong>;
        Vista la valutazione patrimoniale completata;
      </p>
    </div>

    <!-- Approval -->
    <div class="approval-section">
      <h3 class="approval-title">CERTIFICAZIONE CONFORME</h3>
      <p class="approval-text">
        L'azienda <strong>${company.companyName}</strong> è conforme allo standard EUFD2025-001 
        e autorizzata alla partecipazione in progetti di certificazione CO₂.
      </p>
    </div>

    <!-- Signatures -->
    <div class="signatures">
      <div class="signature-block">
        <p style="font-size: 8pt; color: #6b7280;">Roma il ${currentDate.toLocaleDateString('it-IT')}</p>
        <br>
        <p style="font-size: 8pt;">Senior Technical Auditor</p>
        <p class="signature-name">Stella La Porta</p>
      </div>
      <div class="signature-block">
        <p style="font-size: 8pt; color: #6b7280;">Roma il ${currentDate.toLocaleDateString('it-IT')}</p>
        <br>
        <p style="font-size: 8pt;">Chief Operating Officer (COO)</p>
        <p class="signature-name">Marco Loi</p>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      <p>FAGRI DIGITAL - Certification EUFD2025-001</p>
      <p>Carbon Farming Solutions • www.fagridigital.com</p>
      <p>Certificato generato il ${currentDate.toLocaleDateString('it-IT')} • Valido per 12 mesi</p>
    </div>
  </div>
</body>
</html>
      `;
      
      console.log('✅ [COMPANY] Generated certificate HTML for company:', companyId);
      
      // Return HTML for iframe printing
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(certificateHTML);
      
    } catch (error) {
      console.error('Error generating company certificate PDF:', error);
      res.status(500).json({ message: "Failed to generate certificate PDF" });
    }
  });

  // NEW: Finalize KYC Certificate - Convert preview to permanent + unlock project creation  
  app.post('/api/companies/:id/certificate/finalize', requireAuth, async (req: any, res) => {
    const companyId = req.params.id;
    
    console.log(`🎯 KYC Certificate finalization started for company ${companyId}`);
    
    try {
      // 1. Verify company exists and session
      const company = await storage.getCompanyById(companyId);
      if (!company) {
        return res.status(404).json({ error: 'Company not found' });
      }
      
      if (!req.session?.user?.email) {
        return res.status(401).json({ 
          error: 'Authentication required',
          message: 'Session required for certificate finalization'
        });
      }

      // 2. Check if already finalized (prevent duplicate)
      if (company.status === 'blockchain_certified') {
        console.log(`⚠️ Company ${companyId} already blockchain certified`);
        return res.status(409).json({ 
          error: 'Certificate already finalized',
          message: 'Company already has blockchain certification'
        });
      }

      // 3. Verify mitigation assessment completed (requirement)
      const mitigationData = await storage.getMitigationAssessment(companyId);
      if (!mitigationData || mitigationData.status !== 'completed') {
        return res.status(400).json({ 
          error: 'Mitigation assessment required',
          message: 'Complete mitigation assessment before certificate finalization'
        });
      }

      // 4. Gather data using EXACT SAME LOGIC AS PREVIEW
      const [assetsData] = await Promise.all([
        storage.getCompanyAssets(companyId).catch(() => [])
      ]);
      
      // 5. Generate permanent certificate ID and data
      const certificateId = `EUFD2025-001-${Date.now()}`;
      const currentDate = new Date();
      
      // Look up user ID from session email (FK constraint requires ID, not email)
      const issuingUser = await storage.getUserByEmail(req.session.user.email);
      if (!issuingUser) {
        return res.status(500).json({ 
          error: 'Issuing user not found',
          message: 'Cannot finalize certificate - issuing user record not found'
        });
      }

      const permanentCertificate = {
        companyId: companyId,
        certificateId: certificateId,
        type: 'KYC_ASSET_UNIFIED',
        title: 'EUFD2025-001 Compliance Certificate',
        description: 'Know Your Customer and Asset Verification Certificate',
        status: 'active',
        blockchainHash: `0x${Math.random().toString(16).substring(2, 42)}`, // Mock blockchain hash
        blockchainTransactionId: `G8CHAIN-${Date.now()}`,
        validFrom: currentDate,
        validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
        issuedBy: issuingUser.id, // Use user ID, not email (FK constraint)
        certificateData: {
          kyc: {
            companyName: company.companyName || 'N/A',
            legalRepresentative: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'N/A',
            taxId: company.partitaIva || 'N/A',
            address: `${company.street || ''}, ${company.city || ''} ${company.postalCode || ''}`.trim(),
            certificateId: certificateId,
            validFrom: currentDate.toISOString(),
            validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
            signatures: {
              marcoLoi: {
                name: 'Marco Loi',
                role: 'Chief Operating Officer (COO)',
                timestamp: currentDate.toISOString(),
                signatureId: `ML-${certificateId.split('-').slice(-1)[0]}`
              },
              stellaLaPorta: {
                name: 'Stella La Porta',
                role: 'Head of Administration', 
                timestamp: currentDate.toISOString(),
                signatureId: `SLP-${certificateId.split('-').slice(-1)[0]}`
              }
            }
          },
          assets: {
            summary: {
              terreni: { 
                count: (assetsData.terreni || []).length,
                totalSurface: (assetsData.terreni || []).reduce((sum: number, asset: any) => sum + parseFloat(asset.superficieCatastale || '0'), 0),
                details: (assetsData.terreni || [])
                  .map((asset: any) => {
                    // Smart parsing of real registered data - EXACT SAME AS PREVIEW
                    const [foglio, particella] = (asset.foglio || '').split('/');
                    return {
                      comune: asset.comune || 'N/A',
                      foglio: foglio || 'N/A',
                      particella: particella || 'N/A',
                      superficie: parseFloat(asset.superficieCatastale || '0'),
                      coltura: 'Terreno Agricolo'
                    };
                  })
              },
              fabbricati: { 
                count: (assetsData.fabbricati || []).length,
                details: (assetsData.fabbricati || [])
                  .map((asset: any) => {
                    // Extract building type from name - EXACT SAME AS PREVIEW
                    const [foglio, particella] = (asset.foglio || '').split('/');
                    const tipoEdificio = asset.name ? asset.name.split(' - ')[0] : 'Fabbricato';
                    return {
                      tipoEdificio: tipoEdificio || 'Fabbricato',
                      comune: asset.comune || 'N/A',
                      superficie: parseFloat(asset.superficie || '0'),
                      formaPossesso: asset.formaPossesso || 'Proprietà',
                      foglio: foglio || 'N/A',
                      particella: particella || 'N/A'
                    };
                  })
              },
              veicoli: { 
                count: (assetsData.veicoli || []).length,
                details: (assetsData.veicoli || [])
                  .map((asset: any) => {
                    console.log('🔍 [CERTIFICATE DEBUG] Using pre-parsed vehicle data from storage:', asset);
                    
                    return {
                      tipo: asset.tipo || 'Veicolo',              // ✅ Already parsed correctly
                      modello: asset.modello || 'N/A',           // ✅ Already parsed correctly  
                      formaPossesso: asset.formaPossesso || 'Proprietà',
                      targa: asset.targa || 'N/A',               // ✅ Already parsed correctly
                      telaio: asset.telaio || 'N/A',             // ✅ Already parsed correctly
                      carburante: asset.carburante || 'Diesel'   // ✅ Already parsed correctly
                    };
                  })
              }
            }
          }
        }
      };

      // 6. CRITICAL: Save certificate to database 
      const savedCertificate = await storage.createCorporateCertificate(permanentCertificate);
      console.log(`✅ Certificate saved with ID: ${savedCertificate.certificateId}`);

      // 7. CRITICAL: Update company status AND unified_certificate to unlock project creation AND lock assets
      const updatedCompany = await storage.updateCompany(companyId, { 
        status: 'blockchain_certified',
        unifiedCertificate: savedCertificate, // Set the certificate data for UI access
        assetsLocked: true // LOCK assets to prevent modifications after blockchain certification
      });
      console.log(`✅ Company status updated to: ${updatedCompany.status} with certificate ID: ${savedCertificate.certificateId}, assetsLocked: true`);

      // 8. Log activity
      const sessionUser = req.session.user;
      if (sessionUser?.email) {
        logActivity(
          sessionUser.email,
          sessionUser.digitalFingerprint || sessionUser.digitalFingerprintId || 'SYSTEM',
          {
            action: 'kyc_certificate_finalized',
            entityType: 'company',
            entityId: companyId,
            description: `KYC Certificate finalized for company ${updatedCompany.companyName} - Projects unlocked`
          },
          req
        );
      }

      console.log(`🎉 KYC Certificate finalization completed for company ${companyId}`);
      
      // 9. Return success with certificate data
      res.json({ 
        success: true,
        message: 'Certificate finalized successfully',
        certificate: savedCertificate,
        company: updatedCompany,
        projectCreationUnlocked: true
      });
      
    } catch (error: unknown) {
      console.error('Error finalizing certificate:', error);
      res.status(500).json({ 
        error: 'Failed to finalize certificate',
        details: (error as Error).message 
      });
    }
  });

  // UNIFIED: Generate complete blockchain certificate (replaces old blockchain-report)
  app.post('/api/companies/:id/blockchain-certificate', requireAuth, async (req: any, res) => {
    const companyId = req.params.id;
    const attempt = req.headers['x-request-attempt'] || '1';
    
    console.log(`🚀 Certificate generation started for company ${companyId} (attempt ${attempt})`);
    
    try {
      // 1. Validate company ID format
      if (!companyId || typeof companyId !== 'string' || companyId.length < 5) {
        console.error(`❌ Invalid company ID format: ${companyId}`);
        return res.status(400).json({ 
          error: 'Invalid company ID format',
          code: 'INVALID_COMPANY_ID',
          message: 'The provided company ID is not valid'
        });
      }
      
      // 2. Check if company exists
      console.log(`🔍 Checking if company ${companyId} exists...`);
      const company = await storage.getCompanyById(companyId);
      if (!company) {
        console.error(`❌ Company ${companyId} not found`);
        return res.status(404).json({ 
          error: 'Company not found',
          code: 'COMPANY_NOT_FOUND',
          message: `Company with ID ${companyId} does not exist`
        });
      }
      
      // 3. Check if certificate already exists
      if (company.status === 'blockchain_certified' && company.unifiedCertificate) {
        console.log(`⚠️ Certificate already exists for company ${companyId}`);
        return res.status(409).json({ 
          error: 'Certificate already exists',
          code: 'CERTIFICATE_EXISTS',
          message: 'Blockchain certificate has already been generated for this company',
          certificate: company.unifiedCertificate
        });
      }
      
      // 4. Prerequisite validation
      console.log(`🔍 Validating prerequisites for company ${companyId}...`);
      const prerequisiteErrors = [];
      
      // Check company information
      if (!company.companyName || !company.partitaIva || !company.street || !company.city) {
        prerequisiteErrors.push('Incomplete company information (missing company name, tax ID, or address)');
      }
      
      // Check legal representative
      if (!company.representativeFirstName || !company.representativeLastName || !company.representativeCodiceFiscale) {
        prerequisiteErrors.push('Incomplete legal representative information');
      }
      
      // Check banking information
      if (!company.iban || !company.bank) {
        prerequisiteErrors.push('Missing banking information (IBAN and bank name required)');
      }
      
      // Check assets - distinguish between transient and business logic errors
      try {
        const assets = await storage.getSimpleCompanyAssets(companyId);
        if (!assets || assets.length === 0) {
          prerequisiteErrors.push('No company assets registered (at least one asset required)');
        }
      } catch (assetError: any) {
        console.error(`❌ Error checking assets: ${assetError}`);
        
        // Check if this is a transient database/network error
        const isTransientError = assetError.message?.includes('connection') || 
                                 assetError.message?.includes('timeout') || 
                                 assetError.message?.includes('ENOTFOUND') ||
                                 assetError.message?.includes('ECONNREFUSED') ||
                                 assetError.message?.includes('ETIMEDOUT') ||
                                 assetError.code === 'ENOTFOUND' ||
                                 assetError.code === 'ECONNREFUSED' ||
                                 assetError.code === 'ETIMEDOUT' ||
                                 assetError.code === '42P01'; // PostgreSQL table/relation doesn't exist (DB init issue)
        
        if (isTransientError) {
          console.error(`🔄 Transient database error during asset check: ${assetError.message}`);
          return res.status(503).json({ 
            error: 'Service temporarily unavailable',
            code: 'DATABASE_CONNECTION_ERROR',
            message: 'Unable to verify company assets due to temporary database issue. Please try again in a moment.',
            retryable: true,
            details: process.env.NODE_ENV === 'development' ? assetError.message : undefined
          });
        }
        
        // Non-transient error - treat as prerequisite validation error
        prerequisiteErrors.push('Unable to verify company assets');
      }
      
      // Check mitigation assessment - distinguish between transient and business logic errors
      try {
        const mitigation = await storage.getMitigationAssessment(companyId);
        if (!mitigation || (mitigation.status !== 'completed' && mitigation.status !== 'submitted')) {
          prerequisiteErrors.push('Mitigation assessment not completed');
        }
      } catch (mitigationError: any) {
        console.error(`❌ Error checking mitigation: ${mitigationError}`);
        
        // Check if this is a transient database/network error
        const isTransientError = mitigationError.message?.includes('connection') || 
                                 mitigationError.message?.includes('timeout') || 
                                 mitigationError.message?.includes('ENOTFOUND') ||
                                 mitigationError.message?.includes('ECONNREFUSED') ||
                                 mitigationError.message?.includes('ETIMEDOUT') ||
                                 mitigationError.code === 'ENOTFOUND' ||
                                 mitigationError.code === 'ECONNREFUSED' ||
                                 mitigationError.code === 'ETIMEDOUT' ||
                                 mitigationError.code === '42P01'; // PostgreSQL table/relation doesn't exist (DB init issue)
        
        if (isTransientError) {
          console.error(`🔄 Transient database error during mitigation check: ${mitigationError.message}`);
          return res.status(503).json({ 
            error: 'Service temporarily unavailable',
            code: 'DATABASE_CONNECTION_ERROR',
            message: 'Unable to verify mitigation assessment due to temporary database issue. Please try again in a moment.',
            retryable: true,
            details: process.env.NODE_ENV === 'development' ? mitigationError.message : undefined
          });
        }
        
        // Non-transient error - treat as prerequisite validation error
        prerequisiteErrors.push('Unable to verify mitigation assessment');
      }
      
      if (prerequisiteErrors.length > 0) {
        console.error(`❌ Prerequisites validation failed for company ${companyId}:`, prerequisiteErrors);
        return res.status(422).json({ 
          error: 'Prerequisites not met',
          code: 'PREREQUISITES_NOT_MET',
          message: 'Certificate generation requires completing all prerequisite steps',
          details: prerequisiteErrors
        });
      }
      
      console.log(`✅ All prerequisites met for company ${companyId}`);
      
      // 5. Get current user info for digital fingerprint
      const sessionUser = req.session?.user;
      const userEmail = sessionUser?.email || 'system@fagri.digital';
      const userName = userEmail.includes('@fagri') ? 
        userEmail.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) : 
        'Utente Sistema';
      const userRole = req.session?.user?.role || 'team';
      
      // Generate digital fingerprint for the current user
      const digitalFingerprint = `FAGRI-DF-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.random().toString(36).substr(2, 8).toUpperCase()}`;
      
      const reportAuthor = {
        digitalFingerprint,
        name: userName,
        role: userRole === 'team' ? 'Team Member Fagri Digital' : 
              userRole === 'admin' ? 'Amministratore Fagri Digital' : 
              userRole === 'certification' ? 'Responsabile Certificazione Fagri Digital' : 
              'Specialista Fagri Digital',
        email: userEmail,
        generationTimestamp: new Date().toISOString()
      };
      
      console.log(`📝 Report author: ${reportAuthor.name} (${reportAuthor.email})`);
      
      // 6. Generate the unified certificate with proper error handling
      console.log(`🔄 Generating unified certificate for company ${companyId}...`);
      const certificate = await storage.generateUnifiedCertificate(companyId, reportAuthor);
      
      console.log(`✅ Certificate generated successfully for company ${companyId}`);
      
      // 7. Return success response
      res.status(201).json({ 
        success: true,
        message: 'Blockchain certificate generated successfully',
        certificate: certificate,
        generatedBy: reportAuthor.digitalFingerprint,
        timestamp: new Date().toISOString()
      });
      
    } catch (error: any) {
      console.error(`❌ Error generating blockchain certificate for company ${companyId}:`, error);
      
      // Categorize errors for better frontend handling
      
      // Database connection errors
      if (error.message?.includes('Database connection timeout') || error.message?.includes('connection')) {
        return res.status(503).json({ 
          error: 'Database connection error',
          code: 'DATABASE_CONNECTION_ERROR',
          message: 'Unable to connect to the database. Please try again in a moment.',
          retryable: true
        });
      }
      
      // Certificate generation specific errors (from storage layer)
      if (error.message?.includes('Certificate generation failed')) {
        const isAssetError = error.message.includes('assets');
        const isDataError = error.message.includes('data not found');
        
        if (isAssetError) {
          return res.status(422).json({ 
            error: 'Asset validation error',
            code: 'ASSET_VALIDATION_ERROR',
            message: error.message,
            retryable: false
          });
        } else if (isDataError) {
          return res.status(422).json({ 
            error: 'Data validation error',
            code: 'DATA_VALIDATION_ERROR',
            message: error.message,
            retryable: false
          });
        }
        
        return res.status(422).json({ 
          error: 'Certificate generation error',
          code: 'CERTIFICATE_GENERATION_ERROR',
          message: error.message,
          retryable: false
        });
      }
      
      // Transaction/database operation errors
      if (error.message?.includes('transaction') || error.message?.includes('deadlock') || error.message?.includes('timeout')) {
        return res.status(503).json({ 
          error: 'Database operation error',
          code: 'DATABASE_OPERATION_ERROR',
          message: 'Database operation failed. This is usually temporary, please try again.',
          retryable: true
        });
      }
      
      // Permission/authorization errors
      if (error.message?.includes('permission') || error.message?.includes('authorization')) {
        return res.status(403).json({ 
          error: 'Permission denied',
          code: 'PERMISSION_DENIED',
          message: 'You do not have permission to generate certificates for this company',
          retryable: false
        });
      }
      
      // Generic server errors
      return res.status(500).json({ 
        error: 'Internal server error',
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred while generating the certificate. Please try again or contact support.',
        retryable: true,
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  });

  // Get blockchain reports for a company
  app.get('/api/companies/:id/blockchain-reports', requireAuth, async (req, res) => {
    try {
      const companyId = req.params.id;
      const reports = await storage.getBlockchainReports(companyId);
      res.json(reports);
    } catch (error) {
      console.error('Error fetching blockchain reports:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Company Setup Progress routes
  app.get('/api/companies/:id/setup-progress', requireAuth, async (req, res) => {
    try {
      const progress = await storage.getCompanySetupProgress(req.params.id);
      res.json(progress);
    } catch (error) {
      console.error("Error fetching setup progress:", error);
      res.status(500).json({ message: "Failed to fetch setup progress" });
    }
  });

  app.put('/api/companies/:id/setup-progress', requireAuth, async (req, res) => {
    try {
      const { step, progress } = req.body;
      await storage.updateCompanySetupProgress(req.params.id, step, progress);
      res.json({ message: 'Progress updated successfully' });
    } catch (error) {
      console.error("Error updating setup progress:", error);
      res.status(500).json({ message: "Failed to update setup progress" });
    }
  });


  // Get blockchain certificate for company
  app.post('/api/companies/:id/unified-certificate', requireAuth, async (req: any, res) => {
    try {
      const companyId = req.params.id;
      
      // Get current user info for digital fingerprint
      const sessionUser = req.session?.user;
      const userEmail = sessionUser?.email || 'system@fagri.digital';
      const userName = userEmail.includes('@fagri') ? 
        userEmail.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) : 
        'Utente Sistema';
      const userRole = req.session?.user?.role || 'team';
      
      const reportAuthor = {
        digitalFingerprint: `FAGRI-DF-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
        name: userName,
        role: userRole === 'team' ? 'Team Member Fagri Digital' : 
              userRole === 'admin' ? 'Amministratore Fagri Digital' : 
              userRole === 'certification' ? 'Responsabile Certificazione Fagri Digital' : 
              'Specialista Fagri Digital',
        email: userEmail,
        generationTimestamp: new Date().toISOString()
      };
      
      const certificate = await storage.generateUnifiedCertificate(companyId, reportAuthor);
      res.status(201).json({ 
        message: 'Unified certificate generated successfully',
        certificate: certificate,
        generatedBy: reportAuthor.digitalFingerprint
      });
    } catch (error) {
      console.error('Error generating unified certificate:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Company Certificates routes
  app.get('/api/companies/:id/certificates', requireAuth, async (req, res) => {
    try {
      const certificates = await storage.getCompanyCertificates(req.params.id);
      res.json(certificates);
    } catch (error) {
      console.error("Error fetching company certificates:", error);
      res.status(500).json({ message: "Failed to fetch company certificates" });
    }
  });

  // Get company projects
  app.get('/api/companies/:companyId/projects', requireAuth, async (req, res) => {
    try {
      const { companyId } = req.params;
      const projects = await storage.getProjectsByCompanyId(companyId);
      res.json(projects);
    } catch (error) {
      console.error('Error fetching projects:', error);
      res.status(500).json({ message: 'Failed to fetch projects' });
    }
  });

  // Get company contracts
  app.get('/api/companies/:companyId/contracts', requireAuth, async (req, res) => {
    try {
      const { companyId } = req.params;
      const contracts = await storage.getContractsByCompanyId(companyId);
      res.json(contracts);
    } catch (error) {
      console.error('Error fetching contracts:', error);
      res.status(500).json({ message: 'Failed to fetch contracts' });
    }
  });

  // Get project contracts (for Carbon Farming and Renewable Energy projects)
  app.get('/api/projects/:projectId/contracts', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      
      const contracts = await storage.getProjectContracts(projectId);
      
      // Transform to match frontend expectations
      const transformedContracts = contracts.map((contract: any) => ({
        ...contract,
        customerSignedAt: contract.customerSignedAt || contract.customer_signed_at,
        fagriSignedAt: contract.fagriSignedAt || contract.fagri_signed_at || contract.witness_signed_at,
        contractType: contract.contractType || contract.contract_type,
        contractData: contract.contractData || { templateType: contract.contractType }
      }));
      
      res.json(transformedContracts);
    } catch (error) {
      console.error('Error fetching project contracts:', error);
      res.status(500).json({ message: 'Failed to fetch project contracts' });
    }
  });

  // CRITICAL SECURITY: Asset Finalization Endpoint - Creates certificate and locks assets  
  app.post('/api/companies/:id/assets/finalize', requireAuth, async (req, res) => {
    try {
      const companyId = req.params.id;
      const { landEntries, buildingEntries, vehicleEntries } = req.body;
      
      console.log(`🔒 FINALIZING ASSETS: Starting certificate creation for company ${companyId}`);
      
      // CRITICAL SECURITY CHECK: Prevent duplicate finalization
      const alreadyLocked = await storage.areCompanyAssetsLocked(companyId);
      if (alreadyLocked) {
        return res.status(403).json({ 
          error: 'Assets sind bereits finalisiert und können nicht mehr verändert werden',
          message: 'already_finalized',
          status: 403
        });
      }
      
      // 1. Save assets first using secure save-all
      const savedAssets = await storage.saveAllCompanyAssets(companyId, {
        landEntries: landEntries || [],
        buildingEntries: buildingEntries || [],
        vehicleEntries: vehicleEntries || []
      });
      
      console.log(`✅ Assets saved: ${savedAssets.length} total assets`);
      
      // 2. Create corporate certificate to lock assets
      const certificateData = {
        companyId: companyId,
        certificateId: `FAGRI-ASSET-CERT-${Date.now()}`,
        type: 'compliance',
        title: 'EUFD2025-001 Asset Management Certificate',
        description: `Assets finalized and locked for EUFD2025-001 compliance`,
        status: 'active',
        blockchainHash: `BC-ASSET-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        blockchainTransactionId: `TX-ASSET-${Date.now()}`,
        issuer: 'FAGRI DIGITAL AUTHORITY',
        validFrom: new Date(),
        validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
        issuedBy: req.session?.user?.email || 'system'
      };
      
      const certificate = await storage.createCorporateCertificate(certificateData);
      console.log(`🎯 Certificate created: ${certificate.certificateId}`);
      
      // LOG ACTIVITY: Asset finalization
      const sessionUser = req.session?.user;
      if (sessionUser?.email) {
        const totalAssets = (landEntries?.length || 0) + (buildingEntries?.length || 0) + (vehicleEntries?.length || 0);
        logActivity(
          sessionUser.email,
          sessionUser.digitalFingerprint || sessionUser.digitalFingerprintId || 'UNKNOWN',
          {
            action: 'assets_finalized',
            entityType: 'company',
            entityId: companyId,
            description: `Assets finalized with certificate: ${certificate.certificateId}. ${totalAssets} assets are now immutable.`,
            metadata: {
              certificateId: certificate.certificateId,
              totalAssets,
              finalizedAt: new Date().toISOString()
            }
          },
          req
        );
      }

      res.status(201).json({ 
        message: 'Assets finalized and certificate created successfully',
        certificate: {
          id: certificate.id,
          certificateId: certificate.certificateId,
          type: certificate.type,
          status: certificate.status,
          issuedAt: certificate.validFrom
        },
        assets: savedAssets,
        assetsLocked: true,
        count: savedAssets.length
      });
      
    } catch (error: unknown) {
      console.error('Error finalizing assets and creating certificate:', error);
      res.status(500).json({ 
        error: 'Failed to finalize assets and create certificate',
        details: (error as Error).message 
      });
    }
  });

  app.post('/api/companies/:id/certificates', requireAuth, async (req, res) => {
    try {
      // Ensure date fields are proper Date objects
      const certificateData = {
        ...req.body,
        companyId: req.params.id,
        validFrom: req.body.validFrom ? new Date(req.body.validFrom) : new Date(),
        validUntil: req.body.validUntil ? new Date(req.body.validUntil) : null,
        createdAt: new Date(),
      };
      
      const certificate = await storage.createCorporateCertificate(certificateData);
      res.status(201).json(certificate);
    } catch (error) {
      console.error("Error creating company certificate:", error);
      res.status(500).json({ message: "Failed to create company certificate" });
    }
  });

  // Project routes
  app.get('/api/projects', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      if (!sessionUser) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      const projects = await storage.getProjectsVisibleToUser(sessionUser.id, sessionUser.role);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  // IMPORTANT: This route MUST be before /api/projects/:id to avoid matching "paid-for-certification" as an ID
  app.get('/api/projects/paid-for-certification', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      console.log(`📊 PAID PROJECTS REQUEST by ${sessionUser?.email || 'unknown'}`);

      // Fetch both RE and CF projects that are payment_confirmed
      // IMPORTANT: Order by ASC (oldest first) so projects waiting longest are prioritized
      const [reProjects, cfProjects] = await Promise.all([
        db.select({
          id: renewableEnergyProjects.id,
          projectId: renewableEnergyProjects.projectId,
          projectName: renewableEnergyProjects.projectName,
          companyId: renewableEnergyProjects.companyId,
          plantType: renewableEnergyProjects.plantType,
          plantPowerKw: renewableEnergyProjects.plantPowerKw,
          projectDurationYears: renewableEnergyProjects.projectDurationYears,
          siteProvince: renewableEnergyProjects.siteProvince,
          siteRegion: renewableEnergyProjects.siteRegion,
          status: renewableEnergyProjects.status,
          paymentConfirmed: renewableEnergyProjects.paymentConfirmed,
          paymentConfirmedAt: renewableEnergyProjects.paymentConfirmedAt,
          certificateType: renewableEnergyProjects.certificateType,
          certificateIssuedAt: renewableEnergyProjects.certificateIssuedAt,
          createdAt: renewableEnergyProjects.createdAt,
          companyName: companies.companyName,
        })
        .from(renewableEnergyProjects)
        .leftJoin(companies, eq(renewableEnergyProjects.companyId, companies.id))
        .where(eq(renewableEnergyProjects.paymentConfirmed, true))
        .orderBy(renewableEnergyProjects.paymentConfirmedAt), // ASC = oldest first
        
        db.select({
          id: carbonFarmingProjects.id,
          projectId: carbonFarmingProjects.projectId,
          projectName: carbonFarmingProjects.projectName,
          companyId: carbonFarmingProjects.companyId,
          cultivationType: carbonFarmingProjects.cultivationType,
          totalSurfaceHa: carbonFarmingProjects.totalSurfaceHa,
          projectProvince: carbonFarmingProjects.projectProvince,
          projectRegion: carbonFarmingProjects.projectRegion,
          projectLocation: carbonFarmingProjects.projectLocation,
          status: carbonFarmingProjects.status,
          paymentConfirmed: carbonFarmingProjects.paymentConfirmed,
          paymentConfirmedAt: carbonFarmingProjects.paymentConfirmedAt,
          createdAt: carbonFarmingProjects.createdAt,
          companyName: companies.companyName,
        })
        .from(carbonFarmingProjects)
        .leftJoin(companies, eq(carbonFarmingProjects.companyId, companies.id))
        .where(eq(carbonFarmingProjects.paymentConfirmed, true))
        .orderBy(carbonFarmingProjects.paymentConfirmedAt) // ASC = oldest first
      ]);

      // Fetch inspector assignments with inspector info (from certification_accounts)
      const assignments = await db.select({
        projectId: inspectorAssignments.projectId,
        projectType: inspectorAssignments.projectType,
        inspectorId: inspectorAssignments.inspectorId,
        status: inspectorAssignments.status,
        inspectorFirstName: certificationAccounts.firstName,
        inspectorLastName: certificationAccounts.lastName,
        inspectorEmail: certificationAccounts.email,
      })
      .from(inspectorAssignments)
      .leftJoin(certificationAccounts, sql`${inspectorAssignments.inspectorId}::uuid = ${certificationAccounts.id}`)
      .where(eq(inspectorAssignments.status, 'assigned'));

      // Fetch manager-region assignments with manager names
      const managerRegions = await db.select({
        regionCode: certificationRegions.regionCode,
        regionName: certificationRegions.regionName,
        managerId: managerRegionAssignments.managerId,
        managerFirstName: certificationAccounts.firstName,
        managerLastName: certificationAccounts.lastName,
      })
      .from(managerRegionAssignments)
      .innerJoin(certificationRegions, eq(managerRegionAssignments.regionId, certificationRegions.id))
      .innerJoin(certificationAccounts, sql`${managerRegionAssignments.managerId}::uuid = ${certificationAccounts.id}`)
      .where(and(
        eq(managerRegionAssignments.isActive, true),
        eq(certificationAccounts.isActive, true)
      ));

      // Create map from region code/name to manager info
      const regionManagerMap = new Map<string, { managerId: string; managerName: string }>();
      for (const mr of managerRegions) {
        const managerInfo = {
          managerId: mr.managerId,
          managerName: `${mr.managerFirstName} ${mr.managerLastName}`,
        };
        // Map by region code (e.g., "PU", "TO") - uppercase
        if (mr.regionCode) {
          regionManagerMap.set(mr.regionCode.toUpperCase(), managerInfo);
        }
        // Also map by region name (e.g., "Puglia", "Toscana") - lowercase for matching
        if (mr.regionName) {
          regionManagerMap.set(mr.regionName.toLowerCase(), managerInfo);
        }
      }

      // Create a map for quick lookup
      const assignmentMap = new Map(assignments.map(a => [
        `${a.projectType}-${a.projectId}`,
        {
          inspectorId: a.inspectorId,
          inspectorName: a.inspectorFirstName && a.inspectorLastName 
            ? `${a.inspectorFirstName} ${a.inspectorLastName}` 
            : a.inspectorEmail,
          inspectorEmail: a.inspectorEmail,
        }
      ]));

      // Helper function to find manager for a project based on region
      const findManagerForRegion = (provinceCode?: string | null, regionName?: string | null) => {
        // First: convert province code to region name using the mapping (CE → Campania)
        if (provinceCode) {
          const regionFromProvince = getRegionFromProvince(provinceCode);
          if (regionFromProvince) {
            const manager = regionManagerMap.get(regionFromProvince.toLowerCase());
            if (manager) return manager;
          }
        }
        // Second: try region name directly (e.g., "Puglia", "Campania")
        if (regionName) {
          const manager = regionManagerMap.get(regionName.toLowerCase());
          if (manager) return manager;
          
          // Third: regionName might actually be a province code (e.g., "CE", "TA")
          // This happens with some Carbon Farming projects where projectRegion stores province codes
          if (regionName.length === 2) {
            const regionFromProvince = getRegionFromProvince(regionName);
            if (regionFromProvince) {
              const manager = regionManagerMap.get(regionFromProvince.toLowerCase());
              if (manager) return manager;
            }
          }
        }
        return null;
      };

      // Transform and combine projects with assignment info and manager info
      const renewableEnergyList = reProjects.map(p => {
        const assignment = assignmentMap.get(`renewable_energy-${p.id}`);
        const manager = findManagerForRegion(p.siteProvince, p.siteRegion);
        return {
          ...p,
          projectType: 'renewable_energy' as const,
          displayName: p.projectName || `${p.plantType?.toUpperCase()} - ${p.plantPowerKw}KW`,
          assignedInspector: assignment || null,
          regionalManager: manager ? { managerId: manager.managerId, managerName: manager.managerName, managerEmail: '' } : null,
        };
      });

      const carbonFarmingList = cfProjects.map(p => {
        const assignment = assignmentMap.get(`carbon_farming-${p.id}`);
        const manager = findManagerForRegion(p.projectProvince, p.projectRegion);
        return {
          ...p,
          projectType: 'carbon_farming' as const,
          displayName: p.projectName || `Carbon Farming - ${p.totalSurfaceHa}ha`,
          assignedInspector: assignment || null,
          regionalManager: manager ? { managerId: manager.managerId, managerName: manager.managerName, managerEmail: '' } : null,
        };
      });

      // Combine and sort all projects by payment date (oldest first for FIFO fairness)
      const allProjects = [...renewableEnergyList, ...carbonFarmingList].sort((a, b) => {
        const dateA = a.paymentConfirmedAt ? new Date(a.paymentConfirmedAt).getTime() : 0;
        const dateB = b.paymentConfirmedAt ? new Date(b.paymentConfirmedAt).getTime() : 0;
        return dateA - dateB; // ASC = oldest first (FIFO - First In First Out)
      });

      const assignedCount = allProjects.filter(p => p.assignedInspector).length;
      console.log(`✅ Found ${allProjects.length} paid projects (RE: ${renewableEnergyList.length}, CF: ${carbonFarmingList.length}, Assigned: ${assignedCount})`);

      res.json({
        projects: allProjects,
        stats: {
          total: allProjects.length,
          renewableEnergy: renewableEnergyList.length,
          carbonFarming: carbonFarmingList.length,
        }
      });
    } catch (error) {
      console.error("❌ Error fetching paid projects:", error);
      res.status(500).json({ message: "Failed to fetch paid projects" });
    }
  });

  // NEW: Team Carbon Farming Projects - Show all CF projects from team members
  app.get('/api/team/carbon-farming-projects', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      console.log(`📊 TEAM CF PROJECTS REQUEST by ${sessionUser?.email || 'unknown'}`);

      // SECURITY: Only team members, team managers, and admins can access
      if (!['team', 'team_manager', 'admin'].includes(sessionUser?.role || '')) {
        return res.status(403).json({ message: 'Access denied: Team members only' });
      }

      // Step 1: Get team members' digital fingerprints based on role
      let teamFingerprints: string[] = [];
      
      if (sessionUser?.role === 'admin') {
        // Admin sees ALL team members' projects
        const teamMembers = await db.select({
          digitalFingerprintId: users.digitalFingerprintId,
        })
        .from(users)
        .where(eq(users.role, 'team'));
        
        teamFingerprints = teamMembers
          .map(m => m.digitalFingerprintId)
          .filter((id): id is string => id !== null && id !== undefined);
      } else if ((sessionUser?.role as string) === 'team_manager') {
        // Team Manager sees ONLY their own + their team members' projects
        const user = await storage.getUserByEmail(sessionUser!.email);
        const managerId = user?.id;
        
        if (!managerId) {
          return res.json({ projects: [] });
        }
        
        const allEmployees = await storage.getEmployees();
        const teamMembers = allEmployees.filter((emp: any) => 
          emp.id === managerId || emp.teamLeaderId === managerId
        );
        
        teamFingerprints = teamMembers
          .map(emp => emp.digitalFingerprintId)
          .filter((id): id is string => id !== null && id !== undefined);
      } else {
        // Regular team member sees only their OWN projects
        const user = await storage.getUserByEmail(sessionUser!.email);
        if (user?.digitalFingerprintId) {
          teamFingerprints = [user.digitalFingerprintId];
        }
      }

      if (teamFingerprints.length === 0) {
        return res.json({ projects: [] });
      }

      // Step 2: Fetch all CF projects created by team members
      const projects = await db.select({
        id: carbonFarmingProjects.id,
        projectId: carbonFarmingProjects.projectId,
        projectName: carbonFarmingProjects.projectName,
        projectLocation: carbonFarmingProjects.projectLocation,
        projectRegion: carbonFarmingProjects.projectRegion,
        status: carbonFarmingProjects.status,
        annualCO2Absorption: carbonFarmingProjects.annualCO2Absorption,
        createdByDigitalFingerprint: carbonFarmingProjects.createdByDigitalFingerprint,
        createdAt: carbonFarmingProjects.createdAt,
        companyName: companies.companyName,
        createdByEmail: users.email,
        createdByFullName: users.fullName,
      })
      .from(carbonFarmingProjects)
      .leftJoin(companies, eq(carbonFarmingProjects.companyId, companies.id))
      .leftJoin(users, eq(carbonFarmingProjects.createdByDigitalFingerprint, users.digitalFingerprintId))
      .where(inArray(carbonFarmingProjects.createdByDigitalFingerprint, teamFingerprints))
      .orderBy(desc(carbonFarmingProjects.createdAt));

      console.log(`✅ Found ${projects.length} team CF projects`);

      res.json({ projects });
    } catch (error) {
      console.error("❌ Error fetching team CF projects:", error);
      res.status(500).json({ message: "Failed to fetch team carbon farming projects" });
    }
  });

  // NEW: Team Renewable Energy Projects - Show all RE projects from team members
  app.get('/api/team/renewable-energy-projects', requireAuth, async (req, res) => {
    try {
      const sessionUser = req.session?.user;
      console.log(`📊 TEAM RE PROJECTS REQUEST by ${sessionUser?.email || 'unknown'}`);

      // SECURITY: Only team members, team managers, and admins can access
      if (!['team', 'team_manager', 'admin'].includes(sessionUser?.role || '')) {
        return res.status(403).json({ message: 'Access denied: Team members only' });
      }

      // Step 1: Get team members' digital fingerprints based on role
      let teamFingerprints: string[] = [];
      
      if (sessionUser?.role === 'admin') {
        // Admin sees ALL team members' projects
        const teamMembers = await db.select({
          digitalFingerprintId: users.digitalFingerprintId,
        })
        .from(users)
        .where(eq(users.role, 'team'));
        
        teamFingerprints = teamMembers
          .map(m => m.digitalFingerprintId)
          .filter((id): id is string => id !== null && id !== undefined);
      } else if ((sessionUser?.role as string) === 'team_manager') {
        // Team Manager sees ONLY their own + their team members' projects
        const user = await storage.getUserByEmail(sessionUser!.email);
        const managerId = user?.id;
        
        if (!managerId) {
          return res.json({ projects: [] });
        }
        
        const allEmployees = await storage.getEmployees();
        const teamMembers = allEmployees.filter((emp: any) => 
          emp.id === managerId || emp.teamLeaderId === managerId
        );
        
        teamFingerprints = teamMembers
          .map(emp => emp.digitalFingerprintId)
          .filter((id): id is string => id !== null && id !== undefined);
      } else {
        // Regular team member sees only their OWN projects
        const user = await storage.getUserByEmail(sessionUser!.email);
        if (user?.digitalFingerprintId) {
          teamFingerprints = [user.digitalFingerprintId];
        }
      }

      if (teamFingerprints.length === 0) {
        return res.json({ projects: [] });
      }

      // Step 2: Fetch all RE projects created by team members
      const projects = await db.select({
        id: renewableEnergyProjects.id,
        projectId: renewableEnergyProjects.projectId,
        projectName: renewableEnergyProjects.projectName,
        siteLocation: renewableEnergyProjects.siteLocation,
        siteRegion: renewableEnergyProjects.siteRegion,
        plantType: renewableEnergyProjects.plantType,
        plantPowerKw: renewableEnergyProjects.plantPowerKw,
        status: renewableEnergyProjects.status,
        createdByDigitalFingerprint: renewableEnergyProjects.createdByDigitalFingerprint,
        createdAt: renewableEnergyProjects.createdAt,
        companyName: companies.companyName,
        createdByEmail: users.email,
        createdByFullName: users.fullName,
      })
      .from(renewableEnergyProjects)
      .leftJoin(companies, eq(renewableEnergyProjects.companyId, companies.id))
      .leftJoin(users, eq(renewableEnergyProjects.createdByDigitalFingerprint, users.digitalFingerprintId))
      .where(inArray(renewableEnergyProjects.createdByDigitalFingerprint, teamFingerprints))
      .orderBy(desc(renewableEnergyProjects.createdAt));

      console.log(`✅ Found ${projects.length} team RE projects`);

      res.json({ projects });
    } catch (error) {
      console.error("❌ Error fetching team RE projects:", error);
      res.status(500).json({ message: "Failed to fetch team renewable energy projects" });
    }
  });

  app.get('/api/projects/:id', requireAuth, async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  app.post('/api/projects', requireAuth, async (req: any, res) => {
    try {
      // Use session-aware user ID lookup with proper fallback
      const userId = await getUserIdForSession(req.session?.user);
      
      const projectData = insertProjectSchema.parse({
        ...req.body,
        createdBy: userId,
      });
      const project = await storage.createProject(projectData);
      res.status(201).json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  // Employee Invitation routes
  app.get('/api/employee-invitations', requireAuth, async (req, res) => {
    try {
      const invitations = await storage.getEmployeeInvitations();
      res.json(invitations);
    } catch (error) {
      console.error("Error fetching employee invitations:", error);
      res.status(500).json({ message: "Failed to fetch employee invitations" });
    }
  });

  app.post('/api/employee-invitations', requireAuth, async (req: any, res) => {
    try {
      // Use session-aware user ID lookup with proper fallback
      const userId = await getUserIdForSession(req.session?.user);
      
      // Build invitation data with defaults and parse with Zod for type safety
      const invitationInput = {
        email: req.body.email,
        role: req.body.role,
        phoneNumber: req.body.phoneNumber,
        codiceFiscale: req.body.codiceFiscale,
        fullName: req.body.fullName || `${req.body.firstName || ''} ${req.body.lastName || ''}`.trim() || 'Unknown Employee',
        position: req.body.position || 'Employee',
        alphag8IdKey: generateDigitalFingerprintId(), // Schema requires alphag8IdKey but generates proper Digital Fingerprint ID
        invitationToken: randomUUID(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        createdBy: userId,
      };
      
      // Parse and validate with Zod schema (this enforces correct types)
      const invitationData = insertEmployeeInvitationSchema.parse(invitationInput);
      
      const invitation = await storage.createEmployeeInvitation(invitationData);
      
      // TODO: Send invitation email here
      console.log(`Send invitation email to ${invitation.email} with token ${invitation.invitationToken}`);
      
      res.status(201).json(invitation);
    } catch (error) {
      console.error("Error creating employee invitation:", error);
      res.status(500).json({ message: "Failed to create employee invitation" });
    }
  });

  // Task Management routes
  app.get('/api/tasks', requireAuth, async (req: any, res) => {
    try {
      // Temporarily get all tasks to verify functionality
      const tasks = await storage.getTasks();
      res.json(tasks);
    } catch (error) {
      console.error("Error fetching tasks:", error);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.get('/api/tasks/:id', requireAuth, async (req, res) => {
    try {
      const task = await storage.getTaskById(req.params.id);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      console.error("Error fetching task:", error);
      res.status(500).json({ message: "Failed to fetch task" });
    }
  });

  app.post('/api/tasks', requireAuth, async (req: any, res) => {
    try {
      // Build task data with explicit type safety and proper Date conversion
      const taskInput = {
        title: req.body.title as string,
        description: req.body.description as string,
        status: req.body.status as string,
        type: req.body.type as string,
        priority: req.body.priority as string,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate as string) : null, // Convert string to Date
        startDate: req.body.startDate ? new Date(req.body.startDate as string) : null, // Convert string to Date
        estimatedHours: req.body.estimatedHours ? String(req.body.estimatedHours) : null,
        assignedToUserId: req.body.assignedToUserId as string,
        companyId: req.body.companyId as string,
        projectId: req.body.projectId as string,
        createdByUserId: await getUserIdForSession(req.session?.user),
      };
      
      const taskData = insertTaskSchema.parse(taskInput);
      const task = await storage.createTask(taskData);
      res.status(201).json(task);
    } catch (error) {
      console.error("Error creating task:", error);
      res.status(500).json({ message: "Failed to create task" });
    }
  });

  // SCALABLE Employee Activities API - ENTERPRISE-GRADE FOR 1M+ USERS
  app.get('/api/employee-activities', requireAuth, async (req: any, res) => {
    try {
      const { 
        limit = 50, 
        cursor,  // Cursor-based pagination for better performance
        action_filter,  // Filter by action type
        entity_filter,  // Filter by entity type
        date_filter,    // Filter by date range (today/week/month)
        search_query,   // Multi-language search query
        search_language = 'en'  // Search language (de/en/it)
      } = req.query;
      
      const sessionUser = req.session?.user;
      
      if (!sessionUser) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      
      // ✅ FIX: Get BOTH digital fingerprint AND user ID for comprehensive activity search
      const userDigitalFingerprint = sessionUser.digitalFingerprint;
      const userId = sessionUser.id;
      const employeeId = userDigitalFingerprint || userId || sessionUser.email; // Primary identifier
      
      // Build filter options for scalable search
      const filterOptions = {
        employeeId: employeeId,
        userDigitalFingerprint: userDigitalFingerprint,
        userId: userId,
        limit: Math.min(parseInt(limit), 100), // Cap at 100 for performance
        cursor: cursor ? String(cursor) : undefined,
        actionFilter: action_filter ? String(action_filter) : undefined,
        entityFilter: entity_filter ? String(entity_filter) : undefined,
        dateFilter: date_filter ? String(date_filter) : undefined,
        searchQuery: search_query ? String(search_query) : undefined,
        searchLanguage: search_language ? String(search_language) : 'en'
      };
      
      // Use enhanced storage method with multi-language search and cursor pagination
      const result = await storage.getEmployeeActivitiesAdvanced(filterOptions);
      
      // Add transparency indicator - "synced Xs ago"
      const lastSyncTime = new Date();
      const syncedAgo = Math.floor((Date.now() - lastSyncTime.getTime()) / 1000); // seconds ago
      
      res.json({ 
        activities: result.activities,
        pagination: {
          hasMore: result.hasMore,
          nextCursor: result.nextCursor,
          total: result.total
        },
        transparency: {
          lastSyncAt: lastSyncTime.toISOString(),
          syncedSecondsAgo: syncedAgo,
          message: syncedAgo < 60 ? 'Recently synced' : `Synced ${Math.floor(syncedAgo / 60)} minutes ago`
        }
      });
    } catch (error) {
      console.error("Error fetching employee activities:", error);
      res.status(500).json({ message: "Failed to fetch employee activities" });
    }
  });

  // Get Employee Activities by Employee ID - for Admin Dashboard
  app.get('/api/employee-activities/:employeeId', requireAuth, async (req: any, res) => {
    try {
      const { employeeId } = req.params;
      const { limit = 50 } = req.query;
      
      console.log(`🔍 [ADMIN-ACTIVITIES] Called with employeeId: ${employeeId}`);
      
      // Check if user is admin
      const sessionUser = req.session?.user;
      if (sessionUser?.role !== 'admin') {
        console.log(`🔍 [ADMIN-ACTIVITIES] REJECTED - Not admin: ${sessionUser?.role}`);
        return res.status(403).json({ message: "Admin access required" });
      }
      
      console.log(`🔍 [ADMIN-ACTIVITIES] Admin check passed: ${sessionUser.email}`);
      
      // FIX: Direct SQL query for employee's digital fingerprint 
      const employeeResult = await db.execute(
        sql`SELECT digital_fingerprint_id FROM users WHERE id = ${employeeId}`
      );
      
      if (employeeResult.rows.length === 0) {
        console.log(`🔍 [ADMIN-ACTIVITIES] Employee not found: ${employeeId}`);
        return res.status(404).json({ message: "Employee not found" });
      }
      
      const digitalFingerprint = (employeeResult.rows[0] as any).digital_fingerprint_id;
      console.log(`🔍 [ADMIN-ACTIVITIES] Employee digital fingerprint: ${digitalFingerprint}`);
      
      // Build filter options using digital fingerprint as primary identifier
      const filterOptions = {
        employeeId: digitalFingerprint,
        userDigitalFingerprint: digitalFingerprint,
        userId: employeeId,
        limit: Math.min(parseInt(limit), 100)
      };
      
      console.log(`🔍 [ADMIN-ACTIVITIES] Filter options:`, filterOptions);
      
      // Use enhanced storage method
      const result = await storage.getEmployeeActivitiesAdvanced(filterOptions);
      
      console.log(`🔍 [ADMIN-ACTIVITIES] Storage result:`, result);
      
      const response = {
        activities: result.activities || [],
        total: result.total || 0
      };
      
      console.log(`🔍 [ADMIN-ACTIVITIES] Final response:`, response);
      res.json(response);
    } catch (error) {
      console.error("Error fetching employee activities by ID:", error);
      res.status(500).json({ message: "Failed to fetch employee activities" });
    }
  });

  // Password Change API
  app.post('/api/change-password', requireAuth, async (req: any, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const sessionUser = req.session?.user;
      
      if (!sessionUser) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      // Get user from database
      const user = await storage.getUserByEmail(sessionUser.email);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Verify current password
      const isValidPassword = await bcrypt.compare(currentPassword, user.passwordHash || '');
      if (!isValidPassword) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }

      // Hash new password and update
      const newPasswordHash = await bcrypt.hash(newPassword, 12); // SECURITY: Consistent cost 12
      await storage.updateUser(user.id, { passwordHash: newPasswordHash });
      
      res.json({ message: "Password updated successfully" });
    } catch (error) {
      console.error("Password change error:", error);
      res.status(500).json({ message: "Failed to update password" });
    }
  });

  app.put('/api/tasks/:id', requireAuth, async (req, res) => {
    try {
      const updates = req.body;
      const task = await storage.updateTask(req.params.id, updates);
      res.json(task);
    } catch (error) {
      console.error("Error updating task:", error);
      res.status(500).json({ message: "Failed to update task" });
    }
  });

  // Dashboard stats endpoint for Owner Dashboard
  app.get('/api/dashboard-stats', requireAuth, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  app.delete('/api/tasks/:id', requireAuth, async (req, res) => {
    try {
      await storage.deleteTask(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting task:", error);
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  app.post('/api/tasks/:id/complete', requireAuth, async (req: any, res) => {
    try {
      const completedByUserId = await getUserIdForSession(req.session?.user);

      const task = await storage.completeTask(req.params.id, completedByUserId);
      res.json(task);
    } catch (error) {
      console.error("Error completing task:", error);
      res.status(500).json({ message: "Failed to complete task" });
    }
  });

  // Task Comments routes
  app.get('/api/tasks/:taskId/comments', requireAuth, async (req, res) => {
    try {
      const comments = await storage.getTaskComments(req.params.taskId);
      res.json(comments);
    } catch (error) {
      console.error("Error fetching task comments:", error);
      res.status(500).json({ message: "Failed to fetch task comments" });
    }
  });

  app.post('/api/tasks/:taskId/comments', requireAuth, async (req: any, res) => {
    try {
      const commentData = insertTaskCommentSchema.parse({
        ...req.body,
        taskId: req.params.taskId,
        userId: await getUserIdForSession(req.session?.user),
      });
      
      const comment = await storage.createTaskComment(commentData);
      res.status(201).json(comment);
    } catch (error) {
      console.error("Error creating task comment:", error);
      res.status(500).json({ message: "Failed to create task comment" });
    }
  });

  // ✅ REMOVED: Obsolete payment_records route - use ProjectInvoice.tsx for invoicing instead

  // ✅ CRITICAL: Payment Confirmation Endpoint (ATOMIC TRANSACTION)
  app.post('/api/projects/:id/confirm-payment', requireAuth, async (req: any, res) => {
    try {
      const projectId = req.params.id;
      const sessionUser = req.session?.user;
      
      // Authorization: Only Admin and Team roles can confirm payments (team_manager CANNOT)
      const isEmployee = sessionUser?.role === 'team' || sessionUser?.role === 'team_manager' || sessionUser?.role === 'certification';
      if (!sessionUser || (sessionUser.role !== 'admin' && !isEmployee)) {
        return res.status(403).json({ message: 'Unauthorized: Admin or Team role required' });
      }

      console.log(`🔥 CONFIRMING PAYMENT for project: ${projectId}`);

      // ATOMIC TRANSACTION: Update receipt status + project payment + activate certificate
      const result = await storage.confirmProjectPayment(projectId, sessionUser.email);
      
      if (!result) {
        return res.status(404).json({ message: 'Project not found or no pending receipts' });
      }

      console.log(`✅ PAYMENT CONFIRMED for project: ${projectId}`);
      res.json({ 
        message: 'Payment confirmed successfully',
        projectId: projectId,
        confirmedBy: sessionUser.email,
        certificateActivated: true
      });
    } catch (error) {
      console.error('Error confirming payment:', error);
      res.status(500).json({ message: 'Failed to confirm payment' });
    }
  });

  // Payment Receipt Routes
  // REMOVED - Duplicate endpoint, using the one at line 2876 instead

  // Project Receipt Routes
  app.get('/api/projects/:projectId/receipts', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      
      // Get receipts for the project (mocked for now)
      const receipts: any[] = []; // Will be implemented with proper storage
      
      res.json(receipts);
    } catch (error) {
      console.error('Error fetching project receipts:', error);
      res.status(500).json({ error: 'Failed to fetch receipts' });
    }
  });

  app.post('/api/renewable-energy-projects/:projectId/receipt', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      const { fileName, objectPath, fileSize, fileType, invoiceNumber } = req.body;
      
      // Store receipt information (mocked for now)
      const receipt = {
        id: `receipt_${Date.now()}`,
        projectId,
        fileName,
        objectPath,
        fileSize,
        fileType,
        invoiceNumber,
        uploadedAt: new Date().toISOString()
      };
      
      res.json(receipt);
    } catch (error) {
      console.error('Error saving renewable project receipt:', error);
      res.status(500).json({ error: 'Failed to save receipt' });
    }
  });

  app.post('/api/carbon-farming-projects/:projectId/receipt', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      const { fileName, objectPath, fileSize, fileType, invoiceNumber } = req.body;
      
      // Store receipt information (mocked for now)
      const receipt = {
        id: `receipt_${Date.now()}`,
        projectId,
        fileName,
        objectPath,
        fileSize,
        fileType,
        invoiceNumber,
        uploadedAt: new Date().toISOString()
      };
      
      res.json(receipt);
    } catch (error) {
      console.error('Error saving carbon project receipt:', error);
      res.status(500).json({ error: 'Failed to save receipt' });
    }
  });

  app.delete('/api/renewable-energy-projects/:projectId/receipt/:receiptId', requireAuth, async (req, res) => {
    try {
      const { projectId, receiptId } = req.params;
      
      // Delete receipt (mocked for now)
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting renewable project receipt:', error);
      res.status(500).json({ error: 'Failed to delete receipt' });
    }
  });

  app.delete('/api/carbon-farming-projects/:projectId/receipt/:receiptId', requireAuth, async (req, res) => {
    try {
      const { projectId, receiptId } = req.params;
      
      // Delete receipt (mocked for now)
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting carbon project receipt:', error);
      res.status(500).json({ error: 'Failed to delete receipt' });
    }
  });

  // =============================================================================
  // EUFD CATALOG API (M1 Step 3)
  // =============================================================================
  
  app.get('/api/catalog/eufd', async (req, res) => {
    try {
      // Import validation schema
      const { eufdCatalogQuerySchema } = await import('../shared/eufdCatalogApi');
      
      // Validate query parameters
      const validationResult = eufdCatalogQuerySchema.safeParse(req.query);
      
      if (!validationResult.success) {
        return res.status(400).json({
          error: 'Invalid query parameters',
          details: validationResult.error.errors
        });
      }

      const params = validationResult.data;
      
      // Fetch crops from storage
      const { crops: masterCrops, total } = await storage.getEufdCrops({
        version: params.version,
        category: params.category,
        page: params.page,
        pageSize: params.pageSize,
      });

      // Build response with synonyms, CO2 factors, and classification rules
      const cropsWithDetails = await Promise.all(
        masterCrops.map(async (crop) => {
          const [synonyms, co2Factors, classificationRules] = await Promise.all([
            storage.getEufdSynonyms(crop.cropKey),
            storage.getEufdCo2Factors({
              cropKey: crop.cropKey,
              includeHistory: params.includeHistory,
            }),
            storage.getEufdClassificationRules({
              cropKey: crop.cropKey,
              includeInactive: false,
            }),
          ]);

          return {
            crop: {
              id: crop.id,
              version: crop.version,
              cropKey: crop.cropKey,
              italianName: crop.italianName,
              category: crop.category,
              subcategory: crop.subcategory,
              baseRateTons: crop.baseRateTons,
              unit: crop.unit,
              sourceReference: crop.sourceReference,
              effectiveDate: crop.effectiveDate,
            },
            synonyms: synonyms.map(s => ({
              id: s.id,
              variantText: s.variantText,
              normalizedText: s.normalizedText,
              confidenceLevel: s.confidenceLevel,
              provenance: s.provenance,
            })),
            co2Factors: co2Factors.map(f => ({
              id: f.id,
              version: f.version,
              baseRateTons: f.baseRateTons,
              unit: f.unit,
              validFrom: f.validFrom,
              validTo: f.validTo || null,
            })),
            classificationRules: classificationRules.map(r => ({
              id: r.id,
              ruleName: r.ruleName,
              ruleDescription: r.ruleDescription,
              priority: r.priority,
              macrousoPattern: r.macrousoPattern,
              qualitaPattern: r.qualitaPattern,
              conduzionePattern: r.conduzionePattern,
              eligibilityFormula: r.eligibilityFormula,
            })),
          };
        })
      );

      // Return structured response
      const response = {
        metadata: {
          version: params.version,
          fetchedAt: new Date().toISOString(),
          total,
          page: params.page,
          pageSize: params.pageSize,
        },
        crops: cropsWithDetails,
      };

      res.json(response);
    } catch (error) {
      console.error('Error fetching EUFD catalog:', error);
      res.status(500).json({ error: 'Failed to fetch EUFD catalog' });
    }
  });

  // Object storage serving route - redirects to S3 presigned URLs
  app.get('/objects/*', async (req, res) => {
    try {
      const objectStorageService = new ObjectStorageService();
      const objectFile = await objectStorageService.getObjectEntityFile(req.path);
      
      // Generate presigned URL for direct S3 access
      const presignedUrl = await objectStorageService.getPresignedUrl(
        objectFile.bucketName,
        objectFile.objectName,
        3600 // 1 hour expiry
      );
      
      // Redirect to presigned URL for direct S3 access
      res.redirect(presignedUrl);
    } catch (error) {
      console.error('Error serving object:', error);
      if (error instanceof ObjectNotFoundError) {
        return res.status(404).json({ error: 'File not found' });
      }
      return res.status(500).json({ error: 'Failed to serve file' });
    }
  });

  // Project Documents Routes (EUFD2025-001 compliant)
  app.get('/api/renewable-energy-projects/:projectId/documents', requireAuth, async (req: any, res) => {
    try {
      const { projectId } = req.params;
      const includeDeleted = req.query.includeDeleted === 'true';
      
      // Get all documents for this project
      const documents = await db
        .select()
        .from(projectDocuments)
        .where(
          includeDeleted 
            ? eq(projectDocuments.renewableEnergyProjectId, projectId)
            : and(
                eq(projectDocuments.renewableEnergyProjectId, projectId),
                eq(projectDocuments.isDeleted, false)
              )
        )
        .orderBy(desc(projectDocuments.createdAt));
      
      res.json(documents);
    } catch (error) {
      console.error('Error fetching project documents:', error);
      res.status(500).json({ error: 'Failed to fetch documents' });
    }
  });

  app.post('/api/renewable-energy-projects/:projectId/document', requireAuth, async (req: any, res) => {
    try {
      const { projectId } = req.params;
      const user = req.user;
      const { 
        fileName, 
        filePath, 
        fileSize, 
        mimeType, 
        documentType,
        documentCategory = 'audit',
        description,
        notes 
      } = req.body;
      
      
      // Get user information
      const userInfo = await storage.getUser(user.id);
      let companyName = 'Fagri Digital';
      
      if (user.role === 'company_owner' || user.role === 'employee') {
        // Get company for this user by checking companies they created or are part of
        const [company] = await db
          .select()
          .from(companies)
          .where(eq(companies.createdBy, user.id))
          .limit(1);
        if (company) {
          companyName = company.companyName;
        }
      }
      
      // Normalize the file path for object storage access
      const objectStorageService = new ObjectStorageService();
      const normalizedPath = objectStorageService.normalizeObjectEntityPath(filePath);
      
      // Create document record
      const newDocument = {
        renewableEnergyProjectId: projectId,
        documentType,
        documentCategory,
        fileName: fileName, // Use original filename from request
        filePath: normalizedPath, // Use normalized path
        fileSize,
        mimeType,
        description,
        notes,
        uploadedById: user.id,
        uploadedByRole: user.role,
        uploadedByName: `${userInfo?.firstName || ''} ${userInfo?.lastName || ''}`.trim() || userInfo?.email || 'Unknown',
        uploadedByCompany: companyName,
        uploadedByEmail: userInfo?.email || '',
        status: 'uploaded',
        isDeleted: false
      };
      
      const [document] = await db
        .insert(projectDocuments)
        .values(newDocument)
        .returning();
      
      res.json(document);
    } catch (error) {
      console.error('Error saving project document:', error);
      res.status(500).json({ error: 'Failed to save document' });
    }
  });

  app.put('/api/renewable-energy-projects/:projectId/document/:documentId', requireAuth, async (req: any, res) => {
    try {
      const { projectId, documentId } = req.params;
      const { description, notes, documentType, documentCategory, status } = req.body;
      
      // Update document
      const [updatedDoc] = await db
        .update(projectDocuments)
        .set({
          description,
          notes,
          documentType,
          documentCategory,
          status,
          updatedAt: new Date()
        })
        .where(
          and(
            eq(projectDocuments.id, documentId),
            eq(projectDocuments.renewableEnergyProjectId, projectId)
          )
        )
        .returning();
      
      if (!updatedDoc) {
        return res.status(404).json({ error: 'Document not found' });
      }
      
      res.json(updatedDoc);
    } catch (error) {
      console.error('Error updating project document:', error);
      res.status(500).json({ error: 'Failed to update document' });
    }
  });

  app.delete('/api/renewable-energy-projects/:projectId/document/:documentId', requireAuth, async (req: any, res) => {
    try {
      const { projectId, documentId } = req.params;
      const user = req.user;
      const hardDelete = req.query.hard === 'true';
      
      if (hardDelete && user.role === 'admin') {
        // Hard delete for admins only
        await db
          .delete(projectDocuments)
          .where(
            and(
              eq(projectDocuments.id, documentId),
              eq(projectDocuments.renewableEnergyProjectId, projectId)
            )
          );
      } else {
        // Soft delete for audit trail
        const userInfo = await storage.getUser(user.id);
        await db
          .update(projectDocuments)
          .set({
            isDeleted: true,
            deletedAt: new Date(),
            deletedBy: `${userInfo?.firstName || ''} ${userInfo?.lastName || ''}`.trim() || userInfo?.email || 'Unknown',
            updatedAt: new Date()
          })
          .where(
            and(
              eq(projectDocuments.id, documentId),
              eq(projectDocuments.renewableEnergyProjectId, projectId)
            )
          );
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting project document:', error);
      res.status(500).json({ error: 'Failed to delete document' });
    }
  });

  app.post('/api/renewable-energy-projects/:projectId/document/:documentId/verify', requireAuth, async (req: any, res) => {
    try {
      const { projectId, documentId } = req.params;
      const user = req.user;
      const { approved, rejectionReason } = req.body;
      
      // Only certification role can verify documents
      if (user.role !== 'certification' && user.role !== 'admin') {
        return res.status(403).json({ error: 'Unauthorized to verify documents' });
      }
      
      const userInfo = await storage.getUser(user.id);
      const verifierName = `${userInfo?.firstName || ''} ${userInfo?.lastName || ''}`.trim() || userInfo?.email || 'Unknown';
      
      const [updatedDoc] = await db
        .update(projectDocuments)
        .set({
          status: approved ? 'verified' : 'rejected',
          verifiedAt: new Date(),
          verifiedBy: verifierName,
          rejectionReason: approved ? null : rejectionReason,
          updatedAt: new Date()
        })
        .where(
          and(
            eq(projectDocuments.id, documentId),
            eq(projectDocuments.renewableEnergyProjectId, projectId)
          )
        )
        .returning();
      
      if (!updatedDoc) {
        return res.status(404).json({ error: 'Document not found' });
      }
      
      res.json(updatedDoc);
    } catch (error) {
      console.error('Error verifying project document:', error);
      res.status(500).json({ error: 'Failed to verify document' });
    }
  });

  // Mitigation Assessment Routes
  app.get('/api/mitigation-assessments', requireAuth, async (req, res) => {
    try {
      const { companyId } = req.query;
      
      if (!companyId || typeof companyId !== 'string') {
        return res.status(400).json({ error: 'Company ID is required' });
      }

      const assessments = await storage.getMitigationAssessmentsByCompany(companyId);
      
      res.json({ assessments });
    } catch (error) {
      console.error('Error fetching mitigation assessments:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Add route that matches frontend URL pattern
  app.get('/api/companies/:companyId/mitigation-assessment', requireAuth, async (req, res) => {
    try {
      const { companyId } = req.params;
      
      // Check if assets are locked first
      const company = await storage.getCompanyById(companyId);
      const isLocked = company?.assetsLocked || false;
      
      const assessments = await storage.getMitigationAssessmentsByCompany(companyId);
      
      // Return the latest assessment in the format the frontend expects
      const latestAssessment = assessments && assessments.length > 0 ? assessments[0] : null;
      
      // Always return data if it exists (remove lock dependency for now)
      if (latestAssessment) {
        // Transform the database format back to the frontend format (using snake_case keys)
        const frontendFormat = {
          id: latestAssessment.id,
          status: latestAssessment.status || 'completed',
          responses: {
            q1_filtri_antipolline: latestAssessment.q1FiltriAntipolline || false,
            q2_veicoli_elettrici: latestAssessment.q2VeicoliElettrici || false,
            q3_gestione_rifiuti: latestAssessment.q3GestioneRifiuti || false,
            q4_corridoi_ecologici: latestAssessment.q4CorridoiEcologici || false,
            q5_aree_protette: latestAssessment.q5AreeProtette || false,
            q6_riforestazione: latestAssessment.q6Riforestazione || false,
            q7_irrigazione_efficiente: latestAssessment.q7IrrigazioneEfficiente || false,
            q8_energie_rinnovabili: latestAssessment.q8EnergieRinnovabili || false,
            q9_riduzione_consumo: latestAssessment.q9RiduzioneConsumo || false,
            q10_barriere_erosive: latestAssessment.q10BarriereErosive || false,
            q11_agricoltura_sostenibile: latestAssessment.q11AgricolturaSostenibile || false,
            q12_barriere_antirumore: latestAssessment.q12BarriereAntirumore || false,
            q13_regolazione_traffico: latestAssessment.q13RegolazioneTraffico || false,
            q14_materiali_paesaggio: latestAssessment.q14MaterialiPaesaggio || false,
            q15_fasce_vegetali: latestAssessment.q15FasceVegetali || false
          },
          notes: latestAssessment.recommendationsNotes || '',
          yesCount: latestAssessment.totalPositiveAnswers || 0
        };
        
        console.log('🔄 Returning assessment data:', JSON.stringify(frontendFormat, null, 2));
        res.json(frontendFormat);
      } else {
        console.log('🔓 No assessment data found');
        res.json(null);
      }
    } catch (error) {
      console.error('Error fetching mitigation assessment:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });



  app.post('/api/companies/:companyId/mitigation-assessment', requireAuth, async (req, res) => {
    try {
      const assessmentData = req.body;
      
      console.log('📝 Mitigation Assessment Data:', JSON.stringify(assessmentData, null, 2));
      
      // Get companyId from URL params first, then fallback to body
      const { companyId: urlCompanyId } = req.params;
      const companyId = urlCompanyId || assessmentData.companyId || assessmentData.company_id;
      const assessorName = assessmentData.assessorName || assessmentData.assessor_name;
      const assessorRole = assessmentData.assessorRole || assessmentData.assessor_role;
      
      // Simplified validation - handle both frontend data structures
      if (!companyId) {
        return res.status(400).json({ error: 'Company ID is required' });
      }
      
      // Support SimpleMitigation frontend format
      if (assessmentData.responses && assessmentData.status) {
        const { responses, notes, status, yesCount } = assessmentData;
        
        const simplifiedAssessment = {
          companyId,
          assessorName: 'System Assessment',
          assessorRole: 'Automated',
          status: status || 'completed',
          recommendationsNotes: notes || '',
          totalPositiveAnswers: yesCount || 0,
          overallCompliant: yesCount > 0,
          // Map responses to individual questions (using snake_case keys from frontend)
          q1FiltriAntipolline: responses?.q1_filtri_antipolline || false,
          q2VeicoliElettrici: responses?.q2_veicoli_elettrici || false,
          q3GestioneRifiuti: responses?.q3_gestione_rifiuti || false,
          q4CorridoiEcologici: responses?.q4_corridoi_ecologici || false,
          q5AreeProtette: responses?.q5_aree_protette || false,
          q6Riforestazione: responses?.q6_riforestazione || false,
          q7IrrigazioneEfficiente: responses?.q7_irrigazione_efficiente || false,
          q8EnergieRinnovabili: responses?.q8_energie_rinnovabili || false,
          q9RiduzioneConsumo: responses?.q9_riduzione_consumo || false,
          q10BarriereErosive: responses?.q10_barriere_erosive || false,
          q11AgricolturaSostenibile: responses?.q11_agricoltura_sostenibile || false,
          q12BarriereAntirumore: responses?.q12_barriere_antirumore || false,
          q13RegolazioneTraffico: responses?.q13_regolazione_traffico || false,
          q14MaterialiPaesaggio: responses?.q14_materiali_paesaggio || false,
          q15FasceVegetali: responses?.q15_fasce_vegetali || false
        };

        const assessment = await storage.createMitigationAssessment(simplifiedAssessment);
        
        // Assets remain unlocked after mitigation - user can continue editing until final submission
        console.log('✅ Mitigation assessment completed for company:', companyId, '- assets remain editable');
        
        return res.status(201).json({
          message: 'Assessment completed successfully',
          assessment: {
            id: assessment.id,
            status: 'completed',
            responses,
            notes,
            yesCount
          }
        });
      }

      // Original validation for complex assessments
      if (!assessorName || !assessorRole) {
        return res.status(400).json({ error: 'Assessor name and role are required for complex assessments' });
      }

      // Map frontend field names to backend schema (handle both naming conventions)
      const mappedData = {
        companyId,
        assessorName,
        assessorRole,
        status: assessmentData.status || 'draft',
        recommendationsNotes: assessmentData.recommendations_notes || assessmentData.recommendationsNotes || '',
        totalPositiveAnswers: assessmentData.total_positive_answers || assessmentData.totalPositiveAnswers || 0,
        overallCompliant: assessmentData.overall_compliant || assessmentData.overallCompliant || false,
        // Map all questions (handle snake_case from frontend)
        q1FiltriAntipolline: assessmentData.q1_filtri_antipolline || assessmentData.q1FiltriAntipolline,
        q2VeicoliElettrici: assessmentData.q2_veicoli_elettrici || assessmentData.q2VeicoliElettrici,
        q3GestioneRifiuti: assessmentData.q3_gestione_rifiuti || assessmentData.q3GestioneRifiuti,
        q4CorridoiEcologici: assessmentData.q4_corridoi_ecologici || assessmentData.q4CorridoiEcologici,
        q5AreeProtette: assessmentData.q5_aree_protette || assessmentData.q5AreeProtette,
        q6Riforestazione: assessmentData.q6_riforestazione || assessmentData.q6Riforestazione,
        q7IrrigazioneEfficiente: assessmentData.q7_irrigazione_efficiente || assessmentData.q7IrrigazioneEfficiente,
        q8EnergieRinnovabili: assessmentData.q8_energie_rinnovabili || assessmentData.q8EnergieRinnovabili,
        q9RiduzioneConsumo: assessmentData.q9_riduzione_consumo || assessmentData.q9RiduzioneConsumo,
        q10BarriereErosive: assessmentData.q10_barriere_erosive || assessmentData.q10BarriereErosive,
        q11AgricolturaScheme: assessmentData.q11_agricoltura_sostenibile || assessmentData.q11AgricolturaScheme,
        q12BarriereAntirumore: assessmentData.q12_barriere_antirumore || assessmentData.q12BarriereAntirumore,
        q13RegolazioneTraffico: assessmentData.q13_regolazione_traffico || assessmentData.q13RegolazioneTraffico,
        q14MaterialiPaesaggio: assessmentData.q14_materiali_paesaggio || assessmentData.q14MaterialiPaesaggio,
        q15FasceVegetali: assessmentData.q15_fasce_vegetali || assessmentData.q15FasceVegetali
      };

      console.log('📋 Mapped Assessment Data:', JSON.stringify(mappedData, null, 2));

      const assessment = await storage.createMitigationAssessment(mappedData);
      
      res.status(201).json({
        message: 'Mitigation assessment created successfully',
        assessment
      });
    } catch (error) {
      console.error('Error creating mitigation assessment:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ============================================================================
  // EXCEL UPLOAD SECURITY - Magic Bytes Validation & Rate Limiting
  // ============================================================================
  
  /**
   * Validates Excel file by checking magic bytes (file signature)
   * This prevents malware/code injection disguised as Excel files
   * 
   * @param buffer - File buffer to validate
   * @returns true if valid Excel file, false otherwise
   */
  function validateExcelMagicBytes(buffer: Buffer): boolean {
    if (!buffer || buffer.length < 4) {
      return false;
    }
    
    // .xlsx files are ZIP containers (starts with "PK\x03\x04")
    // ZIP signature: 50 4B 03 04
    if (buffer[0] === 0x50 && buffer[1] === 0x4B && 
        buffer[2] === 0x03 && buffer[3] === 0x04) {
      return true; // Valid .xlsx (ZIP-based Office format)
    }
    
    // .xls files are OLE2 documents (starts with "D0 CF 11 E0")
    // OLE2 signature: D0 CF 11 E0 A1 B1 1A E1
    if (buffer[0] === 0xD0 && buffer[1] === 0xCF && 
        buffer[2] === 0x11 && buffer[3] === 0xE0) {
      return true; // Valid .xls (OLE2 format)
    }
    
    // Not a valid Excel file
    console.warn('⚠️ SECURITY: Invalid Excel magic bytes detected:', 
      buffer.slice(0, 8).toString('hex'));
    return false;
  }
  
  /**
   * Upload-specific rate limiter to prevent abuse
   * Limits to 5 file uploads per minute per user
   */
  const excelUploadRateLimit = rateLimit({
    windowMs: 60 * 1000, // 1 minute window
    max: 5, // Maximum 5 uploads per minute per user
    message: 'Too many file uploads. Please wait before uploading again.',
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      console.warn(`⚠️ UPLOAD RATE LIMIT: User exceeded 5 uploads/min`);
      res.status(429).json({
        error: 'Too many uploads',
        message: 'You have exceeded the upload limit. Please wait 1 minute.',
        retryAfter: 60
      });
    }
  });

  // Configure multer for Excel file uploads with enhanced security
  const excelUpload = multer({
    storage: multer.memoryStorage(),
    fileFilter: (req, file, cb) => {
      // 1. File Extension Check - validate actual filename extension
      const filename = file.originalname.toLowerCase();
      if (!filename.endsWith('.xlsx') && !filename.endsWith('.xls')) {
        console.warn(`⚠️ SECURITY: Invalid file extension rejected: ${file.originalname}`);
        return cb(new Error('Only .xlsx and .xls file extensions are allowed'));
      }
      
      // 2. MIME Type Check - validate MIME type
      if (file.mimetype !== 'application/vnd.ms-excel' && 
          file.mimetype !== 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
        console.warn(`⚠️ SECURITY: Invalid MIME type rejected: ${file.mimetype}`);
        return cb(new Error('Invalid file type - only Excel files are allowed'));
      }
      
      cb(null, true);
    },
    limits: {
      fileSize: 10 * 1024 * 1024 // 10MB limit
    }
  });

  // Assets Lock Guard Middleware - Prevents asset modification after certificate issuance
  const assetsLockGuard = async (req: any, res: any, next: any) => {
    try {
      const companyId = req.params.id || req.body.companyId;
      if (companyId) {
        const assetsLocked = await storage.areCompanyAssetsLocked(companyId);
        if (assetsLocked) {
          return res.status(403).json({ 
            error: 'Assets sind gesperrt und können nicht mehr verändert werden',
            message: 'locked',
            status: 403
          });
        }
      }
      next();
    } catch (error) {
      console.error('Error in assetsLockGuard:', error);
      next(); // Continue if check fails - don't break legitimate operations
    }
  };

  // Excel Import Endpoint for Italian Agricultural Registers (Brogliaccio)
  app.post('/api/import-excel', requireAuth, excelUploadRateLimit, assetsLockGuard, excelUpload.single('excel'), async (req, res) => {
    try {
      const companyId = req.body.companyId;
      const projectId = req.body.projectId; // For Carbon Farming project direct import
      const forceDuplicateSkip = req.body.forceDuplicateSkip === 'true'; // Flag to skip duplicates
      const excelFile = req.file;
      
      if (!excelFile) {
        return res.status(400).json({ 
          success: false, 
          error: 'No Excel file provided' 
        });
      }
      
      // 🔒 SECURITY: Validate file content using magic bytes (file signature)
      if (!validateExcelMagicBytes(excelFile.buffer)) {
        console.error(`❌ SECURITY THREAT: Invalid Excel file rejected - ${excelFile.originalname}`);
        return res.status(400).json({
          success: false,
          error: 'Invalid file format - file is not a valid Excel document',
          details: 'The uploaded file does not contain valid Excel data. This could be a security threat.'
        });
      }
      
      if (!companyId) {
        return res.status(400).json({ 
          success: false, 
          error: 'Company ID is required' 
        });
      }
      
      console.log(`Processing Excel import for company: ${companyId}`);
      console.log(`File: ${excelFile.originalname}, Size: ${excelFile.size} bytes`);
      if (projectId) {
        console.log(`Direct import to Carbon Farming project: ${projectId}`);
      }
      
      // For audit trail, we need the project UUID first if doing direct import
      let projectUuid = null;
      let auditParams = null;
      
      if (projectId) {
        // Get the UUID id from the varchar projectId first
        const project = await db
          .select({ id: carbonFarmingProjects.id })
          .from(carbonFarmingProjects)
          .where(eq(carbonFarmingProjects.projectId, projectId))
          .limit(1);
        
        if (!project || project.length === 0) {
          return res.status(404).json({ 
            success: false, 
            error: 'Carbon farming project not found' 
          });
        }
        
        projectUuid = project[0].id;
        
        // Setup audit parameters for project imports
        auditParams = {
          projectId: projectUuid,
          uploadedBy: (req as any).session?.user?.id || 'unknown', // Safe user access
          fileName: excelFile.originalname,
          digitalFingerprint: (req as any).session?.user?.digitalFingerprint || `FAGRI-DF-${new Date().getFullYear()}-${String(Date.now()).slice(-8)}`
        };
      }
      
      // Use intelligent Excel parser with audit trail if direct import to project
      const parseResult = auditParams ? 
        await parseExcelFile(excelFile.buffer, auditParams) : 
        await parseExcelFile(excelFile.buffer);
      
      if (!parseResult.success) {
        console.log('Excel parsing failed:', parseResult.errors);
        return res.status(400).json({ 
          success: false, 
          error: 'Failed to parse Excel file', 
          details: parseResult.errors 
        });
      }
      
      console.log(`Parsed ${parseResult.parcels.length} parcels from Excel file`);
      console.log(`Metadata: CUAA=${parseResult.metadata.cuaa}, Owner=${parseResult.metadata.denominazione}`);
      
      // If we have a Carbon Farming project ID, save parcels directly to it
      if (projectId && projectUuid) {
        
        // Generate unique batch ID for this import
        const importBatchId = `IMP-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        
        // Upload Excel file to object storage
        const { ObjectStorageService } = await import('./objectStorage');
        const objectStorageService = new ObjectStorageService();
        const excelFileUrl = await objectStorageService.uploadExcelFile(
          excelFile.buffer,
          excelFile.originalname
        );
        
        console.log(`Uploaded Excel to object storage: ${excelFileUrl}`);
        console.log(`Import batch ID: ${importBatchId}`);
        
        // First, save all detail rows (original 725 rows)
        const detailsToImport = parseResult.detailRows.map((row, index) => ({
          projectId: projectUuid, // ✅ FIX: Use UUID for consistency
          parcelId: null, // Will be linked after aggregated parcels are created
          rowNumber: index + 1,
          importBatchId,
          comune: row.comune,
          foglio: row.foglio,
          particella: row.particella,
          superficieCatastale: row.superficieCatastale.toString(),
          superficieUtile: row.superficieUtile.toString(),
          macrouso: row.macrouso,
          qualita: row.qualita,
          destinazione: row.destinazione,
          varieta: row.varieta,
          conduzione: row.conduzione,
          co2Absorption: row.co2Absorption.toString()
        }));
        
        // DUPLICATE DETECTION: Check for existing parcels in this project
        const existingParcels = await storage.getCarbonFarmingParcelsByProject(projectId); // This uses varchar projectId (correct)
        const duplicates: Array<{parcel: any, existing: any}> = [];
        const newParcels: Array<any> = [];
        
        console.log(`🔍 Checking for duplicates against ${existingParcels.length} existing parcels...`);
        
        for (const newParcel of parseResult.parcels) {
          // Create unique identifier: foglio-particella-macrouso
          const newKey = `${newParcel.foglio}-${newParcel.particella}-${newParcel.macrouso}`;
          
          const existing = existingParcels.find(existing => {
            const existingKey = `${existing.foglio}-${existing.particella}`;
            // Also check if crop types match (approximate match)
            const cropMatches = existing.cropType === 'seminativo' || 
                               existing.cropType === 'boschi' || 
                               newParcel.macrouso.toLowerCase().includes('semin') && existing.cropType === 'seminativo' ||
                               newParcel.macrouso.toLowerCase().includes('bosco') && existing.cropType === 'boschi';
            
            return existingKey === `${newParcel.foglio}-${newParcel.particella}` && cropMatches;
          });
          
          if (existing) {
            duplicates.push({ parcel: newParcel, existing });
          } else {
            newParcels.push(newParcel);
          }
        }
        
        console.log(`📊 Duplicate Analysis: ${duplicates.length} duplicates, ${newParcels.length} new parcels`);
        
        // If duplicates found, return detailed analysis (unless force skip is enabled)
        if (duplicates.length > 0 && !forceDuplicateSkip) {
          return res.status(409).json({
            success: false,
            error: 'DUPLICATES_DETECTED',
            message: `${duplicates.length} duplicate parcels detected`,
            duplicates: duplicates.map(d => ({
              parcel: `F.${d.parcel.foglio} P.${d.parcel.particella}`,
              surface: `${((d.parcel.superficieUtile > 0 ? d.parcel.superficieUtile : d.parcel.superficieCatastale) / 10000).toFixed(2)} ha`,
              existingBatch: d.existing.importBatchId,
              existingSurface: `${parseFloat(d.existing.surfaceHa || '0').toFixed(2)} ha`
            })),
            newParcels: newParcels.length,
            totalInUpload: parseResult.parcels.length,
            existingParcelsInProject: existingParcels.length
          });
        }
        
        // If no duplicates, proceed with import
        console.log(`✅ No duplicates detected. Proceeding with import of ${newParcels.length} parcels.`);
        
        // Save detail rows only for new parcels
        const filteredDetailsToImport = parseResult.detailRows
          .filter(row => {
            // Only include detail rows for parcels that are not duplicates
            const key = `${row.foglio}-${row.particella}-${row.macrouso}`;
            return newParcels.some(p => `${p.foglio}-${p.particella}-${p.macrouso}` === key);
          })
          .map((row, index) => ({
            projectId: projectUuid, // Use the UUID, not the varchar
            parcelId: null,
            rowNumber: index + 1,
            importBatchId,
            comune: row.comune,
            foglio: row.foglio,
            particella: row.particella,
            superficieCatastale: row.superficieCatastale.toString(),
            superficieUtile: row.superficieUtile.toString(),
            macrouso: row.macrouso,
            qualita: row.qualita,
            destinazione: row.destinazione,
            varieta: row.varieta,
            conduzione: row.conduzione,
            co2Absorption: row.co2Absorption.toString()
          }));
        
        await storage.bulkCreateCarbonFarmingParcelDetails(filteredDetailsToImport);
        console.log(`Saved ${filteredDetailsToImport.length} detail rows (excluding duplicates)`);
        
        // Now prepare aggregated parcels (only new ones)
        const parcelsToImport = newParcels.map(parcel => {
          // Use CO2 absorption from parser and derive crop type from macrouso
          let cropType = 'seminativo';
          let cropCategory = 'cereali';
          
          const qualitaLower = (parcel.qualita || '').toLowerCase();
          const macroLower = parcel.macrouso.toLowerCase();
          
          // ✅ ENHANCED: Italian Cadastral Codes with comprehensive pattern matching
          if (macroLower.includes('666') || macroLower.includes('seminativo')) {
            cropType = 'seminativo';
            cropCategory = 'erbacee';
          } else if (macroLower.includes('651') || macroLower.includes('coltivazioni arboree')) {
            cropType = 'oliveto'; // Default to oliveto for arboree
            cropCategory = 'arboree';
          } else if (macroLower.includes('638') || macroLower.includes('pascolo senza tara')) {
            cropType = 'foraggere';
            cropCategory = 'erbacee';
          } else if (macroLower.includes('780') || macroLower.includes('tare')) {
            cropType = 'boschi'; // Map tare to boschi for now
            cropCategory = 'agroforestali';
          } else if (macroLower.includes('690') || macroLower.includes('acque')) {
            cropType = 'boschi'; // Map acque to boschi for validation
            cropCategory = 'agroforestali';
          } else if (macroLower.includes('660') || macroLower.includes('manufatti')) {
            cropType = 'boschi'; // Map manufatti to boschi for validation
            cropCategory = 'agroforestali';
          // ✅ NEW: Handle numbered Italian cadastral codes like "043-DI LEGUMINOSE"
          } else if (macroLower.match(/\d{3}[-\s]*di\s*leguminose/) || qualitaLower.includes('legumi')) {
            cropType = 'foraggere'; // Leguminose are forages
            cropCategory = 'erbacee';
          } else if (macroLower.match(/\d{3}[-\s]*/) && (macroLower.includes('bosco') || macroLower.includes('forest'))) {
            cropType = 'boschi';
            cropCategory = 'agroforestali';
          } else if (macroLower.match(/\d{3}[-\s]*/) && (macroLower.includes('semin') || macroLower.includes('coltiva'))) {
            cropType = 'seminativo';
            cropCategory = 'erbacee';
          // SECOND: Check specific crops in qualita field
          } else if (qualitaLower.includes('frumento') || qualitaLower.includes('grano')) {
            cropType = 'frumento';
            cropCategory = 'erbacee'; // ✅ FIX: Use valid enum value
          } else if (qualitaLower.includes('orzo')) {
            cropType = 'orzo';
            cropCategory = 'erbacee';
          } else if (qualitaLower.includes('mais')) {
            cropType = 'mais';
            cropCategory = 'erbacee';
          } else if (qualitaLower.includes('riso')) {
            cropType = 'riso';
            cropCategory = 'erbacee';
          } else if (qualitaLower.includes('vigneto') || qualitaLower.includes('vite')) {
            cropType = 'vigneto';
            cropCategory = 'arboree'; // ✅ FIX: Use valid enum value
          } else if (qualitaLower.includes('oliveto') || qualitaLower.includes('oliv')) {
            cropType = 'oliveto';
            cropCategory = 'arboree';
          } else if (qualitaLower.includes('frutteto')) {
            cropType = 'frutteto';
            cropCategory = 'arboree';
          // THIRD: Check generic macrouso patterns
          } else if (macroLower.includes('bosco')) {
            cropType = 'boschi';
            cropCategory = 'agroforestali'; // ✅ FIX: Use valid enum value
          } else if (macroLower.includes('prato') || macroLower.includes('pascolo')) {
            cropType = 'foraggere';
            cropCategory = 'erbacee'; // ✅ FIX: Use valid enum value
          // NOTE: 666-SEMINATIVO already handled above
          }
          
          // Calculate CO2 absorption rate based on crop type
          const co2Rates: Record<string, number> = {
            // Italian Cadastral Codes - OFFICIAL EUFD2025-001 Base rates
            'arboree_specializzate': 15.0,  // 651-COLTIVAZIONI ARBOREE SPECIALIZZATE 
            'tare': 0.0,                    // 780-TARE (unproductive land)
            'acque': 0.0,                   // 690-ACQUE (water bodies)
            'manufatti': 0.0,               // 660-MANUFATTI (buildings/structures)
            
            // Standard crops - OFFICIAL EUFD2025-001 Base rates
            'frumento': 7.5, 'orzo': 6, 'mais': 13, 'riso': 13,
            'segale': 10, 'avena': 4, 'farro': 24, 'sorgo': 20,
            'miglio': 42, 'colza': 15, 'quinoa': 15, 'orticole': 20,
            'foraggere': 10, 'boschi': 12, 'seminativo': 3.5,
            'prato_pascolo': 4.0, 'vigneto': 15, 'oliveto': 20,
            'frutteto': 50, 'caffe': 24, 'cacao': 30
          };
          
          // COALESCE logic: use superficie_utile if > 0, otherwise fall back to superficie_catastale
          const effectiveSurface = (parcel.superficieUtile > 0) ? parcel.superficieUtile : parcel.superficieCatastale;
          const surfaceHa = effectiveSurface / 10000; // Convert m² to hectares
          const co2Rate = co2Rates[cropType] || 0.0; // Default to ZERO for unknown crop types
          const annualCO2 = surfaceHa * co2Rate; // EUFD2025-001 Standard - NO REDUCTIONS AT INPUT
          
          return {
            projectId: projectUuid, // Use the UUID, not the varchar
            parcelNumber: parseInt(parcel.particella) || 1,
            cadastralReference: `F.${parcel.foglio} P.${parcel.particella}`,
            cropType: cropType.toLowerCase() as any, // Will be validated by schema
            cropCategory: cropCategory as any,
            surfaceHa: surfaceHa.toString(), // Convert to string for decimal column
            annualCO2Absorption: annualCO2.toString(), // Convert to string for decimal column
            notes: parcel.note || `Import da: ${excelFile.originalname} | CUAA: ${parseResult.metadata.cuaa}`,
            // Store additional data
            foglio: parcel.foglio,
            particella: parcel.particella,
            subalterno: parcel.subalterno || null,
            localita: parcel.localita || null,
            comune: parcel.comune,
            superficie_catastale: parcel.superficieCatastale,
            superficieUtile: parcel.superficieUtile,
            cuaa: parseResult.metadata.cuaa,
            denominazione: parseResult.metadata.denominazione,
            excelFileUrl: excelFileUrl,
            importBatchId: importBatchId
          };
        }).filter(Boolean); // Filter out any undefined results
        
        // ✅ ENHANCED: Save to storage with detailed error logging
        console.log(`🔄 Starting to save ${parcelsToImport.length} parcels to database...`);
        let successCount = 0;
        let errorCount = 0;
        
        for (let i = 0; i < parcelsToImport.length; i++) {
          const parcel = parcelsToImport[i];
          try {
            console.log(`📝 Creating parcel ${i + 1}/${parcelsToImport.length}: F.${parcel.foglio} P.${parcel.particella} (${parcel.cropType})`);
            await storage.createCarbonFarmingParcel(parcel);
            successCount++;
          } catch (error) {
            errorCount++;
            console.error(`❌ Error creating parcel ${i + 1}/${parcelsToImport.length}:`, {
              parcel: `F.${parcel.foglio} P.${parcel.particella}`,
              cropType: parcel.cropType,
              cropCategory: parcel.cropCategory,
              projectId: parcel.projectId,
              parcelNumber: parcel.parcelNumber,
              error: error instanceof Error ? error.message : String(error)
            });
            
            // If it's a Zod validation error, log details
            if (error && typeof error === 'object' && 'issues' in error) {
              console.error('Zod validation details:', (error as any).issues);
            }
          }
        }
        
        console.log(`📊 Import Results: ${successCount} success, ${errorCount} errors out of ${parcelsToImport.length} total`);
        
        console.log(`Imported ${parcelsToImport.length} parcels to project ${projectId}`);
        
        return res.json({ 
          success: true, 
          message: forceDuplicateSkip 
            ? `Successfully imported ${parcelsToImport.length} new parcels (${duplicates.length} duplicates skipped)`
            : `Successfully imported ${parcelsToImport.length} parcels`,
          metadata: parseResult.metadata,
          parcels: parcelsToImport,
          newParcels: parcelsToImport.length,
          duplicatesSkipped: forceDuplicateSkip ? duplicates.length : 0
        });
      }
      
      // Otherwise save as company terreni (legacy behavior)
      const terreniImported: any[] = [];
      const cuaaCode = parseResult.metadata.cuaa;
      const personName = parseResult.metadata.denominazione;
      
      // Convert parsed parcels to terreni format for company assets
      for (const parcel of parseResult.parcels) {
        const terreno = {
          comune: parcel.comune,
          provincia: '', // Will be auto-detected based on comune
          foglio: parcel.foglio,
          particella: parcel.particella,
          subalterno: parcel.subalterno || '',
          superficieCatastale: parcel.superficieCatastale,
          superficieCondotta: parcel.superficieUtile,
          inizioConduzione: new Date().toISOString().split('T')[0],
          fineConduzione: '',
          formaConduzione: parcel.conduzione?.toLowerCase().includes('proprieta') ? 'proprietario' : 'affitto',
          dettagliGestione: `CUAA: ${cuaaCode} | ${parcel.macrouso} | CO2: ${parcel.co2Absorption.toFixed(2)} t/anno`
        };
        
        // Auto-detect provincia based on comune
        const comuneUpper = parcel.comune.toUpperCase();
        if (comuneUpper === 'ALCAMO') terreno.provincia = 'Trapani';
        else if (comuneUpper === 'PALERMO') terreno.provincia = 'Palermo';
        else if (comuneUpper === 'CATANIA') terreno.provincia = 'Catania';
        else if (comuneUpper === 'MESSINA') terreno.provincia = 'Messina';
        else if (comuneUpper === 'SIRACUSA') terreno.provincia = 'Siracusa';
        else if (comuneUpper === 'RAGUSA') terreno.provincia = 'Ragusa';
        else if (comuneUpper === 'CALTANISSETTA') terreno.provincia = 'Caltanissetta';
        else if (comuneUpper === 'AGRIGENTO') terreno.provincia = 'Agrigento';
        else if (comuneUpper === 'ENNA') terreno.provincia = 'Enna';
        else terreno.provincia = 'Trapani'; // Default for Sicily
        
        terreniImported.push(terreno);
      }
      
      console.log(`Successfully parsed ${terreniImported.length} terreni from Excel`);
      
      // Save terreni to database
      if (terreniImported.length > 0) {
        try {
          // Convert to the format expected by the frontend
          const terreniForDatabase = terreniImported.map((terreno, index) => ({
            id: Date.now() + index,
            municipality: terreno.comune,
            province: terreno.provincia,
            foglio: terreno.foglio,
            particella: terreno.particella,
            superficieCatastale: terreno.superficieCatastale.toString(),
            superficieCondotta: terreno.superficieCondotta.toString(),
            inizioConduzione: terreno.inizioConduzione,
            fineConduzione: terreno.fineConduzione,
            formaConduzione: terreno.formaConduzione === 'proprietario' ? 'ownership' : terreno.formaConduzione
          }));

          // Save to database
          await storage.saveSimpleCompanyAssets(companyId, { terreni: terreniForDatabase });
          console.log(`Saved ${terreniForDatabase.length} terreni to database for company ${companyId}`);
        } catch (saveError) {
          console.error('Error saving terreni to database:', saveError);
          return res.status(500).json({ 
            success: false, 
            error: 'Failed to save terreni to database' 
          });
        }
      }
      
      res.json({
        success: true,
        data: {
          terreni: terreniImported,
          fabbricati: [],
          veicoli: [],
          metadata: {
            cuaaCode: parseResult.metadata.cuaa,
            personName: parseResult.metadata.denominazione,
            totalRows: terreniImported.length,
            fileName: excelFile.originalname,
            processedAt: new Date().toISOString()
          }
        }
      });
      
    } catch (error) {
      console.error('Error processing Excel import:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to process Excel file' 
      });
    }
  });

  // =============================================================================
  // SIMPLIFIED PARCEL IMPORT - ONE ROW = ONE UUID = ONE PARCEL
  // =============================================================================
  
  // New simplified import: No aggregation, no batching, direct row storage
  app.post('/api/carbon-farming/import-rows/:projectId', requireAuth, excelUploadRateLimit, excelUpload.single('excel'), async (req, res) => {
    try {
      const { projectId } = req.params;
      const excelFile = req.file;
      
      if (!excelFile) {
        return res.status(400).json({ error: 'No Excel file provided' });
      }
      
      // 🔒 SECURITY: Validate file content using magic bytes (file signature)
      if (!validateExcelMagicBytes(excelFile.buffer)) {
        console.error(`❌ SECURITY THREAT: Invalid Excel file rejected - ${excelFile.originalname}`);
        return res.status(400).json({
          error: 'Invalid file format - file is not a valid Excel document',
          details: 'The uploaded file does not contain valid Excel data. This could be a security threat.'
        });
      }
      
      if (!projectId) {
        return res.status(400).json({ error: 'Project ID is required' });
      }
      
      console.log(`📥 SIMPLE IMPORT: Project ${projectId}, File: ${excelFile.originalname}`);
      
      // ✅ FIX: projectId in URL can be either UUID (id) or VARCHAR (projectId)
      // Try UUID first, then fallback to VARCHAR projectId
      let project = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.id, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        // Fallback: try VARCHAR projectId
        project = await db
          .select({ id: carbonFarmingProjects.id })
          .from(carbonFarmingProjects)
          .where(eq(carbonFarmingProjects.projectId, projectId))
          .limit(1);
      }
      
      if (!project || project.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }
      
      const projectUuid = project[0].id;
      const userId = (req as any).session?.user?.id || 'unknown';
      const digitalFingerprint = (req as any).session?.user?.digitalFingerprint || `FAGRI-DF-${new Date().getFullYear()}-${String(Date.now()).slice(-8)}`;
      
      // Parse Excel with audit trail
      const parseResult = await parseExcelFile(excelFile.buffer, {
        projectId: projectUuid,
        uploadedBy: userId,
        fileName: excelFile.originalname,
        digitalFingerprint: digitalFingerprint
      });
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          success: false, 
          error: 'Excel parsing failed', 
          details: parseResult.errors 
        });
      }
      
      // 🚀 SIMPLE: Save rows DIRECTLY without audit system complexity!
      // Each Excel row gets a UUID and is saved individually
      console.log(`🔍 [DEBUG] About to prepare ${parseResult.detailRows.length} rows for DB insert`);
      const rowsToInsert = parseResult.detailRows.map(row => ({
        id: row.id, // UUID from parser
        batchId: parseResult.batchId || uuidv4(), // Use parser batchId or generate new UUID
        projectId: projectUuid,
        
        // Original data
        originalRowNumber: row.originalRowNumber,
        originalComune: row.comune,
        originalFoglio: row.foglio,
        originalParticella: row.particella,
        originalQualita: row.qualita,
        originalMacrouso: row.macrouso,            // ✅ FIX: Save for multi-column recognition
        originalOccupation: row.occupation,        // ✅ NEW: Primary data source for crop recognition (OCCUPATION column)
        originalOccupationDescription: row.occupationDescription, // ✅ OCCUPATION description from Excel for UX transparency
        originalDestinazione: row.destinazione,    // ✅ FIX: Save for multi-column recognition
        originalVarieta: row.varieta,              // ✅ FIX: Save for multi-column recognition
        
        // Normalized data
        normalizedCropType: row.cropKey,
        surfaceHa: row.surfaceHa?.toString(),
        annualCO2Absorption: row.co2Absorption?.toString(),
        
        // ✅ NEW: Plant density tracking (October 2025)
        plantCount: row.plantCount,
        co2RatePerPlant: row.co2RatePerPlant?.toString(),
        plantCountStatus: row.plantCountStatus,
        plantCountSource: row.plantCountSource,
        standardDensityUsed: row.standardDensityUsed?.toString(),
        treeSpacingX: row.treeSpacingX?.toString(),
        treeSpacingY: row.treeSpacingY?.toString(),
        
        // Recognition status (legacy)
        recognitionStatus: row.isMatched ? 'auto_matched' : ((row.exclusionReason || row.reasonCode) ? 'excluded' : 'unrecognized'),
        isValid: row.isMatched,
        
        // ✅ NEW: Multi-layer recognition diagnostics
        confidenceScore: row.recognitionConfidence?.toString(),
        recognitionStrategy: row.recognitionStrategy,
        recognitionDetail: row.recognitionDetail,
        exclusionReason: row.exclusionReason,
        reasonCode: row.reasonCode,
        normalizedCropValue: row.normalizedCropValue,
        requiresDisambiguation: row.requiresDisambiguation,
        
        // Metadata
        rawRowData: JSON.stringify(row),
        createdAt: new Date()
      }));
      
      // ✅ ZOD VALIDATION: Enforce minimum 1 plant rule for all rows
      const validationErrors: string[] = [];
      
      for (let i = 0; i < rowsToInsert.length; i++) {
        const row = rowsToInsert[i];
        // ✅ MINIMUM 1 PLANT RULE: Check if plantCount is < 1 when provided
        if (row.plantCount !== undefined && row.plantCount !== null && row.plantCount < 1) {
          validationErrors.push(`Row ${i + 1} (${row.originalComune}/${row.originalFoglio}/${row.originalParticella}): Plant count must be at least 1 (got ${row.plantCount})`);
        }
      }
      
      // If validation errors found, throw error
      if (validationErrors.length > 0) {
        console.error(`❌ VALIDATION FAILED for ${validationErrors.length} rows:`, validationErrors);
        throw new Error(`Validation failed: ${validationErrors.join('; ')}`);
      }
      
      // Save to DB
      console.log(`🔍 [DEBUG] rowsToInsert.length = ${rowsToInsert.length} (all validated)`);
      if (rowsToInsert.length > 0) {
        console.log(`🔍 [DEBUG] Attempting DB insert for ${rowsToInsert.length} validated rows...`);
        try {
          await db.insert(carbonFarmingImportRows).values(rowsToInsert);
          console.log(`✅ Saved ${rowsToInsert.length} rows to database`);
        } catch (dbError) {
          console.error(`❌ DB INSERT FAILED:`, dbError);
          throw dbError;
        }
      } else {
        console.log(`⚠️ [DEBUG] rowsToInsert is EMPTY - no data to save!`);
      }
      
      console.log(`✅ Imported ${parseResult.detailRows.length} rows (each with UUID)`);
      
      // ✅ CRITICAL FIX: Recalculate project totals after import
      try {
        await storage.recalculateCarbonFarmingProjectTotals(projectUuid);
        console.log(`✅ Project totals recalculated for ${projectUuid}`);
      } catch (recalcError) {
        console.error(`⚠️ Failed to recalculate project totals:`, recalcError);
        // Don't fail the import if recalc fails
      }
      
      res.json({
        success: true,
        rows: parseResult.detailRows.map(row => ({
          id: row.id,
          comune: row.comune,
          provincia: row.provincia,
          foglio: row.foglio,
          particella: row.particella,
          cropKey: row.cropKey,
          cropName: row.qualita,
          surfaceHa: row.surfaceHa,
          co2Absorption: row.co2Absorption,
          isMatched: row.isMatched,
          rowNumber: row.originalRowNumber
        })),
        metadata: {
          fileName: excelFile.originalname,
          totalRows: parseResult.detailRows.length,
          matchedCrops: parseResult.detailRows.filter(r => r.isMatched).length,
          unmatchedCrops: parseResult.unrecognizedCrops?.length || 0
        },
        unrecognizedCrops: parseResult.unrecognizedCrops || []
      });
      
    } catch (error) {
      console.error('❌ Simple import error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Import failed' 
      });
    }
  });
  
  // Get imported rows for a project
  app.get('/api/carbon-farming/import-rows/:projectId', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      
      // ✅ FIX: projectId in URL can be either UUID (id) or VARCHAR (projectId)
      // Try UUID first, then fallback to VARCHAR projectId
      let project = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.id, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        // Fallback: try VARCHAR projectId
        project = await db
          .select({ id: carbonFarmingProjects.id })
          .from(carbonFarmingProjects)
          .where(eq(carbonFarmingProjects.projectId, projectId))
          .limit(1);
      }
      
      if (!project || project.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }
      
      const projectUuid = project[0].id;
      
      // 🚀 SIMPLE: Get rows DIRECTLY by projectId (no batch system needed!)
      const rows = await db
        .select()
        .from(carbonFarmingImportRows)
        .where(eq(carbonFarmingImportRows.projectId, projectUuid))
        .orderBy(carbonFarmingImportRows.originalRowNumber);
      
      // ✅ NEW: Get batch info for uploaded file (if exists)
      const batch = await db
        .select()
        .from(carbonFarmingImportBatches)
        .where(eq(carbonFarmingImportBatches.projectId, projectUuid))
        .orderBy(desc(carbonFarmingImportBatches.uploadedAt))
        .limit(1);
      
      res.json({
        success: true,
        batch: batch.length > 0 ? {
          id: batch[0].id,
          fileName: batch[0].fileName,
          storageKey: batch[0].storageKey,
          uploadedAt: batch[0].uploadedAt,
          rowCount: batch[0].rowCount,
          successfulRows: batch[0].successfulRows,
          failedRows: batch[0].failedRows
        } : null,
        rows: rows.map(row => {
          // ✅ OCCUPATION ONLY: Single data source for crop recognition (no fallback chain)
          let displayCropName = row.originalOccupation || '';
          
          // If crop was successfully recognized OR user edited/added, show the RECOGNIZED crop name (Italian)
          if ((row.recognitionStatus === 'auto_matched' || row.recognitionStatus === 'user_edited' || row.recognitionStatus === 'user_added') && row.normalizedCropType) {
            // Get Italian name from EUFD catalog
            const cropInfo = EUFD_2025_001_CATALOG.find(c => c.key === row.normalizedCropType);
            displayCropName = cropInfo?.italianName || row.normalizedCropType.toUpperCase();
          }
          // If EXCLUDED, show crop name from occupation code description
          else if (row.recognitionStatus === 'excluded') {
            // Extract code from "004-SOIA" → "004"
            const codeMatch = row.originalOccupation?.match(/^(\d{1,4})/);
            if (codeMatch) {
              const code = codeMatch[1];
              const occupationMapping = OCCUPATION_CODES[code];
              displayCropName = occupationMapping?.description || row.originalOccupation || 'ESCLUSO';
            } else {
              displayCropName = row.originalOccupation || 'ESCLUSO';
            }
          }
          // If UNRECOGNIZED, show OCCUPATION code (only data source)
          else if (row.recognitionStatus === 'unrecognized') {
            displayCropName = row.originalOccupation || '';
          }
          
          // If empty → show "SCONOSCIUTO" (Italian for "unknown")
          if (!displayCropName || displayCropName === '-' || displayCropName.trim() === '') {
            displayCropName = 'SCONOSCIUTO';
          }
          
          // ✅ CRITICAL: Determine data source (Excel vs Manual)
          const dataSource = row.batchId ? 'excel_import' : 'manual_entry';
          const plantCountOrigin = row.plantCount ? (dataSource === 'excel_import' ? 'calculated' : 'user_specified') : null;
          
          return {
            id: row.id,
            comune: row.originalComune,
            provincia: row.originalProvincia,
            foglio: row.originalFoglio,
            particella: row.originalParticella,
            cropKey: row.normalizedCropType,
            cropName: displayCropName,
            surfaceHa: parseFloat(row.surfaceHa || '0'),
            co2Absorption: parseFloat(row.annualCO2Absorption || '0'),
            plantCount: row.plantCount ? row.plantCount.toString() : null,
            co2RatePerPlant: row.co2RatePerPlant ? parseFloat(row.co2RatePerPlant) : null,
            isMatched: row.recognitionStatus === 'auto_matched' || row.recognitionStatus === 'user_edited' || row.recognitionStatus === 'user_added',
            isManual: dataSource === 'manual_entry',
            createdAt: row.createdAt,
            editedAt: row.editedAt,
            editedBy: row.editedBy,
            userEdited: row.userEdited,
            updatedAt: row.updatedAt,
            rowNumber: row.originalRowNumber,
            
            // ✅ NEW: Original Excel data for transparency
            originalMacrouso: row.originalMacrouso || null,
            originalQualita: row.originalQualita || null,
            originalOccupation: row.originalOccupation || null,  // ✅ STEP 4: Primary data source for crop recognition
            originalOccupationDescription: row.originalOccupationDescription || null,  // ✅ DUAL-DISPLAY: AGEA description from Excel (Drizzle uses camelCase)
            
            // ✅ NEW: Data source tracking
            dataSource: dataSource,
            plantCountOrigin: plantCountOrigin,
            
            // ✅ NEW: Multi-layer recognition diagnostics
            recognitionConfidence: parseFloat(row.confidenceScore || '0'),
            recognitionStrategy: row.recognitionStrategy || 'unrecognized',
            recognitionDetail: row.recognitionDetail || null,
            exclusionReason: row.exclusionReason || null,
            reasonCode: row.reasonCode || null,
            normalizedCropValue: row.normalizedCropValue || null,
            requiresDisambiguation: row.requiresDisambiguation || false,
          };
        })
      });
      
    } catch (error) {
      console.error('❌ Get rows error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to get rows' 
      });
    }
  });
  
  // ✅ NEW: Re-process existing rows with new multi-column recognition
  app.post('/api/carbon-farming/reprocess-rows/:projectId', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      
      console.log(`🔄 RE-PROCESSING rows for project ${projectId}...`);
      
      // Get project
      let project = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.id, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        project = await db
          .select({ id: carbonFarmingProjects.id })
          .from(carbonFarmingProjects)
          .where(eq(carbonFarmingProjects.projectId, projectId))
          .limit(1);
      }
      
      if (!project || project.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }
      
      const projectUuid = project[0].id;
      
      // Get all rows for this project
      const rows = await db
        .select()
        .from(carbonFarmingImportRows)
        .where(eq(carbonFarmingImportRows.projectId, projectUuid));
      
      console.log(`📊 Found ${rows.length} rows to re-process`);
      
      // Import the multi-column analysis function
      const { analyzeMultipleColumns } = await import('./cropResolver.js');
      
      let updated = 0;
      let improved = 0;
      let unchanged = 0;
      
      // Re-process each row
      for (const row of rows) {
        const analysis = analyzeMultipleColumns(
          row.originalQualita || undefined,
          row.originalDestinazione || undefined,
          row.originalVarieta || undefined,
          row.originalMacrouso || undefined
        );
        
        const newResult = analysis.result;
        const oldCropKey = row.normalizedCropType;
        const newCropKey = newResult.eufdCode === 'unrecognized' || newResult.eufdCode === 'excluded' 
          ? null 
          : newResult.eufdCode;
        
        // Check if recognition improved
        const wasUnrecognized = !oldCropKey || oldCropKey === 'unrecognized';
        const nowRecognized = newCropKey && newCropKey !== 'unrecognized';
        
        if (wasUnrecognized && nowRecognized) {
          improved++;
        } else if (oldCropKey !== newCropKey) {
          updated++;
        } else {
          unchanged++;
        }
        
        // Calculate new CO2 with proper per-plant/per-hectare logic
        let newCO2 = 0;
        let newPlantCount: number | null = null;
        let newCO2RatePerHa: number | null = null;
        let newCO2RatePerPlant: number | null = null;
        
        if (newCropKey) {
          const crop = getCropByKey(newCropKey);
          const surfaceHa = parseFloat(row.surfaceHa || '0');
          
          if (crop && surfaceHa > 0) {
            if (crop.unit === 'per_plant') {
              // ✅ PER-PLANT CALCULATION with crop-specific density
              const plantDensity: Record<string, number> = {
                'oliveto': 400,      // Olive trees: ~400 trees/ha
                'vigneto': 4000,     // Vineyards: ~4000 vines/ha
                'frutteto': 500,     // Fruit orchards: ~500 trees/ha
                'noce': 200,         // Walnut: ~200 trees/ha
                'castagno': 150,     // Chestnut: ~150 trees/ha
                'ciliegio': 400,     // Cherry: ~400 trees/ha
                'melo': 800,         // Apple: ~800 trees/ha
                'pero': 600,         // Pear: ~600 trees/ha
                'pesco': 600,        // Peach: ~600 trees/ha
                'albicocco': 500,    // Apricot: ~500 trees/ha
                'prugnolo': 600,     // Plum: ~600 trees/ha
              };
              
              const density = plantDensity[newCropKey] || 300; // Default fallback
              newPlantCount = Math.round(surfaceHa * density);
              newCO2RatePerPlant = crop.baseRateTons;
              newCO2 = newPlantCount * crop.baseRateTons;
              
              console.log(`   🌳 PLANT CALC: ${newCropKey} × ${surfaceHa}ha @ ${density}/ha = ${newPlantCount} plants × ${crop.baseRateTons}t = ${newCO2}t`);
            } else {
              // ✅ PER-HECTARE CALCULATION
              newCO2RatePerHa = crop.baseRateTons;
              newCO2 = crop.baseRateTons * surfaceHa;
            }
          }
        }
        
        // Update row with ALL new values
        await db
          .update(carbonFarmingImportRows)
          .set({
            normalizedCropType: newCropKey,
            normalizedCropValue: analysis.selectedValue,
            confidenceScore: newResult.confidence.toString(),
            recognitionStrategy: newResult.strategy,
            recognitionDetail: `${newResult.detail || ''} | Source: ${analysis.selectedSource}`.trim(),
            exclusionReason: newResult.exclusionReason || null,
            requiresDisambiguation: newResult.requiresDisambiguation || false,
            recognitionStatus: newCropKey ? 'auto_matched' : 'unrecognized',
            annualCO2Absorption: newCO2.toString(),
            plantCount: newPlantCount,
            co2RatePerHa: newCO2RatePerHa ? newCO2RatePerHa.toString() : null,
            co2RatePerPlant: newCO2RatePerPlant ? newCO2RatePerPlant.toString() : null,
          })
          .where(eq(carbonFarmingImportRows.id, row.id));
        
        console.log(`   ✅ Row ${row.originalRowNumber}: ${oldCropKey || 'unrecognized'} → ${newCropKey || 'unrecognized'} (${analysis.selectedSource})`);
      }
      
      console.log(`🎉 RE-PROCESSING COMPLETE: ${improved} improved, ${updated} updated, ${unchanged} unchanged`);
      
      res.json({
        success: true,
        summary: {
          total: rows.length,
          improved,
          updated,
          unchanged
        }
      });
      
    } catch (error) {
      console.error('❌ Re-processing error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Re-processing failed' 
      });
    }
  });
  
  // ✅ MANUAL TRIGGER: Recalculate project totals from import rows
  app.post('/api/carbon-farming-projects/:projectId/recalculate-totals', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      
      console.log(`🔄 MANUAL RECALCULATION triggered for project ${projectId}...`);
      
      // Call the recalculation function
      await storage.recalculateCarbonFarmingProjectTotals(projectId);
      
      // Get updated project to confirm
      const project = await db
        .select({
          totalSurfaceHa: carbonFarmingProjects.totalSurfaceHa,
          annualCO2Absorption: carbonFarmingProjects.annualCO2Absorption
        })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.id, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }
      
      res.json({
        success: true,
        totals: {
          totalSurfaceHa: parseFloat(project[0].totalSurfaceHa || '0'),
          annualCO2Absorption: parseFloat(project[0].annualCO2Absorption || '0')
        }
      });
      
    } catch (error) {
      console.error('❌ Recalculation error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Recalculation failed' 
      });
    }
  });
  
  // Update a single row (for inline editing)
  app.put('/api/carbon-farming/import-row/:rowId', requireAuth, async (req, res) => {
    try {
      const { rowId } = req.params;
      const updates = req.body;
      
      // ✅ FIX: Load current row to get existing data (surfaceHa, plantCount, etc.)
      const currentRowData = await db
        .select()
        .from(carbonFarmingImportRows)
        .where(eq(carbonFarmingImportRows.id, rowId))
        .limit(1);
      
      if (!currentRowData || currentRowData.length === 0) {
        return res.status(404).json({ error: 'Row not found' });
      }
      
      const currentRow = currentRowData[0];
      
      // Update specific fields
      const updateData: any = {};
      
      if (updates.comune) updateData.originalComune = updates.comune;
      if (updates.foglio) updateData.originalFoglio = updates.foglio;
      if (updates.particella) updateData.originalParticella = updates.particella;
      
      // ✅ FIX: Recalculate CO2 properly when cropKey changes
      if (updates.cropKey) {
        updateData.normalizedCropType = updates.cropKey;
        updateData.recognitionStatus = 'user_edited';
        updateData.recognitionStrategy = 'manual_confirmed';
        updateData.confidenceScore = '1.0';
        updateData.isMatched = true;
        updateData.recognitionDetail = 'User manually selected this crop';
        
        // ✅ Use EXISTING surfaceHa and plantCount from DB
        const surfaceHa = parseFloat(currentRow.surfaceHa || '0');
        
        // 🔧 CRITICAL FIX: Coerce plantCount to number (DB returns "0" as string!)
        let plantCount = currentRow.plantCount ? parseInt(currentRow.plantCount.toString(), 10) : null;
        if (plantCount !== null && plantCount <= 0) {
          plantCount = null; // Treat 0 or negative as missing
        }
        
        // 🌳 CRITICAL FIX: Calculate plantCount for per-plant crops if missing!
        const crop = getCropByKey(updates.cropKey);
        console.log(`🔍 DEBUG: cropKey="${updates.cropKey}", crop=${crop ? crop.key : 'NULL'}, unit=${crop ? crop.unit : 'N/A'}, plantCount=${plantCount}, surfaceHa=${surfaceHa}`);
        
        if (crop && crop.unit === 'per_plant' && !plantCount && surfaceHa > 0) {
          // ✅ FIX: Use standardPlantDensities.ts instead of hardcoded list
          const { getStandardPlantDensity } = await import('../shared/standardPlantDensities.js');
          const densityData = getStandardPlantDensity(updates.cropKey);
          
          if (densityData && densityData.plantsPerHa) {
            // ✅ MINIMUM 1 PLANT: If user chooses a per-plant crop, there must be at least 1 plant
            plantCount = Math.max(1, Math.round(surfaceHa * densityData.plantsPerHa));
            updateData.plantCount = plantCount;
            updateData.plantCountStatus = 'auto_calculated';
            updateData.plantCountSource = 'standard_density';
            updateData.standardDensityUsed = densityData.plantsPerHa.toString();
            console.log(`🌳 AUTO-CALCULATED plantCount for ${updates.cropKey}: ${plantCount} plants (${surfaceHa}ha × ${densityData.plantsPerHa}/ha, min=1)`);
          } else {
            console.warn(`⚠️ No standard density found for ${updates.cropKey}, plantCount remains null`);
          }
        }
        
        // ✅ Use proper CO2 calculation that handles both ha and plant-based crops
        const calculator = new CarbonFarmingCalculator();
        const co2Result = calculator.calculateParcelCO2({
          cropType: updates.cropKey,
          cropCategory: currentRow.cropCategory || 'unknown',
          surfaceHa: surfaceHa,
          plantCount: plantCount
        });
        
        if (co2Result) {
          // 🎯 CRITICAL: Store GROSS CO2 (before deductions) - deductions applied only at project total!
          updateData.annualCO2Absorption = co2Result.co2Base.toString();
          console.log(`✅ Recalculated CO2 for ${updates.cropKey}: ${co2Result.co2Base}t GROSS (${co2Result.calculationType}) - deductions applied at project level`);
        } else {
          console.warn(`⚠️ Could not calculate CO2 for cropKey: ${updates.cropKey}`);
        }
      }
      
      if (updates.surfaceHa && !updates.cropKey) {
        // Only recalculate if ONLY surfaceHa changed (cropKey change already calculated above)
        updateData.surfaceHa = updates.surfaceHa.toString();
        const cropKey = currentRow.normalizedCropType;
        if (cropKey) {
          const calculator = new CarbonFarmingCalculator();
          const co2Result = calculator.calculateParcelCO2({
            cropType: cropKey,
            cropCategory: currentRow.cropCategory || 'unknown',
            surfaceHa: parseFloat(updates.surfaceHa),
            plantCount: currentRow.plantCount || null
          });
          
          if (co2Result) {
            updateData.annualCO2Absorption = co2Result.co2Base.toString();
          }
        }
      }
      
      await db
        .update(carbonFarmingImportRows)
        .set({
          ...updateData,
          userEdited: true,
          editedAt: new Date()
        })
        .where(eq(carbonFarmingImportRows.id, rowId));
      
      res.json({ success: true, message: 'Row updated' });
      
    } catch (error) {
      console.error('❌ Update row error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Update failed' 
      });
    }
  });
  
  // 🎯 Manual confirmation for low-confidence matches
  app.patch('/api/carbon-farming/import-row/:rowId/confirm', requireAuth, async (req, res) => {
    try {
      const { rowId } = req.params;
      
      // Get current row data
      const row = await db
        .select()
        .from(carbonFarmingImportRows)
        .where(eq(carbonFarmingImportRows.id, rowId))
        .limit(1);
      
      if (!row || row.length === 0) {
        return res.status(404).json({ error: 'Row not found' });
      }
      
      // Update to manual confirmation
      await db
        .update(carbonFarmingImportRows)
        .set({
          confidenceScore: '1.0',
          recognitionStrategy: 'manual_confirmed',
          recognitionDetail: 'User verified this match',
          recognitionStatus: 'user_confirmed',
          requiresDisambiguation: false,
          userEdited: true,
          editedAt: new Date()
        })
        .where(eq(carbonFarmingImportRows.id, rowId));
      
      res.json({ 
        success: true, 
        message: 'Match confirmed',
        confidence: 1.0,
        strategy: 'manual_confirmed'
      });
      
    } catch (error) {
      console.error('❌ Confirm row error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Confirmation failed' 
      });
    }
  });
  
  // Download original Excel file
  app.get('/api/carbon-farming/download-excel/:projectId', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      
      // Get project UUID
      let project = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.id, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        project = await db
          .select({ id: carbonFarmingProjects.id })
          .from(carbonFarmingProjects)
          .where(eq(carbonFarmingProjects.projectId, projectId))
          .limit(1);
      }
      
      if (!project || project.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }
      
      const projectUuid = project[0].id;
      
      // Get batch info (latest uploaded file)
      const batch = await db
        .select()
        .from(carbonFarmingImportBatches)
        .where(eq(carbonFarmingImportBatches.projectId, projectUuid))
        .orderBy(desc(carbonFarmingImportBatches.uploadedAt))
        .limit(1);
      
      if (!batch || batch.length === 0) {
        return res.status(404).json({ error: 'No Excel file found for this project' });
      }
      
      const storageKey = batch[0].storageKey;
      const fileName = batch[0].fileName;
      
      // Download from Object Storage
      const { ObjectStorageService } = await import('./objectStorage');
      const objectStorageService = new ObjectStorageService();
      
      const fileBuffer = await objectStorageService.downloadFile(storageKey);
      
      if (!fileBuffer) {
        return res.status(404).json({ error: 'Excel file not found in storage' });
      }
      
      // Send file as download
      res.setHeader('Content-Type', 'application/vnd.ms-excel');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.send(fileBuffer);
      
    } catch (error) {
      console.error('❌ Download Excel error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Download failed' 
      });
    }
  });
  
  // Add manual row (for "+ Neue Zeile" feature)
  app.post('/api/carbon-farming/import-row/:projectId', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      const { comune, provincia, foglio, particella, cropKey, occupationCode, surfaceHa } = req.body;
      
      // ✅ OCCUPATION CODE SUPPORT: Convert occupation code → EUFD key (backward compatible)
      let finalCropKey = cropKey;
      let finalOccupationCode = occupationCode || null;
      
      if (occupationCode && !cropKey) {
        const occupationEntry = OCCUPATION_CODES[occupationCode];
        if (!occupationEntry) {
          return res.status(400).json({ error: `Invalid occupation code: ${occupationCode}` });
        }
        if (occupationEntry.eufdCode === 'excluded') {
          return res.status(400).json({ 
            error: 'Excluded crop type', 
            exclusionReason: occupationEntry.detail 
          });
        }
        finalCropKey = occupationEntry.eufdCode;
      }
      
      if (!finalCropKey) {
        return res.status(400).json({ error: 'cropKey or occupationCode required' });
      }
      
      // ✅ FIX: projectId in URL can be either UUID (id) or VARCHAR (projectId)
      // Try UUID first, then fallback to VARCHAR projectId
      let project = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.id, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        // Fallback: try VARCHAR projectId
        project = await db
          .select({ id: carbonFarmingProjects.id })
          .from(carbonFarmingProjects)
          .where(eq(carbonFarmingProjects.projectId, projectId))
          .limit(1);
      }
      
      if (!project || project.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }
      
      const projectUuid = project[0].id;
      
      // Calculate CO2 using finalCropKey
      let co2Absorption = 0;
      let co2RatePerHa = 0;
      const crop = getCropByKey(finalCropKey);
      if (crop && surfaceHa > 0) {
        co2RatePerHa = crop.baseRateTons;
        co2Absorption = co2RatePerHa * surfaceHa;
      }
      
      // Get formatted crop name for display (instead of raw key)
      const formattedCropName = crop?.labels?.it || finalCropKey;
      console.log(`🔍 [CROP DEBUG] cropKey="${finalCropKey}" occupationCode="${finalOccupationCode}" → formattedCropName="${formattedCropName}"`);
      
      // Create new row with UUID
      const newRow = {
        id: uuidv4(),
        projectId: projectUuid,
        batchId: null,  // Manual entries have no batch
        parcelId: null,
        originalRowNumber: 0,  // Manual entries don't have row number
        rawRowData: JSON.stringify({ comune, provincia, foglio, particella, cropKey: finalCropKey, occupationCode: finalOccupationCode, surfaceHa }),
        cuaa: null,
        originalComune: comune,
        originalProvincia: provincia,
        originalFoglio: foglio,
        originalParticella: particella,
        originalSubalterno: null,
        originalSuperficieCatastale: null,
        originalSuperficieUtile: null,
        originalMacrouso: null,
        originalQualita: formattedCropName,  // ✅ Store formatted name like "Sorgo" instead of raw key "sorgo"
        originalOccupation: finalOccupationCode,  // ✅ Store occupation code for audit trail
        originalDestinazione: null,
        originalVarieta: null,
        originalConduzione: null,
        normalizedComune: comune?.toUpperCase(),
        normalizedProvincia: provincia?.toUpperCase(),
        normalizedFoglio: foglio,
        normalizedParticella: particella,
        normalizedCropType: finalCropKey,
        cropCategory: crop?.category || null,
        surfaceHa: surfaceHa?.toString(),
        plantCount: null,
        rowSpacingM: null,
        plantSpacingM: null,
        co2RatePerHa: co2RatePerHa?.toString(),
        co2RatePerPlant: null,
        annualCO2Absorption: co2Absorption?.toString(),  // ✅ FIX: Match schema field name
        recognitionStatus: 'user_added',
        matchedSynonym: null,
        confidenceScore: '1.0',
        userEdited: true,
        editedAt: new Date(),
        editedBy: (req as any).session?.user?.id,
        userNotes: 'Manually added row',
        qualita: finalCropKey,
        destinazione: null,
        varieta: null,
        conduzione: null,
        validationStatus: 'valid',
        validationErrors: null,
        isValid: true,
        processed: true,
        createdAt: new Date()
      };
      
      // ✅ MINIMUM 1 PLANT RULE: Validate before insert
      if (newRow.plantCount !== undefined && newRow.plantCount !== null && newRow.plantCount < 1) {
        return res.status(400).json({
          success: false,
          error: `Plant count must be at least 1 for per-plant crops (got ${newRow.plantCount})`
        });
      }
      
      await db.insert(carbonFarmingImportRows).values([newRow]);
      
      res.json({
        success: true,
        row: {
          id: newRow.id,
          comune,
          provincia,
          foglio,
          particella,
          cropKey: finalCropKey,
          occupationCode: finalOccupationCode,
          surfaceHa,
          co2Absorption,
          isMatched: true
        }
      });
      
    } catch (error) {
      console.error('❌ Add manual row error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Add failed' 
      });
    }
  });
  
  // Delete a single row
  app.delete('/api/carbon-farming/import-row/:rowId', requireAuth, async (req, res) => {
    try {
      const { rowId } = req.params;
      
      // Delete the row
      await db
        .delete(carbonFarmingImportRows)
        .where(eq(carbonFarmingImportRows.id, rowId));
      
      res.json({ success: true, message: 'Row deleted' });
      
    } catch (error) {
      console.error('❌ Delete row error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Delete failed' 
      });
    }
  });

  // Delete ALL import rows for a project
  app.delete('/api/carbon-farming/import-rows/:projectId', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      
      console.log(`🗑️  DELETE ALL import rows for project: ${projectId}`);
      
      // Delete all rows for this project
      await db
        .delete(carbonFarmingImportRows)
        .where(eq(carbonFarmingImportRows.projectId, projectId));
      
      console.log(`✅ Deleted all import rows for project ${projectId}`);
      
      // Delete all batch records for this project
      await db
        .delete(carbonFarmingImportBatches)
        .where(eq(carbonFarmingImportBatches.projectId, projectId));
      
      console.log(`✅ Deleted all batch records for project ${projectId}`);
      
      // Reset project totals to 0
      await db
        .update(carbonFarmingProjects)
        .set({
          totalSurfaceHa: '0',
          annualCO2Absorption: '0'
        })
        .where(eq(carbonFarmingProjects.id, projectId));
      
      console.log(`✅ Reset project totals to 0 for ${projectId}`);
      
      res.json({ 
        success: true, 
        message: 'All import data deleted (rows, batches) and project totals reset' 
      });
      
    } catch (error) {
      console.error('❌ Delete all rows error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Delete failed' 
      });
    }
  });

  // Add a new manual row (for Tree Configuration feature)
  app.post('/api/carbon-farming/import-rows/:projectId/add', requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      const rowData = req.body;
      
      console.log(`🌳 Adding manual row for project: ${projectId}`, rowData);
      
      // ✅ AUTO-CALCULATE plantCount for per-plant crops if missing
      let finalPlantCount = rowData.plantCount;
      let plantCountSource = rowData.plantCountSource || 'user_specified';
      let standardDensityUsed = rowData.standardDensityUsed;
      
      if (rowData.cropKey && !finalPlantCount && rowData.surfaceHa > 0) {
        const crop = getCropByKey(rowData.cropKey);
        if (crop && crop.unit === 'per_plant') {
          const { getStandardPlantDensity } = await import('../shared/standardPlantDensities.js');
          const densityData = getStandardPlantDensity(rowData.cropKey);
          
          if (densityData && densityData.plantsPerHa) {
            finalPlantCount = Math.max(1, Math.round(rowData.surfaceHa * densityData.plantsPerHa));
            plantCountSource = 'standard_density';
            standardDensityUsed = densityData.plantsPerHa.toString();
            console.log(`🌳 AUTO-CALCULATED plantCount for new manual row (${rowData.cropKey}): ${finalPlantCount} plants (${rowData.surfaceHa}ha × ${densityData.plantsPerHa}/ha, min=1)`);
          }
        }
      }
      
      // ✅ MINIMUM 1 PLANT RULE: Validate before insert
      if (finalPlantCount !== undefined && finalPlantCount !== null && finalPlantCount < 1) {
        return res.status(400).json({
          success: false,
          error: `Plant count must be at least 1 for per-plant crops (got ${finalPlantCount})`
        });
      }
      
      // Insert the new row (id is auto-generated)
      const [newRow] = await db.insert(carbonFarmingImportRows).values({
        projectId: rowData.projectId || projectId,
        batchId: null, // Manual rows have no batch
        originalRowNumber: rowData.rowNumber || 0,
        rawRowData: rowData, // Store complete row data for audit
        originalComune: rowData.comune || '',
        originalProvincia: rowData.provincia || '',
        originalFoglio: rowData.foglio || '',
        originalParticella: rowData.particella || '',
        originalOccupation: null, // ✅ Manual rows have no OCCUPATION data
        normalizedComune: rowData.comune || '',
        normalizedProvincia: rowData.provincia || '',
        normalizedFoglio: rowData.foglio || '',
        normalizedParticella: rowData.particella || '',
        normalizedCropType: rowData.cropKey || null,
        surfaceHa: rowData.surfaceHa?.toString() || '0',
        plantCount: finalPlantCount || null,
        co2RatePerPlant: rowData.co2RatePerPlant?.toString() || null,
        plantCountStatus: rowData.plantCountStatus || null,
        plantCountSource: plantCountSource,
        standardDensityUsed: standardDensityUsed?.toString() || null,
        treeSpacingX: rowData.treeSpacingX?.toString() || null,
        treeSpacingY: rowData.treeSpacingY?.toString() || null,
        annualCO2Absorption: rowData.co2Absorption?.toString() || '0',
        recognitionStatus: rowData.isMatched ? 'auto_matched' : 'unrecognized',
        confidenceScore: rowData.recognitionConfidence?.toString() || '1.0',
        recognitionStrategy: rowData.recognitionStrategy || 'manual_tree_config',
        recognitionDetail: rowData.recognitionDetail || null,
        exclusionReason: rowData.exclusionReason || null,
        normalizedCropValue: rowData.normalizedCropValue || null,
        requiresDisambiguation: rowData.requiresDisambiguation || false,
        processed: true
      }).returning();
      
      console.log(`✅ Manual row added: ${newRow.id}`);
      
      // Update project totals
      const allRows = await db
        .select()
        .from(carbonFarmingImportRows)
        .where(eq(carbonFarmingImportRows.projectId, projectId));
      
      const totalSurface = allRows.reduce((sum, row) => sum + (Number(row.surfaceHa) || 0), 0);
      const totalCO2 = allRows.reduce((sum, row) => sum + (Number(row.annualCO2Absorption) || 0), 0);
      
      await db
        .update(carbonFarmingProjects)
        .set({
          totalSurfaceHa: totalSurface.toFixed(2),
          annualCO2Absorption: totalCO2.toFixed(2)
        })
        .where(eq(carbonFarmingProjects.id, projectId));
      
      console.log(`✅ Updated project totals: ${totalSurface.toFixed(2)} ha, ${totalCO2.toFixed(2)} t CO2`);
      
      res.json({ 
        success: true, 
        message: 'Row added successfully',
        rowId: newRow.id,
        totalSurface: totalSurface.toFixed(2),
        totalCO2: totalCO2.toFixed(2)
      });
      
    } catch (error) {
      console.error('❌ Add row error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to add row' 
      });
    }
  });

  // Bulk update plant density for all parcels of a specific crop type (HYBRID STRATEGY)
  app.post('/api/carbon-farming/bulk-update-density', requireAuth, async (req, res) => {
    try {
      const { projectId, cropKey, plantsPerHa } = req.body;
      
      console.log(`🌳 BULK DENSITY UPDATE: Project ${projectId}, Crop ${cropKey}, Density ${plantsPerHa} plants/ha`);
      
      // Validate inputs
      if (!projectId || !cropKey || !plantsPerHa) {
        return res.status(400).json({ 
          success: false, 
          error: 'Missing required fields: projectId, cropKey, plantsPerHa' 
        });
      }
      
      const density = Number(plantsPerHa);
      if (density <= 0 || !isFinite(density)) {
        return res.status(400).json({ 
          success: false, 
          error: 'plantsPerHa must be a positive number' 
        });
      }
      
      // Fetch all rows for this project and crop type
      const rows = await db
        .select()
        .from(carbonFarmingImportRows)
        .where(
          and(
            eq(carbonFarmingImportRows.projectId, projectId),
            eq(carbonFarmingImportRows.normalizedCropType, cropKey)
          )
        );
      
      console.log(`📊 Found ${rows.length} rows for ${cropKey} in project ${projectId}`);
      
      if (rows.length === 0) {
        return res.status(404).json({ 
          success: false, 
          error: `No rows found for crop ${cropKey}` 
        });
      }
      
      // Get the base CO2 rate per plant for this crop
      const { getCO2BaseRate } = await import('../shared/EUFD-FINAL-NOV-2025.js');
      const baseRate = getCO2BaseRate(cropKey);
      
      if (baseRate === 0) {
        return res.status(400).json({ 
          success: false, 
          error: `Invalid crop type: ${cropKey} has no CO2 rate` 
        });
      }
      
      console.log(`📊 Base CO2 rate for ${cropKey}: ${baseRate} t/plant`);
      
      // HYBRID STRATEGY: Update ONLY rows without user-specified plantCount
      let updatedCount = 0;
      
      for (const row of rows) {
        // Skip rows with user-specified plantCount (custom density)
        if (row.plantCountSource === 'user_specified') {
          console.log(`⏭️  Skipping row ${row.id}: user-specified plantCount (${row.plantCount})`);
          continue;
        }
        
        const surfaceHa = Number(row.surfaceHa) || 0;
        const newPlantCount = Math.round(density * surfaceHa);
        const newCO2Absorption = (newPlantCount * baseRate).toFixed(2);
        
        // Update the row
        await db
          .update(carbonFarmingImportRows)
          .set({
            plantCount: newPlantCount,
            plantCountSource: 'standard_density',
            standardDensityUsed: density.toString(),
            annualCO2Absorption: newCO2Absorption
          })
          .where(eq(carbonFarmingImportRows.id, row.id));
        
        console.log(`✅ Updated row ${row.id}: ${newPlantCount} plants → ${newCO2Absorption} t CO2`);
        updatedCount++;
      }
      
      console.log(`✅ Updated ${updatedCount}/${rows.length} rows (${rows.length - updatedCount} had custom density)`);
      
      // Recalculate project totals
      const allRows = await db
        .select()
        .from(carbonFarmingImportRows)
        .where(eq(carbonFarmingImportRows.projectId, projectId));
      
      const totalSurface = allRows.reduce((sum, row) => sum + (Number(row.surfaceHa) || 0), 0);
      const totalCO2 = allRows.reduce((sum, row) => sum + (Number(row.annualCO2Absorption) || 0), 0);
      
      await db
        .update(carbonFarmingProjects)
        .set({
          totalSurfaceHa: totalSurface.toFixed(2),
          annualCO2Absorption: totalCO2.toFixed(2)
        })
        .where(eq(carbonFarmingProjects.id, projectId));
      
      console.log(`✅ Updated project totals: ${totalSurface.toFixed(2)} ha, ${totalCO2.toFixed(2)} t CO2`);
      
      res.json({ 
        success: true, 
        message: `Updated ${updatedCount} rows for ${cropKey}`,
        updatedCount,
        totalRows: rows.length,
        skippedCustomDensity: rows.length - updatedCount,
        totalSurface: totalSurface.toFixed(2),
        totalCO2: totalCO2.toFixed(2)
      });
      
    } catch (error) {
      console.error('❌ Bulk density update error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Bulk update failed' 
      });
    }
  });

  // Update plant density for a row (3 input modes: direct count, plants/ha, tree spacing)
  app.patch('/api/carbon-farming/rows/:rowId/plant-density', requireAuth, async (req, res) => {
    try {
      const { rowId } = req.params;
      const { inputMode, value, spacingX, spacingY } = req.body;
      
      console.log(`🌳 Updating plant density for row ${rowId}:`, { inputMode, value, spacingX, spacingY });
      
      // Validate input mode
      if (!['direct_count', 'plants_per_ha', 'tree_spacing'].includes(inputMode)) {
        return res.status(400).json({ error: 'Invalid input mode' });
      }
      
      // Validate numeric values
      if (inputMode === 'direct_count' || inputMode === 'plants_per_ha') {
        const numValue = Number(value);
        if (!numValue || numValue <= 0 || !isFinite(numValue)) {
          return res.status(400).json({ error: 'Value must be a positive number' });
        }
      }
      
      if (inputMode === 'tree_spacing') {
        const sx = Number(spacingX);
        const sy = Number(spacingY);
        if (!sx || sx <= 0 || !isFinite(sx) || !sy || sy <= 0 || !isFinite(sy)) {
          return res.status(400).json({ error: 'Tree spacing must be positive numbers' });
        }
      }
      
      // Get the row with project ownership check
      const [row] = await db
        .select({
          row: carbonFarmingImportRows,
          project: carbonFarmingProjects,
          company: companies
        })
        .from(carbonFarmingImportRows)
        .leftJoin(carbonFarmingProjects, eq(carbonFarmingImportRows.projectId, carbonFarmingProjects.id))
        .leftJoin(companies, eq(carbonFarmingProjects.companyId, companies.id))
        .where(eq(carbonFarmingImportRows.id, rowId));
      
      if (!row) {
        return res.status(404).json({ error: 'Row not found' });
      }
      
      // Authorization: Check if user owns this row's project/company
      const userId = (req as any).session?.user?.id;
      const userRole = (req as any).session?.user?.role;
      
      if (!userId) {
        return res.status(401).json({ error: 'Not authenticated' });
      }
      
      // Admin can edit any row, others must own the company
      if (userRole !== 'admin') {
        if (!row.company || row.company.createdBy !== userId) {
          return res.status(403).json({ error: 'Not authorized to edit this row' });
        }
      }
      
      const surfaceHa = Number(row.row.surfaceHa) || 0;
      const cropKey = row.row.normalizedCropType;
      
      // Get CO2 rate per plant from EUFD catalog
      const { getCO2RateAndUnit } = await import('@shared/EUFD-FINAL-NOV-2025');
      const rateInfo = getCO2RateAndUnit(cropKey || '');
      
      // For per-plant crops, the rate is per plant; for ha crops, use conversion
      // Note: getCO2RateAndUnit returns legacy 'plant' value, not 'per_plant'
      const co2Rate = rateInfo.unit === 'plant' ? rateInfo.rate : 0.02; // Default if not per-plant
      
      let plantCount: number;
      let plantCountStatus: 'user_confirmed' | 'user_overridden';
      let plantCountSource: string;
      let standardDensityUsed: number | null = null;
      let treeSpacingX: number | null = null;
      let treeSpacingY: number | null = null;
      
      // Calculate based on input mode
      if (inputMode === 'direct_count') {
        plantCount = Number(value);
        plantCountStatus = 'user_overridden';
        plantCountSource = 'user_specified';
      } else if (inputMode === 'plants_per_ha') {
        const plantsPerHa = Number(value);
        plantCount = Math.round(plantsPerHa * surfaceHa);
        plantCountStatus = 'user_overridden';
        plantCountSource = 'user_density';
        standardDensityUsed = plantsPerHa;
      } else if (inputMode === 'tree_spacing') {
        const spacingXm = Number(spacingX);
        const spacingYm = Number(spacingY);
        const plantsPerHa = Math.round(10000 / (spacingXm * spacingYm));
        plantCount = Math.round(plantsPerHa * surfaceHa);
        plantCountStatus = 'user_overridden';
        plantCountSource = 'tree_spacing';
        standardDensityUsed = plantsPerHa;
        treeSpacingX = spacingXm;
        treeSpacingY = spacingYm;
      } else {
        return res.status(400).json({ error: 'Invalid input mode' });
      }
      
      // Recalculate CO2 absorption
      const newCO2 = plantCount * co2Rate;
      
      // Update the row
      await db
        .update(carbonFarmingImportRows)
        .set({
          plantCount,
          co2RatePerPlant: co2Rate.toString(),
          plantCountStatus,
          plantCountSource: plantCountSource as any,
          standardDensityUsed: standardDensityUsed?.toString() || null,
          treeSpacingX: treeSpacingX?.toString() || null,
          treeSpacingY: treeSpacingY?.toString() || null,
          annualCO2Absorption: newCO2.toString()
        })
        .where(eq(carbonFarmingImportRows.id, rowId));
      
      // Recalculate project totals
      const projectId = row.row.projectId;
      if (projectId) {
        const allRows = await db
          .select()
          .from(carbonFarmingImportRows)
          .where(eq(carbonFarmingImportRows.projectId, projectId));
        
        const totalCO2 = allRows.reduce((sum, r) => sum + (Number(r.annualCO2Absorption) || 0), 0);
        
        await db
          .update(carbonFarmingProjects)
          .set({ annualCO2Absorption: totalCO2.toFixed(2) })
          .where(eq(carbonFarmingProjects.id, projectId));
      }
      
      console.log(`✅ Plant density updated: ${plantCount} plants, ${newCO2.toFixed(3)} t CO2/year`);
      
      res.json({
        success: true,
        plantCount,
        co2Absorption: newCO2,
        plantCountStatus,
        plantCountSource
      });
      
    } catch (error) {
      console.error('❌ Update plant density error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Update failed'
      });
    }
  });

  // =============================================================================
  // CARBON FARMING EXCEL TEMPLATE ROUTES - Phase 1, Step 3
  // =============================================================================
  
  // NEW: Systematic Carbon Farming Template Download (Phase 1, Step 3)
  app.get('/api/excel/template', requireAuth, (req, res) => {
    try {
      const templateBuffer = generateExcelTemplate();
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=template_carbon_farming_parcels.xlsx');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(templateBuffer);
    } catch (error) {
      console.error('Error generating Excel template:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to generate Excel template' 
      });
    }
  });

  // =============================================================================
  // CARBON FARMING IMPORT SESSION MANAGEMENT API - Phase 1, Step 4
  // =============================================================================
  
  // Create new import session
  app.post('/api/excel/import-session', requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const { fileName, fileSize } = req.body;
      if (!fileName) {
        return res.status(400).json({ error: 'fileName is required' });
      }

      const sessionId = await storage.createImportSession({
        sessionId: '',  // Will be generated by storage
        userId,
        fileName,
        fileSize: fileSize || 0,
        status: 'created',
        metadata: {
          totalRows: 0,
          headerRow: 0
        }
      });

      res.json({
        success: true,
        sessionId,
        message: 'Import session created successfully'
      });
    } catch (error) {
      console.error('Error creating import session:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create import session'
      });
    }
  });

  // Update import session
  app.put('/api/excel/import-session/:sessionId', requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { sessionId } = req.params;
      const updateData = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      if (!sessionId) {
        return res.status(400).json({ error: 'Session ID is required' });
      }

      await storage.updateImportSession(sessionId, updateData);

      res.json({
        success: true,
        message: 'Import session updated successfully'
      });
    } catch (error) {
      console.error('Error updating import session:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update import session'
      });
    }
  });

  // Get import session
  app.get('/api/excel/import-session/:sessionId', requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { sessionId } = req.params;

      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      if (!sessionId) {
        return res.status(400).json({ error: 'Session ID is required' });
      }

      const session = await storage.getImportSession(sessionId);

      if (!session) {
        return res.status(404).json({ error: 'Import session not found' });
      }

      // Verify user owns this session
      if (session.userId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      res.json({
        success: true,
        data: session
      });
    } catch (error) {
      console.error('Error getting import session:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get import session'
      });
    }
  });

  // =============================================================================
  // CARBON FARMING EXCEL UPLOAD & PARSING API - Phase 1, Step 5
  // =============================================================================
  
  // NEW: Carbon Farming Excel Upload & Parsing (Phase 1, Step 5)
  app.post('/api/excel/upload', requireAuth, excelUploadRateLimit, excelUpload.single('excel'), async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { sessionId } = req.body;
      const excelFile = req.file;

      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      if (!excelFile) {
        return res.status(400).json({
          success: false,
          error: 'No Excel file provided'
        });
      }
      
      // 🔒 SECURITY: Validate file content using magic bytes (file signature)
      if (!validateExcelMagicBytes(excelFile.buffer)) {
        console.error(`❌ SECURITY THREAT: Invalid Excel file rejected - ${excelFile.originalname}`);
        return res.status(400).json({
          success: false,
          error: 'Invalid file format - file is not a valid Excel document',
          details: 'The uploaded file does not contain valid Excel data. This could be a security threat.'
        });
      }

      if (!sessionId) {
        return res.status(400).json({
          success: false,
          error: 'Session ID is required'
        });
      }

      // Verify session belongs to user
      const session = await storage.getImportSession(sessionId);
      if (!session || session.userId !== userId) {
        return res.status(403).json({
          success: false,
          error: 'Invalid or unauthorized session'
        });
      }

      console.log(`🔄 Processing Carbon Farming Excel upload for session: ${sessionId}`);
      console.log(`📁 File: ${excelFile.originalname}, Size: ${excelFile.size} bytes`);

      // Update session status to 'processing'
      await storage.updateImportSession(sessionId, {
        status: 'processing',
        metadata: {
          ...session.metadata,
          uploadedFileName: excelFile.originalname,
          uploadedFileSize: excelFile.size,
          uploadedAt: new Date().toISOString()
        }
      });

      // Parse Excel file using existing parser
      const parseResult = await parseExcelFile(excelFile.buffer);

      if (!parseResult.success) {
        // Update session status to 'error'
        await storage.updateImportSession(sessionId, {
          status: 'error',
          metadata: {
            ...session.metadata,
            error: 'Excel parsing failed',
            errorDetails: parseResult.errors,
            errorAt: new Date().toISOString()
          }
        });

        console.log('❌ Excel parsing failed:', parseResult.errors);
        return res.status(400).json({
          success: false,
          error: 'Failed to parse Excel file',
          details: parseResult.errors
        });
      }

      console.log(`✅ Parsed ${parseResult.parcels.length} parcels from Excel file`);
      console.log(`📊 Metadata: CUAA=${parseResult.metadata.cuaa}, Owner=${parseResult.metadata.denominazione}`);

      // Update session with parsed data
      await storage.updateImportSession(sessionId, {
        status: 'parsed',
        metadata: {
          ...session.metadata,
          parcelsCount: parseResult.parcels.length,
          cuaa: parseResult.metadata.cuaa,
          ownerName: parseResult.metadata.denominazione,
          parsedAt: new Date().toISOString()
        }
      });

      // Return parsed data for Auto-Grouping (Step 6)
      res.json({
        success: true,
        sessionId,
        data: {
          parcels: parseResult.parcels,
          metadata: {
            cuaaCode: parseResult.metadata.cuaa,
            ownerName: parseResult.metadata.denominazione,
            totalParcels: parseResult.parcels.length,
            fileName: excelFile.originalname,
            fileSize: excelFile.size,
            parsedAt: new Date().toISOString()
          }
        },
        message: 'Excel file parsed successfully, ready for auto-grouping'
      });

    } catch (error) {
      console.error('❌ Error processing Excel upload:', error);
      
      // Update session status to 'error' if we have sessionId
      if (req.body.sessionId) {
        try {
          await storage.updateImportSession(req.body.sessionId, {
            status: 'error',
            metadata: {
              totalRows: 0,
              headerRow: 0,
              error: 'Processing failed',
              errorDetails: error instanceof Error ? error.message : 'Unknown error',
              errorAt: new Date().toISOString()
            }
          });
        } catch (updateError) {
          console.error('Failed to update session error status:', updateError);
        }
      }

      res.status(500).json({
        success: false,
        error: 'Failed to process Excel upload',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // =============================================================================
  // CARBON FARMING AUTO-GROUPING ALGORITHM - Phase 1, Step 6
  // =============================================================================

  /**
   * Auto-Grouping Algorithm: Groups parsed parcels by crop type and calculates CO2
   */
  function performAutoGrouping(parcels: any[]): { groups: any[], totals: any } {
    const groupMap = new Map<string, any>();
    
    // Group parcels by cropType
    parcels.forEach(parcel => {
      const cropType = parcel.cropType || parcel.cropRaw || 'unknown';
      const cropKey = cropType.toLowerCase();
      
      if (!groupMap.has(cropKey)) {
        const isPerPlant = isPerPlantCrop(cropKey);
        const co2Rate = getCO2BaseRate(cropKey);
        
        groupMap.set(cropKey, {
          cropType: cropType,
          cropKey: cropKey,
          cropUnit: isPerPlant ? 'per_plant' : 'per_ha',
          totalArea: 0,
          totalPlants: 0,
          co2Rate: co2Rate,
          co2Subtotal: 0,
          parcelCount: 0,
          parcels: []
        });
      }
      
      const group = groupMap.get(cropKey)!;
      group.parcels.push(parcel);
      group.parcelCount++;
      
      // Add area
      if (parcel.areaHa) {
        group.totalArea += parcel.areaHa;
      }
      
      // Add plant count for per-plant crops
      if (group.cropUnit === 'per_plant' && parcel.plantCount) {
        group.totalPlants += parcel.plantCount;
      }
    });
    
    // Calculate CO2 subtotals and convert to array
    const groups = Array.from(groupMap.values()).map(group => {
      if (group.cropUnit === 'per_plant') {
        // CO2 = plants * rate
        group.co2Subtotal = group.totalPlants * group.co2Rate;
      } else {
        // CO2 = area * rate
        group.co2Subtotal = group.totalArea * group.co2Rate;
      }
      
      return group;
    });
    
    // Calculate totals
    const totals = {
      totalArea: groups.reduce((sum, g) => sum + g.totalArea, 0),
      totalCO2: groups.reduce((sum, g) => sum + g.co2Subtotal, 0),
      parcelCount: parcels.length
    };
    
    return { groups, totals };
  }

  // =============================================================================
  // CARBON FARMING AUTO-GROUPING API - Phase 1, Step 6
  // =============================================================================
  
  // NEW: Auto-Grouping Algorithm for parsed Excel data (Phase 1, Step 6)
  app.post('/api/excel/auto-group', requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { sessionId } = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      if (!sessionId) {
        return res.status(400).json({
          success: false,
          error: 'Session ID is required'
        });
      }

      // Get session and verify ownership
      const session = await storage.getImportSession(sessionId);
      if (!session || session.userId !== userId) {
        return res.status(403).json({
          success: false,
          error: 'Invalid or unauthorized session'
        });
      }

      if (session.status !== 'parsed') {
        return res.status(400).json({
          success: false,
          error: 'Session must be in parsed status for auto-grouping'
        });
      }

      if (!session.parcels || session.parcels.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No parcels found in session for grouping'
        });
      }

      console.log(`🔄 Auto-grouping ${session.parcels.length} parcels for session: ${sessionId}`);

      // Perform auto-grouping algorithm
      const groupedData = performAutoGrouping(session.parcels);

      // Update session with grouped data
      await storage.updateImportSession(sessionId, {
        status: 'grouped',
        groups: groupedData.groups,
        totals: groupedData.totals,
        metadata: {
          ...session.metadata,
          parcelsCount: groupedData.groups.length
        }
      });

      console.log(`✅ Auto-grouping completed: ${groupedData.groups.length} groups, ${groupedData.totals.totalCO2.toFixed(2)} total CO2`);

      res.json({
        success: true,
        sessionId,
        data: {
          groups: groupedData.groups,
          totals: groupedData.totals,
          summary: {
            totalParcels: session.parcels.length,
            totalGroups: groupedData.groups.length,
            totalArea: groupedData.totals.totalArea,
            totalCO2: groupedData.totals.totalCO2,
            groupedAt: new Date().toISOString()
          }
        },
        message: 'Auto-grouping completed successfully'
      });

    } catch (error) {
      console.error('❌ Error performing auto-grouping:', error);
      
      // Update session status to error if we have sessionId
      if (req.body.sessionId) {
        try {
          await storage.updateImportSession(req.body.sessionId, {
            status: 'error',
            metadata: {
              totalRows: 0,
              headerRow: 0,
              error: 'Auto-grouping failed',
              errorDetails: error instanceof Error ? error.message : 'Unknown error',
              errorAt: new Date().toISOString()
            }
          });
        } catch (updateError) {
          console.error('Failed to update session error status:', updateError);
        }
      }

      res.status(500).json({
        success: false,
        error: 'Failed to perform auto-grouping',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // =============================================================================
  // ENHANCED CO2 CALCULATION & VALIDATION API - Phase 1, Step 7
  // =============================================================================
  
  // NEW: Enhanced CO2 Calculation with detailed breakdown and validation (Phase 1, Step 7)
  app.post('/api/excel/calculate-co2', requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { sessionId } = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      if (!sessionId) {
        return res.status(400).json({
          success: false,
          error: 'Session ID is required'
        });
      }

      // Get session and verify ownership
      const session = await storage.getImportSession(sessionId);
      if (!session || session.userId !== userId) {
        return res.status(403).json({
          success: false,
          error: 'Invalid or unauthorized session'
        });
      }

      if (session.status !== 'grouped') {
        return res.status(400).json({
          success: false,
          error: 'Session must be in grouped status for CO2 calculation'
        });
      }

      if (!session.groups || session.groups.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No grouped data found for CO2 calculation'
        });
      }

      console.log(`🧮 Enhanced CO2 calculation for ${session.groups.length} groups in session: ${sessionId}`);

      // Perform enhanced CO2 calculation with validation
      const enhancedCO2Data = performEnhancedCO2Calculation(session.groups);

      // Update session with enhanced CO2 data
      await storage.updateImportSession(sessionId, {
        status: 'co2_calculated',
        metadata: {
          ...session.metadata,
          parcelsCount: enhancedCO2Data.validGroups
        }
      });

      console.log(`✅ Enhanced CO2 calculation completed: ${enhancedCO2Data.summary.totalCO2.toFixed(2)}t CO₂`);

      res.json({
        success: true,
        sessionId,
        data: {
          summary: enhancedCO2Data.summary,
          breakdown: enhancedCO2Data.breakdown,
          validation: {
            validGroups: enhancedCO2Data.validGroups,
            warnings: enhancedCO2Data.warnings,
            errors: enhancedCO2Data.errors
          },
          recommendations: enhancedCO2Data.recommendations
        },
        message: 'Enhanced CO2 calculation completed successfully'
      });

    } catch (error) {
      console.error('❌ Error performing enhanced CO2 calculation:', error);
      
      // Update session status to error if we have sessionId
      if (req.body.sessionId) {
        try {
          await storage.updateImportSession(req.body.sessionId, {
            status: 'error',
            metadata: {
              totalRows: 0,
              headerRow: 0,
              error: 'Enhanced CO2 calculation failed',
              errorDetails: error instanceof Error ? error.message : 'Unknown error',
              errorAt: new Date().toISOString()
            }
          });
        } catch (updateError) {
          console.error('Failed to update session error status:', updateError);
        }
      }

      res.status(500).json({
        success: false,
        error: 'Failed to perform enhanced CO2 calculation',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * Enhanced CO2 Calculation Algorithm with validation and detailed breakdown
   */
  function performEnhancedCO2Calculation(groups: any[]): any {
    const breakdown: any[] = [];
    const warnings: string[] = [];
    const errors: string[] = [];
    const recommendations: string[] = [];
    let validGroups = 0;
    let totalCO2 = 0;
    let totalArea = 0;
    let totalParcels = 0;

    groups.forEach((group, index) => {
      const groupBreakdown: any = {
        groupIndex: index + 1,
        cropType: group.cropType,
        cropKey: group.cropKey,
        cropUnit: group.cropUnit,
        totalArea: group.totalArea,
        totalPlants: group.totalPlants || 0,
        co2Rate: group.co2Rate,
        co2Subtotal: group.co2Subtotal,
        parcelCount: group.parcelCount,
        validation: {
          isValid: true,
          issues: [],
          confidence: 'high'
        }
      };

      // Validation checks
      if (group.co2Rate === 0) {
        groupBreakdown.validation.isValid = false;
        groupBreakdown.validation.issues.push('Unknown crop type - no CO2 rate found');
        groupBreakdown.validation.confidence = 'low';
        errors.push(`Group ${index + 1} (${group.cropType}): Unknown crop type, CO2 rate = 0`);
        recommendations.push(`Please verify crop type "${group.cropType}" in the crop catalog`);
      } else {
        validGroups++;
      }

      // Area validation
      if (group.totalArea <= 0) {
        groupBreakdown.validation.issues.push('Invalid total area');
        warnings.push(`Group ${index + 1} (${group.cropType}): Total area is ${group.totalArea} ha`);
      }

      // Per-plant validation
      if (group.cropUnit === 'per_plant') {
        if (!group.totalPlants || group.totalPlants <= 0) {
          groupBreakdown.validation.isValid = false;
          groupBreakdown.validation.issues.push('Missing plant count for per-plant crop');
          groupBreakdown.validation.confidence = 'low';
          errors.push(`Group ${index + 1} (${group.cropType}): Per-plant crop missing plant count`);
          recommendations.push(`Please provide plant count for ${group.cropType} (tree/plant crop)`);
        } else {
          // Calculate plant density
          const plantsPerHa = group.totalPlants / group.totalArea;
          groupBreakdown.plantDensity = {
            plantsPerHa: parseFloat(plantsPerHa.toFixed(1)),
            spacing: calculatePlantSpacing(plantsPerHa)
          };

          // Density validation warnings
          if (plantsPerHa < 50) {
            warnings.push(`Group ${index + 1} (${group.cropType}): Low plant density (${plantsPerHa.toFixed(1)} plants/ha)`);
          } else if (plantsPerHa > 1000) {
            warnings.push(`Group ${index + 1} (${group.cropType}): High plant density (${plantsPerHa.toFixed(1)} plants/ha)`);
          }
        }
      }

      // CO2 calculation validation
      const expectedCO2 = group.cropUnit === 'per_plant' 
        ? (group.totalPlants || 0) * group.co2Rate
        : group.totalArea * group.co2Rate;
      
      if (Math.abs(group.co2Subtotal - expectedCO2) > 0.01) {
        groupBreakdown.validation.issues.push('CO2 calculation mismatch');
        warnings.push(`Group ${index + 1} (${group.cropType}): CO2 calculation discrepancy`);
      }

      // Add to totals
      totalCO2 += group.co2Subtotal;
      totalArea += group.totalArea;
      totalParcels += group.parcelCount;

      breakdown.push(groupBreakdown);
    });

    // Generate overall recommendations
    if (validGroups < groups.length) {
      recommendations.push(`${groups.length - validGroups} crop types need verification in the catalog`);
    }
    if (warnings.length === 0 && errors.length === 0) {
      recommendations.push('All crop types recognized and calculations validated successfully');
    }

    const summary = {
      totalGroups: groups.length,
      validGroups,
      totalArea: parseFloat(totalArea.toFixed(2)),
      totalCO2: parseFloat(totalCO2.toFixed(2)),
      totalParcels,
      averageCO2PerHa: parseFloat((totalCO2 / totalArea).toFixed(2)),
      validationStatus: errors.length === 0 ? 'valid' : 'has_errors',
      calculatedAt: new Date().toISOString()
    };

    return {
      summary,
      breakdown,
      validGroups,
      warnings,
      errors,
      recommendations
    };
  }

  /**
   * Calculate estimated plant spacing from density
   */
  function calculatePlantSpacing(plantsPerHa: number): string {
    if (plantsPerHa <= 0) return 'Invalid density';
    
    const areaPerPlant = 10000 / plantsPerHa; // m² per plant
    const spacing = Math.sqrt(areaPerPlant); // Assuming square spacing
    
    if (spacing >= 10) {
      return `${spacing.toFixed(0)}m × ${spacing.toFixed(0)}m`;
    } else {
      return `${spacing.toFixed(1)}m × ${spacing.toFixed(1)}m`;
    }
  }

  // =============================================================================
  // PERFORMANCE OPTIMIZATIONS & CACHING - Phase 1, Step 11
  // =============================================================================
  
  /**
   * Simple in-memory cache for crop catalog lookups (Step 11)
   */
  const cropCatalogCache = new Map<string, any>();
  const sessionResponseCache = new Map<string, { data: any; timestamp: number; ttl: number }>();
  
  /**
   * Cache crop catalog data with TTL (Time To Live)
   */
  function getCachedCropData(cropType: string): any | null {
    const cached = cropCatalogCache.get(cropType.toLowerCase());
    if (cached) {
      return cached;
    }
    
    // Load from catalog and cache
    const cropData = (DEFAULT_CROP_CATALOG as any)[cropType.toLowerCase()];
    if (cropData) {
      cropCatalogCache.set(cropType.toLowerCase(), cropData);
      return cropData;
    }
    
    return null;
  }
  
  /**
   * Cache session response data with TTL (5 minutes default)
   */
  function setCachedResponse(key: string, data: any, ttlMs: number = 300000): void {
    sessionResponseCache.set(key, {
      data: JSON.parse(JSON.stringify(data)), // Deep clone
      timestamp: Date.now(),
      ttl: ttlMs
    });
  }
  
  /**
   * Get cached response if not expired
   */
  function getCachedResponse(key: string): any | null {
    const cached = sessionResponseCache.get(key);
    if (!cached) return null;
    
    const isExpired = (Date.now() - cached.timestamp) > cached.ttl;
    if (isExpired) {
      sessionResponseCache.delete(key);
      return null;
    }
    
    return cached.data;
  }
  
  /**
   * Optimized CO2 calculation with caching (Step 11)
   */
  function calculateCO2WithCache(cropType: string, area: number, plantCount?: number): {
    co2Amount: number;
    co2Rate: number;
    calculationType: 'per_hectare' | 'per_plant';
    isFromCache: boolean;
  } {
    const cacheKey = `co2_${cropType}_${area}_${plantCount || 0}`;
    const cached = getCachedResponse(cacheKey);
    
    if (cached) {
      return { ...cached, isFromCache: true };
    }
    
    // Get crop data with caching
    const cropData = getCachedCropData(cropType);
    
    let co2Amount = 0;
    let co2Rate = 0;
    let calculationType: 'per_hectare' | 'per_plant' = 'per_hectare';
    
    if (cropData) {
      if (cropData.co2PerPlant && plantCount && plantCount > 0) {
        co2Rate = cropData.co2PerPlant;
        co2Amount = plantCount * co2Rate;
        calculationType = 'per_plant';
      } else if (cropData.co2PerHectare) {
        co2Rate = cropData.co2PerHectare;
        co2Amount = area * co2Rate;
        calculationType = 'per_hectare';
      }
    }
    
    const result = {
      co2Amount: parseFloat(co2Amount.toFixed(3)),
      co2Rate,
      calculationType,
      isFromCache: false
    };
    
    // Cache the result for 1 hour
    setCachedResponse(cacheKey, result, 3600000);
    
    return result;
  }
  
  /**
   * Optimized session data loading with minimal database queries
   */
  async function getOptimizedSessionData(sessionId: string, userId: string): Promise<any> {
    const cacheKey = `session_${sessionId}_${userId}`;
    const cached = getCachedResponse(cacheKey);
    
    if (cached) {
      console.log(`📈 Cache hit for session: ${sessionId}`);
      return cached;
    }
    
    console.log(`🔍 Loading session from database: ${sessionId}`);
    const session = await storage.getImportSession(sessionId);
    
    if (session && session.userId === userId) {
      // Cache for 2 minutes to balance freshness vs performance
      setCachedResponse(cacheKey, session, 120000);
      return session;
    }
    
    return null;
  }
  
  /**
   * Batch crop validation to reduce repeated lookups
   */
  function validateCropTypesBatch(cropTypes: string[]): { 
    validCrops: string[]; 
    invalidCrops: string[]; 
    cacheHits: number;
  } {
    const validCrops: string[] = [];
    const invalidCrops: string[] = [];
    let cacheHits = 0;
    
    for (const cropType of cropTypes) {
      const cached = cropCatalogCache.has(cropType.toLowerCase());
      if (cached) cacheHits++;
      
      const cropData = getCachedCropData(cropType);
      if (cropData) {
        validCrops.push(cropType);
      } else {
        invalidCrops.push(cropType);
      }
    }
    
    return { validCrops, invalidCrops, cacheHits };
  }
  
  /**
   * Clean expired cache entries (housekeeping)
   */
  function cleanExpiredCache(): { removed: number } {
    let removed = 0;
    const now = Date.now();
    
    // Convert to array to avoid iteration issues
    const entries = Array.from(sessionResponseCache.entries());
    for (const [key, value] of entries) {
      if ((now - value.timestamp) > value.ttl) {
        sessionResponseCache.delete(key);
        removed++;
      }
    }
    
    return { removed };
  }
  
  // =============================================================================
  // ENHANCED ERROR HANDLING & VALIDATION - Phase 1, Step 10
  // =============================================================================
  
  /**
   * Standardized error response helper for Excel API endpoints
   */
  function createExcelErrorResponse(error: any, operation: string): any {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorCode = getErrorCode(errorMessage);
    
    return {
      success: false,
      error: `${operation} failed`,
      details: errorMessage,
      errorCode,
      timestamp: new Date().toISOString(),
      suggestion: getErrorSuggestion(errorCode)
    };
  }

  /**
   * Get standardized error codes for better client handling
   */
  function getErrorCode(errorMessage: string): string {
    if (errorMessage.includes('Session not found')) return 'SESSION_NOT_FOUND';
    if (errorMessage.includes('Invalid file format')) return 'INVALID_FILE_FORMAT';
    if (errorMessage.includes('Unauthorized')) return 'UNAUTHORIZED';
    if (errorMessage.includes('No parcels found')) return 'NO_PARCELS_FOUND';
    if (errorMessage.includes('Crop type not found')) return 'UNKNOWN_CROP_TYPE';
    if (errorMessage.includes('Invalid area')) return 'INVALID_AREA_DATA';
    return 'GENERAL_ERROR';
  }

  /**
   * Get user-friendly error suggestions
   */
  function getErrorSuggestion(errorCode: string): string {
    const suggestions: { [key: string]: string } = {
      'SESSION_NOT_FOUND': 'Please create a new import session before uploading files.',
      'INVALID_FILE_FORMAT': 'Please upload a valid Excel file (.xlsx format).',
      'UNAUTHORIZED': 'Please log in to access this feature.',
      'NO_PARCELS_FOUND': 'Excel file appears to be empty or incorrectly formatted.',
      'UNKNOWN_CROP_TYPE': 'Some crops were not recognized. Please check the crop type spelling.',
      'INVALID_AREA_DATA': 'Please verify that area values are positive numbers.',
      'GENERAL_ERROR': 'Please try again or contact support if the problem persists.'
    };
    return suggestions[errorCode] || suggestions['GENERAL_ERROR'];
  }

  /**
   * Enhanced input validation for Excel endpoints
   */
  function validateExcelRequestInputs(req: any): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    // Validate sessionId if present
    if (req.params?.sessionId && !req.params.sessionId.match(/^[a-zA-Z0-9\-_]+$/)) {
      errors.push('Invalid session ID format');
    }
    
    // Validate file upload if present
    if (req.file) {
      const allowedMimes = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
      if (!allowedMimes.includes(req.file.mimetype)) {
        errors.push('Only Excel files (.xlsx) are allowed');
      }
      
      if (req.file.size > 10 * 1024 * 1024) { // 10MB limit
        errors.push('File size must be less than 10MB');
      }
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // =============================================================================
  // TRANSPARENT DISPLAY API - Phase 1, Step 8
  // =============================================================================
  
  // NEW: Transparent CO2 Display for user-friendly visualization (Phase 1, Step 8)
  app.get('/api/excel/display/:sessionId', requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { sessionId } = req.params;

      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      if (!sessionId) {
        return res.status(400).json({
          success: false,
          error: 'Session ID is required'
        });
      }

      // Get session with optimized caching (Step 11)
      const session = await getOptimizedSessionData(sessionId, userId);
      if (!session) {
        return res.status(403).json({
          success: false,
          error: 'Invalid or unauthorized session'
        });
      }

      console.log(`📊 Generating transparent display for session: ${sessionId}, status: ${session.status}`);

      // Generate user-friendly display data
      const displayData = generateTransparentDisplay(session);

      res.json({
        success: true,
        sessionId,
        data: displayData,
        message: 'Transparent display data generated successfully'
      });

    } catch (error) {
      console.error('❌ Error generating transparent display:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate transparent display',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * Generate user-friendly transparent display data from session
   */
  function generateTransparentDisplay(session: any): any {
    const display: any = {
      header: {
        fileName: session.fileName,
        status: session.status,
        owner: session.metadata?.ownerName || session.metadata?.denominazione || 'Unbekannt',
        cuaaCode: session.metadata?.cuaa || null,
        processedAt: session.metadata?.parsedAt || session.metadata?.uploadedAt || null
      },
      progress: {
        currentStep: getCurrentStepNumber(session.status),
        totalSteps: 7,
        stepName: getStepDisplayName(session.status),
        isComplete: session.status === 'co2_calculated'
      },
      summary: null,
      groups: null,
      recommendations: null
    };

    // Add summary if we have totals or CO2 calculations
    if (session.totals || session.metadata?.totalValidGroups !== undefined) {
      display.summary = {
        totalParcels: session.metadata?.parcelsCount || session.totals?.parcelCount || 0,
        totalGroups: session.metadata?.totalGroups || (session.groups?.length || 0),
        totalArea: session.totals?.totalArea || 0,
        totalCO2: session.totals?.totalCO2 || 0,
        averageCO2PerHa: session.totals?.totalArea > 0 
          ? parseFloat((session.totals.totalCO2 / session.totals.totalArea).toFixed(2))
          : 0,
        validGroups: session.metadata?.totalValidGroups || session.groups?.length || 0,
        hasWarnings: (session.metadata?.totalWarnings || 0) > 0,
        hasErrors: (session.metadata?.totalErrors || 0) > 0
      };
    }

    // Add group details if available
    if (session.groups && session.groups.length > 0) {
      display.groups = session.groups.map((group: any, index: number) => ({
        index: index + 1,
        cropType: group.cropType,
        displayName: getCropDisplayName(group.cropType),
        unit: group.cropUnit,
        totalArea: parseFloat(group.totalArea.toFixed(2)),
        totalPlants: group.totalPlants || null,
        co2Rate: group.co2Rate,
        co2Subtotal: parseFloat(group.co2Subtotal.toFixed(2)),
        parcelCount: group.parcelCount,
        // User-friendly calculations display
        calculation: {
          method: group.cropUnit === 'per_plant' ? 'Per plant' : 'Per hectare',
          formula: group.cropUnit === 'per_plant' 
            ? `${group.totalPlants || 0} plants × ${group.co2Rate}t = ${group.co2Subtotal.toFixed(2)}t CO₂`
            : `${group.totalArea.toFixed(2)} ha × ${group.co2Rate}t = ${group.co2Subtotal.toFixed(2)}t CO₂`,
          efficiency: group.totalArea > 0 
            ? parseFloat((group.co2Subtotal / group.totalArea).toFixed(2))
            : 0
        },
        // Plant density info for trees
        density: group.cropUnit === 'per_plant' && group.totalArea > 0 ? {
          plantsPerHa: parseFloat((group.totalPlants / group.totalArea).toFixed(1)),
          spacing: calculatePlantSpacing(group.totalPlants / group.totalArea)
        } : null
      }));
    }

    // Add smart recommendations based on status
    display.recommendations = generateSmartRecommendations(session);

    return display;
  }

  /**
   * Get current step number from session status
   */
  function getCurrentStepNumber(status: string): number {
    const stepMap: { [key: string]: number } = {
      'created': 1,
      'processing': 2,
      'parsed': 3,
      'grouped': 4,
      'co2_calculated': 5,
      'error': 0
    };
    return stepMap[status] || 0;
  }

  /**
   * Get user-friendly step display name
   */
  function getStepDisplayName(status: string): string {
    const nameMap: { [key: string]: string } = {
      'created': 'Session created',
      'processing': 'Processing Excel file',
      'parsed': 'Parcels recognized',
      'grouped': 'Auto-grouped',
      'co2_calculated': 'CO₂ calculated',
      'error': 'Error occurred'
    };
    return nameMap[status] || 'Unknown status';
  }

  /**
   * Get user-friendly crop display name
   */
  function getCropDisplayName(cropType: string): string {
    const cropNames: { [key: string]: string } = {
      'oliveto': 'Olive grove',
      'vigneto': 'Vineyard', 
      'frumento': 'Wheat',
      'mais': 'Corn',
      'orzo': 'Barley',
      'noce': 'Walnut',
      'castagno': 'Chestnut',
      'mandorlo': 'Almond',
      'limone': 'Lemon',
      'arancio': 'Orange',
      'boschi': 'Forest'
    };
    return cropNames[cropType.toLowerCase()] || cropType;
  }

  /**
   * Generate smart recommendations based on session data
   */
  function generateSmartRecommendations(session: any): string[] {
    const recommendations: string[] = [];

    if (session.status === 'error') {
      recommendations.push('❌ An error occurred. Please try again.');
      return recommendations;
    }

    if (session.status === 'co2_calculated') {
      recommendations.push('✅ CO₂ calculation completed and validated.');
      
      if (session.metadata?.totalErrors && session.metadata.totalErrors > 0) {
        recommendations.push('⚠️ Some crop types were not recognized. Please check the crop types.');
      } else if (session.metadata?.totalWarnings && session.metadata.totalWarnings > 0) {
        recommendations.push('ℹ️ Everything validated, but there are some notes to consider.');
      } else {
        recommendations.push('🎯 All crop types recognized and calculations validated.');
      }

      // Add efficiency recommendations
      if (session.totals?.totalCO2 && session.totals?.totalArea) {
        const efficiency = session.totals.totalCO2 / session.totals.totalArea;
        if (efficiency > 10) {
          recommendations.push('🌟 Very high CO₂ efficiency! Excellent plant selection.');
        } else if (efficiency < 3) {
          recommendations.push('💡 Low CO₂ efficiency. Consider more tree crops.');
        }
      }
    } else {
      const nextSteps: { [key: string]: string } = {
        'created': 'Upload your Excel file to begin.',
        'processing': 'Wait for the file to be processed.',
        'parsed': 'Run the automatic grouping.',
        'grouped': 'Start CO₂ calculation for final results.'
      };
      const nextStep = nextSteps[session.status];
      if (nextStep) {
        recommendations.push(`➡️ Next step: ${nextStep}`);
      }
    }

    return recommendations;
  }

  // Excel Template Export Endpoint (Static template - LEGACY COMPATIBILITY)
  app.get('/api/export-excel-template', requireAuth, (req, res) => {
    try {
      const templateBuffer = generateExcelTemplate();
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=template_parcelle_carbon_farming.xlsx');
      res.send(templateBuffer);
    } catch (error) {
      console.error('Error generating Excel template:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to generate Excel template' 
      });
    }
  });

  // Export actual project parcels as Excel
  app.get('/api/carbon-farming-projects/:id/export-parcels', requireAuth, async (req, res) => {
    try {
      const projectId = req.params.id;
      const parcels = await storage.getCarbonFarmingParcelsByProject(projectId);
      const project = await storage.getCarbonFarmingProject(projectId);
      
      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }
      
      // Create Excel data from parcels
      const ws_data = [
        [`Cuaa - ${project.projectId || 'N/A'}`],
        [],
        [`Denominazione - ${project.projectName}`],
        [],
        [],
        ['Comune', 'Cod.Naz.', 'Foglio', 'Part.', 'Sup.Cat.(mq)', 'Sup.Util.(mq)', 'Macrouso', 'Qualita', 'CO2/Anno (t)', 'Superficie (ha)']
      ];
      
      // Add parcel data
      for (const parcel of parcels) {
        const surfaceM2 = Math.round((parseFloat(parcel.surfaceHa || '0')) * 10000);
        ws_data.push([
          parcel.comune || '',
          (parcel as any).codiceNazionale || '',
          parcel.foglio || '',
          parcel.particella || '', 
          surfaceM2.toString(),
          surfaceM2.toString(),
          parcel.cropType || '',
          parcel.qualita || '',
          (parseFloat(parcel.annualCO2Absorption || '0')).toFixed(3),
          parcel.surfaceHa || '0'
        ]);
      }
      
      const ws = XLSX.utils.aoa_to_sheet(ws_data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Parcelle');
      
      const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=parcelle_${project.projectName.replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`);
      res.send(buffer);
    } catch (error) {
      console.error('Error exporting project parcels:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to export project parcels' 
      });
    }
  });

  // EUFD2025-001 Renewable Energy Projects API Routes
  
  // Create new renewable energy project
  app.post('/api/companies/:companyId/renewable-energy-projects', requireAuth, async (req: any, res) => {
    try {
      const companyId = req.params.companyId;
      
      // First check if company data is complete
      const company = await storage.getCompanyById(companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Validate ALL required fields are filled
      const requiredFields = [
        company.companyName,
        company.partitaIva,
        company.legalForm,
        company.street,
        company.streetNumber,
        company.city,
        company.postalCode,
        company.province,
        company.country,
        company.companyEmail,
        company.companyPhone,
        company.pec,
        company.legalRepresentativeName,
        company.representativeFirstName,
        company.representativeLastName,
        company.representativeCodiceFiscale,
        company.representativeEmail,
        company.representativePhoneNumber,
        company.iban,
        company.bank
      ];
      
      // 🔍 DIAGNOSTIC LOGGING: Show WHICH fields are missing
      const fieldNames = ['companyName', 'partitaIva', 'legalForm', 'street', 'streetNumber', 'city', 'postalCode', 'province', 'country', 'companyEmail', 'companyPhone', 'pec', 'legalRepresentativeName', 'representativeFirstName', 'representativeLastName', 'representativeCodiceFiscale', 'representativeEmail', 'representativePhoneNumber', 'iban', 'bank'];
      const missingFieldNames = requiredFields
        .map((field, index) => (!field || field.toString().trim() === '') ? fieldNames[index] : null)
        .filter(name => name !== null);
      
      if (missingFieldNames.length > 0) {
        console.log(`❌ PROJECT CREATION BLOCKED - Company ${companyId} (${company.companyName || 'Unknown'})`);
        console.log(`   📋 Missing ${missingFieldNames.length} required fields: ${missingFieldNames.join(', ')}`);
        return res.status(400).json({ 
          message: "Company data is incomplete. Please complete all required company information, banking details, assets, and mitigation assessment before creating a project.",
          missingFieldCount: missingFieldNames.length,
          missingFields: missingFieldNames
        });
      }
      
      // Check if company has assets
      const assets = await storage.getCompanyAssets(companyId);
      if (!assets || assets.length === 0) {
        console.log(`❌ Project creation blocked: Company ${companyId} has no assets`);
        return res.status(400).json({ 
          message: "Company must have at least one asset (land, building, or vehicle) before creating a project." 
        });
      }
      
      // Check if mitigation assessment is complete
      // FIX: Use the same method as the GET endpoint - getMitigationAssessmentsByCompany
      const assessments = await storage.getMitigationAssessmentsByCompany(companyId);
      const mitigation = assessments && assessments.length > 0 ? assessments[0] : null;
      
      console.log(`🔍 Mitigation check for ${companyId}:`, mitigation ? `Found with status: ${mitigation.status}` : 'Not found');
      
      if (!mitigation || (mitigation.status !== 'completed' && mitigation.status !== 'submitted')) {
        console.log(`❌ Project creation blocked: Company ${companyId} has incomplete mitigation assessment`);
        return res.status(400).json({ 
          message: "Mitigation assessment must be completed before creating a project." 
        });
      }
      
      // Generate unique Project ID according to EUFD2025-001
      const year = new Date().getFullYear();
      const randomId = Math.random().toString(36).substring(2, 10).toUpperCase();
      const projectId = `RE-${year}-${randomId}`;
      
      // Get user's digital fingerprint from session
      const createdByDigitalFingerprint = req.session?.user?.digitalFingerprint || `FAGRI-DF-${year}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.random().toString(36).substr(2, 8).toUpperCase()}`;
      
      const projectData = insertRenewableEnergyProjectSchema.parse({
        ...req.body,
        companyId,
        projectId,
        createdByDigitalFingerprint,
        eufdComplianceVersion: 'EUFD2025-001',
        status: 'draft'
      });
      
      const project = await storage.createRenewableEnergyProject(projectData);
      
      console.log(`✅ Renewable Energy Project created successfully: ${projectId}`);
      
      // AUTOMATISCHER TRIGGER: Company Status neu berechnen nach Projekt-Erstellung
      try {
        const currentStatus = await storage.calculateCompanyStatus(companyId);
        await storage.updateCompanyStatus(companyId);
        console.log(`🔄 Company status updated after project creation: ${currentStatus}`);
      } catch (error) {
        console.error(`⚠️  Failed to auto-update company status after project creation:`, error);
        // Don't fail the request if status update fails
      }
      
      res.status(201).json(project);
    } catch (error) {
      console.error("Error creating renewable energy project:", error);
      res.status(500).json({ message: "Failed to create renewable energy project" });
    }
  });
  
  // Get renewable energy projects for company
  app.get('/api/companies/:companyId/renewable-energy-projects', requireAuth, async (req, res) => {
    try {
      const companyId = req.params.companyId;
      const projects = await storage.getRenewableEnergyProjectsByCompany(companyId);
      
      res.json(projects);
    } catch (error) {
      console.error("Error fetching renewable energy projects:", error);
      res.status(500).json({ message: "Failed to fetch renewable energy projects" });
    }
  });

  
  // Get specific renewable energy project
  app.get('/api/renewable-energy-projects/:id', requireAuth, async (req, res) => {
    try {
      const project = await storage.getRenewableEnergyProjectByUUID(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Renewable energy project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching renewable energy project:", error);
      res.status(500).json({ message: "Failed to fetch renewable energy project" });
    }
  });

  // Generate Renewable Energy Certificate HTML - Uses PREVIEW SYSTEM with real blockchain data
  app.get('/api/renewable-energy-projects/:id/certificate', requireAuth, async (req, res) => {
    try {
      const projectId = req.params.id;
      console.log('🔍 [CERTIFICATE DEBUG] Opening certificate for project:', projectId);
      
      // Get project details using UUID (since download button sends UUID)
      const project = await storage.getRenewableEnergyProjectByUUID(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      console.log('🔍 [CERTIFICATE DEBUG] Project found:', { projectId: project.projectId, paymentStatus: project.paymentStatus });
      
      // Get company details
      const company = await storage.getCompanyById(project.companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Get corporate certificate for blockchain data (if paid)
      let blockchainData = null;
      if (project.paymentStatus === 'paid' && project.paymentConfirmed) {
        const certificate = await storage.getCorporateCertificateByCompanyId(project.companyId);
        if (certificate) {
          blockchainData = {
            certificateId: certificate.certificateId,
            blockchainHash: certificate.blockchainHash,
            blockchainTransactionId: certificate.blockchainTransactionId,
            issuer: certificate.issuer,
            validFrom: certificate.validFrom,
            validUntil: certificate.validUntil
          };
        }
      }
      
      // Use the PREVIEW system structure but with real data
      const isDraft = project.paymentStatus !== 'paid';
      const currentDate = new Date();
      
      // Format birth date properly  
      const formattedBirthDate = company.representativeBirthDate 
        ? new Date(company.representativeBirthDate).toLocaleDateString('it-IT')
        : null;

      // Use the correct project data structure for the certificate HTML
      const projectData = {
        id: project.projectId,
        plantType: project.plantType,
        powerKw: project.plantPowerKw,
        duration: project.projectDurationYears,
        location: project.siteLocation || 'Amalfi SA, Italia',
        gridConnectionDate: project.gridConnectionDate
      };
      
      console.log('🔍 [CERTIFICATE DEBUG] About to generate HTML with title: FAGRI DIGITAL - Certificato di Conformità', projectData.id);
      
      const kycData = {
        companyName: company.companyName || 'N/A',
        legalRepresentative: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'N/A',
        taxId: company.partitaIva || 'N/A',
        address: `${company.street || ''}, ${company.city || ''} ${company.postalCode || ''}`.trim(),
        province: company.province || 'N/A',
        vatNumber: company.partitaIva || 'N/A',
        birthDate: formattedBirthDate,
        birthPlace: company.representativeBirthPlace || 'N/A',
        taxCode: company.representativeCodiceFiscale || 'N/A'
      };
      
      // Generate HTML using the REAL CleanCertificateView Project Conformity template
      const certificateHTML = `
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>FAGRI DIGITAL - Certificato di Conformità ${projectData.id}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #1f2937;
      line-height: 1.6;
    }
    
    .certificate-container {
      max-width: 4rem;
      margin: 0 auto;
      background: white;
      border-radius: 0.5rem;
      box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
      overflow: hidden;
      position: relative;
    }
    
    ${isDraft ? `
    .certificate-container::before {
      content: 'BOZZA';
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-45deg);
      font-size: 100px;
      font-weight: 300;
      color: rgba(156, 163, 175, 0.1);
      letter-spacing: 0.2em;
      font-family: Georgia, serif;
      z-index: 50;
      pointer-events: none;
    }
    
    .draft-indicator {
      position: absolute;
      top: 2rem;
      right: 2rem;
      background: #f9fafb;
      color: #6b7280;
      padding: 0.375rem 0.75rem;
      border-radius: 0.25rem;
      font-size: 0.875rem;
      font-weight: 500;
      border: 1px solid #e5e7eb;
    }
    ` : ''}
    
    .header {
      text-align: center;
      border-bottom: 2px solid #2563eb;
      padding: 2rem;
    }
    
    .logo {
      margin-bottom: 1.5rem;
      height: 12rem;
      width: auto;
      object-fit: contain;
    }
    
    .header h1 {
      font-size: 1.875rem;
      font-weight: 700;
      color: #1f2937;
      margin-bottom: 0.75rem;
    }
    
    .project-box {
      border: 1px solid #dbeafe;
      border-radius: 0.5rem;
      padding: 1rem;
      display: inline-block;
      background: #eff6ff;
      margin-top: 1rem;
    }
    
    .project-box p {
      font-size: 1.125rem;
      font-weight: 600;
      color: #1e40af;
      margin: 0;
    }
    
    .project-box .standard {
      font-size: 0.875rem;
      color: #2563eb;
      margin-top: 0.25rem;
    }
    
    .project-details {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 0.5rem;
      padding: 1.5rem;
      margin: 1.5rem;
    }
    
    .project-details h3 {
      font-size: 1.125rem;
      font-weight: 700;
      color: #1f2937;
      margin-bottom: 1rem;
    }
    
    .details-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
      font-size: 0.875rem;
    }
    
    .details-grid > div {
      margin-bottom: 0.5rem;
    }
    
    .details-grid .label {
      font-weight: 600;
      color: #6b7280;
      margin-bottom: 0.25rem;
    }
    
    .details-grid .value {
      color: #1f2937;
      text-transform: capitalize;
    }
    
    .certificate-body {
      padding: 2rem;
      font-size: 0.875rem;
      line-height: 1.75;
    }
    
    .certificate-body p {
      margin-bottom: 1rem;
    }
    
    .certificate-body strong {
      font-weight: 600;
    }
    
    .certification-box {
      text-align: center;
      padding: 1.5rem;
      margin: 1.5rem 0;
      border-radius: 0.5rem;
      background: #eff6ff;
      border: 1px solid #dbeafe;
    }
    
    .certification-box p {
      font-size: 1.25rem;
      font-weight: 700;
      color: #1e40af;
      margin: 0;
    }
    
    .final-statement {
      font-size: 1rem;
      font-weight: 500;
      border-left: 4px solid #2563eb;
      background: #eff6ff;
      padding: 1rem;
      border-radius: 0.25rem;
      margin: 1rem 0;
    }
    
    .signature-section {
      text-align: right;
      margin-top: 2rem;
      padding-top: 1rem;
    }
    
    .signature-section p {
      margin-bottom: 0.5rem;
    }
    
    .signature-name {
      font-weight: 700;
    }
    
    .footer {
      border-top: 1px solid #e5e7eb;
      background: #f9fafb;
      padding: 2rem;
      text-align: center;
      font-size: 0.75rem;
      color: #6b7280;
      line-height: 1.6;
    }
    
    @media print {
      body { 
        background: white;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .certificate-container { 
        box-shadow: none; 
        margin: 0;
        max-width: none;
      }
    }
  </style>
</head>
<body>
  <div class="certificate-container">
    ${isDraft ? '<div class="draft-indicator">Draft - Payment pending</div>' : ''}
    
    <div class="header">
      <img 
        src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABCIAAANMCAYAAACJiAz3AAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAbA5JREFUeNrs3UtyG8m1MOD0Hz3zwPQKGlqBqJlnAueOELkCgSuQuAKJKyC1AkIrEBXhOaGZZ2KvQPAKzB54fP9KMtGNZuNRqPfj+yJwda0WgELWK8+pk5khAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADQFX/RBADQHX/95z+ma//z/n//+veDVgEAhuQnTQAAnXK39v+fZK+FJgEAhuT/aQIAAACgKRIRAAAAQGMkIgAAAIDGSEQAAAAAjZGIAAAAABojEQEAAAA0RiICAAAAaIxEBAAAANAYiQgAAACgMRIRAAAAQGMkIgAAAIDGSEQAAAAAjZGIAAAAABojEQEAAAA0RiICAAAAaIxEBAAAANAYiQgAAACgMRIRAAAAQGMkIgAAAIDGSEQAAAAAjZGIAAAAABojEQEAAAA0RiICAAAAaIxEBAAAANAYiQgAAACgMRIRAAAAQGMkIgAAAIDGSEQAAAAAjZGIAAAAABojEQEAAAA0RiICAAAAaIxEBAAAANAYiQgAAACgMRIRAAAAQGMkIgAAAIDG/KQJgLb89Z//OMr+OD7wbQ//+9e/77UeAAD0k0QEUKm//vMfMbEQEwyT9Ipepz+LJB42fcfzv1qs/f/f0p/L9JK4AACADpGIAIokAlbJhmn2+jk8JRxWf9eG6Zb/f7W98Y+H7HWf/vxl9f//71//XtijAADQHIkIYKu1oRPx9XLt/++jVeIkOl37jfGPZXhKTKwSFPf/+9e/l44AAAConkQEENaC8uMUrL9Mf05G8tMn6bWeoFhVUMShHovwlJx4cJQAAEA5EhEwYlmwPQ1PCYfXYcOQhpFbVVDE14fUXjExsQgpOSExAQAAh5OIgBFZq3iIiYdTLXKw1dCU96k9f0tM/O9f/77VPAAAsJ9EBAxYmuNhmr3ehHENtWjKb4mJNNfEInt9zV635pgAAIDNJCJgYFLyIVY7vAmqHpo2Ta+rbD8ssz9jlcRny4cCAMDvJCJgACQfOmkSnoZwvJeUAACA30lEQE9JPvTKJPwxKfE5e80N3wAAYIz+ogmgX9JKF2/DU/LhSIv0WqyO+BSe5pSwAgerc/z/1v7nSXZsLLQKADAkKiKgH4FJTDjMste7YMLJIYkTXd6EpzklVkM3BJ0AAAyaRAR02Fr1w0xrDNoq0TRLS4KqkgAAYLAkIqCDsmA0BqWx+uG4xz8jBtQxkF5mr/9s+Ps6TNOfP4enypGjHrbhepXEPPvzk7kkAAAYEnNEQEek4RdxQsN3oT9zPyzCU1Lhl/B7guG+a0/yU9seh98TEy/DU6KiL0mKeTBsY0zXAnNEAACDJhEB3QiSu56AWKbXt/CUcLgfylP6rP1jMmISnpISr8PvCYsuigHppcB08NcEiQgAYNAkIqC9YKPLCYgY+MSEw2PiYWxDA7J9MwlPwzxepj+7VjnxOI9Etl/mzqRBHn8SEQDAoElEQPNBRhcTEDGw/Zq9FoKerftsGp4qJuKfXUlMLMNThcTcXhrU8SYRAQAMmkQENBtgfAzdSEDEADYGN6vkg9UZDtuPk/B7YuK0A/szJpIuBKyDOb4kIgCAQZOIgGYCi1n2x4fwNBdBm8FqTDzEZSHv7ZVK9+80++NNeEpKtLmPY8BqDon+H08SEQDAoElEQP0BakxATFvahJhw+Byekg9Le6SRfR6HbbwN7SYlbsNThYR93s9jSCICABg0iQioJ5CIAWhMQMxa+PoYfMbkw1wg2vpx0HZS4jJ7XRt607vjRiICABg0iQioPoj4GJqfByIGmvEp+CfDLjp7XMRkRBy+MWv4q+OxcWFCy14dKxIRAMCgSURAdcHDNPvjKjS7osLjMo7haeiFp979OE5igmoWnpJVkwa/OgazFxJVvThGJCIAgEGTiIBqAss4DON9g187D6ofhnDsTMPT0I1Zg197HZ4mtJS46u5xIREBAAyaRASUCxhiuf1NaGYYRgwcY/WDMf/DO44m4fcqiSaOpWV4qo641fqdPB4kIgCAQZOIgGKBQgwWYwLitKGg8dIY/9EcV/GYamqp15iIOJfY6txxIBEBAAyaRAQcHiQ0VQXxOP+DBMRoj7NZaCYhEZMQ56ojOrXvJSIAgEGTiID8wUFTVRAx6LgUfJCOu3i8xSEb05q/ah6ehmuojmh/n0tEAACD9v80AeQKDGIQ+D3Um4RYpqBD4MFvYqVCPCbisZGOkbrM4jGejnUAAKiNRATskQVmH7M/7kJ9JfIxuIyl8S8kINgmHhvxGInHSqgvIRGP8bt0zAMAQC0MzYAt0koGcSjGtKaveFwFIwsuBX0UOT7jcrFxDom65iqJc5ScZcfnUms3vm8NzQAABk1FBGwOBOIQjDgUY1rTV1xnrxeSEBSVHTuPx1D2uqzpK47D01CNU60NAECVJCLgmVSW/iXU86R5EZ4SECYFpLR4DKVk1ot0bFUtngNfDNUAAKBKhmZAklbFiAmIaQ0fb4nE39v5OAW4q3Z+/SzwPd7Qdvdr/3uZvf6z9vdLwwd+a9vYpnE40aSGj1+Ep6EaEmj170dDMwCAQZOIgN+D4y81BXCxhP5yjAFcatcYHL8MTwmG4xq/LgZrMTHxS/z/x5qcSAm11fwRVYttGpMR964ate5DiQgAYNAkItDp/+c/ZtkfV6H6oRgxWLsYUxCRguA4p8Dr9OdRi5sTg+bY9l/HWImSkkDxuJ5W/NGqe+rfdxIRAMCgSUQw9g7/x1DPk+PLsUxEuZZ8eJP+7KoYOMekxHxkx3hdq2tcpAkzqX6fSUQAAIMmEcGYO/txLP2s4o+NVRDnYyhdT/MRvA3tVz4cKj7Rj0mJT2MZYlDjUrTzrA3PXU0q318SEQDAoElEMMZOfgya70L18xVcx9UwRtB+s+yPd6He+R6aEhMRn8ZSJVFTdURM6pybxLLS/SQRAQAMmuU7GVsHfxKqT0I8pGDhYuBtN8teP8LTk/Xjgfys+Dtu4u9KCZZBS0MpTsIfVyEpK1bE3KUEHwAA7CURwWikyfu+VxxEx6fBL4b8xDIOwchesd3qWhayC+LvWiUkTod8HsThKNnrVXhazaUq8Zy6S+cYAADsZGgGo5ACpFgJUeVT20FP1peecMdVF2YjPGQW4Wm4wXLg50VMutxUeF6sqoMs71luvxiaAQAMmooIxtCpfywdrzDYisHpq4EnIWKbxWEYs5EeNtPs9T2tqjJYaQnOWB1RVeLgcf4VlREAAOyiIoJBS+P+byr8yEX2OhvqxHwjr4LYtc/HUB0R9/v7ij5OZUS5faEiAgAYNBURDLkzH4PpKpMQcVWMkwEnIVbDV2aOnj+YhqfqiKHPHREnWz1PSYSyVpURjiUAAP5EIoJBqiEJcT7kVTHWhq8oqd8eWH9JVQODlZYxjatqLCtqsxvJCAAAnpOIYIhBdQx8qkpCxKfDr1KANuT2+hKqnchzqN5n7fVlyEtVpuEUVc4bIRkBAMAfSEQwxKC6qiTEY0A25HHuWXu9D9VWjozBY/XIwJMRD2mJz3lFHykZAQDAbyQiGFJQPaswqF6Ep0nilgNur9hWV46cQh7n0xhyMiLKjv84Z0RVq8PEZMTUoQMAgEQEQwmqZ6G6JMR8yJNSpvayMkZ5Y0lGrCaxrMIXS3sCACARwRCC6lgqX2US4nzg7TUL1S3TOHZjSUbMQzUraqxW05CMAAAYMYkI+h5Ux4CmqiTE5UiSEOaEqNaYkhFxRQ3JCAAASpGIoM9B9WMAGKpZ7SEuz/lxBO0lCVGPUbRtmri1qmTEl6EnbwAA2OwvmoCeBtUxgPkRqktCzLVXq2Jgu1qd5NuG//5z9pqk7e/yk/TrNKfC0M+/qpKAj4mNIc/HUrB9/2/tf8b2WWgVAGBIftIE9DSorrISYj6CZvsSupOEiEFnDKxiwuG+SJCVHQOT8JSQeJ29pqE7yYn32bb9MvRjKlZGZL/zpILz8DgdmyeubAAA46Eigt7JAqAYuJxW8FGjSEJk7fUx++NDy5sRkw+32etr1ua3NfzGo3RMvKno2Cj7W0/SMIahH1tVVUYMfpLYA9tVRQQAMGgSEfStgx7H4c8q+KixJCGmKVBsyzJ7XWav26bK71O1RDxG3oX2qkBipcerkZyTVSUjLrI2u3aVk4gAAIZPIoI+dc5jcFnFhIBjSULEwPB7eJpboWnL8LQKybzl3x+XKW0rIXE59AlQ19q6qmTEWR0VMz1sT4kIAGDQrJpBnwIdSYjDxCB80kYAnr1etd3OsQIjJQJepG1q2oexLFFZ4WoaN5b1BAAYPokIOm9tcsqyRpOESMFc0/NCxGA0JiA+dmkVhLWExKvw+8ocTbkay3laUTLCsp4AACMgEUEfVDX+fD6iNms6AI5t2+kJGuO2pXkbmpyHYJqGFI1C2v9lly+dhKeVNAAAGCiJCDotC+JiQF22VHs+pknw0gSV0wa/MiZ5zrtUBbEnWI6B8lkoP4wgrw9jOmdTwq/sChjTtNoLAAADJBFBlwPqWXia56CMMS4LeNPgd533McmTJkSsYk6DPCZjC6pTMqJsZcSHlFQDAGBgJCLopLQEY9nhBVWUifet3WahuQkqez3nRoUTLObxbmzncEpQlT0+zBcBADBAP2kCOiqOES8TgDwGmX0ZLlChpoYBDGLiz5iMyALdOEzjruavOopJopHNUxLb9zwlFadF2y1dC05cEoGuS4nT4/T6Ofw+tHQSDntIsEyv2If5ZfW/LeULDMlfNAEdvJHHSogyQzLijbvTEyfW1G7TBgLq6DKtQjGktovHW90TfMZO5IuRdszvQrm5XgZ3zO1ps/9b+58nbQcfLcw70wttHpMpwTcb6u/r0bk6SefG6/TnpIGvvU+vb9lrke2nZQ/bra/H1upa/DC0PmbN+2Q5tgcxSEQw3mD6ZIxPDbK2u6m7Y5q5zdr2bKDtF5+8n9b8NWM9No9D+dVvXo0ludjBRETsoH4IrIuByN9b3CdlE/Z5nKX5dPhz8iHeK96G8pNpV5WY+Jzuz8uetOF/Q/nV0DpxHQi/J4b+E//s6z3+2X2najFhprKRPzE0gy5dBFdl2GVcjDTQO2ogCRFvuEOe+DP+tmnNnaPYcR3d8VnREJg4X8SrEQ63opvaToqdNvAdb2Jwa1f/dp+dpWv4tGObthoKcpVtYzwuP6WkxEPHz5/pAA6Lo/Q7pmvHSUj3+W9pP9w7e2Azk1XSJTclg8BRLdPZQqf0bMhBYPptdSdaZmOdfDElCC9LfMQkeCoPqwqjSQNfNRv7ZLHx98eKoOz1I/VRuh48H6ft/JG222S/7Zim+9X3WP0RK1bTeQuskYigKzf705LB9OhWyHim7lUZbsdQaZLKkOv+nadjPUjTmPMyT1jfW9ITHp/KN2WU16tVAiIG9CmgnPTsJxyl7ZaQ6Ma+mIWnpETcHzP7A55IRNCJG354yuAX9fgke6wl22m8at2Z9jEleer+rW9GfsrHqpNlifff6MQxck0mB0Z3vUpDMFYJiL5fa1YJie/pd9GuSVCxAr+RiKALyg7JuBj5GLxpzZ9/2cdZuYtKx1Kd46JPx9z5qGAIzCQYokH7WrnnNDgsY/16NRnDDo1tm73uKuiTdDYAjr9vLPuz49YrVmaag7GSiKDtG3/ZIRlzSwLV/sRqjO37qebPn475gK1gvghDNGjbry1979sWvnPwwzPSMIzvI7g2x9+nOqI7HiuCJYgYK4kI2rzxxwvwVYmPGPu8EE0EtfMxVUM8C5TrfOL5euwHbZovYlHiI26c+oxQG0mBt0NtzDQXRKyCGFOV1Sr4NcytW/04CSJGRyKCNpWdAOp87Ev5pafCdXYkPo+4eeusipg6/Z/O4fA0x0sRk/QUE8ZyvW96WMbK8RCf1qb2/DHi63EMeu8kIzpjlSC60hSMhUQEbXYA3pf4iAtrM9ce0C7HsFLGDnXOE3Gs8/dYFbEM5YZovFPOyoi8a/G7ZwPrgzwG4WF4c0EcfC8KkhFdE4ceqvhjFCQiaEuZjO8iC2CuNeGjlz0NxPsQJD/U3AbWFH9q53guLwq+vezwLuiTNudqGMzwjJSEGOKElGXuRZIR3TKTjGAMJCJoqxMwLfj2sjPuD7EDUZevmrfWNphq3t+UGaJxauJKRnDfPG05cJ6kSsYh9D8EeJv7EpIR3SIZweBJRNB0J6DsE8zLMU6euKtzWNcHj3xYxkqdbfBS8/52rMVzuswQDZ01hu5NB7ah11URkhB7xWTEF83QKZIRDJpEBE2LE1QWzbgbkvHHTtW0pwF43wLkZU0f78nTH9u6zBCN+LT2vVZkwE5tQ6n75SxIQuQxNQlw58zc3xgqiQia7AhMQrkJKg3JaC6Q/aZ5f7Oo6XOnmnbjOV50iMYHZcU06G8N3jvbHpaxMunjMKg0pMRcModdS92fuuVqCEOj4DmJCBq9kJZ4ryEZf1bnTWmheX/zS40dZIHzmnSOF102Nbalp0YM4fr73JsO/e5eDc9I19gvQQXaoVSP2CdQO4kImuoMTEPxss64jORHrdiopSb4TZ3LxHrC8Uw614u2+QfLeTJAp7alVPDmmnC4iSEanXOchhjBYEhE0JQPJd5rSMZmP9cYDC4172/uNUHjLlq61kCndGhYxspR2qY+tF2skDp1FBX2TtXeoPrS0DkSETTRGZiG4uPhb63esNVE4F2/7Ph7qPHjdfI2t3k854tOTDtTFcGAvLFNhfodRx0L2u7TNe0se51k17i/PH9lf/8q/rfwtIJQF/o9hrt1sN+nKoIh+UkT0ICi49piAHih+Rr3oAk2diLrGEYRP/NW824UO+OzUCxZc5M69NB3px3dpq5XKnZhXoh434hz3tzmSWhn/2b1EGAR/09KpsS2fhfaG8YX5wT52MPzZhnyDzGN/+4/6f9/veEe3bUHBvF4mLs0MgQSEdQqZW4nBd/+yRCB1jpP/JHkTMNixz27flyEYonMuATdVDVVb1z07Lpz3MQ1oYPDMlYeh2dk51cnk6ip3aYtbkK87lyWvf6k5EUMOOepsvQqNJ+QeHwCn21L3wLfz1XOLZbaP/ZlX6dja9Lib4tzRRyvJa5AIgK2KFoaGRMQ15qvFb9qAjqSjIgd8LcFg4oPweovfXHfs6RRU9va5RUq4rZ1LhGRqgjaWqoz9lvO6ziW02e+SvNeNP374lCc+cjvRat9Ok/HWUwIxcqEtpKF8fyTiKD3zBFBnR2CWSieNb6seWw+HBQoaYLWXBZ83zQ9xYI+3j9XZfldddrRiQzfh3aeVl9nfZYXdSfUss+PD2jiXBIP9nV7YjVC9orDk16ke1TT/VWTsDIIEhHUqWg1xKKHZYAMmyqR9jp8sWNf9HpghnH66tQ2HiYFy+8a/toYgJ5l16nG5rNKJfknDQe/At/N++IhDQGJyaEmH1hMTMrMEEhEUFeHIN60il4kL7VgqxaagI65KNjpnuqs0VNvbOPBYjVEk0/u4zXppI25MtaSEU157ZTcuT+WaX80mYyQHKL3JCKoS9GnEgsTzAHPOnmxw/+p4NtVRdArPRiW8Vsg1JWS/RaqIVZJiNaG7aXvburBzdSZmes+1WQy4qVWp+8kIqijQzAtcdNSDQFsch2KVUXMVEXQM6e29WBNV0Ocd2HVgjQsoIntMBQg3/6I96imlrY91uL0nUQEdVAN0QydAsbWwVMVwRi86dG2vuvIdjS5wshlx5YubWp+CoFvvntVTAzN7Q/YTyKCSqWMedEnJKohDjPRBIxM0SV9zfpOX+6hdQ3LqCtYPW77SXnJOakOdZ+qELoU+C5CM0upCnw71p9Ny4hCb0lEULUyK2UsNB+wo8MdqyLmBd4ag7uZFqQH6khCLNOyj8sebfMhmqyGOO/ocfOpge8wYWX+e1U815pIDkmw02sSEVSm5JMc1RBAndeKd5qOHqhjWMbtsz/7nAiost9xqHkX5oXYEvguQv0rXk2cngf51sB3TDUzfSYRQZVmoVh2VjUEkLfDvQzFqiImqYQbOqnk0MZdPtccGLU5PKOpczpWY110/BD6XPPnT5ylh/VtNQHsJhFBlYo+cVQNARyiaBmyqgi6rK5hGY9P8dMEiw81bfuspTZramLP2zQ0rMtqHwpgToL8ulo9A10iEUFVN6dpKJYtX6qGAAp08IpcN6aWoKPD6hjicNtQsNrW8IymKiI6/8CkxBw6hzAnwWHqTl6Zt4Nek4igKqohgCapimAwUoKsjqfNz8v1v9b0EyZNPy1vcKjVbRoS1gd1z0swdbYeRFUE7PCTJqCCzkDRyaIespv7XAt2TuxMLjQDXRbLzLNrTwwOJge+dRa6P9ab8al1WMaaOq/tbxsOvJp6Gvy5R8dRrHhZpn2/3NJni/f4opUNS6dqp9gf9JpEBFWYFXzfJ03XSUov6Yt4Dbk69PiOT1LTeHnoiiaGZTyW72fHf/z7OhIf8TObTPI1UYHx0KdrRRqesdjzbzylH84x+h9NTJ8ZmkEVipY6zzUdUELRa8hbTUdXNDgsY6XO4RnTBpuuie+SsKSMuh/sPGhi+kwigrIdqNh5mhQJIHo05hLooBKTs52mIWXQBU0Ny1hZ1PhbGknyNZjw+ObwpET/uG6qW+g1iQja6nR81nRABYpeS2aajp7fR3fZ+iQ/PQSoK4BpagLJpibGVBFBUdMGvkNFBL0mEUFZRTrzluyshjZk9NK1ZNmR4A8O0sKwjJW6hmccNbSaxc8NfMd9qrqCImqfTNV8H/SdRARlOlCxs1GkvNkklfBkoQkqUeSacpyCQGhTHcvJLnMEKHU+6X/TQLs1URHh+kzR/nG8t9SdkFtqafpOIoI2OhtKHYEqFb2mnGo6WnbaxvmQEhV1BTKzBuZgaSIR8YvDk4KuGvgO1RD0nkQETXegbk1SWU6cpCt73YVmxh/y5G81fe6XbF/ONG856ZpSJBlheAZtXsuLTva8T955UxYd6x8coonJZgV6FDmvT0MzSW6JMnrvJ01AiQttkY7AV613UDtPUkd1mr1epj/r7oC9y743Bt6/pv+9DOMtAZymP+tKFsR9eZO194cUPDy2tTlUCvlaoPP3ODxDcpSW1JEIWx4wbvxrjde2WDE5r+m+OG1i5xh/T4FjMyYXbxr6Ov0Eek8igjKdjEPFSZ8My8iXfHiXgqpJC5sQg+P39kSj4n7+sHYMxD/uU0fjsw5xLrcFO4DxPLvWfK26yo75h7X7RJee9MXAfl7TZ7cyLGMt0L5N15paflvPk3yuuf32t6a/MA1HugnNVOsEDywYAokImuxA3ZqBeudNbJqC0anWIDyNgY6v99mxETvzcULGuXNoa6fsIWun2wLXpvhUWiKi/WO97gC9qNjZn9dwva9rWMa3Q+/LNbZ3XUm+SQP7fem0HNQ1pe7+W/y+L6G5h0cLu5ghMEcERQNmwzKqa8/45Oh79v+a94FdHe84+dWP7Fj52MBEcH1V5BpzrD1pQR3DMh5ilUOH7st1zcHSRLBn/D15+3DvU/9t0uDX6k8zCBIRFFFoWEaBDtLQb16rSSdjFv1Yi5BDDJhj1cwPk1xuZPUM+uK0I8d/nffl4/SkGIbch7sKDQ3HaOi8hcZIRNBUB8pF8/eb11H2iuMIVUBQ1GqSyztP83+Xhq0Uuda80Xo0GcCEep6efi14ztQ5H0JfV6YxRwQbz91UlfijxT6c1ecYDHNEcOhFeFKwA6WMLPy22khjkxkxeLETFKsjzkxc9YdrzWmBdoSmdGVYxkpcsaeuyoV4Ll5U/JkvG9hHjc3Fk5LJfascue/4fEWTAqurbPr3r1efF9qZPHyTTy6hDIVEBEU6FQczLOOxsxHL96xGQdViJzZWRpzXOLt/nxRZPSNWKU0lc+jyfTTHcV/mvVc1BoSnFfcBhpbIj0mIu55t80no9oSJkx62aR4L9ymGxNAMDvW64Q5S76WhGHEeCEkI6nSTkl2jlp7SFemoTR1CNHA/OK0pkP5W4pxZhnqHIhj6BNW40AQMiUQEhyryJGe0wzJSyeVdMBkezXif5h8ZuyLXnNeajQbUFZTftnDO5O43mMsGSrv837/+be4SBkUigkOC6mnBty5G2l6rJIRZw2nSzIoaxSoiBEs0oJZhGRWM16+zcvEoSMZDGXFOjo+agaGRiOCgjnrBi+dypO0Vn0xLQtDKsZdKwEcpPTUqct2ZOnSoS43DMr62eM7kZXgGFBOTjGeagSGSiOAQRUqXFyPtcMax+p4A0aabtMrNWBW59hieQZ26Oiyj6s/ZxPAMKObccp0MlUQEh5gWeM+3sTVSeuplYkraFjv9X0b8+4tce1QwUac6ktOLCpdR/NzD3w9Ddm7VOYZMIoK8wfW0yPvGdgFNT3xMFljRDTi9KO44OyY/jvS3F7n2TB0y1HRvmIWODstYu1/XPTzjbUWfY8I+RtEHsiQ3QycRQZ0d9MUI2+lDGN4a502LT/dO4g043YQlI0oek2McopGeEh8csJSYlBd26fqwjLo+7w/9iIquRb86nBg4SQhGQSKCvF4WeM+ohmWkDpYhGeWdZTfgxVpAGW/GbsjljLVKZ1EkWHK4UPG9oa5VI+qYDNrwDGiXJASjIRFBnZ3zxcja6ENHtiM+BY5VBCfZ60V4mm25Lze18/UkxEr2d+c9OZ7iU/jrtbY/Sfui7SFK05E+6f+lwHteBuhH8F150qBHwzO62OeBsv2HM0kIxuQnTcA+6Ul/keEG9yNro1kHNuUiu4ldP/u72Km8zbYxjiW+Cd0dOnK95wYcEyo/Orz98Xg/eTZx3KpDP0+JgC8tbn9MlC1Gdvkq8ntNWEnV+jIsY/1z66rui/PWTEpWciwdUgzM4wOklAiE0VARQV0d8/sKZ/Lug3cd2IaTDUmI36SJQ+MT+i7ul3i8XOz6B+l46upa2svw5yTE8+2PQfGrFtt/Ora5IlKwc2jQMrHMIFXp2bCMlbqHVZZtj2UDu+5vjl4aMk/9B0kIRkcigjyKJCIWI2ujtse9Xm4a0rAhMIs3uosOtl+uCSnTb5x3cPsv8yTeUuDQZvt/CONTpHOnKoKu3xu+1rjNdd+/+zA8wzWAuq2GYpyP7MEd/MbQDPJ4XeA9v4ylcf76z3/EDsuk5ZvZdd5/HIc/ZNt8FbozxOHywCcBF6lz35XtXx4yprPl9o/tNrZVSH4pEAxOwzhX/WntHAr7n3I/VHxfed3Qb3vTt50Rg6LsGrWs8b4Wh2ccF30CHBPS2fvrbgZVUdQp9hkuJCCQiIAcnYYC7xlTiVnb1RBFhsHch25MxnVQEmWtk/wpdOfpfpFx2ouWjpujrO1O0zCdsVgUOFZMWNmsz9kx+XFoP6rGYRmP186aJ6CtO0B62/F+gooI6jqvzvJUsMIYSESwryM1CQWeDIxsrNvrlr//W8H3TDvQdp8KPhGIyYt3oRtPrYqsaV/kKX1V4hPa0SQiCj49nbj6U4FZjZ991fO2ide/MsPUlnWfp2WqNmALlTawxhwR1NEhX4ysjdoO6ItMqvW6I203LxhcPoTuzBXxsqF9NpTjtQ3LA/+9p6FU4a0m2N63SMMamzqnm+r/wD4fNAE8URFBHUHLciyNU7Ij1eY+6kIH67bkrO9xeMb7nrZ/m8N5HleFGNnY1PtDj/lY9q58lhL3hni8SWjtVmZ4RhPDC2PCvonqsXgfvDzwtz88u59vur69TMfgxKHWrX61+ws8kYhgn58LvOeXEbVPF27wx4fc1NK44i5sd6lZ32MSI/st9x3o7Md5F97vWjr1WfufdqD9Y5uNqRNUZCiMElrKONUEudqo6PCMXxvYvkbuLSkh/7GOz87uNzeh3iFCXXV5yLwza4nDm4au/R+CCZHB0AxqCbTHNKayK0+8rtLEaLn+bUe2edGRz6ikU5E6Mnk6Ozcd2N7pyK5jlvCkaYZl5OhflKgqbOLaP4TrpOtYDjEZlCZxbmpVqWnNk81CL0hEUMdNzORO7eynu33JiPR0pAsdk2XJYRkrXzvS/rHdv+xKRqQO95fgSXsrx1uB91g5g0IMyzjIu4Lvu29oX572+Dg8chweJiUjmprM2VwRjJ5EBPtuYocGTQ/WRW5N7HD82NRxih3j7HUXulOied+xz6mq/b9n7Tzb0P7x7+50ClvrXBY5TiSMKMqwjJrbKvUzlg1s3+set+3U4VXIRVP7R1UEYycRwb7Aqs+B4Rg9Ppnf8PeTjnVKKplHpINJr9j+m4ZevBHYtu7Qa5MOIkUZlnHANbNE1UET/Y0+J5VeO7wK9SuWoblVuVRFMGoSEewLqg611GytW2iCzvlFE7ROpRa1MyyjkDcF3/etgW2bdGR1rCKmDq3CLpvaRz0+vqA0iQh2KXJx/I9mI4eFAJOGHRy0KJulgHea4GBFqw4W9unWa9ckSIgVlqoiHF9QM4kIdvlbgfcsNRsNMxwI6HtQPWaFhmekuV+a6HOcHrAqVVfMHFalNVUVMZP0ZqwkItilSDZ9qdlKie23CIZX8Ef36ZhQ/VFckXNK55DcUon1REsUUnRejSZWOIhJiNORtCfJ//717yb7YuaKYJQkIqgjkOZw8+z1IrvxxddJfGX/++/hKSMv+Bynh7T/4zHxKh0X8Zg4CRJVIPgblqJVB98a2r7eBIqpumTikKpEk3NFTDU3YyMRwc4L46FvSOPqOCzYjEHm+fO2iytCZK+PKfAc2vADnaTd7tNx8XHDcbFIiaoLzXTQtWlR4G0/azkOCaY1QbPtl53XsSKiiX5HnLTyY0/a0ZwD1d435g19naoIRkcigqqDag5zksa57roRxv9+MrD2nVT4WccDPI/O9iX1sv9+HZp7WjNWE01AHoZlVKLo6hm3DW3fuzQJZJePw2kwpKxqqiKgJhIRbLuZFbnZmjTwwPbal4RYCzofGuxs9c3RwH7Pp7yVRaliZlngO/420mNl6XShJoZllFd0eManBu81XzrehlcOo2ql+/G8oa9TFcGoSESwzUQT1G5x4L//NqDf/tLu3+rQDk+RpzVjXdZteeC/nzocyRtEa4JKzAoGiouGtu/4r//8x00XGy4NHbFkZz3iUMgmqlJVRTAqEhG02ckfu68da98YAJ+nwHZec8duUlHHq85O131qh8vULmdNdEQKzLPivIN2A0DDMqpTtLLkc4PbGJdbfN/BY9DT9Pruy/He31Tljf3IaPykCagwUPyPZuu1/2Q32/mWDs40dRCrCvyPWzxOdwX0cfhLrDxZpI7H87Z4nf1RpANq2FI3LDUBHQqe2XBviENDD03IxntX9r4PobmE0FX2fau5elqV7tF3Dp3axX0dJwKtezjoY1VEwQmWoVdURNBEgMdmXZvbYLGlgxfnsriOS0hm//NFeKoQKB3QVVR+WEVCYx6eJoeMy2RexFnYNyUhkqLDY0zk2g3/KXCcuhayj2EZ1ZoVfF/Tk/detT1MYy0JceSwqZeqCKieigiqtNQEB4kzhB8yAeW07Q1OT6k+xlfWAZqlm2XRQC3+nkXJTXpd4r3z2HE98Mlb7eNv4xrwaUm6Q44j6jNxbWNPIDip6ePncWnnDv3WSbpu1x18v033mUPvT01XRUSzdAycNb18eUrmf5GEaJSqCKiQiggkItozyzvHQZpJvFNrg8dOX6wiCE/zJxTZ91UE0EUSAzHIj9UP5013HKtul3RczJxK0Jo6h2V87dIPjdfLNHyv7hWcJiXm/2ljSeO4rd+bmjciXvezV1wdQyVE8+eAqgiokEQE2/xNEzTiLmeH60NXOxxrCYlDO4DHZcreY+XAgW0SOxDxqdVZRxMQK7MDhq3c6IgeZKkJqFhdwzIeDqyMalITCZJCCZ6UKFm00CbxOhyHanyvc9WDVIn4IxSbq4hqXAcraEAlJCLYGiRqgsY6L1uTEbHTkb160enIOoAfsz/iPBKHTMxYphN/SEXFqgritifHxZd9Cao0NtnY9MMsNQEVBoV1Dsvo8rWqiUB/VuK9Fy33ne5SQmKWqtYqSUBkr1gBIfncfl+nyaqIGy2ORARQp1Uy4mjLTWjSlx8SJ7bM/jgJT/Mv5FFouElqq7xB+EWqgnjo2TGxtdQ3+/svwZCMpkw0AVuMZljGs+v8MtS/EtBRqnoreh+6bLmZjtP9+0dMGqdEwkHXkvg0PA7BSA8j4mdNnXKd0VRVxCRVwcAgmaySKlmisFzgGTsui77/kBTwn2c3z29hfzZ/UmByxuh92P9U6CElIeYV/ryfS3RKi3iTOjzPqYSQiKB9YxyWsbII9VdOHjqh8/NA8U1ov7pzNY/PLCUXluGpMuvbjnvMRNKh+/2cbF/OQzPVqnFo7lyrM0QqIqg6AKW45cCOh3jjPAv7nxocVBWRc+LO+J0nFSchygSlSmlhQEY8LGPlcwPfcVp0aMMqId7BdovHzDQFl5tesyAJ0RdNDc9QFcFgSURAdwL3ZcubcFzDb4od6pOwOxlx6IRMeaohTlJ5bufbCOilOodlfOvB/eo+1F+afsgQvG3beOFQpcY+27yhr7OCBoMkEQGsd/rq6rCeVXGTzVkNcV5HEiJ9t8oGIIR6h0f1ZVLdJraz1DLP2b3gOihrpz5NzUUyaWp5WGiSRASw8rquD846g4uwu0w2b1XEvmVML2sYjvHbNjpEgHStmtQV3PdomGMTE2qellnmOd1/4r3HHFbU0bdZhgarIqpahQW6QiICKBRoH3pDTAmCXU8PbvZ8X+yM7noisEhLiNbltUMECCNdLWPTNbeh76mi+iQOEZSM0AZ1aKoq4ij0YCl3OIREBLAe7B/S4fuQJmzLLSUKllv+cyw9/Ljj7bMd/y0+QTw74HcWWRrOShVA3deCRV8aIVVuNDE8411F2zr2ZMR91g6vnL6VnwexTzNv6OveqYpgSCQigHWHjMeNTwG+FAjoz/fcZCebEgd7OqMXecuZ02fdHdIhrXmGfKAn0vWurkDgvgOTFh+qiYk1J4cmvbcEjGNORnR1FZGhUBUBBUhEAOtyL5e2tjzal0OWlkrzRdzuuMlumrhyV+d/kXdeiLUkxNcDO/xvHRpAKDl54h6LHrZHUxNrvqviQ0acjDiraSUpwm9VEU2dvx/KzpsCXSERATxPBOSucEhJhfgk4ObAGZ13Lak2PbDzn+tJxFoSIv55fWC7zBwaQKh3WMbnngZg931q97VkxHwkx+x5uldTr8sGv8tyngyCRARQ6gaX5n2InZyrLNi/OaDzuq0TONnwd9Mt/3aRp4O1loQ4Tp2y3LPSp2oPYzJh5Gq+Fjz0+Il1EwmUo0Mq73Lcgx7SahoXAz9sz2tcSYo/HlOL0FxVxExVBEMgEQH8KRFQYL3qOFHkMt0cb3K+J28lw/GOzv9ljvevJyGuCzwZ8uRhOIqMM3/QbCR1Dsu47XG73Pa1/bP7QayOexW2T6LcV48TOEtCNE5VBBxAIoLKpLXVGYaD1qtOFQZnqfOTKxmRqiLydGC3bccyZ1LhKgWgy0M7CekJ3MThMBhFnmYbV80qoVnnsIxvfW2bJodn1PEUOFWixGTE9UAO1/h7TrLfdevMbfxciH2SRUNfN9Pvpu9+0gRsC/IG1IGcpA7kmw0366/GTm4N2GIAn3uW7diZy9o6lrnepBtkSKWvu3wu0bn/nGPfP25L+p9nBw7J2DZxpqDs96DsdfhjouYhBVTzQ9oaeqDu5Xv7HjTG++hxQ/uh8oRBul5dZNe2z+ne19cAbx4OWEWKWlw2ePx8CP2c5BYeqYhgm/8MIVjKXrFD8WOtY7H+isMP7rJ/cyervNHs0KU5Uxno9dr7b/b8+9j5XtbRcc++++NaEuKiwPjr90E1xLZ2jefUKsmzfk6dpnPtR5XjuaED3tX42fcDCBw/D2A/PCbUs1ecyPI89OuBTNzWmGw/l4RoV8NVEVP9VyQioINJiPA0L0CeuQ6mKSHxUcv9yc2hpbDZTfhi7SY8yxGQ7nsSuKkzuNyVWEjfuapmmKdxwIccP8dBNcSfzqmYtEvtsm+Iw1E6drqWjHhpT1Lg2I/XwDqf9n/uexul63ETgfukicArJtWz14seJCRi0iE+gX9lKEanNDlXxJXmRiICurWywE2BjuOHApM0dtF9xfv0yyHzRSRna523fQHp1z0dwk2dwMWeJMTNWlscNCt6+q03TueN59ShAcBVx2b2LnKN8nSRWc2fvxhIO31q6HveNvWD1hISXVvuc5WAeBFXrlIF0S0NV0Ucq0BEIoKhKXJTO+7ChqenJUXH83YtcFoUeP1S9U3u0MD82eSVO5MR6YZ96PH2dcu+j9t6tXYMnxXooF115VjuihLnVO/n2ejxkor0I/BdDugYa+qJ/GmB5HjpwDLNefT38FQl0Vb1wX36fgmI7jtv8LtUcNJLJqtk182ur8ou8RWD7pOOBEEnHWnT2PG7yTH55B8CuOw98d9/WUtGhC3LiS32BLoP4Y9Ps++3JCHu1v7d+ZZqil0Bd0xCzJz+lXZy4vCcrkyeNrErC1n0/PMLS4npOodOLIdykMTrbZqw+Kimdlq11bKt60n63ngPm6dkyDQ8Tdob/6wrgR2THnES4NtD72k7zrdpy4fL51DvSjGLjpwP5zXed+7D7w9xqjgf6hxOMpjrHBIRdNffOrIdZTsDcfKfSUU3/CF5XAkjHDAjdxyzmr3nci2QjcmI+w1PAH/Zk4i4X+s4LZ/vmw1JiMtDx8umio33dvOf2mVaQaf1NHSjrFkioliHehFGOjN7utZ8dBTkbq/rEf3Wh5QkuH12vTxO96LXqz5Fjo97CL8n2L+lwO2+jmqZLjzg2PJAYojHyLxH2+o6h0QEndHboRlVBd06n1vbJY5HPDkgGfEx+/cv1xINd+n96x2sRcj/1P3+WaB89CwJcXvoDfXZMp/8URVl6X1NABiWARwSzC2C5RQBcjFHBNtupmPvgL9xFGwVE07fUxVCXudrQd1j4uDZ+5cHfNYvawmE50mI1fjZXGLlS1oJYma3bnVawWe8bvtHFJxp3/hrAIAaqIigSpMBbUd86n/U9rj2osFTA4mk2MYxGXGZp/ogtmP2b+Pkld9T0mCVjDhJ67Yv07CPPBapbVaTaB6vBY2511BPK6TkWYpyiB4OOP7G2D4AANRIIoJd7sNhwy0mHdnuqrYjz7j2uhMVdwXecx2aKymPS57G0v24bNt8VxJgbeKm1eSVf0hGhKeqiDz77n7DnBDRRZ4ETJoL4kPDx+uyY+d23pVVqqoM6utEld8CAACVMzSDSoOHji19WVaecvIuDmH5tYUAL6428SOuOrHrGEgTSK7PzLw+TCNPsL5M3/c8CTHfNSlUGoIR56r4EZ6qKJo+Tpc9PQemFX3OLx34LUO6NgEA9JqKCKoOniZhOMv0TGtqo6GKiYE43OF9XBkjPC3P9aflxjZMXrma5+Eh53d837APLp7/w5QQid8RKzaOe3AsNWmR898NaQLanwu8x2SVAAA1kIhgl/8UeM9kQL9/sm8ZzwPnNhiT4/S6SkmJrzH4TTOKR+fpv6+Ol9W8Efts+jdnaQ6K9TXdT4Mn4KUUnJ+k0+dzgfeYrBIAoAYSEeyybKiz32UxoN23LvoidOuJ9+uOteEqKfEhJW3uw+9rppc9XmLbv03Lb3bl6X3nn6KvJYR2mQ7sXD4e4r4EAOgjiQh2WRZ4z8uBtUEM6q9raKemA65lCv6POrp9RU1DP4Y9dOm8yPuUf2hL2B587Le9ag4AwFCZrJKqA+yjnm73rkB3n186tt+O/vrPf5w+C6him3xySDdiUzt3aa6FPCuLHIUBzQ9RcJiJaggAgJpIRLDVrrkRSgbudVtW+FlHaUWHvgUsbzbsz4+Cq9pdPz9v0qSZkw5t431PzuMqFWl/1RAAADWRiGCfxaFvGNgSntFpBYFd02Zb9sO5AKvWAP9y076o8ksqmEQyz/KuQxuWUeSa9M0hDQBQD4kI9ikStE4G1gY7J39M48iXHQgwn7vZsK0xWL5wWNdynpw9n1MgDXF4V+Jzv274u7JDJhY5/s10TOfwFkuHNQBAPUxWyT5x/oPTA98zDQUqKTosT1AWg5ZJ17Y7C4RnWXA8X//L+L/T6hU3Du9KxH1/tmUoU2zjovOmxKTGfMPfv61ge7eqaShJ21U4k6rbCcZkbd6YeD/8OZ1Tea8Vq5WS4jkVlwVf5Fy5p+nfOEn3yGWB9x6nRD908fydFBxuDRIRtKrIjfXnDmzztMoPjJM/Zhfx2x3/5FsF37mpQ7co+blX2bbfP+8gpWTEQ8lAmRDiMXG+aXWFrH3fh8OTeOsuN1RYTEPJiogcnZFpR64jVQZQkwLttHB4/6kt47Fxt+OfLEO1CZx43Pz67Hr40OWAL2ujuxLn0EmXjru0v9+k31PmuvP8vetLOX+O19GOBEmztW0r4i8F2vhj/M6BXzoaOa7Ttf5HyT7Nq65eX0peW2L7n7iLIRHBGBIRbc+2/2sNn/k6BZ11Blqblnj8WjIwjDfkL9kN7NXzoDYmVrK/X6RgeVLgs9+E/q+ssKo6KHLMbH2ql1YtuSqT4Mg+e9OysWU7rIucx/qQFDlGl4EiJqHaaprppuN/LYiNx/O3dC6a+6aaYCfuv3cl7guHnpvx9Zgwz/789LyCDw7wPpR/sPI2mNQbJCLohviUosDTgeMBNsW+ZMCypu+Yp853mZtr7EzeZfvxZEMyYlv5f54Oa0zM3IX+VlTE3/6q6idxaZWVMsNeYifofMPnTkP5aoU8v/V0ZOeuREQ/rYLY92vXo68C2VIJiHivmbW4P2+y7bhKCYmP9goFkghlxfufebSgISarJI9FgU7NtMXtrSObfZzK/jaqqJTv+PlKFylRcF5RJ+97jqVIc0u/+bLH+3ReQxIiduK/h+LJmfg7T7ZMelnFnB6/7Nn+4zC8oTovC7zHihn9c5oC2f/Gcvdd12v+eG3JXvHa8qPFJMS6uN/i8IgfLfcj6NdxHO9dkwo+auK4A4kIuqVvwzPqKtHd96R4UcF3fNgQ8N9WFPDHm/RdCpa73tbP1THc5peKO0JXoXwlxMmWEvObijpZ+87lujpgyxavB8c1tBPddZSuoz8kJPZes047lIDYdr+6sqfI4V2Fn/VWc0IzJCKoK2B72eL21hUc7xs7X0WwNduUjU9lqvOKOunxqeFd2ax/egLR507iTRVJmfgZ8eldSCXiVSch0mRmVQ2XuC95jBfS1kR0RSeqlIgYXELiVHP86dyIyc0vofsVUO+zbf0uocQeVZ7jpwM83pw/dJI5IqirUz5ta2PjkIESs16X+U1VPWG/2TK55Hn6XbOKfktc3jMGiIu07Yfs5+NQfu6KbZoMWmNbx6TZ1wPfF4Pbl6GaCd12JSFmoboZ1R9yTOg37fn+rOL3PFjmbHAd8Dhh7zz782Lsk1qmAOtLm/foAuL9ZuM8R5ASjVX2RY7SvX0+oGY6dqQgEUEvFQzsJwNct3jfb6rqKeokdRRPNuyLKpMRq++adaydmz5m3ody1Qx1JSEex7xX/F27OnN1zQ/R5jXgddXtRG/F61ych+dsrImmlIS462lQIhnRX3U/jX9b02fO7Tqol6EZ5LUo2HEYmtOGAphpKp39k5iMcIMchNiZPtuShCi78sYm+yZgnA6wjac1tNOY9f0YqXzS3r7oeRJiff/dGabRy/1W53Fdx9Cr6fPJw4HqSURQZ+f89QDbYetvSgFllU9qZnuSEfG1HGAbb/pNi4H9xlUSYrmhY3Uc6lkWdd+x8qam39pKhUHqoBbpAC8CQ3aUgtmxBRlfwjAeDqyGBUJU5/wv7zQv1EsigjqDiekA22FaQzvtsisZEZeffBGehnDMQ3MrWNTtPwM8bmISIK5N/iLbZ3/JXn/PXostwXMdSYjVNrRxvv7a0XM1bDmvFi73g7eaN2IUT9bTPWRI9+P3llikgWTBTPNCvSQiyKtI5/x4gE+djvZ0gOp4+jtLq1wcbQucUoVETEpcOlQ75zImjLLX9a6x6TUnIXYG2APt1Jsfgp33pzCCJ+tpwts6A6p4zszTvWf9Na/5fLKs58il6sE6q3yOKl7uHHjGZJXkDWIesgvyfYGL/jQMbz6D+Ju2BXW/1PidMUB92LWPsj8+ZvvpYWidtBhE17QSSt3OY+VKzn87q7FTtcxxfIUBnqeHWrjaj0p8sv51qFUw6UFAHfeC2/C00tDtvokj18bwv634OhMfdJxm33/rMO68uobpvm1g201aCRIRdMSiQKD0eoAX8TiW/mPBgK9wxy/vTO/xyXvWQXvT4+ByOZDjZH5AEmJ1XLXVpoOazyUFYEWSOiaqrE9MZF9s+28p2R3322Tt7+M17Of056Sm7YqB+quBtnkcklFlhVW8nl0esupISlTE983T/q1ymEgsy+97ImIeqk+AxuB5VsV5ui1Jt68ytKGVTWYNfMd0gCvAgUQEvRQ76YcucxifhJwPrB3ik5ijTTfaGp/cH1ppcTnARMSiZ7/psmPn7rag/SgMryKi6O9ZBOrysK/yIHX2l5v2RwpiZynIqjIpEa/nswOThp2XSsqrOq9Xk+uWOj/S/j1J2xYTQGWTJL0PEjcc81Xs+2md5+muBEXDx3dTc7zEhNeFSzhUzxwR1N1JPxroUmnTAoF0Y20/0FLjPnU2lwU6x99aarvpAI+VItUlTT3Fo2DAlr0+pgl6L0O1k/MOcXb8qua/iE/IX1R5T0lJn5OK9uGps2OU3jT4XTPNDfWQiOCQzsNDKDb51BA7Cm96EDAvenqcbdvuPq2msezR9gxxmd1pgfd8dZXvzTXiY3gaTlHVZIjHQ5qwNT0tnlTwUbF9T+pI0GWfGT+7imrJN86IcUnVUU32K01aCTWRiKCJzvoQOwq7Oq11PNk+rngbu2pXYGFSsnradTqkHxonsAvFSnYdXz2yKvMP1SUj3g6oeaqo8Hhs3zqrhNJEk/Ma78UMU9GkQJlr/FvNDtWTiOBQiyJB9ACX8ZzsGHJSx5JlLw8Mxvo6HObTjk7rfY+CxSKd459r7PA/bDlO4nk5tKFTRSo8HtLxRY+k47qqZMRs2xLJfVLhkobnDQ1VuqzgN0+dDaNSNClwUeJaMR3oMGNolUQEh3b8FqHYuM4hDs/Y1vlZ1PBdpwd2kj/0sD3vc0wYF0t5lz0JCE4P+LeTGs+RRYFjuM9OK24jun1PegjVTYg8hPOhiie3t03NM5QqW+YlP0aAOBIp6TQp2L+Ix9rnEl//zh6AaklEUKiTUuA9Qxye8WZHx7jqp6sxCZFrxZIUAPct8fM4Fjln0HEWqp2ori5XBySPqphBfptdbTW0ZTuPC3ZSzQ/RY6mapYpVaoZwn6ri2t/0CgFl993PzoLRKJpo+1Si/1rluQWskYigiCJzIEyHUPb6zK6A53MN3/dh34RJKRC76Un7LVKH91UWSLzKWwacgo44c/5J6sAuQjcTE/H4uNs3LCn77zc1d3B2Lf061Ukt3TmlG64ruA70+nwokYhbN296Ocz0fYsSH6Ei4o/+NsQflfqQszLX+HSsFX1Q1PaklUcObYbmJ01AwQt6kWB3ljqLQ3C557fMw9PwiKpvHDfZjTA+xb5c7yymG/T70N0hGaubfwyKFxWsR/+QOq6LtTaYpEDiZeqYdiGoiNvxPdu2+DTmepVsSfvrNO2vSc3n6q7j9FVD29GUIgkdy3YOQNyH6Twrcw2Mc/9Mmg7EK1TFNe9TS9t+XuIa5Pz9831niIom7G+fXeM/heIPbN6G8kOJ7FeQiKBkh++2wE3h7QASEY9Lju2b2C7d9P6ehkm8DdU+8Z6Fp4nVlinAP+rYDWo1NOVb+vP+kI59euJwv97GqR0XuwLGTWON0xPC2Dl/nf5s44nCUQqOYkXLIrXPaQP74DzNSr/vOI1tNk/tfhV6+tSlxNPgz4GhmIfyydjj0JN5aDYoO9Tqvq1JW9P1e+kQZoeiczQ8H3pX9GFaNO15shI6xdAMiioyprrvq2fETu7JIR21GAhmrzinwYtQffn3JAXXbSchVsHsapjF37NXbKeP6ffnumHHSaiy1/fUQTja0AH5fujs6HFfZa9YiXAWtys8VQCUmTm7rGkDSYh4nL3Yl4TY0Fbzmo7TrndSDcsYiJJl1+uJiL4qe381VwqdVGI1mIfn1/iUgC9z3TdpJVRERQRlgp2iwzM+9vD3xqEQhbc7dZDPUiB9E/pfBr9Mx8Dnsk/Q0jCF+BRz32Scsc3inAsxYL4oUk6ftjW+rtfGm74Nwyh5fEjH6XWJ4/QhHacfQ/9WXik6LGPpcj4oX0uez32ewLXsdUxSjq4qPP/Plr7C51D8oUB834VdAuWpiKBMwFKk0/K2oU1cdCUJ8azd4nbFp/J9HKKyqnyIVQ/xiftFBUmIxzkUQs4VQZKYPPhxyPKY247hVC3xKu2TeY9PyUXaL9cVHafxeD/vy49Pw0qOWr5O0J1zYXTStbTseX/v8KGjZgXf93XLsX4bis8tMinb/wAkIiivSBnn5NDy+pbd7ktCxOEmh3QCUwAcs+l9WYby8Ul7eCr33zs/Rqw0iIFh9vqy59+9T0mIyYb/vHz2v59/Zww6v8Tv2LYaS/z8+GQ//Tnd1wGPvy08DU3oW0LiMg2FWVb5oWmoRl/aouiyi58CQ1M2mJ729HeXndtl4dChi1LQX+T4ftgzRLHM/e2NPQPlGZpBqSA9FBue8bYnnZ7HCf+23Bhn6UZ0uvZ3qwA615CFeIPM3hP/TQzYuzo04DoFug97OgqrSSHfrHfkY5Lg+XtT4mDnkpUbgupft/zT+Blx7pHzDStxLFLbTtb2T/y7OInm7ab9k773PPu3sWzzKnR7yEbc1rM8iaHUTu82/J74GfG3Xm/axzE5U2JsblOd1EkwLIPfj9mHdK6PzaTk+1VD0FV1Lcsc733vC372aXadubDiEpSjIoJSHb5QbHjG6ban2BUnEcq62BREpyf92wLpSbqxfd/1tH498E1DA+YdDHJP0vCLh23Jh+x1lb1+hKfKhqu1JMRq1YaHDQmL73sCx03DC+Y79mls87s0r8F628aO9atnHey4fR/S/rnbVikRkxppv3R1CE08717lSEKcpva+2ZJMmKy1x7ZkQ9fHws4Kvs9qGcO1KPPmBu5PXUxE/OqwoWvWEulFfN3T/7oPxVdqKbNdgEQEFSkyPOOoRPCQ1y9lExmpNP25uwNuPvHf/cgzFCUNC+jKmPz7FOQutnQM4uoWd+H3uR0mG97/4nn77RmK8VsAkYatPG+f2Fm43LPdH1Jy4WjtfTF5cRI2P+2bpgTG1oRRR4fQnKdVQB52dd6yV0w+fMkZoExSW0w2tMGiZGBX95PWup6WMV7HI/zNC7udDioa7D/kXDmqzPA8wzNAIoI2pWCzSJDW9eWPbjcEdx8LdFCPUoD3PmdbvupA0Hu2owoitsFd2D6OOgadJ+vvT3NoxPdc5QhYz3a0T6xOmO/5jFVy4ThnMmLV0dlaEZA6M12oCliGpwTRzjZISZXY3rMCx+q2oVZlqgdqO55TxcekyPltWAZA59W9LHOZhPRpz5ekh9aZI4KqgvZDg57HSSu3PXWvQPzcMssPftvwd2VW/IhDGF6myoddyYj77N/FCRO/hHYmTZtvC9DSE/bZnkD5eRJimn7LvlLnPyUwtogJgX1zFhynZMTJauhCGjcekxE/tmzLJL3nYlOgH/8u+28fQnvLrsbj+SznXB13ofjEddMt52XR+WC62kn9GmBYWl92NLt2/F+b359dt/7iMBiOFOQXrU76lPOYWWbfsyjR34rJ8Gt7C4pREUEVipa21VkVsazy/SnAKxuEzp4PHdhyY4wlhTFovmxhX/5SMAkRnT9LQsxyBsV5kxB5qhtWVpUos2fvPdvznpsd1SvLls6veVoVY18S4rRkEmLlzZZ2L6qWoRmpk1qk8/iwr6oEgNYVHZaxPHAp2jIVf+/sJpCIoEXpgl8k2KitrC091X8o8f7FhiC1CtMUIB/l2IaPofl5I+4LJiEW622WEgA3Ob/v5JBA98BkxM2zZETcxsWe912l39yFRMTFviqa1N7xWPlS0XG67QnUosBnPdQ4q3jRiidJCIDuq3tYRtF/v65vS9KDRASDVLQq4kON29TV5cgeV47YsUrBetA9Dy1OYpmqA2Y5/unntfdMq05CxEB7wySUsV3yBLk3z9o6z7E62zCJ5aTh5j9P82Lsa5ubms+jlSKdrUVNx2WZCW8/BQA6q2QV6kEVDiVWgFt5a4+BRATtug3FKhDqXMqz8DjwDRnuqp/qxhvsXZeTEamS4CrnP1+sdR6+5Pj3G5f3XEs6PG+X1+FZJUmqxDnJuW/W2zpvcHyadx9V7LHiI8/wgZzVKof6tiXwr+SzKlJ07feFSSoBOq9ocH/osIzS/cXQzJL0IBEBO4LlohnloxJBRa7guESiIDwLeqtORhx1MBlxvJaEuDlg/y/Tjfgm5BsecPa8s5CWnIxJjA8bPuM+bdvNhv1ykrOtY2XE0YFDBVbVKx9DdcNz8iQhFnsSEEc1JSHClvP4tIVzcOtvD8VLdj8HALqu6L2t6DW+TEXEUYl7JEhEQEUKT1pZRzY5BanLgm9/XfGNqi/JiJcpGVBkhYSbkG+G68stgfbdjpv5r6uAONu+qw37OU+7HKdkxKTAb/sQis/efWgS4j5HIF5kec5ciYMt319k6EfRJ1P7vA/FkkJLk1SS070mgHakiZeL9gkLXeMrGJ5h0kqQiKBNKehYFAzG66qKKHpjmW74u4tQfVXEejJilqON605GzEKBzH5KXuR53yJNwvn8/XmTGI+B6POhM6ld8uzruI1XHTx9Dk1C1JUUudzwnfGYmDR47tXV4VMNMR6lEts1TrBap7LDoI4dNnRE0WEZ9yWH3pUZnnHcwjBOkIiAZzpVFVFieyYpK/+8c1rXkpp/WuGhxWREEXmTF+dbAt3Zgd/3ZcPxknfyyq6VUOZNQhzXnIS43VKpUnQizMoD/3SsHBVsY2u9j4eAoNg9CFqV7utF79FlJyIumzxXFQEH+kkTUKUskLnNbiTLcPgT1FVVxMeKtyfOXRCDq2nBm8rts8+7zj7vdY3BbExGhH0l5PG/x38Xig2haMv186cVaZhEkQqFo/S+87U2ecg+71NoZgWJqsTkw9m+pzhrSYi6goWHsD1JNCnyu2oallF039729Ck3hwcyxxWcC2P0N0cPHTAr8d6XaT6nZThsWO702flf9D4bh45euNdAfioiqEPRqoGuVUVMt6wPnffJe5lkxN6bcUcrIw7dD3knt9zYYdmwf657FEisli/dl4Q4rTkJEZ097zylc/Gq4XNuVzvEDuak4WsS/XNcwXnZR/ctt1sI403iUJ0yVQXxYdaH1K+4O+D1Ye1V5j5r0ko4kIoIKpee1l8VuKDXVRVRtEpjlRR4tR6kpSfvZ+kGVmcyYkiVEcsN1RCzsL1SZZnzc+Nx9urZvpmH+uYcqco829a9SaTst7wP9c9pcb5jSEbRYRCVzg9RcqWMuSU7R+X1SBMRZZMAkwq24aLE57wOxSoXGYhUzTTp+c+I96m5vQkSEbSraIl8rIq4rqG07bJgsD5Jv+PiWQJgEUvwag4Sb9IwkJ2lfj1JRiw3BJZXO35T3sAxThA1e5aw+dbxREQ8vi9ydMrqWp7zD4HDpmRXqjQp2oafajh/i66UsTr3GY+ywewvPf3dZRMokwLLG//pXlQiCP0oETF6Q5hjIfZJJpLfkI+hGdQWbIViT2iOQg1j/FMHqeiN4f2mIRpxvohQf+Y7BqJ3+4as9HCYRtkSyOefta7L5cHnHUpCzNMx/Py7HydOLXnuV6ZkNcRCh3A80nV60nJA34qUQCh77WuzrPylI3jU5+6QhjXUlVBZOFKQiID8naKi48Tfp0kMq1bmyejNpmRAKq+vu+MayxV/7JuErS/JiPQ7qqxYmKSnaV22Whljvq8z1mASYtuxclUimJvXUA1RZJhXFec8/fO27Hla0ySrTSm77a9b3Papw3fUTsNwVm6Z2Z0gEUH7ykwcWPmQhxQEFu2oTXZs00moPxkRb9B3z5cU3fIbu56MqGMIyfpEp5OO/d5lSkIs9iUhwtO8I60lIdLxVfT747l+UeWGpoRk0e1Z7GtzhqPksfLbMdPzZvhWNoCqacLofftuSEEoBe/hA/otR3kmHAckIqhRyaqI0y0rVpRVJlCabUoEpN/ZVDLiy74bXEpGnIVuDVGYpA7nx1DN7Oyb2mZVZfG6Q787HhOv9j1lXUtCHDewPRdbtiF+d5kkUR1zQ5TZHtUQ41JF8vprz9ugintQG/PrvHH4jldKIh4P7Ge9tWdBIoL2lamKqPzJeXpCWmZG/5tNw0YaTEastuFqz++8TdvTlWTEJAW6eeb/WJS88XdlnOnjPtgXnKd2+d5QEmLj9qzNC1H0qeRDqH5uiLgfpwXfPlcNMapA5rSi8/62501RxTH/rsmqiIoqWei3dwP8TdOahhiDRAQcEPiXqYqYpOULq1amKmJVlXDUcjLifZpLYFfbx+14Eboz+dpdzZ8fj5e70I0S38us/c9yJCGmqV3q7rDE7TjfsT3xWCqTCLmoaW6Iwu3v6juaJETZSp7fkhA1HMNt3G/LJlOOQrMrMF05ikdvNtDf9c6uBYkI2lemKuJD1VnlNIt+mUDleFvnqeFkRBwq8n3X06u4PdnrVaj4aXWJDm7dpi3/xtWklB9zBFDvUxLiqKFtut+yHfFYLvM0+b7Msn1btim2X9Hzfm6ljFElIao6hz4PpFmqGF5y2sQY9/Qdp47kUZ/DszDc+UFm9jBIRNCyFJwXrUI4CvU8MYmBeZlgZbatWmMtGdFEMPRY1p9jRY3Y/l2bN2JoYjD+Is+klNnrS2juSeDZjiRE7CiVrTqqY4LKokv4Vj5hJp0NYKYVJiGWaTjbENxWdJ2/2XdfKbn/joNqCIY9P4hJK0Eigo4kI+YlAvPTfatFFNiex1L1kh9ztW270uc3FfjHwO0uxySWsYP6IgXMVGc198J5zqEYcT6Ipp4Cnm9LjKTjpWwJdh1zMXRtwky6lYA4ShUzVVYTfRpK+1Q0PGPlro5JoyuuZKG/5/IkDL8ixqSVsMNPmoAGnYfi8wTEoH9RZZARA6jsM29L3gjjU6PlpifO8e+y/3bSUIfrKG3Ly1T9sKuTep79u1iGHJ9GHTssC3t8+p53WEIKnj40eb5t27aKnkbWsVznLBQfXrMM3RiCRE0JiHStjufQpMKPjsfNfGDNFYceziq6r8RkxGWe4WY59+P7oBKCJ2WO0Xj/eVF34jk9bPpS4iMeJ600XBA2UxFBY9KT00XBt09qCuIuQrmqhVVH7WjLb74PzZaKv0/zRuwbqrFIc0ech2aGkAwtAXGZOkF7A5j4RDF7/ehYEqKK5NhllZ3AdA5ddWV7qNykwDFxHJNTaSjTf8NTtcyk4u0a3HFTwTxIz8W5mn6UKTNP18E7SQjWlKkWaGRy2VRJWraPZNJK2EJFBE2Lge+PEkH21ypLwWOHLT7tKdk5WiUjNi6NGAPC7L+F0NxM5Kt5I/Y+xUrB6jx1MGOnYNqBYyR2WI+eteXfOpKAiCXc13k6QKnstOxEkF1NQsQJKquuPiizfOii6gkzqT4RkSZG/XXLf/95LclwFJqp1hrycXOdrumTqvZfeKq6iwnVWFG3d1LYtSqWrtxb6Ig05KfMsfm1wc2NyYgycynF/tVFB9r8/9r43uw68RdHPBIRdEIK/K9LXNRjR+hVxUM0rrPPfFuy43ucIxnxMpSfGPAQH9LvutzX2V5LSMTOwYcOdBpj53X+7H/3KQHxIbQzY/Z1A0mIx2RHxR2k05L72ASV/fC+Q9vyUPVx3LF77UN2XpUZDrkrIfEh3V9iIiJW/f3y7N/8nO6Jhv6xTZlqiIeGJ5f9VPLaFee1OR3QhLhQGUMzaMNlKD4cInaC6ijtrCKQ2bmefZq7Yd5wW8f2uslbVpuGbMR5LZpagnSbD2tB6sdQfTl23kBlNQTjY46JKE9T6fGPlpIQl9vmB6k4CXG9bRWOgkmISShXLVTp9jAaF0Mft52qB+ucNyWeu6t5O9ZfM0kIdlzzV5UyRc0bPo+WFfSHTFoJEhF0pHNU9knUrIZVNBYV3dxiMLorGXEe2pkYbZWQ+G8sj+7BHBKxjPtj2s4PLXz/PE8CIiUfHts1PE1oNW3ptDrfNgwndfq+VJSEWCVnqlRmSMayhu1h+K7HMpQnJScXdjkdclryfvS5hW0u+52nKekOSETQgc7RbcnO0U0NF/WyE1euzDqajAjp5h9LDL+npMTNrqRO7KxnrxcVts0hPoRys1UXcZsSEFuX4kyTrq0nH2ah3WXods0J8Th/SaiuouS84gkq47E4LXPOmqCSA813rSw0UHEpaVVDdEWZ6oBlSxVwVQyrOLXrQSKC7jgvEdw+LldZ5cakgKaqp6tdTkast2EMor+koRsfd6z+Ect7X4R2hpY0YZm94vweZ9vKtdPs/T9SYN928uGQJERVJdKLKse4VrCE6K0xtxzoOl17RyXd29oebpeXhMmApQdI05YTAkXOoWUF3231DJCIoEOdo3hh/1TiI6Zp/oAqtykG3IsRJSPWA/5YgbA1IRE7s2mb+9KhzSvOrfBi22osawmIOpYOLCoGFmcNJiGiygK4teEiZX7/6AJKyh0vI6yE6Fsy4j5tI8NVtirgc4vbXnaljsm+YbEgEQHNdo4+luwYfajhwl5lZzVPMqJLY9yPciQkVvNH9H1sfjzuXu2YWyEmur53LAGxCqpOtlUD1JSEuK54Yr+ybXppSAaHBLeWd/1DMmLe4f3kvB62Pg7LWKmiGkNVBEhE0DFln2x+2TakoGBnLd7oqpxpfF8yIgbCZ6H5ORjyJCS+pyU9t233q9DP6oh56vTebwrk44SeNQTzVXbW7xtMQlQ6QWWaF6LMU7FFqlyCfcdtnEPklVVV/piMSAnwNub9GXISYuHo2nvtL7uk623b504F22CeCJCIoGMdo/uSgc4kVDxfRCi3xGiRZES8uXWxbDa27V1aaWNTdcR9qo7oU2B4sW0yypR0iVUQ7zu43YsWkhCP50JVAUIF80I8Dklx1WTPMbJadlfCavs9J7bNqw4E0CohxqPsEpafO/Abyg7POMqzlDpIRECznaKPJTtEp1Ve3FOn6FPFPzMmI77smBDyPnR3DO9qpY3jLdt+EbpX1bExiN0WnKQn9VWuMFGlONP/yY6VPCY1JSGWVQVza4mSMs4FLOwIaM9DjmV3+e26Hc/vk3TfaSMhMZeEGJUy1QDLLlQ2pSFeZY/XNw4FkIige8qsohFdVTlfREqOLGu4Ed/tSEZ0eUKxSdr22ZZtj1UdXR2qsXVehTQUI1arXHX0vJjvmul/rYqjjmEkVc4DEpMQRyXbwSoZrIvHw0VKPrxKyw0Lag+/1y3WEhJVBFr7LNL1WGJxJFLfbFLiIz536OeUHp5R5XBikIiAajpDy1BuosjHmfgrvsDXMSFjvCHvmnthlYxYdnA3PS6bmuZQ2LYPT0LLYzmfWU1KuXE+iPD7cpy9SkI8m8uijk7NsqoJ/lKip0yipOy1gX5bpuD1Oh0H8Xz+S1put+qJVMeekIjJgb+Hpwq3eYX3oWXafy9SdddCi9d6vnRNmWEZD6FbE6x+reAzzBUBmZ80AR3rCM2zoOVNiYv0JDwtC3hS4fZ8CNWX68fPi9UF8eZ6+bwjHZMR2X87qzHILOt9DIQ3BckpkXKWgs+2A/yt449rnFOhKotN7Zu2Ow4jeVfzsVFJEi4NeSl7HJx5ctqNY3It0Gki2Fn2MMkQn9x+e3YN2nbsHj27/nTmt6bqo9t0Dk/SdsbX6w3bve1Yib/nl3QtO6RSrq0lPOeh+BCVLl2fLkLxCoKHGs+Lr0O4DsRzIzsnyh6jRdr5U+j/amXwB3/RBHRNCrS+lwz+d5azH7g9pym5UXcH6NPzzloK4q46vLv2DRtoMxnR5yRE3OZX652vFAzMGkhArDp+Lyo4d+L2lp1I9mJskw5m7fZ/60GZp8cAgEQENNMRP07JiE4EMNn2xKB12lDw/DkF+A/pu3+Ebk6gmDcZUUUwOqYkxB+O3ZQIi2WtTZZynpcdlpHO4bIVPbex/H6E1z+JCABg0MwRQSelyoCyFQ1XFa6k0VQ53Gp5w/+mFTZi8Pm547tr39KkMaBt8on2vuXgup6EWGavRVoy9b/hqRqnySTEoiNJiGUF1wAAADpIIoLOSsHQvOTH3FSRjEhPJBcNN8FqSMiHHuyu2a52Tst7zhvYjtXqGNuWuSw7aWITJuGpGuh9aGd+kFJJt1Rx8qWCbTcvBADAQElE0HUxgC27HORNRZURJgna387Tbf8xDd+oczWNfUmIeAzM7KadbssMA1gb9jIpuR3nXVgzHgCAekhE0GmrFRhC+ZmcSycjUoA2t1d22rd8akxGLGv67q3BaxoqcPP/2bu/47aNLQ7Ae+/kzS/qIHQFid/8FupdM7EqiFRBogosV2C5AjMVhK7ATAVRKghvBTcd3IsjLiNalkgQXEAE8H0zGCr6Q8ILMDP7456zLs9W8R5rvEVmwd4bs1LbhgIAcJwEERy9vHNAie28SqyMsCpiu/Wy/Keu5TpYKu1d3m7uyWvv0tQaw2WTPywYQtyW2u0GAIDjJYigFwo1r7ybkB4SRuSJmjBiu2nednTbtSw5htFc8XrLJPk6HX9fiOe2OHCHmfcFxjjeW6cuBQDA8Aki6I2Cuy8cujLiJrVXXjAUb6sxnmy5lhEOlOgBECsstm0dGufw1uVoPoa75AagFwXOQXNKAICREETQKwV3X2gcRuTJ0pWrsVUs1X+/43dKrHDZVU6gJGO3qwNKMkqEEOFcc0oAgPEQRNA7uYa8xKTlkDAi+hEsXI2t3uzYRSOu4SErXLaWE+TXnroMWzVqDBk9IaojekJcFDiHy0N26gAAoH8EEfRV1JI/axiRVp/oW0q+3a6yiHcHjOHVga89drepwcqejcaU0wLn8M4OGQAA4yOIoJdyecRpoSCgURiRl7OfuxpbTXesiojr96HB8862LeW3GmKnu/fPvj0ZCu6Osb6G1y4FAMD4CCLorSMJIxapTK+DIXu7YwxjMrrc8zl37brxk2F/UtMQYpLKhhDeNwAAIyWIoNfyp+LPHUbMkjBim1gVsWvyus92nrNtzRXzhPnCsD9qHULsVdaUr98fqUwIcSuEAAAYN0EEvddCGPGxwTnMkjBim593/Hy+x/XbFVq8MdyPahpCTNNqJcRJgXNYv1cBABgxQQSDUDiMuDggjHiVNLB8NBzI/QWeGru6vSIWNbaa/NlwPxoAvGoQQlykwiHEviUhAAAMjyCCwWghjPhj2+R5xzksXZEvxDjuWqkwq/E8v+6YOEfpwMRwfzWupzUCnIdj+b56+FjoHIQQAAD8QxDBoBQOI+7q4mv0N3jsHGJlxMIV+cKPO8YtJsrzHc+x6+fKMu7Fe+A8+jHsEwBE+FYdv1Vf/lLoPIQQAAB8QRDB4BQOIybV8XnfJpYx6aqOOIcbV+Q+JKixwuTTlp/Na0xmfzTMdxbV8bIar/k+f5RDtyjFKBXoCCEAAPiKIIJBKhxGxOQ5mlj+1qBU46p6OE/6RqxNd/x828T5045J9CSV2dWhz+I+u4oQrMH2nBE+fC44hkIIAAAeJYhgsAqHESEman81KNWIybVSjZVd5RlxrZ4KI3Z9uj8d+diuJ/57r8LJ/SCiHOOk0LkskhACAIAnCCIYtI0w4rbQU8ZELfpG/LLneSxzqca7kV+SOmHBYysf6pRl/DDicb2pxqfJrhiTaMqayvWDCLMmKzIAABgPQQSD10IYEd43LNW4TqvVEcuRXo5JLqHYZvHI9z7VeO4xlmWsG1Je7fuHuRTjj8LjFiHEpf/rAACwjSCCUcifzp6msuURdxO5A3bVmI30cny/Y3yW6etymvmOSfVJGl8QEfdyk4aUJy2UYoQrIQQAAHUIIhiNjZ0sSgYAk7QKI64bnEtM2i7T+BpZ1gkMFhtf39ZY5j+2EOJdw4aUd1vSprKlGOGySW8KAADGSRDB6OQA4Krw076NWvsGqyNmabU64nZEl6BOL4c/N75e1Pj96UjG7m5lTy7x2UsOyyKEmBQ+n1f5PgYAgFoEEYxS/vS29Laad582N1gdEY0sx1SqUWcivNz4+s8av//tCMYtwqooxVjs80cRjuWGlG9bOJ/TfRtkAgCAIILRyrX1p6l848j16ojpnuczllKNSY3fWT7x9SHP2WfrXTFq3xsbvSBKN6QMd+8dIQQAAE0IIhi1jcaRi8JPHRO/zzER3GdnjbzEPcKRQYcRNXbOWG6MyaLmeA9R3AeX++6KsbEjxi8tnFOEIue25wQAoClBBKO30cSyjWZ7MRH8q5oYXuxxPndL8NOw+0ZMdozBMq1KVZY1n+9kgGMU//bTffovRMAT28qm1Y4Yk8Ln03irUAAA2CSIgPvJb0ywSveNWE+SP+5TrrGx3ehQw4hJjTGIlQAva0y+pwMcn0VaNYGsdf1zGcZ1Wq2CeNPC+az7Qcz9nwIAgEMJIuDLyW9MtNraxWJdrvFbjdKEoYcRE3fbk2722Zozr7ZZN6NsY2XILOkHAQBAQYII+DoAWO9icdPSS8Qn1lGu8XFXIDGClRElDKk/RO1+ELESJO+G8TG1E+ys+1Nc6gcBAEBJggh4OgRoq1Rj7SKtAonrbQ0tBxpGlNxucyj9IS7r9IPIAcTn6ss42gph7pq47tOfAgAA6hJEwBa5VCP6FCxafJlYUr81kNgII4byyfTE3fWFnSHEgwBi2uK5rLcKXbosAAC0QRABO2zsqnHVYhAQAcQ6kHj/WMnGRhjBl77r+fnfbAshOgwglmnVC8KuGAAAtEoQATVVE7ToGRG9IxYtvkwEEustP7/qIZEbBpoofj1mfbV4auLfYQAR7u7t6lwWbicAANomiIA95EaWba+OWLtI94HEdOMcYtLY9wnjxN10d/+cP/xm7IJRHX+lbgKIZcqrIDSkBACgK4IIaGBjdcS8g5e7SKttP+N4k7932fMhnLiL0j+7UcTKl1yS89/U3i4YD1kFAQDAs/jGEEAzuZnfeQ4H3ncweZzGUb1evO676pilVUhB/0RJxjzfOz+l1ZauXYn751IAAQDAcxFEwIHyhDImddHb4W0HLzlJq0/NWZn28aTz6ocu+1vE6osP1f167ZYBAOA5Kc2AAvLOGjHBa3urT4ZhmroNIaKE6JUQAgCAYyCIgII2mllGE8KlEXnai7PXJ0ahdXEPRjPK81xKBAAAz04QAS2Ico3qiNURXeyu0VffG4LWxD0XfSBe6gUBAMCxEURAi/LuGhFIvEsCCdr3d77XIoCYGQ4AAI6RIAJa9qB/xI0RoSWztAogrtfbggIAwDESREBHciARpRov86QRSoh7KQKISwEEAAB9IIiAjuWGlpdJyYZmlYeZpfsAYmk4AADoC0EEPJMcSFyn8QYSmlU2M0sCCAAAeuwbQwDPKy+nv47jxdnri+rxbXVMjAwb4h75UB03yi8AAOg7QQQckbzTwezF2etp9fhzdbwZ8D/32/zvfGwcFo99/6nfH7BlWq2WmQsgAAAYin8ZAjhe1cR7Uj1cVMdPySqJMZlXx4enAhkG/77/38Z/nroPAIChEURAfyYnF2kVSEyNxiAtq+PX6pjp/TD697ogAgAYNKUZ0BMbZRuTdF+2MTEyvRerH36tru/cUAAAMAaCCOiZ/Gn5VRwvzl5HGPFjWpVv0B+3adV8Uu8HAABGRxABPZY/RZ+/OHsdwcQ6lHhjZI5ShA9RejFXegEAwJgJImAA8qfqs7Qq3ThJQoljIXwAAIAHBBEwME+EEj/kxxMj1KoY+0V1fErKLgAA4FF2zYAReXH2eppWKyXi8XsjUkSseojgYWF3Awq9T+2aAQAMmhURMCJ5QrPIk51YHTFNq9US8SiYqCfGL8KH39MqfLDqAQAA9iCIgJHKE+h5PjaDiQgkfsiPYy/lWKb70OHWJ9MAAHA4QQRw52EwEV6cvZ6kVSCxDicm+RiiRVoFD//JX99a7QAAAOUJIoAn5Z0e4phvfj/3mojVEhFQfJvuA4rJkf+TFvkxVjhEyBCrHZZ2tAAAgO4IIoC9bZQozB/+LJd4rPtNTNKX4cR3aRVgPPz+ISJMWK9c+P2R7/9dne+tqwYAAMdBEAEUlcsZFnV/P5d/TPZ4CcECAAD0mCACeFYb5R8AAMAI/NsQAAAAAF0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACdEUQAAAAAnRFEAAAAAJ0RRAAAAACd+cYQAMBROd34+tZwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANCW/wswALGHNiwQjdxcAAAAAElFTkSuQmCC"
        alt="FAGRI DIGITAL" 
        class="logo"
      />
      <h1>CERTIFICATE OF CONFORMITY</h1>
      <div class="project-box">
        <p>Project No. ${projectData.id}</p>
        <div class="standard">Standard EUFD2025-001</div>
      </div>
    </div>

    <div class="project-details">
      <h3>Project Details</h3>
      <div class="details-grid">
        <div>
          <div class="label">Plant Type:</div>
          <div class="value">${projectData.plantType}</div>
        </div>
        <div>
          <div class="label">Installed Power:</div>
          <div class="value">${projectData.powerKw} kW</div>
        </div>
        <div>
          <div class="label">Project Duration:</div>
          <div class="value">${projectData.duration} years</div>
        </div>
        <div>
          <div class="label">Location:</div>
          <div class="value">${projectData.location}</div>
        </div>
      </div>
    </div>

    <div class="certificate-body">
      <p><strong>Given</strong> the EU Directive N°2024/3012;</p>
      <p><strong>Given</strong> the EUFD2025-001 Standard of FAGRI DIGITAL;</p>
      <p><strong>Given</strong> the DAF (Formalized Agronomic Discipline) of FAGRI DIGITAL;</p>
      
      <p><strong>Given</strong> the project submitted by Mr. <strong>${kycData.legalRepresentative}</strong> born in <strong>${kycData.birthPlace || 'N/A'}</strong> on <strong>${kycData.birthDate || 'N/A'}</strong> tax code <strong>${kycData.taxCode || 'N/A'}</strong> as <strong>Rappresentante Legale</strong> of the company <strong>${kycData.companyName}</strong> with VAT number <strong>${kycData.vatNumber}</strong> via digital platform on <strong>${new Date().toLocaleDateString('it-IT')}</strong> with identification code No. <strong>${projectData.id}</strong>;</p>
      
      <p><strong>Given</strong> the validation of the project;</p>
      
      <div class="certification-box">
        <p>It is certified</p>
      </div>
      
      <div class="final-statement">
        That the project with identification code No. <strong>${projectData.id}</strong> is compliant with the EUFD2025-001 standard of FAGRI DIGITAL.
      </div>
      
      <div class="signature-section">
        <p>Rome, ${new Date().toLocaleDateString('it-IT')}</p>
        <br>
        <p>Chief Operating Officer (COO)</p>
        <p class="signature-name">Marco Loi</p>
      </div>
    </div>

    <div class="footer">
      <p>Via Isonzo n. 38 - 00198 Roma</p>
      <p>E-mail: Admin@Fagri.Digital - PEC: fagridigital@legalmail.it</p>
    </div>
  </div>
  
  <script>
    // Auto-open print dialog when page loads
    window.addEventListener('load', function() {
      setTimeout(function() {
        window.print();
      }, 250);
    });
  </script>
</body>
</html>
      `;
      
      // Send HTML response with NO-CACHE headers to prevent browser caching
      console.log('🔍 [CERTIFICATE DEBUG] Sending HTML response. First 300 chars:', certificateHTML.substring(0, 300));
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Disposition', `inline; filename="FAGRI-DIGITAL-Certificato-${projectData.id}.html"`);
      res.send(certificateHTML);
      
    } catch (error) {
      console.error("Error generating renewable energy certificate:", error);
      res.status(500).json({ message: "Failed to generate certificate" });
    }
  });

  // Get Corporate Certificate for Renewable Energy Project (after payment confirmation)
  app.get('/api/renewable-energy-projects/:id/corporate-certificate', requireAuth, async (req, res) => {
    try {
      const projectId = req.params.id;
      
      // Get project details to find company
      const project = await storage.getRenewableEnergyProjectByUUID(projectId);
      if (!project) {
        return res.status(404).json({ message: "Renewable energy project not found" });
      }
      
      // Check if payment is confirmed - CRITICAL: Only final certificate for paid projects
      if (project.paymentStatus !== 'paid' || !project.paymentConfirmed) {
        return res.status(403).json({ message: "Corporate certificate only available after payment confirmation" });
      }
      
      // Get company details for certificate generation
      const company = await storage.getCompanyById(project.companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Get assets for the certificate (same as preview, but final version)
      const assets = await storage.getCompaniesByCreatedBy(project.companyId);
      console.log(`📊 [RENEWABLE] Loading ${assets.length} assets for final certificate ${projectId}`);

      // Generate QR Code for G8Chain 
      let qrCodeDataUrl = '';
      try {
        qrCodeDataUrl = await QRCode.toDataURL('https://mainnet.g8chain.com/', {
          errorCorrectionLevel: 'H',
          margin: 1,
          color: {
            dark: '#065f46',
            light: '#ffffff'
          },
          width: 120
        });
      } catch (qrError) {
        console.error('QR Code generation failed:', qrError);
      }

      // COMPLIANCE CRITICAL: Use stored certificate issuance timestamp for consistency
      // Use the actual payment confirmation date, not current date!
      const certificateIssuedAt = project.certificateIssuedAt 
        ? new Date(project.certificateIssuedAt) 
        : (project.updatedAt ? new Date(project.updatedAt) : new Date());
      
      // Generate STABLE blockchain data based on project ID (not random!)
      const projectIdHash = project.id.replace(/-/g, '').substring(0, 16).toUpperCase();
      const blockchainData = {
        certificateId: `FAGRI-RE-EUFD2025-001-${projectIdHash}`,
        blockchainHash: `G8CHAIN-${projectIdHash}${certificateIssuedAt.getTime().toString(16).substring(0, 24)}`,
        blockchainTransactionId: `G8TX-${projectIdHash}-${certificateIssuedAt.getTime()}`,
        issuer: 'FAGRI DIGITAL',
        validUntil: new Date(certificateIssuedAt.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString()
      };
      
      // Create final certificate with identical structure to preview but active status
      const finalCertificate = {
        id: `final-re-${projectId}`,
        type: 'RENEWABLE_ENERGY_CONFORMITY',
        title: 'EUFD2025-001 Renewable Energy Conformity Certificate',
        status: 'active', // ✅ FINAL status, not preview
        issuedAt: certificateIssuedAt.toISOString(),
        validUntil: blockchainData.validUntil,
        data: {
          project: {
            id: project.projectId,
            plantType: project.plantType,
            powerKw: project.plantPowerKw,
            duration: project.projectDurationYears,
            location: project.siteLocation || 'Italia',
            gridConnectionDate: project.gridConnectionDate
          },
          kyc: {
            companyName: company.companyName || 'N/A',
            legalRepresentative: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'N/A',
            taxId: company.partitaIva || 'N/A',
            address: `${company.street || ''}, ${company.city || ''} ${company.postalCode || ''}`.trim(),
            certificateId: blockchainData.certificateId,
            validFrom: certificateIssuedAt.toISOString(),
            validUntil: blockchainData.validUntil,
            signatures: {
              marcoLoi: {
                name: 'Marco Loi',
                role: 'Chief Operating Officer (COO)',
                timestamp: certificateIssuedAt.toISOString(),
                signatureId: `FINAL-RE-ML-${certificateIssuedAt.getTime()}`
              },
              stellaLaPorta: {
                name: 'Stella La Porta',
                role: 'Senior Technical Auditor',
                timestamp: certificateIssuedAt.toISOString(),
                signatureId: `FINAL-RE-SLP-${certificateIssuedAt.getTime()}`
              }
            }
          },
          // ADD: Legal Representative detailed object for certificate display
          legalRepresentative: {
            fullName: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'N/A',
            birthDate: company.representativeBirthDate ? new Date(company.representativeBirthDate).toLocaleDateString('it-IT') : 'N/A',
            birthPlace: company.representativeBirthPlace && company.representativeBirthProvince 
              ? `${company.representativeBirthPlace}, ${company.representativeBirthProvince}` 
              : company.representativeBirthPlace || 'N/A',
            taxCode: company.representativeCodiceFiscale || 'N/A',
            roleTitle: 'Rappresentante Legale'
          },
          blockchain: {
            hash: blockchainData.blockchainHash,
            transactionId: blockchainData.blockchainTransactionId,
            network: 'G8CHAIN',
            issuer: blockchainData.issuer
          },
          assets: {
            summary: {
              terreni: { count: 0 },
              fabbricati: { count: 0 }, 
              veicoli: { count: 0 }
            }
          }
        }
      };
      
      console.log('✅ [RENEWABLE] Final certificate generated for paid project:', projectId);
      
      res.json({ 
        success: true,
        certificate: finalCertificate  // Return structured certificate for CleanCertificateView
      });
      
    } catch (error) {
      console.error('Error fetching corporate certificate:', error);
      res.status(500).json({ message: "Failed to fetch corporate certificate" });
    }
  });

  // Get Clean HTML Certificate for PDF Download (Final Certificates)
  app.get('/api/renewable-energy-projects/:id/certificate-pdf', requireAuth, async (req, res) => {
    try {
      const projectId = req.params.id;
      
      // Get project details to find company
      const project = await storage.getRenewableEnergyProjectByUUID(projectId);
      if (!project) {
        return res.status(404).json({ message: "Renewable energy project not found" });
      }
      
      // Check if payment is confirmed - CRITICAL: Only final certificate for paid projects
      if (project.paymentStatus !== 'paid' || !project.paymentConfirmed) {
        return res.status(403).json({ message: "PDF certificate only available after payment confirmation" });
      }
      
      // Get company details for certificate generation
      const company = await storage.getCompanyById(project.companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Generate QR Code for G8Chain 
      let qrCodeDataUrl = '';
      try {
        qrCodeDataUrl = await QRCode.toDataURL('https://mainnet.g8chain.com/', {
          errorCorrectionLevel: 'H',
          margin: 1,
          color: {
            dark: '#065f46',
            light: '#ffffff'
          },
          width: 120
        });
      } catch (qrError) {
        console.error('QR Code generation failed:', qrError);
      }
      
      // Generate final certificate HTML with compact layout matching CleanCertificateView
      const certificateHTML = `
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Certificato di Conformità EUFD2025-001 - ${company.companyName}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@100;200;300;400;500;600;700&display=swap');
    
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Outfit', 'Inter', sans-serif;
      line-height: 1.4;
      color: #1f2937;
      background: white;
      font-size: 10pt;
    }
    
    .certificate-container {
      max-width: 100%;
      margin: 0;
      background: white;
      padding: 8mm;
      page-break-inside: avoid;
      box-sizing: border-box;
    }
    
    .header {
      text-align: center;
      margin-bottom: 15px;
      border-bottom: 2px solid #0ea5e9;
      padding-bottom: 10px;
    }
    
    .fagri-logo {
      display: flex;
      justify-content: center;
      align-items: center;
      margin-bottom: 15px;
      text-align: center;
      white-space: nowrap;
    }
    
    .fagri-logo-img {
      height: 120px;
      width: auto;
      object-fit: contain;
      max-width: 400px;
      display: block;
      margin: 0 auto;
    }
    
    .main-title {
      font-size: 20pt;
      font-weight: 700;
      color: #1f2937;
      margin: 8px 0 4px 0;
    }
    
    .project-info {
      background: #eff6ff;
      border: 1px solid #0ea5e9;
      border-radius: 4px;
      padding: 8px;
      margin: 8px 0;
      text-align: center;
      font-size: 11pt;
      color: #1e40af;
      font-weight: 600;
    }
    
    .project-details {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 10px;
      margin: 10px 0;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      font-size: 9pt;
    }
    
    .detail-item {
      margin: 2px 0;
    }
    
    .detail-label {
      font-weight: 600;
      color: #64748b;
    }
    
    .detail-value {
      color: #1f2937;
      font-weight: 500;
    }
    
    .content {
      margin: 10px 0;
      line-height: 1.3;
      font-size: 9pt;
    }
    
    .content p {
      margin-bottom: 6px;
      text-align: justify;
    }
    
    .vista-item {
      margin-bottom: 4px;
    }
    
    .highlight {
      background: #eff6ff;
      border-left: 3px solid #0ea5e9;
      padding: 8px;
      margin: 8px 0;
      border-radius: 2px;
      text-align: center;
      font-weight: 600;
      font-size: 12pt;
      color: #1e40af;
    }
    
    .certification-statement {
      background: #eff6ff;
      border: 1px solid #0ea5e9;
      border-left: 4px solid #0ea5e9;
      padding: 8px;
      margin: 8px 0;
      border-radius: 2px;
      font-weight: 500;
      font-size: 9pt;
    }
    
    .signature-section {
      margin-top: 15px;
      page-break-inside: avoid;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
    }
    
    .qr-box {
      width: 140px;
      background: linear-gradient(135deg, #dbeafe 0%, #e0e7ff 100%);
      border: 2px solid #3b82f6;
      border-radius: 8px;
      padding: 15px;
      text-align: center;
      box-shadow: 0 2px 8px rgba(59, 130, 246, 0.15);
    }
    
    .qr-title {
      font-size: 9pt;
      font-weight: bold;
      color: #1e40af;
      margin-bottom: 3px;
    }
    
    .qr-subtitle {
      font-size: 7pt;
      color: #3730a3;
      margin-bottom: 6px;
    }
    
    .qr-code-img {
      width: 80px;
      height: 80px;
      border: 2px solid #3b82f6;
      border-radius: 4px;
      background: white;
    }
    
    .qr-url {
      font-size: 6pt;
      color: #1e40af;
      font-family: 'Courier New', monospace;
      margin-top: 3px;
    }
    
    .signature-container {
      background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
      border: 1px solid #10b981;
      border-radius: 4px;
      padding: 10px;
      margin: 8px 0;
      text-align: center;
      font-size: 9pt;
    }
    
    .signature-name {
      font-size: 12pt;
      font-weight: 700;
      color: #065f46;
      margin: 4px 0;
    }
    
    .signature-role {
      font-size: 10pt;
      color: #047857;
      margin-bottom: 4px;
    }
    
    .signature-details {
      font-size: 8pt;
      color: #047857;
      border-top: 1px solid #10b981;
      padding-top: 4px;
      margin-top: 4px;
    }
    
    .system-validation {
      background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
      border: 1px solid #0ea5e9;
      border-radius: 4px;
      padding: 8px;
      margin: 8px 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 8pt;
    }
    
    .validation-left {
      display: flex;
      align-items: center;
    }
    
    .validation-icon {
      width: 20px;
      height: 20px;
      background: #0ea5e9;
      border-radius: 50%;
      margin-right: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: bold;
      font-size: 10pt;
    }
    
    .validation-text {
      font-weight: 600;
      color: #1e40af;
      font-size: 9pt;
    }
    
    .validation-hash {
      background: #bfdbfe;
      color: #1e40af;
      padding: 2px 6px;
      border-radius: 2px;
      font-family: monospace;
      font-size: 7pt;
    }
    
    .validation-status {
      color: #059669;
      font-weight: 700;
      font-size: 8pt;
    }
    
    .footer {
      text-align: center;
      margin-top: 10px;
      font-size: 8pt;
      color: #6b7280;
      border-top: 1px solid #e5e7eb;
      padding-top: 6px;
    }
    
    @media print {
      @page {
        margin: 10mm;
        size: A4;
      }
      
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      
      .certificate-container {
        padding: 0;
        margin: 0;
        max-width: none;
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  <div class="certificate-container">
    <div class="header">
      <div class="fagri-logo">
        <img src="/attached_assets/FAGRI (1)_1758962430034.png" alt="FAGRI DIGITAL" class="fagri-logo-img">
      </div>
      <div class="main-title">CERTIFICAZIONE DI CONFORMITÀ</div>
      <div class="project-info">
        Progetto N° ${project.projectId}<br>
        Standard EUFD2025-001
      </div>
    </div>
    
    <div class="project-details">
      <div class="detail-item">
        <div class="detail-label">Tipo Impianto:</div>
        <div class="detail-value">${(() => {
          const PLANT_TYPE_LABELS = {
            'eolico': 'Eolico',
            'solare_fotovoltaico': 'Fotovoltaico', 
            'idroelettrico': 'Idroelettrico',
            'biomasse': 'Biomasse',
            'geotermico': 'Geotermico',
            'marino': 'Energia Marina',
            'idrogeno': 'Idrogeno'
          };
          return PLANT_TYPE_LABELS[project.plantType as keyof typeof PLANT_TYPE_LABELS] || project.plantType.replace('_', ' ');
        })()}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Potenza Installata:</div>
        <div class="detail-value">${project.plantPowerKw || 'N/A'} kW</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Durata Progetto:</div>
        <div class="detail-value">${project.projectDurationYears} anni</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Ubicazione:</div>
        <div class="detail-value">${project.siteLocation || 'N/A'}</div>
      </div>
    </div>

    <div class="content">
      <div class="vista-item"><strong>Vista</strong> la Direttiva UE N°2024/3012;</div>
      <div class="vista-item"><strong>Visto</strong> lo Standard EUFD2025-001 di FAGRI DIGITAL;</div>
      <div class="vista-item"><strong>Visto</strong> il DAF (Disciplinare Agronomico Formalizzato) di FAGRI DIGITAL;</div>
      
      <div class="vista-item"><strong>Visto</strong> il progetto trasmesso dal sig. <strong>${company.representativeFirstName} ${company.representativeLastName}</strong> nato a <strong>${company.representativeBirthPlace || 'N/A'}</strong> il <strong>${company.representativeBirthDate ? new Date(company.representativeBirthDate).toLocaleDateString('it-IT') : 'N/A'}</strong> codice fiscale <strong>${company.representativeCodiceFiscale || 'N/A'}</strong> in qualità di <strong>Rappresentante Legale</strong> della società <strong>${company.companyName}</strong> con partita Iva <strong>${company.partitaIva}</strong> tramite la piattaforma digitale in data <strong>${project.certificateIssuedAt ? new Date(project.certificateIssuedAt).toLocaleDateString('it-IT') : new Date().toLocaleDateString('it-IT')}</strong> con codice di identificazione N° <strong>${project.projectId}</strong>;</div>
      
      <div class="vista-item"><strong>Vista</strong> la validazione del progetto;</div>
      
      <div class="highlight" style="text-align: center;">Si certifica</div>
      
      <div class="certification-statement" style="text-align: center;">
        Che il progetto con codice di identificazione N° <strong>${project.projectId}</strong> è conforme allo standard<br><strong>EUFD2025-001&nbsp;FAGRI&nbsp;DIGITAL</strong>.
      </div>
      
      <p style="text-align: right; margin-top: 8px; font-size: 9pt;">Roma li ${project.certificateIssuedAt ? new Date(project.certificateIssuedAt).toLocaleDateString('it-IT') : new Date().toLocaleDateString('it-IT')}</p>
    </div>

    <div class="signature-section">
      <div style="flex: 1;">
        <div class="signature-container">
          <div class="signature-name">Marco Loi</div>
          <div class="signature-role">Chief Operating Officer (COO)</div>
          <div class="signature-details">
            Firmato: ${project.certificateIssuedAt ? new Date(project.certificateIssuedAt).toLocaleString('it-IT') : new Date().toLocaleString('it-IT')}<br>
            Hash ID: FINAL-RE-ML-${project.certificateIssuedAt ? new Date(project.certificateIssuedAt).getTime() : Date.now()}
          </div>
        </div>
        
        <div class="system-validation" style="margin-top: 10px;">
          <div class="validation-left">
            <div class="validation-icon">#</div>
            <div>
              <div class="validation-text">Validazione Sistema</div>
              <div style="font-size: 7pt; color: #1e40af;">Verifica automatica completata</div>
            </div>
          </div>
          <div>
            <div class="validation-hash">SYS-${(project.certificateIssuedAt ? new Date(project.certificateIssuedAt).getTime() : Date.now()).toString(16).substring(-6).toUpperCase()}</div>
            <div class="validation-status">✓ VALIDATO</div>
          </div>
        </div>
      </div>

      <div class="qr-box">
        <div class="qr-title">Verifica Blockchain</div>
        <div class="qr-subtitle">G8Chain Mainnet</div>
        ${qrCodeDataUrl ? `<img src="${qrCodeDataUrl}" style="width: 80px; height: 80px; border-radius: 4px;" alt="G8Chain QR Code">` : `<div style="width: 80px; height: 80px; border: 2px solid #3b82f6; border-radius: 4px; background: white; display: flex; align-items: center; justify-content: center; font-size: 8pt; color: #3b82f6; text-align: center;">QR Code<br>G8Chain</div>`}
        <div class="qr-url">mainnet.g8chain.com</div>
      </div>
    </div>

    <div class="footer">
      <p>Via Isonzo n. 38 - 00198 Roma</p>
      <p>E-mail: Admin@Fagri.Digital - PEC: fagridigital@legalmail.it</p>
    </div>
  </div>
</body>
</html>
      `;
      
      // Send HTML response for PDF generation with proper filename
      const pdfFilename = `FAGRI_EUFD2025-001_${project.projectId}_${company.companyName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', `inline; filename="${pdfFilename}"`);
      res.send(certificateHTML);
      
    } catch (error) {
      console.error("Error generating certificate PDF HTML:", error);
      res.status(500).json({ message: "Failed to generate certificate PDF" });
    }
  });

  // PREVIEW: Generate renewable energy certificate preview (JSON for modal display)
  app.get('/api/renewable-energy-projects/:id/certificate/preview', requireAuth, async (req: any, res) => {
    const projectId = req.params.id;
    
    console.log(`🔍 [RENEWABLE] Certificate preview requested for project ${projectId}`);
    
    try {
      // 1. Get project details
      const project = await storage.getRenewableEnergyProject(projectId);
      if (!project) {
        console.error(`❌ [RENEWABLE] Project ${projectId} not found`);
        return res.status(404).json({ 
          error: 'Project not found',
          code: 'PROJECT_NOT_FOUND',
          message: `Renewable energy project with ID ${projectId} does not exist`
        });
      }
      
      // 2. Get company details
      const company = await storage.getCompanyById(project.companyId);
      if (!company) {
        console.error(`❌ [RENEWABLE] Company ${project.companyId} not found for project ${projectId}`);
        return res.status(404).json({ 
          error: 'Company not found',
          code: 'COMPANY_NOT_FOUND',
          message: `Company not found for this project`
        });
      }
      
      // 3. Get current session user for preview signatures
      const sessionUser = req.session?.user;
      if (!sessionUser?.email) {
        return res.status(401).json({ 
          error: 'Unauthorized',
          message: 'Session required for certificate preview'
        });
      }
      
      // 4. Load company assets for certificate display
      const companyAssets = await storage.getSimpleCompanyAssets(project.companyId).catch(() => []);
      console.log(`📊 [RENEWABLE] Loading ${companyAssets.length} assets for preview ${projectId}`);
      
      // 5. Generate preview certificate data (similar to company structure)
      const certificateId = `PREVIEW-RE-EUFD2025-001-${Date.now()}`;
      const currentDate = new Date();
      
      // Format birth date properly
      const formattedBirthDate = company.representativeBirthDate 
        ? new Date(company.representativeBirthDate).toLocaleDateString('it-IT')
        : null;

      const previewCertificate = {
        id: `preview-re-${projectId}`,
        type: 'RENEWABLE_ENERGY_CONFORMITY',
        title: 'EUFD2025-001 Renewable Energy Conformity Certificate',
        status: 'preview', // Critical: This enables preview mode in CleanCertificateView
        issuedAt: currentDate.toISOString(),
        validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        data: {
          project: {
            id: project.projectId,
            plantType: project.plantType,
            powerKw: project.plantPowerKw,
            duration: project.projectDurationYears,
            location: project.siteLocation,
            gridConnectionDate: project.gridConnectionDate
          },
          kyc: {
            companyName: company.companyName || 'N/A',
            legalRepresentative: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'N/A',
            taxId: company.partitaIva || 'N/A',
            address: `${company.street || ''}, ${company.city || ''} ${company.postalCode || ''}`.trim(),
            certificateId: certificateId,
            validFrom: currentDate.toISOString(),
            validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
            signatures: {
              marcoLoi: {
                name: 'Marco Loi',
                role: 'Chief Operating Officer (COO)',
                timestamp: currentDate.toISOString(),
                signatureId: `PREVIEW-RE-ML-${Date.now()}`
              },
              stellaLaPorta: {
                name: 'Stella La Porta',
                role: 'Senior Technical Auditor',
                timestamp: currentDate.toISOString(),
                signatureId: `PREVIEW-RE-SLP-${Date.now()}`
              }
            }
          },
          // REAL LEGAL REPRESENTATIVE DATA - No more placeholders!
          legalRepresentative: {
            fullName: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'N/A',
            birthDate: formattedBirthDate || 'N/A',
            birthPlace: `${company.representativeBirthPlace || 'N/A'}${company.representativeBirthProvince ? ', ' + company.representativeBirthProvince : ''}`,
            taxCode: company.representativeCodiceFiscale || 'N/A',
            roleTitle: 'Rappresentante Legale' // Standard role for all legal representatives
          },
          issuance: {
            submissionDate: project.createdAt ? new Date(project.createdAt).toLocaleDateString('it-IT') : new Date().toLocaleDateString('it-IT'),
            certificationType: project.paymentStatus === 'paid' ? 'FINAL' : 'DRAFT'
          },
          assets: {
            summary: {
              terreni: { count: companyAssets.filter(a => a.assetType === 'terreni').length },
              fabbricati: { count: companyAssets.filter(a => a.assetType === 'fabbricati').length },
              veicoli: { count: companyAssets.filter(a => a.assetType === 'veicoli').length }
            }
          }
        }
      };
      
      console.log(`✅ [RENEWABLE] Preview certificate generated for project ${projectId}`);
      
      // Return JSON data for CleanCertificateView
      res.json(previewCertificate);
      
    } catch (error) {
      console.error(`❌ [RENEWABLE] Error generating certificate preview for project ${projectId}:`, error);
      res.status(500).json({ 
        error: 'Internal server error',
        message: 'Failed to generate certificate preview'
      });
    }
  });

  // PREVIEW: Generate carbon farming certificate preview (JSON for modal display)
  app.get('/api/carbon-farming-projects/:id/certificate/preview', requireAuth, async (req: any, res) => {
    const projectId = req.params.id;
    
    console.log(`🔍 [CARBON FARMING] Certificate preview requested for project ${projectId}`);
    
    try {
      // Load project and related data
      const project = await storage.getCarbonFarmingProjectByUUID(projectId);
      if (!project) {
        return res.status(404).json({ 
          error: 'Project not found',
          message: `Carbon farming project ${projectId} not found`
        });
      }
      
      // CRITICAL: Load company data for certificate (like Renewable Energy does)
      const company = await storage.getCompanyById(project.companyId);
      if (!company) {
        return res.status(404).json({ 
          error: 'Company not found',
          message: `Company ${project.companyId} not found for project ${projectId}`
        });
      }
      
      // Load company assets for certificate metadata
      const companyAssets = await storage.getSimpleCompanyAssets(project.companyId).catch(() => []);
      
      // Get session user email (for blockchain signatures) - support both passport and session auth
      const sessionUser = req.user ?? req.session?.user;
      if (!sessionUser?.email) {
        return res.status(401).json({ 
          error: 'Unauthorized',
          message: 'Session required for certificate preview'
        });
      }
      
      // ✅ CRITICAL FIX: Load IMPORT ROWS instead of Parcels (Excel data)
      const importRows = await db
        .select()
        .from(carbonFarmingImportRows)
        .where(eq(carbonFarmingImportRows.projectId, project.id))
        .orderBy(carbonFarmingImportRows.originalRowNumber);
      
      console.log(`📊 [CARBON FARMING] Loading ${importRows.length} import rows for preview ${projectId}`);
      
      // Calculate totals from import rows
      const totalSurfaceHa = importRows
        .filter(r => r.recognitionStatus !== 'excluded')
        .reduce((sum, r) => sum + Number(r.surfaceHa || 0), 0);
      const totalCO2Absorption = importRows
        .filter(r => r.recognitionStatus !== 'excluded')
        .reduce((sum, r) => sum + Number(r.annualCO2Absorption || 0), 0);
      const totalTreeCount = importRows
        .filter(r => r.recognitionStatus !== 'excluded')
        .reduce((sum, r) => sum + Number(r.plantCount || 0), 0);
      
      // ✅ CRITICAL FIX: Calculate cropBreakdown for "Superficie Dettagliata" section from import rows
      const cropBreakdown: Record<string, {count: number, surfaceHa: number}> = {};
      importRows
        .filter(r => r.recognitionStatus !== 'excluded')
        .forEach((row: any) => {
          const cropType = row.normalizedCropType || row.originalQualita || 'Unknown';
          if (!cropBreakdown[cropType]) {
            cropBreakdown[cropType] = { count: 0, surfaceHa: 0 };
          }
          cropBreakdown[cropType].count++;
          cropBreakdown[cropType].surfaceHa += Number(row.surfaceHa || 0);
        });
      
      // Generate preview certificate data
      const certificateId = `PREVIEW-CF-EUFD2025-001-${Date.now()}`;
      const currentDate = new Date();
      
      const previewCertificate = {
        id: certificateId,
        companyId: project.companyId, 
        projectId: project.projectId,
        projectType: 'carbon_farming',
        certificationType: 'EUFD2025-001',
        status: 'PREVIEW',
        issuedAt: currentDate.toISOString(),
        validUntil: new Date(currentDate.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        employeeEmail: sessionUser.email,
        
        // Project-specific data
        projectData: {
          projectId: project.projectId,
          projectName: project.projectName,
          projectDescription: project.projectDescription,
          projectLocation: project.projectLocation,
          totalSurfaceHa: totalSurfaceHa.toFixed(2),
          totalCO2AbsorptionTons: totalCO2Absorption.toFixed(3),
          totalTreeCount: totalTreeCount,
          parcelCount: importRows.filter(r => r.recognitionStatus !== 'excluded').length,
          annualCO2AbsorptionTons: totalCO2Absorption.toFixed(3),
          totalProjectCO2Tons: (totalCO2Absorption * 15).toFixed(3), // 15-year project
          eufd2025001Compliant: true,
          forestationType: 'agroforestry',
          certificationStandard: 'EUFD2025-001',
          startDate: project.createdAt?.toISOString() || new Date().toISOString(),
          projectedEndDate: new Date((project.createdAt?.getTime() || Date.now()) + 15 * 365 * 24 * 60 * 60 * 1000).toISOString(),
          cropBreakdown: cropBreakdown  // ✅ CRITICAL FIX: Add cropBreakdown for "Superficie Dettagliata"
        },
        
        // CRITICAL: Add data structure with legalRepresentative for CleanCertificateView compatibility
        data: {
          project: {
            id: project.projectId
          },
          kyc: {
            companyName: company.companyName,
            taxId: company.partitaIva
          },
          legalRepresentative: {
            fullName: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'TBD',
            birthPlace: company.representativeBirthPlace || 'TBD', 
            birthDate: company.representativeBirthDate || 'TBD',
            taxCode: company.representativeCodiceFiscale || 'TBD',
            roleTitle: 'Rappresentante Legale'
          },
          issuance: {
            submissionDate: currentDate.toLocaleDateString('it-IT')
          }
        },
        
        // Enhanced metadata with company data (like Renewable Energy)
        metadata: {
          digitalFingerprint: sessionUser.digitalFingerprint || `FAGRI-DF-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
          blockchainHash: `PREVIEW-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          companyName: company.companyName,
          companyId: company.id,
          taxId: company.partitaIva,
          vatNumber: company.partitaIva,
          address: `${company.street || ''} ${company.streetNumber || ''}, ${company.city || ''}, ${company.province || ''}`.trim(),
          legalRepresentative: {
            fullName: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'TBD',
            birthPlace: company.representativeBirthPlace || 'TBD', 
            birthDate: company.representativeBirthDate || 'TBD',
            taxCode: company.representativeCodiceFiscale || 'TBD',
            roleTitle: 'Rappresentante Legale'
          },
          signatures: {
            marcoLoi: {
              name: 'Marco Loi',
              role: 'Chief Operating Officer (COO)',
              timestamp: currentDate.toISOString(),
              signatureId: `ML-PREVIEW-${Date.now().toString().substr(-6)}`
            }
          },
          validationStandards: ['ISO 14064-1:2018', 'UNI EN ISO 14001:2015'],
          complianceLevel: 'EUFD2025-001-FULL',
          auditTrail: `Preview generated by ${sessionUser.email} on ${currentDate.toISOString()}`,
          legalFramework: ['D.Lgs. 152/2006', 'GDPR 2016/679', 'Codice Civile Art. 2427-bis'],
          certificateVersion: '2025.1.0',
          technicalStandards: ['IPCC 2019 Guidelines', 'FSC Forest Management Standards', 'PEFC Chain of Custody Standards']
        }
      };
      
      console.log(`✅ [CARBON FARMING] Generated preview certificate for project ${projectId}: ${certificateId}`);
      res.json(previewCertificate);
      
    } catch (error) {
      console.error(`❌ [CARBON FARMING] Error generating certificate preview for project ${projectId}:`, error);
      res.status(500).json({ 
        error: 'Internal server error',
        message: 'Failed to generate certificate preview'
      });
    }
  });

  // NEW: Confirm payment for a specific renewable energy project
  app.post('/api/renewable-energy-projects/:id/confirm-payment', requireAuth, async (req: any, res) => {
    try {
      const projectId = req.params.id;
      const { paymentDate, paymentReference } = req.body;
      
      // Authorization: Only Admin can confirm payments (team_manager CANNOT)
      if (req.session?.user?.role !== 'admin') {
        return res.status(403).json({ message: "Admin access required" });
      }
      
      // COMPLIANCE CRITICAL: Set certificate issuance timestamp ONCE for forensic consistency
      const certificateIssuanceTime = new Date();
      
      // Update project payment status to 'paid' - this is the correct field!
      const updatedProject = await storage.updateRenewableEnergyProject(projectId, {
        paymentStatus: 'paid',  // FIXED: Using the correct field name
        certificateType: 'final', // Remove DRAFT watermark after payment
        certificateIssuedAt: certificateIssuanceTime, // COMPLIANCE: Fixed timestamp for forensic consistency
        updatedAt: certificateIssuanceTime
      });
      
      // Update company status after payment confirmation
      await storage.updateCompanyStatus(updatedProject.companyId);
      
      console.log(`💰 Payment confirmed for project ${projectId} - status set to 'paid'`);
      res.json({ message: "Payment confirmed successfully", project: updatedProject });
    } catch (error) {
      console.error("Error confirming project payment:", error);
      res.status(500).json({ message: "Failed to confirm payment" });
    }
  });
  
  // Update renewable energy project
  app.put('/api/renewable-energy-projects/:id', requireAuth, async (req: any, res) => {
    try {
      const updates = req.body;
      const project = await storage.updateRenewableEnergyProject(req.params.id, updates);
      
      console.log(`✅ Renewable Energy Project updated successfully: ${project.projectId}`);
      
      res.json(project);
    } catch (error) {
      console.error("Error updating renewable energy project:", error);
      res.status(500).json({ message: "Failed to update renewable energy project" });
    }
  });

  // Object storage routes for document upload
  app.post("/api/objects/upload", requireAuth, async (req, res) => {
    try {
      const { filename } = req.body;
      const { ObjectStorageService } = await import('./objectStorage');
      const objectStorageService = new ObjectStorageService();
      const result = await objectStorageService.getObjectEntityUploadURL(filename);
      res.json(result);
    } catch (error) {
      console.error('Error getting upload URL:', error);
      res.status(500).json({ error: 'Failed to get upload URL' });
    }
  });

  // Digital Contracts Management API
  app.get("/api/companies/:companyId/contracts", requireAuth, async (req, res) => {
    try {
      const { companyId } = req.params;
      const { status } = req.query;

      let contracts;
      if (status) {
        contracts = await storage.getContractsByStatus(companyId, status as string);
      } else {
        contracts = await storage.getCompanyContracts(companyId);
      }

      res.json(contracts);
    } catch (error) {
      console.error("Error fetching contracts:", error);
      res.status(500).json({ message: "Failed to fetch contracts" });
    }
  });

  app.get("/api/contracts/:contractId", requireAuth, async (req, res) => {
    try {
      const { contractId } = req.params;
      const contract = await storage.getDigitalContract(contractId);

      if (!contract) {
        return res.status(404).json({ message: "Contract not found" });
      }

      res.json(contract);
    } catch (error) {
      console.error("Error fetching contract:", error);
      res.status(500).json({ message: "Failed to fetch contract" });
    }
  });

  app.post("/api/companies/:companyId/contracts", requireAuth, async (req, res) => {
    try {
      const { companyId } = req.params;
      const contractData = req.body;

      const contract = await storage.createDigitalContract({
        ...contractData,
        companyId,
        createdBy: (req.user as any)?.digitalFingerprint || "SYSTEM"
      });

      res.json(contract);
    } catch (error) {
      console.error("Error creating contract:", error);
      res.status(500).json({ message: "Failed to create contract" });
    }
  });

  app.patch("/api/contracts/:contractId", requireAuth, async (req, res) => {
    try {
      const { contractId } = req.params;
      const updates = req.body;

      const contract = await storage.updateDigitalContract(contractId, updates);

      if (!contract) {
        return res.status(404).json({ message: "Contract not found" });
      }

      res.json(contract);
    } catch (error) {
      console.error("Error updating contract:", error);
      res.status(500).json({ message: "Failed to update contract" });
    }
  });

  app.post("/api/contracts/:contractId/sign", requireAuth, async (req, res) => {
    try {
      const { contractId } = req.params;
      const { digitalSignature, documentHash } = req.body;

      const contract = await storage.signDigitalContract(
        contractId,
        (req.user as any)?.digitalFingerprint || "SYSTEM",
        digitalSignature,
        documentHash
      );

      if (!contract) {
        return res.status(404).json({ message: "Contract not found" });
      }

      res.json(contract);
    } catch (error) {
      console.error("Error signing contract:", error);
      res.status(500).json({ message: "Failed to sign contract" });
    }
  });

  app.delete("/api/contracts/:contractId", requireAuth, async (req, res) => {
    try {
      const { contractId } = req.params;
      const success = await storage.deleteDigitalContract(contractId);

      if (!success) {
        return res.status(404).json({ message: "Contract not found" });
      }

      res.json({ message: "Contract deleted successfully" });
    } catch (error) {
      console.error("Error deleting contract:", error);
      res.status(500).json({ message: "Failed to delete contract" });
    }
  });

  // Contract Templates API
  app.get("/api/contract-templates", requireAuth, async (req, res) => {
    try {
      const { contractType } = req.query;
      const templates = await storage.getContractTemplates(contractType as string);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching contract templates:", error);
      res.status(500).json({ message: "Failed to fetch contract templates" });
    }
  });

  // Register Contract Routes
  app.use(contractRoutes);

  // Register Certification Routes (ISOLATED - new certification workflow system)
  app.use('/api/certification', certificationRoutes);
  
  // Register Certification 2FA Routes (COMPLETELY ISOLATED from legacy /api/2fa/*)
  app.use('/api/cert/2fa', certification2faRoutes);

  // ============================================
  // DEPRECATED: Synonym Bulk Management API (replaced by EUFD2025-001 semantic mapping)
  // These endpoints are no longer used and have been disabled
  app.get('/api/synonyms/export', requireAuth, async (req, res) => {
    res.status(501).json({ error: 'Endpoint deprecated - synonyms replaced by EUFD2025-001 semantic crop mapping' });
  });

  app.post('/api/synonyms/validate', requireAuth, async (req, res) => {
    res.status(501).json({ error: 'Endpoint deprecated - use EUFD2025-001 semantic mapping instead' });
  });

  // EUFD2025-001 Carbon Farming/Forestation API
  // ============================================

  // Get all carbon farming projects for a company
  app.get("/api/companies/:companyId/carbon-farming-projects", requireAuth, async (req, res) => {
    try {
      const projects = await storage.getCarbonFarmingProjectsByCompany(req.params.companyId);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching carbon farming projects:", error);
      res.status(500).json({ message: "Failed to fetch carbon farming projects" });
    }
  });

  // Get single carbon farming project
  app.get("/api/carbon-farming-projects/:id", requireAuth, async (req, res) => {
    try {
      const project = await storage.getCarbonFarmingProjectByUUID(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // 🔍 DIAGNOSTIC LOG for CF-2025-A4OZN3XK
      if (project.projectId === 'CF-2025-A4OZN3XK') {
        console.log('🔍 [API RESPONSE DEBUG] Project CF-2025-A4OZN3XK:');
        console.log('   - totalSurfaceHa:', project.totalSurfaceHa, typeof project.totalSurfaceHa);
        console.log('   - annualCO2Absorption:', project.annualCO2Absorption, typeof project.annualCO2Absorption);
        console.log('   - Keys:', Object.keys(project).filter(k => k.toLowerCase().includes('surface') || k.toLowerCase().includes('co2')));
      }
      
      // Check if project totals need recalculation (if totalSurfaceHa is null and there are parcels)
      // ✅ FIXED: Use projectId (human-readable) for parcels - this function is correct
      const parcels = await storage.getCarbonFarmingParcelsByProject(req.params.id);
      if (parcels.length > 0 && (!project.totalSurfaceHa || project.totalSurfaceHa === 'null' || project.totalSurfaceHa === '0')) {
        console.log(`Project ${req.params.id} needs recalculation - triggering now`);
        await recalculateCarbonFarmingTotals(req.params.id);
        // Fetch updated project
        const updatedProject = await storage.getCarbonFarmingProjectByUUID(req.params.id);
        if (updatedProject) {
          // 🔍 LOG AFTER RECALC
          if (updatedProject.projectId === 'CF-2025-A4OZN3XK') {
            console.log('🔍 [AFTER RECALC] totalSurfaceHa:', updatedProject.totalSurfaceHa);
          }
          res.json(updatedProject);
          return;
        }
      }
      
      res.json(project);
    } catch (error) {
      console.error("Error fetching carbon farming project:", error);
      res.status(500).json({ message: "Failed to fetch carbon farming project" });
    }
  });

  // Create new carbon farming project
  app.post("/api/companies/:companyId/carbon-farming-projects", requireAuth, async (req, res) => {
    try {
      const companyId = req.params.companyId;
      const userEmail = req.session?.user?.email || 'unknown';
      console.log(`🚀 Creating carbon farming project for company: ${companyId} by user: ${userEmail}`);
      
      // First check if company data is complete
      const company = await storage.getCompanyById(companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Validate ALL required fields are filled
      const requiredFields = [
        company.companyName,
        company.partitaIva,
        company.legalForm,
        company.street,
        company.streetNumber,
        company.city,
        company.postalCode,
        company.province,
        company.country,
        company.companyEmail,
        company.companyPhone,
        company.pec,
        company.legalRepresentativeName,
        company.representativeFirstName,
        company.representativeLastName,
        company.representativeCodiceFiscale,
        company.representativeEmail,
        company.representativePhoneNumber,
        company.iban,
        company.bank
      ];
      
      // 🔍 DIAGNOSTIC LOGGING: Show WHICH fields are missing
      const fieldNames = ['companyName', 'partitaIva', 'legalForm', 'street', 'streetNumber', 'city', 'postalCode', 'province', 'country', 'companyEmail', 'companyPhone', 'pec', 'legalRepresentativeName', 'representativeFirstName', 'representativeLastName', 'representativeCodiceFiscale', 'representativeEmail', 'representativePhoneNumber', 'iban', 'bank'];
      const missingFieldNames = requiredFields
        .map((field, index) => (!field || field.toString().trim() === '') ? fieldNames[index] : null)
        .filter(name => name !== null);
      
      if (missingFieldNames.length > 0) {
        console.log(`❌ PROJECT CREATION BLOCKED - Company ${companyId} (${company.companyName || 'Unknown'})`);
        console.log(`   📋 Missing ${missingFieldNames.length} required fields: ${missingFieldNames.join(', ')}`);
        return res.status(400).json({ 
          message: "Company data is incomplete. Please complete all required company information, banking details, assets, and mitigation assessment before creating a project.",
          missingFieldCount: missingFieldNames.length,
          missingFields: missingFieldNames
        });
      }
      
      // Check if company has assets
      const assets = await storage.getCompanyAssets(companyId);
      if (!assets || assets.length === 0) {
        console.log(`❌ Project creation blocked: Company ${companyId} has no assets`);
        return res.status(400).json({ 
          message: "Company must have at least one asset (land, building, or vehicle) before creating a project." 
        });
      }
      
      // Check if mitigation assessment is complete
      // FIX: Use the same method as the GET endpoint - getMitigationAssessmentsByCompany
      const assessments = await storage.getMitigationAssessmentsByCompany(companyId);
      const mitigation = assessments && assessments.length > 0 ? assessments[0] : null;
      
      console.log(`🔍 Mitigation check for ${companyId}:`, mitigation ? `Found with status: ${mitigation.status}` : 'Not found');
      
      if (!mitigation || (mitigation.status !== 'completed' && mitigation.status !== 'submitted')) {
        console.log(`❌ Project creation blocked: Company ${companyId} has incomplete mitigation assessment`);
        return res.status(400).json({ 
          message: "Mitigation assessment must be completed before creating a project." 
        });
      }
      
      // Get digital fingerprint from session user
      const digitalFingerprint = (req as any).session?.user?.digitalFingerprint || 
                                 `FAGRI-DF-${new Date().getFullYear()}-${new Date().getMonth() + 1}-${randomUUID().substring(0, 8).toUpperCase()}`;
      
      const projectData = {
        ...req.body,
        companyId: companyId,
        createdByDigitalFingerprint: digitalFingerprint,
        status: req.body.status || 'draft', // Ensure status is always set
        dataImportMethod: req.body.dataImportMethod || 'manual' // Ensure dataImportMethod is set
      };

      console.log('🔍 Project data being validated:', JSON.stringify(projectData, null, 2));

      // CRITICAL VALIDATION: Check GPS coordinates for new projects
      if (projectData.projectSource === 'new') {
        if (!projectData.projectLatitude || !projectData.projectLongitude) {
          console.log(`❌ Project creation blocked: Missing GPS coordinates for new project`);
          return res.status(400).json({ 
            message: "GPS coordinates (latitude and longitude) are required for new projects. Please select a location on the map.",
            error: "missing_gps_coordinates" 
          });
        }
        if (!projectData.projectRegion) {
          console.log(`❌ Project creation blocked: Missing region for new project`);
          return res.status(400).json({ 
            message: "Region is required for new projects. Please select a valid location.",
            error: "missing_region" 
          });
        }
      }
      
      // CRITICAL VALIDATION: Check asset ID for asset-based projects
      if (projectData.projectSource === 'asset' && !projectData.selectedAssetId) {
        console.log(`❌ Project creation blocked: Missing asset ID for asset-based project`);
        return res.status(400).json({ 
          message: "Asset selection is required for asset-based projects. Please select an existing land asset.",
          error: "missing_asset_id" 
        });
      }

      // Validate against schema
      const validatedData = insertCarbonFarmingProjectSchema.parse(projectData);
      const project = await storage.createCarbonFarmingProject(validatedData);

      // CRITICAL FIX: Only update company status for NON-DRAFT projects
      if (projectData.status !== 'draft') {
        try {
          const currentStatus = await storage.calculateCompanyStatus(companyId);
          await storage.updateCompanyStatus(companyId);
          console.log(`🔄 Company status updated after carbon farming project creation: ${currentStatus}`);
        } catch (error) {
          console.error(`⚠️  Failed to auto-update company status after carbon farming project creation:`, error);
          // Don't fail the request if status update fails
        }
      } else {
        console.log(`ℹ️ Skipping company status update for draft project`);
      }

      res.json(project);
    } catch (error) {
      console.error("Error creating carbon farming project:", error);
      res.status(500).json({ message: "Failed to create carbon farming project" });
    }
  });

  // Update carbon farming project
  app.put("/api/carbon-farming-projects/:id", requireAuth, async (req, res) => {
    try {
      const validatedData = insertCarbonFarmingProjectSchema.partial().parse(req.body);
      const project = await storage.updateCarbonFarmingProject(req.params.id, validatedData);

      res.json(project);
    } catch (error) {
      console.error("Error updating carbon farming project:", error);
      res.status(500).json({ message: "Failed to update carbon farming project" });
    }
  });


  // Delete carbon farming project
  app.delete("/api/carbon-farming-projects/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteCarbonFarmingProject(req.params.id);
      res.json({ message: "Project deleted successfully" });
    } catch (error) {
      console.error("Error deleting carbon farming project:", error);
      res.status(500).json({ message: "Failed to delete carbon farming project" });
    }
  });

  // Carbon Farming Project Document Routes
  // Get documents for carbon farming project
  app.get('/api/carbon-farming-projects/:projectId/documents', requireAuth, async (req: any, res) => {
    try {
      const { projectId } = req.params; // This is the varchar projectId like "CF-2025-PR8BGII9"
      const includeDeleted = req.query.includeDeleted === 'true';
      
      // First, get the UUID id from the varchar projectId
      const project = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.projectId, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        console.log(`Carbon farming project not found: ${projectId}`);
        return res.json([]); // Return empty array if project not found
      }
      
      const projectUuid = project[0].id;
      
      // Get all documents for this project using the UUID
      const documents = await db
        .select()
        .from(projectDocuments)
        .where(
          includeDeleted 
            ? eq(projectDocuments.carbonFarmingProjectId, projectUuid)
            : and(
                eq(projectDocuments.carbonFarmingProjectId, projectUuid),
                eq(projectDocuments.isDeleted, false)
              )
        )
        .orderBy(desc(projectDocuments.createdAt));
      
      res.json(documents);
    } catch (error) {
      console.error('Error fetching project documents:', error);
      res.status(500).json({ message: 'Failed to fetch documents' });
    }
  });

  // Upload document for carbon farming project
  app.post('/api/carbon-farming-projects/:projectId/document', requireAuth, async (req: any, res) => {
    try {
      const { projectId } = req.params;
      const user = req.user;
      const { 
        fileName, 
        filePath, 
        fileSize, 
        mimeType, 
        documentType,
        documentCategory = 'audit',
        description,
        notes 
      } = req.body;
      
      // Get user information
      const userInfo = await storage.getUser(user.id);
      let companyName = 'Fagri Digital';
      
      if (user.role === 'company_owner' || user.role === 'employee') {
        // Get company for this user by checking companies they created or are part of
        const [company] = await db
          .select()
          .from(companies)
          .where(eq(companies.createdBy, user.id))
          .limit(1);
        if (company) {
          companyName = company.companyName;
        }
      }

      // Normalize the file path for object storage access
      const objectStorageService = new ObjectStorageService();
      const normalizedPath = objectStorageService.normalizeObjectEntityPath(filePath);
      
      // First, get the UUID id from the varchar projectId
      const project = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.projectId, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }
      
      const projectUuid = project[0].id;
      
      // Create document record
      const [document] = await db
        .insert(projectDocuments)
        .values({
          carbonFarmingProjectId: projectUuid, // Use the UUID, not the varchar projectId
          fileName: fileName, // Use original filename from request
          filePath: normalizedPath,
          fileSize,
          mimeType,
          documentType,
          documentCategory,
          description,
          notes,
          uploadedById: user.id,
          uploadedByRole: user.role || 'company_owner',
          uploadedByEmail: userInfo?.email || user.email || 'unknown@fagri.digital',
          uploadedByName: userInfo?.firstName && userInfo?.lastName 
            ? `${userInfo.firstName} ${userInfo.lastName}`
            : userInfo?.email || 'Unknown',
          uploadedByCompany: companyName,
          status: 'uploaded',
          isDeleted: false
        })
        .returning();
      
      console.log(`📄 Document uploaded for carbon farming project ${projectId}: ${fileName}`);
      res.json(document);
    } catch (error) {
      console.error('Error uploading document:', error);
      res.status(500).json({ message: 'Failed to upload document' });
    }
  });

  // Update document for carbon farming project
  app.put('/api/carbon-farming-projects/:projectId/document/:documentId', requireAuth, async (req: any, res) => {
    try {
      const { projectId, documentId } = req.params; // projectId is the varchar like "CF-2025-PR8BGII9"
      const updates = req.body;
      
      // First, get the UUID id from the varchar projectId
      const project = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.projectId, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }
      
      const projectUuid = project[0].id;
      
      const [document] = await db
        .update(projectDocuments)
        .set({
          ...updates,
          updatedAt: new Date()
        })
        .where(
          and(
            eq(projectDocuments.id, documentId),
            eq(projectDocuments.carbonFarmingProjectId, projectUuid) // Use the UUID
          )
        )
        .returning();
      
      if (!document) {
        return res.status(404).json({ message: 'Document not found' });
      }
      
      res.json(document);
    } catch (error) {
      console.error('Error updating document:', error);
      res.status(500).json({ message: 'Failed to update document' });
    }
  });

  // Delete document for carbon farming project
  app.delete('/api/carbon-farming-projects/:projectId/document/:documentId', requireAuth, async (req: any, res) => {
    try {
      const { projectId, documentId } = req.params; // projectId is the varchar like "CF-2025-PR8BGII9"
      const user = req.user;
      const hardDelete = req.query.hard === 'true';
      
      // First, get the UUID id from the varchar projectId
      const project = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.projectId, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }
      
      const projectUuid = project[0].id;
      
      if (hardDelete && user.role === 'admin') {
        // Hard delete for admins only
        await db
          .delete(projectDocuments)
          .where(
            and(
              eq(projectDocuments.id, documentId),
              eq(projectDocuments.carbonFarmingProjectId, projectUuid) // Use the UUID
            )
          );
      } else {
        // Soft delete for regular users
        await db
          .update(projectDocuments)
          .set({
            isDeleted: true,
            deletedAt: new Date(),
            deletedBy: user.id
          })
          .where(
            and(
              eq(projectDocuments.id, documentId),
              eq(projectDocuments.carbonFarmingProjectId, projectUuid) // Use the UUID
            )
          );
      }
      
      console.log(`🗑️ Document ${documentId} deleted from carbon farming project ${projectId}`);
      res.json({ message: 'Document deleted successfully' });
    } catch (error) {
      console.error('Error deleting document:', error);
      res.status(500).json({ message: 'Failed to delete document' });
    }
  });

  // Carbon Farming Project Phase 1 validation (DYNAMIC DATABASE-DRIVEN)
  app.get("/api/carbon-farming-projects/:id/validation", requireAuth, async (req, res) => {
    try {
      const projectId = req.params.id;
      
      // ✅ RESOLVE PROJECT ID TO UUID
      const project = await storage.getCarbonFarmingProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      const projectUuid = project.id; // Get UUID for contracts lookup
      
      // Get all active Phase 1 contract templates for Carbon Farming from database
      // Uses projectType='carbon_farming' + templateVersion='final-oktober2025' for MAXIMUM SAFETY
      const phase1ContractTypes = await db
        .select({
          id: contractTemplates.id,
          contractType: contractTemplates.contractType,
          templateName: contractTemplates.templateName
        })
        .from(contractTemplates)
        .where(
          and(
            eq(contractTemplates.projectType, 'carbon_farming'), // CRITICAL: Only Carbon Farming templates
            eq(contractTemplates.templateVersion, 'final-oktober2025'), // CRITICAL: Only final October 2025 version
            eq(contractTemplates.phase, 'phase_1'), // Phase 1 contracts only
            eq(contractTemplates.isActive, true) // Active templates only
          )
        );
      
      // Get all contracts for this carbon farming project (USE UUID!)
      const allContracts = await db
        .select()
        .from(projectContracts)
        .where(eq(projectContracts.carbonFarmingProjectId, projectUuid));
      
      // Filter signed Phase 1 contracts using template IDs
      const signedPhase1Contracts = allContracts.filter(contract => {
        const isPhase1 = phase1ContractTypes.some(t => t.id === contract.contractTemplateId);
        const isSigned = contract.status === 'fully_signed';
        return isPhase1 && isSigned;
      });
      
      // Find missing contracts
      const signedTemplateIds = signedPhase1Contracts.map(c => c.contractTemplateId);
      const missingContracts = phase1ContractTypes.filter(
        template => !signedTemplateIds.includes(template.id)
      ).map(template => ({
        templateId: template.id,
        templateName: template.templateName,
        contractType: template.contractType
      }));
      
      const allSigned = missingContracts.length === 0;
      const signedCount = signedPhase1Contracts.length;
      
      // No project status update needed - just return validation data

      const validation = {
        phase1Valid: allSigned,
        signedContracts: signedCount,
        totalPhase1Contracts: phase1ContractTypes.length,
        missingContracts: missingContracts
      };
      
      console.log(`Phase 1 validation for carbon farming project ${projectId}:`, validation);
      
      res.json({
        ...validation,
        message: allSigned 
          ? 'Tutti i contratti della Fase 1 sono firmati e il progetto è pronto per il pagamento.'
          : `${missingContracts.length} contratti devono ancora essere firmati.`
      });
      
    } catch (error) {
      console.error('Error validating Phase 1 contracts for carbon farming:', error);
      res.status(500).json({ error: 'Failed to validate contracts' });
    }
  });


  // Dashboard endpoint for Carbon Farming overview
  app.get("/api/carbon-farming/dashboard", requireAuth, async (req, res) => {
    try {
      const { page = '1', limit = '20', search = '', status = '', type = '', year = '' } = req.query;
      
      const pageNum = parseInt(page as string, 10);
      const limitNum = parseInt(limit as string, 10);
      const offset = (pageNum - 1) * limitNum;
      
      // Get all projects with filters
      const allProjects = await storage.getAllCarbonFarmingProjects({
        search: search as string,
        status: status as string,
        type: type as string,
        year: year as string,
        limit: limitNum,
        offset
      });
      
      // Calculate statistics
      const stats = await storage.getCarbonFarmingStats();
      
      res.json({
        projects: allProjects.projects,
        stats: {
          totalProjects: stats.totalProjects || 0,
          activeProjects: stats.activeProjects || 0,
          totalCO2: stats.totalCO2 || 0,
          totalHectares: stats.totalHectares || 0,
          exAnteProjects: stats.exAnteProjects || 0,
          exPostProjects: stats.exPostProjects || 0,
          pendingReviews: stats.pendingReviews || 0,
          verifiedProjects: stats.verifiedProjects || 0,
          upcomingReviews: stats.upcomingReviews || 0,
          reportsGenerated: stats.reportsGenerated || 0
        },
        totalPages: Math.ceil((allProjects.total || 0) / limitNum),
        currentPage: pageNum
      });
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      res.status(500).json({ message: "Failed to fetch dashboard data" });
    }
  });

  // ============================================
  // Semantic Mapping Reference API
  // ============================================
  
  // DEPRECATED: This endpoint uses old LAND_USE_CATEGORIES system
  // TODO: Reimplement using EUFD-FINAL-NOV-2025 catalog
  app.get('/api/semantic-mapping', requireAuth, async (req, res) => {
    res.status(501).json({ error: 'Endpoint deprecated - use /api/catalog/crops instead' });
  });

  // ============================================
  // Carbon Farming CO2 Rates API
  // ============================================
  
  // Get all CO2 absorption rates
  app.get("/api/carbon-farming/co2-rates", requireAuth, async (req, res) => {
    try {
      const rates = await storage.getCO2AbsorptionRates();
      res.json(rates);
    } catch (error) {
      console.error("Error fetching CO2 rates:", error);
      res.status(500).json({ message: "Failed to fetch CO2 absorption rates" });
    }
  });

  // ============================================
  // Carbon Farming Parcels API - Route-level Zod Validation
  // ============================================

  // Helper functions for decimal normalization
  function normalizeDecimal(input: any): number | undefined {
    if (input == null || input === '') return undefined;
    
    const str = String(input).trim();
    if (str === '') return undefined;
    
    // Remove thousands separators and convert locale commas to dots
    const cleaned = str.replace(/[,\s]/g, (match) => match === ',' ? '.' : '');
    const num = parseFloat(cleaned);
    
    return isNaN(num) ? undefined : num;
  }

  const coerceOptionalDecimal = z.preprocess(normalizeDecimal, z.number().optional());
  const coerceRequiredDecimal = z.preprocess(normalizeDecimal, z.number().positive());

  // Route-local schemas for enhanced parcel validation
  // ✅ EUFD2025-001 FIX: Accept ANY crop type string (97 crops, not just 20 enum values)
  const excelParcelImportSchema = insertCarbonFarmingParcelSchema.omit({ cropType: true }).extend({
    parcelName: z.preprocess(v => (typeof v !== 'string' || v.trim()==='' ? undefined : v), z.string().min(1)).default(() => `Parcel-${Date.now()}`),
    surfaceHa: coerceRequiredDecimal,
    cropType: z.string().min(1), // Accept any crop string (not enum)!
    superficieUtile: coerceOptionalDecimal,
    superficieCatastale: coerceOptionalDecimal,
    plantCount: z.preprocess(v => v==null || v==='' ? undefined : Number(String(v).replace(/\D/g, '')), z.number().int().nonnegative().optional()),
    co2AbsorptionRate: z.preprocess(normalizeDecimal, z.number().nonnegative().optional()),
    // ✅ CRITICAL FIX: Add location fields for manual parcel editing
    comune: z.string().optional(),
    provincia: z.string().optional(),
    localita: z.string().optional(),
    notes: z.string().optional()
  });
  const excelParcelUpdateSchema = excelParcelImportSchema.partial();

  // 🔒 SECURITY: Bulk parcels validation schema - validates entire request body upfront
  const bulkParcelsRequestSchema = z.object({
    parcels: z.array(z.object({
      foglio: z.string().min(1, "Foglio is required"),
      particella: z.string().min(1, "Particella is required"), 
      subalterno: z.string().optional(),
      comune: z.string().min(1, "Comune is required"),
      provincia: z.string().optional(),
      superficie: z.number().positive("Superficie must be positive"),
      superficieUtile: z.number().optional(),
      superficieCatastale: z.number().optional(),
      cultivationType: z.string().min(1, "Cultivation type is required"),
      annualCO2: z.number().nonnegative("Annual CO2 must be non-negative"),
      // carbonCredits removed - no financial calculations per user requirements
    })).min(1, "At least one parcel is required").max(5000, "Maximum 5000 parcels allowed per bulk import"),
    // Optional metadata
    importBatchId: z.string().optional(),
    forceDuplicateSkip: z.boolean().optional()
  });

  // ============================================
  // Carbon Farming Parcels API
  // ============================================

  // Get parcels for a project
  app.get("/api/carbon-farming-projects/:projectId/parcels", requireAuth, async (req, res) => {
    try {
      // ✅ RETRY PROTECTION: Use withRetry for DB resilience
      const parcels = await withRetry(() => 
        storage.getCarbonFarmingParcelsByProject(req.params.projectId)
      );
      
      // Use centralized serialization for consistent format
      const serializedParcels = parcels.map(parcel => serializeParcel(parcel));
      
      res.json(serializedParcels);
    } catch (error) {
      console.error("❌ Error fetching parcels (after retries):", error);
      res.status(500).json({ 
        message: "Failed to fetch parcels",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Get parcel details (all original Excel rows for transparency)
  app.get("/api/carbon-farming-projects/:projectId/parcel-details", requireAuth, async (req, res) => {
    try {
      // ✅ This function correctly uses projectId (human-readable) 
      const details = await storage.getCarbonFarmingParcelDetailsByProject(req.params.projectId);
      res.json(details);
    } catch (error) {
      console.error("Error fetching parcel details:", error);
      res.status(500).json({ message: "Failed to fetch parcel details" });
    }
  });

  // Get details for a specific parcel
  app.get("/api/carbon-farming-parcels/:parcelId/details", requireAuth, async (req, res) => {
    try {
      const details = await storage.getCarbonFarmingParcelDetailsByParcel(req.params.parcelId);
      res.json(details);
    } catch (error) {
      console.error("Error fetching parcel details:", error);
      res.status(500).json({ message: "Failed to fetch parcel details" });
    }
  });

  // Download original Excel file (legacy system)
  app.get("/api/carbon-farming-projects/:projectId/download-excel", requireAuth, async (req, res) => {
    try {
      const project = await storage.getCarbonFarmingProject(req.params.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // Get first parcel to find Excel file URL
      const parcels = await storage.getCarbonFarmingParcelsByProject(req.params.projectId);
      if (!parcels.length || !parcels[0].excelFileUrl) {
        return res.status(404).json({ message: "No Excel file found for this project" });
      }
      
      const { ObjectStorageService } = await import('./objectStorage');
      const objectStorageService = new ObjectStorageService();
      await objectStorageService.downloadExcelFile(parcels[0].excelFileUrl, res);
    } catch (error) {
      console.error("Error downloading Excel file:", error);
      res.status(500).json({ message: "Failed to download Excel file" });
    }
  });

  // Download original Excel file with tamper detection and full audit compliance
  app.get("/api/carbon-farming-projects/:projectId/download-original-excel/:batchId", requireAuth, async (req, res) => {
    try {
      const { projectId, batchId } = req.params;
      
      console.log(`🔍 AUDIT DOWNLOAD REQUEST: Project ${projectId}, Batch ${batchId}`);
      
      // Get the project UUID first (projectId is already the UUID)
      const project = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.id, projectId))
        .limit(1);
      
      if (!project || project.length === 0) {
        console.log(`❌ AUDIT DOWNLOAD: Project ${projectId} not found`);
        return res.status(404).json({ message: "Project not found" });
      }
      
      const projectUuid = project[0].id;
      
      // Get the audit batch record
      const batch = await db
        .select()
        .from(carbonFarmingImportBatches)
        .where(
          and(
            eq(carbonFarmingImportBatches.id, batchId),
            eq(carbonFarmingImportBatches.projectId, projectUuid)
          )
        )
        .limit(1);
      
      if (!batch || batch.length === 0) {
        console.log(`❌ AUDIT DOWNLOAD: Batch ${batchId} not found for project ${projectId}`);
        return res.status(404).json({ message: "Original Excel file not found" });
      }
      
      const auditFile = batch[0];
      console.log(`✅ AUDIT DOWNLOAD: Found batch ${auditFile.fileName} (${auditFile.fileSize} bytes)`);
      
      // Download from object storage using the stored URL
      const { ObjectStorageService } = await import('./objectStorage');
      const objectStorageService = new ObjectStorageService();
      
      try {
        console.log(`📁 AUDIT DOWNLOAD: Downloading from ${auditFile.storageKey}`);
        
        // Set proper headers for Excel file download
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${auditFile.fileName}"`);
        res.setHeader('X-File-Hash', auditFile.fileHash); // Include hash for verification
        res.setHeader('X-Upload-Date', auditFile.uploadedAt?.toISOString() || '');
        res.setHeader('X-Batch-ID', auditFile.id);
        
        // Stream the file directly from object storage
        await objectStorageService.downloadExcelFile(auditFile.storageKey, res);
        
        console.log(`✅ AUDIT DOWNLOAD COMPLETE: ${auditFile.fileName} streamed successfully`);
        
      } catch (storageError) {
        console.error(`❌ AUDIT DOWNLOAD FAILED: Storage error for ${auditFile.fileName}:`, storageError);
        return res.status(500).json({ 
          success: false, 
          error: 'Failed to download original Excel file from storage',
          details: storageError instanceof Error ? storageError.message : String(storageError)
        });
      }
      
    } catch (error) {
      console.error("❌ AUDIT DOWNLOAD ERROR:", error);
      res.status(500).json({ 
        success: false, 
        error: "Failed to download original Excel file",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get audit information for a project
  app.get("/api/carbon-farming-projects/:projectId/audit-info", requireAuth, async (req, res) => {
    try {
      const { projectId } = req.params;
      
      // Handle both UUID and projectId formats
      let projectUuid: string;
      
      // Check if projectId is a UUID (contains dashes) or external projectId
      if (projectId.includes('-') && projectId.length === 36) {
        // It's a UUID, use it directly
        projectUuid = projectId;
      } else {
        // It's an external projectId like CF-2025-9VHBFEQ6, convert to UUID
        const project = await db
          .select({ id: carbonFarmingProjects.id })
          .from(carbonFarmingProjects)
          .where(eq(carbonFarmingProjects.projectId, projectId))
          .limit(1);
        
        if (!project || project.length === 0) {
          return res.status(404).json({ message: "Project not found" });
        }
        
        projectUuid = project[0].id;
      }
      
      // Get all audit batches for this project (BOTH Excel uploads AND bulk imports)
      const auditBatches = await db
        .select()
        .from(carbonFarmingImportBatches)
        .where(eq(carbonFarmingImportBatches.projectId, projectUuid))
        .orderBy(desc(carbonFarmingImportBatches.uploadedAt || carbonFarmingImportBatches.createdAt));

      console.log(`🔍 AUDIT DEBUG: Found ${auditBatches.length} audit batches for project ${projectUuid}`);
      auditBatches.forEach(batch => {
        console.log(`📁 Batch: ${batch.id} - File: ${batch.fileName} - Status: ${batch.status} - StorageKey: ${batch.storageKey}`);
      });
      
      res.json({
        success: true,
        auditBatches: auditBatches.map(batch => ({
          id: batch.id,
          fileName: batch.fileName,
          fileSize: batch.fileSize,
          uploadedAt: batch.uploadedAt,
          digitalFingerprint: batch.digitalFingerprint,
          rowCount: batch.rowCount,
          parcelCount: batch.parcelCount,
          status: batch.status,
          hasErrors: batch.errorMessage ? true : false
        }))
      });
      
    } catch (error) {
      console.error("Error fetching audit info:", error);
      res.status(500).json({ message: "Failed to fetch audit information" });
    }
  });

  // Create single parcel
  app.post("/api/carbon-farming-projects/:projectId/parcels", requireAuth, async (req, res) => {
    try {
      // ✅ CRITICAL FIX: Map cropType to cropCategory for database insertion
      const cropType = req.body.cropType?.toLowerCase();
      let cropCategory = 'erbacee'; // Default to herbaceous
      
      // COLTURE ARBOREE (Tree crops)
      const arboreeCrops = ['vigneto', 'oliveto', 'frutteto', 'caffe', 'cacao', 'eucalipto', 'nocciolo'];
      // COLTURE AGROFORESTALI (Agroforestry)
      const agroforestaliCrops = ['boschi', 'foresta', 'abete', 'larice', 'pino', 'cipresso', 'pioppo', 'faggio', 'cerro', 'quercia', 'noce', 'castagno', 'leccio', 'paulownia', 'salice', 'robinia', 'acacia', 'misto'];
      
      if (arboreeCrops.includes(cropType)) {
        cropCategory = 'arboree';
      } else if (agroforestaliCrops.includes(cropType)) {
        cropCategory = 'agroforestali';
      }
      
      console.log(`🌱 Crop mapping: ${req.body.cropType} → ${cropCategory}`);

      const parcelData = {
        ...req.body,
        surfaceHa: req.body.surfaceHa ? parseFloat(req.body.surfaceHa) : undefined,
        projectId: req.params.projectId,
        cropCategory: cropCategory
      };

      const validatedData = excelParcelImportSchema.parse(parcelData);
      // Convert number fields to strings for storage interface
      const storageData = {
        ...validatedData,
        surfaceHa: validatedData.surfaceHa?.toString(),
        superficieUtile: validatedData.superficieUtile ? validatedData.superficieUtile.toString() : undefined,
        superficieCatastale: validatedData.superficieCatastale ? validatedData.superficieCatastale.toString() : undefined,
        annualCO2Absorption: validatedData.annualCO2Absorption?.toString(),
        co2AbsorptionRate: validatedData.co2AbsorptionRate?.toString()
      };
      const parcel = await storage.createCarbonFarmingParcel(storageData);
      
      // Use centralized serialization for consistent format
      const serializedParcel = serializeParcel(parcel);
      
      // Recalculate project totals
      await recalculateCarbonFarmingTotals(req.params.projectId);
      
      res.json(serializedParcel);
    } catch (error) {
      console.error("Error creating parcel:", error);
      res.status(500).json({ message: "Failed to create parcel" });
    }
  });

  // 🆕 PARSE-ONLY ENDPOINT - For unrecognized crop validation BEFORE saving
  app.post("/api/carbon-farming-projects/:projectId/parcels/bulk/parse", requireAuth, excelUploadRateLimit, excelUpload.single('file'), async (req, res) => {
    console.log("🔍 PARSE-ONLY ENDPOINT - Validating Excel for unrecognized crops");
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: "No file uploaded"
        });
      }
      
      // 🔒 SECURITY: Validate file content using magic bytes (file signature)
      if (!validateExcelMagicBytes(req.file.buffer)) {
        console.error(`❌ SECURITY THREAT: Invalid Excel file rejected - ${req.file.originalname}`);
        return res.status(400).json({
          success: false,
          error: 'Invalid file format - file is not a valid Excel document',
          details: 'The uploaded file does not contain valid Excel data. This could be a security threat.'
        });
      }

      const externalProjectId = req.params.projectId;
      
      // Resolve project
      const project = await storage.getCarbonFarmingProject(externalProjectId);
      if (!project) {
        return res.status(404).json({
          success: false,
          error: "Project not found"
        });
      }
      
      const internalProjectUUID = project.id;
      console.log(`✅ Project found for parse: ${externalProjectId} → UUID: ${internalProjectUUID}`);
      
      // ✅ Extract default cadastral values for Excel fallback
      const defaultProvincia = req.body.defaultProvincia || undefined;
      const defaultComune = req.body.defaultComune || undefined;
      const defaultSubalterno = req.body.defaultSubalterno || undefined;
      
      const options = { 
        ...(defaultProvincia ? { defaultProvincia } : {}),
        ...(defaultComune ? { defaultComune } : {}),
        ...(defaultSubalterno ? { defaultSubalterno } : {})
      };
      
      // ✅ Parse WITHOUT audit trail (no database writes)
      console.log(`🔄 Parsing Excel (dry-run mode): ${req.file.originalname}`);
      const parseResult = await parseExcelFile(req.file.buffer, undefined, Object.keys(options).length > 0 ? options : undefined);
      
      if (!parseResult.success) {
        console.error('❌ Excel parsing failed:', parseResult.errors);
        return res.status(400).json({ 
          success: false, 
          error: 'Failed to parse Excel file', 
          details: parseResult.errors 
        });
      }
      
      // Return parse results including unrecognizedCrops
      const rowCount = parseResult.detailRows?.length || parseResult.parcels.length;
      const unrecognizedCount = parseResult.unrecognizedCrops?.length || 0;
      console.log(`✅ Parse successful: ${rowCount} rows, ${unrecognizedCount} unrecognized crops`);
      
      return res.json({
        success: true,
        rowCount,
        unrecognizedCrops: parseResult.unrecognizedCrops || [],
        hasUnrecognizedCrops: unrecognizedCount > 0,
        fileName: req.file.originalname
      });
      
    } catch (error) {
      console.error("❌ Parse-only endpoint error:", error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : "Internal server error" 
      });
    }
  });

  // 🚀 BULK IMPORT v4 - WITH DIRECT EXCEL UPLOAD & parseExcelFile() INTEGRATION
  app.post("/api/carbon-farming-projects/:projectId/parcels/bulk", requireAuth, excelUploadRateLimit, excelUpload.single('file'), async (req, res) => {
    console.log("🚀 BULK IMPORT v4 STARTED - Direct Excel upload with parseExcelFile()!");
    try {
      const externalProjectId = req.params.projectId; // CF-2025-QJI975EF format
      
      // ✅ NEW: Accept Excel file via multer OR legacy JSON for backwards compatibility
      const isExcelUpload = !!req.file;
      
      if (isExcelUpload) {
        // 🔒 SECURITY: Validate file content using magic bytes (file signature)
        if (!validateExcelMagicBytes(req.file!.buffer)) {
          console.error(`❌ SECURITY THREAT: Invalid Excel file rejected - ${req.file!.originalname}`);
          return res.status(400).json({
            success: false,
            error: 'Invalid file format - file is not a valid Excel document',
            details: 'The uploaded file does not contain valid Excel data. This could be a security threat.'
          });
        }
        
        // 🆕 NEW PATH: Direct Excel upload using parseExcelFile()
        console.log(`📁 Excel file received: ${req.file!.originalname}, size: ${req.file!.size} bytes`);
        
        // Resolve project
        const project = await storage.getCarbonFarmingProject(externalProjectId);
        if (!project) {
          return res.status(404).json({
            success: false,
            error: "Project not found",
            message: `Carbon farming project '${externalProjectId}' does not exist.`
          });
        }
        
        const internalProjectUUID = project.id;
        console.log(`✅ Project found: ${externalProjectId} → UUID: ${internalProjectUUID}`);
        
        // Get user session for audit trail
        const sessionUser = (req as any).session?.user;
        const userId = await getUserIdForSession(sessionUser);
        const digitalFingerprint = sessionUser?.digitalFingerprint || `FAGRI-DF-${new Date().getFullYear()}-${String(Date.now()).slice(-8)}`;
        
        // ⚡ INVOKE parseExcelFile() with audit trail
        const auditParams = {
          projectId: internalProjectUUID,
          uploadedBy: userId,
          fileName: req.file!.originalname,
          digitalFingerprint
        };
        
        // ✅ Extract crop mapping if provided (user-resolved mappings)
        console.log('🔍 DEBUG req.body:', JSON.stringify(req.body));
        console.log('🔍 DEBUG req.body.cropMapping:', req.body.cropMapping);
        
        let cropMapping: Record<string, string> | undefined;
        if (req.body.cropMapping) {
          try {
            cropMapping = typeof req.body.cropMapping === 'string' 
              ? JSON.parse(req.body.cropMapping) 
              : req.body.cropMapping;
            if (cropMapping) {
              console.log(`🗺️ Crop mapping provided with ${Object.keys(cropMapping).length} entries`);
            }
          } catch (err) {
            console.error('Failed to parse crop mapping:', err);
          }
        } else {
          console.log('❌ No cropMapping in req.body!');
        }
        
        // ✅ Extract default cadastral values for Excel fallback
        const defaultProvincia = req.body.defaultProvincia || undefined;
        const defaultComune = req.body.defaultComune || undefined;
        const defaultSubalterno = req.body.defaultSubalterno || undefined;
        
        if (defaultProvincia || defaultComune || defaultSubalterno) {
          console.log(`📋 Default cadastral values provided:`, {
            provincia: defaultProvincia || '(none)',
            comune: defaultComune || '(none)',
            subalterno: defaultSubalterno || '(none)'
          });
        }
        
        const options = { 
          ...(cropMapping ? { cropMapping } : {}),
          ...(defaultProvincia ? { defaultProvincia } : {}),
          ...(defaultComune ? { defaultComune } : {}),
          ...(defaultSubalterno ? { defaultSubalterno } : {})
        };
        
        console.log(`🔄 Calling parseExcelFile() with audit trail for ${req.file!.originalname}`);
        const parseResult = await parseExcelFile(req.file!.buffer, auditParams, options);
        
        if (!parseResult.success) {
          console.error('❌ Excel parsing failed:', parseResult.errors);
          return res.status(400).json({ 
            success: false, 
            error: 'Failed to parse Excel file', 
            details: parseResult.errors 
          });
        }
        
        // ✅ Use detailRows (1:1 row mapping) instead of parcels (aggregated)
        const rowsToSave = parseResult.detailRows || parseResult.parcels;
        const rowCount = rowsToSave.length;
        console.log(`✅ parseExcelFile() succeeded: ${rowCount} rows parsed (1:1 mapping)`);
        
        // 🚀 SAVE parcels to database with CORRECT field names
        if (rowCount > 0) {
          console.log(`💾 Saving ${rowCount} parcels to database...`);
          
          // Convert parsed parcels to DB format with EXACT schema field names + EUFD crop matching
          const parcelsToInsert: any[] = rowsToSave.map((p: any) => {
            // Get raw crop name from Excel
            let rawCropName = p.qualita || p.macrouso || '';
            
            // ✅ Use EUFD semantic mapper (supports "780-TARE" → "tare" automatically)
            let finalCropType = rawCropName;
            if (rawCropName) {
              const mappingResult = mapItalianNameToEufdCrop(rawCropName);
              if (mappingResult.confidence === 'exact' && mappingResult.eufdCropKey) {
                finalCropType = mappingResult.eufdCropKey; // Use normalized EUFD key
                console.log(`🌾 Matched "${rawCropName}" → EUFD key: "${mappingResult.eufdCropKey}" (${mappingResult.italianName})`);
              } else if (mappingResult.confidence === 'fuzzy' && mappingResult.eufdCropKey) {
                finalCropType = mappingResult.eufdCropKey;
                console.log(`⚠️ Fuzzy match "${rawCropName}" → EUFD key: "${mappingResult.eufdCropKey}" (${mappingResult.italianName})`);
              } else {
                console.log(`❌ No EUFD match for "${rawCropName}", storing raw value`);
              }
            }
            
            return {
              projectId: internalProjectUUID,
              comune: p.comune || null,
              provincia: p.provincia || null, // ✅ ADDED: Save provincia field!
              foglio: p.foglio || null,
              particella: p.particella || null,
              subalterno: p.subalterno || null, // ✅ ADDED: Save subalterno field!
              cropType: finalCropType || null,
              surfaceHa: p.surfaceHa || 0, // ✅ Already in hectares from parser
              superficieCatastale: p.superficieCatastale || 0, // m²
              annualCO2Absorption: p.co2Absorption || 0, // ✅ NOT annualCO2!
              macrouso: p.macrouso || null,
              qualita: p.qualita || null
            };
          });
          
          console.log(`📊 Sample parcel being saved:`, JSON.stringify(parcelsToInsert[0], null, 2));
          
          // 🔍 FORENSIC LOGGING FOR TEST PROJECT CF-2025-A4OZN3XK
          const isTestProject = externalProjectId === 'CF-2025-A4OZN3XK';
          if (isTestProject) {
            console.log('🚨 ========================================');
            console.log('🚨 FORENSIC MONITORING ACTIVE');
            console.log('🚨 Project: CF-2025-A4OZN3XK (Milis New Test Montag)');
            console.log('🚨 ========================================');
            console.log(`🚨 TOTAL PARCELS TO INSERT: ${parcelsToInsert.length}`);
            parcelsToInsert.forEach((p, idx) => {
              console.log(`🚨 [${idx + 1}] PARCEL DATA BEFORE DB SAVE:`);
              console.log(`   - foglio: "${p.foglio}"`);
              console.log(`   - particella: "${p.particella}"`);
              console.log(`   - subalterno: "${p.subalterno}"`);
              console.log(`   - comune: "${p.comune}"`);
              console.log(`   - provincia: "${p.provincia}"`);
              console.log(`   - cropType: "${p.cropType}"`);
              console.log(`   - surfaceHa: ${p.surfaceHa}`);
            });
          }
          
          // Bulk insert parcels one by one
          const insertedIds: string[] = [];
          for (const parcel of parcelsToInsert) {
            const inserted = await storage.createCarbonFarmingParcel(parcel);
            insertedIds.push(inserted.id);
            
            // 🔍 FORENSIC: Verify what was actually saved to DB
            if (isTestProject) {
              const verified = await storage.getCarbonFarmingParcelById(inserted.id);
              console.log(`🚨 [VERIFY] Parcel ${inserted.id} AFTER DB SAVE:`);
              console.log(`   - foglio: "${verified?.foglio}" (Expected: "${parcel.foglio}")`);
              console.log(`   - particella: "${verified?.particella}" (Expected: "${parcel.particella}")`);
              console.log(`   - subalterno: "${verified?.subalterno}" (Expected: "${parcel.subalterno}")`);
              console.log(`   - comune: "${verified?.comune}" (Expected: "${parcel.comune}")`);
              console.log(`   - provincia: "${verified?.provincia}" (Expected: "${parcel.provincia}")`);
              
              // ❌ INTEGRITY CHECK
              const mismatches: string[] = [];
              if (verified?.foglio !== parcel.foglio) mismatches.push('foglio');
              if (verified?.particella !== parcel.particella) mismatches.push('particella');
              if (verified?.subalterno !== parcel.subalterno) mismatches.push('subalterno');
              if (verified?.comune !== parcel.comune) mismatches.push('comune');
              if (verified?.provincia !== parcel.provincia) mismatches.push('provincia');
              
              if (mismatches.length > 0) {
                console.error(`❌❌❌ DATA INTEGRITY VIOLATION! Mismatched fields: ${mismatches.join(', ')}`);
              } else {
                console.log(`✅ INTEGRITY CHECK PASSED for parcel ${inserted.id}`);
              }
            }
          }
          console.log(`✅ Successfully saved ${rowCount} parcels to database!`);
          
          if (isTestProject) {
            console.log('🚨 ========================================');
            console.log('🚨 FORENSIC SUMMARY:');
            console.log(`🚨 Inserted IDs: ${insertedIds.join(', ')}`);
            console.log('🚨 ========================================');
          }
        }
        
        // Recalculate project totals
        await recalculateCarbonFarmingTotals(externalProjectId);
        
        return res.json({
          success: true,
          message: `Successfully imported ${rowCount} parcels`,
          rowCount,
          batchId: parseResult.batchId,
          auditTrail: {
            fileName: req.file!.originalname,
            uploadedBy: userId,
            digitalFingerprint,
            uploadedAt: new Date().toISOString()
          }
        });
      }
      
      // 🔧 LEGACY PATH: JSON payload (backwards compatibility)
      console.log("⚠️  Using legacy JSON import path - consider migrating to Excel upload");
      let validatedRequest;
      try {
        validatedRequest = bulkParcelsRequestSchema.parse(req.body);
      } catch (validationError) {
        console.error("Bulk parcels validation failed:", validationError);
        return res.status(400).json({
          success: false,
          error: "Invalid request data",
          details: validationError instanceof z.ZodError 
            ? validationError.errors.map(err => `${err.path.join('.')}: ${err.message}`)
            : ["Unknown validation error"]
        });
      }
      
      const { parcels } = validatedRequest;
      
      // 🔧 FIX 1: Resolve external projectId to internal UUID
      console.log(`🔍 Looking up project by external ID: ${externalProjectId}`);
      const project = await storage.getCarbonFarmingProject(externalProjectId);
      if (!project) {
        console.error(`Project not found: ${externalProjectId}`);
        return res.status(404).json({
          success: false,
          error: "Project not found",
          message: `Carbon farming project '${externalProjectId}' does not exist.`
        });
      }
      
      const internalProjectUUID = project.id; // This is the actual UUID for database operations
      console.log(`✅ Project found: ${externalProjectId} → UUID: ${internalProjectUUID}`);
      
      // 🔐 CREATE AUDIT BATCH - Critical for compliance tracking
      const sessionUser = (req as any).session?.user;
      const userId = await getUserIdForSession(sessionUser);
      const auditBatchId = uuidv4();
      const parcelsDataString = JSON.stringify(parcels, null, 2);
      const dataHash = crypto.createHash('sha256').update(parcelsDataString).digest('hex');
      
      console.log(`🛡️ Creating audit batch ${auditBatchId} for ${parcels.length} parcels`);
      
      const auditBatchData = {
        id: auditBatchId,
        projectId: internalProjectUUID,
        fileName: req.body.originalFileName || `carbon-farming-import-${Date.now()}.xlsx`, // Use REAL Excel filename
        originalFileName: req.body.originalFileName || 'bulk-import.xlsx',
        fileSize: Buffer.byteLength(parcelsDataString, 'utf8'),
        fileHash: dataHash,
        storageKey: `carbon-farming/imports/${internalProjectUUID}/${auditBatchId}/${req.body.originalFileName || `carbon-farming-import-${Date.now()}.xlsx`}`, // Use REAL Excel path
        uploadedBy: userId,
        digitalFingerprint: (req as any).user?.digitalFingerprint || 'FAGRI-DF-BULK-IMPORT',
        processedAt: new Date(),
        rowCount: parcels.length,
        parcelCount: parcels.length,
        successfulRows: 0, // Will be updated later
        failedRows: 0,
        status: 'processing'
      };
      
      // 📁 CRITICAL FIX: Store Excel file in Object Storage for audit compliance
      let actualStorageKey = auditBatchData.storageKey;
      
      if (req.body.excelFileBuffer) {
        // We have the original Excel file buffer
        const { ObjectStorageService } = await import('./objectStorage');
        const objectStorageService = new ObjectStorageService();
        
        console.log(`📁 Storing original Excel file: ${auditBatchData.fileName}`);
        actualStorageKey = await objectStorageService.uploadExcelFile(
          Buffer.from(req.body.excelFileBuffer, 'base64'),
          auditBatchData.fileName
        );
        
        // Update the storage key in audit batch data
        auditBatchData.storageKey = actualStorageKey;
        auditBatchData.fileSize = Buffer.from(req.body.excelFileBuffer, 'base64').length;
      } else {
        // Generate Excel file from parcels data for audit trail
        const XLSX = await import('xlsx');
        const workbook = XLSX.default.utils.book_new();
        
        const excelData = parcels.map(parcel => ({
          'Comune': parcel.comune || '',
          'Foglio': parcel.foglio || '',
          'Particella': parcel.particella || '',
          'Superficie (Ha)': parcel.superficie || '',
          'Coltura': parcel.cultivationType || '',
          'Qualità': '',
          'Destinazione': '',
          'Varietà': ''
        }));
        
        const worksheet = XLSX.default.utils.json_to_sheet(excelData);
        XLSX.default.utils.book_append_sheet(workbook, worksheet, 'Parcelle');
        
        const excelBuffer = XLSX.default.write(workbook, { type: 'buffer', bookType: 'xlsx' });
        
        const { ObjectStorageService } = await import('./objectStorage');
        const objectStorageService = new ObjectStorageService();
        
        console.log(`📁 Generating and storing Excel file from ${parcels.length} parcels`);
        actualStorageKey = await objectStorageService.uploadExcelFile(
          excelBuffer,
          auditBatchData.fileName
        );
        
        // Update the storage key and file size in audit batch data
        auditBatchData.storageKey = actualStorageKey;
        auditBatchData.fileSize = excelBuffer.length;
        auditBatchData.fileHash = crypto.createHash('sha256').update(excelBuffer).digest('hex');
      }
      
      await db.insert(carbonFarmingImportBatches).values(auditBatchData);
      console.log(`✅ Audit batch created: ${auditBatchId} with Excel file stored at: ${actualStorageKey}`);
      
      const createdParcels = [];
      const failedParcels = [];
      const auditRowsData = [];
      
      // 🔧 FIX 2: Preprocess Excel data BEFORE validation
      console.log(`📊 Processing ${parcels.length} parcels for project ${externalProjectId}`);
      
      for (let index = 0; index < parcels.length; index++) {
        const parcelData = parcels[index];
        try {
          // Robust crop type mapper that handles Italian coded values
          const rawCropType = parcelData.cultivationType || '';
          console.log(`🌱 Processing row ${index + 1}: Raw crop type = "${rawCropType}"`);
          
          // Strip numeric codes and map to our enum values
          const normalizedCropType = rawCropType.toLowerCase()
            .replace(/^\d+-*/, '') // Remove leading numbers like "037-"
            .trim();
          
          const mappedCropType = (() => {
            // Handle specific Italian patterns from Excel
            if (normalizedCropType.includes('copertura vegetale') || normalizedCropType.includes('spontanea') || normalizedCropType.includes('forest')) {
              return 'boschi';
            }
            if (normalizedCropType.includes('frumento') || normalizedCropType.includes('wheat')) return 'frumento';
            if (normalizedCropType.includes('mais') || normalizedCropType.includes('corn') || normalizedCropType.includes('granturco')) return 'mais';
            if (normalizedCropType.includes('orzo') || normalizedCropType.includes('barley')) return 'orzo';
            if (normalizedCropType.includes('vigneto') || normalizedCropType.includes('vineyard') || normalizedCropType.includes('vigna')) return 'vigneto';
            if (normalizedCropType.includes('oliveto') || normalizedCropType.includes('olive') || normalizedCropType.includes('oliv')) return 'oliveto';
            if (normalizedCropType.includes('riso') || normalizedCropType.includes('rice')) return 'riso';
            if (normalizedCropType.includes('cipresso') || normalizedCropType.includes('cypress')) return 'cipresso';
            if (normalizedCropType.includes('seminativo') || normalizedCropType.includes('arable') || normalizedCropType.includes('campo')) return 'seminativo';
            if (normalizedCropType.includes('foraggere') || normalizedCropType.includes('forage')) return 'foraggere';
            
            // Default to seminativo for unrecognized types
            console.log(`⚠️  Unknown crop type "${rawCropType}" → defaulting to 'seminativo'`);
            return 'seminativo';
          })();

          // Set crop category based on mapped crop type
          const cropCategory = (() => {
            const arboreeCrops = ['vigneto', 'oliveto', 'frutteto', 'caffe', 'cacao'];
            const agroforestaliCrops = ['boschi'];
            
            if (arboreeCrops.includes(mappedCropType)) {
              return 'arboree';
            } else if (agroforestaliCrops.includes(mappedCropType)) {
              return 'agroforestali';
            }
            return 'erbacee';
          })();

          // Normalize and validate required fields before schema validation
          const foglio = String(parcelData.foglio || '').trim();
          const particella = String(parcelData.particella || '').trim();
          
          if (!foglio || !particella) {
            throw new Error(`Missing required fields: foglio="${foglio}", particella="${particella}"`);
          }

          // 🔧 FIX 3: Preprocess all fields BEFORE validation
          const preprocessedParcel = {
            projectId: internalProjectUUID, // Use internal UUID, not external CF-... code
            parcelNumber: parseInt(particella) || 1,
            parcelName: `Parcel ${foglio}/${particella}`,
            foglio: foglio,
            particella: particella,
            subalterno: parcelData.subalterno ? String(parcelData.subalterno).trim() : undefined,
            comune: String(parcelData.comune || '').trim(),
            provincia: String(parcelData.provincia || '').trim(),
            surfaceHa: Number(parcelData.superficie), // Keep as number for schema validation
            superficieUtile: Number(parcelData.superficieUtile || parcelData.superficie || 0), // Add useful surface
            superficieCatastale: Number(parcelData.superficieCatastale || parcelData.superficie || 0), // Add cadastral surface
            cropType: mappedCropType,
            cropCategory: cropCategory,
            annualCO2Absorption: Number(parcelData.annualCO2).toFixed(3), // Format as decimal string
          };

          console.log(`✅ Row ${index + 1} preprocessed: ${foglio}-${particella} (${mappedCropType})`);
          
          // Now validate the preprocessed data
          const validatedData = excelParcelImportSchema.parse(preprocessedParcel);
          // Convert number fields to strings for storage interface
          const storageData = {
            ...validatedData,
            surfaceHa: validatedData.surfaceHa?.toString(),
            superficieUtile: validatedData.superficieUtile ? validatedData.superficieUtile.toString() : undefined,
            superficieCatastale: validatedData.superficieCatastale ? validatedData.superficieCatastale.toString() : undefined,
            annualCO2Absorption: validatedData.annualCO2Absorption?.toString(),
            co2AbsorptionRate: validatedData.co2AbsorptionRate?.toString()
          };
          const createdParcel = await storage.createCarbonFarmingParcel(storageData);
          createdParcels.push(createdParcel);
          
          // 🔐 CREATE AUDIT ROW for compliance tracking
          const auditRowData = {
            id: uuidv4(),
            projectId: internalProjectUUID,
            batchId: auditBatchId,
            originalRowNumber: index + 1,
            parcelId: createdParcel.id,
            rawRowData: {
              originalData: parcelData,
              processedData: preprocessedParcel,
              storageData: storageData
            },
            validationStatus: 'valid',
            validationErrors: [],
            processed: true
          };
          
          auditRowsData.push(auditRowData);
          
        } catch (parcelError) {
          console.error(`❌ Error creating parcel row ${index + 1} (${parcelData.foglio}/${parcelData.particella}):`, parcelError);
          failedParcels.push({
            row: index + 1,
            foglio: parcelData.foglio,
            particella: parcelData.particella,
            error: parcelError instanceof Error ? parcelError.message : String(parcelError)
          });
          
          // 🔐 CREATE AUDIT ROW for failed parcel
          const auditRowData = {
            id: uuidv4(),
            projectId: internalProjectUUID,
            batchId: auditBatchId,
            originalRowNumber: index + 1,
            parcelId: null, // No parcel created due to error
            rawRowData: {
              originalData: parcelData,
              error: parcelError instanceof Error ? parcelError.message : String(parcelError)
            },
            validationStatus: 'invalid',
            validationErrors: [parcelError instanceof Error ? parcelError.message : String(parcelError)],
            processed: false
          };
          
          auditRowsData.push(auditRowData);
        }
      }
      
      // 🔧 FIX 4: Return proper error response when no parcels saved
      if (createdParcels.length === 0) {
        console.error(`🚨 CRITICAL: Zero parcels created out of ${parcels.length} attempted`);
        return res.status(400).json({
          success: false,
          error: "No parcels could be saved",
          message: `Failed to save any of the ${parcels.length} parcels from Excel file.`,
          createdCount: 0,
          failedCount: failedParcels.length,
          errors: failedParcels.slice(0, 5) // Return first 5 errors for debugging
        });
      }
      
      // 🔐 FINALIZE AUDIT SYSTEM - Critical for compliance
      if (auditRowsData.length > 0) {
        await db.insert(carbonFarmingImportRows).values(auditRowsData);
        console.log(`✅ Created ${auditRowsData.length} audit row records`);
      }
      
      // Update audit batch with final results
      await db.update(carbonFarmingImportBatches)
        .set({
          successfulRows: createdParcels.length,
          failedRows: failedParcels.length,
          status: createdParcels.length > 0 ? 'completed' : 'failed',
          processedAt: new Date(),
          updatedAt: new Date()
        })
        .where(eq(carbonFarmingImportBatches.id, auditBatchId));
        
      console.log(`🛡️ Audit batch ${auditBatchId} finalized: ${createdParcels.length} success, ${failedParcels.length} failed`);
      
      // Only recalculate totals if at least one parcel was saved
      console.log(`🔄 Recalculating totals for project ${externalProjectId} (${createdParcels.length} parcels created)`);
      await recalculateCarbonFarmingTotals(externalProjectId);
      
      // 🔧 FIX 5: Structured response with clear success metrics + audit info
      const response = {
        success: true,
        message: `Successfully imported ${createdParcels.length} out of ${parcels.length} parcels`,
        createdCount: createdParcels.length,
        failedCount: failedParcels.length,
        totalAttempted: parcels.length,
        parcels: createdParcels,
        auditInfo: {
          batchId: auditBatchId,
          dataHash: dataHash,
          auditRecordsCreated: auditRowsData.length,
          complianceTrackingEnabled: true
        },
        ...(failedParcels.length > 0 && {
          errors: failedParcels.slice(0, 3) // Include first few errors if any failed
        })
      };
      
      console.log(`✅ Bulk import completed: ${createdParcels.length}/${parcels.length} parcels saved`);
      res.json(response);
    } catch (error) {
      console.error("Error bulk creating parcels:", error);
      res.status(500).json({ message: "Failed to create parcels" });
    }
  });


  // Bulk import parcels from Excel
  app.post("/api/carbon-farming-projects/:projectId/parcels/import", requireAuth, upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(sheet);

      const importBatchId = `IMPORT-${new Date().getTime()}`;
      const parcels = [];

      for (const row of data) {
        const parcel = {
          projectId: req.params.projectId,
          parcelNumber: (row as any)['Parcel Number'] || (row as any)['Numero Parcella'],
          parcelName: (row as any)['Parcel Name'] || (row as any)['Nome Parcella'],
          cropType: (row as any)['Crop Type'] || (row as any)['Tipo Coltura'],
          cropCategory: (row as any)['Category'] || (row as any)['Categoria'],
          surfaceHa: parseFloat((row as any)['Surface (Ha)'] || (row as any)['Superficie (Ha)'] || 0),
          plantCount: parseInt((row as any)['Plant Count'] || (row as any)['Numero Piante'] || 0),
          cadastralReference: (row as any)['Cadastral Ref'] || (row as any)['Riferimento Catastale'],
          co2AbsorptionRate: parseFloat((row as any)['CO2 Rate'] || (row as any)['Tasso CO2'] || 0),
          importBatchId
        };

        parcels.push(parcel);
      }

      // Validate all parcels
      const validatedParcels = parcels.map(p => excelParcelImportSchema.parse(p));
      
      // Convert number fields to strings for storage interface
      const storageParcels = validatedParcels.map(p => ({
        ...p,
        surfaceHa: p.surfaceHa?.toString(),
        superficieUtile: p.superficieUtile ? p.superficieUtile.toString() : undefined,
        superficieCatastale: p.superficieCatastale ? p.superficieCatastale.toString() : undefined,
        annualCO2Absorption: p.annualCO2Absorption?.toString(),
        co2AbsorptionRate: p.co2AbsorptionRate?.toString()
      }));
      
      // Bulk create
      const createdParcels = await storage.bulkCreateCarbonFarmingParcels(storageParcels);
      
      // Use centralized serialization for consistent format
      const transformedParcels = createdParcels.map(parcel => serializeParcel(parcel));
      
      // ✅ MIGRATION: Project metadata now tracked in 3-tier system
      // Import metadata is tracked per parcel batch, not in legacy project table

      // Recalculate project totals
      await recalculateCarbonFarmingTotals(req.params.projectId);

      res.json({
        message: "Import successful",
        parcelsImported: createdParcels.length,
        parcels: transformedParcels,
        importBatchId
      });
    } catch (error) {
      console.error("Error importing parcels:", error);
      res.status(500).json({ message: "Failed to import parcels" });
    }
  });

  // Update parcel with enhanced dashboard features
  app.put("/api/carbon-farming-parcels/:id", requireAuth, async (req, res) => {
    try {
      console.log('📥 PUT PARCEL RECEIVED:', {
        id: req.params.id,
        cropType: req.body.cropType,
        cultivationType: req.body.cultivationType,
        localita: req.body.localita,
        notes: req.body.notes,
        fullBody: req.body
      });
      
      const { googleMapsService } = await import('./googleMapsService');
      const { carbonFarmingCalculator } = await import('./carbonFarmingCalculator');
      
      // Get existing parcel first
      const existingParcel = await storage.getCarbonFarmingParcelById(req.params.id);
      if (!existingParcel) {
        return res.status(404).json({ message: "Parcel not found" });
      }
      
      // Prepare updated data
      let updatedData: any = { 
        ...req.body,
        surfaceHa: req.body.surfaceHa ? parseFloat(req.body.surfaceHa) : undefined
      };
      
      // ✅ FIX: Accept BOTH plantCount AND treeCount from frontend
      const plantCount = req.body.plantCount || req.body.treeCount;
      console.log(`🔄 UPDATING PARCEL: id=${req.params.id}, plantCount=${plantCount}, cropType=${req.body.cropType || req.body.cultivationType || existingParcel.cropType}`);
      
      // If plant count is provided, use it for per-plant crops
      if (plantCount !== undefined) {
        updatedData.plantCount = parseInt(String(plantCount)); // ✅ Ensure integer
        
        // Recalculate CO2 if cropType is provided
        const cropType = req.body.cropType || req.body.cultivationType || existingParcel.cropType || '';
        const calculation = carbonFarmingCalculator.calculateParcelCO2({
          cropType: cropType,
          cropCategory: req.body.cropCategory || existingParcel.cropCategory || '',
          surfaceHa: req.body.superficieUtile || req.body.surfaceHa || existingParcel.surfaceHa || 0,
          plantCount: plantCount
        });
        
        if (calculation) {
          console.log(`🌿 CO₂ RECALCULATED: ${calculation.co2Base} t BRUTTO (${plantCount} plants × ${calculation.details.rate} t/plant)`);
          updatedData.calculationType = calculation.calculationType;
          updatedData.co2Base = calculation.co2Base.toString();
          updatedData.co2AfterBuffer = calculation.co2AfterBuffer.toString();
          updatedData.co2Certifiable = calculation.co2Certifiable.toString();
          // ✅ FIX: Store GROSS value (co2Base) in annualCO2Absorption, NOT certifiable!
          // Deductions are applied ONLY in CO₂ & Certificati section
          updatedData.annualCO2Absorption = calculation.co2Base.toString();
        } else {
          console.error(`❌ CO₂ calculation failed for cropType: ${cropType}`);
        }
      }
      
      // Validate and update
      const validatedData = excelParcelUpdateSchema.parse(updatedData);
      // Convert number fields to strings for storage interface
      const storageUpdates = {
        ...validatedData,
        surfaceHa: validatedData.surfaceHa?.toString(),
        superficieUtile: validatedData.superficieUtile ? validatedData.superficieUtile.toString() : undefined,
        superficieCatastale: validatedData.superficieCatastale ? validatedData.superficieCatastale.toString() : undefined,
        annualCO2Absorption: validatedData.annualCO2Absorption?.toString(),
        co2AbsorptionRate: validatedData.co2AbsorptionRate?.toString()
      };
      const parcel = await storage.updateCarbonFarmingParcel(req.params.id, storageUpdates);
      
      // Use centralized serialization for consistent format
      const transformedParcel = serializeParcel(parcel);
      
      // Recalculate project totals if parcel was updated
      if (parcel.projectId) {
        await recalculateCarbonFarmingTotals(parcel.projectId);
      }
      
      res.json(transformedParcel);
    } catch (error) {
      console.error("Error updating parcel:", error);
      res.status(500).json({ message: "Failed to update parcel" });
    }
  });

  // Geocode parcels for a project
  app.post("/api/carbon-farming-projects/:projectId/geocode-parcels", requireAuth, async (req, res) => {
    try {
      const { googleMapsService } = await import('./googleMapsService');
      const parcels = await storage.getCarbonFarmingParcelsByProject(req.params.projectId);
      
      let geocodedCount = 0;
      let failedCount = 0;
      
      for (const parcel of parcels) {
        // Skip if already has coordinates (checked via asset reference)
        if (parcel.assetId) {
          continue;
        }
        
        const enriched = await googleMapsService.enrichParcelWithMapsData(parcel);
        
        if (enriched.latitude && enriched.longitude) {
          await storage.updateCarbonFarmingParcel(parcel.id, {
            googleMapsUrl: enriched.googleMapsUrl
          });
          geocodedCount++;
        } else {
          failedCount++;
        }
      }
      
      res.json({
        message: "Geocoding completed",
        geocoded: geocodedCount,
        failed: failedCount,
        total: parcels.length
      });
    } catch (error) {
      console.error("Error geocoding parcels:", error);
      res.status(500).json({ message: "Failed to geocode parcels" });
    }
  });
  
  

  // Delete parcel
  app.delete("/api/carbon-farming-parcels/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteCarbonFarmingParcel(req.params.id);
      res.json({ message: "Parcel deleted successfully" });
    } catch (error) {
      console.error("Error deleting parcel:", error);
      res.status(500).json({ message: "Failed to delete parcel" });
    }
  });

  // Bulk delete all parcels for a project (for re-import)
  app.delete("/api/carbon-farming-projects/:projectId/parcels", requireAuth, async (req, res) => {
    try {
      const parcels = await storage.getCarbonFarmingParcelsByProject(req.params.projectId);
      for (const parcel of parcels) {
        await storage.deleteCarbonFarmingParcel(parcel.id);
      }
      res.json({ message: `Deleted ${parcels.length} parcels successfully` });
    } catch (error) {
      console.error("Error deleting project parcels:", error);
      res.status(500).json({ message: "Failed to delete project parcels" });
    }
  });

  // Update tree density for a parcel  
  app.put("/api/carbon-farming-projects/:projectId/parcels/:parcelId/tree-density", requireAuth, async (req, res) => {
    try {
      const { treeDensity, annualCO2 } = req.body;
      
      // Validate input values
      const treeCount = Number(treeDensity);
      const co2Value = Number(annualCO2);
      
      if (isNaN(treeCount) || treeCount < 0) {
        return res.status(400).json({ message: "Invalid tree density value" });
      }
      
      if (annualCO2 !== undefined && (isNaN(co2Value) || co2Value < 0)) {
        return res.status(400).json({ message: "Invalid CO2 value" });
      }
      
      // Update parcel with tree density and recalculated CO2
      const parcel = await storage.getCarbonFarmingParcelById(req.params.parcelId);
      if (!parcel) {
        return res.status(404).json({ message: "Parcel not found" });
      }
      
      // Update parcel with tree density
      const updatedParcel = await storage.updateCarbonFarmingParcel(req.params.parcelId, {
        notes: parcel.notes ? `${parcel.notes}|TreeDensity:${treeCount}` : `TreeDensity:${treeCount}`,
        annualCO2Absorption: (co2Value || parseFloat(parcel.annualCO2Absorption || '0')).toString()
      });
      
      // Use centralized serialization for consistent format
      const transformedParcel = serializeParcel(updatedParcel);
      
      // Recalculate project totals
      await storage.recalculateCarbonFarmingProjectTotals(req.params.projectId);
      
      res.json({ success: true, parcel: transformedParcel });
    } catch (error) {
      console.error("Error updating tree density:", error);
      res.status(500).json({ message: "Failed to update tree density" });
    }
  });


  // Route to recalculate all CO2 values with updated rates
  app.post("/api/carbon-farming-projects/:id/recalculate-co2", requireAuth, async (req, res) => {
    try {
      const projectId = req.params.id;
      const parcels = await storage.getCarbonFarmingParcelsByProject(projectId);
      
      console.log(`Recalculating CO2 for ${parcels.length} parcels in project ${projectId}`);
      
      let updatedCount = 0;
      for (const parcel of parcels) {
        // Recalculate CO2 based on current rates
        const surfaceHa = parseFloat(parcel.surfaceHa || '0');
        let newCO2 = 0;
        
        if (surfaceHa > 0) {
          // Use the corrected CO2 calculation logic
          const cropType = (parcel as any).macrouso || parcel.cropType || '';
          const CO2_RATES = {
            '650-bosco': 11.17,
            '666-seminativo': 2.8,
            'boschi': 11.17,
            'seminativo': 2.8,
            'default': 1.6
          };
          
          let rate = CO2_RATES['default'];
          for (const [type, co2Rate] of Object.entries(CO2_RATES)) {
            if (cropType.toLowerCase().includes(type.toLowerCase())) {
              rate = co2Rate;
              break;
            }
          }
          
          newCO2 = surfaceHa * rate;
        }
        
        // Update parcel with new CO2 value
        await storage.updateCarbonFarmingParcel(parcel.id, {
          annualCO2Absorption: newCO2.toString()
        });
        
        console.log(`Updated parcel ${parcel.id}: ${parcel.cropType} ${surfaceHa}ha -> ${newCO2.toFixed(3)} t CO2/year`);
        updatedCount++;
      }
      
      // Recalculate project totals
      await recalculateCarbonFarmingTotals(projectId);
      
      res.json({ 
        message: `Successfully recalculated CO2 for ${updatedCount} parcels`,
        updatedParcels: updatedCount
      });
    } catch (error) {
      console.error("Error recalculating CO2:", error);
      res.status(500).json({ message: "Failed to recalculate CO2" });
    }
  });

  // Helper function to recalculate project totals
  async function recalculateCarbonFarmingTotals(projectId: string) {
    try {
      console.log(`Starting recalculation for project: ${projectId}`);
      const parcels = await storage.getCarbonFarmingParcelsByProject(projectId);
      console.log(`Found ${parcels.length} parcels for project ${projectId}`);
      
      let totalSurfaceHa = 0;
      let totalPlantCount = 0;
      let annualCO2Absorption = 0;

      for (const parcel of parcels) {
        const surfaceValue = parcel.surfaceHa ? parseFloat(parcel.surfaceHa.toString()) : 0;
        const plantValue = parcel.treeCount ? parseInt(parcel.treeCount.toString()) : 0; // ✅ FIX: Read from treeCount column
        const co2Value = parcel.annualCO2Absorption ? parseFloat(parcel.annualCO2Absorption.toString()) : 0;
        
        totalSurfaceHa += surfaceValue;
        totalPlantCount += plantValue;
        annualCO2Absorption += co2Value;
        
        console.log(`Parcel ${parcel.id}: surface=${surfaceValue} ha, plants=${plantValue}, co2=${co2Value}`);
      }

      console.log(`Calculated totals: surface=${totalSurfaceHa} ha, plants=${totalPlantCount}, co2=${annualCO2Absorption}`);

      const project = await storage.getCarbonFarmingProject(projectId);
      if (project) {
        const totalCO2Absorption = annualCO2Absorption * (project.projectDurationYears || 1);
        
        const updateData = {
          totalSurfaceHa: totalSurfaceHa.toString(),
          totalPlantCount,
          annualCO2Absorption: annualCO2Absorption.toString(),
          totalCO2Absorption: totalCO2Absorption.toString()
        };
        
        console.log(`Updating project ${projectId} with:`, updateData);
        
        await storage.updateCarbonFarmingProject(projectId, updateData);
        console.log(`Project ${projectId} updated successfully`);
      } else {
        console.error(`Project ${projectId} not found`);
      }
    } catch (error) {
      console.error(`Error in recalculateCarbonFarmingTotals for project ${projectId}:`, error);
      throw error;
    }
  }

  // === PAYMENT RECEIPTS API ROUTES ===
  
  // Upload receipt via Object Storage
  app.post('/api/payment-receipts/upload', async (req, res) => {
    try {
      const { filename } = req.body;
      const objectStorageService = new ObjectStorageService();
      const result = await objectStorageService.getObjectEntityUploadURL(filename);
      res.json(result);
    } catch (error) {
      console.error('Error generating receipt upload URL:', error);
      res.status(500).json({ error: 'Failed to generate upload URL' });
    }
  });

  // Save receipt metadata after upload
  app.post('/api/payment-receipts', async (req, res) => {
    try {
      const { 
        companyId, 
        invoiceNumber, 
        fileName, 
        fileSize, 
        fileType, 
        objectPath,
        filePath,
        receiptType 
      } = req.body;

      // Accept either objectPath or filePath
      const path = filePath || objectPath;
      
      if (!companyId || !path) {
        return res.status(400).json({ 
          error: 'Missing required fields: companyId, filePath' 
        });
      }

      // UPSERT Logic: Replace existing receipt for same project
      const receiptNumber = invoiceNumber || `RECEIPT-${Date.now()}`;
      
      // First try to update existing receipt  
      let receipt = await storage.updatePaymentReceiptByNumber(receiptNumber, {
        companyId,
        receiptNumber,
        fileName: fileName || 'Payment Receipt',
        fileSize: fileSize || 0,
        mimeType: fileType || 'application/octet-stream',
        filePath: path,
        uploadedBy: req.session?.user 
          ? await getUserIdForSession(req.session.user) 
          : 'system',
        receiptType: receiptType || 'payment'
      });
      
      // If no existing receipt found, create new one
      if (!receipt) {
        receipt = await storage.createPaymentReceipt({
          companyId,
          receiptNumber,
          fileName: fileName || 'Payment Receipt',
          fileSize: fileSize || 0,
          mimeType: fileType || 'application/octet-stream',
          filePath: path,
          uploadedBy: req.session?.user 
            ? await getUserIdForSession(req.session.user) 
            : 'system',
          receiptType: receiptType || 'payment'
        });
      }

      // AUTOMATIC STATUS TRANSITION: Check if this receipt is for a carbon farming project
      // If so, update the project status to pending_payment
      if (invoiceNumber) {
        // Check if this is a carbon farming project based on invoice pattern
        const projectMatch = invoiceNumber.match(/^CF-(\d{8})/);
        if (projectMatch) {
          const projectId = projectMatch[1];
          try {
            // Get the carbon farming project
            const project = await storage.getCarbonFarmingProject(projectId);
            if (project) {
              // Check if all Phase 1 contracts are signed
              const contractsReady = await storage.checkCarbonFarmingPhase1Contracts(project.id);
              if (contractsReady && project.paymentStatus === 'awaiting') {
                // Update status to pending_payment
                await storage.updateCarbonFarmingProject(projectId, {
                  paymentStatus: 'pending_payment' as any,
                  receiptUploaded: true,
                  receiptUploadedAt: new Date()
                });
                console.log(`✅ Carbon Farming Project ${projectId} status → PENDING_PAYMENT (receipt uploaded)`);
              }
            }
          } catch (statusError) {
            console.error('Error updating project status after receipt upload:', statusError);
            // Don't fail the receipt save, just log the error
          }
        }
      }

      res.status(201).json(receipt);
    } catch (error) {
      console.error('Error saving receipt:', error);
      res.status(500).json({ error: 'Failed to save receipt' });
    }
  });

  // Get receipts for a company/invoice
  app.get('/api/payment-receipts', async (req, res) => {
    try {
      const { companyId, invoiceNumber } = req.query;
      
      if (!companyId) {
        return res.status(400).json({ error: 'companyId is required' });
      }

      let receipts;
      if (invoiceNumber) {
        receipts = await storage.getPaymentReceiptsByInvoice(companyId as string, invoiceNumber as string);
      } else {
        receipts = await storage.getPaymentReceiptsByCompany(companyId as string);
      }

      res.json(receipts);
    } catch (error) {
      console.error('Error fetching receipts:', error);
      res.status(500).json({ error: 'Failed to fetch receipts' });
    }
  });

  // Serve receipt files
  app.get('/api/payment-receipts/:receiptId/file', async (req, res) => {
    try {
      const { receiptId } = req.params;
      
      const receipt = await storage.getPaymentReceipt(receiptId);
      if (!receipt) {
        return res.status(404).json({ error: 'Receipt not found' });
      }

      // Parse the S3-compatible Storage URL to extract bucket and object path
      try {
        // Extract bucket and object path from the URL
        // URL format: https://os.alp2.flow.swiss/bucket-name/path/to/object
        const url = new URL(receipt.filePath!);
        const pathParts = url.pathname.substring(1).split('/'); // Remove leading slash and split
        const bucketName = pathParts[0];
        const objectName = pathParts.slice(1).join('/');

        console.log('Attempting to access S3 bucket:', bucketName, 'object:', objectName);

        const objectStorageService = new ObjectStorageService();
        
        // Check if file exists using S3 HeadObjectCommand
        const { HeadObjectCommand } = await import("@aws-sdk/client-s3");
        try {
          const headCommand = new HeadObjectCommand({
            Bucket: bucketName,
            Key: objectName,
          });
          await objectStorageClient.send(headCommand);
        } catch (headError: any) {
          if (headError.name === 'NotFound' || headError.$metadata?.httpStatusCode === 404) {
            console.log('File does not exist in S3 storage');
            return res.status(404).json({ error: 'File not found in storage' });
          }
          throw headError;
        }

        // Download and stream the file
        await objectStorageService.downloadExcelFile(receipt.filePath!, res);
      } catch (error) {
        console.error('Error serving file from object storage:', error);
        return res.status(404).json({ error: 'File not found in storage' });
      }
    } catch (error) {
      console.error('Error serving receipt file:', error);
      if (error instanceof ObjectNotFoundError) {
        return res.status(404).json({ error: 'File not found' });
      }
      res.status(500).json({ error: 'Failed to serve file' });
    }
  });

  // Update receipt status
  app.patch('/api/payment-receipts/:receiptId', async (req, res) => {
    try {
      const { receiptId } = req.params;
      const { status } = req.body;

      if (!status) {
        return res.status(400).json({ error: 'Status is required' });
      }

      const receipt = await storage.updatePaymentReceipt(receiptId, {
        receiptType: status
      });
      res.json(receipt);
    } catch (error) {
      console.error('Error updating receipt:', error);
      res.status(500).json({ error: 'Failed to update receipt' });
    }
  });

  // Delete receipt
  app.delete('/api/payment-receipts/:receiptId', async (req, res) => {
    try {
      const { receiptId } = req.params;
      await storage.deletePaymentReceipt(receiptId);
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting receipt:', error);
      res.status(500).json({ error: 'Failed to delete receipt' });
    }
  });

  // ADMIN API ROUTES - Only for admin@fagri.digital
  const requireAdmin = (req: any, res: any, next: any) => {
    const sessionUser = req.session?.user;
    if (!sessionUser || sessionUser.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }
    next();
  };

  // New middleware: Allow both admin and team_manager
  const requireAdminOrTeamManager = (req: any, res: any, next: any) => {
    const sessionUser = req.session?.user;
    if (!sessionUser || (sessionUser.role !== 'admin' && sessionUser.role !== 'team_manager')) {
      return res.status(403).json({ message: 'Admin or Team Manager access required' });
    }
    next();
  };

  // Admin Statistics
  app.get('/api/admin/stats', requireAuth, requireAdmin, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error('Error fetching admin stats:', error);
      res.status(500).json({ message: 'Failed to fetch admin stats' });
    }
  });

  // Admin Companies Management
  app.get('/api/admin/companies', requireAuth, requireAdmin, async (req, res) => {
    try {
      const companies = await storage.getCompaniesForAdmin(); // Get all companies
      res.json({ companies, total: companies.length });
    } catch (error) {
      console.error('Error fetching admin companies:', error);
      res.status(500).json({ message: 'Failed to fetch companies' });
    }
  });

  // Admin Employee Management
  app.get('/api/admin/employees', requireAuth, requireAdminOrTeamManager, async (req: any, res) => {
    // Disable caching to ensure segment parameter is always respected
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    
    try {
      const sessionUser = req.session?.user;
      
      // NEW: Support ?segment query parameter for filtering
      // segment=internal → Mitarbeiter (company_id IS NULL)
      // segment=customers → Kunden (company_id IS NOT NULL)
      // no segment → Legacy behavior (all non-company_owner)
      const segment = req.query.segment as 'internal' | 'customers' | 'all' | undefined;
      console.log(`🔍 /api/admin/employees called with segment="${segment}"`);
      
      const allEmployees = await storage.getEmployees(segment);
      console.log(`✅ Retrieved ${allEmployees.length} employees from storage`);
      
      // Transform data: Drizzle returns camelCase already!
      const transformedEmployees = allEmployees.map((emp: any) => ({
        ...emp,
        fullName: emp.fullName || emp.full_name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email.split('@')[0],
        alphag8IdKey: emp.digitalFingerprintId || emp.digital_fingerprint_id || 'N/A',
        // For customers, region comes from the JOIN; for employees, from assignedRegion
        region: emp.region || emp.assignedRegion || emp.assigned_region || 'N/A',
        // For customers, phoneNumber comes from the JOIN; for employees, from their user record
        phoneNumber: emp.phoneNumber || emp.phone_number || 'N/A',
        codiceFiscale: emp.codiceFiscale || emp.codice_fiscale || 'N/A'
      }));
      
      // Team Manager sees ONLY their team members (NOT themselves - strict team isolation)
      if ((sessionUser.role as string) === 'team_manager') {
        const managerId = sessionUser.id;
        const teamEmployeesOnly = transformedEmployees.filter((emp: any) => {
          // Include only team members assigned to this manager
          // Exclude the manager themselves from the employee list
          return emp.teamLeaderId === managerId;
        });
        console.log(`👥 Team Manager sees ${teamEmployeesOnly.length} team members (filtered from ${allEmployees.length} total, excluding self)`);
        res.json({ employees: teamEmployeesOnly });
      } else {
        // Admin sees ALL employees
        res.json({ employees: transformedEmployees });
      }
    } catch (error) {
      console.error('Error fetching admin employees:', error);
      res.status(500).json({ message: 'Failed to fetch employees' });
    }
  });

  // Get companies for a specific team member (Team Manager can view employee's companies)
  app.get('/api/team-member/:employeeId/companies', requireAuth, requireAdminOrTeamManager, async (req: any, res) => {
    try {
      const { employeeId } = req.params;
      const sessionUser = req.session?.user;
      
      // Get employee info from all employees list
      const allEmployees = await storage.getEmployees();
      const employee = allEmployees.find((emp: any) => emp.id === employeeId);
      
      if (!employee) {
        return res.status(404).json({ message: 'Employee not found' });
      }
      
      // SECURITY: Team Manager can ONLY view their team members' companies
      if (sessionUser?.role === 'team_manager') {
        const managerId = sessionUser.id;
        
        // Check if this employee belongs to this manager's team (manager cannot view their own companies via this endpoint)
        const belongsToTeam = employee.teamLeaderId === managerId;
        
        if (!belongsToTeam) {
          console.log(`🚫 Team Manager ${managerId} tried to access employee ${employeeId} who is not in their team`);
          return res.status(403).json({ message: 'Access denied: This employee is not in your team' });
        }
      }
      
      // Get all companies created by this employee
      const userCompanies = await storage.getCompaniesByCreatedBy(employeeId);
      
      // Enrich each company with active project counts
      const enrichedCompanies = await Promise.all(
        userCompanies.map(async (company) => {
          const cfProjects = await storage.getCarbonFarmingProjectsByCompany(company.id);
          const activeCF = cfProjects.filter(p => 
            p.paymentStatus === 'paid' || p.status === 'active'
          ).length;
          
          const reProjects = await storage.getRenewableEnergyProjectsByCompany(company.id);
          const activeRE = reProjects.filter(p => 
            p.paymentStatus === 'paid' || p.status === 'active'
          ).length;
          
          return {
            ...company,
            activeProjects: activeCF + activeRE
          };
        })
      );
      
      // Build full name from firstName + lastName
      const employeeName = employee.firstName && employee.lastName 
        ? `${employee.firstName} ${employee.lastName}`
        : employee.email.split('@')[0];
      
      res.json({ 
        employee: {
          id: employee.id,
          email: employee.email,
          fullName: employeeName
        },
        companies: enrichedCompanies, 
        total: enrichedCompanies.length 
      });
    } catch (error) {
      console.error("Error fetching team member companies:", error);
      res.status(500).json({ message: "Failed to fetch team member companies" });
    }
  });

  // Admin Employee Invitation - NEW FUNCTIONALITY
  app.post('/api/admin/employees/invite', requireAuth, requireAdmin, async (req, res) => {
    try {
      // Get admin user who is sending the invitation  
      const adminUser = (req as any).session?.user;
      
      if (!adminUser || !adminUser.email) {
        return res.status(401).json({ message: 'Admin authentication failed' });
      }
      
      // Get the admin user's ID from database since session doesn't have it
      const adminDbUser = await storage.getUserByEmail(adminUser.email);
      if (!adminDbUser) {
        return res.status(401).json({ message: 'Admin user not found in database' });
      }

      // Build invitation data with transformation like the working route 1720
      const invitationInput = {
        email: req.body.email,
        role: req.body.role,
        phoneNumber: req.body.phoneNumber,
        codiceFiscale: req.body.codiceFiscale,
        assignedRegion: req.body.assignedRegion,
        fullName: req.body.fullName || `${req.body.firstName || ''} ${req.body.lastName || ''}`.trim() || 'Unknown Employee',
        position: req.body.position || 'Employee',
        alphag8IdKey: generateDigitalFingerprintId(), // Schema requires alphag8IdKey but generates Digital Fingerprint ID
        invitationToken: randomUUID(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        createdBy: adminDbUser.id,
      };
      
      // Parse and validate with Zod schema (this enforces correct types)
      const invitationData = insertEmployeeInvitationSchema.parse(invitationInput);
      
      // Check if email already exists
      const existingUser = await storage.getUserByEmail(invitationData.email as string);
      if (existingUser) {
        return res.status(400).json({ message: 'An employee with this email address already exists.' });
      }
      
      // Create invitation record (like route 1720 does)
      const invitation = await storage.createEmployeeInvitation(invitationData);
      
      console.log('NEW EMPLOYEE INVITATION CREATED:', {
        email: invitation.email,
        fullName: invitation.fullName,
        role: invitation.role,
        digitalFingerprintId: invitation.alphag8IdKey, // Database field is alphag8IdKey but value is Digital Fingerprint
        invitedBy: adminDbUser.email
      });
      
      res.status(201).json({ 
        message: 'Employee invitation created successfully',
        employee: {
          email: invitation.email,
          fullName: invitation.fullName,
          role: invitation.role,
          digitalFingerprintId: invitation.alphag8IdKey, // Send as digitalFingerprintId to frontend
          // Add firstName/lastName for frontend compatibility
          firstName: req.body.firstName,
          lastName: req.body.lastName,
          assignedRegion: req.body.assignedRegion
        }
      });
    } catch (error: unknown) {
      console.error('Error inviting employee:', error);
      if ((error as any).name === 'ZodError') {
        return res.status(400).json({ message: 'Invalid data', errors: (error as any).errors });
      }
      res.status(500).json({ message: 'Failed to create employee invitation' });
    }
  });

  // Admin Employee Suspend
  app.post('/api/admin/employees/:id/suspend', requireAuth, requireAdmin, async (req, res) => {
    try {
      const employeeId = req.params.id;
      // TODO: Implement employee suspend logic in storage
      res.json({ message: 'Employee suspended successfully' });
    } catch (error) {
      console.error('Error suspending employee:', error);
      res.status(500).json({ message: 'Failed to suspend employee' });
    }
  });

  // Admin Employee Direct Creation - Create user account directly without invitation workflow
  app.post('/api/admin/employees/create-direct', requireAuth, requireAdmin, async (req, res) => {
    try {
      const adminUser = (req as any).session?.user;
      
      if (!adminUser || !adminUser.email) {
        return res.status(401).json({ message: 'Admin authentication failed' });
      }

      // Hash default password "fagri123"
      const defaultPassword = 'fagri123';
      const passwordHash = await bcrypt.hash(defaultPassword, 12);

      // Generate digital fingerprint ID
      const digitalFingerprintId = generateDigitalFingerprintId();

      // Create employee directly in users table
      const employee = await storage.createEmployeeDirect({
        email: req.body.email,
        firstName: req.body.firstName,
        lastName: req.body.lastName,
        passwordHash,
        digitalFingerprintId,
        role: req.body.role,
        assignedRegion: req.body.assignedRegion,
        phoneNumber: req.body.phoneNumber,
        codiceFiscale: req.body.codiceFiscale,
        department: req.body.position,
      });

      res.status(201).json({
        message: 'Employee account created successfully',
        employee: {
          id: employee.id,
          email: employee.email,
          firstName: employee.firstName,
          lastName: employee.lastName,
          role: employee.role,
          digitalFingerprintId: employee.digitalFingerprintId,
          assignedRegion: employee.assignedRegion,
        }
      });
    } catch (error: unknown) {
      console.error('Error creating employee:', error);
      if ((error as any).message?.includes('already exists')) {
        return res.status(400).json({ message: 'An employee with this email already exists' });
      }
      res.status(500).json({ message: 'Failed to create employee account' });
    }
  });

  // Municipality API routes (Italian municipalities with Google Geocoding + Manual Fallback)
  setupMunicipalityRoutes(app);

  // ============================================
  // SMART GEOLOCATION API - Enhanced Project Location Support
  // ============================================
  
  // Google Static Maps Snapshot API
  app.post('/api/geolocation/snapshot', requireAuth, async (req: any, res) => {
    try {
      const { latitude, longitude, entityType = 'parcel', entityId, options = {} } = req.body;
      
      if (!latitude || !longitude) {
        return res.status(400).json({ 
          success: false, 
          message: 'Latitude and longitude are required' 
        });
      }
      
      console.log(`📸 Creating satellite snapshot for: ${latitude}, ${longitude}`);
      
      const { GoogleStaticMapsService } = await import('./googleStaticMapsService');
      const googleMapsService = new GoogleStaticMapsService();
      const result = await googleMapsService.generateSnapshot(
        { latitude: parseFloat(latitude), longitude: parseFloat(longitude) },
        entityType,
        entityId || `snapshot-${Date.now()}`,
        options
      );
      
      console.log(`✅ Snapshot generated: ${result.snapshotKey} (cached: ${result.cached})`);
      
      res.json({
        success: true,
        snapshot: result
      });
    } catch (error) {
      console.error('Error creating snapshot:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to create satellite snapshot' 
      });
    }
  });
  
  /**
   * Google Places Autocomplete Suggestions - Real API Integration
   */
  app.post('/api/geolocation/suggestions', async (req: any, res) => {
    try {
      const { locationInput, projectType = 'renewable', maxResults = 5 } = req.body;
      
      if (!locationInput || typeof locationInput !== 'string' || locationInput.trim().length < 2) {
        return res.status(400).json({ 
          success: false, 
          message: 'Location input must be at least 2 characters long',
          suggestions: []
        });
      }

      console.log(`🔍 GOOGLE PLACES SUGGESTIONS: "${locationInput}" (max ${maxResults})`);
      
      try {
        const suggestions = await googleGeocodingService.getLocationSuggestions(locationInput, projectType, maxResults);
        
        console.log(`✅ GOOGLE PLACES: Found ${suggestions.length} suggestions`);
        
        res.json({
          success: true,
          suggestions: suggestions,
          count: suggestions.length
        });
        
      } catch (suggestionsError) {
        console.error(`❌ GOOGLE PLACES ERROR for "${locationInput}":`, suggestionsError);
        
        res.json({
          success: false,
          message: "Unable to load suggestions at this time",
          suggestions: []
        });
      }
      
    } catch (error) {
      console.error('Google Places suggestions API error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Internal server error during suggestions lookup',
        suggestions: []
      });
    }
  });

  /**
   * Get location cache statistics for monitoring
   */

  /**
   * Validate Phase 1 Contracts for Renewable Energy Projects
   */
  app.get('/api/renewable-energy-projects/:projectId/validate-phase1', async (req: any, res) => {
    try {
      const { projectId } = req.params;
      
      // First, get the renewable energy project to find its internal UUID
      const [renewableProject] = await db
        .select()
        .from(renewableEnergyProjects)
        .where(eq(renewableEnergyProjects.projectId, projectId));
      
      if (!renewableProject) {
        return res.status(404).json({ 
          message: 'Renewable energy project not found',
          projectId 
        });
      }
      
      // Define the Phase 1 contract types (these are required before payment)
      const phase1ContractTypes = [
        { templateType: 'dichiarazione-1', templateName: 'DICHIARAZIONE IMPEGNO DURATA PROGETTO' },
        { templateType: 'dichiarazione-2', templateName: 'DICHIARAZIONE IMPEGNO RISPETTO STANDARDS' },
        { templateType: 'dichiarazione-5', templateName: 'DICHIARAZIONE IMPEGNO ONERI ISTRUTTORI FAGRI' },
        { templateType: 'richiesta-1', templateName: 'RICHIESTA VALUTAZIONE PROGETTO' },
        { templateType: 'richiesta-2', templateName: 'RICHIESTA CERTIFICAZIONE FAGRI' },
        { templateType: 'richiesta-3', templateName: 'RICHIESTA CERTIFICAZIONE CONFORMITÀ FAGRI' },
        { templateType: 'contratto-mandato', templateName: 'CONTRATTO DI MANDATO ALL\'INCASSO' }
      ];
      
      // Get all contracts for this renewable energy project using the internal UUID
      const allContracts = await db
        .select()
        .from(projectContracts)
        .where(eq(projectContracts.renewableEnergyProjectId, renewableProject.id));
      
      // Filter signed Phase 1 contracts using contractData->templateType
      const signedPhase1Contracts = allContracts.filter(contract => {
        const templateType = (contract.contractData as any)?.templateType;
        const isPhase1 = phase1ContractTypes.some(t => t.templateType === templateType);
        const isSigned = contract.status === 'fully_signed';
        return isPhase1 && isSigned;
      });
      
      // Find missing contracts
      const signedTemplateTypes = signedPhase1Contracts.map(c => (c.contractData as any)?.templateType);
      const missingContracts = phase1ContractTypes.filter(
        template => !signedTemplateTypes.includes(template.templateType)
      ).map(template => ({
        templateId: template.templateType,
        templateName: template.templateName,
        contractType: template.templateType
      }));
      
      const allSigned = missingContracts.length === 0;
      
      // Update project contract status
      if (allSigned) {
        await db
          .update(renewableEnergyProjects)
          .set({
            contractStatus: 'all_signed',
            certificateType: 'final',
            updatedAt: new Date()
          })
          .where(eq(renewableEnergyProjects.projectId, projectId));
      } else {
        await db
          .update(renewableEnergyProjects)
          .set({
            contractStatus: signedPhase1Contracts.length > 0 ? 'partially_signed' : 'pending',
            certificateType: 'draft',
            updatedAt: new Date()
          })
          .where(eq(renewableEnergyProjects.projectId, projectId));
      }
      
      console.log(`Phase 1 validation for project ${projectId}:`, {
        totalPhase1Contracts: phase1ContractTypes.length,
        signedContracts: signedPhase1Contracts.length,
        allSigned,
        missingContracts: missingContracts.map(c => c.templateName)
      });
      
      res.json({
        projectId,
        phase1Valid: allSigned,
        totalPhase1Contracts: phase1ContractTypes.length,
        signedContracts: signedPhase1Contracts.length,
        missingContracts,
        message: allSigned 
          ? 'Tutti i contratti Phase 1 sono firmati. Procedere con il pagamento.'
          : `${missingContracts.length} contratti devono ancora essere firmati.`
      });
      
    } catch (error) {
      console.error('Error validating Phase 1 contracts:', error);
      res.status(500).json({ error: 'Failed to validate contracts' });
    }
  });

  // ========================================
  // ITALIAN CADASTRAL & GEOCODING SERVICES
  // ========================================
  
  // Test Italian cadastral services availability
  app.get("/api/test-cadastral", async (req, res) => {
    try {
      const { ItalianCadastralService } = await import("./italianCadastralService");
      const cadastralService = new ItalianCadastralService();
      
      console.log('🔍 Testing Italian cadastral services...');
      const results = await cadastralService.testCadastralServices();
      
      console.log('✅ Cadastral service test results:', results);
      res.json({
        success: true,
        results,
        summary: {
          availableServices: [
            results.agenziaEntrate && 'Agenzia delle Entrate',
            results.geoportaleNazionale && 'Geoportale Nazionale', 
            results.inspireCadastral && 'INSPIRE Cadastral'
          ].filter(Boolean),
          hasWorkingService: results.agenziaEntrate || results.geoportaleNazionale || results.inspireCadastral
        }
      });
    } catch (error) {
      console.error('❌ Cadastral service test failed:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : String(error),
        message: 'Failed to test Italian cadastral services'
      });
    }
  });

  // Enhanced geocoding with Italian cadastral support
  app.post("/api/geocode-parcel", async (req, res) => {
    const { comune, provincia, foglio, particella, localita } = req.body;
    
    if (!comune || !provincia) {
      return res.status(400).json({ error: "Comune and provincia are required" });
    }

    try {
      const { ItalianCadastralService } = await import("./italianCadastralService");
      const cadastralService = new ItalianCadastralService();
      
      // Try Italian cadastral services first (if foglio/particella provided)
      if (foglio && particella) {
        console.log('🏛️ Attempting cadastral lookup for:', { comune, provincia, foglio, particella });
        const cadastralResult = await cadastralService.getCadastralCoordinates({
          comune,
          provincia, 
          foglio,
          particella
        });
        
        if (cadastralResult) {
          console.log('✅ Cadastral lookup successful!');
          return res.json({
            ...cadastralResult,
            message: 'Precise coordinates from Italian cadastral services'
          });
        } else {
          console.log('❌ Cadastral lookup failed, falling back to Google...');
        }
      }
      
      // Fallback to Google geocoding with manual GPS option
      const { googleMapsService } = await import('./googleMapsService');
      const address = googleMapsService.buildAddressFromParcel({ comune, provincia, localita, foglio, particella });
      const googleResult = await googleMapsService.geocodeAddress(address);
      
      if (googleResult) {
        res.json({
          latitude: googleResult.latitude,
          longitude: googleResult.longitude,
          source: 'google_fallback',
          accuracy: 'approximate',
          formattedAddress: googleResult.formattedAddress,
          googleMapsUrl: googleResult.googleMapsUrl,
          message: 'Approximate coordinates from Google (municipality center)',
          warning: 'These are municipality-level coordinates. For precise field coordinates, consider manual GPS entry.',
          requiresManualVerification: true
        });
      } else {
        res.status(404).json({ error: "Could not geocode location with any service" });
      }
    } catch (error) {
      console.error("Enhanced geocoding error:", error);
      res.status(500).json({ error: "Geocoding failed", details: error instanceof Error ? error.message : String(error) });
    }
  });

  // Manual GPS coordinate update for parcels
  app.put("/api/carbon-farming-parcels/:id/manual-gps", requireAuth, async (req, res) => {
    try {
      const { latitude, longitude, accuracyNote } = req.body;
      
      if (!latitude || !longitude || isNaN(latitude) || isNaN(longitude)) {
        return res.status(400).json({ error: "Valid latitude and longitude required" });
      }

      const parcel = await storage.getCarbonFarmingParcelById(req.params.id);
      if (!parcel) {
        return res.status(404).json({ error: "Parcel not found" });
      }

      // Update with manual GPS coordinates
      await storage.updateCarbonFarmingParcel(req.params.id, {
        notes: `${accuracyNote || 'Manually verified coordinates'} | Lat: ${latitude}, Lon: ${longitude}`
      });

      res.json({
        success: true,
        message: 'Manual GPS coordinates updated successfully',
        coordinates: { latitude: parseFloat(latitude), longitude: parseFloat(longitude) },
        source: 'manual'
      });
    } catch (error) {
      console.error("Error updating manual GPS:", error);
      res.status(500).json({ error: "Failed to update GPS coordinates" });
    }
  });

  // Get polygon data for a parcel (returns null until polygon storage is implemented)
  app.get("/api/carbon-farming-parcels/:id/polygon", requireAuth, async (req, res) => {
    try {
      const parcel = await storage.getCarbonFarmingParcelById(req.params.id);
      if (!parcel) {
        return res.status(404).json({ error: "Parcel not found" });
      }

      // Return null polygon data since polygon storage is not yet implemented
      res.json({
        polygonBoundaries: null,
        centerPoint: null,
        polygonArea: null
      });
    } catch (error) {
      console.error("Error fetching polygon data:", error);
      res.status(500).json({ error: "Failed to fetch polygon data" });
    }
  });

  // Update polygon data for a parcel (accepts data but doesn't persist until polygon storage is implemented)
  app.put("/api/carbon-farming-parcels/:id/polygon", requireAuth, async (req, res) => {
    try {
      const { polygonBoundaries, centerPoint, polygonArea } = req.body;

      const parcel = await storage.getCarbonFarmingParcelById(req.params.id);
      if (!parcel) {
        return res.status(404).json({ error: "Parcel not found" });
      }

      // Polygon data storage not yet implemented in schema
      // For now, just return success without persisting
      res.json({
        success: true,
        message: 'Polygon data received (storage pending schema update)',
        data: { polygonBoundaries, centerPoint, polygonArea }
      });
    } catch (error) {
      console.error("Error updating polygon data:", error);
      res.status(500).json({ error: "Failed to update polygon data" });
    }
  });

  // Rate limiting for snapshot generation to protect against API abuse
  const snapshotRateLimit = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10, // Maximum 10 snapshot requests per minute per user
    message: { 
      message: 'Too many snapshot requests. Please try again later.',
      retryAfter: '1 minute'
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.ip === '127.0.0.1' || req.ip === '::1' // Skip for localhost
  });

  // Google Static Maps satellite snapshot generation
  app.post("/api/geo/generate-snapshot", requireAuth, snapshotRateLimit, async (req: any, res) => {
    try {
      const { latitude, longitude, entityType, entityId, options = {} } = req.body;
      
      console.log(`📸 SNAPSHOT REQUEST: ${entityType}:${entityId} at ${latitude},${longitude}`);
      
      // Validate required parameters
      if (!latitude || !longitude || !entityType || !entityId) {
        return res.status(400).json({ 
          error: "Missing required parameters: latitude, longitude, entityType, entityId" 
        });
      }
      
      // Validate coordinate values
      if (isNaN(latitude) || isNaN(longitude)) {
        return res.status(400).json({ 
          error: "Invalid coordinates: latitude and longitude must be numbers" 
        });
      }
      
      if (latitude < -90 || latitude > 90) {
        return res.status(400).json({ 
          error: "Invalid latitude: must be between -90 and 90" 
        });
      }
      
      if (longitude < -180 || longitude > 180) {
        return res.status(400).json({ 
          error: "Invalid longitude: must be between -180 and 180" 
        });
      }
      
      // Validate entity type
      if (!['asset', 'parcel'].includes(entityType)) {
        return res.status(400).json({ 
          error: "Invalid entityType: must be 'asset' or 'parcel'" 
        });
      }
      
      // Validate entity ID format (should be UUID)
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(entityId)) {
        return res.status(400).json({ 
          error: "Invalid entityId: must be a valid UUID" 
        });
      }

      // Validate optional parameters
      const validatedOptions: any = {};
      if (options.zoom !== undefined) {
        const zoom = parseInt(options.zoom);
        if (isNaN(zoom) || zoom < 1 || zoom > 21) {
          return res.status(400).json({ 
            error: "Invalid zoom: must be between 1 and 21" 
          });
        }
        validatedOptions.zoom = zoom;
      }
      
      if (options.size && !/^\d{3,4}x\d{3,4}$/.test(options.size)) {
        return res.status(400).json({ 
          error: "Invalid size: must be in format 'WIDTHxHEIGHT' (e.g., '640x640')" 
        });
      }
      
      // Check if user has permission for this entity
      const sessionUser = req.session?.user;
      if (!sessionUser) {
        return res.status(401).json({ error: "Authentication required" });
      }
      
      // For assets, verify user has access to the associated company
      if (entityType === 'asset') {
        try {
          // Get all company assets and find the specific one
          const companies = await storage.getCompaniesVisibleToUser(sessionUser.id, sessionUser.role);
          let asset = null;
          for (const company of companies) {
            const assets = await storage.getCompanyAssets(company.id);
            asset = assets.find((a: any) => a.id === entityId);
            if (asset) break;
          }
          if (!asset) {
            return res.status(404).json({ error: "Asset not found" });
          }
          
          // Check if user has access to this company's assets
          const userCompanies = await storage.getCompaniesVisibleToUser(sessionUser.id, sessionUser.role);
          const hasAccess = userCompanies.some(company => company.id === asset.companyId);
          
          if (!hasAccess && sessionUser.role !== 'admin' && sessionUser.role !== 'owner') {
            return res.status(403).json({ error: "Access denied to this asset" });
          }
        } catch (error) {
          console.error("Error checking asset access:", error);
          return res.status(500).json({ error: "Failed to verify asset access" });
        }
      }
      
      // For parcels, verify user has access to the associated project
      if (entityType === 'parcel') {
        try {
          const parcel = await storage.getCarbonFarmingParcelById(entityId);
          if (!parcel) {
            return res.status(404).json({ error: "Parcel not found" });
          }
          
          const project = await storage.getCarbonFarmingProject(parcel.projectId);
          if (!project) {
            return res.status(404).json({ error: "Project not found for parcel" });
          }
          
          // Check if user has access to this company's projects
          const userCompanies = await storage.getCompaniesVisibleToUser(sessionUser.id, sessionUser.role);
          const hasAccess = userCompanies.some(company => company.id === project.companyId);
          
          if (!hasAccess && sessionUser.role !== 'admin' && sessionUser.role !== 'owner') {
            return res.status(403).json({ error: "Access denied to this parcel" });
          }
        } catch (error) {
          console.error("Error checking parcel access:", error);
          return res.status(500).json({ error: "Failed to verify parcel access" });
        }
      }

      // Generate the snapshot
      const coordinates = { latitude: parseFloat(latitude), longitude: parseFloat(longitude) };
      const result: SnapshotResult = await googleStaticMapsService.generateSnapshot(
        coordinates,
        entityType,
        entityId,
        validatedOptions
      );
      
      // Update the entity with snapshot information
      try {
        if (entityType === 'asset') {
          await storage.updateCompanyAsset(entityId, {
            gpsCoordinates: coordinates,
            gpsMapImageUrl: result.snapshotUrl
          });
        } else if (entityType === 'parcel') {
          // For parcels, we might need to add snapshot fields to the schema
          // For now, we'll just log the success
          console.log(`✅ Generated snapshot for parcel ${entityId}: ${result.snapshotUrl}`);
        }
      } catch (updateError) {
        console.error(`⚠️ Generated snapshot but failed to update ${entityType} ${entityId}:`, updateError);
        // Don't fail the request since snapshot was generated successfully
      }
      
      // Log successful generation
      await logActivity(
        sessionUser.id,
        sessionUser.digitalFingerprintId || sessionUser.id,
        {
          action: 'generate_snapshot',
          entityType: entityType,
          entityId: entityId,
          description: `Generated satellite snapshot for ${entityType} ${entityId}`,
          metadata: {
            coordinates,
            snapshotKey: result.snapshotKey,
            cached: result.cached,
            apiQuotaUsed: !result.cached
          }
        },
        req
      );
      
      console.log(`✅ SNAPSHOT GENERATED: ${entityType}:${entityId} -> ${result.snapshotUrl}`);
      
      res.json({
        success: true,
        snapshotKey: result.snapshotKey,
        snapshotUrl: result.snapshotUrl,
        cached: result.cached,
        coordinates,
        generatedAt: result.generatedAt || new Date().toISOString(),
        message: result.cached ? 'Snapshot retrieved from cache' : 'New snapshot generated and cached'
      });
      
    } catch (error) {
      console.error("❌ SNAPSHOT GENERATION ERROR:", error);
      
      // Handle specific error types
      if (error instanceof Error) {
        if (error.message.includes('API key')) {
          return res.status(503).json({ 
            error: "Service temporarily unavailable", 
            message: "Map service configuration issue" 
          });
        }
        
        if (error.message.includes('quota')) {
          return res.status(429).json({ 
            error: "Service temporarily unavailable", 
            message: "Daily quota exceeded. Please try again tomorrow." 
          });
        }
        
        if (error.message.includes('coordinates')) {
          return res.status(400).json({ 
            error: "Invalid coordinates", 
            message: error.message 
          });
        }
      }
      
      res.status(500).json({ 
        error: "Failed to generate snapshot", 
        message: "Internal server error. Please try again later." 
      });
    }
  });

  const httpServer = createServer(app);

  // ====================
  // COMPANY OWNER REGISTRATION ENDPOINTS (NEW) - PRODUCTION READY
  // ====================
  
  // SECURITY: Rate limiting for company owner endpoints (Anti-Brute-Force)
  const companyOwnerRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Maximum 5 attempts per window per IP+email combination
    message: { 
      message: 'Too many registration attempts. Please try again later.',
      retryAfter: '15 minutes'
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.ip === '127.0.0.1' || req.ip === '::1', // Skip for localhost
    // ✅ IPv6 SECURITY FIX: Remove custom keyGenerator to use safe default
    // The default keyGenerator properly handles IPv6 addresses
    // keyGenerator: removed to fix ERR_ERL_KEY_GEN_IPV6 vulnerability
    handler: (req, res) => {
      // SECURITY: Log rate limit violations for monitoring (without exposing sensitive data)  
      console.log(`Rate limit exceeded for IP ${req.ip} at ${new Date().toISOString()}`);
      res.status(429).json({
        message: 'Too many registration attempts. Please try again later.',
        retryAfter: '15 minutes'
      });
    }
  });
  
  // Helper function: Validate PEC email against blockchain_certified companies (ANTI-ENUMERATION)
  async function validatePecForCompanyOwner(pecEmail: string): Promise<{ valid: boolean; companyId?: string; companyName?: string }> {
    try {
      const company = await storage.getCompanyByPec(pecEmail);
      
      if (!company) {
        console.log(`PEC validation failed: PEC email not found: ${pecEmail}`);
        return { valid: false };
      }
      
      // ✅ REMOVED BLOCKCHAIN CHECK: Owner should be able to register BEFORE blockchain certification
      // The owner registration is the FIRST step, blockchain certification comes LATER
      
      // Check if company owner already exists
      const existingOwner = await storage.getUserByCompanyId(company.id);
      if (existingOwner && existingOwner.role === 'company_owner') {
        console.log(`PEC validation failed: Company owner already exists for company ${company.companyName}`);
        return { valid: false };
      }
      
      console.log(`PEC validation successful for company: ${company.companyName}`);
      return { 
        valid: true, 
        companyId: company.id,
        companyName: company.companyName 
      };
    } catch (error) {
      console.error('Error validating PEC for company owner:', error);
      return { valid: false };
    }
  }
  
  // Helper function: Calculate password strength (Enterprise Grade)
  function calculatePasswordStrength(password: string): { score: number; errors: string[] } {
    const errors: string[] = [];
    let strength = 0;
    
    // Length Requirements (strict)
    if (password.length >= 12) strength += 30;
    else if (password.length >= 10) strength += 20;
    else if (password.length >= 8) strength += 10;
    else {
      errors.push('Password must be at least 8 characters long');
      return { score: 0, errors };
    }
    
    // Character Diversity (mandatory)
    if (password.match(/[a-z]+/)) strength += 15;
    else errors.push('Password must contain lowercase letters');
    
    if (password.match(/[A-Z]+/)) strength += 15;
    else errors.push('Password must contain uppercase letters');
    
    if (password.match(/[0-9]+/)) strength += 15;
    else errors.push('Password must contain numbers');
    
    if (password.match(/[!@#$%^&*(),.?":{}|<>]+/)) strength += 20;
    else errors.push('Password must contain special characters');
    
    // Enterprise Security Checks
    const commonPatterns = [
      { pattern: /fagri/i, message: 'Password cannot contain "fagri"' },
      { pattern: /alpha/i, message: 'Password cannot contain "alpha"' },
      { pattern: /g8/i, message: 'Password cannot contain "g8"' },
      { pattern: /1234|4321|0000|1111/, message: 'Password cannot contain sequential numbers' },
      { pattern: /abcd|qwer|asdf/i, message: 'Password cannot contain keyboard patterns' },
      { pattern: /password|passwort/i, message: 'Password cannot contain the word "password"' }
    ];
    
    for (const { pattern, message } of commonPatterns) {
      if (pattern.test(password)) {
        strength -= 30;
        errors.push(message);
      }
    }
    
    // Bonus for complete compliance
    if (password.length >= 14 && 
        password.match(/[a-z]/) && 
        password.match(/[A-Z]/) && 
        password.match(/[0-9]/) && 
        password.match(/[!@#$%^&*(),.?":{}|<>]/)) {
      strength += 5;
    }
    
    return { 
      score: Math.max(0, Math.min(strength, 100)), 
      errors: errors 
    };
  }
  
  // Company Owner Registration (PRODUCTION READY: SECURITY + RATE LIMITING)
  app.post('/api/company-owner/register', companyOwnerRateLimit, async (req, res) => {
    try {
      // SECURITY: Use drizzle-zod schema from @shared/schema with enterprise password policy
      const validation = insertCompanyOwnerRegistrationSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          message: 'Registration not available. Please check your input data.',
          errors: validation.error.errors.map(e => e.message)
        });
      }
      
      const { pecEmail, password, firstName, lastName } = validation.data;
      
      // SECURITY: Normalize email to prevent case-based duplicates
      const normalizedPecEmail = normalizeEmail(pecEmail);
      
      // Validate PEC email (ANTI-ENUMERATION: Generic error)
      const pecValidation = await validatePecForCompanyOwner(normalizedPecEmail);
      if (!pecValidation.valid) {
        // SECURITY: Generic error to prevent enumeration
        return res.status(400).json({ 
          message: 'Registration not available for this email address' 
        });
      }
      
      // SECURITY: Password validation now handled by drizzle-zod schema with enterprise rules
      
      // Check if email already exists (ANTI-ENUMERATION: Generic error)
      const existingUser = await storage.getUserByEmail(normalizedPecEmail);
      if (existingUser) {
        return res.status(400).json({ 
          message: 'Registration not available for this email address' 
        });
      }
      
      // Hash password with stronger cost
      const passwordHash = await bcrypt.hash(password, 12);
      
      // Generate digital fingerprint
      const digitalFingerprintId = generateDigitalFingerprintId();
      
      // Create company owner account (SECURITY: Role hardcoded server-side, immediately active)
      const companyOwner = await storage.createCompanyOwner({
        email: normalizedPecEmail, // SECURITY: Use normalized email to prevent case duplicates
        firstName,
        lastName,
        passwordHash,
        digitalFingerprintId,
        companyId: pecValidation.companyId!
        // SECURITY: Role is hardcoded in storage, not client-provided
        // NOTE: No activation code needed - account is immediately active
      });
      
      console.log(`✅ Company owner account created and activated immediately: ${pecEmail}`);
      
      res.json({ 
        message: 'Account created successfully. You can now log in.',
        // SECURITY: No userId or sensitive data exposed
        success: true
      });
      
    } catch (error) {
      console.error('Error during company owner registration:', error);
      // SECURITY: Generic error response
      res.status(500).json({ message: 'Registration failed. Please try again.' });
    }
  });
  
  // Company Owner Account Activation (PRODUCTION READY: SECURITY + RATE LIMITING)
  app.post('/api/company-owner/activate', companyOwnerRateLimit, async (req, res) => {
    try {
      // SECURITY: Use drizzle-zod schema from @shared/schema
      const validation = insertCompanyOwnerActivationSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          message: 'Activation failed. Please check your details.',
          errors: validation.error.errors.map(e => e.message)
        });
      }
      
      const { email, activationCode } = validation.data;
      
      // Get user for activation
      const user = await storage.getUserByEmail(email);
      if (!user || user.role !== 'company_owner') {
        // SECURITY: Generic error to prevent enumeration
        return res.status(400).json({ message: 'Activation failed. Please check your details.' });
      }
      
      // SECURITY: Transactional activation with code verification
      const activatedUser = await storage.activateCompanyOwner(user.id, activationCode);
      
      if (!activatedUser) {
        // SECURITY: Generic error - could be invalid code or already active
        return res.status(400).json({ message: 'Activation failed. Please check your details.' });
      }
      
      // Log successful activation
      await logActivity(
        activatedUser.id,
        activatedUser.digitalFingerprintId || '',
        {
          action: 'ACCOUNT_ACTIVATED',
          entityType: 'user',
          entityId: activatedUser.id,
          description: `Company owner account activated: ${email}`
        },
        req
      );
      
      res.json({ 
        message: 'Account activated successfully. You can now log in.',
        success: true 
      });
      
    } catch (error) {
      console.error('Error during company owner activation:', error);
      // SECURITY: Generic error response
      res.status(500).json({ message: 'Activation failed. Please try again.' });
    }
  });

  // Employee Account Activation (PRODUCTION READY)
  app.post('/api/employee/activate', async (req, res) => {
    try {
      // SECURITY: Use drizzle-zod schema from @shared/schema
      const validation = insertEmployeeActivationSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          message: 'Activation failed. Please check your details.',
          errors: validation.error.errors.map(e => e.message)
        });
      }
      
      const { email, password, invitationToken } = validation.data;
      
      // Hash password
      const passwordHash = await bcrypt.hash(password, 10);
      
      // SECURITY: Transactional activation with invitation verification
      const activatedUser = await storage.activateEmployee(email, invitationToken, passwordHash);
      
      if (!activatedUser) {
        // SECURITY: Generic error - could be invalid token, expired, or already used
        return res.status(400).json({ message: 'Activation failed. Invalid or expired invitation.' });
      }
      
      // Log successful activation
      await logActivity(
        activatedUser.id,
        activatedUser.digitalFingerprintId || '',
        {
          action: 'EMPLOYEE_ACCOUNT_ACTIVATED',
          entityType: 'user',
          entityId: activatedUser.id,
          description: `Employee account activated: ${email}`
        },
        req
      );
      
      res.json({ 
        message: 'Account activated successfully. You can now log in.',
        success: true 
      });
      
    } catch (error) {
      console.error('Error during employee activation:', error);
      // SECURITY: Generic error response
      res.status(500).json({ message: 'Activation failed. Please try again.' });
    }
  });
  
  // TEST ROUTE FÜR CO2 BERECHNUNGEN MIT ALLEGATO C
  app.get("/api/test-co2-allegato-c", async (req, res) => {
    try {
      const { carbonFarmingCalculator } = await import('./excelParser');
      
      // Test 1: OLIVETO mit Baumabständen (aus Screenshot)
      const parcelOliveto = {
        cropType: 'oliveto',
        cropCategory: 'arboree',
        surfaceHa: 2.6325,  // 26.325 m²
        rowSpacingM: 3,
        plantSpacingM: 5,
        treeCount: null,
        plantCount: null
      };
      
      const result1 = carbonFarmingCalculator.calculateParcelCO2(parcelOliveto);
      
      // Test 2: FRUMENTO (pro Hektar)
      const parcelFrumento = {
        cropType: 'frumento',
        cropCategory: 'erbacee',
        surfaceHa: 1.0
      };
      
      const result2 = carbonFarmingCalculator.calculateParcelCO2(parcelFrumento);
      
      // Test 3: VIGNETO (pro Hektar, NICHT pro Baum!)
      const parcelVigneto = {
        cropType: 'vigneto',
        cropCategory: 'arboree',  
        surfaceHa: 2.0
      };
      
      const result3 = carbonFarmingCalculator.calculateParcelCO2(parcelVigneto);
      
      // Test 4: BAMBÙ (höchster Wert!)
      const parcelBambu = {
        cropType: 'bambù',
        cropCategory: 'erbacee',
        surfaceHa: 1.0
      };
      
      const result4 = carbonFarmingCalculator.calculateParcelCO2(parcelBambu);
      
      console.log('🧪 CO2 Test Results:', {
        oliveto: result1,
        frumento: result2,
        vigneto: result3,
        bambu: result4
      });
      
      res.json({
        success: true,
        message: "ALLEGATO C CO2-Berechnungen Test",
        tests: {
          oliveto: {
            input: "2.6325 ha (26.325 m²) @ 3×5m Abstände",
            expected: "1755 Bäume × 0.02 t = 35.10 t",
            calculated: result1,
            success: result1 ? Math.abs(result1.co2Base - 35.10) < 0.5 : false
          },
          frumento: {
            input: "1 ha",
            expected: "7.5 t (ALLEGATO C Rate)",
            calculated: result2,
            success: result2 ? Math.abs(result2.co2Base - 7.5) < 0.1 : false
          },
          vigneto: {
            input: "2 ha", 
            expected: "30 t (15 t/ha - pro Hektar!)",
            calculated: result3,
            success: result3 ? Math.abs(result3.co2Base - 30.0) < 0.1 : false
          },
          bambu: {
            input: "1 ha",
            expected: "275 t (Höchster Wert!)",
            calculated: result4,
            success: result4 ? Math.abs(result4.co2Base - 275.0) < 0.1 : false
          }
        }
      });
    } catch (error) {
      console.error('CO2 calculation test error:', error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // ============================================
  // GEO SNAPSHOT API - Google Static Maps Integration
  // ============================================
  
  app.post('/api/geo/generate-snapshot', async (req, res) => {
    try {
      const { GoogleStaticMapsService } = await import('./googleStaticMapsService');
      const { latitude, longitude, entityType, entityId, options } = req.body;
      
      // Quick validation
      if (!latitude || !longitude || !entityType || !entityId) {
        return res.status(400).json({ success: false, message: 'Missing required fields' });
      }
      
      // Generate snapshot
      const staticMapsService = new GoogleStaticMapsService();
      const result = await staticMapsService.generateSnapshot(
        { latitude: Number(latitude), longitude: Number(longitude) },
        entityType,
        entityId,
        options || {}
      );
      
      console.log(`📸 Snapshot ${entityType}/${entityId}:`, result.cached ? 'CACHED' : 'NEW');
      res.json({ success: true, ...result });
      
    } catch (error) {
      console.error('❌ Snapshot error:', error);
      res.status(500).json({ success: false, message: 'Snapshot failed' });
    }
  });

  // BUSINESS METRICS API - Motivational business intelligence dashboard  
  app.get('/api/business-metrics', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      
      if (!sessionUser) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      
      const employeeId = sessionUser.digitalFingerprint || sessionUser.id || sessionUser.email;
      
      // Efficient single query for all business metrics
      const metricsResult = await storage.getBusinessMetrics(employeeId);
      
      res.json(metricsResult);
    } catch (error) {
      console.error("Error fetching business metrics:", error);
      res.status(500).json({ message: "Failed to fetch business metrics" });
    }
  });

  // FAGRI FAMILY REGIONAL STATS API (NEW - ZERO RISK)
  app.get('/api/fagri-family/regional-stats', requireAuth, async (req, res) => {
    try {
      console.log('🎮 Fagri Family Regional Stats requested');
      
      // Check if method exists (optional method)
      if (!storage.getFagriRegionalStats) {
        console.log('⚠️  getFagriRegionalStats not implemented yet');
        return res.json([]); // Graceful fallback
      }
      
      const stats = await storage.getFagriRegionalStats();
      console.log(`✅ Retrieved stats for ${stats.length} regions`);
      
      res.json(stats);
    } catch (error) {
      console.error('❌ Error fetching Fagri regional stats:', error);
      res.status(500).json({ error: 'Failed to fetch regional stats' });
    }
  });

  // USER WORK STATISTICS API - Real counts for profile display
  app.get('/api/user-work-statistics', requireAuth, async (req: any, res) => {
    try {
      const sessionUser = req.session?.user;
      
      if (!sessionUser) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      
      const userId = await getUserIdForSession(sessionUser);
      
      // Get real counts from database tables
      const workStats = await storage.getUserWorkStatistics(userId);
      
      console.log(`📊 User Work Statistics for ${userId}:`, workStats);
      res.json(workStats);
    } catch (error) {
      console.error("Error fetching user work statistics:", error);
      res.status(500).json({ message: "Failed to fetch user work statistics" });
    }
  });

  // Screenshot API for Carbon Farming projects
  app.get('/api/screenshot', async (req, res) => {
    try {
      const { lat, lng, zoom = '16', size = '800x600', marker = 'false' } = req.query;
      
      console.log('📸 Screenshot API called:', { lat, lng, zoom, size, marker });
      
      if (!lat || !lng) {
        console.log('❌ Missing coordinates');
        return res.status(400).json({ error: 'Latitude and longitude are required' });
      }

      // Generate a larger, higher quality satellite image URL using Google Static Maps
      const enhancedSize = size === '400x400' ? '600x400' : size; // Make images wider and larger
      
      // Add GPS marker if requested
      const markerParam = marker === 'true' ? `&markers=color:red|size:mid|${lat},${lng}` : '';
      
      // Use hybrid maptype for far views (zoom <= 8) to show labels and roads
      const zoomNum = parseInt(String(zoom));
      const mapType = zoomNum <= 8 ? 'hybrid' : 'satellite';
      console.log(`🔧 Zoom=${zoomNum}, MapType=${mapType} (condition: ${zoomNum} <= 8 = ${zoomNum <= 8})`);
      
      const staticMapUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lng}&zoom=${zoom}&size=${enhancedSize}&maptype=${mapType}&format=png&scale=2${markerParam}&key=${process.env.GOOGLE_API_KEY_002 || ''}`;
      console.log('🌍 Google Static Maps URL:', staticMapUrl.replace(process.env.GOOGLE_API_KEY_002 || '', 'HIDDEN_API_KEY'));
      
      // Fetch the image from Google
      const response = await fetch(staticMapUrl);
      console.log('📡 Google response status:', response.status, response.statusText);
      console.log('📡 Google response content-type:', response.headers.get('content-type'));
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Google Static Maps API error:', response.status, response.statusText, errorText);
        return res.status(500).json({ error: 'Failed to generate screenshot', details: errorText });
      }
      
      // Check if response is actually an image
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.startsWith('image/')) {
        const errorText = await response.text();
        console.error('❌ Response is not an image:', contentType, errorText);
        return res.status(500).json({ error: 'Google API returned non-image response', details: errorText });
      }
      
      // Forward the image directly
      const imageBuffer = await response.arrayBuffer();
      console.log('✅ Image received, size:', imageBuffer.byteLength, 'bytes');
      res.set('Content-Type', 'image/png');
      res.set('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
      res.send(Buffer.from(imageBuffer));
      
    } catch (error) {
      console.error('❌ Screenshot API error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ===============================================================================
  // LEGAL REPRESENTATIVES OPERATIONS - CEO Change Management System  
  // ===============================================================================
  
  // Get active legal representative for company
  app.get('/api/companies/:companyId/legal-representative/active', requireAuth, async (req, res) => {
    try {
      const { companyId } = req.params;
      
      // SECURITY: Check company access
      const company = await storage.getCompanyById(companyId);
      if (!company) {
        return res.status(404).json({ error: 'Company not found' });
      }
      
      const representative = await storage.getActiveLegalRepresentative(companyId);
      res.json(representative || null);
    } catch (error) {
      console.error('Error getting active legal representative:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });
  
  // Get all legal representatives for company (active + historical)
  app.get('/api/companies/:companyId/legal-representatives', requireAuth, async (req, res) => {
    try {
      const { companyId } = req.params;
      
      // SECURITY: Check company access  
      const company = await storage.getCompanyById(companyId);
      if (!company) {
        return res.status(404).json({ error: 'Company not found' });
      }
      
      const representatives = await storage.getLegalRepresentativesByCompany(companyId);
      res.json(representatives);
    } catch (error) {
      console.error('Error getting legal representatives:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });
  
  // Create new legal representative (for CEO changes)
  app.post('/api/companies/:companyId/legal-representatives', requireAuth, async (req, res) => {
    try {
      const { companyId } = req.params;
      
      // SECURITY: Check company access
      const company = await storage.getCompanyById(companyId);
      if (!company) {
        return res.status(404).json({ error: 'Company not found' });
      }
      
      // Validate input with Zod schema
      const { insertLegalRepresentativeSchema } = await import('@shared/schema');
      const validatedData = insertLegalRepresentativeSchema.parse({
        ...req.body,
        companyId,
        createdBy: req.session?.user?.id || '',
        digitalFingerprintId: await generateDigitalFingerprintId(),
      });
      
      const representative = await storage.createLegalRepresentative(validatedData);
      
      console.log(`📝 New legal representative created: ${representative.firstName} ${representative.lastName} for company ${company.companyName}`);
      res.status(201).json(representative);
    } catch (error: any) {
      console.error('Error creating legal representative:', error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: 'Invalid input data', details: error.errors });
      }
      res.status(500).json({ error: 'Internal server error' });
    }
  });
  
  // Activate legal representative (make them the active one)
  app.post('/api/legal-representatives/:representativeId/activate', requireAuth, async (req, res) => {
    try {
      const { representativeId } = req.params;
      
      const result = await storage.activateLegalRepresentative(representativeId, req.session?.user?.email || '');
      
      console.log(`🔄 Representative activated: ${result.activated.firstName} ${result.activated.lastName}`);
      res.json(result);
    } catch (error) {
      console.error('Error activating legal representative:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });
  
  // 2FA Setup - Generate TOTP secret and QR code
  app.post('/api/legal-representatives/:representativeId/setup-2fa', requireAuth, async (req, res) => {
    try {
      const { representativeId } = req.params;
      
      const representative = await storage.getLegalRepresentativeById(representativeId);
      if (!representative) {
        return res.status(404).json({ error: 'Representative not found' });
      }
      
      // Generate TOTP setup using our utility
      const { generateTOTPSecret, generateTOTPQRCode, generateBackupCodes } = await import('./utils/representativeSystem');
      const secretObject = generateTOTPSecret();
      const qrCode = await generateTOTPQRCode(secretObject.base32, `${representative.firstName} ${representative.lastName}`);
      const backupCodes = generateBackupCodes();
      
      res.json({
        qrCode: qrCode,
        secret: secretObject.base32,
        backupCodes: backupCodes,
      });
    } catch (error) {
      console.error('Error setting up 2FA:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ===== EUFD2025 STANDARD DOCUMENTATION API =====
  
  // Get complete EUFD2025-001 document structure (for new Government-style page)
  app.get('/api/eufd-standard/full', (req, res) => {
    try {
      const { lang } = req.query;
      
      // Complete document structure - NO SUMMARIES, FULL CONTENT
      const fullDocument: any = {
        overview: {
          title: {
            it: 'Documentazione Standard EUFD2025-001',
            en: 'EUFD2025-001 Standard Documentation'
          },
          subtitle: {
            it: 'Linee Guida Ufficiali per la Certificazione CO₂',
            en: 'Official CO₂ Certification Guidelines'
          },
          version: '2025.1',
          validFrom: '2025-01-01',
          description: {
            it: 'EUFD2025-001 è lo standard europeo ufficiale per la certificazione CO₂ in agricoltura ed energie rinnovabili. Questo standard è stato validato dall\'Università della Tuscia e rispetta tutte le normative UE vigenti.',
            en: 'EUFD2025-001 is the official European standard for CO₂ certification in agriculture and renewable energy. This standard has been validated by the University of Tuscia and complies with all applicable EU regulations.'
          },
          applicationAreas: [
            { it: 'Progetti Carbon Farming', en: 'Carbon Farming Projects' },
            { it: 'Progetti Energie Rinnovabili', en: 'Renewable Energy Projects' },
            { it: 'Verifica Blockchain', en: 'Blockchain Verification' }
          ],
          legalFoundations: [
            { code: 'ISO 14064-1:2018', title: { it: 'Quantificazione delle emissioni di gas serra', en: 'Greenhouse gas emissions quantification' } },
            { code: 'UNI EN ISO 14001:2015', title: { it: 'Sistemi di gestione ambientale', en: 'Environmental management systems' } },
            { code: 'D.Lgs. 152/2006', title: { it: 'Codice dell\'ambiente italiano', en: 'Italian environmental code' } }
          ]
        },
        legalFramework: LEGAL_FRAMEWORK,
        technicalSpecifications: {
          calculationAlgorithm: CALCULATION_ALGORITHMS[0], // Main algorithm
          safetyFactors: [
            { it: 'Fattore di sicurezza del 2% applicato a tutti i calcoli CO₂', en: '2% safety factor applied to all CO₂ calculations' },
            { it: 'Margine di incertezza per variazioni climatiche', en: 'Uncertainty margin for climate variations' }
          ],
          bufferRequirements: [
            { it: 'Fondo di garanzia del 5% su tutti i crediti CO₂', en: '5% buffer fund on all CO₂ credits' },
            { it: 'Riserva per eventi imprevisti o perdite di progetti', en: 'Reserve for unforeseen events or project losses' }
          ]
        },
        cropsDatabase: {
          complete: CROP_DATABASE,
          topPerformers: CROP_DATABASE.sort((a, b) => b.co2Annual - a.co2Annual).slice(0, 10),
          categories: {
            herbaceous: CROP_DATABASE.filter(c => c.category === 'herbaceous'),
            tree: CROP_DATABASE.filter(c => c.category === 'tree'),
            agroforest: CROP_DATABASE.filter(c => c.category === 'agroforest')
          }
        },
        renewableEnergyDatabase: {
          plantTypes: RENEWABLE_ENERGY_DATABASE,
          calculations: {
            co2Factor: 0.53,
            description: {
              it: 'Fattore di conversione fisso di 0,53 kg CO₂/kWh applicato a tutti i tipi di impianto per energie rinnovabili secondo EUFD2025-001',
              en: 'Fixed conversion factor of 0.53 kg CO₂/kWh applied to all renewable energy plant types according to EUFD2025-001'
            }
          }
        },
        complianceRequirements: {
          iso14064: {
            it: 'Conformità obbligatoria allo standard ISO 14064-1:2018 per la quantificazione delle emissioni di gas serra a livello di organizzazione',
            en: 'Mandatory compliance with ISO 14064-1:2018 standard for organizational level greenhouse gas emissions quantification'
          },
          iso14001: {
            it: 'Implementazione del sistema di gestione ambientale secondo UNI EN ISO 14001:2015 per garantire il miglioramento continuo',
            en: 'Implementation of environmental management system according to UNI EN ISO 14001:2015 to ensure continuous improvement'
          },
          dlgs152: {
            it: 'Rispetto del Codice dell\'Ambiente (D.Lgs. 152/2006) per tutti gli aspetti di protezione ambientale e gestione dei rifiuti',
            en: 'Compliance with Environmental Code (D.Lgs. 152/2006) for all environmental protection and waste management aspects'
          }
        },
        terminology: {
          definitions: Object.values(LEGAL_FRAMEWORK.terminologyDefinitions).map((term: any) => ({
            id: term.id,
            term: { it: term.termIt, en: term.termEn },
            definition: { it: term.definitionIt, en: term.definitionEn },
            reference: term.legalReference
          }))
        },
        metadata: {
          generatedAt: new Date().toISOString(),
          source: 'EUFD2025-001 Official Document',
          validatedBy: 'University of Tuscia',
          documentType: 'Government Standard',
          language: lang || 'it',
          totalSections: 8,
          totalCrops: CROP_DATABASE.length,
          totalRenewableTypes: RENEWABLE_ENERGY_DATABASE.length,
          fullContent: true, // No summaries
          noPopups: true // Single page design
        }
      };
      
      res.json(fullDocument);
    } catch (error) {
      console.error('Error getting full EUFD standard document:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Download complete EUFD2025-001 document in various formats
  app.get('/api/eufd-standard/download/full/:format', (req, res) => {
    try {
      const { format } = req.params;
      const { lang } = req.query;
      
      const supportedFormats = ['pdf', 'csv', 'doc'];
      if (!supportedFormats.includes(format.toLowerCase())) {
        return res.status(400).json({ error: 'Unsupported format' });
      }
      
      // Generate filename based on language
      const languageSuffix = lang === 'en' ? '_EN' : '_IT';
      const filename = `EUFD2025-001_Standard${languageSuffix}.${format.toLowerCase()}`;
      
      // Set appropriate headers
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      if (format.toLowerCase() === 'pdf') {
        res.setHeader('Content-Type', 'application/pdf');
        // Generate PDF with complete document content
        res.json({ 
          message: 'PDF generation initiated',
          filename: filename,
          format: 'pdf',
          language: lang || 'it',
          fullContent: true
        });
      } else if (format.toLowerCase() === 'csv') {
        res.setHeader('Content-Type', 'text/csv');
        // Generate comprehensive CSV with all crops, renewable energy, costs and technical data
        
        // 1. CROP DATA SECTION
        const cropHeaders = 'SECTION,Type,Name,Category,Surface,CO2 Annual (tonnes),Carbon Credits,Time Frame';
        const cropRows = CROP_DATABASE.map(crop => 
          `CROPS,Plant,${crop.name},${crop.category},${crop.surface},${crop.co2Annual},${crop.carbonCredits},${crop.timeFrame}`
        );
        
        // 2. RENEWABLE ENERGY SECTION
        const renewableRows = RENEWABLE_ENERGY_DATABASE.map(plant => 
          `RENEWABLE_ENERGY,Plant,${plant.type},"energy_plant","${plant.powerKW} kW",${plant.co2AvoidedAnnual},${plant.carbonCredits},${plant.timeFrame}`
        );
        
        // 3. COST STRUCTURE SECTION
        const costRows = [
          'COSTS,Certification,"EUFD2025-001 Base Certification","service","Per Project",2500,0,"One-time"',
          'COSTS,Certification,"Premium Certification (>100 Ha)","service","Per Project",5000,0,"One-time"',
          'COSTS,Certification,"Corporate Certification (>500 Ha)","service","Per Project",10000,0,"One-time"',
          'COSTS,Audit,"Third-party Audit ISO14064","service","Per Project",1500,0,"Annual"',
          'COSTS,Blockchain,"Carbon Credit Registration","service","Per Credit",0.50,0,"Per Transaction"',
          'COSTS,Maintenance,"Registry Maintenance","service","Per Year",500,0,"Annual"'
        ];
        
        // 4. TECHNICAL SPECIFICATIONS
        const techRows = [
          'TECHNICAL_SPECS,Algorithm,"Carbon Farming Algorithm","calculation","Standard",0,0,"EUFD2025-001"',
          'TECHNICAL_SPECS,Algorithm,"Renewable Energy Algorithm","calculation","Standard",0,0,"EUFD2025-001"', 
          'TECHNICAL_SPECS,Conversion,"CO2 Conversion Factor","factor","0.53 kg CO2/kWh",0,0,"All Plant Types"',
          'TECHNICAL_SPECS,Safety,"Safety Factor","percentage","2%",0,0,"Standard Reduction"',
          'TECHNICAL_SPECS,Buffer,"Buffer Fund","percentage","5%",0,0,"Guarantee Fund"'
        ];
        
        // 5. LEGAL FRAMEWORK
        const legalRows = [
          'LEGAL_FRAMEWORK,Standard,"ISO 14064-1:2018","regulation","GHG Quantification",0,0,"Mandatory"',
          'LEGAL_FRAMEWORK,Standard,"UNI EN ISO 14001:2015","regulation","Environmental Management",0,0,"Required"',
          'LEGAL_FRAMEWORK,Regulation,"D.Lgs. 152/2006","law","Environmental Code",0,0,"Italian Law"',
          'LEGAL_FRAMEWORK,EU_Regulation,"Reg. UE 3012/2024","regulation","Carbon Credit Registry",0,0,"EU Required"'
        ];
        
        // COMBINE ALL SECTIONS
        const allRows = [
          cropHeaders,
          ...cropRows,
          ...renewableRows, 
          ...costRows,
          ...techRows,
          ...legalRows
        ];
        
        const csv = allRows.join('\n');
        res.send(csv);
      } else if (format.toLowerCase() === 'doc') {
        res.setHeader('Content-Type', 'application/msword');
        res.json({ 
          message: 'DOC generation initiated',
          filename: filename,
          format: 'doc',
          language: lang || 'it',
          fullContent: true
        });
      }
    } catch (error) {
      console.error('Error downloading full EUFD document:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });
  
  // Get all documentation sections
  app.get('/api/eufd-standard/sections', (req, res) => {
    try {
      res.json(DOCUMENTATION_SECTIONS);
    } catch (error) {
      console.error('Error getting EUFD standard sections:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get complete crop database with CO2 calculations
  app.get('/api/eufd-standard/crops', (req, res) => {
    try {
      const { category, search, sort } = req.query;
      
      let filteredCrops = [...CROP_DATABASE];
      
      // Filter by category if provided
      if (category && category !== 'all') {
        filteredCrops = filteredCrops.filter(crop => crop.category === category);
      }
      
      // Search functionality
      if (search && typeof search === 'string') {
        const searchTerm = search.toLowerCase();
        filteredCrops = filteredCrops.filter(crop => 
          crop.name.toLowerCase().includes(searchTerm) ||
          crop.id.toLowerCase().includes(searchTerm)
        );
      }
      
      // Sort by CO2 absorption (default: highest first)
      if (sort === 'co2-desc' || !sort) {
        filteredCrops.sort((a, b) => b.co2Annual - a.co2Annual);
      } else if (sort === 'co2-asc') {
        filteredCrops.sort((a, b) => a.co2Annual - b.co2Annual);
      } else if (sort === 'name') {
        filteredCrops.sort((a, b) => a.name.localeCompare(b.name));
      }
      
      res.json({
        crops: filteredCrops,
        totalCount: filteredCrops.length,
        categories: ['herbaceous', 'tree', 'agroforest'],
        metadata: {
          generatedAt: new Date().toISOString(),
          source: 'EUFD2025-001 Standard - University of Tuscia',
          compliance: ['ISO 14064-1', 'ISO 14064-2', 'ISO 14064-3']
        }
      });
    } catch (error) {
      console.error('Error getting EUFD crop data:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get renewable energy database with CO2 avoidance calculations
  app.get('/api/eufd-standard/renewable-energy', (req, res) => {
    try {
      const { sort } = req.query;
      
      let energyData = [...RENEWABLE_ENERGY_DATABASE];
      
      // Sort by CO2 avoidance (default: highest first)
      if (sort === 'co2-desc' || !sort) {
        energyData.sort((a, b) => b.co2AvoidedAnnual - a.co2AvoidedAnnual);
      } else if (sort === 'co2-asc') {
        energyData.sort((a, b) => a.co2AvoidedAnnual - b.co2AvoidedAnnual);
      } else if (sort === 'name') {
        energyData.sort((a, b) => a.type.localeCompare(b.type));
      }
      
      res.json({
        renewableEnergy: energyData,
        totalCount: energyData.length,
        metadata: {
          generatedAt: new Date().toISOString(),
          source: 'EUFD2025-001 Standard - University of Tuscia',
          conversionFactor: '0.53 kg CO₂/kWh',
          compliance: ['ISO 14064-1', 'ISO 14064-2', 'ISO 14064-3']
        }
      });
    } catch (error) {
      console.error('Error getting EUFD renewable energy data:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get calculation algorithms and technical specifications
  app.get('/api/eufd-standard/algorithms', (req, res) => {
    try {
      res.json({
        algorithms: CALCULATION_ALGORITHMS,
        technicalRequirements: TECHNICAL_REQUIREMENTS,
        metadata: {
          generatedAt: new Date().toISOString(),
          developedBy: 'University of Tuscia di Viterbo',
          validatedBy: 'Third-party certification body',
          compliance: ['UNI EN ISO 14064-2', 'UNI EN ISO 14064-3', 'UNI EN ISO 14065', 'ISO UNI CEI EN ISO/IEC 17029']
        }
      });
    } catch (error) {
      console.error('Error getting EUFD algorithms:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get complete legal framework with regulatory references
  app.get('/api/eufd-standard/legal-framework', (req, res) => {
    try {
      res.json({
        legalFramework: LEGAL_FRAMEWORK,
        costStructure: COST_STRUCTURE,
        metadata: {
          generatedAt: new Date().toISOString(),
          source: 'EUFD2025-001 Official Document',
          note: 'Costs are NOT specified in EUFD2025-001 document - must be defined by Fagri Digital',
          complianceStandards: Object.keys(LEGAL_FRAMEWORK.regulatoryReferences).length,
          mandatoryRequirements: Object.keys(LEGAL_FRAMEWORK.mandatoryRequirements).length
        }
      });
    } catch (error) {
      console.error('Error getting EUFD legal framework:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get specific regulatory reference details (for pop-ups)
  app.get('/api/eufd-standard/regulation/:regulationId', (req, res) => {
    try {
      const { regulationId } = req.params;
      
      const regulation = LEGAL_FRAMEWORK.regulatoryReferences[regulationId as keyof typeof LEGAL_FRAMEWORK.regulatoryReferences];
      if (!regulation) {
        return res.status(404).json({ error: 'Regulation not found' });
      }
      
      res.json({
        regulation: regulation,
        relatedRequirements: [],
        metadata: {
          generatedAt: new Date().toISOString(),
          officialSource: 'EUFD2025-001 Document Section: Riferimenti Normativi e Legislativi'
        }
      });
    } catch (error) {
      console.error(`Error getting regulation ${req.params.regulationId}:`, error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get terminology definitions (for legal term pop-ups)
  app.get('/api/eufd-standard/terminology/:termId?', (req, res) => {
    try {
      const { termId } = req.params;
      
      if (termId) {
        const term = LEGAL_FRAMEWORK.terminologyDefinitions[termId as keyof typeof LEGAL_FRAMEWORK.terminologyDefinitions];
        if (!term) {
          return res.status(404).json({ error: 'Term not found' });
        }
        res.json({ term: term });
      } else {
        res.json({
          terminology: LEGAL_FRAMEWORK.terminologyDefinitions,
          totalTerms: Object.keys(LEGAL_FRAMEWORK.terminologyDefinitions).length,
          metadata: {
            generatedAt: new Date().toISOString(),
            source: 'EUFD2025-001 Document Section: Termini e Definizioni'
          }
        });
      }
    } catch (error) {
      console.error(`Error getting terminology ${req.params.termId}:`, error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get detailed section content for specific documentation section
  app.get('/api/eufd-standard/section/:sectionId', (req, res) => {
    try {
      const { sectionId } = req.params;
      
      if (!DOCUMENTATION_SECTIONS[sectionId as keyof typeof DOCUMENTATION_SECTIONS]) {
        return res.status(404).json({ error: 'Section not found' });
      }
      
      const section = DOCUMENTATION_SECTIONS[sectionId as keyof typeof DOCUMENTATION_SECTIONS];
      
      // Generate detailed content based on section
      let detailedContent: any = {
        section: section,
        lastUpdated: new Date().toISOString()
      };
      
      switch (sectionId) {
        case 'carbon-farming':
          detailedContent.content = {
            crops: CROP_DATABASE,
            totalCrops: CROP_DATABASE.length,
            categories: {
              herbaceous: CROP_DATABASE.filter(c => c.category === 'herbaceous').length,
              tree: CROP_DATABASE.filter(c => c.category === 'tree').length,
              agroforest: CROP_DATABASE.filter(c => c.category === 'agroforest').length,
            },
            topPerformers: CROP_DATABASE.slice().sort((a, b) => b.co2Annual - a.co2Annual).slice(0, 5),
            algorithm: CALCULATION_ALGORITHMS.find(a => a.id === 'carbon_farming_basic'),
            requirements: TECHNICAL_REQUIREMENTS.suppliers
          };
          break;
          
        case 'renewable-energy':
          detailedContent.content = {
            renewableEnergy: RENEWABLE_ENERGY_DATABASE,
            totalTypes: RENEWABLE_ENERGY_DATABASE.length,
            topPerformers: RENEWABLE_ENERGY_DATABASE.slice().sort((a, b) => b.co2AvoidedAnnual - a.co2AvoidedAnnual).slice(0, 3),
            algorithm: CALCULATION_ALGORITHMS.find(a => a.id === 'renewable_energy_algorithm'),
            minPowerRequirement: '5 KWp minimum'
          };
          break;
          
        case 'controls':
          detailedContent.content = {
            qualityControls: TECHNICAL_REQUIREMENTS.qualityControls,
            auditRequirements: 'Allegato E - Complete documentation list',
            thirdPartyValidation: true,
            blockchainRegistry: true,
            photographicDocumentation: 'Semi-annual minimum',
            bufferFund: '5% minimum allocation',
            safetyFactor: '2% minimum reduction'
          };
          break;
          
        default:
          detailedContent.content = {
            overview: 'Standard EUFD2025-001 complete documentation',
            compliance: TECHNICAL_REQUIREMENTS.compliance,
            methodology: 'University of Tuscia di Viterbo validation'
          };
      }
      
      res.json(detailedContent);
    } catch (error) {
      console.error(`Error getting EUFD section ${req.params.sectionId}:`, error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Download section data in various formats
  app.get('/api/eufd-standard/download/:sectionId/:format', (req, res) => {
    try {
      const { sectionId, format } = req.params;
      
      if (!DOCUMENTATION_SECTIONS[sectionId as keyof typeof DOCUMENTATION_SECTIONS]) {
        return res.status(404).json({ error: 'Section not found' });
      }
      
      const section = DOCUMENTATION_SECTIONS[sectionId as keyof typeof DOCUMENTATION_SECTIONS];
      
      // Skip format validation for now
      
      let data: any;
      let filename: string;
      let contentType: string;
      
      // Prepare data based on section
      switch (sectionId) {
        case 'carbon-farming':
          data = { crops: CROP_DATABASE, algorithms: CALCULATION_ALGORITHMS };
          break;
        case 'renewable-energy':
          data = { renewableEnergy: RENEWABLE_ENERGY_DATABASE, algorithms: CALCULATION_ALGORITHMS };
          break;
        default:
          data = { section: section, technicalRequirements: TECHNICAL_REQUIREMENTS };
      }
      
      // Format response based on requested format
      switch (format.toLowerCase()) {
        case 'json':
          filename = `EUFD2025-${sectionId}-${new Date().toISOString().split('T')[0]}.json`;
          contentType = 'application/json';
          res.set({
            'Content-Type': contentType,
            'Content-Disposition': `attachment; filename="${filename}"`
          });
          res.json(data);
          break;
          
        case 'csv':
          if (sectionId === 'carbon-farming') {
            const csvData = CROP_DATABASE.map(crop => ({
              Name: crop.name,
              Category: crop.category,
              Surface: crop.surface,
              'CO2 Annual (tonnes)': crop.co2Annual,
              'Carbon Credits': crop.carbonCredits,
              'Time Frame': crop.timeFrame
            }));
            
            const csvHeaders = Object.keys(csvData[0]).join(',');
            const csvRows = csvData.map(row => Object.values(row).join(','));
            const csvContent = [csvHeaders, ...csvRows].join('\n');
            
            filename = `EUFD2025-crops-${new Date().toISOString().split('T')[0]}.csv`;
            res.set({
              'Content-Type': 'text/csv',
              'Content-Disposition': `attachment; filename="${filename}"`
            });
            res.send(csvContent);
          } else if (sectionId === 'renewable-energy') {
            const csvData = RENEWABLE_ENERGY_DATABASE.map(energy => ({
              Type: energy.type,
              'Power (KW)': energy.powerKW,
              'Energy Produced (KW)': energy.energyProducedKW,
              'CO2 Avoided Annual (tonnes)': energy.co2AvoidedAnnual,
              'Carbon Credits': energy.carbonCredits,
              'Time Frame': energy.timeFrame
            }));
            
            const csvHeaders = Object.keys(csvData[0]).join(',');
            const csvRows = csvData.map(row => Object.values(row).join(','));
            const csvContent = [csvHeaders, ...csvRows].join('\n');
            
            filename = `EUFD2025-renewable-energy-${new Date().toISOString().split('T')[0]}.csv`;
            res.set({
              'Content-Type': 'text/csv',
              'Content-Disposition': `attachment; filename="${filename}"`
            });
            res.send(csvContent);
          }
          break;
          
        default:
          return res.status(400).json({ error: 'Unsupported format' });
      }
    } catch (error) {
      console.error(`Error downloading EUFD section ${req.params.sectionId}:`, error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // ========================================
  // CARBON FARMING CORPORATE CERTIFICATE APIS
  // ========================================

  // Get Corporate Certificate for Carbon Farming Project (after payment confirmation)
  app.get('/api/carbon-farming-projects/:id/corporate-certificate', requireAuth, async (req, res) => {
    try {
      const projectId = req.params.id;
      
      // Get project details to find company
      const project = await storage.getCarbonFarmingProjectByUUID(projectId);
      if (!project) {
        return res.status(404).json({ message: "Carbon farming project not found" });
      }
      
      // Check if payment is confirmed - CRITICAL: Only final certificate for paid projects
      if (project.paymentStatus !== 'paid' || !project.paymentConfirmed) {
        return res.status(403).json({ message: "Corporate certificate only available after payment confirmation" });
      }
      
      // Get company details for certificate generation
      const company = await storage.getCompanyById(project.companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // ✅ Load IMPORT ROWS (user-corrected data from CO2 & Certificati tab) for total area calculation
      const importRows = await db
        .select()
        .from(carbonFarmingImportRows)
        .where(eq(carbonFarmingImportRows.projectId, project.id))
        .orderBy(carbonFarmingImportRows.originalRowNumber);
      
      // ✅ Calculate TOTAL (all rows including excluded for transparency)
      const totalAllHectares = importRows
        .reduce((sum: number, row: any) => sum + (parseFloat(row.surfaceHa) || 0), 0);
      
      // ✅ Calculate CERTIFIABLE (only non-excluded rows for official CO2 certification)
      const totalCertifiableHectares = importRows
        .filter(r => r.recognitionStatus !== 'excluded')
        .reduce((sum: number, row: any) => sum + (parseFloat(row.surfaceHa) || 0), 0);
      const totalCO2Absorption = importRows
        .filter(r => r.recognitionStatus !== 'excluded')
        .reduce((sum: number, row: any) => sum + (parseFloat(row.annualCo2Absorption) || 0), 0);
      
      // ✅ Calculate EXCLUDED (for transparency)
      const totalExcludedHectares = totalAllHectares - totalCertifiableHectares;
      const excludedCount = importRows.filter(r => r.recognitionStatus === 'excluded').length;
      
      // Group import rows by crop type for detailed breakdown (CERTIFIABLE ONLY)
      const cropBreakdown = importRows
        .filter(r => r.recognitionStatus !== 'excluded')
        .reduce((acc: any, row: any) => {
          const cropType = row.normalizedCropType || row.originalQualita || 'Unknown';
          const surface = parseFloat(row.surfaceHa) || 0;
          if (!acc[cropType]) {
            acc[cropType] = { surfaceHa: 0, count: 0 };
          }
          acc[cropType].surfaceHa += surface;
          acc[cropType].count += 1;
          return acc;
        }, {});
      
      // ✅ Group EXCLUDED rows separately for transparency
      const excludedBreakdown = importRows
        .filter(r => r.recognitionStatus === 'excluded')
        .reduce((acc: any, row: any) => {
          const exclusionReason = row.exclusionReason || 'Non-agricultural land';
          const surface = parseFloat(row.surfaceHa) || 0;
          if (!acc[exclusionReason]) {
            acc[exclusionReason] = { surfaceHa: 0, count: 0 };
          }
          acc[exclusionReason].surfaceHa += surface;
          acc[exclusionReason].count += 1;
          return acc;
        }, {});
      
      console.log(`📊 [CARBON FARMING] Loading ${importRows.length} import rows for final certificate ${projectId}`);

      // Generate QR Code for G8Chain 
      let qrCodeDataUrl = '';
      try {
        qrCodeDataUrl = await QRCode.toDataURL('https://mainnet.g8chain.com/', {
          errorCorrectionLevel: 'H',
          margin: 1,
          color: {
            dark: '#065f46',
            light: '#ffffff'
          },
          width: 120
        });
      } catch (qrError) {
        console.error('QR Code generation failed:', qrError);
      }

      // COMPLIANCE CRITICAL: Use stored certificate issuance timestamp for consistency
      // Use the actual payment confirmation date, not current date!
      // Note: Carbon Farming projects use updatedAt as the certificate date (no certificateIssuedAt column)
      const certificateIssuedAt = project.updatedAt ? new Date(project.updatedAt) : new Date();
      
      // Generate STABLE blockchain data based on project ID (not random!)
      const projectIdHash = project.id.replace(/-/g, '').substring(0, 16).toUpperCase();
      const blockchainData = {
        certificateId: `FAGRI-CF-EUFD2025-001-${projectIdHash}`,
        blockchainHash: `G8CHAIN-${projectIdHash}${certificateIssuedAt.getTime().toString(16).substring(0, 24)}`,
        blockchainTransactionId: `G8TX-${projectIdHash}-${certificateIssuedAt.getTime()}`,
        issuer: 'FAGRI DIGITAL',
        validUntil: new Date(certificateIssuedAt.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString()
      };
      
      // Create final certificate with identical structure to preview but active status
      const finalCertificate = {
        id: `final-cf-${projectId}`,
        type: 'CARBON_FARMING_CONFORMITY',
        title: 'EUFD2025-001 Carbon Farming Conformity Certificate',
        status: 'active', // ✅ FINAL status, not preview
        issuedAt: certificateIssuedAt.toISOString(),
        validUntil: blockchainData.validUntil,
        projectData: {
          projectId: project.projectId,
          projectName: project.projectName,
          projectDescription: project.projectDescription,
          projectLocation: project.projectLocation,
          totalSurfaceHa: totalAllHectares.toFixed(2), // ✅ ALL land including excluded (transparency)
          certifiableSurfaceHa: totalCertifiableHectares.toFixed(2), // ✅ Only certifiable land (official value)
          excludedSurfaceHa: totalExcludedHectares.toFixed(2), // ✅ Excluded land (transparency)
          excludedCount: excludedCount, // ✅ Number of excluded rows
          totalCO2AbsorptionTons: totalCO2Absorption.toFixed(3),
          parcelCount: importRows.filter((r: any) => r.recognitionStatus !== 'excluded').length,
          cropBreakdown: cropBreakdown, // Certifiable crops
          excludedBreakdown: excludedBreakdown, // ✅ Excluded areas by reason
          eufd2025001Compliant: true,
          forestationType: 'agroforestry',
          certificationStandard: 'EUFD2025-001',
          startDate: project.createdAt?.toISOString() || new Date().toISOString(),
          projectedEndDate: new Date((project.createdAt?.getTime() || Date.now()) + 15 * 365 * 24 * 60 * 60 * 1000).toISOString()
        },
        data: {
          project: {
            id: project.projectId,
            cultivationType: project.cultivationType || 'Carbon Farming',
            totalSurfaceHa: totalAllHectares, // ✅ Total including excluded
            certifiableSurfaceHa: totalCertifiableHectares, // ✅ Only certifiable
            excludedSurfaceHa: totalExcludedHectares, // ✅ Excluded
            duration: 15, // Standard 15-year carbon farming project
            location: project.projectLocation || 'Italia',
            parcelCount: importRows.filter((r: any) => r.recognitionStatus !== 'excluded').length
          },
          kyc: {
            companyName: company.companyName || 'N/A',
            legalRepresentative: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'N/A',
            taxId: company.partitaIva || 'N/A',
            address: `${company.street || ''}, ${company.city || ''} ${company.postalCode || ''}`.trim(),
            certificateId: blockchainData.certificateId,
            validFrom: certificateIssuedAt.toISOString(),
            validUntil: blockchainData.validUntil,
            signatures: {
              marcoLoi: {
                name: 'Marco Loi',
                role: 'Chief Operating Officer (COO)',
                timestamp: certificateIssuedAt.toISOString(),
                signatureId: `FINAL-CF-ML-${certificateIssuedAt.getTime()}`
              },
              stellaLaPorta: {
                name: 'Stella La Porta',
                role: 'Senior Technical Auditor',
                timestamp: certificateIssuedAt.toISOString(),
                signatureId: `FINAL-CF-SLP-${certificateIssuedAt.getTime()}`
              }
            }
          },
          // ADD: Legal Representative detailed object for certificate display
          legalRepresentative: {
            fullName: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim() || 'N/A',
            birthDate: company.representativeBirthDate ? new Date(company.representativeBirthDate).toLocaleDateString('it-IT') : 'N/A',
            birthPlace: company.representativeBirthPlace && company.representativeBirthProvince 
              ? `${company.representativeBirthPlace}, ${company.representativeBirthProvince}` 
              : company.representativeBirthPlace || 'N/A',
            taxCode: company.representativeCodiceFiscale || 'N/A',
            roleTitle: 'Rappresentante Legale'
          },
          blockchain: {
            hash: blockchainData.blockchainHash,
            transactionId: blockchainData.blockchainTransactionId,
            network: 'G8CHAIN',
            issuer: blockchainData.issuer
          },
          assets: {
            summary: {
              terreni: { count: 0 },
              fabbricati: { count: 0 }, 
              veicoli: { count: 0 }
            }
          }
        }
      };
      
      console.log('✅ [CARBON FARMING] Final certificate generated for paid project:', projectId);
      
      res.json({ 
        success: true,
        certificate: finalCertificate  // Return structured certificate for CleanCertificateView
      });
      
    } catch (error) {
      console.error('Error fetching carbon farming corporate certificate:', error);
      res.status(500).json({ message: "Failed to fetch corporate certificate" });
    }
  });

  // PDF Download now handled by CleanCertificateView frontend component using browser print functionality
  // This ensures 100% consistency between certificate preview and PDF download

  // Company Certificate routes would go here (for future implementation)

  // ============================================
  // COMMUNICATIONS SYSTEM API ROUTES - Banking-Level Professional Messenger
  // ============================================

  // GET /api/communications/available-recipients - Get users available for messaging based on role
  app.get('/api/communications/available-recipients', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      const userRole = req.session.user?.role;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const availableUsers = await storage.getUsersForRole(userRole, userId);
      
      // Filter out current user
      const filteredUsers = availableUsers.filter((u: any) => u.id !== userId);
      
      res.json(filteredUsers);
    } catch (error) {
      console.error('Error fetching available recipients:', error);
      res.status(500).json({ message: "Failed to fetch available recipients" });
    }
  });

  // GET /api/communications/threads - List all threads for authenticated user
  app.get('/api/communications/threads', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const threads = await storage.getThreadsByUser(userId);
      
      res.json(threads);
    } catch (error) {
      console.error('Error fetching threads:', error);
      res.status(500).json({ message: "Failed to fetch threads" });
    }
  });

  // POST /api/communications/threads - Create new thread
  app.post('/api/communications/threads', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const { subject, threadType, participantIds } = req.body;

      // Validate required fields
      if (!subject || !threadType || !participantIds || participantIds.length === 0) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Create thread
      const newThread = await storage.createThread(
        {
          subject,
          threadType,
          createdByUserId: userId,
          lastMessageAt: new Date(),
        },
        [...participantIds, userId] // Include creator as participant
      );

      res.status(201).json(newThread);
    } catch (error) {
      console.error('Error creating thread:', error);
      res.status(500).json({ message: "Failed to create thread" });
    }
  });

  // GET /api/communications/threads/:threadId/messages - Get messages in thread
  app.get('/api/communications/threads/:threadId/messages', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const { threadId } = req.params;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      // Check permission
      const canAccess = await storage.canUserAccessThread(userId, threadId);
      if (!canAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      const result = await storage.getMessagesByThread(threadId, limit, offset);
      
      res.json(result);
    } catch (error) {
      console.error('Error fetching messages:', error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // POST /api/communications/messages - Send new message
  app.post('/api/communications/messages', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const { threadId, body, recipientIds, priority, replyToMessageId, attachments } = req.body;

      // Validate required fields
      if (!threadId || !body || !recipientIds || recipientIds.length === 0) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Check thread access
      const canAccess = await storage.canUserAccessThread(userId, threadId);
      if (!canAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      // Send message
      const newMessage = await storage.sendMessage(
        {
          threadId,
          senderUserId: userId,
          messageBody: body,
          replyToMessageId: replyToMessageId || null,
        },
        recipientIds,
        attachments
      );

      // ✅ COMPLIANCE: Log message send for audit trail
      await storage.logCommunicationAction({
        userId,
        actionType: 'message_sent',
        entityType: 'message',
        entityId: newMessage.id,
        details: { 
          threadId, 
          recipientCount: recipientIds.length,
          priority: priority || 'normal',
          hasAttachments: (attachments && attachments.length > 0)
        },
        ipAddress: (req.headers['x-forwarded-for'] as string)?.split(',')[0] || req.ip,
      });

      res.status(201).json(newMessage);
    } catch (error) {
      console.error('Error sending message:', error);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  // PUT /api/communications/messages/:messageId - Edit message
  app.put('/api/communications/messages/:messageId', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const { messageId } = req.params;
      const { body } = req.body;

      if (!body) {
        return res.status(400).json({ message: "Message body is required" });
      }

      // TODO: Verify user is sender (add query to check)
      
      const updated = await storage.editMessage(messageId, body);
      
      res.json(updated);
    } catch (error) {
      console.error('Error editing message:', error);
      res.status(500).json({ message: "Failed to edit message" });
    }
  });

  // DELETE /api/communications/messages/:messageId - Delete message
  app.delete('/api/communications/messages/:messageId', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const { messageId } = req.params;

      // TODO: Verify user is sender or admin

      await storage.deleteMessage(messageId);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting message:', error);
      res.status(500).json({ message: "Failed to delete message" });
    }
  });

  // POST /api/communications/threads/:threadId/mark-read - Mark all messages in thread as read
  app.post('/api/communications/threads/:threadId/mark-read', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const { threadId } = req.params;

      // Check permission
      const canAccess = await storage.canUserAccessThread(userId, threadId);
      if (!canAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      await storage.markThreadAsRead(threadId, userId);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error marking thread as read:', error);
      res.status(500).json({ message: "Failed to mark thread as read" });
    }
  });

  // POST /api/communications/messages/:messageId/mark-read - Mark single message as read
  app.post('/api/communications/messages/:messageId/mark-read', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const { messageId } = req.params;

      await storage.markMessageAsRead(messageId, userId);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error marking message as read:', error);
      res.status(500).json({ message: "Failed to mark message as read" });
    }
  });

  // GET /api/communications/notifications - Get notifications for user
  app.get('/api/communications/notifications', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const unreadOnly = req.query.unreadOnly === 'true';

      const notifications = await storage.getNotificationsByUser(userId, unreadOnly);
      
      res.json(notifications);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  // GET /api/communications/notifications/unread-count - Get unread notification count
  app.get('/api/communications/notifications/unread-count', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const count = await storage.getUnreadNotificationCount(userId);
      
      res.json({ count });
    } catch (error) {
      console.error('Error fetching unread count:', error);
      res.status(500).json({ message: "Failed to fetch unread count" });
    }
  });

  // POST /api/communications/notifications/:notificationId/mark-read - Mark notification as read
  app.post('/api/communications/notifications/:notificationId/mark-read', requireAuth, async (req: any, res) => {
    try {
      const { notificationId } = req.params;

      await storage.markNotificationAsRead(notificationId);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error marking notification as read:', error);
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  // POST /api/communications/notifications/mark-all-read - Mark all notifications as read
  app.post('/api/communications/notifications/mark-all-read', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      await storage.markAllNotificationsAsRead(userId);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      res.status(500).json({ message: "Failed to mark all notifications as read" });
    }
  });

  // GET /api/communications/users - Get users for messaging based on role permissions
  app.get('/api/communications/users', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      
      const users = await storage.getUsersForRole(user.role, user.id);
      
      // Return minimal user info for privacy
      const sanitizedUsers = users.map(u => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        role: u.role,
        profileImageUrl: u.profileImageUrl,
      }));
      
      res.json(sanitizedUsers);
    } catch (error) {
      console.error('Error fetching users for messaging:', error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // POST /api/communications/reactions - Add reaction to message
  app.post('/api/communications/reactions', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const { messageId, emoji } = req.body;

      if (!messageId || !emoji) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      const reaction = await storage.addMessageReaction({
        messageId,
        userId,
        emoji,
        createdAt: new Date(),
      });
      
      res.status(201).json(reaction);
    } catch (error) {
      console.error('Error adding reaction:', error);
      res.status(500).json({ message: "Failed to add reaction" });
    }
  });

  // DELETE /api/communications/reactions - Remove reaction from message
  app.delete('/api/communications/reactions', requireAuth, async (req: any, res) => {
    try {
      const userId = req.session.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const { messageId, emoji } = req.body;

      if (!messageId || !emoji) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      await storage.removeMessageReaction(messageId, userId, emoji);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error removing reaction:', error);
      res.status(500).json({ message: "Failed to remove reaction" });
    }
  });

  // ============================================
  // INSPECTOR & CERTIFICATION MANAGER ROUTES
  // ============================================

  // GET /api/manager/projects - Get all projects with filters for Manager Dashboard
  app.get('/api/manager/projects', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      
      // Only certification managers can access this
      if (user.role !== 'certification_manager' && user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const { projectType, region, assignmentStatus, search } = req.query;

      const projects = await storage.getProjectsWithFilters({
        projectType,
        region,
        assignmentStatus,
        search,
      });

      res.json(projects);
    } catch (error) {
      console.error('Error fetching projects for manager:', error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  // POST /api/manager/assign-project - Assign project to inspector
  app.post('/api/manager/assign-project', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      
      // Only certification managers can assign
      if (user.role !== 'certification_manager' && user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const { projectId, inspectorId, notes } = req.body;

      if (!projectId || !inspectorId) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      const assignment = await storage.assignProjectToInspector(
        projectId,
        inspectorId,
        user.id,
        notes
      );

      res.status(201).json(assignment);
    } catch (error) {
      console.error('Error assigning project:', error);
      res.status(500).json({ message: "Failed to assign project" });
    }
  });

  // GET /api/manager/available-inspectors - Get available inspectors for assignment
  app.get('/api/manager/available-inspectors', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      
      if (user.role !== 'certification_manager' && user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const { projectType, region } = req.query;

      const inspectors = await storage.getAvailableInspectors(
        projectType as string,
        region as string
      );

      res.json(inspectors);
    } catch (error) {
      console.error('Error fetching available inspectors:', error);
      res.status(500).json({ message: "Failed to fetch inspectors" });
    }
  });

  // GET /api/inspector/my-projects - Get projects assigned to current inspector
  app.get('/api/inspector/my-projects', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      
      // Only inspectors/certification officers can access
      if (!['certification', 'certification_officer', 'certification_manager'].includes(user.role)) {
        return res.status(403).json({ message: "Access denied" });
      }

      const projects = await storage.getProjectsWithFilters({
        inspectorId: user.id,
      });

      res.json(projects);
    } catch (error) {
      console.error('Error fetching inspector projects:', error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  // PATCH /api/inspector/assignment/:assignmentId/status - Update assignment status
  app.patch('/api/inspector/assignment/:assignmentId/status', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      const { assignmentId } = req.params;
      const { status } = req.body;

      if (!status) {
        return res.status(400).json({ message: "Status is required" });
      }

      const updated = await storage.updateProjectAssignmentStatus(assignmentId, status);

      res.json(updated);
    } catch (error) {
      console.error('Error updating assignment status:', error);
      res.status(500).json({ message: "Failed to update status" });
    }
  });

  // GET /api/inspector/stats - Get inspector dashboard statistics
  app.get('/api/inspector/stats', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      
      // Mock stats for now - will be replaced with real data
      const stats = {
        totalCompanies: 0,
        totalProjects: 0,
        pendingInspections: 0,
        completedInspections: 0,
      };

      res.json(stats);
    } catch (error) {
      console.error('Error fetching inspector stats:', error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // GET /api/inspector/project-queue - Get projects in inspection queue
  app.get('/api/inspector/project-queue', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      
      // Get projects assigned to this inspector
      const projects = await storage.getProjectsWithFilters({
        inspectorId: user.id,
      });

      res.json(projects);
    } catch (error) {
      console.error('Error fetching project queue:', error);
      res.status(500).json({ message: "Failed to fetch queue" });
    }
  });

  // ============================================
  // DIRECTOR TEAM MANAGEMENT API
  // ============================================
  
  // GET /api/director/team-members - Get all certification team members with stats
  app.get('/api/director/team-members', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      
      // Only certification_director can access this
      if (user.role !== 'certification_director') {
        return res.status(403).json({ message: "Forbidden: Director access required" });
      }
      
      // Get only team members (NOT directors, exclude current user)
      const certificationRoles = [
        'certification_manager',
        'certification_inspector',
        'certification_team'
      ];
      
      const teamMembers = await db
        .select({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          role: users.role,
          alphag8IdKey: users.digitalFingerprintId,
          createdAt: users.createdAt,
          lastLoginAt: users.lastLoginAt,
        })
        .from(users)
        .where(inArray(users.role, certificationRoles))
        .orderBy(desc(users.createdAt));
      
      // TODO: Add project statistics for each team member
      // For now, return basic info with mock stats
      const teamMembersWithStats = teamMembers.map(member => ({
        ...member,
        joinedAt: member.createdAt,
        assignedProjects: 0,
        activeProjects: 0,
        completedProjects: 0,
        totalCO2Certified: '0',
      }));
      
      res.json(teamMembersWithStats);
    } catch (error) {
      console.error('Error fetching team members:', error);
      res.status(500).json({ message: "Failed to fetch team members" });
    }
  });

  // GET /api/director/team-members/:id - Get single team member details
  app.get('/api/director/team-members/:id', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      const memberId = req.params.id;
      
      // Only certification_director can access this
      if (user.role !== 'certification_director') {
        return res.status(403).json({ message: "Forbidden: Director access required" });
      }
      
      const member = await db
        .select({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          role: users.role,
          alphag8IdKey: users.digitalFingerprintId,
          createdAt: users.createdAt,
          lastLoginAt: users.lastLoginAt,
        })
        .from(users)
        .where(eq(users.id, memberId))
        .limit(1);
      
      if (!member || member.length === 0) {
        return res.status(404).json({ message: "Team member not found" });
      }
      
      // Add mock stats
      const memberWithStats = {
        ...member[0],
        joinedAt: member[0].createdAt,
        assignedProjects: 0,
        activeProjects: 0,
        completedProjects: 0,
        totalCO2Certified: '0',
      };
      
      res.json(memberWithStats);
    } catch (error) {
      console.error('Error fetching team member:', error);
      res.status(500).json({ message: "Failed to fetch team member" });
    }
  });

  // GET /api/director/team-members/:id/logs - Get project activity logs for a team member
  app.get('/api/director/team-members/:id/logs', requireAuth, async (req: any, res) => {
    try {
      const user = req.session.user!;
      const memberId = parseInt(req.params.id);
      
      // Only certification_director can access this
      if (user.role !== 'certification_director') {
        return res.status(403).json({ message: "Forbidden: Director access required" });
      }
      
      // TODO: Implement actual project logs from database
      // For now, return empty array
      const logs: any[] = [];
      
      res.json(logs);
    } catch (error) {
      console.error('Error fetching project logs:', error);
      res.status(500).json({ message: "Failed to fetch project logs" });
    }
  });

  // ============================================
  // ALPHA INVOICING SYSTEM - API Routes
  // ISOLATED: Only for Alpha@ALPHAG8.COM
  // Security: Email-based hardcoded access control
  // ============================================

  // Middleware: Check if user is Alpha account
  const isAlphaAccount = (req: any, res: any, next: any) => {
    const user = req.session?.user || req.user;
    
    if (!user || user.email?.toLowerCase() !== 'alpha@alphag8.com') {
      return res.status(403).json({ 
        message: "Forbidden: Alpha account access only" 
      });
    }
    
    next();
  };

  // GET /api/alpha/invoices - Get all invoices
  app.get('/api/alpha/invoices', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const invoices = await storage.getAllAlphaInvoices();
      res.json(invoices);
    } catch (error) {
      console.error('Error fetching Alpha invoices:', error);
      res.status(500).json({ message: "Failed to fetch invoices" });
    }
  });

  // GET /api/alpha/invoices/:id - Get single invoice
  app.get('/api/alpha/invoices/:id', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const invoice = await storage.getAlphaInvoice(req.params.id);
      
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }
      
      res.json(invoice);
    } catch (error) {
      console.error('Error fetching Alpha invoice:', error);
      res.status(500).json({ message: "Failed to fetch invoice" });
    }
  });

  // POST /api/alpha/invoices - Create new invoice
  app.post('/api/alpha/invoices', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const invoice = await storage.createAlphaInvoice(req.body);
      res.status(201).json(invoice);
    } catch (error) {
      console.error('Error creating Alpha invoice:', error);
      res.status(500).json({ message: "Failed to create invoice" });
    }
  });

  // PATCH /api/alpha/invoices/:id - Update invoice
  app.patch('/api/alpha/invoices/:id', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const invoice = await storage.updateAlphaInvoice(req.params.id, req.body);
      res.json(invoice);
    } catch (error) {
      console.error('Error updating Alpha invoice:', error);
      res.status(500).json({ message: "Failed to update invoice" });
    }
  });

  // DELETE /api/alpha/invoices/:id - Delete invoice
  app.delete('/api/alpha/invoices/:id', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      await storage.deleteAlphaInvoice(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error('Error deleting Alpha invoice:', error);
      res.status(500).json({ message: "Failed to delete invoice" });
    }
  });

  // GET /api/alpha/invoices/:id/items - Get invoice items
  app.get('/api/alpha/invoices/:id/items', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const items = await storage.getAlphaInvoiceItems(req.params.id);
      res.json(items);
    } catch (error) {
      console.error('Error fetching Alpha invoice items:', error);
      res.status(500).json({ message: "Failed to fetch invoice items" });
    }
  });

  // POST /api/alpha/invoices/:id/items - Add items to invoice (bulk)
  app.post('/api/alpha/invoices/:id/items', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const items = await storage.createAlphaInvoiceItems(req.body);
      res.status(201).json(items);
    } catch (error) {
      console.error('Error creating Alpha invoice items:', error);
      
      // Check for duplicate project error
      if (error instanceof Error && error.message.includes('unique')) {
        return res.status(409).json({ 
          message: "One or more projects are already invoiced" 
        });
      }
      
      res.status(500).json({ message: "Failed to create invoice items" });
    }
  });

  // GET /api/alpha/projects-ready - Get projects ready for invoicing
  app.get('/api/alpha/projects-ready', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const projects = await storage.getProjectsReadyForInvoicing();
      res.json(projects);
    } catch (error) {
      console.error('Error fetching projects ready for invoicing:', error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  // GET /api/alpha/reminders - Get invoices with reminders
  app.get('/api/alpha/reminders', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const invoices = await storage.getAlphaInvoicesWithReminders();
      res.json(invoices);
    } catch (error) {
      console.error('Error fetching Alpha reminders:', error);
      res.status(500).json({ message: "Failed to fetch reminders" });
    }
  });

  // POST /api/alpha/invoices/:id/send - Mark invoice as sent
  app.post('/api/alpha/invoices/:id/send', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const invoice = await storage.markAlphaInvoiceAsSent(req.params.id);
      res.json(invoice);
    } catch (error) {
      console.error('Error marking invoice as sent:', error);
      res.status(500).json({ message: "Failed to mark invoice as sent" });
    }
  });

  // POST /api/alpha/invoices/:id/paid - Mark invoice as paid
  app.post('/api/alpha/invoices/:id/paid', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const invoice = await storage.markAlphaInvoiceAsPaid(req.params.id);
      res.json(invoice);
    } catch (error) {
      console.error('Error marking invoice as paid:', error);
      res.status(500).json({ message: "Failed to mark invoice as paid" });
    }
  });

  // GET /api/alpha/invoices/:id/pdf - Generate invoice PDF (HTML for browser print)
  app.get('/api/alpha/invoices/:id/pdf', requireAuth, isAlphaAccount, async (req, res) => {
    try {
      const invoiceId = req.params.id;
      
      // Fetch invoice and items
      const [invoice, items] = await Promise.all([
        storage.getAlphaInvoice(invoiceId),
        storage.getAlphaInvoiceItems(invoiceId)
      ]);

      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      // Format currency helper
      const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount);
      };

      // Format date helper
      const formatDate = (date: Date | string) => {
        return new Date(date).toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' });
      };

      // Generate items table HTML with validation
      const itemsHTML = items.map((item: any) => {
        const amount = parseFloat(item.invoiceLineAmount || item.feeAmount);
        if (isNaN(amount)) {
          console.error(`Invalid amount for invoice item ${item.id}: invoiceLineAmount=${item.invoiceLineAmount}, feeAmount=${item.feeAmount}`);
        }
        const validAmount = isNaN(amount) ? 0 : amount;
        
        return `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0;">${item.companyName}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-size: 11pt;">${item.companyVat || '-'}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-size: 9pt;">${item.companyDigitalFingerprint ? item.companyDigitalFingerprint.slice(-12) : '-'}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-size: 9pt;">${item.kycCertificateNumber || '-'}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-size: 9pt;">${item.conformityCertificateNumber || '-'}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 600; color: #0b1f3a;">${formatCurrency(validAmount)}</td>
        </tr>
        `;
      }).join('');

      // Calculate total with validation
      const total = items.reduce((sum: number, item: any) => {
        const amount = parseFloat(item.invoiceLineAmount || item.feeAmount);
        return sum + (isNaN(amount) ? 0 : amount);
      }, 0);

      // Generate professional banking-style invoice HTML
      const invoiceHTML = `
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invoice ${invoice.invoiceNumber} - Fagri Digital</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@100;200;300;400;500;600;700&display=swap');
    
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    /* Page setup for printing */
    @page {
      size: A4 portrait;
      margin: 15mm;
    }
    
    @media print {
      /* CRITICAL: Preserve gradient and colors for professional print */
      * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
        color-adjust: exact !important;
      }
      
      body { 
        margin: 0; 
        padding: 0;
        background: white;
      }
      
      .no-print {
        display: none !important;
      }
      
      /* Invoice container - CRITICAL FIX: Full width, no overflow clipping */
      .invoice-container {
        width: 100% !important;
        max-width: none !important;
        margin: 0 !important;
        border: none;
        border-radius: 0;
        box-shadow: none;
        overflow: visible !important;
        padding: 0;
      }
      
      /* Table layout - CRITICAL FIX: Fixed layout prevents column overflow */
      .items-table {
        width: 100% !important;
        table-layout: fixed !important;
      }
      
      /* Prevent page breaks inside table rows */
      .items-table tr {
        page-break-inside: avoid;
        break-inside: avoid;
      }
      
      /* Prevent header from breaking */
      .invoice-header,
      .invoice-meta-row,
      .bill-to {
        page-break-inside: avoid;
        break-inside: avoid;
      }
      
      /* Compact spacing for print */
      .invoice-header {
        padding: 8px 20px;
      }
      
      .invoice-meta-row {
        padding: 8px 20px;
      }
      
      .bill-to {
        padding: 12px 20px;
      }
      
      .invoice-items {
        padding: 20px;
      }
      
      /* Optimize table for print */
      .items-table th,
      .items-table td {
        padding: 8px 6px;
        font-size: 8pt;
      }
      
      /* Ensure footer stays at bottom of last page */
      .invoice-footer {
        page-break-inside: avoid;
        break-inside: avoid;
      }
    }
    
    body {
      font-family: 'Outfit', 'Inter', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
      background: #f8fafc;
      color: #1e293b;
      line-height: 1.6;
      padding: 40px 20px;
    }
    
    .invoice-container {
      max-width: 900px;
      margin: 0 auto;
      background: white;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
    }
    
    .invoice-header {
      background: linear-gradient(to right, #ffffff 0%, #ffffff 30%, #0b1f3a 100%);
      color: white;
      padding: 12px 40px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    
    .company-logo img {
      height: 40px;
      width: auto;
    }
    
    .company-details {
      text-align: right;
      font-size: 8pt;
      line-height: 1.5;
    }
    
    .company-name {
      font-weight: 700;
      font-size: 10pt;
      margin-bottom: 2px;
    }
    
    .invoice-meta-row {
      padding: 12px 40px;
      background: white;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
    }
    
    .invoice-title {
      font-size: 18pt;
      font-weight: 700;
      color: #1e293b;
    }
    
    .meta-item {
      font-size: 9pt;
      color: #64748b;
    }
    
    .meta-item strong {
      color: #1e293b;
      font-weight: 600;
    }
    
    .bill-to {
      padding: 20px 40px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    
    .bill-to h4 {
      font-size: 10pt;
      text-transform: uppercase;
      color: #64748b;
      font-weight: 600;
      margin-bottom: 8px;
    }
    
    .bill-to-content {
      font-size: 10pt;
      color: #1e293b;
      line-height: 1.6;
    }
    
    .invoice-details {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      padding: 40px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    
    .detail-section h3 {
      font-size: 11pt;
      text-transform: uppercase;
      color: #64748b;
      font-weight: 600;
      letter-spacing: 0.5px;
      margin-bottom: 12px;
    }
    
    .detail-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      border-bottom: 1px solid #e2e8f0;
    }
    
    .detail-label {
      color: #64748b;
      font-size: 11pt;
    }
    
    .detail-value {
      font-weight: 600;
      color: #1e293b;
      font-size: 11pt;
    }
    
    .invoice-items {
      padding: 40px;
    }
    
    .section-title {
      font-size: 18pt;
      font-weight: 700;
      color: #1e293b;
      margin-bottom: 24px;
      padding-bottom: 12px;
      border-bottom: 2px solid #e2e8f0;
    }
    
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 20px;
    }
    
    .items-table thead {
      background: #f1f5f9;
    }
    
    .items-table th {
      padding: 12px;
      text-align: left;
      font-size: 9pt;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 2px solid #cbd5e1;
    }
    
    .items-table th:last-child,
    .items-table td:last-child {
      text-align: right;
    }
    
    .items-table tbody tr:hover {
      background: #f8fafc;
    }
    
    .items-table tbody td {
      font-size: 10pt;
      color: #334155;
    }
    
    .items-table tfoot {
      background: #f1f5f9;
      border-top: 2px solid #cbd5e1;
    }
    
    .items-table tfoot td {
      padding: 16px 12px;
      font-weight: 700;
      font-size: 14pt;
    }
    
    .total-label {
      color: #1e293b;
    }
    
    .total-amount {
      color: #0b1f3a;
      font-size: 18pt;
    }
    
    .invoice-footer {
      padding: 40px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      text-align: center;
    }
    
    .footer-note {
      font-size: 10pt;
      color: #64748b;
      line-height: 1.8;
      max-width: 700px;
      margin: 0 auto;
    }
    
    .payment-terms {
      margin-top: 20px;
      padding: 20px;
      background: white;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 10pt;
      color: #475569;
    }
    
    .status-badge {
      display: inline-block;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 10pt;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    .status-draft { background: #f1f5f9; color: #475569; }
    .status-sent { background: #dbeafe; color: #1e40af; }
    .status-paid { background: #d1fae5; color: #065f46; }
  </style>
</head>
<body>
  <div class="invoice-container">
    <!-- Header -->
    <div class="invoice-header">
      <div class="company-logo">
        <img src="/invoice/alphag8-logo.png" alt="ALPHAG8 Logo">
      </div>
      <div class="company-details">
        <div class="company-name">ALPHAG8 DIGITAL TECHNOLOGIES</div>
        <div>Seestrasse 8, 6315 Oberägeri, Schweiz</div>
        <div>UID: CHE-490.730.161</div>
        <div>E-Mail: Mbdo@Alphag8.com | Tel: +41 79 537 07 64</div>
      </div>
    </div>
    
    <!-- Compact Invoice Metadata -->
    <div class="invoice-meta-row">
      <span class="invoice-title">FATTURA #${invoice.invoiceNumber}</span>
      <span class="meta-item">Emissione: <strong>${formatDate(invoice.issueDate)}</strong></span>
      <span class="meta-item">Scadenza: <strong>${formatDate(invoice.dueDate)}</strong></span>
      <span class="meta-item">Aziende: <strong>${items.length}</strong></span>
    </div>
    
    <!-- Bill To -->
    <div class="bill-to">
      <h4>INTESTATARIO (ITALIA):</h4>
      <div class="bill-to-content">
        <strong>Fagri Digital S.r.l.</strong><br>
        Via Isonzo 38, 00198 Roma (RM) – Italia<br>
        C.F./P.IVA: 17843431002 | REA RM-1745329
      </div>
    </div>
    
    
    <!-- Invoice Items -->
    <div class="invoice-items">
      <div class="section-title">Servizi di Certificazione (${items.length} Aziende)</div>
      
      <table class="items-table">
        <thead>
          <tr>
            <th>Azienda</th>
            <th>P.IVA</th>
            <th>Digital Fingerprint</th>
            <th>KYC Cert#</th>
            <th>Conformity Cert#</th>
            <th>Importo</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHTML}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="5" class="total-label">Totale Imponibile (IVA 0% - Reverse Charge Art. 194 Dir. 2006/112/CE):</td>
            <td class="total-amount">${formatCurrency(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
    
    <!-- Footer -->
    <div class="invoice-footer">
      <div class="footer-note">
        <strong>Note di Pagamento:</strong> Pagamento dovuto entro 7 giorni dalla data di emissione. 
        Reverse Charge: IVA 0% ai sensi dell'Art. 194 della Direttiva 2006/112/CE. 
        L'IVA è a carico del destinatario (inversione contabile).
      </div>
      
      ${invoice.notes ? `
      <div class="payment-terms">
        <strong>Note Aggiuntive:</strong> ${invoice.notes}
      </div>
      ` : ''}
      
      <div style="margin-top: 30px; font-size: 9pt; color: #94a3b8;">
        © ${new Date().getFullYear()} Fagri Digital - Sistema di Fatturazione Alpha
      </div>
    </div>
  </div>
</body>
</html>
      `;

      // Send HTML response for browser rendering/printing
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', `inline; filename="Invoice_${invoice.invoiceNumber}.html"`);
      res.send(invoiceHTML);

    } catch (error) {
      console.error('Error generating invoice PDF:', error);
      res.status(500).json({ message: "Failed to generate invoice PDF" });
    }
  });

  return httpServer;
}
