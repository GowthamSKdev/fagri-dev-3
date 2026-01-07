/**
 * Revert 8 Invalid Codes back to EXCLUDE
 * These codes have eufdCode values that don't exist in EUFD catalog
 */

import { readFileSync, writeFileSync } from 'fs';

// The 8 codes that must be reverted to EXCLUDE
const INVALID_CODES: Record<string, string> = {
  '132': 'Melone',
  '202': 'Mandarino',
  '203': 'Mandarancio (Clementine)',
  '204': 'Limone',
  '205': 'Pompelmo',
  '207': 'Satsuma',
  '224': 'Zucchina',
  '454': 'Ribes'
};

function revertInvalidCodes(): void {
  console.log('🔧 REVERTING 8 INVALID CODES BACK TO EXCLUDE...\n');
  
  const filePath = 'shared/mappings/occupationCodes.ts';
  let content = readFileSync(filePath, 'utf-8');
  
  let revertedCount = 0;

  for (const [code, description] of Object.entries(INVALID_CODES)) {
    console.log(`Reverting code ${code}: ${description}...`);
    
    // Find the current definition
    const regex = new RegExp(`"${code}":\\s*{[^}]+}`, 'g');
    const match = content.match(regex);
    
    if (match) {
      const oldDef = match[0];
      
      // Build new EXCLUDE definition with reasonCode
      const newDef = `"${code}": { code: "${code}", description: "${description}", eufdCode: "excluded", confidence: 0, family: "excluded", exclusionReason: "Keine exakte botanische Entsprechung im EUFD2025-Standard", specificity: "SPECIFIC" }`;
      
      content = content.replace(oldDef, newDef);
      revertedCount++;
      console.log(`  ✅ Reverted to EXCLUDE: ${code}`);
    } else {
      console.log(`  ⚠️  Code ${code} not found in file`);
    }
  }

  // Write updated content
  writeFileSync(filePath, content, 'utf-8');
  
  console.log(`\n✅ SUCCESSFULLY REVERTED ${revertedCount}/8 CODES`);
  console.log('\nFINAL TOTALS:');
  console.log(`  - INCLUDE codes: 193 - ${revertedCount} = ${193 - revertedCount}`);
  console.log(`  - EXCLUDE codes: 114 + ${revertedCount} = ${114 + revertedCount}`);
  console.log(`  - TOTAL: 307 codes`);
}

revertInvalidCodes();
