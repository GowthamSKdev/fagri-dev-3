import { randomBytes } from 'crypto';

/**
 * Generates a Digital Fingerprint ID in the format: FAGRI-DF-{YYYY}-{MM}-{RANDOM_HASH_8}
 * Example: FAGRI-DF-2025-08-A7B9C2F1
 * 
 * This ID is:
 * - Visible to all users but pseudo-anonymous
 * - Trackable by admin to identify the actual user
 * - Used for document signing and activity tracking
 */
export function generateDigitalFingerprintId(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  
  // Generate 8 character hex string from 4 random bytes
  const randomHash = randomBytes(4).toString('hex').toUpperCase();
  
  return `FAGRI-DF-${year}-${month}-${randomHash}`;
}

/**
 * Generates a Representative Digital Fingerprint ID in the format: REP-DF-{YYYY}-{MM}-{RANDOM_HASH_8}
 * Example: REP-DF-2025-09-B3C8E2F7
 * 
 * This ID is for company representatives (unterschriftsberechtigte Personen):
 * - Used for contract signing authority
 * - Identifies company representative vs FAGRI employee
 * - Separate namespace from FAGRI employee fingerprints
 */
export function generateRepresentativeDigitalFingerprint(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  
  // Generate 8 character hex string from 4 random bytes
  const randomHash = randomBytes(4).toString('hex').toUpperCase();
  
  return `REP-DF-${year}-${month}-${randomHash}`;
}

/**
 * Validates if a Digital Fingerprint ID has the correct format
 */
export function isValidDigitalFingerprintId(id: string): boolean {
  const pattern = /^FAGRI-DF-\d{4}-\d{2}-[A-F0-9]{8}$/;
  return pattern.test(id);
}

/**
 * Validates if a Representative Digital Fingerprint ID has the correct format
 */
export function isValidRepresentativeDigitalFingerprint(id: string): boolean {
  const pattern = /^REP-DF-\d{4}-\d{2}-[A-F0-9]{8}$/;
  return pattern.test(id);
}