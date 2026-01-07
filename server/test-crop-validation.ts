/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║                                                                           ║
 * ║           COMPREHENSIVE CROP VALIDATION TEST SUITE                       ║
 * ║                                                                           ║
 * ║  Tests the intelligent validation layer to ensure no regressions         ║
 * ║  CRITICAL: Tests especially tree crops (per-plant calculations = €€€)    ║
 * ║                                                                           ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 */

import { resolveCrop } from './cropResolver.js';

interface TestCase {
  input: string;
  category: string;
  expectedEufdCode: string;
  description: string;
  critical?: boolean; // High-value crops (trees, etc.)
}

const TEST_CASES: TestCase[] = [
  // ============================================================================
  // CATEGORY 1: CEREALI (Häufigste Crops - oft als Frumento fehlerkannt)
  // ============================================================================
  {
    input: 'frumento',
    category: 'CEREALI',
    expectedEufdCode: 'frumento',
    description: 'Standard wheat - should stay wheat',
  },
  {
    input: 'grano',
    category: 'CEREALI',
    expectedEufdCode: 'frumento',
    description: 'Wheat synonym - should recognize as frumento',
  },
  {
    input: 'mais',
    category: 'CEREALI',
    expectedEufdCode: 'mais',
    description: 'Corn - should stay mais',
  },
  {
    input: 'mais_irriguo',
    category: 'CEREALI',
    expectedEufdCode: 'mais',
    description: 'Irrigated corn - should strip suffix → mais',
  },
  {
    input: 'orzo',
    category: 'CEREALI',
    expectedEufdCode: 'orzo',
    description: 'Barley - should stay orzo',
  },
  {
    input: 'riso',
    category: 'CEREALI',
    expectedEufdCode: 'riso',
    description: 'Rice - should stay riso',
  },
  {
    input: 'avena',
    category: 'CEREALI',
    expectedEufdCode: 'avena',
    description: 'Oats - should stay avena',
  },
  {
    input: 'seminativo',
    category: 'CEREALI',
    expectedEufdCode: 'frumento',
    description: 'Generic arable land - default to frumento (OK)',
  },
  
  // ============================================================================
  // CATEGORY 2: OLIVETO (CRITICAL - Per Tree Calculation!)
  // ============================================================================
  {
    input: 'oliveto',
    category: 'OLIVETO',
    expectedEufdCode: 'oliveto',
    description: 'Standard olive grove',
    critical: true,
  },
  {
    input: 'oliveto_biologico',
    category: 'OLIVETO',
    expectedEufdCode: 'oliveto',
    description: 'Organic olive grove - should strip suffix → oliveto',
    critical: true,
  },
  {
    input: 'oliveto_intensivo',
    category: 'OLIVETO',
    expectedEufdCode: 'oliveto',
    description: 'Intensive olive grove - should strip suffix → oliveto',
    critical: true,
  },
  {
    input: 'oliveto_tradizionale',
    category: 'OLIVETO',
    expectedEufdCode: 'oliveto',
    description: 'Traditional olive grove - should strip suffix → oliveto',
    critical: true,
  },
  {
    input: 'oliveto_convenzionale',
    category: 'OLIVETO',
    expectedEufdCode: 'oliveto',
    description: 'Conventional olive grove - should strip suffix → oliveto',
    critical: true,
  },
  {
    input: 'oliveto_da_olio',
    category: 'OLIVETO',
    expectedEufdCode: 'oliveto',
    description: 'Oil olive grove - should strip suffix → oliveto',
    critical: true,
  },
  {
    input: 'olivo',
    category: 'OLIVETO',
    expectedEufdCode: 'oliveto',
    description: 'Olive tree synonym - should recognize as oliveto',
    critical: true,
  },
  
  // ============================================================================
  // CATEGORY 3: VIGNETO (CRITICAL - Per Plant Calculation!)
  // ============================================================================
  {
    input: 'vigneto',
    category: 'VIGNETO',
    expectedEufdCode: 'vigneto',
    description: 'Standard vineyard',
    critical: true,
  },
  {
    input: 'vigneto_biologico',
    category: 'VIGNETO',
    expectedEufdCode: 'vigneto',
    description: 'Organic vineyard - should strip suffix → vigneto',
    critical: true,
  },
  {
    input: 'vigneto_intensivo',
    category: 'VIGNETO',
    expectedEufdCode: 'vigneto',
    description: 'Intensive vineyard - should strip suffix → vigneto',
    critical: true,
  },
  {
    input: 'vigneto_da_vino',
    category: 'VIGNETO',
    expectedEufdCode: 'vigneto',
    description: 'Wine vineyard - should strip suffix → vigneto',
    critical: true,
  },
  {
    input: 'vigneto_da_tavola',
    category: 'VIGNETO',
    expectedEufdCode: 'vigneto',
    description: 'Table grape vineyard - should strip suffix → vigneto',
    critical: true,
  },
  {
    input: 'vite',
    category: 'VIGNETO',
    expectedEufdCode: 'vigneto',
    description: 'Vine synonym - should recognize as vigneto',
    critical: true,
  },
  
  // ============================================================================
  // CATEGORY 4: FRUTTETI (CRITICAL - Per Tree Calculation!)
  // ============================================================================
  {
    input: 'meleto',
    category: 'FRUTTETI',
    expectedEufdCode: 'melo',
    description: 'Apple orchard - EUFD uses "melo" not "meleto"',
    critical: true,
  },
  {
    input: 'meleto_biologico',
    category: 'FRUTTETI',
    expectedEufdCode: 'melo',
    description: 'Organic apple orchard - should map to melo',
    critical: true,
  },
  {
    input: 'meleto_intensivo',
    category: 'FRUTTETI',
    expectedEufdCode: 'melo',
    description: 'Intensive apple orchard - should map to melo',
    critical: true,
  },
  {
    input: 'pereto',
    category: 'FRUTTETI',
    expectedEufdCode: 'pero',
    description: 'Pear orchard - EUFD uses "pero" not "pereto"',
    critical: true,
  },
  {
    input: 'pescheto',
    category: 'FRUTTETI',
    expectedEufdCode: 'pesco',
    description: 'Peach orchard - EUFD uses "pesco" not "pescheto"',
    critical: true,
  },
  {
    input: 'ciliegeto',
    category: 'FRUTTETI',
    expectedEufdCode: 'ciliegio',
    description: 'Cherry orchard - EUFD uses "ciliegio" not "ciliegeto"',
    critical: true,
  },
  {
    input: 'albicoccheto',
    category: 'FRUTTETI',
    expectedEufdCode: 'albicocco',
    description: 'Apricot orchard - EUFD uses "albicocco" not "albicoccheto"',
    critical: true,
  },
  
  // ============================================================================
  // CATEGORY 5: AGRUMI (CRITICAL - Per Tree Calculation!)
  // ============================================================================
  {
    input: 'aranceto',
    category: 'AGRUMI',
    expectedEufdCode: 'arancio',
    description: 'Orange grove - EUFD uses "arancio" not "aranceto"',
    critical: true,
  },
  {
    input: 'aranceto_biologico',
    category: 'AGRUMI',
    expectedEufdCode: 'arancio',
    description: 'Organic orange grove - should map to arancio',
    critical: true,
  },
  {
    input: 'limoneto',
    category: 'AGRUMI',
    expectedEufdCode: 'arancio',
    description: 'Lemon grove - mapped to citrus (arancio)',
    critical: true,
  },
  {
    input: 'mandarineto',
    category: 'AGRUMI',
    expectedEufdCode: 'arancio',
    description: 'Mandarin grove - mapped to citrus (arancio)',
    critical: true,
  },
  {
    input: 'clementineto',
    category: 'AGRUMI',
    expectedEufdCode: 'arancio',
    description: 'Clementine grove - mapped to citrus (arancio)',
    critical: true,
  },
  
  // ============================================================================
  // CATEGORY 6: FRUTTA SECCA (CRITICAL - Per Tree Calculation!)
  // ============================================================================
  {
    input: 'noccioleto',
    category: 'FRUTTA_SECCA',
    expectedEufdCode: 'nocciolo',
    description: 'Hazelnut grove - EUFD uses "nocciolo"',
    critical: true,
  },
  {
    input: 'noccioleto_biologico',
    category: 'FRUTTA_SECCA',
    expectedEufdCode: 'nocciolo',
    description: 'Organic hazelnut grove - should map to nocciolo',
    critical: true,
  },
  {
    input: 'mandorleto',
    category: 'FRUTTA_SECCA',
    expectedEufdCode: 'mandorlo',
    description: 'Almond grove - EUFD uses "mandorlo"',
    critical: true,
  },
  {
    input: 'noceto',
    category: 'FRUTTA_SECCA',
    expectedEufdCode: 'noce',
    description: 'Walnut grove - EUFD uses "noce"',
    critical: true,
  },
  {
    input: 'castagneto',
    category: 'FRUTTA_SECCA',
    expectedEufdCode: 'castagno',
    description: 'Chestnut grove - EUFD uses "castagno"',
    critical: true,
  },
  {
    input: 'pistacchieto',
    category: 'FRUTTA_SECCA',
    expectedEufdCode: 'pistacchio',
    description: 'Pistachio grove - EUFD uses "pistacchio"',
    critical: true,
  },
  
  // ============================================================================
  // CATEGORY 7: FORAGGERE (Common crops)
  // ============================================================================
  {
    input: 'prato',
    category: 'FORAGGERE',
    expectedEufdCode: 'prato',
    description: 'Meadow/grassland',
  },
  {
    input: 'prato_biologico',
    category: 'FORAGGERE',
    expectedEufdCode: 'prato',
    description: 'Organic meadow - should strip suffix → prato',
  },
  {
    input: 'erba_medica',
    category: 'FORAGGERE',
    expectedEufdCode: 'erba_medica',
    description: 'Alfalfa',
  },
  {
    input: 'trifoglio',
    category: 'FORAGGERE',
    expectedEufdCode: 'trifoglio',
    description: 'Clover',
  },
  
  // ============================================================================
  // CATEGORY 8: OLEAGINOSE (Oil crops)
  // ============================================================================
  {
    input: 'girasole',
    category: 'OLEAGINOSE',
    expectedEufdCode: 'girasole',
    description: 'Sunflower',
  },
  {
    input: 'colza',
    category: 'OLEAGINOSE',
    expectedEufdCode: 'colza',
    description: 'Rapeseed',
  },
  {
    input: 'soia',
    category: 'OLEAGINOSE',
    expectedEufdCode: 'soia',
    description: 'Soybean',
  },
  
  // ============================================================================
  // CATEGORY 9: PROBLEMATIC CASES (Previously fell into FRUMENTO trap)
  // ============================================================================
  {
    input: 'oliveto_super_intensivo_biologico',
    category: 'PROBLEMATIC',
    expectedEufdCode: 'oliveto',
    description: 'Complex suffix - should still find oliveto base',
    critical: true,
  },
  {
    input: 'vigneto_convenzionale_irriguo',
    category: 'PROBLEMATIC',
    expectedEufdCode: 'vigneto',
    description: 'Multiple suffixes - should still find vigneto base',
    critical: true,
  },
  {
    input: 'aranceto_industriale',
    category: 'PROBLEMATIC',
    expectedEufdCode: 'arancio',
    description: 'Industrial orange grove - should map to arancio',
    critical: true,
  },
  {
    input: 'mais_ornamentale',
    category: 'PROBLEMATIC',
    expectedEufdCode: 'mais',
    description: 'Ornamental corn - should recognize as mais',
  },
];

// ============================================================================
// TEST EXECUTION
// ============================================================================

console.log('\n╔═══════════════════════════════════════════════════════════════════════════╗');
console.log('║                                                                           ║');
console.log('║              COMPREHENSIVE CROP VALIDATION TEST SUITE                    ║');
console.log('║                                                                           ║');
console.log('╚═══════════════════════════════════════════════════════════════════════════╝\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
let criticalTests = 0;
let criticalPassed = 0;
let criticalFailed = 0;

const failedCases: Array<{ test: TestCase; result: string; detail: string }> = [];

for (const testCase of TEST_CASES) {
  totalTests++;
  if (testCase.critical) criticalTests++;
  
  const result = resolveCrop(testCase.input);
  const passed = result.eufdCode === testCase.expectedEufdCode;
  
  if (passed) {
    passedTests++;
    if (testCase.critical) criticalPassed++;
    console.log(`✅ [${testCase.category}] ${testCase.input} → ${result.eufdCode}`);
    console.log(`   ${testCase.description}`);
    console.log(`   Confidence: ${(result.confidence * 100).toFixed(0)}% | Strategy: ${result.strategy}`);
    if (result.detail) {
      console.log(`   Detail: ${result.detail}`);
    }
  } else {
    failedTests++;
    if (testCase.critical) criticalFailed++;
    console.log(`❌ [${testCase.category}] ${testCase.input}`);
    console.log(`   EXPECTED: ${testCase.expectedEufdCode}`);
    console.log(`   GOT: ${result.eufdCode}`);
    console.log(`   ${testCase.description}`);
    console.log(`   Confidence: ${(result.confidence * 100).toFixed(0)}% | Strategy: ${result.strategy}`);
    if (result.detail) {
      console.log(`   Detail: ${result.detail}`);
    }
    
    failedCases.push({
      test: testCase,
      result: result.eufdCode,
      detail: result.detail || 'No detail',
    });
  }
  console.log('');
}

// ============================================================================
// SUMMARY REPORT
// ============================================================================

console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
console.log('║                           TEST SUMMARY                                    ║');
console.log('╚═══════════════════════════════════════════════════════════════════════════╝\n');

console.log(`Total Tests: ${totalTests}`);
console.log(`✅ Passed: ${passedTests} (${((passedTests / totalTests) * 100).toFixed(1)}%)`);
console.log(`❌ Failed: ${failedTests} (${((failedTests / totalTests) * 100).toFixed(1)}%)`);
console.log('');
console.log(`🔴 CRITICAL TESTS (Tree crops - high value):`);
console.log(`   Total: ${criticalTests}`);
console.log(`   ✅ Passed: ${criticalPassed} (${((criticalPassed / criticalTests) * 100).toFixed(1)}%)`);
console.log(`   ❌ Failed: ${criticalFailed} (${((criticalFailed / criticalTests) * 100).toFixed(1)}%)`);
console.log('');

if (failedCases.length > 0) {
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                         FAILED TEST DETAILS                               ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝\n');
  
  for (const failed of failedCases) {
    console.log(`❌ ${failed.test.input}`);
    console.log(`   Category: ${failed.test.category}${failed.test.critical ? ' 🔴 CRITICAL' : ''}`);
    console.log(`   Expected: ${failed.test.expectedEufdCode}`);
    console.log(`   Got: ${failed.result}`);
    console.log(`   Detail: ${failed.detail}`);
    console.log(`   Description: ${failed.test.description}`);
    console.log('');
  }
}

// ============================================================================
// VERDICT
// ============================================================================

console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
console.log('║                           FINAL VERDICT                                   ║');
console.log('╚═══════════════════════════════════════════════════════════════════════════╝\n');

if (failedTests === 0) {
  console.log('🎉 ALL TESTS PASSED! System is safe for production.');
  console.log('✅ No regressions detected.');
  console.log('✅ Intelligent validation working correctly.');
  console.log('✅ Tree crops (high-value) validated successfully.');
} else if (criticalFailed === 0 && failedTests <= 3) {
  console.log('⚠️  MINOR ISSUES: Some tests failed, but no critical (tree) crops affected.');
  console.log('✅ Tree crops (high-value) validated successfully.');
  console.log('⚠️  Review failed cases above - may be acceptable.');
} else if (criticalFailed > 0) {
  console.log('🚨 CRITICAL FAILURES DETECTED!');
  console.log(`❌ ${criticalFailed} tree crop tests failed - HIGH FINANCIAL RISK!`);
  console.log('❌ DO NOT DEPLOY until these are fixed!');
  process.exit(1);
} else {
  console.log('⚠️  MULTIPLE FAILURES DETECTED!');
  console.log(`❌ ${failedTests} tests failed - needs investigation.`);
  console.log('⚠️  Review before deployment.');
}

console.log('');
