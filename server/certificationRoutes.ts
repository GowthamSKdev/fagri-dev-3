import express from "express";
import { db } from "./db";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { 
  certificationRegions, 
  managerRegionAssignments, 
  certificationAuditLogs,
  inspectorAssignments,
  inspectorManagerAssignments,
  carbonFarmingProjects,
  renewableEnergyProjects,
  carbonFarmingImportRows,
  users,
  companies,
  certificationAccounts,
  insertCertificationAccountSchema,
  projectDocuments,
  certificationMessages
} from "@shared/schema";
import bcrypt from "bcrypt";
import { z } from "zod";
import multer from "multer";
import { ObjectStorageService } from "./objectStorage";

const router = express.Router();

// Province to Region mapping for Italian provinces
const PROVINCE_TO_REGION: Record<string, string> = {
  // Campania provinces
  'NA': 'Campania', 'SA': 'Campania', 'CE': 'Campania', 'AV': 'Campania', 'BN': 'Campania',
  // Puglia provinces  
  'BA': 'Puglia', 'TA': 'Puglia', 'BR': 'Puglia', 'LE': 'Puglia', 'FG': 'Puglia', 'BT': 'Puglia',
  // Toscana provinces
  'FI': 'Toscana', 'PI': 'Toscana', 'LI': 'Toscana', 'SI': 'Toscana', 'AR': 'Toscana', 
  'GR': 'Toscana', 'LU': 'Toscana', 'MS': 'Toscana', 'PT': 'Toscana', 'PO': 'Toscana',
  // Veneto provinces
  'VE': 'Veneto', 'PD': 'Veneto', 'VR': 'Veneto', 'TV': 'Veneto', 'VI': 'Veneto', 'BL': 'Veneto', 'RO': 'Veneto',
  // Emilia-Romagna provinces
  'BO': 'Emilia-Romagna', 'MO': 'Emilia-Romagna', 'RE': 'Emilia-Romagna', 'PR': 'Emilia-Romagna',
  'PC': 'Emilia-Romagna', 'FE': 'Emilia-Romagna', 'RA': 'Emilia-Romagna', 'FC': 'Emilia-Romagna', 'RN': 'Emilia-Romagna',
  // Liguria provinces
  'GE': 'Liguria', 'SP': 'Liguria', 'SV': 'Liguria', 'IM': 'Liguria',
  // Lombardia provinces
  'MI': 'Lombardia', 'BG': 'Lombardia', 'BS': 'Lombardia', 'CO': 'Lombardia', 'CR': 'Lombardia',
  'LC': 'Lombardia', 'LO': 'Lombardia', 'MN': 'Lombardia', 'MB': 'Lombardia', 'PV': 'Lombardia', 'SO': 'Lombardia', 'VA': 'Lombardia',
  // Piemonte provinces
  'TO': 'Piemonte', 'AL': 'Piemonte', 'AT': 'Piemonte', 'BI': 'Piemonte', 'CN': 'Piemonte', 'NO': 'Piemonte', 'VB': 'Piemonte', 'VC': 'Piemonte',
  // Lazio provinces
  'RM': 'Lazio', 'FR': 'Lazio', 'LT': 'Lazio', 'RI': 'Lazio', 'VT': 'Lazio',
  // Sicilia provinces
  'PA': 'Sicilia', 'CT': 'Sicilia', 'ME': 'Sicilia', 'AG': 'Sicilia', 'CL': 'Sicilia', 
  'EN': 'Sicilia', 'RG': 'Sicilia', 'SR': 'Sicilia', 'TP': 'Sicilia',
  // Sardegna provinces
  'CA': 'Sardegna', 'SS': 'Sardegna', 'NU': 'Sardegna', 'OR': 'Sardegna', 'SU': 'Sardegna',
  // Calabria provinces
  'RC': 'Calabria', 'CS': 'Calabria', 'CZ': 'Calabria', 'KR': 'Calabria', 'VV': 'Calabria',
  // Other regions (single province or abbreviations)
  'AO': 'Valle d\'Aosta', 'TN': 'Trentino-Alto Adige', 'BZ': 'Trentino-Alto Adige',
  'UD': 'Friuli-Venezia Giulia', 'TS': 'Friuli-Venezia Giulia', 'GO': 'Friuli-Venezia Giulia', 'PN': 'Friuli-Venezia Giulia',
  'AN': 'Marche', 'AP': 'Marche', 'FM': 'Marche', 'MC': 'Marche', 'PU': 'Marche',
  'PG': 'Umbria', 'TR': 'Umbria',
  'AQ': 'Abruzzo', 'CH': 'Abruzzo', 'PE': 'Abruzzo', 'TE': 'Abruzzo',
  'CB': 'Molise', 'IS': 'Molise',
  'MT': 'Basilicata', 'PZ': 'Basilicata',
};

// Function to normalize a project region to standard region name (for filtering/matching)
function normalizeProjectRegion(projectRegion: string | null): string | null {
  if (!projectRegion) return null;
  
  // Check if it's a province code
  const upperRegion = projectRegion.toUpperCase().trim();
  if (PROVINCE_TO_REGION[upperRegion]) {
    return PROVINCE_TO_REGION[upperRegion];
  }
  
  // Handle format like "AV - Campania" or "TA - Puglia" - extract region name after the dash
  if (projectRegion.includes(' - ')) {
    const parts = projectRegion.split(' - ');
    if (parts.length >= 2) {
      // Return just the region name (e.g., "Campania" from "AV - Campania")
      return parts[1].trim();
    }
  }
  
  // Also check if first part is a province code (e.g., "AV" in "AV - Campania")
  const firstPart = projectRegion.split(' ')[0].toUpperCase().trim();
  if (PROVINCE_TO_REGION[firstPart]) {
    return PROVINCE_TO_REGION[firstPart];
  }
  
  // Return as-is (might already be a region name)
  return projectRegion;
}

// Function to format province/region for DISPLAY (e.g., "CE - Campania")
// This ensures consistent display across all views
// NOTE: Returns null if input is null to preserve semantics for filtering
function formatRegionDisplay(projectRegion: string | null): string | null {
  if (!projectRegion) return null;
  
  const upperRegion = projectRegion.toUpperCase().trim();
  
  // If it's a 2-letter province code, format as "CODE - Region"
  if (projectRegion.length === 2 && PROVINCE_TO_REGION[upperRegion]) {
    return `${upperRegion} - ${PROVINCE_TO_REGION[upperRegion]}`;
  }
  
  // If already formatted (contains " - "), return as-is
  if (projectRegion.includes(' - ')) {
    return projectRegion;
  }
  
  // Return as-is (full region name like "Lombardia")
  return projectRegion;
}

// ==========================================
// HELPER: Get user's assigned regions based on role
// ==========================================
async function getUserRegions(userId: string, userRole: string): Promise<string[]> {
  if (userRole === 'certification_director') {
    // Directors see all regions
    const allRegions = await db
      .select({ regionName: certificationRegions.regionName })
      .from(certificationRegions)
      .where(eq(certificationRegions.isActive, true));
    return allRegions.map(r => r.regionName);
  }
  
  if (userRole === 'certification_manager') {
    // Managers see their assigned regions
    const managerRegions = await db
      .select({ regionName: certificationRegions.regionName })
      .from(managerRegionAssignments)
      .innerJoin(certificationRegions, eq(managerRegionAssignments.regionId, certificationRegions.id))
      .where(and(
        eq(managerRegionAssignments.managerId, userId),
        eq(managerRegionAssignments.isActive, true)
      ));
    return managerRegions.map(r => r.regionName);
  }
  
  if (userRole === 'certification_inspector') {
    // Inspectors inherit their manager's regions
    const [managerAssignment] = await db
      .select({ managerId: inspectorManagerAssignments.managerId })
      .from(inspectorManagerAssignments)
      .where(and(
        sql`${inspectorManagerAssignments.inspectorId}::text = ${userId}`,
        eq(inspectorManagerAssignments.isActive, true)
      ))
      .limit(1);
    
    if (!managerAssignment) return [];
    
    const managerRegions = await db
      .select({ regionName: certificationRegions.regionName })
      .from(managerRegionAssignments)
      .innerJoin(certificationRegions, eq(managerRegionAssignments.regionId, certificationRegions.id))
      .where(and(
        eq(managerRegionAssignments.managerId, managerAssignment.managerId),
        eq(managerRegionAssignments.isActive, true)
      ));
    return managerRegions.map(r => r.regionName);
  }
  
  return [];
}

// Middleware to check certification roles
const requireCertificationRole = (allowedRoles: string[]) => {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const user = (req as any).session?.user;
    if (!user) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ message: "Access denied. Required role: " + allowedRoles.join(" or ") });
    }
    next();
  };
};

// ==========================================
// REGIONS ENDPOINTS
// ==========================================

router.get("/regions", requireCertificationRole(['certification_director', 'certification_manager']), async (req, res) => {
  try {
    const regions = await db
      .select()
      .from(certificationRegions)
      .where(eq(certificationRegions.isActive, true))
      .orderBy(certificationRegions.regionName);
    
    res.json(regions);
  } catch (error) {
    console.error("Error fetching regions:", error);
    res.status(500).json({ message: "Failed to fetch regions" });
  }
});

// ==========================================
// MY REGIONAL CONTEXT - For Manager/Inspector regional dashboard
// ==========================================
router.get("/my-regional-context", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    const user = (req as any).session?.user;
    const userRegions = await getUserRegions(user.id, user.role);
    
    console.log(`📊 REGIONAL CONTEXT for ${user.email} (${user.role}): regions=${userRegions.join(', ')}`);
    
    // Get team manager info (for inspectors - their manager, for managers - null)
    let teamManager = null;
    let myManagerId: string | null = null;
    
    if (user.role === 'certification_inspector') {
      const [assignment] = await db
        .select({ managerId: inspectorManagerAssignments.managerId })
        .from(inspectorManagerAssignments)
        .where(and(
          sql`${inspectorManagerAssignments.inspectorId}::text = ${user.id}`,
          eq(inspectorManagerAssignments.isActive, true)
        ))
        .limit(1);
      
      if (assignment) {
        myManagerId = assignment.managerId;
        const [manager] = await db
          .select({
            id: certificationAccounts.id,
            firstName: certificationAccounts.firstName,
            lastName: certificationAccounts.lastName,
            email: certificationAccounts.email,
            digitalFingerprintId: certificationAccounts.digitalFingerprintId,
          })
          .from(certificationAccounts)
          .where(eq(certificationAccounts.id, assignment.managerId));
        teamManager = manager || null;
      }
    }
    
    // Get team inspectors (for manager - their assigned inspectors, for inspector - colleagues)
    let teamInspectors: any[] = [];
    const managerId = user.role === 'certification_manager' ? user.id : myManagerId;
    
    if (managerId) {
      const inspectorAssigns = await db
        .select({ inspectorId: inspectorManagerAssignments.inspectorId })
        .from(inspectorManagerAssignments)
        .where(and(
          eq(inspectorManagerAssignments.managerId, managerId),
          eq(inspectorManagerAssignments.isActive, true)
        ));
      
      if (inspectorAssigns.length > 0) {
        const inspectorIds = inspectorAssigns.map(a => a.inspectorId);
        // Query certification_accounts (the new authoritative system)
        teamInspectors = await db
          .select({
            id: certificationAccounts.id,
            firstName: certificationAccounts.firstName,
            lastName: certificationAccounts.lastName,
            email: certificationAccounts.email,
            digitalFingerprintId: certificationAccounts.digitalFingerprintId,
          })
          .from(certificationAccounts)
          .where(inArray(certificationAccounts.id, inspectorIds));
      }
    }
    
    // Security check: managers/inspectors without regions should get empty results
    if ((user.role === 'certification_inspector' || user.role === 'certification_manager') && userRegions.length === 0) {
      console.log(`🔒 SECURITY: ${user.role} ${user.email} has no regions assigned - returning empty context`);
      return res.json({
        userRole: user.role,
        regions: [],
        teamManager,
        teamInspectors: [],
        projects: [],
        stats: { totalProjects: 0, renewableEnergy: 0, carbonFarming: 0, assignedProjects: 0, unassignedProjects: 0 },
        canAssign: user.role === 'certification_manager',
        noRegionsAssigned: true, // Flag to signal UI should prompt for region assignment
      });
    }
    
    // For directors, we still need to handle the case separately
    const isDirector = user.role === 'certification_director';
    
    // Normalize region names for case-insensitive matching and get associated province codes
    const normalizedRegions = userRegions.map(r => r.toLowerCase());
    
    // Build list of province codes that belong to user's regions
    const matchingProvinceCodes: string[] = [];
    for (const [code, region] of Object.entries(PROVINCE_TO_REGION)) {
      if (normalizedRegions.includes(region.toLowerCase())) {
        matchingProvinceCodes.push(code.toLowerCase());
      }
    }
    
    console.log(`📊 REGIONAL FILTER: regions=${normalizedRegions.join(', ')}, provinces=${matchingProvinceCodes.join(', ')}`);
    
    // RE Projects - SQL-level region filtering using both region name and province codes
    let reProjects: any[];
    if (isDirector) {
      // Directors see all paid projects
      reProjects = await db
        .select({
          id: renewableEnergyProjects.id,
          projectId: renewableEnergyProjects.projectId,
          projectName: renewableEnergyProjects.projectName,
          plantType: renewableEnergyProjects.plantType,
          plantPowerKw: renewableEnergyProjects.plantPowerKw,
          siteProvince: renewableEnergyProjects.siteProvince,
          siteRegion: renewableEnergyProjects.siteRegion,
          paymentStatus: renewableEnergyProjects.paymentStatus,
          paymentConfirmedAt: renewableEnergyProjects.paymentConfirmedAt,
          status: renewableEnergyProjects.status,
          companyId: renewableEnergyProjects.companyId,
        })
        .from(renewableEnergyProjects)
        .where(eq(renewableEnergyProjects.paymentStatus, 'paid'));
    } else {
      // Managers/Inspectors: SQL-level filter by region OR province
      const allMatchValues = [...normalizedRegions, ...matchingProvinceCodes];
      reProjects = await db
        .select({
          id: renewableEnergyProjects.id,
          projectId: renewableEnergyProjects.projectId,
          projectName: renewableEnergyProjects.projectName,
          plantType: renewableEnergyProjects.plantType,
          plantPowerKw: renewableEnergyProjects.plantPowerKw,
          siteProvince: renewableEnergyProjects.siteProvince,
          siteRegion: renewableEnergyProjects.siteRegion,
          paymentStatus: renewableEnergyProjects.paymentStatus,
          paymentConfirmedAt: renewableEnergyProjects.paymentConfirmedAt,
          status: renewableEnergyProjects.status,
          companyId: renewableEnergyProjects.companyId,
        })
        .from(renewableEnergyProjects)
        .where(and(
          eq(renewableEnergyProjects.paymentStatus, 'paid'),
          sql`(
            LOWER(${renewableEnergyProjects.siteRegion}) = ANY(ARRAY[${sql.join(allMatchValues.map(r => sql`${r}`), sql`, `)}]::text[])
            OR LOWER(${renewableEnergyProjects.siteProvince}) = ANY(ARRAY[${sql.join(allMatchValues.map(r => sql`${r}`), sql`, `)}]::text[])
          )`
        ));
    }
    
    // CF Projects - SQL-level region filtering using both region name and province codes
    let cfProjects: any[];
    if (isDirector) {
      cfProjects = await db
        .select({
          id: carbonFarmingProjects.id,
          projectId: carbonFarmingProjects.projectId,
          projectName: carbonFarmingProjects.projectName,
          projectProvince: carbonFarmingProjects.projectProvince,
          projectRegion: carbonFarmingProjects.projectRegion,
          totalSurfaceHa: carbonFarmingProjects.totalSurfaceHa,
          paymentStatus: carbonFarmingProjects.paymentStatus,
          paymentConfirmedAt: carbonFarmingProjects.paymentConfirmedAt,
          status: carbonFarmingProjects.status,
          companyId: carbonFarmingProjects.companyId,
        })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.paymentStatus, 'paid'));
    } else {
      const allMatchValues = [...normalizedRegions, ...matchingProvinceCodes];
      cfProjects = await db
        .select({
          id: carbonFarmingProjects.id,
          projectId: carbonFarmingProjects.projectId,
          projectName: carbonFarmingProjects.projectName,
          projectProvince: carbonFarmingProjects.projectProvince,
          projectRegion: carbonFarmingProjects.projectRegion,
          totalSurfaceHa: carbonFarmingProjects.totalSurfaceHa,
          paymentStatus: carbonFarmingProjects.paymentStatus,
          paymentConfirmedAt: carbonFarmingProjects.paymentConfirmedAt,
          status: carbonFarmingProjects.status,
          companyId: carbonFarmingProjects.companyId,
        })
        .from(carbonFarmingProjects)
        .where(and(
          eq(carbonFarmingProjects.paymentStatus, 'paid'),
          sql`(
            LOWER(${carbonFarmingProjects.projectRegion}) = ANY(ARRAY[${sql.join(allMatchValues.map(r => sql`${r}`), sql`, `)}]::text[])
            OR LOWER(${carbonFarmingProjects.projectProvince}) = ANY(ARRAY[${sql.join(allMatchValues.map(r => sql`${r}`), sql`, `)}]::text[])
          )`
        ));
    }
    
    // Projects are already filtered at SQL level for managers/inspectors
    const filteredReProjects = reProjects;
    const filteredCfProjects = cfProjects;
    
    // Add inspector assignments to projects
    const allProjectIds = [
      ...filteredReProjects.map(p => ({ id: p.id, type: 'renewable_energy' })),
      ...filteredCfProjects.map(p => ({ id: p.id, type: 'carbon_farming' }))
    ];
    
    const assignments = await db
      .select({
        projectId: inspectorAssignments.projectId,
        projectType: inspectorAssignments.projectType,
        inspectorId: inspectorAssignments.inspectorId,
        status: inspectorAssignments.status,
      })
      .from(inspectorAssignments)
      .where(eq(inspectorAssignments.status, 'assigned'));
    
    const assignmentMap = new Map(assignments.map(a => [`${a.projectType}-${a.projectId}`, a]));
    
    // Get all managers with their regions to determine regional manager for each project
    const allManagerRegions = await db
      .select({
        managerId: managerRegionAssignments.managerId,
        regionName: certificationRegions.regionName,
        managerFirstName: certificationAccounts.firstName,
        managerLastName: certificationAccounts.lastName,
        managerEmail: certificationAccounts.email,
      })
      .from(managerRegionAssignments)
      .innerJoin(certificationRegions, eq(managerRegionAssignments.regionId, certificationRegions.id))
      .innerJoin(certificationAccounts, sql`${managerRegionAssignments.managerId}::uuid = ${certificationAccounts.id}`)
      .where(eq(managerRegionAssignments.isActive, true));
    
    // Create a map of region -> manager info
    const regionManagerMap = new Map<string, { managerId: string; managerName: string; managerEmail: string }>();
    for (const mr of allManagerRegions) {
      if (mr.regionName) {
        regionManagerMap.set(mr.regionName.toLowerCase(), {
          managerId: mr.managerId,
          managerName: `${mr.managerFirstName || ''} ${mr.managerLastName || ''}`.trim() || mr.managerEmail,
          managerEmail: mr.managerEmail || '',
        });
      }
    }
    
    // Build final project list with assignments and regional managers
    const regionalProjects = [
      ...filteredReProjects.map(p => {
        // Normalize province OR region to get standard region name (for manager matching)
        const projectRegion = normalizeProjectRegion(p.siteProvince) || normalizeProjectRegion(p.siteRegion) || p.siteRegion;
        const regionalManager = projectRegion ? regionManagerMap.get(projectRegion.toLowerCase()) : null;
        // Format for display (e.g., "MI - Lombardia")
        const regionDisplay = formatRegionDisplay(p.siteProvince) || formatRegionDisplay(p.siteRegion) || projectRegion;
        return {
          ...p,
          projectType: 'renewable_energy' as const,
          displayName: p.projectName || `${p.plantType?.toUpperCase()} - ${p.plantPowerKw}KW`,
          region: regionDisplay,
          regionNormalized: projectRegion, // For filtering
          assignedInspector: assignmentMap.get(`renewable_energy-${p.id}`) || null,
          regionalManager: regionalManager || null,
        };
      }),
      ...filteredCfProjects.map(p => {
        // Normalize province OR region to get standard region name (for manager matching)
        const projectRegion = normalizeProjectRegion(p.projectProvince) || normalizeProjectRegion(p.projectRegion) || p.projectRegion;
        const regionalManager = projectRegion ? regionManagerMap.get(projectRegion.toLowerCase()) : null;
        // Format for display (e.g., "CE - Campania")
        const regionDisplay = formatRegionDisplay(p.projectProvince) || formatRegionDisplay(p.projectRegion) || projectRegion;
        return {
          ...p,
          projectType: 'carbon_farming' as const,
          displayName: p.projectName || `Carbon Farming - ${p.totalSurfaceHa}ha`,
          region: regionDisplay,
          regionNormalized: projectRegion, // For filtering
          assignedInspector: assignmentMap.get(`carbon_farming-${p.id}`) || null,
          regionalManager: regionalManager || null,
        };
      })
    ].sort((a, b) => {
      const dateA = a.paymentConfirmedAt ? new Date(a.paymentConfirmedAt).getTime() : 0;
      const dateB = b.paymentConfirmedAt ? new Date(b.paymentConfirmedAt).getTime() : 0;
      return dateA - dateB;
    });
    
    res.json({
      userRole: user.role,
      regions: userRegions,
      teamManager,
      teamInspectors,
      projects: regionalProjects,
      stats: {
        totalProjects: regionalProjects.length,
        renewableEnergy: filteredReProjects.length,
        carbonFarming: filteredCfProjects.length,
        assignedProjects: regionalProjects.filter(p => p.assignedInspector).length,
        unassignedProjects: regionalProjects.filter(p => !p.assignedInspector).length,
      },
      canAssign: user.role === 'certification_manager' || user.role === 'certification_director',
    });
  } catch (error) {
    console.error("Error fetching regional context:", error);
    res.status(500).json({ message: "Failed to fetch regional context" });
  }
});

// ==========================================
// MANAGERS ENDPOINTS
// ==========================================

router.get("/managers", requireCertificationRole(['certification_director']), async (req, res) => {
  try {
    const managers = await db
      .select({
        id: certificationAccounts.id,
        email: certificationAccounts.email,
        firstName: certificationAccounts.firstName,
        lastName: certificationAccounts.lastName,
        digitalFingerprintId: certificationAccounts.digitalFingerprintId,
        role: certificationAccounts.role,
        isActive: certificationAccounts.isActive,
        profileImageUrl: certificationAccounts.profileImageUrl
      })
      .from(certificationAccounts)
      .where(eq(certificationAccounts.role, 'certification_manager'));

    const managersWithRegions = await Promise.all(
      managers.map(async (manager) => {
        const assignments = await db
          .select({
            regionId: managerRegionAssignments.regionId,
            regionCode: certificationRegions.regionCode,
            regionName: certificationRegions.regionName,
            createdAt: managerRegionAssignments.createdAt
          })
          .from(managerRegionAssignments)
          .innerJoin(certificationRegions, eq(managerRegionAssignments.regionId, certificationRegions.id))
          .where(
            and(
              eq(managerRegionAssignments.managerId, manager.id),
              eq(managerRegionAssignments.isActive, true)
            )
          );

        return {
          ...manager,
          regions: assignments
        };
      })
    );

    res.json(managersWithRegions);
  } catch (error) {
    console.error("Error fetching managers:", error);
    res.status(500).json({ message: "Failed to fetch managers" });
  }
});

router.post("/managers/:managerId/regions", requireCertificationRole(['certification_director']), async (req, res) => {
  try {
    const { managerId } = req.params;
    const { regionIds } = req.body;
    const director = (req as any).session?.user;

    if (!Array.isArray(regionIds)) {
      return res.status(400).json({ message: "regionIds must be an array" });
    }

    const [manager] = await db
      .select()
      .from(certificationAccounts)
      .where(and(
        eq(certificationAccounts.id, managerId),
        eq(certificationAccounts.role, 'certification_manager')
      ));

    if (!manager) {
      return res.status(404).json({ message: "Manager not found" });
    }

    // Check if any of these regions are already assigned to OTHER managers
    const conflictingAssignments = await db
      .select({
        regionId: managerRegionAssignments.regionId,
        managerId: managerRegionAssignments.managerId,
        managerEmail: certificationAccounts.email,
        managerFirstName: certificationAccounts.firstName,
        managerLastName: certificationAccounts.lastName,
        regionName: certificationRegions.regionName
      })
      .from(managerRegionAssignments)
      .innerJoin(certificationAccounts, sql`${managerRegionAssignments.managerId} = ${certificationAccounts.id}::text`)
      .innerJoin(certificationRegions, eq(managerRegionAssignments.regionId, certificationRegions.id))
      .where(and(
        inArray(managerRegionAssignments.regionId, regionIds),
        eq(managerRegionAssignments.isActive, true),
        sql`${managerRegionAssignments.managerId} != ${managerId}`
      ));

    if (conflictingAssignments.length > 0) {
      const conflicts = conflictingAssignments.map(c => ({
        regionName: c.regionName,
        currentManager: c.managerFirstName && c.managerLastName 
          ? `${c.managerFirstName} ${c.managerLastName}` 
          : c.managerEmail
      }));
      return res.status(409).json({ 
        message: "Region(s) already assigned to other manager(s)",
        conflicts
      });
    }

    await db
      .update(managerRegionAssignments)
      .set({ isActive: false, deactivatedAt: new Date() })
      .where(eq(managerRegionAssignments.managerId, managerId));

    for (const regionId of regionIds) {
      await db.insert(managerRegionAssignments).values({
        managerId: managerId,
        regionId: regionId,
        assignedBy: director.id,
        assignedByFingerprint: director.digitalFingerprintId || 'SYSTEM',
        isActive: true
      });
    }

    // Audit log - now properly referencing certification_accounts
    await db.insert(certificationAuditLogs).values({
      userId: director.id,
      userEmail: director.email,
      userRole: 'certification_director',
      digitalFingerprint: director.digitalFingerprintId || 'SYSTEM',
      action: 'assign',
      newValue: {
        managerId,
        managerEmail: manager.email,
        regionIds,
        assignedBy: director.email
      },
      ipAddress: req.ip || null
    });

    res.json({ 
      success: true, 
      message: `${regionIds.length} region(s) assigned to manager`,
      assignmentCount: regionIds.length
    });
  } catch (error) {
    console.error("Error assigning regions:", error);
    res.status(500).json({ message: "Failed to assign regions" });
  }
});

router.delete("/managers/:managerId/regions/:regionId", requireCertificationRole(['certification_director']), async (req, res) => {
  try {
    const { managerId, regionId } = req.params;
    const director = (req as any).session?.user;

    await db
      .update(managerRegionAssignments)
      .set({ isActive: false, deactivatedAt: new Date() })
      .where(
        and(
          eq(managerRegionAssignments.managerId, managerId),
          eq(managerRegionAssignments.regionId, regionId),
          eq(managerRegionAssignments.isActive, true)
        )
      );

    // Audit log - now properly referencing certification_accounts
    await db.insert(certificationAuditLogs).values({
      userId: director.id,
      userEmail: director.email,
      userRole: 'certification_director',
      digitalFingerprint: director.digitalFingerprintId || 'SYSTEM',
      action: 'transfer',
      newValue: {
        managerId,
        regionId,
        action: 'removed',
        removedBy: director.email
      },
      ipAddress: req.ip || null
    });

    res.json({ success: true, message: "Region assignment removed" });
  } catch (error) {
    console.error("Error removing region assignment:", error);
    res.status(500).json({ message: "Failed to remove region assignment" });
  }
});

// Deactivate a manager (with optional region transfer)
router.patch("/managers/:managerId/deactivate", requireCertificationRole(['certification_director']), async (req, res) => {
  try {
    const { managerId } = req.params;
    const { transferToManagerId } = req.body;
    const director = (req as any).session?.user;

    // Check if manager exists
    const [manager] = await db
      .select({ id: certificationAccounts.id, email: certificationAccounts.email, isActive: certificationAccounts.isActive })
      .from(certificationAccounts)
      .where(and(
        eq(certificationAccounts.id, managerId),
        eq(certificationAccounts.role, 'certification_manager')
      ));

    if (!manager) {
      return res.status(404).json({ message: "Manager not found" });
    }

    if (!manager.isActive) {
      return res.status(400).json({ message: "Manager is already deactivated" });
    }

    // Get current active region assignments before deactivating
    const currentRegions = await db
      .select({ regionId: managerRegionAssignments.regionId })
      .from(managerRegionAssignments)
      .where(and(
        eq(managerRegionAssignments.managerId, managerId),
        eq(managerRegionAssignments.isActive, true)
      ));

    // If transfer requested, validate target manager and transfer regions
    if (transferToManagerId) {
      const [targetManager] = await db
        .select({ id: certificationAccounts.id, email: certificationAccounts.email, isActive: certificationAccounts.isActive })
        .from(certificationAccounts)
        .where(and(
          eq(certificationAccounts.id, transferToManagerId),
          eq(certificationAccounts.role, 'certification_manager'),
          eq(certificationAccounts.isActive, true)
        ));

      if (!targetManager) {
        return res.status(400).json({ message: "Target manager not found or not active" });
      }

      // Transfer regions to new manager
      for (const region of currentRegions) {
        // Check if target manager already has this region
        const [existingAssignment] = await db
          .select({ id: managerRegionAssignments.id })
          .from(managerRegionAssignments)
          .where(and(
            eq(managerRegionAssignments.managerId, transferToManagerId),
            eq(managerRegionAssignments.regionId, region.regionId),
            eq(managerRegionAssignments.isActive, true)
          ));

        if (!existingAssignment) {
          // Create new assignment for target manager
          await db.insert(managerRegionAssignments).values({
            managerId: transferToManagerId,
            regionId: region.regionId,
            assignedBy: director.id,
            assignedByFingerprint: director.digitalFingerprintId || 'SYSTEM',
            isActive: true
          });
        }
      }

      console.log(`📦 REGIONS TRANSFERRED: ${currentRegions.length} regions from ${manager.email} to ${targetManager.email} by ${director.email}`);
    }

    // Deactivate the manager
    await db
      .update(certificationAccounts)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(certificationAccounts.id, managerId));

    // Deactivate all region assignments for the old manager
    await db
      .update(managerRegionAssignments)
      .set({ isActive: false, deactivatedAt: new Date() })
      .where(and(
        eq(managerRegionAssignments.managerId, managerId),
        eq(managerRegionAssignments.isActive, true)
      ));

    // Log the deactivation (console only - audit log has FK issues with certification_accounts)
    console.log(`🔒 MANAGER DEACTIVATED: ${manager.email} by ${director.email} at ${new Date().toISOString()}`);

    res.json({ 
      success: true, 
      message: transferToManagerId 
        ? `Manager deactivated and ${currentRegions.length} region(s) transferred`
        : "Manager deactivated successfully",
      regionsTransferred: transferToManagerId ? currentRegions.length : 0
    });
  } catch (error) {
    console.error("Error deactivating manager:", error);
    res.status(500).json({ message: "Failed to deactivate manager" });
  }
});

// Get single manager with full details
// Allow directors (all access), managers (self), and inspectors (their own manager only)
router.get("/managers/:managerId", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    const { managerId } = req.params;
    const user = (req as any).session?.user;
    
    // Inspectors can only view their own manager
    if (user.role === 'certification_inspector') {
      const [assignment] = await db
        .select()
        .from(inspectorManagerAssignments)
        .where(and(
          eq(inspectorManagerAssignments.inspectorId, user.id),
          eq(inspectorManagerAssignments.managerId, managerId),
          eq(inspectorManagerAssignments.isActive, true)
        ));
      
      if (!assignment) {
        return res.status(403).json({ message: "You can only view your own manager" });
      }
    }
    
    // Managers can only view themselves
    if (user.role === 'certification_manager' && user.id !== managerId) {
      return res.status(403).json({ message: "You can only view your own details" });
    }

    const [manager] = await db
      .select({
        id: certificationAccounts.id,
        email: certificationAccounts.email,
        firstName: certificationAccounts.firstName,
        lastName: certificationAccounts.lastName,
        phoneNumber: certificationAccounts.phoneNumber,
        digitalFingerprintId: certificationAccounts.digitalFingerprintId,
        profileImageUrl: certificationAccounts.profileImageUrl,
        role: certificationAccounts.role,
        isActive: certificationAccounts.isActive,
        createdAt: certificationAccounts.createdAt
      })
      .from(certificationAccounts)
      .where(and(
        eq(certificationAccounts.id, managerId),
        eq(certificationAccounts.role, 'certification_manager')
      ));

    if (!manager) {
      return res.status(404).json({ message: "Manager not found" });
    }

    const regions = await db
      .select({
        regionId: managerRegionAssignments.regionId,
        regionCode: certificationRegions.regionCode,
        regionName: certificationRegions.regionName,
        createdAt: managerRegionAssignments.createdAt
      })
      .from(managerRegionAssignments)
      .innerJoin(certificationRegions, eq(managerRegionAssignments.regionId, certificationRegions.id))
      .where(
        and(
          eq(managerRegionAssignments.managerId, managerId),
          eq(managerRegionAssignments.isActive, true)
        )
      );

    res.json({
      ...manager,
      regions
    });
  } catch (error) {
    console.error("Error fetching manager:", error);
    res.status(500).json({ message: "Failed to fetch manager" });
  }
});

// ==========================================
// PROJECTS BY REGION ENDPOINTS
// ==========================================

// Get projects in specific regions (for director viewing manager's scope)
router.get("/projects", requireCertificationRole(['certification_director', 'certification_manager']), async (req, res) => {
  try {
    const user = (req as any).session?.user;
    const { regions: regionParam } = req.query;

    let regionCodes: string[] = [];
    let regionNames: string[] = [];
    
    if (regionParam) {
      regionCodes = (regionParam as string).split(',');
      // Also fetch region names for matching
      const regionData = await db
        .select({ regionCode: certificationRegions.regionCode, regionName: certificationRegions.regionName })
        .from(certificationRegions)
        .where(inArray(certificationRegions.regionCode, regionCodes));
      regionNames = regionData.map(r => r.regionName);
    } else if (user.role === 'certification_manager') {
      const managerRegions = await db
        .select({ 
          regionCode: certificationRegions.regionCode,
          regionName: certificationRegions.regionName 
        })
        .from(managerRegionAssignments)
        .innerJoin(certificationRegions, eq(managerRegionAssignments.regionId, certificationRegions.id))
        .where(
          and(
            eq(managerRegionAssignments.managerId, user.id),
            eq(managerRegionAssignments.isActive, true)
          )
        );
      regionCodes = managerRegions.map(r => r.regionCode);
      regionNames = managerRegions.map(r => r.regionName);
    }

    // Query Carbon Farming Projects - ONLY paid/confirmed projects
    let cfProjects = await db
      .select({
        id: carbonFarmingProjects.id,
        name: carbonFarmingProjects.projectName,
        description: carbonFarmingProjects.projectDescription,
        region: carbonFarmingProjects.projectRegion,
        status: carbonFarmingProjects.status,
        companyId: carbonFarmingProjects.companyId,
        companyName: companies.companyName,
        createdAt: carbonFarmingProjects.createdAt
      })
      .from(carbonFarmingProjects)
      .leftJoin(companies, eq(carbonFarmingProjects.companyId, companies.id))
      .where(eq(carbonFarmingProjects.paymentConfirmed, true));

    // Query Renewable Energy Projects - ONLY paid/confirmed projects
    let reProjects = await db
      .select({
        id: renewableEnergyProjects.id,
        name: renewableEnergyProjects.projectName,
        description: sql<string>`''`,
        region: renewableEnergyProjects.siteRegion,
        status: renewableEnergyProjects.status,
        companyId: renewableEnergyProjects.companyId,
        companyName: companies.companyName,
        createdAt: renewableEnergyProjects.createdAt
      })
      .from(renewableEnergyProjects)
      .leftJoin(companies, eq(renewableEnergyProjects.companyId, companies.id))
      .where(eq(renewableEnergyProjects.paymentConfirmed, true));

    // Filter by region if specified (match by code, name, or normalized province)
    if (regionCodes.length > 0 || regionNames.length > 0) {
      const allMatches = [...regionCodes, ...regionNames].map(m => m.toLowerCase());
      
      cfProjects = cfProjects.filter(p => {
        if (!p.region) return false;
        const normalized = normalizeProjectRegion(p.region);
        return allMatches.some(match => 
          p.region?.toLowerCase() === match || 
          normalized?.toLowerCase() === match
        );
      });
      
      reProjects = reProjects.filter(p => {
        if (!p.region) return false;
        const normalized = normalizeProjectRegion(p.region);
        return allMatches.some(match => 
          p.region?.toLowerCase() === match || 
          normalized?.toLowerCase() === match
        );
      });
    }

    // Combine and add project type with formatted region for display
    const allProjects = [
      ...cfProjects.map(p => ({ ...p, projectType: 'carbon_farming' as const, region: formatRegionDisplay(p.region) })),
      ...reProjects.map(p => ({ ...p, projectType: 'renewable_energy' as const, region: formatRegionDisplay(p.region) }))
    ];

    // Add inspector assignments
    const projectsWithAssignments = await Promise.all(
      allProjects.map(async (project) => {
        const [assignment] = await db
          .select({
            inspectorId: inspectorAssignments.inspectorId,
            inspectorEmail: certificationAccounts.email,
            inspectorFirstName: certificationAccounts.firstName,
            inspectorLastName: certificationAccounts.lastName,
            status: inspectorAssignments.status,
            assignedAt: inspectorAssignments.assignedAt
          })
          .from(inspectorAssignments)
          .innerJoin(certificationAccounts, eq(inspectorAssignments.inspectorId, certificationAccounts.id))
          .where(
            and(
              sql`${inspectorAssignments.projectId} = ${project.id}`,
              eq(inspectorAssignments.status, 'assigned')
            )
          )
          .limit(1);

        return {
          ...project,
          assignedInspector: assignment || null
        };
      })
    );

    res.json(projectsWithAssignments);
  } catch (error) {
    console.error("Error fetching projects:", error);
    res.status(500).json({ message: "Failed to fetch projects" });
  }
});

// ==========================================
// INSPECTOR ASSIGNMENT ENDPOINTS
// ==========================================

// Assign inspector to a project
// Directors: full access to assign any project to any inspector
// Managers: can only assign projects in their regions to inspectors in their team
router.post("/projects/:projectId/assign", requireCertificationRole(['certification_director', 'certification_manager']), async (req, res) => {
  try {
    const { projectId } = req.params;
    const { inspectorId, projectType, notes, deadline } = req.body;
    const assigner = (req as any).session?.user;
    const isDirector = assigner.role === 'certification_director';

    if (!inspectorId || !projectType) {
      return res.status(400).json({ message: "inspectorId and projectType are required" });
    }

    const [inspector] = await db
      .select()
      .from(certificationAccounts)
      .where(and(
        eq(certificationAccounts.id, inspectorId),
        eq(certificationAccounts.role, 'certification_inspector'),
        eq(certificationAccounts.isActive, true)
      ));

    if (!inspector) {
      return res.status(404).json({ message: "Inspector not found" });
    }

    // MANAGER VALIDATION: Enforce regional and team rules
    if (!isDirector) {
      // 1. Check if inspector is in manager's team
      const [inspectorInTeam] = await db
        .select()
        .from(inspectorManagerAssignments)
        .where(and(
          eq(inspectorManagerAssignments.managerId, assigner.id),
          sql`${inspectorManagerAssignments.inspectorId}::text = ${inspectorId}`,
          eq(inspectorManagerAssignments.isActive, true)
        ));
      
      if (!inspectorInTeam) {
        console.log(`🚫 ASSIGNMENT DENIED: Manager ${assigner.email} tried to assign inspector ${inspector.email} who is not in their team`);
        return res.status(403).json({ 
          message: "You can only assign inspectors from your team. This inspector is not assigned to you." 
        });
      }
      
      // 2. Check if project is in manager's regions
      // Get manager's assigned regions
      const managerRegions = await db
        .select({ regionName: certificationRegions.regionName })
        .from(managerRegionAssignments)
        .innerJoin(certificationRegions, eq(managerRegionAssignments.regionId, certificationRegions.id))
        .where(and(
          sql`${managerRegionAssignments.managerId}::text = ${assigner.id}`,
          eq(managerRegionAssignments.isActive, true)
        ));
      
      const managerRegionNames = managerRegions.map(r => r.regionName.toLowerCase());
      
      // Get project's region
      let projectRegion: string | null = null;
      if (projectType === 'renewable_energy') {
        const projectResult = await db.execute(sql`
          SELECT site_region as region, site_province as province 
          FROM renewable_energy_projects 
          WHERE id = ${projectId}::uuid
        `);
        const project = projectResult.rows?.[0];
        if (project) {
          projectRegion = (project as any).region || null;
          // If region is a province code, convert it
          if (projectRegion && projectRegion.length === 2) {
            projectRegion = PROVINCE_TO_REGION[projectRegion.toUpperCase()] || projectRegion;
          }
        }
      } else if (projectType === 'carbon_farming') {
        const projectResult = await db.execute(sql`
          SELECT project_region as region, project_province as province 
          FROM carbon_farming_projects 
          WHERE id = ${projectId}::uuid
        `);
        const project = projectResult.rows?.[0];
        if (project) {
          projectRegion = (project as any).region || null;
          // If region is a province code, convert it
          if (projectRegion && projectRegion.length === 2) {
            projectRegion = PROVINCE_TO_REGION[projectRegion.toUpperCase()] || projectRegion;
          }
        }
      }
      
      if (projectRegion && !managerRegionNames.includes(projectRegion.toLowerCase())) {
        console.log(`🚫 ASSIGNMENT DENIED: Manager ${assigner.email} tried to assign project in ${projectRegion} but only has access to: ${managerRegionNames.join(', ')}`);
        return res.status(403).json({ 
          message: `You can only assign projects in your regions. This project is in ${projectRegion}.` 
        });
      }
      
      console.log(`✅ ASSIGNMENT VALIDATED: Manager ${assigner.email} assigning project in ${projectRegion || 'unknown'} to inspector ${inspector.email}`);
    }

    const [existingAssignment] = await db
      .select()
      .from(inspectorAssignments)
      .where(
        and(
          eq(inspectorAssignments.projectId, projectId),
          eq(inspectorAssignments.status, 'assigned')
        )
      );

    if (existingAssignment) {
      await db
        .update(inspectorAssignments)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(eq(inspectorAssignments.id, existingAssignment.id));
    }

    await db.insert(inspectorAssignments).values({
      inspectorId,
      projectId,
      projectType,
      assignedBy: assigner.id,
      deadline: deadline || null,
      notes: notes || null,
      status: 'assigned'
    });

    await db.insert(certificationAuditLogs).values({
      userId: assigner.id,
      userEmail: assigner.email,
      userRole: assigner.role,
      digitalFingerprint: assigner.digitalFingerprintId || 'SYSTEM',
      action: 'assign',
      newValue: {
        projectId,
        projectType,
        inspectorId,
        inspectorEmail: inspector.email,
        assignedBy: assigner.email,
        deadline: deadline || null,
        isDirectorOverride: isDirector
      },
      ipAddress: req.ip || null
    });

    res.json({ 
      success: true, 
      message: `Inspector ${inspector.email} assigned to project`
    });
  } catch (error) {
    console.error("Error assigning inspector:", error);
    res.status(500).json({ message: "Failed to assign inspector" });
  }
});

// ==========================================
// INSPECTOR-MANAGER ASSIGNMENTS (Group Membership)
// ==========================================

// GET - List all inspector-manager assignments (optimized single query)
router.get("/inspector-manager-assignments", requireCertificationRole(['certification_director']), async (req, res) => {
  try {
    // Use raw SQL for efficient join - both inspectors and managers are in certification_accounts
    const assignments = await db.execute(sql`
      SELECT 
        ima.id,
        ima.inspector_id as "inspectorId",
        ima.manager_id as "managerId",
        ima.assigned_by as "assignedBy",
        ima.assigned_at as "assignedAt",
        ima.is_active as "isActive",
        ima.notes,
        json_build_object(
          'id', insp.id,
          'email', insp.email,
          'firstName', insp.first_name,
          'lastName', insp.last_name,
          'digitalFingerprintId', insp.digital_fingerprint_id
        ) as inspector,
        json_build_object(
          'id', mgr.id,
          'email', mgr.email,
          'firstName', mgr.first_name,
          'lastName', mgr.last_name,
          'digitalFingerprintId', mgr.digital_fingerprint_id
        ) as manager
      FROM inspector_manager_assignments ima
      INNER JOIN certification_accounts insp ON ima.inspector_id = insp.id AND insp.is_active = true
      INNER JOIN certification_accounts mgr ON ima.manager_id = mgr.id AND mgr.is_active = true
      WHERE ima.is_active = true
      ORDER BY ima.assigned_at DESC
    `);
    
    res.json(assignments.rows || []);
  } catch (error) {
    console.error("Error fetching inspector-manager assignments:", error);
    res.status(500).json({ message: "Failed to fetch assignments" });
  }
});

// GET - Get inspectors assigned to a specific manager
// Allow directors (all access), managers (their own team), and inspectors (their own team)
router.get("/managers/:managerId/inspectors", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    const { managerId } = req.params;
    const user = (req as any).session?.user;
    
    // Inspectors can only view their own manager's team
    if (user.role === 'certification_inspector') {
      const [assignment] = await db
        .select()
        .from(inspectorManagerAssignments)
        .where(and(
          eq(inspectorManagerAssignments.inspectorId, user.id),
          eq(inspectorManagerAssignments.managerId, managerId),
          eq(inspectorManagerAssignments.isActive, true)
        ));
      
      if (!assignment) {
        return res.status(403).json({ message: "You can only view your own team" });
      }
    }
    
    // Managers can only view their own team
    if (user.role === 'certification_manager' && user.id !== managerId) {
      return res.status(403).json({ message: "You can only view your own team" });
    }
    
    const assignments = await db
      .select()
      .from(inspectorManagerAssignments)
      .where(and(
        eq(inspectorManagerAssignments.managerId, managerId),
        eq(inspectorManagerAssignments.isActive, true)
      ));
    
    // Get inspector details including profile image
    const inspectors = await Promise.all(
      assignments.map(async (assignment) => {
        const [inspector] = await db
          .select({
            id: certificationAccounts.id,
            email: certificationAccounts.email,
            firstName: certificationAccounts.firstName,
            lastName: certificationAccounts.lastName,
            digitalFingerprintId: certificationAccounts.digitalFingerprintId,
            role: certificationAccounts.role,
            profileImageUrl: certificationAccounts.profileImageUrl
          })
          .from(certificationAccounts)
          .where(eq(certificationAccounts.id, assignment.inspectorId));
        
        return inspector ? { ...inspector, assignmentId: assignment.id, assignedAt: assignment.assignedAt } : null;
      })
    );
    
    res.json(inspectors.filter(Boolean));
  } catch (error) {
    console.error("Error fetching manager's inspectors:", error);
    res.status(500).json({ message: "Failed to fetch inspectors" });
  }
});

// POST - Assign inspector to manager (Director only)
router.post("/inspectors/:inspectorId/assign-manager", requireCertificationRole(['certification_director']), async (req, res) => {
  try {
    const { inspectorId } = req.params;
    const { managerId, notes } = req.body;
    const director = (req as any).session?.user;
    
    if (!managerId) {
      return res.status(400).json({ message: "managerId is required" });
    }
    
    // Verify inspector exists in certification_accounts (new authoritative system)
    const [inspector] = await db
      .select()
      .from(certificationAccounts)
      .where(and(
        eq(certificationAccounts.id, inspectorId),
        eq(certificationAccounts.role, 'certification_inspector')
      ));
    
    if (!inspector) {
      return res.status(404).json({ message: "Inspector not found" });
    }
    
    // Verify manager exists in certification_accounts (new storage for managers)
    const [manager] = await db
      .select()
      .from(certificationAccounts)
      .where(and(
        eq(certificationAccounts.id, managerId),
        sql`${certificationAccounts.role} = 'certification_manager'`,
        eq(certificationAccounts.isActive, true)
      ));
    
    if (!manager) {
      return res.status(404).json({ message: "Manager not found or inactive" });
    }
    
    // Deactivate any existing assignment for this inspector (atomically)
    await db
      .update(inspectorManagerAssignments)
      .set({ 
        isActive: false, 
        activeTo: new Date(),
        updatedAt: new Date()
      })
      .where(and(
        eq(inspectorManagerAssignments.inspectorId, inspectorId),
        eq(inspectorManagerAssignments.isActive, true)
      ));
    
    // Create new assignment
    const [newAssignment] = await db
      .insert(inspectorManagerAssignments)
      .values({
        inspectorId,
        managerId,
        assignedBy: director.id,
        notes: notes || null
      })
      .returning();
    
    res.json({ 
      success: true, 
      message: `Inspector ${inspector.email} assigned to manager ${manager.email}`,
      assignment: newAssignment
    });
  } catch (error) {
    console.error("Error assigning inspector to manager:", error);
    res.status(500).json({ message: "Failed to assign inspector to manager" });
  }
});

// DELETE - Unassign inspector from manager (Director only)
router.delete("/inspectors/:inspectorId/unassign-manager", requireCertificationRole(['certification_director']), async (req, res) => {
  try {
    const { inspectorId } = req.params;
    const director = (req as any).session?.user;
    
    // Find and deactivate the current assignment
    const [existingAssignment] = await db
      .select()
      .from(inspectorManagerAssignments)
      .where(and(
        eq(inspectorManagerAssignments.inspectorId, inspectorId),
        eq(inspectorManagerAssignments.isActive, true)
      ));
    
    if (!existingAssignment) {
      return res.status(404).json({ message: "No active assignment found for this inspector" });
    }
    
    await db
      .update(inspectorManagerAssignments)
      .set({ 
        isActive: false, 
        activeTo: new Date(),
        updatedAt: new Date()
      })
      .where(eq(inspectorManagerAssignments.id, existingAssignment.id));
    
    res.json({ 
      success: true, 
      message: "Inspector unassigned from manager successfully"
    });
  } catch (error) {
    console.error("Error unassigning inspector from manager:", error);
    res.status(500).json({ message: "Failed to unassign inspector from manager" });
  }
});

// GET - Get inspector's current manager assignment
router.get("/inspectors/:inspectorId/manager", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    const { inspectorId } = req.params;
    
    const [assignment] = await db
      .select()
      .from(inspectorManagerAssignments)
      .where(and(
        eq(inspectorManagerAssignments.inspectorId, inspectorId),
        eq(inspectorManagerAssignments.isActive, true)
      ));
    
    if (!assignment) {
      return res.json({ manager: null, isIndependent: true });
    }
    
    // Get manager details
    const [manager] = await db
      .select({
        id: certificationAccounts.id,
        email: certificationAccounts.email,
        firstName: certificationAccounts.firstName,
        lastName: certificationAccounts.lastName,
        digitalFingerprintId: certificationAccounts.digitalFingerprintId
      })
      .from(certificationAccounts)
      .where(eq(certificationAccounts.id, assignment.managerId));
    
    res.json({ manager, isIndependent: false, assignment });
  } catch (error) {
    console.error("Error fetching inspector's manager:", error);
    res.status(500).json({ message: "Failed to fetch manager" });
  }
});

// ==========================================
// INSPECTORS ENDPOINTS
// ==========================================

router.get("/inspectors", requireCertificationRole(['certification_director', 'certification_manager']), async (req, res) => {
  try {
    // Query certification_accounts (the new authoritative system)
    const inspectors = await db
      .select({
        id: certificationAccounts.id,
        email: certificationAccounts.email,
        firstName: certificationAccounts.firstName,
        lastName: certificationAccounts.lastName,
        digitalFingerprintId: certificationAccounts.digitalFingerprintId,
        role: certificationAccounts.role,
        profileImageUrl: certificationAccounts.profileImageUrl
      })
      .from(certificationAccounts)
      .where(eq(certificationAccounts.role, 'certification_inspector'));

    res.json(inspectors);
  } catch (error) {
    console.error("Error fetching inspectors:", error);
    res.status(500).json({ message: "Failed to fetch inspectors" });
  }
});

// Get projects assigned to a specific inspector
router.get("/inspectors/:inspectorId/projects", requireCertificationRole(['certification_director', 'certification_manager']), async (req, res) => {
  try {
    const inspectorId = req.params.inspectorId;
    
    // Get inspector info from certification_accounts (new authoritative system)
    const [inspector] = await db
      .select({
        id: certificationAccounts.id,
        email: certificationAccounts.email,
        firstName: certificationAccounts.firstName,
        lastName: certificationAccounts.lastName,
        digitalFingerprintId: certificationAccounts.digitalFingerprintId,
        phoneNumber: certificationAccounts.phoneNumber,
        profileImageUrl: certificationAccounts.profileImageUrl
      })
      .from(certificationAccounts)
      .where(and(
        eq(certificationAccounts.id, inspectorId),
        eq(certificationAccounts.role, 'certification_inspector')
      ));

    if (!inspector) {
      return res.status(404).json({ message: "Inspector not found" });
    }

    // Get all assignments for this inspector
    const assignments = await db
      .select({
        id: inspectorAssignments.id,
        projectId: inspectorAssignments.projectId,
        projectType: inspectorAssignments.projectType,
        status: inspectorAssignments.status,
        assignedAt: inspectorAssignments.assignedAt,
        deadline: inspectorAssignments.deadline,
        notes: inspectorAssignments.notes
      })
      .from(inspectorAssignments)
      .where(and(
        eq(inspectorAssignments.inspectorId, inspectorId),
        eq(inspectorAssignments.status, 'assigned')
      ));

    // Fetch project details for each assignment
    const projectsWithDetails = await Promise.all(
      assignments.map(async (assignment) => {
        if (assignment.projectType === 'carbon_farming') {
          const [project] = await db
            .select({
              id: carbonFarmingProjects.id,
              projectId: carbonFarmingProjects.projectId,
              projectName: carbonFarmingProjects.projectName,
              projectLocation: carbonFarmingProjects.projectLocation,
              status: carbonFarmingProjects.status,
              companyId: carbonFarmingProjects.companyId
            })
            .from(carbonFarmingProjects)
            .where(eq(carbonFarmingProjects.id, assignment.projectId));
          
          return project ? {
            ...project,
            projectType: 'carbon_farming',
            assignmentId: assignment.id,
            assignedAt: assignment.assignedAt,
            deadline: assignment.deadline,
            notes: assignment.notes
          } : null;
        } else {
          const [project] = await db
            .select({
              id: renewableEnergyProjects.id,
              projectId: renewableEnergyProjects.projectId,
              projectName: renewableEnergyProjects.projectName,
              siteLocation: renewableEnergyProjects.siteLocation,
              status: renewableEnergyProjects.status,
              companyId: renewableEnergyProjects.companyId
            })
            .from(renewableEnergyProjects)
            .where(eq(renewableEnergyProjects.id, assignment.projectId));
          
          return project ? {
            ...project,
            projectLocation: project.siteLocation,
            projectType: 'renewable_energy',
            assignmentId: assignment.id,
            assignedAt: assignment.assignedAt,
            deadline: assignment.deadline,
            notes: assignment.notes
          } : null;
        }
      })
    );

    res.json({
      inspector,
      projects: projectsWithDetails.filter(Boolean)
    });
  } catch (error) {
    console.error("Error fetching inspector projects:", error);
    res.status(500).json({ message: "Failed to fetch inspector projects" });
  }
});

// ==========================================
// DASHBOARD STATS ENDPOINTS
// ==========================================

router.get("/stats", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    // Query certification_accounts for manager and inspector counts
    const [managersResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(certificationAccounts)
      .where(and(
        eq(certificationAccounts.role, 'certification_manager'),
        eq(certificationAccounts.isActive, true)
      ));

    const [inspectorsResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(certificationAccounts)
      .where(and(
        eq(certificationAccounts.role, 'certification_inspector'),
        eq(certificationAccounts.isActive, true)
      ));

    const [activeRegionsResult] = await db
      .select({ count: sql<number>`count(distinct ${managerRegionAssignments.regionId})::int` })
      .from(managerRegionAssignments)
      .where(eq(managerRegionAssignments.isActive, true));

    const [totalRegionsResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(certificationRegions)
      .where(eq(certificationRegions.isActive, true));

    // Count assigned projects from inspectorAssignments table
    const [assignedProjectsResult] = await db
      .select({ count: sql<number>`count(distinct ${inspectorAssignments.projectId})::int` })
      .from(inspectorAssignments)
      .where(eq(inspectorAssignments.status, 'assigned'));

    // Count total projects with paymentConfirmed (Carbon Farming + Renewable Energy)
    const [cfPaidCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.paymentConfirmed, true));

    const [rePaidCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(renewableEnergyProjects)
      .where(eq(renewableEnergyProjects.paymentConfirmed, true));

    // Count CERTIFIED projects (status = 'approved' means certification completed)
    const [cfCertifiedCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.status, 'approved'));

    const [reCertifiedCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(renewableEnergyProjects)
      .where(eq(renewableEnergyProjects.status, 'approved'));

    // Calculate total CO2 absorption from certified Carbon Farming projects
    const cfCreditsResult = await db
      .select({ totalCredits: sql<number>`COALESCE(SUM(CAST(total_co2_absorption AS numeric)), 0)::numeric` })
      .from(carbonFarmingProjects)
      .where(eq(carbonFarmingProjects.status, 'approved'));

    // Note: Renewable Energy projects don't have carbon absorption - they generate clean energy
    const totalCO2Credits = Number(cfCreditsResult[0]?.totalCredits || 0);

    const totalPaidProjects = (cfPaidCount?.count || 0) + (rePaidCount?.count || 0);
    const assignedCount = assignedProjectsResult?.count || 0;
    const unassignedCount = Math.max(0, totalPaidProjects - assignedCount);

    res.json({
      managers: managersResult?.count || 0,
      inspectors: inspectorsResult?.count || 0,
      activeRegions: activeRegionsResult?.count || 0,
      totalRegions: totalRegionsResult?.count || 20,
      assignedProjects: assignedCount,
      unassignedProjects: unassignedCount,
      totalPaidProjects: totalPaidProjects,
      certifiedCarbonFarming: cfCertifiedCount?.count || 0,
      certifiedRenewableEnergy: reCertifiedCount?.count || 0,
      totalCO2Credits: totalCO2Credits
    });
  } catch (error) {
    console.error("Error fetching stats:", error);
    res.status(500).json({ message: "Failed to fetch stats" });
  }
});

// ==========================================
// AUDIT LOGS ENDPOINTS
// ==========================================

router.get("/audit-logs", requireCertificationRole(['certification_director']), async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    
    const logs = await db
      .select()
      .from(certificationAuditLogs)
      .orderBy(desc(certificationAuditLogs.createdAt))
      .limit(limit);

    res.json(logs);
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    res.status(500).json({ message: "Failed to fetch audit logs" });
  }
});

// ==========================================
// CERTIFICATION ACCOUNTS ENDPOINTS (ISOLATED)
// Only Director can manage these accounts
// ==========================================

// Generate Digital Fingerprint for certification accounts
function generateCertificationFingerprint(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const randomPart = Math.random().toString(36).substring(2, 10).toUpperCase();
  return `FAGRI-DF-${year}-${month}-${randomPart}`;
}

// Validation schema for account creation (extends base schema with password confirmation)
const createAccountSchema = z.object({
  firstName: z.string().min(2, "Nome deve avere almeno 2 caratteri"),
  lastName: z.string().min(2, "Cognome deve avere almeno 2 caratteri"),
  codiceFiscale: z.string().length(16, "Codice Fiscale deve avere 16 caratteri"),
  phoneNumber: z.string().min(6, "Numero di telefono non valido"),
  email: z.string().email("Email non valida"),
  password: z.string().min(8, "Password deve avere almeno 8 caratteri"),
  confirmPassword: z.string(),
  role: z.enum(['certification_manager', 'certification_inspector'])
}).refine((data) => data.password === data.confirmPassword, {
  message: "Le password non corrispondono",
  path: ["confirmPassword"],
});

// POST - Create new certification account (Director only)
router.post("/accounts", requireCertificationRole(['certification_director']), async (req, res) => {
  try {
    const user = (req as any).session?.user;
    
    // Validate input
    const validationResult = createAccountSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ 
        message: "Validation failed", 
        errors: validationResult.error.errors 
      });
    }
    
    const { firstName, lastName, codiceFiscale, phoneNumber, email, password, role } = validationResult.data;
    
    // Check if email already exists
    const existingEmail = await db
      .select()
      .from(certificationAccounts)
      .where(sql`LOWER(${certificationAccounts.email}) = LOWER(${email})`)
      .limit(1);
    
    if (existingEmail.length > 0) {
      return res.status(409).json({ message: "Un account con questa email esiste già" });
    }
    
    // Check if codice fiscale already exists
    const existingCF = await db
      .select()
      .from(certificationAccounts)
      .where(sql`UPPER(${certificationAccounts.codiceFiscale}) = UPPER(${codiceFiscale})`)
      .limit(1);
    
    if (existingCF.length > 0) {
      return res.status(409).json({ message: "Un account con questo Codice Fiscale esiste già" });
    }
    
    // Hash password (10 rounds = secure but faster than 12)
    const passwordHash = await bcrypt.hash(password, 10);
    
    // Generate digital fingerprint
    const digitalFingerprintId = generateCertificationFingerprint();
    
    // Create account
    const [newAccount] = await db
      .insert(certificationAccounts)
      .values({
        firstName,
        lastName,
        codiceFiscale: codiceFiscale.toUpperCase(),
        phoneNumber,
        email: email.toLowerCase(),
        passwordHash,
        role,
        isActive: true,
        digitalFingerprintId,
        createdById: user.id,
        createdByFingerprint: user.digitalFingerprintId || 'DIRECTOR',
      })
      .returning();
    
    // Log the creation in audit logs
    await db.insert(certificationAuditLogs).values({
      userId: user.id,
      userEmail: user.email,
      userRole: 'certification_director',
      digitalFingerprint: user.digitalFingerprintId || 'DIRECTOR',
      action: 'view', // Using 'view' as a placeholder for account creation
      newValue: {
        action: 'account_created',
        accountEmail: email,
        accountRole: role,
        accountName: `${firstName} ${lastName}`,
        accountId: newAccount.id
      }
    });
    
    // Return success (without password hash)
    res.status(201).json({
      message: "Account creato con successo",
      account: {
        id: newAccount.id,
        firstName: newAccount.firstName,
        lastName: newAccount.lastName,
        email: newAccount.email,
        role: newAccount.role,
        digitalFingerprintId: newAccount.digitalFingerprintId,
        isActive: newAccount.isActive,
        createdAt: newAccount.createdAt
      }
    });
    
  } catch (error) {
    console.error("Error creating certification account:", error);
    res.status(500).json({ message: "Errore durante la creazione dell'account" });
  }
});

// GET - List all certification accounts (Director only)
router.get("/accounts", requireCertificationRole(['certification_director']), async (req, res) => {
  try {
    const { role } = req.query;
    
    let query = db
      .select({
        id: certificationAccounts.id,
        firstName: certificationAccounts.firstName,
        lastName: certificationAccounts.lastName,
        email: certificationAccounts.email,
        phoneNumber: certificationAccounts.phoneNumber,
        codiceFiscale: certificationAccounts.codiceFiscale,
        role: certificationAccounts.role,
        isActive: certificationAccounts.isActive,
        digitalFingerprintId: certificationAccounts.digitalFingerprintId,
        createdAt: certificationAccounts.createdAt,
        lastLoginAt: certificationAccounts.lastLoginAt,
      })
      .from(certificationAccounts);
    
    // Filter by role if specified
    if (role && typeof role === 'string') {
      query = query.where(sql`${certificationAccounts.role} = ${role}`) as typeof query;
    }
    
    const accounts = await query.orderBy(desc(certificationAccounts.createdAt));
    
    res.json(accounts);
  } catch (error) {
    console.error("Error fetching certification accounts:", error);
    res.status(500).json({ message: "Failed to fetch accounts" });
  }
});

// ==========================================
// INSPECTOR SELF-SERVICE ENDPOINTS
// ==========================================

// GET - Inspector gets their assigned manager
router.get("/my-manager", requireCertificationRole(['certification_inspector', 'certification_officer', 'certification_team']), async (req, res) => {
  try {
    const user = (req as any).session?.user;
    const inspectorId = user.id;
    
    // Find the manager assignment for this inspector
    const result = await db.execute(sql`
      SELECT 
        mgr.id,
        mgr.first_name as "firstName",
        mgr.last_name as "lastName",
        mgr.email,
        mgr.phone_number as "phoneNumber",
        mgr.digital_fingerprint_id as "digitalFingerprintId",
        mgr.profile_image_url as "profileImageUrl",
        ima.assigned_at as "assignedAt"
      FROM inspector_manager_assignments ima
      INNER JOIN certification_accounts mgr ON ima.manager_id = mgr.id AND mgr.is_active = true
      WHERE ima.inspector_id::text = ${inspectorId}
        AND ima.is_active = true
      LIMIT 1
    `);
    
    if (!result.rows || result.rows.length === 0) {
      return res.json({ manager: null, message: "No manager assigned" });
    }
    
    res.json({ manager: result.rows[0] });
  } catch (error) {
    console.error("Error fetching inspector's manager:", error);
    res.status(500).json({ message: "Failed to fetch manager" });
  }
});

// GET - Inspector gets their team colleagues (other inspectors under same manager)
// Manager gets their assigned inspectors
router.get("/my-team", requireCertificationRole(['certification_inspector', 'certification_officer', 'certification_team', 'certification_manager']), async (req, res) => {
  try {
    const user = (req as any).session?.user;
    const userId = user.id;
    const userRole = user.role;
    
    // Check if user is a manager - return their inspectors
    if (userRole === 'certification_manager') {
      // Get manager's certification account ID (same as user.id for cert staff)
      const managerId = userId;
      
      // Get all inspectors assigned to this manager - use certification_accounts
      const inspectorAssigns = await db
        .select({ inspectorId: inspectorManagerAssignments.inspectorId })
        .from(inspectorManagerAssignments)
        .where(and(
          eq(inspectorManagerAssignments.managerId, managerId),
          eq(inspectorManagerAssignments.isActive, true)
        ));
      
      let inspectors: any[] = [];
      if (inspectorAssigns.length > 0) {
        const inspectorIds = inspectorAssigns.map(a => a.inspectorId);
        inspectors = await db
          .select({
            id: certificationAccounts.id,
            firstName: certificationAccounts.firstName,
            lastName: certificationAccounts.lastName,
            email: certificationAccounts.email,
            role: certificationAccounts.role,
            digitalFingerprintId: certificationAccounts.digitalFingerprintId,
            profileImageUrl: certificationAccounts.profileImageUrl,
          })
          .from(certificationAccounts)
          .where(inArray(certificationAccounts.id, inspectorIds));
      }
      
      return res.json({ 
        colleagues: inspectors,
        manager: null,
        isManager: true
      });
    }
    
    // Inspector flow - get colleagues and manager
    const inspectorId = userId;
    
    // First get the manager for this inspector
    const [managerAssignment] = await db
      .select({ managerId: inspectorManagerAssignments.managerId })
      .from(inspectorManagerAssignments)
      .where(and(
        sql`${inspectorManagerAssignments.inspectorId}::text = ${inspectorId}`,
        eq(inspectorManagerAssignments.isActive, true)
      ))
      .limit(1);
    
    if (!managerAssignment) {
      return res.json({ colleagues: [], manager: null, message: "No team assigned" });
    }
    
    // Get manager details
    const [manager] = await db
      .select({
        id: certificationAccounts.id,
        firstName: certificationAccounts.firstName,
        lastName: certificationAccounts.lastName,
        email: certificationAccounts.email,
        digitalFingerprintId: certificationAccounts.digitalFingerprintId,
        profileImageUrl: certificationAccounts.profileImageUrl,
      })
      .from(certificationAccounts)
      .where(eq(certificationAccounts.id, managerAssignment.managerId));
    
    // Get all inspectors under the same manager (excluding self) - use certification_accounts
    const colleagues = await db.execute(sql`
      SELECT 
        ca.id,
        ca.first_name as "firstName",
        ca.last_name as "lastName",
        ca.email,
        ca.role,
        ca.profile_image_url as "profileImageUrl",
        ima.assigned_at as "assignedAt"
      FROM inspector_manager_assignments ima
      INNER JOIN certification_accounts ca ON ima.inspector_id = ca.id
      WHERE ima.manager_id = ${managerAssignment.managerId}
        AND ima.is_active = true
        AND ima.inspector_id != ${inspectorId}::uuid
      ORDER BY ca.first_name, ca.last_name
    `);
    
    res.json({ 
      colleagues: colleagues.rows || [],
      manager: manager || null
    });
  } catch (error) {
    console.error("Error fetching inspector's team:", error);
    res.status(500).json({ message: "Failed to fetch team" });
  }
});

// GET - Inspector gets team projects (own + colleagues under same manager)
router.get("/my-team-projects", requireCertificationRole(['certification_inspector', 'certification_officer', 'certification_team']), async (req, res) => {
  try {
    const user = (req as any).session?.user;
    const inspectorId = user.id;
    
    // First get the manager for this inspector
    const [managerAssignment] = await db
      .select({ managerId: inspectorManagerAssignments.managerId })
      .from(inspectorManagerAssignments)
      .where(and(
        sql`${inspectorManagerAssignments.inspectorId}::text = ${inspectorId}`,
        eq(inspectorManagerAssignments.isActive, true)
      ))
      .limit(1);
    
    if (!managerAssignment) {
      // No team - return only own projects
      const ownProjects = await db.execute(sql`
        SELECT 
          ia.id as "assignmentId",
          ia.project_id as "projectId",
          ia.project_type as "projectType",
          ia.status,
          ia.assigned_at as "assignedAt",
          ia.deadline,
          ${inspectorId} as "inspectorId",
          ${user.firstName} as "inspectorFirstName",
          ${user.lastName} as "inspectorLastName",
          true as "isOwnProject"
        FROM inspector_assignments ia
        WHERE ia.inspector_id = ${inspectorId}
          AND ia.status = 'assigned'
      `);
      
      return res.json({ projects: ownProjects.rows || [], hasTeam: false });
    }
    
    // Get all team members' projects (including own)
    const teamProjects = await db.execute(sql`
      SELECT 
        ia.id as "assignmentId",
        ia.project_id as "projectId",
        ia.project_type as "projectType",
        ia.status,
        ia.assigned_at as "assignedAt",
        ia.deadline,
        ca.id as "inspectorId",
        ca.first_name as "inspectorFirstName",
        ca.last_name as "inspectorLastName",
        (ia.inspector_id = ${inspectorId}::uuid) as "isOwnProject"
      FROM inspector_assignments ia
      INNER JOIN inspector_manager_assignments ima ON ia.inspector_id = ima.inspector_id
      INNER JOIN certification_accounts ca ON ia.inspector_id = ca.id
      WHERE ima.manager_id = ${managerAssignment.managerId}
        AND ima.is_active = true
        AND ia.status = 'assigned'
      ORDER BY ia.assigned_at DESC
    `);
    
    // Enrich with project details
    const enrichedProjects = await Promise.all((teamProjects.rows || []).map(async (proj: any) => {
      let projectDetails = null;
      
      if (proj.projectType === 'carbon_farming') {
        const [cf] = await db
          .select({
            displayName: carbonFarmingProjects.projectName,
            projectId: carbonFarmingProjects.projectId,
            projectRegion: carbonFarmingProjects.projectRegion,
            companyId: carbonFarmingProjects.companyId,
          })
          .from(carbonFarmingProjects)
          .where(eq(carbonFarmingProjects.id, proj.projectId));
        projectDetails = cf;
      } else {
        const [re] = await db
          .select({
            displayName: renewableEnergyProjects.projectName,
            projectId: renewableEnergyProjects.projectId,
            projectRegion: renewableEnergyProjects.siteProvince,
            companyId: renewableEnergyProjects.companyId,
          })
          .from(renewableEnergyProjects)
          .where(eq(renewableEnergyProjects.id, proj.projectId));
        projectDetails = re;
      }
      
      // Get company name
      let companyName = null;
      if (projectDetails?.companyId) {
        const [company] = await db
          .select({ companyName: companies.companyName })
          .from(companies)
          .where(eq(companies.id, projectDetails.companyId));
        companyName = company?.companyName;
      }
      
      return {
        ...proj,
        displayName: projectDetails?.displayName || 'Unknown Project',
        projectCode: projectDetails?.projectId || proj.projectId,
        region: formatRegionDisplay(projectDetails?.projectRegion || null),
        companyName,
      };
    }));
    
    res.json({ projects: enrichedProjects, hasTeam: true });
  } catch (error) {
    console.error("Error fetching team projects:", error);
    res.status(500).json({ message: "Failed to fetch team projects" });
  }
});

// ==========================================
// CERTIFICATION AUDIT DASHBOARD ENDPOINT
// Accessible by:
// - Certification staff (full access)
// - Project owners / team members (read-only access)
// ==========================================

router.get("/audit/:projectId", async (req, res) => {
  try {
    const { projectId } = req.params;
    let projectType = req.query.type as string || 'carbon_farming';
    const user = (req as any).session?.user;
    
    if (!user) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    
    // Auto-detect project type if not found with the specified type
    if (projectType === 'carbon_farming') {
      const [cfProject] = await db.select({ id: carbonFarmingProjects.id }).from(carbonFarmingProjects).where(eq(carbonFarmingProjects.id, projectId));
      if (!cfProject) {
        // Try renewable energy
        const [reProject] = await db.select({ id: renewableEnergyProjects.id }).from(renewableEnergyProjects).where(eq(renewableEnergyProjects.id, projectId));
        if (reProject) {
          projectType = 'renewable_energy';
          console.log(`🔄 AUDIT: Auto-corrected project type to renewable_energy for ${projectId}`);
        }
      }
    } else if (projectType === 'renewable_energy') {
      const [reProject] = await db.select({ id: renewableEnergyProjects.id }).from(renewableEnergyProjects).where(eq(renewableEnergyProjects.id, projectId));
      if (!reProject) {
        // Try carbon farming
        const [cfProject] = await db.select({ id: carbonFarmingProjects.id }).from(carbonFarmingProjects).where(eq(carbonFarmingProjects.id, projectId));
        if (cfProject) {
          projectType = 'carbon_farming';
          console.log(`🔄 AUDIT: Auto-corrected project type to carbon_farming for ${projectId}`);
        }
      }
    }
    
    console.log(`🔍 AUDIT REQUEST: projectId=${projectId}, type=${projectType}, user=${user?.email}, role=${user?.role}`);
    
    // Check access rights
    const certificationRoles = ['certification_inspector', 'certification_officer', 'certification_team', 'certification_manager', 'certification_director', 'admin'];
    const isCertificationStaff = certificationRoles.includes(user.role);
    let isProjectOwner = false;
    let readOnly = !isCertificationStaff;
    
    // If not certification staff, check if user is project owner/team member
    if (!isCertificationStaff) {
      // Check if user has access to this project through their company or team role
      if (projectType === 'carbon_farming') {
        const [project] = await db
          .select({ companyId: carbonFarmingProjects.companyId })
          .from(carbonFarmingProjects)
          .where(eq(carbonFarmingProjects.id, projectId));
        
        if (project?.companyId) {
          // Check if user's company matches or if user is team member managing this company
          const [company] = await db
            .select({ createdBy: companies.createdBy })
            .from(companies)
            .where(eq(companies.id, project.companyId));
          
          if (company?.createdBy === user.id || user.companyId === project.companyId) {
            isProjectOwner = true;
          }
          // Team members with 'team' role have access to all companies they manage
          if (user.role === 'team' || user.role === 'team_manager') {
            isProjectOwner = true;
          }
        }
      } else {
        const [project] = await db
          .select({ companyId: renewableEnergyProjects.companyId })
          .from(renewableEnergyProjects)
          .where(eq(renewableEnergyProjects.id, projectId));
        
        if (project?.companyId) {
          const [company] = await db
            .select({ createdBy: companies.createdBy })
            .from(companies)
            .where(eq(companies.id, project.companyId));
          
          if (company?.createdBy === user.id || user.companyId === project.companyId) {
            isProjectOwner = true;
          }
          if (user.role === 'team' || user.role === 'team_manager') {
            isProjectOwner = true;
          }
        }
      }
      
      if (!isProjectOwner) {
        return res.status(403).json({ message: "Access denied. You don't have permission to view this project." });
      }
    }
    
    // Get project details based on type
    let projectData: any = null;
    let companyData: any = null;
    let parcelsData: any[] = [];
    let calculationsData: any = null;
    
    if (projectType === 'carbon_farming') {
      // ✅ OPTIMIZED: Parallel queries for better performance
      const [projectResult, projectPhotos, importRows] = await Promise.all([
        db.select().from(carbonFarmingProjects).where(eq(carbonFarmingProjects.id, projectId)),
        db.select().from(projectDocuments).where(
          and(
            eq(projectDocuments.carbonFarmingProjectId, projectId),
            eq(projectDocuments.documentType, 'photo_documentation'),
            eq(projectDocuments.isDeleted, false)
          )
        ).orderBy(projectDocuments.createdAt),
        db.select().from(carbonFarmingImportRows).where(eq(carbonFarmingImportRows.projectId, projectId))
      ]);
      
      const project = projectResult[0];
      
      if (project) {
        // Fetch company in parallel if we have companyId
        let company = null;
        if (project.companyId) {
          const [companyResult] = await db.select().from(companies).where(eq(companies.id, project.companyId));
          company = companyResult;
        }
        
        projectData = {
          id: project.id,
          projectCode: project.projectId,
          projectType: 'carbon_farming',
          status: project.status || 'active',
          createdAt: project.createdAt,
          displayName: project.projectName || project.projectId,
          latitude: project.projectLatitude ? parseFloat(project.projectLatitude.toString()) : null,
          longitude: project.projectLongitude ? parseFloat(project.projectLongitude.toString()) : null,
          region: project.projectRegion || null,
          province: project.projectProvince || null,
          location: project.projectLocation || null,
          farmingMethod: project.farmingMethod || 'conventional',
          projectDurationYears: project.projectDurationYears || 9,
          photos: projectPhotos.map(p => ({
            id: p.id,
            fileName: p.fileName,
            filePath: p.filePath,
            description: p.description,
          })),
        };
        
        if (company) {
          companyData = {
            id: company.id,
            name: company.companyName,
            vatNumber: company.partitaIva,
            address: `${company.street || ''} ${company.streetNumber || ''}, ${company.city || ''} ${company.postalCode || ''}`,
            region: project.projectRegion || company.province || null,
            province: project.projectProvince || company.province || null,
            representativeName: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim(),
            representativeEmail: company.representativeEmail,
            phone: company.companyPhone || company.representativePhoneNumber || null,
          };
        }
        
        // Build parcels data
        parcelsData = importRows.map(row => ({
          id: row.id,
          parcelNumber: `${row.normalizedFoglio || row.originalFoglio || 'N/A'} / ${row.normalizedParticella || row.originalParticella || 'N/A'}`,
          cropType: row.normalizedCropType || row.originalQualita || 'Unknown',
          surfaceHa: parseFloat(row.surfaceHa?.toString() || '0'),
          co2Absorption: parseFloat(row.annualCO2Absorption?.toString() || '0'),
          plantCount: row.plantCount,
          municipality: row.normalizedComune || row.originalComune,
        }));
        
        // Build crop breakdown from import rows
        const cropBreakdown: Record<string, { 
          count: number; 
          totalSurface: number; 
          usableSurface: number; 
          totalCO2: number;
          totalPlants: number;
          isPerPlant: boolean;
          baseRate: number;
        }> = {};
        
        // EUFD2025-001 Crop Rates (t CO₂/ha/year)
        const cropRates: Record<string, { rate: number; perPlant: boolean }> = {
          'bosco': { rate: 12, perPlant: false },
          'vigneto': { rate: 15, perPlant: false },
          'oliveto': { rate: 0.02, perPlant: true },
          'frutteto': { rate: 20, perPlant: false },
          'seminativo': { rate: 7.5, perPlant: false },
          'prato': { rate: 5, perPlant: false },
          'pascolo': { rate: 4, perPlant: false },
          'nocciolo': { rate: 58.8, perPlant: false },
          'cacao': { rate: 0.02, perPlant: true },
          'pomodori': { rate: 20, perPlant: false },
          'origano': { rate: 20, perPlant: false },
          'lupinella': { rate: 10, perPlant: false },
          'colture di copertura': { rate: 15, perPlant: false },
          'ortive a pieno campo': { rate: 20, perPlant: false },
        };
        
        importRows.forEach(row => {
          const cropType = (row.normalizedCropType || row.originalQualita || 'other').toLowerCase();
          const surface = parseFloat(row.surfaceHa?.toString() || '0');
          const co2 = parseFloat(row.annualCO2Absorption?.toString() || '0');
          const plantCount = row.plantCount || 0;
          
          if (!cropBreakdown[cropType]) {
            const rateInfo = cropRates[cropType] || { rate: 10, perPlant: false };
            cropBreakdown[cropType] = {
              count: 0,
              totalSurface: 0,
              usableSurface: 0,
              totalCO2: 0,
              totalPlants: 0,
              isPerPlant: rateInfo.perPlant,
              baseRate: rateInfo.rate,
            };
          }
          cropBreakdown[cropType].count++;
          cropBreakdown[cropType].totalSurface += surface;
          cropBreakdown[cropType].usableSurface += surface * 0.95;
          cropBreakdown[cropType].totalCO2 += co2;
          cropBreakdown[cropType].totalPlants += plantCount;
        });
        
        // Calculate totals from project data
        const totalCO2 = parseFloat(project.totalCO2Absorption?.toString() || '0');
        const totalSurface = parseFloat(project.totalSurfaceHa?.toString() || '0');
        const grossCO2 = totalCO2;
        const safetyDeduction = grossCO2 * 0.02;
        const afterSafety = grossCO2 - safetyDeduction;
        const guaranteeDeduction = afterSafety * 0.05;
        const netCO2 = afterSafety - guaranteeDeduction;
        
        calculationsData = {
          totalSurfaceHa: totalSurface,
          totalCO2Absorption: totalCO2,
          grossCO2: grossCO2,
          safetyDeduction: safetyDeduction,
          guaranteeDeduction: guaranteeDeduction,
          safetyFactor: 0.02,
          fondoGaranzia: 0.05,
          netCO2: netCO2,
          cropBreakdown: cropBreakdown,
          parcelCount: importRows.length,
          nineYearTotal: netCO2 * 9,
          carbonCredits: Math.round(netCO2 * 10) / 10,
        };
      }
    } else {
      // ✅ OPTIMIZED: Get Renewable Energy project
      const [projectResult] = await db
        .select()
        .from(renewableEnergyProjects)
        .where(eq(renewableEnergyProjects.id, projectId));
      
      const project = projectResult;
      
      if (project) {
        // Fetch company in parallel if available
        let company = null;
        if (project.companyId) {
          const [companyResult] = await db.select().from(companies).where(eq(companies.id, project.companyId));
          company = companyResult;
        }
        
        projectData = {
          id: project.id,
          projectCode: project.projectId,
          projectType: 'renewable_energy',
          status: project.status || 'active',
          createdAt: project.createdAt,
          displayName: project.projectName || project.projectId,
          // Renewable Energy specific fields
          plantType: project.plantType,
          plantPowerKw: project.plantPowerKw,
          projectDurationYears: project.projectDurationYears,
          gridConnectionDate: project.gridConnectionDate,
          siteLocation: project.siteLocation,
          siteProvince: project.siteProvince,
          siteRegion: project.siteRegion,
          siteLatitude: project.siteLatitude,
          siteLongitude: project.siteLongitude,
        };
        
        if (company) {
          companyData = {
            id: company.id,
            name: company.companyName,
            vatNumber: company.partitaIva,
            address: `${company.street || ''} ${company.streetNumber || ''}, ${company.city || ''} ${company.postalCode || ''}`,
            region: company.province || project.siteProvince,
            representativeName: `${company.representativeFirstName || ''} ${company.representativeLastName || ''}`.trim(),
            representativeEmail: company.representativeEmail,
            phone: company.companyPhone || company.representativePhoneNumber || null,
          };
        }
        
        // Calculate totals from project data - RE projects use plantPowerKw for CO2 calculation
        const plantPower = project.plantPowerKw || 0;
        const projectDuration = project.projectDurationYears || 1;
        const plantType = project.plantType || 'fotovoltaico';
        
        // EUFD2025-001 Table D.1 - Annex D (Page 26) - Official certified kWh/kW/year values
        const kWhPerKwFactors: Record<string, number> = {
          'fotovoltaico': 1500,      // Photovoltaic
          'eolico': 2200,            // Wind
          'biomassa': 7000,          // Biomass
          'idroelettrico': 8000,     // Hydroelectric
          'geotermico': 7500,        // Geothermal
        };
        
        const kWhPerKw = kWhPerKwFactors[plantType] || 1500;
        const annualProductionKwh = plantPower * kWhPerKw;
        const totalProductionKwh = annualProductionKwh * projectDuration;
        const grossCO2 = (totalProductionKwh * 0.53) / 1000; // Convert kg to tonnes
        const netCO2 = grossCO2 * 0.93; // After 2% safety + 5% guarantee fund
        
        calculationsData = {
          totalSurfaceHa: 0,
          totalCO2Absorption: grossCO2,
          safetyFactor: 0.02,
          fondoGaranzia: 0.05,
          netCO2: netCO2,
          // EUFD2025-001 Formula values for frontend display
          kWhPerKw: kWhPerKw,
          annualProductionKwh: annualProductionKwh,
          totalProductionKwh: totalProductionKwh,
          grossCO2: grossCO2,
        };
      }
    }
    
    if (!projectData) {
      return res.status(404).json({ message: "Project not found" });
    }
    
    // Response structure
    const auditData = {
      project: projectData,
      company: companyData || {
        id: null,
        name: 'N/A',
        vatNumber: 'N/A',
        address: 'N/A',
        region: 'N/A',
        representativeName: 'N/A',
        representativeEmail: 'N/A',
        phone: 'N/A',
      },
      parcels: parcelsData,
      calculations: calculationsData || {
        totalSurfaceHa: 0,
        totalCO2Absorption: 0,
        safetyFactor: 0.02,
        fondoGaranzia: 0.05,
        netCO2: 0,
      },
      documents: [], // Will be populated from document storage
      certificationStatus: {
        status: 'not_started',
        lastUpdated: new Date().toISOString(),
        inspector: user?.email || 'Unknown',
      },
      // Access control flags
      readOnly: readOnly,
      isCertificationStaff: isCertificationStaff,
    };
    
    console.log(`✅ AUDIT DATA: Returning data for project ${projectData.projectCode}, readOnly=${readOnly}`);
    res.json(auditData);
  } catch (error) {
    console.error("Error fetching audit data:", error);
    res.status(500).json({ message: "Failed to fetch audit data" });
  }
});

// ==========================================
// PAYMENT RECEIPT UPLOAD
// ==========================================

// Configure multer for payment receipt uploads (PDF/Image files)
const receiptUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept PDF and image files
    const allowedMimeTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp'
    ];
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and image files are allowed for receipts'));
    }
  },
});

// Upload payment receipt for a project assignment
router.post(
  "/audit/:projectType/:projectId/receipt",
  receiptUpload.single('receipt'),
  async (req, res) => {
    try {
      const user = (req as any).session?.user;
      if (!user) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const { projectType, projectId } = req.params;
      const file = req.file;

      if (!file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // Validate project type
      if (!['carbon_farming', 'renewable_energy'].includes(projectType)) {
        return res.status(400).json({ message: "Invalid project type" });
      }

      console.log(`📤 RECEIPT UPLOAD: ${file.originalname} for ${projectType}/${projectId} by ${user.email}`);

      // Upload file to object storage
      const objectStorage = new ObjectStorageService();
      const contentType = file.mimetype || 'application/octet-stream';
      const subFolder = `certification-receipts/${projectType}/${projectId}`;
      
      // Use the new uploadFile method that handles bucket/key parsing correctly
      const storageKey = await objectStorage.uploadFile(
        file.buffer, 
        file.originalname, 
        contentType, 
        subFolder
      );
      
      console.log(`✅ RECEIPT UPLOADED: ${storageKey}`);

      // Store receipt on the project table (not assignment, as assignment may not exist yet)
      const uploadedBy = user.email || user.digitalFingerprintId || 'unknown';
      const uploadedAt = new Date();
      
      if (projectType === 'carbon_farming') {
        await db
          .update(carbonFarmingProjects)
          .set({
            receiptUploaded: true,
            receiptFileName: file.originalname,
            receiptStorageKey: storageKey,
            receiptUploadedAt: uploadedAt,
            receiptUploadedBy: uploadedBy,
            updatedAt: uploadedAt,
          })
          .where(eq(carbonFarmingProjects.id, projectId));
      } else {
        await db
          .update(renewableEnergyProjects)
          .set({
            receiptUploaded: true,
            receiptFileName: file.originalname,
            receiptStorageKey: storageKey,
            receiptUploadedAt: uploadedAt,
            receiptUploadedBy: uploadedBy,
            updatedAt: uploadedAt,
          })
          .where(eq(renewableEnergyProjects.id, projectId));
      }
      
      console.log(`✅ RECEIPT SAVED to ${projectType} project ${projectId}`);

      res.json({
        success: true,
        message: "Receipt uploaded successfully",
        receipt: {
          fileName: file.originalname,
          storageKey: storageKey,
          uploadedAt: uploadedAt.toISOString(),
          uploadedBy: uploadedBy,
        },
      });
    } catch (error) {
      console.error("Error uploading receipt:", error);
      res.status(500).json({ message: "Failed to upload receipt" });
    }
  }
);

// Get payment receipt info for a project
router.get("/audit/:projectType/:projectId/receipt", async (req, res) => {
  try {
    const user = (req as any).session?.user;
    if (!user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const { projectType, projectId } = req.params;

    let project: any = null;
    
    if (projectType === 'carbon_farming') {
      const result = await db
        .select({
          receiptUploaded: carbonFarmingProjects.receiptUploaded,
          receiptFileName: carbonFarmingProjects.receiptFileName,
          receiptStorageKey: carbonFarmingProjects.receiptStorageKey,
          receiptUploadedAt: carbonFarmingProjects.receiptUploadedAt,
          receiptUploadedBy: carbonFarmingProjects.receiptUploadedBy,
        })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.id, projectId))
        .limit(1);
      project = result[0];
    } else {
      const result = await db
        .select({
          receiptUploaded: renewableEnergyProjects.receiptUploaded,
          receiptFileName: renewableEnergyProjects.receiptFileName,
          receiptStorageKey: renewableEnergyProjects.receiptStorageKey,
          receiptUploadedAt: renewableEnergyProjects.receiptUploadedAt,
          receiptUploadedBy: renewableEnergyProjects.receiptUploadedBy,
        })
        .from(renewableEnergyProjects)
        .where(eq(renewableEnergyProjects.id, projectId))
        .limit(1);
      project = result[0];
    }

    if (!project || !project.receiptStorageKey) {
      return res.json({ hasReceipt: false });
    }

    res.json({
      hasReceipt: true,
      receipt: {
        fileName: project.receiptFileName,
        uploadedAt: project.receiptUploadedAt,
        uploadedBy: project.receiptUploadedBy,
      },
    });
  } catch (error) {
    console.error("Error fetching receipt info:", error);
    res.status(500).json({ message: "Failed to fetch receipt info" });
  }
});

// Download payment receipt
router.get("/audit/:projectType/:projectId/receipt/download", async (req, res) => {
  try {
    const user = (req as any).session?.user;
    if (!user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const { projectType, projectId } = req.params;

    let project: any = null;
    
    if (projectType === 'carbon_farming') {
      const result = await db
        .select({
          receiptStorageKey: carbonFarmingProjects.receiptStorageKey,
          receiptFileName: carbonFarmingProjects.receiptFileName,
        })
        .from(carbonFarmingProjects)
        .where(eq(carbonFarmingProjects.id, projectId))
        .limit(1);
      project = result[0];
    } else {
      const result = await db
        .select({
          receiptStorageKey: renewableEnergyProjects.receiptStorageKey,
          receiptFileName: renewableEnergyProjects.receiptFileName,
        })
        .from(renewableEnergyProjects)
        .where(eq(renewableEnergyProjects.id, projectId))
        .limit(1);
      project = result[0];
    }

    if (!project || !project.receiptStorageKey) {
      return res.status(404).json({ message: "Receipt not found" });
    }

    const objectStorage = new ObjectStorageService();
    const buffer = await objectStorage.downloadFile(project.receiptStorageKey);
    if (!buffer) {
      return res.status(404).json({ message: "Receipt file not found in storage" });
    }

    // Determine content type from filename
    const fileName = project.receiptFileName || 'receipt';
    let contentType = 'application/octet-stream';
    if (fileName.toLowerCase().endsWith('.pdf')) {
      contentType = 'application/pdf';
    } else if (fileName.toLowerCase().match(/\.(jpg|jpeg)$/)) {
      contentType = 'image/jpeg';
    } else if (fileName.toLowerCase().endsWith('.png')) {
      contentType = 'image/png';
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.send(buffer);
  } catch (error) {
    console.error("Error downloading receipt:", error);
    res.status(500).json({ message: "Failed to download receipt" });
  }
});

// ============================================
// CERTIFICATION MESSAGES - Simple team messaging
// ============================================

// Helper function to verify messaging authorization
// Now allows ALL certification accounts to message each other (company-wide messaging)
async function canMessagePartner(userId: string, userRole: string, partnerId: string): Promise<boolean> {
  // Prevent messaging yourself
  if (userId === partnerId) {
    return false;
  }
  
  // Any certification account can message any other certification account
  const [partner] = await db
    .select({ id: certificationAccounts.id })
    .from(certificationAccounts)
    .where(eq(certificationAccounts.id, partnerId));
  
  return !!partner;
}

// GET - Get all certification contacts for messaging (grouped by team/all)
router.get("/messages/contacts", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    const user = (req as any).session?.user;
    const userId = user.id;
    const userRole = user.role;
    
    // Get all certification accounts except current user
    const allContacts = await db
      .select({
        id: certificationAccounts.id,
        firstName: certificationAccounts.firstName,
        lastName: certificationAccounts.lastName,
        email: certificationAccounts.email,
        role: certificationAccounts.role,
        profileImageUrl: certificationAccounts.profileImageUrl,
      })
      .from(certificationAccounts)
      .where(sql`${certificationAccounts.id} != ${userId}`)
      .orderBy(certificationAccounts.firstName, certificationAccounts.lastName);
    
    // Get team members based on role
    let teamMemberIds: string[] = [];
    
    if (userRole === 'certification_inspector') {
      // Inspector's team = their manager
      const assignments = await db
        .select({ managerId: inspectorManagerAssignments.managerId })
        .from(inspectorManagerAssignments)
        .where(and(
          eq(inspectorManagerAssignments.inspectorId, userId),
          eq(inspectorManagerAssignments.isActive, true)
        ));
      teamMemberIds = assignments.map(a => a.managerId);
    } else if (userRole === 'certification_manager') {
      // Manager's team = their assigned inspectors
      const assignments = await db
        .select({ inspectorId: inspectorManagerAssignments.inspectorId })
        .from(inspectorManagerAssignments)
        .where(and(
          eq(inspectorManagerAssignments.managerId, userId),
          eq(inspectorManagerAssignments.isActive, true)
        ));
      teamMemberIds = assignments.map(a => a.inspectorId);
    } else if (userRole === 'certification_director') {
      // Director's team = all managers
      const managers = await db
        .select({ id: certificationAccounts.id })
        .from(certificationAccounts)
        .where(eq(certificationAccounts.role, 'certification_manager'));
      teamMemberIds = managers.map(m => m.id);
    }
    
    // Split contacts into team and all
    const teamContacts = allContacts.filter(c => teamMemberIds.includes(c.id));
    const allOtherContacts = allContacts.filter(c => !teamMemberIds.includes(c.id));
    
    res.json({
      team: teamContacts,
      all: allOtherContacts,
    });
  } catch (error) {
    console.error("Error fetching contacts:", error);
    res.status(500).json({ message: "Failed to fetch contacts" });
  }
});

// GET - Get all conversations with last message preview
router.get("/messages/conversations", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    const user = (req as any).session?.user;
    const userId = user.id;
    
    // Get all unique conversation partners
    const conversations = await db.execute(sql`
      WITH conversation_partners AS (
        SELECT DISTINCT 
          CASE 
            WHEN sender_id = ${userId} THEN recipient_id 
            ELSE sender_id 
          END as partner_id
        FROM certification_messages
        WHERE sender_id = ${userId} OR recipient_id = ${userId}
      ),
      last_messages AS (
        SELECT DISTINCT ON (partner_id)
          cp.partner_id,
          cm.id as message_id,
          cm.body as last_message,
          cm.created_at,
          cm.sender_id,
          cm.read_at
        FROM conversation_partners cp
        JOIN certification_messages cm ON 
          (cm.sender_id = ${userId} AND cm.recipient_id = cp.partner_id) OR
          (cm.sender_id = cp.partner_id AND cm.recipient_id = ${userId})
        ORDER BY cp.partner_id, cm.created_at DESC
      )
      SELECT 
        lm.partner_id,
        lm.last_message,
        lm.created_at,
        lm.sender_id,
        lm.read_at,
        ca.first_name,
        ca.last_name,
        ca.email,
        ca.role,
        ca.profile_image_url,
        (SELECT COUNT(*)::int FROM certification_messages 
         WHERE sender_id = lm.partner_id 
         AND recipient_id = ${userId} 
         AND read_at IS NULL) as unread_count
      FROM last_messages lm
      JOIN certification_accounts ca ON ca.id = lm.partner_id
      ORDER BY lm.created_at DESC
    `);
    
    res.json(conversations.rows || []);
  } catch (error) {
    console.error("Error fetching conversations:", error);
    res.status(500).json({ message: "Failed to fetch conversations" });
  }
});

// GET - Get message thread between current user and a partner
router.get("/messages/thread/:partnerId", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    const { partnerId } = req.params;
    const user = (req as any).session?.user;
    const userId = user.id;
    
    // Authorization check - verify user can access this thread
    const canAccess = await canMessagePartner(userId, user.role, partnerId);
    if (!canAccess) {
      return res.status(403).json({ message: "You are not authorized to access this conversation" });
    }
    
    // Fetch messages between the two users (both directions)
    const messages = await db
      .select({
        id: certificationMessages.id,
        senderId: certificationMessages.senderId,
        recipientId: certificationMessages.recipientId,
        body: certificationMessages.body,
        readAt: certificationMessages.readAt,
        createdAt: certificationMessages.createdAt,
      })
      .from(certificationMessages)
      .where(
        sql`(${certificationMessages.senderId} = ${userId} AND ${certificationMessages.recipientId} = ${partnerId})
         OR (${certificationMessages.senderId} = ${partnerId} AND ${certificationMessages.recipientId} = ${userId})`
      )
      .orderBy(certificationMessages.createdAt);
    
    // Get sender info for display
    const messagesWithSender = await Promise.all(
      messages.map(async (msg) => {
        const [sender] = await db
          .select({
            firstName: certificationAccounts.firstName,
            lastName: certificationAccounts.lastName,
            profileImageUrl: certificationAccounts.profileImageUrl,
          })
          .from(certificationAccounts)
          .where(eq(certificationAccounts.id, msg.senderId));
        
        return {
          ...msg,
          senderName: sender ? `${sender.firstName} ${sender.lastName}` : 'Unknown',
          senderProfileImage: sender?.profileImageUrl || null,
          isOwn: msg.senderId === userId,
        };
      })
    );
    
    res.json(messagesWithSender);
  } catch (error) {
    console.error("Error fetching message thread:", error);
    res.status(500).json({ message: "Failed to fetch messages" });
  }
});

// POST - Send a new message
router.post("/messages", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    const user = (req as any).session?.user;
    const { recipientId, body } = req.body;
    
    if (!recipientId || !body?.trim()) {
      return res.status(400).json({ message: "recipientId and body are required" });
    }
    
    // Authorization check - verify user can message this recipient
    const canMessage = await canMessagePartner(user.id, user.role, recipientId);
    if (!canMessage) {
      return res.status(403).json({ message: "You are not authorized to message this person" });
    }
    
    // Insert the message
    const [newMessage] = await db
      .insert(certificationMessages)
      .values({
        senderId: user.id,
        recipientId,
        body: body.trim(),
      })
      .returning();
    
    res.status(201).json(newMessage);
  } catch (error) {
    console.error("Error sending message:", error);
    res.status(500).json({ message: "Failed to send message" });
  }
});

// PATCH - Mark messages as read
router.patch("/messages/mark-read/:partnerId", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    const { partnerId } = req.params;
    const user = (req as any).session?.user;
    
    // Authorization check - verify user can access this thread
    const canAccess = await canMessagePartner(user.id, user.role, partnerId);
    if (!canAccess) {
      return res.status(403).json({ message: "You are not authorized to access this conversation" });
    }
    
    // Mark all unread messages from partner to current user as read
    await db
      .update(certificationMessages)
      .set({ readAt: new Date() })
      .where(and(
        eq(certificationMessages.senderId, partnerId),
        eq(certificationMessages.recipientId, user.id),
        sql`${certificationMessages.readAt} IS NULL`
      ));
    
    res.json({ success: true });
  } catch (error) {
    console.error("Error marking messages as read:", error);
    res.status(500).json({ message: "Failed to mark messages as read" });
  }
});

// GET - Get unread message count
router.get("/messages/unread-count", requireCertificationRole(['certification_director', 'certification_manager', 'certification_inspector']), async (req, res) => {
  try {
    const user = (req as any).session?.user;
    
    const result = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(certificationMessages)
      .where(and(
        eq(certificationMessages.recipientId, user.id),
        sql`${certificationMessages.readAt} IS NULL`
      ));
    
    res.json({ unreadCount: result[0]?.count || 0 });
  } catch (error) {
    console.error("Error fetching unread count:", error);
    res.status(500).json({ message: "Failed to fetch unread count" });
  }
});

export default router;
