/**
 * CRITICAL SECURITY AUDIT: Duplicate Email Account Detection and Resolution
 * 
 * This script identifies and safely handles existing duplicate accounts
 * that may exist due to case-insensitive email vulnerabilities.
 */

import { db } from './db';
import { users, companies } from '@shared/schema';
import { sql } from 'drizzle-orm';
import { normalizeEmail, findDuplicateEmails } from './emailUtils';

export interface DuplicateAccount {
  normalizedEmail: string;
  accounts: {
    id: string;
    email: string;
    role: string;
    isActive: boolean;
    createdAt: Date;
    companyId?: string;
  }[];
}

export interface DuplicateCompany {
  normalizedEmail: string;
  companies: {
    id: string;
    email: string;
    emailType: 'representativeEmail' | 'companyEmail' | 'pec';
    isActive: boolean;
    createdAt: Date;
  }[];
}

/**
 * SECURITY AUDIT: Find all duplicate user accounts by email (case-insensitive)
 */
export async function findDuplicateUserAccounts(): Promise<DuplicateAccount[]> {
  console.log('🔍 SECURITY AUDIT: Scanning for duplicate user accounts...');
  
  // Get all users with their email addresses
  const allUsers = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
      companyId: users.companyId
    })
    .from(users)
    .where(sql`${users.email} IS NOT NULL AND ${users.email} != ''`);

  // Group by normalized email
  const emailGroups = new Map<string, typeof allUsers>();
  
  for (const user of allUsers) {
    try {
      const normalized = normalizeEmail(user.email);
      if (!emailGroups.has(normalized)) {
        emailGroups.set(normalized, []);
      }
      emailGroups.get(normalized)!.push(user);
    } catch (error) {
      console.warn(`⚠️  Invalid email found: ${user.email} (User ID: ${user.id})`);
    }
  }

  // Find groups with more than one account
  const duplicates: DuplicateAccount[] = [];
  for (const [normalizedEmail, accounts] of emailGroups) {
    if (accounts.length > 1) {
      duplicates.push({
        normalizedEmail,
        accounts: accounts.map(account => ({
          id: account.id,
          email: account.email,
          role: account.role,
          isActive: account.isActive,
          createdAt: account.createdAt!,
          companyId: account.companyId || undefined
        }))
      });
    }
  }

  console.log(`🚨 Found ${duplicates.length} sets of duplicate user accounts`);
  return duplicates;
}

/**
 * SECURITY AUDIT: Find all duplicate company emails (case-insensitive)
 */
export async function findDuplicateCompanyEmails(): Promise<DuplicateCompany[]> {
  console.log('🔍 SECURITY AUDIT: Scanning for duplicate company emails...');
  
  // Get all companies with their email addresses
  const allCompanies = await db
    .select({
      id: companies.id,
      representativeEmail: companies.representativeEmail,
      companyEmail: companies.companyEmail,
      pec: companies.pec,
      isActive: companies.isActive,
      createdAt: companies.createdAt
    })
    .from(companies);

  // Collect all emails with their types
  const allEmails: Array<{
    id: string;
    email: string;
    emailType: 'representativeEmail' | 'companyEmail' | 'pec';
    isActive: boolean;
    createdAt: Date;
  }> = [];

  for (const company of allCompanies) {
    if (company.representativeEmail) {
      allEmails.push({
        id: company.id,
        email: company.representativeEmail,
        emailType: 'representativeEmail',
        isActive: company.isActive,
        createdAt: company.createdAt!
      });
    }
    if (company.companyEmail) {
      allEmails.push({
        id: company.id,
        email: company.companyEmail,
        emailType: 'companyEmail',
        isActive: company.isActive,
        createdAt: company.createdAt!
      });
    }
    if (company.pec) {
      allEmails.push({
        id: company.id,
        email: company.pec,
        emailType: 'pec',
        isActive: company.isActive,
        createdAt: company.createdAt!
      });
    }
  }

  // Group by normalized email
  const emailGroups = new Map<string, typeof allEmails>();
  
  for (const emailEntry of allEmails) {
    try {
      const normalized = normalizeEmail(emailEntry.email);
      if (!emailGroups.has(normalized)) {
        emailGroups.set(normalized, []);
      }
      emailGroups.get(normalized)!.push(emailEntry);
    } catch (error) {
      console.warn(`⚠️  Invalid company email found: ${emailEntry.email} (Company ID: ${emailEntry.id})`);
    }
  }

  // Find groups with more than one company using the same email
  const duplicates: DuplicateCompany[] = [];
  for (const [normalizedEmail, emailEntries] of emailGroups) {
    if (emailEntries.length > 1) {
      duplicates.push({
        normalizedEmail,
        companies: emailEntries
      });
    }
  }

  console.log(`🚨 Found ${duplicates.length} sets of duplicate company emails`);
  return duplicates;
}

/**
 * SECURITY AUDIT: Generate comprehensive duplicate account report
 */
export async function generateDuplicateAccountReport(): Promise<{
  userDuplicates: DuplicateAccount[];
  companyDuplicates: DuplicateCompany[];
  summary: {
    totalUserDuplicateSets: number;
    totalAffectedUserAccounts: number;
    totalCompanyDuplicateSets: number;
    totalAffectedCompanyEmails: number;
    criticalityLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  };
}> {
  console.log('📊 SECURITY AUDIT: Generating comprehensive duplicate account report...');
  
  const userDuplicates = await findDuplicateUserAccounts();
  const companyDuplicates = await findDuplicateCompanyEmails();
  
  const totalAffectedUserAccounts = userDuplicates.reduce((sum, dup) => sum + dup.accounts.length, 0);
  const totalAffectedCompanyEmails = companyDuplicates.reduce((sum, dup) => sum + dup.companies.length, 0);
  
  // Determine criticality level
  let criticalityLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'LOW';
  if (totalAffectedUserAccounts > 10 || totalAffectedCompanyEmails > 10) {
    criticalityLevel = 'CRITICAL';
  } else if (totalAffectedUserAccounts > 5 || totalAffectedCompanyEmails > 5) {
    criticalityLevel = 'HIGH';
  } else if (totalAffectedUserAccounts > 0 || totalAffectedCompanyEmails > 0) {
    criticalityLevel = 'MEDIUM';
  }
  
  const summary = {
    totalUserDuplicateSets: userDuplicates.length,
    totalAffectedUserAccounts,
    totalCompanyDuplicateSets: companyDuplicates.length,
    totalAffectedCompanyEmails,
    criticalityLevel
  };
  
  console.log('📋 DUPLICATE ACCOUNT AUDIT SUMMARY:');
  console.log(`   User Duplicate Sets: ${summary.totalUserDuplicateSets}`);
  console.log(`   Affected User Accounts: ${summary.totalAffectedUserAccounts}`);
  console.log(`   Company Email Duplicate Sets: ${summary.totalCompanyDuplicateSets}`);
  console.log(`   Affected Company Emails: ${summary.totalAffectedCompanyEmails}`);
  console.log(`   Security Risk Level: ${summary.criticalityLevel}`);
  
  return {
    userDuplicates,
    companyDuplicates,
    summary
  };
}

/**
 * CRITICAL SECURITY FIX: Normalize all existing email addresses in database
 * This should be run as a one-time migration after implementing the email normalization fix
 */
export async function normalizeAllExistingEmails(): Promise<{
  usersUpdated: number;
  companiesUpdated: number;
  errors: string[];
}> {
  console.log('🔧 CRITICAL SECURITY FIX: Normalizing all existing email addresses...');
  
  const errors: string[] = [];
  let usersUpdated = 0;
  let companiesUpdated = 0;
  
  try {
    // Update all user emails to normalized format
    const allUsers = await db.select({ id: users.id, email: users.email }).from(users);
    
    for (const user of allUsers) {
      if (user.email) {
        try {
          const normalized = normalizeEmail(user.email);
          if (normalized !== user.email) {
            await db.update(users)
              .set({ email: normalized })
              .where(sql`${users.id} = ${user.id}`);
            usersUpdated++;
            console.log(`✅ Normalized user email: ${user.email} → ${normalized}`);
          }
        } catch (error) {
          errors.push(`User ${user.id}: ${error}`);
        }
      }
    }
    
    // Update all company emails to normalized format
    const allCompanies = await db.select({
      id: companies.id,
      representativeEmail: companies.representativeEmail,
      companyEmail: companies.companyEmail,
      pec: companies.pec
    }).from(companies);
    
    for (const company of allCompanies) {
      const updates: any = {};
      let hasUpdates = false;
      
      if (company.representativeEmail) {
        try {
          const normalized = normalizeEmail(company.representativeEmail);
          if (normalized !== company.representativeEmail) {
            updates.representativeEmail = normalized;
            hasUpdates = true;
          }
        } catch (error) {
          errors.push(`Company ${company.id} representative email: ${error}`);
        }
      }
      
      if (company.companyEmail) {
        try {
          const normalized = normalizeEmail(company.companyEmail);
          if (normalized !== company.companyEmail) {
            updates.companyEmail = normalized;
            hasUpdates = true;
          }
        } catch (error) {
          errors.push(`Company ${company.id} company email: ${error}`);
        }
      }
      
      if (company.pec) {
        try {
          const normalized = normalizeEmail(company.pec);
          if (normalized !== company.pec) {
            updates.pec = normalized;
            hasUpdates = true;
          }
        } catch (error) {
          errors.push(`Company ${company.id} PEC: ${error}`);
        }
      }
      
      if (hasUpdates) {
        await db.update(companies)
          .set(updates)
          .where(sql`${companies.id} = ${company.id}`);
        companiesUpdated++;
        console.log(`✅ Normalized company emails for: ${company.id}`);
      }
    }
    
  } catch (error) {
    errors.push(`Database operation failed: ${error}`);
  }
  
  console.log(`🎯 EMAIL NORMALIZATION COMPLETE:`);
  console.log(`   Users updated: ${usersUpdated}`);
  console.log(`   Companies updated: ${companiesUpdated}`);
  console.log(`   Errors: ${errors.length}`);
  
  return { usersUpdated, companiesUpdated, errors };
}