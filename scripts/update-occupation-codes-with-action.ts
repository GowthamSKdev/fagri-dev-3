/**
 * Update Script: Add action and reasonCode fields to all occupation codes
 * Mechanically updates all 307 codes with proper action and reasonCode fields
 */

import { readFileSync, writeFileSync } from 'fs';
import { OCCUPATION_CODES } from '../shared/mappings/occupationCodes';

function updateOccupationCodes(): void {
  console.log('🔧 UPDATING occupationCodes.ts WITH action AND reasonCode FIELDS...\n');
  
  const filePath = 'shared/mappings/occupationCodes.ts';
  let content = readFileSync(filePath, 'utf-8');
  
  let includeCount = 0;
  let excludeCount = 0;

  // Process each code
  for (const [code, mapping] of Object.entries(OCCUPATION_CODES)) {
    const isExcluded = !!mapping.exclusionReason;
    
    if (isExcluded) {
      // EXCLUDE code - determine reasonCode based on exclusionReason
      const reasonCode = determineReasonCode(code, mapping.exclusionReason || '', mapping.description);
      
      // Find and replace the code definition
      const oldPattern = new RegExp(
        `"${code}":\\s*{[^}]+}`,
        'g'
      );
      
      const match = content.match(oldPattern);
      if (match) {
        const oldDef = match[0];
        const newDef = oldDef
          .replace(/},?\s*$/, `, action: "EXCLUDE", reasonCode: "${reasonCode}" },`)
          .replace(/(eufdCode: "[^"]+",\s*confidence: [^,]+,\s*family: "[^"]+",?\s*)/, ''); // Remove INCLUDE fields
        
        content = content.replace(oldDef, newDef);
        excludeCount++;
      }
    } else {
      // INCLUDE code - add action: "INCLUDE"
      const oldPattern = new RegExp(
        `"${code}":\\s*{[^}]+}`,
        'g'
      );
      
      const match = content.match(oldPattern);
      if (match) {
        const oldDef = match[0];
        const newDef = oldDef.replace(/},?\s*$/, `, action: "INCLUDE" },`);
        
        content = content.replace(oldDef, newDef);
        includeCount++;
      }
    }
  }

  // Write updated content
  writeFileSync(filePath, content, 'utf-8');
  
  console.log('✅ SUCCESSFULLY UPDATED occupationCodes.ts');
  console.log(`   - ${includeCount} INCLUDE codes updated`);
  console.log(`   - ${excludeCount} EXCLUDE codes updated`);
  console.log(`   - Total: ${includeCount + excludeCount} codes processed\n`);
}

function determineReasonCode(code: string, exclusionReason: string, description: string): string {
  const reason = exclusionReason.toLowerCase();
  const desc = description.toLowerCase();
  
  // Non-agricultural land (Tare, Manufatti, Strade, Acque)
  if (reason.includes('tare') || reason.includes('manufatt') || reason.includes('strad') || reason.includes('acqu')) {
    return 'NON_AGRICULTURAL';
  }
  
  // Ornamental plants
  if (reason.includes('ornamental') || desc.includes('ornamental') || desc.includes('fiori')) {
    return 'NON_AGR_ORNAMENTAL';
  }
  
  // Wild plants
  if (reason.includes('wild') || reason.includes('spontane') || reason.includes('selvatica')) {
    return 'NON_AGR_WILD';
  }
  
  // Industrial plants
  if (reason.includes('industrial') || desc.includes('industrial')) {
    return 'NON_AGR_INDUSTRIAL';
  }
  
  // Administrative codes
  if (reason.includes('administrative') || reason.includes('ritirat')) {
    return 'NON_CO2_RELEVANT';
  }
  
  // Botanical mismatch
  if (reason.includes('botanical') || reason.includes('no eufd')) {
    return 'BOTANICAL_MISMATCH';
  }
  
  // Generic fodder
  if (reason.includes('generic') || reason.includes('generico')) {
    return 'GENERIC_FODDER';
  }
  
  // Default: botanical mismatch
  return 'BOTANICAL_MISMATCH';
}

// Run update
updateOccupationCodes();
