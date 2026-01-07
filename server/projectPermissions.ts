/**
 * Project Access Control System
 * 
 * Provides centralized permission logic for the FAGRI DIGITAL CO2 ecosystem
 * supporting both Renewable Energy and Carbon Farming projects with role-based access.
 * 
 * IMPLEMENTATION PHASES:
 * - Phase 1: Admin permissions (CURRENT)
 * - Phase 2: Team/Employee permissions  
 * - Phase 3: Company Owner permissions
 * - Phase 4: Full integration across both project types
 */

import { normalizeRole, isValidRole } from './roleUtils';

/**
 * PHASE 1: ADMIN ACCESS CONTROL
 * 
 * Handles admin-level permissions for both project types:
 * - Renewable Energy Projects  
 * - Carbon Farming Projects
 * 
 * Admins have unrestricted access to all companies and projects.
 */

/**
 * Checks if user has admin-level access to any resource
 * 
 * @param userId - User identifier (for audit logging)
 * @param userRole - Raw user role from session/database
 * @returns Promise<boolean> - True if user has admin access
 */
export async function checkAdminAccess(userId: string, userRole: string): Promise<boolean> {
  const normalizedRole = normalizeRole(userRole);
  
  // Log access attempt for audit purposes
  if (normalizedRole === 'admin') {
    console.log(`🔐 ADMIN ACCESS: User ${userId} granted admin permissions`);
    return true;
  }
  
  console.log(`🚫 ACCESS DENIED: User ${userId} (role: ${normalizedRole}) lacks admin permissions`);
  return false;
}

/**
 * Determines the correct API route pattern based on user role and project type
 * 
 * ADMIN ROUTING PATTERNS:
 * - Renewable Energy: /api/projects/:projectId/generate-single-contract
 * - Carbon Farming: /api/carbon-farming-projects/:projectId/generate-single-contract
 * 
 * @param userRole - User role for route determination
 * @param projectType - 'renewable' | 'carbon' 
 * @param projectId - Project identifier
 * @param companyId - Company identifier (unused for admin routes)
 * @returns API route string
 */
export function getProjectApiRoute(
  userRole: string, 
  projectType: 'renewable' | 'carbon',
  projectId: string, 
  companyId?: string
): string {
  const normalizedRole = normalizeRole(userRole);
  
  if (normalizedRole === 'admin') {
    // Admin uses global project routes (direct access)
    if (projectType === 'renewable') {
      return `/api/projects/${projectId}/generate-single-contract`;
    } else {
      return `/api/carbon-farming-projects/${projectId}/generate-single-contract`;
    }
  }
  
  // TODO: Phase 2 - Team/Employee routes (company-scoped)
  // TODO: Phase 3 - Company Owner routes (single company)
  
  // Fallback for unimplemented roles
  throw new Error(`Route determination not yet implemented for role: ${normalizedRole}`);
}

/**
 * Validates project access permissions (Phase 1: Admin only)
 * 
 * @param userId - User identifier
 * @param userRole - User role
 * @param projectType - Project type ('renewable' | 'carbon')
 * @param projectId - Project identifier
 * @param companyId - Company identifier
 * @param action - Action being performed ('view' | 'edit' | 'contract')
 * @returns Promise<boolean> - True if access granted
 */
export async function validateProjectAccess(
  userId: string,
  userRole: string,
  projectType: 'renewable' | 'carbon',
  projectId: string,
  companyId: string,
  action: 'view' | 'edit' | 'contract' = 'view'
): Promise<boolean> {
  const normalizedRole = normalizeRole(userRole);
  
  // Phase 1: Admin access (unrestricted)
  if (normalizedRole === 'admin') {
    console.log(`✅ ADMIN: User ${userId} granted ${action} access to ${projectType} project ${projectId}`);
    return true;
  }
  
  // TODO: Phase 2 - Team access validation
  // TODO: Phase 3 - Company Owner access validation
  
  console.log(`❌ ACCESS: User ${userId} (${normalizedRole}) denied ${action} access to ${projectType} project ${projectId}`);
  return false;
}

/**
 * Type definitions for future phases
 */
export interface ProjectAccessContext {
  userId: string;
  userRole: string;
  projectType: 'renewable' | 'carbon';
  projectId: string;
  companyId: string;
  action: 'view' | 'edit' | 'contract' | 'admin';
}

/**
 * AUDIT LOGGING for all permission checks
 * 
 * @param context - Access context for comprehensive logging
 * @param granted - Whether access was granted
 */
export function logProjectAccess(context: ProjectAccessContext, granted: boolean): void {
  const timestamp = new Date().toISOString();
  const status = granted ? '✅ GRANTED' : '❌ DENIED';
  
  console.log(`[${timestamp}] ${status}: User ${context.userId} (${context.userRole}) -> ${context.action} on ${context.projectType}:${context.projectId} in company:${context.companyId}`);
}