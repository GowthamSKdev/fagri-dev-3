/**
 * Email normalization utilities for consistent, case-insensitive email handling
 * CRITICAL SECURITY: Prevents account spoofing through case manipulation
 */

/**
 * Normalizes an email address to lowercase for consistent storage and lookup
 * SECURITY: Prevents duplicate accounts with same email in different cases
 * @param email - The email address to normalize
 * @returns Normalized email address (lowercase, trimmed)
 */
export function normalizeEmail(email: string): string {
  if (!email || typeof email !== 'string') {
    throw new Error('Invalid email provided for normalization');
  }
  
  return email.trim().toLowerCase();
}

/**
 * Validates and normalizes an email address
 * @param email - The email address to validate and normalize
 * @returns Normalized email if valid, throws error if invalid
 */
export function validateAndNormalizeEmail(email: string): string {
  if (!email || typeof email !== 'string') {
    throw new Error('Email is required');
  }
  
  const normalized = normalizeEmail(email);
  
  // Basic email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalized)) {
    throw new Error('Invalid email format');
  }
  
  return normalized;
}

/**
 * Compares two email addresses in a case-insensitive manner
 * @param email1 - First email address
 * @param email2 - Second email address
 * @returns True if emails are equivalent (case-insensitive)
 */
export function emailsEqual(email1: string, email2: string): boolean {
  try {
    return normalizeEmail(email1) === normalizeEmail(email2);
  } catch {
    return false;
  }
}

/**
 * SECURITY: Detects potential duplicate emails with different casing
 * Used for security audits and duplicate account detection
 * @param emails - Array of email addresses to check
 * @returns Array of groups containing duplicate emails
 */
export function findDuplicateEmails(emails: string[]): string[][] {
  const normalized = new Map<string, string[]>();
  
  emails.forEach(email => {
    try {
      const norm = normalizeEmail(email);
      if (!normalized.has(norm)) {
        normalized.set(norm, []);
      }
      normalized.get(norm)!.push(email);
    } catch {
      // Skip invalid emails
    }
  });
  
  return Array.from(normalized.values()).filter(group => group.length > 1);
}