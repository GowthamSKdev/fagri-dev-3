/**
 * Fix 16 False Excludes: Convert incorrectly excluded codes to INCLUDE
 * Based on Gemini's botanical analysis
 */

import { readFileSync, writeFileSync } from 'fs';

// The 16 codes that should be INCLUDE instead of EXCLUDE
const CORRECTIONS: Record<string, { eufdCode: string; family: string; specificity: 'SPECIFIC' | 'GENERIC' }> = {
  '132': { eufdCode: 'melone', family: 'melone', specificity: 'SPECIFIC' },
  '202': { eufdCode: 'mandarino', family: 'mandarino', specificity: 'SPECIFIC' },
  '203': { eufdCode: 'mandarino', family: 'mandarino', specificity: 'SPECIFIC' },
  '204': { eufdCode: 'limone', family: 'limone', specificity: 'SPECIFIC' },
  '205': { eufdCode: 'pompelmo', family: 'pompelmo', specificity: 'SPECIFIC' },
  '207': { eufdCode: 'mandarino', family: 'mandarino', specificity: 'SPECIFIC' },
  '224': { eufdCode: 'zucchine', family: 'zucchine', specificity: 'SPECIFIC' },
  '277': { eufdCode: 'piante_aromatiche', family: 'aromatiche', specificity: 'GENERIC' },
  '288': { eufdCode: 'piante_aromatiche', family: 'aromatiche', specificity: 'GENERIC' },
  '316': { eufdCode: 'piante_aromatiche', family: 'aromatiche', specificity: 'GENERIC' },
  '317': { eufdCode: 'piante_aromatiche', family: 'aromatiche', specificity: 'GENERIC' },
  '319': { eufdCode: 'piante_aromatiche', family: 'aromatiche', specificity: 'GENERIC' },
  '323': { eufdCode: 'melo', family: 'melo', specificity: 'GENERIC' },
  '341': { eufdCode: 'piante_aromatiche', family: 'aromatiche', specificity: 'GENERIC' },
  '407': { eufdCode: 'fico_indio', family: 'fico_indio', specificity: 'SPECIFIC' },
  '454': { eufdCode: 'ribes', family: 'ribes', specificity: 'SPECIFIC' }
};

function fixFalseExcludes(): void {
  console.log('🔧 FIXING 16 FALSE EXCLUDE CODES...\n');
  
  const filePath = 'shared/mappings/occupationCodes.ts';
  let content = readFileSync(filePath, 'utf-8');
  
  let fixedCount = 0;

  for (const [code, mapping] of Object.entries(CORRECTIONS)) {
    console.log(`Fixing code ${code}...`);
    
    // Find the current definition
    const regex = new RegExp(`"${code}":\\s*{[^}]+}`, 'g');
    const match = content.match(regex);
    
    if (match) {
      const oldDef = match[0];
      
      // Extract description
      const descMatch = oldDef.match(/description: "([^"]+)"/);
      if (!descMatch) {
        console.log(`  ❌ Could not extract description for code ${code}`);
        continue;
      }
      const description = descMatch[1];
      
      // Build new INCLUDE definition
      const newDef = `"${code}": { code: "${code}", description: "${description}", eufdCode: "${mapping.eufdCode}", confidence: 1.0, family: "${mapping.family}", specificity: "${mapping.specificity}" }`;
      
      content = content.replace(oldDef, newDef);
      fixedCount++;
      console.log(`  ✅ Fixed: ${code} → ${mapping.eufdCode}`);
    } else {
      console.log(`  ⚠️  Code ${code} not found in file`);
    }
  }

  // Write updated content
  writeFileSync(filePath, content, 'utf-8');
  
  console.log(`\n✅ SUCCESSFULLY FIXED ${fixedCount}/16 CODES`);
  console.log('\nNEW TOTALS:');
  console.log(`  - INCLUDE codes: 176 + ${fixedCount} = ${176 + fixedCount}`);
  console.log(`  - EXCLUDE codes: 131 - ${fixedCount} = ${131 - fixedCount}`);
}

fixFalseExcludes();
