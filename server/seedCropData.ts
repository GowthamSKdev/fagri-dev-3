import { db } from './db';
import { co2AbsorptionRates } from '@shared/schema';
import { getCropCatalog } from '@shared/EUFD-FINAL-NOV-2025';

export async function seedCropData() {
  console.log('🌱 Seeding CO2 absorption rates from crop catalog...');
  
  try {
    // Check if crops already exist
    const existingCrops = await db.select().from(co2AbsorptionRates);
    
    if (existingCrops.length > 0) {
      console.log('🌱 CO2 absorption rates already exist, skipping seed');
      return;
    }
    
    // Get all crops from catalog
    const catalog = getCropCatalog();
    const crops = catalog.crops;
    
    // Insert all crops into database - FIXED field names
    for (const crop of crops) {
      const cropData = {
        cultivationType: crop.key,
        co2Rate: crop.baseRateTons.toString(), // Fixed: convert number to string for decimal field
        category: crop.category,
        regime: 'conventional', // Default regime
        measurementUnit: crop.unit,
        validFrom: new Date(),
        validUntil: new Date(2030, 11, 31), // Valid until end of 2030
        isActive: true,
        allegatoReference: crop.eufdCompliant ? 'EUFD2025-001' : null,
        notes: crop.eufdCompliant ? 'Official EUFD2025-001 certified rate' : 'Extended catalog rate',
        source: 'FAGRI_CATALOG'
      };
      
      await db.insert(co2AbsorptionRates).values([cropData]);
      console.log(`✅ Inserted crop: ${crop.key} (${crop.baseRateTons} tonnes/ha)`);
    }
    
    console.log(`🎯 Successfully seeded ${crops.length} CO2 absorption rates`);
    
  } catch (error) {
    console.error('❌ Error seeding CO2 absorption rates:', error);
    throw error;
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedCropData()
    .then(() => {
      console.log('✅ CO2 absorption rates seeded successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Failed to seed CO2 absorption rates:', error);
      process.exit(1);
    });
}