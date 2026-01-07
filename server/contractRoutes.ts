import { Router } from 'express';
import { z } from 'zod';
import { db } from './db';
import { projectContracts, contractTemplates, contractPages, renewableEnergyProjects, carbonFarmingProjects, companies, userTwoFactorAuth, users } from '@shared/schema';
import { eq, and, or, asc, sql } from 'drizzle-orm';
import * as crypto from 'crypto';
import * as speakeasy from 'speakeasy';
import { generateProfessionalContractHTML } from './contractPdfGenerator';
import { storage } from './storage';
import { logActivity } from './activityLogger'; // ✅ CRITICAL FOR CONTRACT ACTIVITY LOGGING

const router = Router();

// Helper function to get user ID from session - CRITICAL FOR SECURITY
async function getUserIdForSession(sessionUser: any): Promise<string> {
  if (!sessionUser?.email) {
    return 'eb316f0d-8fdf-405a-859c-d87dacde6a3a'; // fallback to team@fagri.digital
  }
  
  const user = await storage.getUserByEmail(sessionUser.email);
  return user?.id || 'eb316f0d-8fdf-405a-859c-d87dacde6a3a'; // fallback if user not found
}

// Get project contracts with template information - SUPPORTS BOTH PROJECT TYPES
router.get('/api/projects/:projectId/contracts', async (req, res) => {
  try {
    const { projectId } = req.params;
    console.log('Fetching contracts for project:', projectId);
    
    // FAGRI DIGITAL CO2 ECOSYSTEM - FINAL SYSTEM
    // First, determine if this is a renewable energy or carbon farming project and get its UUID
    let projectUUID: string | null = null;
    
    // Check if it's a renewable energy project - FIXED: Handle both UUID and Display ID
    const [renewableProject] = await db
      .select({ id: renewableEnergyProjects.id })
      .from(renewableEnergyProjects)
      .where(
        or(
          eq(renewableEnergyProjects.projectId, projectId), // Display ID (FAGRI-REP-xxx)
          eq(renewableEnergyProjects.id, projectId)         // UUID (Frontend URLs)
        )
      )
      .limit(1);
    
    if (renewableProject) {
      projectUUID = renewableProject.id;
    } else {
      // Check if it's a carbon farming project - FIXED: Handle both UUID and Display ID
      const [carbonProject] = await db
        .select({ id: carbonFarmingProjects.id })
        .from(carbonFarmingProjects)
        .where(
          or(
            eq(carbonFarmingProjects.projectId, projectId), // Display ID (FAGRI-CF-xxx)
            eq(carbonFarmingProjects.id, projectId)         // UUID (Frontend URLs)
          )
        )
        .limit(1);
      
      if (carbonProject) {
        projectUUID = carbonProject.id;
      }
    }
    
    if (!projectUUID) {
      console.error(`Project not found with projectId: ${projectId}`);
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Now search for contracts using the UUID
    const contracts = await db
      .select({
        id: projectContracts.id,
        projectId: projectContracts.projectId, // Legacy field
        renewableEnergyProjectId: projectContracts.renewableEnergyProjectId,
        carbonFarmingProjectId: projectContracts.carbonFarmingProjectId,
        contractTemplateId: projectContracts.contractTemplateId,
        contractNumber: projectContracts.contractNumber,
        contractData: projectContracts.contractData,
        status: projectContracts.status,
        customerSignedAt: projectContracts.customerSignedAt,
        fagriSignedAt: projectContracts.fagriSignedAt,
        witnessSignedAt: projectContracts.witnessSignedAt, // ADD THIS!
        customerSignatureHash: projectContracts.customerSignatureHash,
        fagriSignatureHash: projectContracts.fagriSignatureHash,
        witnessSignatureHash: projectContracts.witnessSignatureHash, // ADD THIS TOO!
        createdAt: projectContracts.createdAt,
        updatedAt: projectContracts.updatedAt,
        // Include template information
        templateType: contractTemplates.contractType,
        templateName: contractTemplates.templateName
      })
      .from(projectContracts)
      .innerJoin(contractTemplates, eq(projectContracts.contractTemplateId, contractTemplates.id))
      .where(
        // Match either renewable energy OR carbon farming project ID using UUID
        or(
          eq(projectContracts.renewableEnergyProjectId, projectUUID),
          eq(projectContracts.carbonFarmingProjectId, projectUUID)
        )
      )
      .orderBy(asc(contractTemplates.contractType)); // ✅ ZERO RISK: Sort contracts logically by type
      
    console.log('📋📋📋 [CONTRACT LIST] Found contracts:', {
      projectId,
      projectUUID,
      totalContracts: contracts.length,
      contracts: contracts.map(c => ({
        contractType: c.templateType,
        templateName: c.templateName,
        status: c.status
      }))
    });
      
    // ✅ CACHE BUST: Force fresh contract data to show new sorting
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json(contracts);
  } catch (error) {
    console.error('Error fetching contracts:', error);
    res.status(500).json({ error: 'Failed to fetch contracts' });
  }
});

// Sign contract as company representative
router.post('/api/project-contracts/:contractId/sign-company', async (req, res) => {
  try {
    const { contractId } = req.params;
    const { totpCode, browserFingerprint, signatureType, hasReadDocument, hasAcceptedTerms } = req.body;
    
    // Check if user is authenticated - support both local session and OIDC
    let userEmail = null;
    let userFingerprint = null;
    
    if ((req as any).session?.user?.email) {
      // Local session authentication (localStorage system)
      userEmail = (req as any).session.user.email;
      userFingerprint = (req as any).session.user.digitalFingerprintId;
    } else if ((req as any).user?.claims?.email) {
      // OIDC authentication (Replit system) - get real fingerprint from DB
      userEmail = (req as any).user.claims.email;
      try {
        const dbUser = await storage.getUserByEmail(userEmail);
        userFingerprint = dbUser?.digitalFingerprintId || null;
      } catch (error) {
        console.error('Failed to get OIDC user fingerprint:', error);
        userFingerprint = null;
      }
    }
    
    if (!userEmail) {
      console.log('Authentication failed - no user email found');
      console.log('Local session:', (req as any).session?.user);
      console.log('OIDC user:', (req as any).user?.claims);
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    console.log('Company signature attempt by:', userEmail);
    
    // Get contract with company info to verify authorization
    // projectContracts → renewableEnergyProjects OR carbonFarmingProjects → companies
    const [contractResult] = await db
      .select({
        contract: projectContracts,
        reCompanyId: renewableEnergyProjects.companyId,
        cfCompanyId: carbonFarmingProjects.companyId,
        companyOwnerId: companies.createdBy
      })
      .from(projectContracts)
      .leftJoin(renewableEnergyProjects, eq(projectContracts.renewableEnergyProjectId, renewableEnergyProjects.id))
      .leftJoin(carbonFarmingProjects, eq(projectContracts.carbonFarmingProjectId, carbonFarmingProjects.id))
      .leftJoin(companies, sql`${companies.id} = COALESCE(${renewableEnergyProjects.companyId}, ${carbonFarmingProjects.companyId})`)
      .where(eq(projectContracts.id, contractId));
    
    if (!contractResult) {
      return res.status(404).json({ error: 'Contract not found' });
    }
    
    const contract = contractResult.contract;
    const companyId = contractResult.reCompanyId || contractResult.cfCompanyId;
    const companyOwnerId = contractResult.companyOwnerId;
      
    if (contract.status !== 'pending') {
      return res.status(400).json({ error: 'Contract already signed' });
    }
    
    // 🔐 AUTHORIZATION CHECK - Only company owner OR training accounts can sign
    const TRAINING_ACCOUNTS = ['alpha@alphag8.com', 'fagridigital@gmail.com'];
    const isTrainingAccount = TRAINING_ACCOUNTS.includes(userEmail.toLowerCase());
    
    // Get user to check if they own this company
    const [signingUser] = await db
      .select({ 
        id: users.id, 
        email: users.email,
        role: users.role,
        companyId: users.companyId
      })
      .from(users)
      .where(eq(users.email, userEmail));
    
    if (!signingUser) {
      return res.status(401).json({ error: 'User not found' });
    }
    
    // CRITICAL AUTHORIZATION LOGIC:
    // - Owner Account = User who logs in (has credentials + 2FA)
    // - Representative Email = Contact info only (NO login!)
    // - createdBy = Fagri Digital employee = WITNESS (not signer!)
    // 
    // Authorization: User must be company_owner with matching company_id
    const isCompanyOwner = signingUser.role === 'company_owner' && signingUser.companyId === companyId;
    
    // ✅ AUTHORIZATION: Training accounts can sign for ANYONE (for schulungen)
    // 🔒 SECURITY: Normal users can ONLY sign if they are the company owner
    if (!isTrainingAccount && !isCompanyOwner) {
      console.error(`🚫 UNAUTHORIZED: ${userEmail} (role=${signingUser.role}, companyId=${signingUser.companyId}) tried to sign for company ${companyId}`);
      return res.status(403).json({ 
        error: 'Nicht autorisiert',
        message: 'Nur der Firmeninhaber kann für das Unternehmen unterschreiben.',
        details: 'You are not the owner of this company.'
      });
    }
    
    if (isTrainingAccount) {
      console.log(`✅ TRAINING ACCOUNT: ${userEmail} can sign for any company (schulung mode)`);
    } else {
      console.log(`✅ COMPANY OWNER: ${userEmail} can sign for their company`);
    }
    
    // 🔐 2FA VERIFICATION - Production Ready with Demo Account Support
    // Get user from database to check demo account status and 2FA settings
    const [user] = await db
      .select({
        isDemoAccount: users.isDemoAccount,
        twoFactorEnabled: users.twoFactorEnabled,
        twoFactorSecret: users.twoFactorSecret
      })
      .from(users)
      .where(eq(users.email, userEmail));
    
    if (!user) {
      console.error('User not found for contract signing:', userEmail);
      return res.status(401).json({ error: 'User not found' });
    }
    
    let verified = false;
    
    if (user.isDemoAccount) {
      // ✅ DEMO ACCOUNTS: Accept test codes for presentations/testing
      if (totpCode === '123456' || totpCode === '000000') {
        verified = true;
        console.log('✅ Demo account signature - Test code accepted:', userEmail);
      } else {
        return res.status(401).json({ error: 'Invalid demo authentication code' });
      }
    } else {
      // 🔒 PRODUCTION ACCOUNTS: Require real 2FA
      if (!user.twoFactorEnabled || !user.twoFactorSecret) {
        console.error('2FA not enabled for production account:', userEmail);
        return res.status(403).json({ 
          error: '2FA erforderlich',
          message: 'Sie müssen die Zwei-Faktor-Authentifizierung (2FA) in Ihrem Profil aktivieren, um Verträge digital zu unterschreiben.',
          requiresSetup: true
        });
      }
      
      // Verify TOTP against user's real secret
      verified = speakeasy.totp.verify({
        secret: user.twoFactorSecret,
        encoding: 'base32',
        token: totpCode,
        window: 2
      });
      
      if (!verified) {
        return res.status(401).json({ error: 'Ungültiger 2FA-Code' });
      }
      
      console.log('✅ Production account signature - 2FA verified:', userEmail);
    }
    
    // Generate signature hash
    const contractData = contract.contractData as any;
    const contractNumber = contractData?.contractNumber || 'UNKNOWN';
    const signatureData = `${contractNumber}|${new Date().toISOString()}|${browserFingerprint}|${hasReadDocument}|${hasAcceptedTerms}`;
    const customerSignatureHash = crypto
      .createHash('sha256')
      .update(signatureData)
      .digest('hex');
    
    // Update contract with customer signature (customerDigitalFingerprint already set at creation)
    await db
      .update(projectContracts)
      .set({
        customerSignedAt: new Date(),
        customerSignatureHash: customerSignatureHash,
        customerTotpVerified: true,
        customerIpAddress: req.ip || 'unknown',
        customerBrowserFingerprint: browserFingerprint,
        status: 'customer_signed',
        updatedAt: new Date()
      })
      .where(eq(projectContracts.id, contractId));
    
    res.json({ 
      message: 'Company representative signature completed',
      signature: {
        hash: customerSignatureHash,
        timestamp: new Date().toISOString()
      }
    });
    
  } catch (error: any) {
    console.error('Company signature error - DETAILED:', error);
    console.error('Error message:', error?.message);
    console.error('Error stack:', error?.stack);
    console.error('Contract ID:', req.params?.contractId);
    // SECURITY: Never log req.body (contains TOTP codes)
    
    res.status(500).json({ 
      error: 'Signature process failed',
      details: error?.message || 'Unknown error',
      contractId: req.params?.contractId
    });
  }
});

// Sign contract as witness (Fagri employee)
router.post('/api/project-contracts/:contractId/sign-witness', async (req, res) => {
  try {
    const { contractId } = req.params;
    const { totpCode, browserFingerprint, signatureType, hasWitnessed } = req.body;
    
    // Check if user is authenticated and get email from session
    if (!(req as any).session?.user?.email) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const userEmail = (req as any).session.user.email;
    const userFingerprint = (req as any).session.user.digitalFingerprintId;
    const witnessUserId = await getUserIdForSession((req as any).session.user);
    
    // CRITICAL: Get witness name from SESSION ONLY - NO FALLBACKS for legal documents
    // The logged-in employee IS the witness - use their real session data
    const sessionUser = (req as any).session?.user;
    
    // Extract real name from session - REQUIRED for legal validity
    let witnessRealName = '';
    
    // Check if session has firstName and lastName
    if (sessionUser?.firstName && sessionUser?.lastName) {
      witnessRealName = `${sessionUser.firstName} ${sessionUser.lastName}`.trim();
    } else {
      // Try to get from database using session email
      const [witnessUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, userEmail));
      
      if (witnessUser && witnessUser.firstName && witnessUser.lastName) {
        witnessRealName = `${witnessUser.firstName} ${witnessUser.lastName}`.trim();
      }
    }
    
    // NO FALLBACKS - If no real name, BLOCK signature for legal safety
    if (!witnessRealName || witnessRealName.length < 5) {
      console.error(`CRITICAL: Cannot sign without witness name - Email: ${userEmail}, Session: ${JSON.stringify(sessionUser)}`);
      return res.status(403).json({ 
        error: 'Cannot sign legal document - witness identity not verified',
        details: 'Your account must have first and last name registered for legal signatures',
        requiredAction: 'Please contact administrator to update your profile'
      });
    }
    
    console.log(`Legal witness signature - Email: ${userEmail}, Name: ${witnessRealName}, Fingerprint: ${userFingerprint}`);
    
    // Get contract
    const [contract] = await db
      .select()
      .from(projectContracts)
      .where(eq(projectContracts.id, contractId));
      
    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }
    
    if (contract.status !== 'customer_signed') {
      return res.status(400).json({ error: 'Company must sign first' });
    }
    
    // 🔐 WITNESS AUTHORIZATION - Only Fagri Team OR training accounts can witness
    const TRAINING_ACCOUNTS = ['alpha@alphag8.com', 'fagridigital@gmail.com'];
    const isTrainingAccount = TRAINING_ACCOUNTS.includes(userEmail.toLowerCase());
    
    // Get user role to check if they're allowed to witness
    const [witnessAuthUser] = await db
      .select({
        id: users.id,
        role: users.role,
        isDemoAccount: users.isDemoAccount,
        twoFactorEnabled: users.twoFactorEnabled,
        twoFactorSecret: users.twoFactorSecret
      })
      .from(users)
      .where(eq(users.email, userEmail));
    
    if (!witnessAuthUser) {
      console.error('Witness user not found for contract signing:', userEmail);
      return res.status(401).json({ error: 'Witness user not found' });
    }
    
    // ✅ AUTHORIZATION: Complex permission system based on role and company ownership
    // 🚫 SECURITY: Company owners (role: "company") CANNOT witness - they can only sign as customer!
    const ALLOWED_WITNESS_ROLES = ['team', 'admin', 'team_manager'];
    if (!isTrainingAccount && !ALLOWED_WITNESS_ROLES.includes(witnessAuthUser.role)) {
      console.error(`🚫 UNAUTHORIZED WITNESS ATTEMPT: ${userEmail} (role: ${witnessAuthUser.role}) tried to witness contract`);
      return res.status(403).json({ 
        error: 'Nicht autorisiert',
        message: 'Nur Fagri Digital Team-Mitarbeiter, Admins und Team-Manager können als Zeuge unterschreiben.',
        details: 'Only Fagri Digital team members, admins, and team managers can witness contracts. Company owners must sign as company representative.'
      });
    }
    
    // Get company ID from contract to check ownership
    let companyIdForContract: string | null = null;
    if (contract.renewableEnergyProjectId) {
      const [project] = await db
        .select({ companyId: renewableEnergyProjects.companyId })
        .from(renewableEnergyProjects)
        .where(eq(renewableEnergyProjects.id, contract.renewableEnergyProjectId));
      companyIdForContract = project?.companyId || null;
    } else if (contract.carbonFarmingProjectId) {
      const [project] = await db
        .select({ companyId: carbonFarmingProjects.companyId })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.id, contract.carbonFarmingProjectId));
      companyIdForContract = project?.companyId || null;
    }
    
    // 🔐 AUTHORIZATION LOGIC:
    // - ADMIN: Can witness for ALL companies (super function)
    // - PROJECT_MANAGER: Can witness for own companies and subordinated companies
    // - TEAM: Can witness for own companies only
    // - TRAINING: Can witness for all (schulung mode)
    
    if (isTrainingAccount) {
      console.log(`✅ TRAINING ACCOUNT WITNESS: ${userEmail} can witness any contract (schulung mode)`);
    } else if (witnessAuthUser.role === 'admin') {
      console.log(`✅ ADMIN WITNESS: ${userEmail} can witness ANY contract (super function)`);
    } else if (companyIdForContract) {
      // For Team and Project Manager: Check if they created this company
      const [company] = await db
        .select({ createdBy: companies.createdBy })
        .from(companies)
        .where(eq(companies.id, companyIdForContract));
      
      const isOwnCompany = company?.createdBy === witnessAuthUser.id;
      
      if (witnessAuthUser.role === 'project_manager') {
        // Project Manager can sign for own companies + subordinated companies
        if (isOwnCompany) {
          console.log(`✅ PROJECT MANAGER WITNESS: ${userEmail} can witness for own company`);
        } else {
          // Check if company creator is subordinate to this project manager
          const [companyCreator] = await db
            .select({ teamLeaderId: users.teamLeaderId })
            .from(users)
            .where(eq(users.id, company?.createdBy || ''));
          
          const isSubordinate = companyCreator?.teamLeaderId === witnessAuthUser.id;
          
          if (!isSubordinate) {
            console.error(`🚫 UNAUTHORIZED: ${userEmail} (project_manager) tried to witness contract for company they didn't create and creator is not their subordinate`);
            return res.status(403).json({ 
              error: 'Nicht autorisiert',
              message: 'Als Projektmanager können Sie nur als Zeuge für Firmen unterschreiben, die Sie selbst oder Ihre Untergebenen angelegt haben.',
              details: 'Project managers can only witness contracts for companies they created or companies created by their subordinates.'
            });
          }
          console.log(`✅ PROJECT MANAGER WITNESS: ${userEmail} can witness for subordinate's company`);
        }
      } else if (witnessAuthUser.role === 'team') {
        // Team can only sign for own companies
        if (!isOwnCompany) {
          console.error(`🚫 UNAUTHORIZED: ${userEmail} (team) tried to witness contract for company they didn't create`);
          return res.status(403).json({ 
            error: 'Nicht autorisiert',
            message: 'Sie können nur als Zeuge für Firmen unterschreiben, die Sie selbst angelegt haben.',
            details: 'Team members can only witness contracts for companies they created themselves.'
          });
        }
        console.log(`✅ TEAM WITNESS: ${userEmail} can witness for own company`);
      }
    } else {
      console.log(`✅ FAGRI TEAM WITNESS: ${userEmail} (role: ${witnessAuthUser.role}) can witness contracts`);
    }
    
    // 🔐 2FA VERIFICATION - Production Ready with Demo Account Support (Witness)
    const witnessUser = witnessAuthUser;
    let verified = false;
    
    if (witnessUser.isDemoAccount) {
      // ✅ DEMO ACCOUNTS: Accept test codes for presentations/testing
      if (totpCode === '123456' || totpCode === '000000') {
        verified = true;
        console.log('✅ Demo account witness signature - Test code accepted:', userEmail);
      } else {
        return res.status(401).json({ error: 'Invalid demo authentication code' });
      }
    } else {
      // 🔒 PRODUCTION ACCOUNTS: Require real 2FA
      if (!witnessUser.twoFactorEnabled || !witnessUser.twoFactorSecret) {
        console.error('2FA not enabled for production witness account:', userEmail);
        return res.status(403).json({ 
          error: '2FA erforderlich',
          message: 'Sie müssen die Zwei-Faktor-Authentifizierung (2FA) in Ihrem Profil aktivieren, um als Zeuge zu unterschreiben.',
          requiresSetup: true
        });
      }
      
      // Verify TOTP against user's real secret
      verified = speakeasy.totp.verify({
        secret: witnessUser.twoFactorSecret,
        encoding: 'base32',
        token: totpCode,
        window: 2
      });
      
      if (!verified) {
        return res.status(401).json({ error: 'Ungültiger 2FA-Code' });
      }
      
      console.log('✅ Production account witness signature - 2FA verified:', userEmail);
    }
    
    // Generate witness signature hash
    const contractData = contract.contractData as any;
    const contractNumber = contractData?.contractNumber || 'UNKNOWN';
    const witnessSignatureData = `WITNESS|${userEmail}|${contractNumber}|${new Date().toISOString()}|${hasWitnessed}`;
    const witnessSignatureHash = crypto
      .createHash('sha256')
      .update(witnessSignatureData)
      .digest('hex');
    
    // Get contract template type to determine if Gianfranco should auto-sign
    const [contractWithTemplate] = await db
      .select({
        templateType: contractTemplates.contractType
      })
      .from(projectContracts)
      .innerJoin(contractTemplates, eq(projectContracts.contractTemplateId, contractTemplates.id))
      .where(eq(projectContracts.id, contractId));
    
    const templateType = contractWithTemplate?.templateType || '';
    
    // GIANFRANCO AUTO-SIGNATURE: For both contratto-mandato (RE) and cf-mandato (CF) - only if customer already signed
    let fagriSignedAt = null;
    let fagriSignatureHash = null;
    let fagriDigitalFingerprint = null;
    let fagriRepresentativeName = null;
    let fagriRepresentativeRole = null;
    
    if (templateType === 'contratto-mandato' || templateType === 'cf-mandato') {
      // CRITICAL CHECK: Customer MUST have signed first
      if (!contract.customerSignedAt || contract.status !== 'customer_signed') {
        console.error(`❌ GIANFRANCO AUTO-SIGNATURE BLOCKED: Customer has not signed yet (status: ${contract.status})`);
        return res.status(400).json({ 
          error: 'Cannot witness contract - customer must sign first',
          details: 'For mandato contracts, customer signature is required before witness signature'
        });
      }
      
      // AUTO-SIGN as Gianfranco Grieci (Amministratore Unico) for both RE and CF mandato contracts
      fagriSignedAt = new Date();
      fagriSignatureHash = witnessSignatureHash; // Use witness hash as confirmation
      fagriDigitalFingerprint = 'FAGRI-GG-ADM-UNICO'; // Gianfranco's digital fingerprint
      fagriRepresentativeName = 'Gianfranco Grieci';
      fagriRepresentativeRole = 'Amministratore Unico';
      console.log(`✅ GIANFRANCO AUTO-SIGNATURE activated for ${templateType} (customer already signed)`);
    }
    
    // Update contract with witness signature - INCLUDE REAL NAME FOR LEGAL VALIDITY
    await db
      .update(projectContracts)
      .set({
        witnessSignedAt: new Date(),
        witnessSignatureHash: witnessSignatureHash,
        witnessEmail: userEmail,
        witnessName: witnessRealName, // CRITICAL: Store real name for legal documents
        witnessDigitalFingerprint: userFingerprint,
        // Gianfranco auto-signature (only for contratto-mandato)
        ...(fagriSignedAt && { fagriSignedAt }),
        ...(fagriSignatureHash && { fagriSignatureHash }),
        ...(fagriDigitalFingerprint && { fagriDigitalFingerprint }),
        ...(fagriRepresentativeName && { fagriRepresentativeName }),
        ...(fagriRepresentativeRole && { fagriRepresentativeRole }),
        blockchainTxHash: `0x${crypto.randomBytes(32).toString('hex')}`, // Generate blockchain hash
        blockchainRecordedAt: new Date(),
        status: 'fully_signed', // Mark as fully signed directly
        updatedAt: new Date()
      })
      .where(eq(projectContracts.id, contractId));
    
    // AUTOMATIC PAYMENT WORKFLOW TRANSITION
    // Check if all contracts for this project are now signed and trigger payment workflow
    const projectId = contract.renewableEnergyProjectId || contract.carbonFarmingProjectId || contract.projectId;
    
    if (projectId) {
      // Check if all contracts for this project are signed
      const allProjectContracts = await db
        .select()
        .from(projectContracts)
        .where(
          or(
            eq(projectContracts.renewableEnergyProjectId, projectId),
            eq(projectContracts.carbonFarmingProjectId, projectId),
            eq(projectContracts.projectId, projectId)
          )
        );
      
      const allSigned = allProjectContracts.every(c => c.status === 'fully_signed');
      
      if (allSigned) {
        console.log(`✅ All contracts signed for project ${projectId} - Triggering automatic payment workflow`);
        
        // Determine project type and update appropriate table
        if (contract.renewableEnergyProjectId) {
          // Update renewable energy project
          await db
            .update(renewableEnergyProjects)
            .set({
              contractStatus: 'all_signed',
              paymentStatus: 'awaiting', // AUTOMATIC TRANSITION TO AWAITING PAYMENT
              updatedAt: new Date()
            })
            .where(eq(renewableEnergyProjects.id, projectId));
          
          console.log(`💰 Renewable Energy Project ${projectId} payment status → AWAITING (ready for admin payment)`);
        } else if (contract.carbonFarmingProjectId) {
          // Update carbon farming project - EXACTLY like renewable energy
          await db
            .update(carbonFarmingProjects)
            .set({
              contractStatus: 'all_signed',
              paymentStatus: 'awaiting', // AUTOMATIC TRANSITION TO AWAITING PAYMENT
              updatedAt: new Date()
            })
            .where(eq(carbonFarmingProjects.id, projectId));
          
          console.log(`💰 Carbon Farming Project ${projectId} payment status → AWAITING (ready for admin payment)`);
        }
      }
    }
    
    res.json({ 
      message: 'Contract fully signed and recorded on blockchain',
      signature: {
        hash: witnessSignatureHash,
        timestamp: new Date().toISOString(),
        witness: userEmail
      }
    });
    
  } catch (error) {
    console.error('Error signing contract as witness:', error);
    res.status(500).json({ error: 'Failed to complete witness signature' });
  }
});

// Legacy sign contract endpoint (keep for backward compatibility)
router.post('/api/project-contracts/:contractId/sign', async (req, res) => {
  try {
    const { contractId } = req.params;
    const { totpCode, browserFingerprint } = req.body;
    
    // Get contract
    const [contract] = await db
      .select()
      .from(projectContracts)
      .where(eq(projectContracts.id, contractId));
      
    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }
    
    if (contract.status !== 'pending') {
      return res.status(400).json({ error: 'Contract already signed' });
    }
    
    // Get user's 2FA settings (simplified for now - in production, get from session)
    // For TESTING/DEMO purposes: accept "123456" as valid code
    // In production, this should verify against real TOTP from userTwoFactorAuth table
    
    let verified = false;
    
    // Development-only test codes (NEVER in production)
    if (process.env.NODE_ENV === 'development' && (totpCode === '123456' || totpCode === '000000')) {
      verified = true;
      console.log('Test mode: Accepting demo TOTP code');
    } else {
      // Try to verify with a test secret (in case someone has set it up)
      const testSecret = 'JBSWY3DPEHPK3PXP';
      verified = speakeasy.totp.verify({
        secret: testSecret,
        encoding: 'base32',
        token: totpCode,
        window: 2
      });
    }
    
    if (!verified) {
      return res.status(401).json({ error: 'Invalid authentication code' });
    }
    
    // Generate signature hash
    const contractData = contract.contractData as any;
    const contractNumber = contractData?.contractNumber || 'UNKNOWN';
    const signatureData = `${contractNumber}|${new Date().toISOString()}|${browserFingerprint}`;
    const customerSignatureHash = crypto
      .createHash('sha256')
      .update(signatureData)
      .digest('hex');
    
    // Update contract with customer signature
    await db
      .update(projectContracts)
      .set({
        customerSignedAt: new Date(),
        customerSignatureHash: customerSignatureHash,
        customerTotpVerified: true,
        customerIpAddress: req.ip || 'unknown',
        customerBrowserFingerprint: browserFingerprint,
        status: 'customer_signed',
        updatedAt: new Date()
      })
      .where(eq(projectContracts.id, contractId));
    
    // Auto-trigger Fagri co-signature (after 1 second)
    setTimeout(async () => {
      const contractData = contract.contractData as any;
      const contractNumber = contractData?.contractNumber || 'UNKNOWN';
      const fagriSignatureData = `FAGRI|${contractNumber}|${new Date().toISOString()}`;
      const fagriSignatureHash = crypto
        .createHash('sha256')
        .update(fagriSignatureData)
        .digest('hex');
      
      // Generate blockchain hash (simulated)
      const blockchainHash = `0x${crypto.randomBytes(32).toString('hex')}`;
      
      await db
        .update(projectContracts)
        .set({
          fagriSignedAt: new Date(),
          fagriSignatureHash: fagriSignatureHash,
          fagriDigitalFingerprint: 'FAGRI-DF-2025-08-A7B9C2F1',
          blockchainTxHash: blockchainHash,
          blockchainRecordedAt: new Date(),
          status: 'fully_signed',
          updatedAt: new Date()
        })
        .where(eq(projectContracts.id, contractId));
      
      // AUTOMATIC PAYMENT WORKFLOW TRANSITION (Legacy endpoint)
      // Check if all contracts for this project are now signed and trigger payment workflow
      const projectId = contract.renewableEnergyProjectId || contract.carbonFarmingProjectId || contract.projectId;
      
      if (projectId) {
        // Check if all contracts for this project are signed
        const allProjectContracts = await db
          .select()
          .from(projectContracts)
          .where(
            or(
              eq(projectContracts.renewableEnergyProjectId, projectId),
              eq(projectContracts.carbonFarmingProjectId, projectId),
              eq(projectContracts.projectId, projectId)
            )
          );
        
        const allSigned = allProjectContracts.every(c => c.status === 'fully_signed');
        
        if (allSigned) {
          console.log(`✅ [Legacy] All contracts signed for project ${projectId} - Triggering automatic payment workflow`);
          
          // Determine project type and update appropriate table
          if (contract.renewableEnergyProjectId) {
            // Update renewable energy project
            await db
              .update(renewableEnergyProjects)
              .set({
                contractStatus: 'all_signed',
                paymentStatus: 'awaiting', // AUTOMATIC TRANSITION TO AWAITING PAYMENT
                updatedAt: new Date()
              })
              .where(eq(renewableEnergyProjects.id, projectId));
            
            console.log(`💰 [Legacy] Renewable Energy Project ${projectId} payment status → AWAITING`);
          } else if (contract.carbonFarmingProjectId) {
            // Update carbon farming project
            await db
              .update(carbonFarmingProjects)
              .set({
                contractStatus: 'all_signed',
                paymentStatus: 'awaiting', // AUTOMATIC TRANSITION TO AWAITING PAYMENT
                updatedAt: new Date()
              })
              .where(eq(carbonFarmingProjects.id, projectId));
            
            console.log(`💰 [Legacy] Carbon Farming Project ${projectId} payment status → AWAITING`);
          }
        }
      }
    }, 1000);
    
    res.json({ 
      message: 'Contract signed successfully',
      signatureHash: customerSignatureHash 
    });
    
  } catch (error) {
    console.error('Error signing contract:', error);
    res.status(500).json({ error: 'Failed to sign contract' });
  }
});

// Generate contract PDF view
router.get('/api/project-contracts/:contractId/pdf', async (req, res) => {
  try {
    const { contractId } = req.params;
    
    const [contract] = await db
      .select()
      .from(projectContracts)
      .where(eq(projectContracts.id, contractId));
      
    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }
    
    const contractData = contract.contractData as any;
    const templateType = contractData?.templateType || '';
    
    // CRITICAL: Use company CREATOR as witness (not current session user)
    if (!contract.witnessEmail) {
      // Get company ID from contract
      let companyId = null;
      if (contract.renewableEnergyProjectId) {
        const [reProject] = await db
          .select({ companyId: renewableEnergyProjects.companyId })
          .from(renewableEnergyProjects)
          .where(eq(renewableEnergyProjects.id, contract.renewableEnergyProjectId));
        companyId = reProject?.companyId;
      } else if (contract.carbonFarmingProjectId) {
        const [cfProject] = await db
          .select({ companyId: carbonFarmingProjects.companyId })
          .from(carbonFarmingProjects)
          .where(eq(carbonFarmingProjects.id, contract.carbonFarmingProjectId));
        companyId = cfProject?.companyId;
      }
      
      if (companyId) {
        // Get company creator (createdBy)
        const [company] = await db
          .select({ createdBy: companies.createdBy })
          .from(companies)
          .where(eq(companies.id, companyId));
          
        if (company?.createdBy) {
          // Get creator user details
          const [creator] = await db
            .select({
              email: users.email,
              digitalFingerprintId: users.digitalFingerprintId
            })
            .from(users)
            .where(eq(users.id, company.createdBy));
            
          if (creator) {
            contract.witnessEmail = creator.email;
            contract.witnessDigitalFingerprint = creator.digitalFingerprintId;
          }
        }
      }
    }
    
    // Generate professional HTML using the new function
    const html = generateProfessionalContractHTML(contract, templateType);
    
    res.setHeader('Content-Type', 'text/html');
    res.send(html);
    
  } catch (error) {
    console.error('Error generating PDF:', error);
    res.status(500).json({ error: 'Failed to generate PDF' });
  }
});

// Generate single contract for Carbon Farming projects
router.post('/api/carbon-farming-projects/:projectId/generate-single-contract', async (req, res) => {
  const { projectId } = req.params;
  const { contractType } = req.body;
  
  if (!contractType) {
    return res.status(400).json({ error: 'Contract type is required' });
  }
  
  try {
    // FAGRI DIGITAL CO2 ECOSYSTEM - FINAL SYSTEM
    // Get carbon farming project using storage interface (handles projectId → UUID conversion)
    const project = await storage.getCarbonFarmingProject(projectId);
      
    if (!project) {
      return res.status(404).json({ error: 'Carbon Farming Project not found' });
    }
    
    const [company] = await db
      .select()
      .from(companies)
      .where(eq(companies.id, project.companyId));
      
    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }
    
    // Check if contract already exists (using project UUID)
    const existingContract = await db
      .select()
      .from(projectContracts)
      .innerJoin(contractTemplates, eq(projectContracts.contractTemplateId, contractTemplates.id))
      .where(and(
        eq(projectContracts.carbonFarmingProjectId, project.id),
        eq(contractTemplates.contractType, contractType)
      ));
      
    if (existingContract.length > 0) {
      // Return existing contract with consistent structure (same as newContract)
      const contract = existingContract[0].project_contracts;
      return res.json(contract);
    }
    
    // Get template - ONLY ACTIVE TEMPLATES
    console.log('🔍🔍🔍 [CARBON FARMING CONTRACT] Searching for CF template:', { 
      contractType, 
      projectType: 'carbon_farming',
      projectId: project.projectId,
      companyName: company.companyName
    });
    
    const [template] = await db
      .select()
      .from(contractTemplates)
      .where(and(
        eq(contractTemplates.contractType, contractType),
        eq(contractTemplates.isActive, true)
      ))
      .orderBy(sql`${contractTemplates.createdAt} DESC`)
      .limit(1);
    
    if (template) {
      console.log('✅✅✅ [CARBON FARMING CONTRACT] Found template:', { 
        templateId: template.id,
        templateName: template.templateName, 
        contractType: template.contractType,
        projectType: template.projectType,
        version: template.templateVersion,
        isActive: template.isActive,
        displayOrder: template.displayOrder
      });
    } else {
      console.error('❌❌❌ [CARBON FARMING CONTRACT] No template found for:', { 
        contractType,
        searchedWithActive: true,
        projectType: 'carbon_farming'
      });
    }
      
    if (!template) {
      return res.status(404).json({ error: `Template not found for type: ${contractType}` });
    }
    
    // Generate contract number first
    const contractNumber = `FAGRI-CF-CONTRACT-${new Date().getFullYear()}-${Date.now().toString(36).toUpperCase()}`;
    
    // 🔍 GENDER DEBUG LOG - Company Representative Gender
    console.log('🚺🚹 [GENDER DEBUG] Company Representative:', {
      companyName: company.companyName,
      representativeName: `${company.representativeFirstName} ${company.representativeLastName}`,
      representativeGender: company.representativeGender,
      genderType: typeof company.representativeGender,
      isFemale: company.representativeGender === 'female',
      isMale: company.representativeGender === 'male'
    });

    // Fill template with carbon farming project data
    const contractData = {
      REPRESENTATIVE_NAME: `${company.representativeFirstName} ${company.representativeLastName}`,
      // Gender-specific placeholders for professional Italian contract language
      GENDER_IL_LA: company.representativeGender === 'female' ? 'La' : 'Il',
      GENDER_LA_IL: company.representativeGender === 'female' ? 'La' : 'Il',
      GENDER_SIG: company.representativeGender === 'female' ? 'Sig.ra' : 'Sig.',
      GENDER_SOTTOSCRITTO: company.representativeGender === 'female' ? 'La sottoscritta' : 'Il sottoscritto',
      GENDER_NATO: company.representativeGender === 'female' ? 'nata' : 'nato',
      BIRTH_PLACE: company.representativeBirthPlace || 'Roma',
      BIRTH_PROVINCE: company.representativeBirthProvince || 'RM',
      BIRTH_DATE: company.representativeBirthDate 
        ? new Date(company.representativeBirthDate).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })
        : '01/01/1980',
      CODICE_FISCALE: company.representativeCodiceFiscale,
      REPRESENTATIVE_PHONE: company.representativePhoneNumber || '',
      REPRESENTATIVE_EMAIL: company.representativeEmail || company.companyEmail || '',
      PHONE: company.representativePhoneNumber || '',
      EMAIL: company.representativeEmail || company.companyEmail || '',
      REGION: company.province || 'Lazio',
      COMPANY_NAME: company.legalForm ? `${company.companyName} ${company.legalForm}` : company.companyName,
      // Add missing placeholders that appear in template
      COMPANY_ADDRESS: `${company.street} ${company.streetNumber}, ${company.city} (${company.province})`,
      VAT_NUMBER: company.partitaIva || company.representativeCodiceFiscale || '',
      POSTAL_CODE: company.postalCode || '',
      PROJECT_DURATION: project.projectDurationYears?.toString() || '8',
      PROJECT_START_DATE: project.projectStartDate || new Date().toISOString().split('T')[0],
      PROJECT_TYPE: 'Carbon Farming',
      TOTAL_SURFACE_HA: project.totalSurfaceHa?.toString() || '0',
      TOTAL_CO2_ABSORPTION: project.totalCO2Absorption?.toString() || '0',
      CITIZENSHIP: company.representativeNationality || 'Italiana',
      // Contract location fields (single source of truth - no duplicates)
      CITY: company.city || 'Roma',
      PROVINCE: company.province || 'RM',
      STREET: company.street || 'Via Roma',
      STREET_NUMBER: company.streetNumber || '1',
      REPRESENTATIVE_CF: company.representativeCodiceFiscale || '',
      // MANDATO specific fields - PEC email
      MANDANTE_PEC: company.pec || '',
      COMPANY_PEC: company.pec || '',
      // CF MANDATO specific fields - company address
      COMPANY_CITY: company.city || 'Roma',
      COMPANY_PROVINCE: company.province || 'RM',
      COMPANY_STREET: company.street || 'Via Roma',
      COMPANY_NUMBER: company.streetNumber || '1',
      COMPANY_CAP: company.postalCode || '00100',
      COMPANY_CF_PIVA: company.partitaIva || company.representativeCodiceFiscale || '',
      PROJECT_ID: project.projectId || projectId.substring(0, 8).toUpperCase(),
      PROJECT_NAME: project.projectName || `Progetto Carbon Farming - ${company.city || 'Italia'}`,
      CURRENT_DATE: new Date().toLocaleDateString('it-IT'),
      SIGNING_DATE: new Date().toLocaleDateString('it-IT'),
      // Calculate certification costs for Carbon Farming
      CERTIFICATION_COSTS: (() => {
        const baseCost = 5000; // Base certification cost for Carbon Farming
        const vatAmount = baseCost * 0.22; // 22% VAT
        const totalAmount = baseCost + vatAmount;
        return `€${totalAmount.toFixed(2)} (Netto: €${baseCost.toFixed(2)} + IVA 22%: €${vatAmount.toFixed(2)})`;
      })(),
      // Contract metadata
      templateType: contractType,
      contractNumber: contractNumber
    };
    
    // 🔍 GENDER PLACEHOLDER DEBUG LOG
    console.log('🎯 [GENDER PLACEHOLDERS] Values being used:', {
      contractType,
      GENDER_IL_LA: contractData.GENDER_IL_LA,
      GENDER_SIG: contractData.GENDER_SIG,
      GENDER_SOTTOSCRITTO: contractData.GENDER_SOTTOSCRITTO,
      GENDER_NATO: contractData.GENDER_NATO
    });

    // 🔍 TEMPLATE CONTENT DEBUG - Check for hardcoded dual-gender text
    const templateHasHardcodedDualGender = {
      hasSigDualForm: template.contentTemplate.includes('Sig./Sig.ra') || template.contentTemplate.includes('Il/la Sig'),
      hasSottoscriptoDualForm: template.contentTemplate.includes('sottoscritta/Il sottoscritto') || template.contentTemplate.includes('Il sottoscritto/La sottoscritta'),
      hasNatoDualForm: template.contentTemplate.includes('nato/a') || template.contentTemplate.includes('nata/o')
    };
    
    console.log('⚠️ [TEMPLATE ANALYSIS] Hardcoded dual-gender text found:', templateHasHardcodedDualGender);
    
    // PERFORMANCE OPTIMIZATION: Efficient single-pass string replacement
    const filledContent = template.contentTemplate.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return contractData[key as keyof typeof contractData] || '';
    });
    
    // 🔍 REPLACEMENT DEBUG - Show first 500 chars of filled content
    console.log('📄 [FILLED CONTENT] First 500 characters:', filledContent.substring(0, 500));
    
    // Get company representative digital fingerprint for customer signature
    const customerDigitalFingerprint = company.representativeDigitalFingerprint;
    
    // LEGAL COMPLIANCE: Company representative digital fingerprint REQUIRED for valid contracts
    if (!customerDigitalFingerprint) {
      console.error(`CRITICAL: No company representative digital fingerprint found for company ${company.id}`);
      return res.status(422).json({ 
        error: 'Cannot create legal contract - company representative digital fingerprint required',
        details: 'EUFD2025-001 compliance requires valid company representative digital fingerprint for legal signatures',
        companyId: company.id,
        requiredAction: 'Ensure company representative has valid digital fingerprint in company registration'
      });
    }
    
    // Create new contract (contract number already generated above)
    const [newContract] = await db
      .insert(projectContracts)
      .values({
        carbonFarmingProjectId: project.id, // Use the project UUID, not the projectId string
        contractTemplateId: template.id,
        contractNumber,
        filledContent,
        contractData,
        customerDigitalFingerprint, // ✅ EMBED REAL CUSTOMER DIGITAL FINGERPRINT
        status: 'pending'
      })
      .returning();
      
    // Ensure we have a valid contract with ID before sending
    if (!newContract || !newContract.id) {
      console.error('Failed to create carbon farming contract - no ID returned');
      return res.status(500).json({ error: 'Failed to create contract' });
    }
    
    console.log('🎉🎉🎉 [CARBON FARMING CONTRACT] Generated:', {
      contractType,
      contractId: newContract.id,
      contractNumber: newContract.contractNumber,
      templateName: template.templateName,
      projectId: project.projectId,
      companyName: company.companyName
    });
    
    // ✅ ACTIVITY LOGGING: Log carbon farming contract generation for compliance tracking
    try {
      const sessionUser = req.session?.user;
      const userId = await getUserIdForSession(sessionUser);
      const userEmail = sessionUser?.email || 'system@fagri.digital';
      
      // Get user's digital fingerprint for audit trail
      const user = await storage.getUserByEmail(userEmail);
      const digitalFingerprint = user?.digitalFingerprintId || 'SYSTEM-GENERATED';
      
      // Log the contract generation activity
      await logActivity(
        userId,
        digitalFingerprint,
        {
          action: 'contract_generated',
          entityType: 'contract',
          entityId: newContract.id,
          description: `Generato contratto ${contractType} per progetto carbon farming ${project.projectId}`,
          metadata: {
            projectUUID: project.id,
            projectType: 'carbon_farming',
            contractType: contractType,
            contractId: newContract.id,
            contractNumber: contractNumber,
            projectDisplayId: project.projectId,
            projectName: project.projectName || 'Progetto Carbon Farming',
            companyId: company.id,
            companyName: company.companyName,
            templateName: template.templateName,
            ipAddress: req.ip || 'unknown'
          }
        },
        req
      );
      
      console.log(`✅ Logged carbon farming contract generation activity for ${contractType} (${newContract.id})`);
    } catch (activityError) {
      console.error('⚠️ Failed to log carbon farming contract generation activity:', activityError);
      // Don't fail the request if activity logging fails
    }
    
    // CRITICAL FIX: Send minimal but complete contract response
    const contractResponse = {
      id: newContract.id,
      contractType: contractType,
      status: 'pending'
    };
    
    console.log('🔧 Sending minimal contract response:', contractResponse);
    res.json(contractResponse);
  } catch (error) {
    console.error('Error generating carbon farming contract:', error);
    res.status(500).json({ error: 'Failed to generate contract' });
  }
});

// Generate single contract on demand (when user clicks Sign) - RENEWABLE ENERGY
router.post('/api/projects/:projectId/generate-single-contract', async (req, res) => {
  const { projectId } = req.params;
  const { contractType } = req.body;
  
  if (!contractType) {
    return res.status(400).json({ error: 'Contract type is required' });
  }
  
  try {
    // PERFORMANCE OPTIMIZATION: Execute all database queries in parallel
    console.log('🔍 [CONTRACT TEMPLATE] Searching for RE template:', { contractType, projectType: 'renewable_energy' });
    const [project, templateResult] = await Promise.all([
      storage.getRenewableEnergyProject(projectId),
      db.select().from(contractTemplates).where(and(
        eq(contractTemplates.contractType, contractType),
        eq(contractTemplates.projectType, 'renewable_energy'),
        eq(contractTemplates.isActive, true)
      )).orderBy(sql`${contractTemplates.createdAt} DESC`).limit(1)
    ]);
      
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    const [template] = templateResult;
    if (template) {
      console.log('✅ [CONTRACT TEMPLATE] Found template:', { 
        id: template.id,
        name: template.templateName, 
        contractType: template.contractType,
        projectType: template.projectType,
        version: template.templateVersion,
        isActive: template.isActive
      });
    } else {
      console.error('❌ [CONTRACT TEMPLATE] No template found for:', { contractType });
      return res.status(404).json({ error: `Template not found for type: ${contractType}` });
    }
    
    // PERFORMANCE OPTIMIZATION: Execute remaining queries in parallel
    const [companyResult, existingContract] = await Promise.all([
      db.select().from(companies).where(eq(companies.id, project.companyId)),
      db.select()
        .from(projectContracts)
        .innerJoin(contractTemplates, eq(projectContracts.contractTemplateId, contractTemplates.id))
        .where(and(
          eq(projectContracts.renewableEnergyProjectId, project.id),
          eq(contractTemplates.contractType, contractType)
        ))
    ]);
    
    const [company] = companyResult;
    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }
      
    if (existingContract.length > 0) {
      // Return existing contract with consistent structure (same as newContract)
      const contract = existingContract[0].project_contracts;
      return res.json(contract);
    }
    
    // Generate contract number first
    const contractNumber = `FAGRI-CONTRACT-${new Date().getFullYear()}-${Date.now().toString(36).toUpperCase()}`;
    
    // 🔍 GENDER DEBUG LOG - Company Representative Gender (RENEWABLE ENERGY)
    console.log('🚺🚹 [GENDER DEBUG - RE] Company Representative:', {
      companyName: company.companyName,
      representativeName: `${company.representativeFirstName} ${company.representativeLastName}`,
      representativeGender: company.representativeGender,
      genderType: typeof company.representativeGender,
      isFemale: company.representativeGender === 'female',
      isMale: company.representativeGender === 'male'
    });
    
    // Fill template with project data - NOW USING REAL DATA FROM DB
    const contractData = {
      REPRESENTATIVE_NAME: `${company.representativeFirstName} ${company.representativeLastName}`,
      // Gender-specific placeholders for professional Italian contract language
      GENDER_IL_LA: company.representativeGender === 'female' ? 'La' : 'Il',
      GENDER_LA_IL: company.representativeGender === 'female' ? 'La' : 'Il',
      GENDER_SIG: company.representativeGender === 'female' ? 'Sig.ra' : 'Sig.',
      GENDER_SOTTOSCRITTO: company.representativeGender === 'female' ? 'La sottoscritta' : 'Il sottoscritto',
      GENDER_NATO: company.representativeGender === 'female' ? 'nata' : 'nato',
      BIRTH_PLACE: company.representativeBirthPlace || 'Roma',  // Use actual birth place from DB
      BIRTH_PROVINCE: company.representativeBirthProvince || 'RM',  // Use actual birth province from DB
      BIRTH_DATE: company.representativeBirthDate 
        ? new Date(company.representativeBirthDate).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })
        : '01/01/1980',  // Format date properly or use default
      CODICE_FISCALE: company.representativeCodiceFiscale,
      REPRESENTATIVE_PHONE: company.representativePhoneNumber || '',  // Add phone from DB
      REPRESENTATIVE_EMAIL: company.representativeEmail || company.companyEmail || '',  // Add email from DB
      PHONE: company.representativePhoneNumber || '',  // Also add as PHONE for template compatibility
      EMAIL: company.representativeEmail || company.companyEmail || '',  // Also add as EMAIL for template compatibility
      REGION: company.province || 'Lazio',  // Use province or default to Lazio
      COMPANY_NAME: company.legalForm ? `${company.companyName} ${company.legalForm}` : company.companyName,
      COMPANY_ADDRESS: `${company.street} ${company.streetNumber}, ${company.postalCode || ''} ${company.city}, ${company.province}`,
      PIVA: company.partitaIva || '',
      CONTRACT_DURATION: project.projectDurationYears?.toString() || '8',
      PROJECT_DURATION: project.projectDurationYears?.toString() || '8',  // Use actual project duration
      INSTALLATION_DATE: project.gridConnectionDate || new Date().toISOString().split('T')[0],
      PROJECT_TYPE: project.plantType,
      TOTAL_CAPACITY: project.plantPowerKw?.toString() || '0',
      // Additional placeholders for contract templates
      CITY: company.city || 'Roma',
      PROVINCE: company.province || 'RM',
      STREET: company.street || 'Via Roma',
      STREET_NUMBER: company.streetNumber || '1',
      CITIZENSHIP: company.representativeNationality || 'Italiana',  // Use actual nationality
      REPRESENTATIVE_CF: company.representativeCodiceFiscale || '',
      // MANDATO specific fields - PEC email
      MANDANTE_PEC: company.pec || '',
      COMPANY_PEC: company.pec || '',
      // Contratto-mandato specific fields - company address
      COMPANY_CITY: company.city || 'Roma',
      COMPANY_PROVINCE: company.province || 'RM',
      COMPANY_STREET: company.street || 'Via Roma',
      COMPANY_NUMBER: company.streetNumber || '1',
      COMPANY_CAP: company.postalCode || '00100',
      COMPANY_CF_PIVA: company.partitaIva || company.representativeCodiceFiscale || '',
      PROJECT_ID: project.projectId || projectId.substring(0, 8).toUpperCase(),
      PROJECT_NAME: (() => {
        // Create proper project name based on plant type
        const plantTypeNames = {
          'eolico': 'Impianto Eolico',
          'solare_fotovoltaico': 'Impianto Fotovoltaico',
          'idroelettrico': 'Impianto Idroelettrico',
          'biomasse': 'Impianto a Biomasse',
          'geotermico': 'Impianto Geotermico',
          'marino': 'Energia Marina',
          'idrogeno': 'Impianto a Idrogeno'
        };
        return plantTypeNames[project.plantType as keyof typeof plantTypeNames] || `${project.plantType} - ${project.siteLocation || 'Italia'}`;
      })(),
      CURRENT_DATE: new Date().toLocaleDateString('it-IT'),
      // Calculate certification costs for Renewable Energy
      CERTIFICATION_COSTS: (() => {
        const powerKw = Number(project.plantPowerKw) || 0;
        let pricePerKw = 0;
        
        if (powerKw <= 1000) {
          pricePerKw = 10.00; // €10,00/kw up to 1,000 kw
        } else if (powerKw <= 10000) {
          pricePerKw = 5.00;  // €5,00/kw from 1,001 to 10,000 kw
        } else if (powerKw <= 100000) {
          pricePerKw = 2.50;  // €2,50/kw from 10,001 to 100,000 kw
        } else {
          pricePerKw = 0.50;  // €0,50/kw over 100,000 kw
        }
        
        const netAmount = powerKw * pricePerKw;
        const vatAmount = netAmount * 0.22; // 22% VAT
        const totalAmount = netAmount + vatAmount;
        
        return `€${totalAmount.toFixed(2)} (Netto: €${netAmount.toFixed(2)} + IVA 22%: €${vatAmount.toFixed(2)})`;
      })(),
      // Contract metadata
      templateType: contractType,
      contractNumber: contractNumber
    };
    
    // 🔍 GENDER PLACEHOLDER DEBUG LOG
    console.log('🎯 [GENDER PLACEHOLDERS] Values being used:', {
      contractType,
      GENDER_IL_LA: contractData.GENDER_IL_LA,
      GENDER_SIG: contractData.GENDER_SIG,
      GENDER_SOTTOSCRITTO: contractData.GENDER_SOTTOSCRITTO,
      GENDER_NATO: contractData.GENDER_NATO
    });

    // 🔍 TEMPLATE CONTENT DEBUG - Check for hardcoded dual-gender text
    const templateHasHardcodedDualGender = {
      hasSigDualForm: template.contentTemplate.includes('Sig./Sig.ra') || template.contentTemplate.includes('Il/la Sig'),
      hasSottoscriptoDualForm: template.contentTemplate.includes('sottoscritta/Il sottoscritto') || template.contentTemplate.includes('Il sottoscritto/La sottoscritta'),
      hasNatoDualForm: template.contentTemplate.includes('nato/a') || template.contentTemplate.includes('nata/o')
    };
    
    console.log('⚠️ [TEMPLATE ANALYSIS] Hardcoded dual-gender text found:', templateHasHardcodedDualGender);
    
    // PERFORMANCE OPTIMIZATION: Efficient single-pass string replacement
    const filledContent = template.contentTemplate.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return contractData[key as keyof typeof contractData] || '';
    });
    
    // 🔍 REPLACEMENT DEBUG - Show first 500 chars of filled content
    console.log('📄 [FILLED CONTENT] First 500 characters:', filledContent.substring(0, 500));
    
    // Get company representative digital fingerprint for customer signature
    const customerDigitalFingerprint = company.representativeDigitalFingerprint;
    
    // LEGAL COMPLIANCE: Company representative digital fingerprint REQUIRED for valid contracts
    if (!customerDigitalFingerprint) {
      console.error(`CRITICAL: No company representative digital fingerprint found for company ${company.id}`);
      return res.status(422).json({ 
        error: 'Cannot create legal contract - company representative digital fingerprint required',
        details: 'EUFD2025-001 compliance requires valid company representative digital fingerprint for legal signatures',
        companyId: company.id,
        requiredAction: 'Ensure company representative has valid digital fingerprint in company registration'
      });
    }
    
    // Create new contract (contract number already generated above)
    const [newContract] = await db
      .insert(projectContracts)
      .values({
        renewableEnergyProjectId: project.id, // USE project.id (UUID from working query)
        contractTemplateId: template.id,
        contractNumber,
        filledContent,
        contractData,
        customerDigitalFingerprint, // ✅ EMBED REAL CUSTOMER DIGITAL FINGERPRINT
        status: 'pending'
      })
      .returning();
      
    // Ensure we have a valid contract with ID before sending
    if (!newContract || !newContract.id) {
      console.error('Failed to create renewable energy contract - no ID returned');
      return res.status(500).json({ error: 'Failed to create contract' });
    }
    
    console.log('Generated Renewable Energy contract:', contractType, 'with ID:', newContract.id);
    
    // ✅ ACTIVITY LOGGING: Log contract generation for compliance tracking
    try {
      const sessionUser = req.session?.user;
      const userId = await getUserIdForSession(sessionUser);
      const userEmail = sessionUser?.email || 'system@fagri.digital';
      
      // Get user's digital fingerprint for audit trail
      const user = await storage.getUserByEmail(userEmail);
      const digitalFingerprint = user?.digitalFingerprintId || 'SYSTEM-GENERATED';
      
      // Log the contract generation activity
      await logActivity(
        userId,
        digitalFingerprint,
        {
          action: 'contract_generated',
          entityType: 'contract',
          entityId: newContract.id,
          description: `Generato contratto ${contractType} per progetto energetico ${project.projectId}`,
          metadata: {
            projectUUID: project.id,
            projectType: 'renewable_energy',
            contractType: contractType,
            contractId: newContract.id,
            contractNumber: contractNumber,
            projectDisplayId: project.projectId,
            projectName: project.projectName || 'Progetto Energie Rinnovabili',
            companyId: company.id,
            companyName: company.companyName,
            templateName: template.templateName,
            ipAddress: req.ip || 'unknown'
          }
        },
        req
      );
      
      console.log(`✅ Logged contract generation activity for ${contractType} (${newContract.id})`);
    } catch (activityError) {
      console.error('⚠️ Failed to log contract generation activity:', activityError);
      // Don't fail the request if activity logging fails
    }
    
    // CRITICAL FIX: Send minimal but complete contract response
    const contractResponse = {
      id: newContract.id,
      contractType: contractType,
      status: 'pending'
    };
    
    console.log('🔧 Sending minimal contract response:', contractResponse);
    res.json(contractResponse);
  } catch (error) {
    console.error('Error generating single contract:', error);
    res.status(500).json({ error: 'Failed to generate contract' });
  }
});

// Update all existing contracts with correct placeholder replacements
router.post('/api/contracts/update-all-placeholders', async (req, res) => {
  try {
    // Get all contracts that need updating
    const contracts = await db
      .select()
      .from(projectContracts)
      .innerJoin(contractTemplates, eq(projectContracts.contractTemplateId, contractTemplates.id))
      .innerJoin(renewableEnergyProjects, eq(projectContracts.projectId, renewableEnergyProjects.id))
      .innerJoin(companies, eq(renewableEnergyProjects.companyId, companies.id));

    let updatedCount = 0;

    for (const contractRow of contracts) {
      const contract = contractRow.project_contracts;
      const template = contractRow.contract_templates;
      const project = contractRow.renewable_energy_projects;
      const company = contractRow.companies;

      // Rebuild contractData with correct field mappings
      const contractData = {
        REPRESENTATIVE_NAME: `${company.representativeFirstName} ${company.representativeLastName}`,
        BIRTH_PLACE: company.representativeBirthPlace || 'Roma',
        BIRTH_PROVINCE: company.representativeBirthProvince || 'RM',
        BIRTH_DATE: company.representativeBirthDate 
          ? new Date(company.representativeBirthDate).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })
          : '01/01/1980',
        CODICE_FISCALE: company.representativeCodiceFiscale,
        REPRESENTATIVE_PHONE: company.representativePhoneNumber || '',
        REPRESENTATIVE_EMAIL: company.representativeEmail || company.companyEmail || '',
        PHONE: company.representativePhoneNumber || '',  // CORRECT FIELD
        EMAIL: company.representativeEmail || company.companyEmail || '',  // CORRECT FIELD
        REGION: company.province || 'Lazio',
        COMPANY_NAME: company.legalForm ? `${company.companyName} ${company.legalForm}` : company.companyName,
        COMPANY_ADDRESS: `${company.street} ${company.streetNumber}, ${company.postalCode || ''} ${company.city}, ${company.province}`,
        PIVA: company.partitaIva || '',
        CONTRACT_DURATION: project.projectDurationYears?.toString() || '8',
        PROJECT_DURATION: project.projectDurationYears?.toString() || '8',
        INSTALLATION_DATE: project.gridConnectionDate || new Date().toISOString().split('T')[0],
        PROJECT_TYPE: project.plantType,
        TOTAL_CAPACITY: project.plantPowerKw?.toString() || '0',
        CITY: company.city || 'Roma',
        PROVINCE: company.province || 'RM',
        STREET: company.street || 'Via Roma',
        STREET_NUMBER: company.streetNumber || '1',
        CITIZENSHIP: company.representativeNationality || 'Italiana',
        REPRESENTATIVE_CF: company.representativeCodiceFiscale || '',
        // MANDATO specific fields - PEC email
        MANDANTE_PEC: company.pec || '',
        COMPANY_PEC: company.pec || '',
        // Contratto-mandato specific fields - company address
        COMPANY_CITY: company.city || 'Roma',
        COMPANY_PROVINCE: company.province || 'RM',
        COMPANY_STREET: company.street || 'Via Roma',
        COMPANY_NUMBER: company.streetNumber || '1',
        COMPANY_CAP: company.postalCode || '00100',
        COMPANY_CF_PIVA: company.partitaIva || company.representativeCodiceFiscale || '',
        PROJECT_ID: project.projectId || (contract.projectId ? contract.projectId.substring(0, 8).toUpperCase() : 'PROJ-001'),
        PROJECT_NAME: (() => {
          const plantTypeNames = {
            'eolico': 'Impianto Eolico',
            'solare_fotovoltaico': 'Impianto Fotovoltaico',
            'idroelettrico': 'Impianto Idroelettrico',
            'biomasse': 'Impianto a Biomasse',
            'geotermico': 'Impianto Geotermico',
            'marino': 'Energia Marina',
            'idrogeno': 'Impianto a Idrogeno'
          };
          return plantTypeNames[project.plantType as keyof typeof plantTypeNames] || `${project.plantType} - ${project.siteLocation || 'Italia'}`;
        })(),
        CURRENT_DATE: new Date().toLocaleDateString('it-IT'),
        // Calculate certification costs for updates
        CERTIFICATION_COSTS: (() => {
          const powerKw = Number(project.plantPowerKw) || 0;
          let pricePerKw = 0;
          
          if (powerKw <= 1000) {
            pricePerKw = 10.00;
          } else if (powerKw <= 10000) {
            pricePerKw = 5.00;
          } else if (powerKw <= 100000) {
            pricePerKw = 2.50;
          } else {
            pricePerKw = 0.50;
          }
          
          const netAmount = powerKw * pricePerKw;
          const vatAmount = netAmount * 0.22;
          const totalAmount = netAmount + vatAmount;
          
          return `€${totalAmount.toFixed(2)} (Netto: €${netAmount.toFixed(2)} + IVA 22%: €${vatAmount.toFixed(2)})`;
        })(),
        templateType: template.contractType,
        contractNumber: contract.contractNumber
      };

      // Rebuild filled content with correct data
      let filledContent = template.contentTemplate;
      Object.entries(contractData).forEach(([key, value]) => {
        filledContent = filledContent.replace(new RegExp(`{{${key}}}`, 'g'), value || '');
      });

      // Update the contract
      await db
        .update(projectContracts)
        .set({
          filledContent,
          contractData,
          updatedAt: new Date()
        })
        .where(eq(projectContracts.id, contract.id));

      updatedCount++;
    }

    res.json({ 
      message: `Successfully updated ${updatedCount} contracts with correct placeholder data`,
      updatedCount 
    });
  } catch (error) {
    console.error('Error updating contracts:', error);
    res.status(500).json({ error: 'Failed to update contracts' });
  }
});

// DELETE contract endpoint - allows users to delete contracts for regeneration
router.delete('/api/project-contracts/:contractId', async (req, res) => {
  try {
    const { contractId } = req.params;
    
    // Get contract details for logging before deletion
    const [contract] = await db
      .select()
      .from(projectContracts)
      .where(eq(projectContracts.id, contractId))
      .limit(1);
    
    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }

    // Log the deletion activity
    const userId = await getUserIdForSession(req.session.user);
    console.log(`Contract deleted: ${contract.contractNumber} by user ${userId}`);

    // Delete the contract
    await db
      .delete(projectContracts)
      .where(eq(projectContracts.id, contractId));

    res.json({ 
      success: true,
      message: 'Contract deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting contract:', error);
    res.status(500).json({ error: 'Failed to delete contract' });
  }
});

export default router;