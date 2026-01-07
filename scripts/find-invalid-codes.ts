/**
 * Find the 8 invalid codes - INCLUDE codes with non-existent eufdCode
 */

import { EUFD_CROP_BY_KEY } from '../shared/EUFD-FINAL-NOV-2025';
import { OCCUPATION_CODES } from '../shared/mappings/occupationCodes';

const validEufdKeys = new Set(EUFD_CROP_BY_KEY.keys());

console.log('🔍 FINDING 8 INVALID CODES...\n');

const invalidCodes: Array<{code: string, description: string, eufdCode: string}> = [];

for (const [code, mapping] of Object.entries(OCCUPATION_CODES)) {
  // Skip excluded codes
  if (mapping.exclusionReason) continue;
  
  const eufdCode = mapping.eufdCode;
  
  if (!eufdCode || eufdCode === 'excluded') continue;
  
  // Check if eufdCode exists in EUFD catalog
  if (!validEufdKeys.has(eufdCode)) {
    invalidCodes.push({
      code,
      description: mapping.description,
      eufdCode
    });
  }
}

console.log(`Found ${invalidCodes.length} INVALID codes:\n`);

invalidCodes.forEach((item, index) => {
  console.log(`${index + 1}. Code ${item.code}: ${item.description}`);
  console.log(`   Invalid eufdCode: "${item.eufdCode}"`);
  console.log('');
});
