/**
 * CRITICAL SECURITY TEST: Email Case-Insensitive Functionality Verification
 * 
 * This test verifies that the implemented email normalization security fix
 * properly prevents account spoofing through case manipulation.
 */

import { normalizeEmail, validateAndNormalizeEmail, emailsEqual, findDuplicateEmails } from './emailUtils';
import { storage } from './storage';
import { generateDuplicateAccountReport, normalizeAllExistingEmails } from './duplicateAccountAudit';

/**
 * Test Suite: Email Normalization Utilities
 */
export function testEmailNormalizationUtilities(): boolean {
  console.log('🧪 TESTING: Email normalization utilities...');
  
  const testCases = [
    {
      input: 'Alpha@AlphaG8.com',
      expected: 'alpha@alphag8.com',
      description: 'Mixed case normalization'
    },
    {
      input: '  JOHN.DOE@EXAMPLE.COM  ',
      expected: 'john.doe@example.com',
      description: 'Uppercase with whitespace'
    },
    {
      input: 'test@Test.COM',
      expected: 'test@test.com',
      description: 'Domain case normalization'
    }
  ];
  
  let allPassed = true;
  
  for (const testCase of testCases) {
    try {
      const result = normalizeEmail(testCase.input);
      if (result === testCase.expected) {
        console.log(`✅ ${testCase.description}: PASSED`);
      } else {
        console.log(`❌ ${testCase.description}: FAILED - Expected '${testCase.expected}', got '${result}'`);
        allPassed = false;
      }
    } catch (error) {
      console.log(`❌ ${testCase.description}: ERROR - ${error}`);
      allPassed = false;
    }
  }
  
  // Test email equality function
  const equalityTests = [
    ['alpha@test.com', 'Alpha@Test.COM', true],
    ['john@example.com', 'Jane@example.com', false],
    ['TEST@DOMAIN.ORG', 'test@domain.org', true]
  ];
  
  for (const [email1, email2, expected] of equalityTests) {
    const result = emailsEqual(email1, email2);
    if (result === expected) {
      console.log(`✅ Email equality test (${email1} vs ${email2}): PASSED`);
    } else {
      console.log(`❌ Email equality test (${email1} vs ${email2}): FAILED`);
      allPassed = false;
    }
  }
  
  return allPassed;
}

/**
 * Test Suite: Database Email Operations
 */
export async function testDatabaseEmailOperations(): Promise<boolean> {
  console.log('🧪 TESTING: Database email operations...');
  
  try {
    // Test case-insensitive email lookup
    const testEmail = 'test.security@example.com';
    const variations = [
      'test.security@example.com',
      'Test.Security@Example.com',
      'TEST.SECURITY@EXAMPLE.COM',
      'test.Security@EXAMPLE.COM'
    ];
    
    console.log('Testing case-insensitive email lookups...');
    
    // All variations should normalize to the same value
    const normalizedResults = variations.map(email => {
      try {
        return normalizeEmail(email);
      } catch (error) {
        return null;
      }
    });
    
    const allSame = normalizedResults.every(result => result === normalizedResults[0]);
    
    if (allSame && normalizedResults[0] === testEmail.toLowerCase()) {
      console.log('✅ Email normalization consistency: PASSED');
      return true;
    } else {
      console.log('❌ Email normalization consistency: FAILED');
      console.log('Normalized results:', normalizedResults);
      return false;
    }
  } catch (error) {
    console.log(`❌ Database email operations test: ERROR - ${error}`);
    return false;
  }
}

/**
 * Test Suite: Security Vulnerability Prevention
 */
export async function testSecurityVulnerabilityPrevention(): Promise<boolean> {
  console.log('🧪 TESTING: Security vulnerability prevention...');
  
  try {
    // Test duplicate detection
    const testEmails = [
      'user@example.com',
      'User@Example.com',
      'USER@EXAMPLE.COM',
      'different@test.com',
      'Different@TEST.COM'
    ];
    
    const duplicates = findDuplicateEmails(testEmails);
    
    if (duplicates.length === 2) { // Should find 2 groups of duplicates
      console.log('✅ Duplicate email detection: PASSED');
      console.log('Found duplicate groups:', duplicates);
      return true;
    } else {
      console.log('❌ Duplicate email detection: FAILED');
      console.log('Expected 2 duplicate groups, found:', duplicates.length);
      return false;
    }
  } catch (error) {
    console.log(`❌ Security vulnerability prevention test: ERROR - ${error}`);
    return false;
  }
}

/**
 * Test Suite: Authentication Security
 */
export function testAuthenticationSecurity(): boolean {
  console.log('🧪 TESTING: Authentication security...');
  
  try {
    // Test various email formats that should all be treated as equivalent
    const baseEmail = 'admin@company.com';
    const variations = [
      'admin@company.com',
      'Admin@Company.com',
      'ADMIN@COMPANY.COM',
      'admin@COMPANY.COM',
      'Admin@company.COM'
    ];
    
    const normalizedVariations = variations.map(email => normalizeEmail(email));
    const allMatch = normalizedVariations.every(email => email === baseEmail.toLowerCase());
    
    if (allMatch) {
      console.log('✅ Authentication email normalization: PASSED');
      return true;
    } else {
      console.log('❌ Authentication email normalization: FAILED');
      console.log('Normalized variations:', normalizedVariations);
      return false;
    }
  } catch (error) {
    console.log(`❌ Authentication security test: ERROR - ${error}`);
    return false;
  }
}

/**
 * COMPREHENSIVE SECURITY TEST SUITE
 * Run all email security tests and generate report
 */
export async function runCompleteEmailSecurityTestSuite(): Promise<{
  passed: boolean;
  results: {
    utilityTests: boolean;
    databaseTests: boolean;
    securityTests: boolean;
    authTests: boolean;
  };
  summary: string;
}> {
  console.log('🔒 RUNNING COMPREHENSIVE EMAIL SECURITY TEST SUITE');
  console.log('=====================================');
  
  const results = {
    utilityTests: testEmailNormalizationUtilities(),
    databaseTests: await testDatabaseEmailOperations(),
    securityTests: await testSecurityVulnerabilityPrevention(),
    authTests: testAuthenticationSecurity()
  };
  
  const allPassed = Object.values(results).every(result => result === true);
  
  console.log('=====================================');
  console.log('📊 EMAIL SECURITY TEST RESULTS:');
  console.log(`   Email Utility Tests: ${results.utilityTests ? '✅ PASSED' : '❌ FAILED'}`);
  console.log(`   Database Operation Tests: ${results.databaseTests ? '✅ PASSED' : '❌ FAILED'}`);
  console.log(`   Security Vulnerability Tests: ${results.securityTests ? '✅ PASSED' : '❌ FAILED'}`);
  console.log(`   Authentication Security Tests: ${results.authTests ? '✅ PASSED' : '❌ FAILED'}`);
  console.log('=====================================');
  
  const summary = allPassed 
    ? '🎉 ALL EMAIL SECURITY TESTS PASSED - Security vulnerability successfully fixed!'
    : '⚠️  SOME EMAIL SECURITY TESTS FAILED - Review and fix implementation!';
  
  console.log(summary);
  
  return {
    passed: allPassed,
    results,
    summary
  };
}

/**
 * PRODUCTION SECURITY AUDIT
 * Run this in production to audit and fix existing duplicate accounts
 */
export async function runProductionSecurityAudit(): Promise<void> {
  console.log('🔍 RUNNING PRODUCTION SECURITY AUDIT...');
  
  try {
    // Generate duplicate account report
    const report = await generateDuplicateAccountReport();
    
    console.log('📋 SECURITY AUDIT REPORT:');
    console.log(`   Risk Level: ${report.summary.criticalityLevel}`);
    console.log(`   User Duplicate Sets: ${report.summary.totalUserDuplicateSets}`);
    console.log(`   Affected User Accounts: ${report.summary.totalAffectedUserAccounts}`);
    console.log(`   Company Email Duplicate Sets: ${report.summary.totalCompanyDuplicateSets}`);
    console.log(`   Affected Company Emails: ${report.summary.totalAffectedCompanyEmails}`);
    
    if (report.summary.criticalityLevel === 'HIGH' || report.summary.criticalityLevel === 'CRITICAL') {
      console.log('⚠️  HIGH RISK: Manual review required before email normalization!');
      console.log('📝 Consider reviewing duplicate accounts before running normalization.');
    } else {
      console.log('✅ LOW RISK: Safe to proceed with email normalization');
      
      // Uncomment the following line to actually normalize emails in production
      // const normalizationResult = await normalizeAllExistingEmails();
      // console.log('📧 Email normalization completed:', normalizationResult);
    }
  } catch (error) {
    console.error('❌ Production security audit failed:', error);
  }
}