/**
 * ULTRA-SAFE UUID v7 Helper with Feature Flag
 * 
 * This helper allows gradual migration to UUIDv7 WITHOUT touching existing data
 * - Feature flag controlled
 * - Fallback to v4 if anything fails  
 * - Full backward compatibility
 */

import { v4 as uuidv4, v7 as uuidv7 } from 'uuid';

// SAFETY FEATURE FLAG - Default OFF for safety
const USE_UUIDV7 = process.env.ENABLE_UUIDV7 === 'true';

/**
 * Generate a new UUID - either v7 (if enabled) or v4 (safe default)
 * This function NEVER fails - always returns a valid UUID
 */
export function generateSafeUUID(): string {
  try {
    if (USE_UUIDV7) {
      // Try to generate v7
      const newId = uuidv7();
      
      // Verify it's actually v7 (position 14 should be '7')
      if (newId[14] === '7') {
        console.log(`✅ Generated UUIDv7: ${newId.substring(0, 8)}...`);
        return newId;
      }
      
      // If not valid v7, fall back to v4
      console.warn('⚠️ UUIDv7 generation failed validation, falling back to v4');
    }
  } catch (error) {
    // If ANYTHING goes wrong, silently fall back to v4
    console.error('⚠️ UUIDv7 generation error, using v4:', error);
  }
  
  // Safe fallback - always works
  return uuidv4();
}

/**
 * Check if a UUID is version 7
 * Useful for monitoring migration progress
 */
export function isUUIDv7(uuid: string): boolean {
  try {
    // UUID v7 has version bits '0111' at position 12-15 (hex char at position 14)
    return uuid[14] === '7';
  } catch {
    return false;
  }
}

/**
 * Get UUID version for logging/monitoring
 */
export function getUUIDVersion(uuid: string): string {
  try {
    const version = uuid[14];
    switch(version) {
      case '4': return 'v4 (random)';
      case '7': return 'v7 (time-ordered)';
      default: return `unknown (${version})`;
    }
  } catch {
    return 'invalid';
  }
}

// Log current configuration on startup
console.log(`🔧 UUID Configuration: ${USE_UUIDV7 ? 'UUIDv7 ENABLED (new mode)' : 'UUIDv4 (safe default)'}`);