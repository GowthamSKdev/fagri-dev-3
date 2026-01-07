/**
 * EUFD CATALOG SEEDER - Populate Governance Tables
 * 
 * Transforms EUFD-FINAL-NOV-2025.ts data into relational database tables
 * for governed crop recognition and CO2 calculations.
 */

import { db } from '../../db';
import { 
  eufdCropMaster, 
  eufdCropSynonymVariants, 
  eufdCo2FactorsHistory 
} from '@shared/schema';
import { 
  EUFD_2025_001_CATALOG, 
  ITALIAN_CROP_NAME_VARIANTS 
} from '@shared/EUFD-FINAL-NOV-2025';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';

/**
 * Text normalization helper for synonym matching
 * Removes diacritics, punctuation, extra whitespace
 */
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .trim()
    // Remove diacritics (accents)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Remove punctuation and special chars except space
    .replace(/[^\w\s]/g, '')
    // Compress multiple spaces to single space
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Main seeding function - populates all EUFD governance tables
 */
export async function seedEufdCatalog(): Promise<void> {
  return db.transaction(async (tx: any) => {
    console.log('🌾 Starting EUFD Catalog Seeding...');
    
    const VERSION = 'EUFD-FINAL-NOV-2025';
    const EFFECTIVE_DATE = new Date('2025-10-01T00:00:00.000Z');
    const PROVENANCE = 'official_catalog';
    
    // ========================================
    // PHASE 1: Seed eufd_crop_master
    // ========================================
    
    console.log('📊 Phase 1: Seeding eufd_crop_master...');
    
    const masterRows: any[] = [];
    const cropIdMap = new Map<string, string>(); // cropKey → generated UUID
    
    for (const crop of EUFD_2025_001_CATALOG) {
      // Generate stable ID for this crop
      const cropId = crypto.randomUUID();
      cropIdMap.set(crop.key, cropId);
      
      masterRows.push({
        id: cropId,
        version: VERSION,
        cropKey: crop.key,
        italianName: crop.italianName,
        category: crop.category,
        subcategory: crop.subcategory || null,
        baseRateTons: crop.baseRateTons.toString(),
        unit: crop.unit, // 'ha' or 'plant' as-is
        sourceReference: crop.sourceLineInStandard,
        effectiveDate: EFFECTIVE_DATE,
        complianceFlags: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    
    // Delete existing data for this version (idempotent)
    await tx.delete(eufdCropMaster).where(eq(eufdCropMaster.version, VERSION));
    
    // Insert all crop master rows
    await tx.insert(eufdCropMaster).values(masterRows);
    console.log(`✅ Inserted ${masterRows.length} crops into eufd_crop_master`);
    
    // ========================================
    // PHASE 2: Seed eufd_co2_factors_history
    // ========================================
    
    console.log('📊 Phase 2: Seeding eufd_co2_factors_history...');
    
    const historyRows: any[] = [];
    
    for (const master of masterRows) {
      historyRows.push({
        id: crypto.randomUUID(),
        cropId: master.id,
        version: VERSION,
        baseRateTons: master.baseRateTons,
        unit: master.unit,
        validFrom: EFFECTIVE_DATE,
        validTo: null, // Currently active
        changeReason: 'Initial catalog version',
        changedBy: 'system',
        regulatoryReference: 'STANDARD FAGRI DIGITAL Final-sep2025, Allegato C',
        createdAt: new Date(),
      });
    }
    
    // Delete existing history for this version (idempotent)
    await tx.delete(eufdCo2FactorsHistory).where(eq(eufdCo2FactorsHistory.version, VERSION));
    
    // Insert all history rows
    await tx.insert(eufdCo2FactorsHistory).values(historyRows);
    console.log(`✅ Inserted ${historyRows.length} records into eufd_co2_factors_history`);
    
    // ========================================
    // PHASE 3: Seed eufd_crop_synonym_variants
    // ========================================
    
    console.log('📊 Phase 3: Seeding eufd_crop_synonym_variants...');
    
    const synonymRows: any[] = [];
    
    // Iterate through ITALIAN_CROP_NAME_VARIANTS
    for (const [cropKey, variants] of Object.entries(ITALIAN_CROP_NAME_VARIANTS)) {
      const cropId = cropIdMap.get(cropKey);
      
      if (!cropId) {
        console.warn(`⚠️ No crop master found for key: ${cropKey}, skipping synonyms`);
        continue;
      }
      
      // Add each variant as a synonym
      for (const variant of variants) {
        const normalized = normalizeText(variant);
        
        synonymRows.push({
          id: crypto.randomUUID(),
          cropId: cropId,
          variantText: variant,
          normalizedText: normalized,
          confidenceLevel: 'exact',
          provenance: PROVENANCE,
          addedBy: 'system',
          addedReason: 'Initial catalog seeding from EUFD-FINAL-NOV-2025',
          createdAt: new Date(),
        });
      }
    }
    
    // Delete existing synonyms (idempotent)
    await tx.delete(eufdCropSynonymVariants);
    
    // Insert all synonym rows
    await tx.insert(eufdCropSynonymVariants).values(synonymRows);
    console.log(`✅ Inserted ${synonymRows.length} synonyms into eufd_crop_synonym_variants`);
    
    // ========================================
    // FINAL SUMMARY
    // ========================================
    
    console.log('\n✅ EUFD Catalog Seeding Complete!');
    console.log(`   • ${masterRows.length} crops in master catalog`);
    console.log(`   • ${historyRows.length} CO2 factor history records`);
    console.log(`   • ${synonymRows.length} synonym variants`);
    console.log(`   • Version: ${VERSION}`);
  });
}

// CLI execution - ES Module compatible
if (import.meta.url === `file://${process.argv[1]}`) {
  seedEufdCatalog()
    .then(() => {
      console.log('\n🎉 EUFD catalog seeding successful!');
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ EUFD catalog seeding failed:', err);
      process.exit(1);
    });
}
