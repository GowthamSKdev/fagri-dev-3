/**
 * Role Normalization Utilities
 * 
 * Handles inconsistencies between database roles, frontend types, and backend logic
 * to ensure unified role-based access control across the FAGRI DIGITAL ecosystem.
 */

/**
 * Normalizes role names to ensure consistency across the application
 * 
 * Maps database role values to standardized role names used in business logic:
 * - 'employee' (DB) → 'team' (Code logic)  
 * - 'owner' (Frontend) → 'company_owner' (Backend)
 * - All other roles pass through unchanged
 * 
 * @param dbRole - Raw role value from database or frontend
 * @returns Normalized role name for consistent business logic
 */
export function normalizeRole(dbRole: string): string {
  const roleMap: Record<string, string> = {
    // Database → Code mapping
    'employee': 'team',        // DB employee = Code team member
    
    // Frontend → Backend mapping  
    'owner': 'company_owner',  // Frontend owner = Backend company_owner
    
    // Standard roles (pass through unchanged)
    'team': 'team',
    'admin': 'admin', 
    'company_owner': 'company_owner',
    'certification': 'certification',
    'project': 'project'
  };
  
  return roleMap[dbRole] || dbRole; // Fallback to original if not mapped
}

/**
 * Validates if a normalized role is supported by the system
 * 
 * @param role - Normalized role to validate
 * @returns True if role is supported, false otherwise
 */
export function isValidRole(role: string): boolean {
  const validRoles = ['admin', 'team', 'certification', 'project', 'company_owner'];
  return validRoles.includes(role);
}

/**
 * Gets the display name for a role in the current language
 * 
 * @param role - Normalized role name
 * @param language - Language code ('it' | 'en')
 * @returns Human-readable role name
 */
export function getRoleDisplayName(role: string, language: 'it' | 'en' = 'it'): string {
  const roleNames: Record<string, Record<string, string>> = {
    'admin': {
      'it': 'Amministratore',
      'en': 'Administrator'
    },
    'team': {
      'it': 'Team Manager / Dipendente',
      'en': 'Team Manager / Employee'
    },
    'certification': {
      'it': 'Certificazione',
      'en': 'Certification'
    },
    'project': {
      'it': 'Gestione Progetti',
      'en': 'Project Management'
    },
    'company_owner': {
      'it': 'Proprietario Azienda',
      'en': 'Company Owner'
    }
  };
  
  return roleNames[role]?.[language] || role;
}