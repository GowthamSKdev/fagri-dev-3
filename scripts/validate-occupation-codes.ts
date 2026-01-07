/**
 * Validation Script: EUFD Code Validation
 * Systematically validates all 307 AGEA occupation codes against EUFD-2025-001 catalog
 */

import { EUFD_CROP_BY_KEY } from '../shared/EUFD-FINAL-NOV-2025';
import { OCCUPATION_CODES } from '../shared/mappings/occupationCodes';

interface ValidationResult {
  code: string;
  description: string;
  currentEufdCode: string;
  isValid: boolean;
  error?: string;
  suggestion?: string;
}

function validateOccupationCodes(): void {
  console.log('🔍 STARTING EUFD VALIDATION OF 307 OCCUPATION CODES...\n');
  
  const results: ValidationResult[] = [];
  let validCount = 0;
  let invalidCount = 0;
  let excludedCount = 0;

  // Get all valid EUFD keys
  const validEufdKeys = new Set(EUFD_CROP_BY_KEY.keys());
  console.log(`✅ Loaded ${validEufdKeys.size} valid EUFD keys from catalog\n`);

  // Validate each occupation code
  for (const [code, mapping] of Object.entries(OCCUPATION_CODES)) {
    // Skip excluded codes (they have exclusionReason)
    if (mapping.exclusionReason) {
      excludedCount++;
      continue;
    }

    const eufdCode = mapping.eufdCode;
    
    if (!eufdCode) {
      invalidCount++;
      results.push({
        code,
        description: mapping.description,
        currentEufdCode: 'MISSING',
        isValid: false,
        error: 'No eufdCode specified'
      });
      continue;
    }

    // Check if eufdCode exists in EUFD catalog
    const isValid = validEufdKeys.has(eufdCode);
    
    if (isValid) {
      validCount++;
    } else {
      invalidCount++;
      results.push({
        code,
        description: mapping.description,
        currentEufdCode: eufdCode,
        isValid: false,
        error: `eufdCode "${eufdCode}" does NOT exist in EUFD catalog`,
        suggestion: findSimilarEufdKey(eufdCode, validEufdKeys)
      });
    }
  }

  // Print results
  console.log('='
.repeat(80));
  console.log('VALIDATION SUMMARY');
  console.log('='.repeat(80));
  console.log(`✅ Valid codes: ${validCount}`);
  console.log(`❌ Invalid codes: ${invalidCount}`);
  console.log(`⏭️  Excluded codes: ${excludedCount}`);
  console.log(`📊 Total codes: ${Object.keys(OCCUPATION_CODES).length}\n`);

  if (results.length > 0) {
    console.log('='

.repeat(80));
    console.log('INVALID CODES REQUIRING CORRECTION');
    console.log('='.repeat(80));
    
    results.forEach((result, index) => {
      console.log(`\n${index + 1}. Code ${result.code}: ${result.description}`);
      console.log(`   Current eufdCode: "${result.currentEufdCode}"`);
      console.log(`   ❌ Error: ${result.error}`);
      if (result.suggestion) {
        console.log(`   💡 Suggestion: Use "${result.suggestion}" instead?`);
      }
    });
  } else {
    console.log('🎉 ALL CODES ARE VALID!\n');
  }
}

function findSimilarEufdKey(invalidKey: string, validKeys: Set<string>): string | undefined {
  // Simple similarity check - find keys that contain similar substrings
  const normalized = invalidKey.toLowerCase();
  
  for (const key of validKeys) {
    if (key.includes(normalized) || normalized.includes(key)) {
      return key;
    }
  }
  
  // Check for common patterns
  const patterns: Record<string, string> = {
    'fagioli': 'fagiolo',
    'cavoli': 'cavolo',
    'ceci': 'ceci',
    'soia': 'soia',
    'girasole': 'girasole',
    'carote': 'carota',
    'patate': 'patata',
    'olive': 'oliveto',
    'vite': 'vigneto'
  };
  
  return patterns[normalized];
}

// Run validation
validateOccupationCodes();
