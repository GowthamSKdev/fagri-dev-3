/**
 * MIKRO-SCHRITT 2: Compatibility Layer
 * 
 * Gradual Migration Layer - Parallel System Implementation
 * SAFE: Old functions remain unchanged, new API functions available
 */

import { useCropCatalog, getCO2RateFromCatalog, isPerPlantCropFromCatalog, getCropLabel } from '../hooks/useCropCatalog';
import { getCO2BaseRate, isPerPlantCrop } from '@shared/EUFD-FINAL-NOV-2025';

/**
 * COMPATIBILITY LAYER: API-based CO2 rate lookup
 * Parallel zu getCO2BaseRate() aus co2Rates.ts
 */
export function getCO2RateFromAPI(cropKey: string): number {
  // Note: This hook should be called from component context
  // This function provides the interface for migration
  throw new Error('getCO2RateFromAPI must be used within component context. Use useCropCatalogCompat hook instead.');
}

/**
 * COMPATIBILITY LAYER: API-based per-plant check
 * Parallel zu isPerPlantCrop() aus co2Rates.ts
 */
export function isPerPlantCropFromAPI(cropKey: string): boolean {
  // Note: This hook should be called from component context
  // This function provides the interface for migration
  throw new Error('isPerPlantCropFromAPI must be used within component context. Use useCropCatalogCompat hook instead.');
}

/**
 * MAIN COMPATIBILITY HOOK: Component-level wrapper
 * Provides both old and new system access for gradual migration
 */
export function useCropCatalogCompat() {
  const apiData = useCropCatalog();
  
  return {
    // API-based functions (new system)
    api: {
      // Data from API
      crops: apiData.crops,
      total: apiData.total,
      version: apiData.version,
      
      // States
      isLoading: apiData.isLoading,
      isError: apiData.isError,
      error: apiData.error,
      isReady: apiData.isReady,
      
      // Actions
      refetch: apiData.refetch,
      
      // Helper functions using API data
      getCO2Rate: (cropKey: string): number => {
        return getCO2RateFromCatalog(apiData.crops, cropKey);
      },
      
      isPerPlantCrop: (cropKey: string): boolean => {
        return isPerPlantCropFromCatalog(apiData.crops, cropKey);
      },
      
      getCropLabel: (cropKey: string, language: 'it' | 'en' = 'it'): string => {
        return getCropLabel(apiData.crops, cropKey, language);
      },
      
      // Additional API-only features
      findCropByKey: (cropKey: string) => {
        return apiData.crops.find(crop => crop.key === cropKey);
      },
      
      getCropsByCategory: (category: string) => {
        return apiData.crops.filter(crop => crop.category === category);
      }
    },
    
    // Legacy functions (old system) - for compatibility during migration
    legacy: {
      getCO2Rate: getCO2BaseRate,
      isPerPlantCrop: isPerPlantCrop,
      
      // Status info
      available: true,
      source: 'co2Rates.ts'
    },
    
    // Comparison helpers für validation during migration
    compare: {
      /**
       * Compare CO2 rates between old and new system
       */
      co2Rates: (cropKey: string) => {
        const apiRate = getCO2RateFromCatalog(apiData.crops, cropKey);
        const legacyRate = getCO2BaseRate(cropKey);
        
        return {
          cropKey,
          apiRate,
          legacyRate,
          match: Math.abs(apiRate - legacyRate) < 0.001, // Allow for floating point precision
          difference: apiRate - legacyRate
        };
      },
      
      /**
       * Compare per-plant classification between old and new system
       */
      perPlantClassification: (cropKey: string) => {
        const apiIsPerPlant = isPerPlantCropFromCatalog(apiData.crops, cropKey);
        const legacyIsPerPlant = isPerPlantCrop(cropKey);
        
        return {
          cropKey,
          apiResult: apiIsPerPlant,
          legacyResult: legacyIsPerPlant,
          match: apiIsPerPlant === legacyIsPerPlant
        };
      }
    },
    
    // Migration helpers
    migration: {
      /**
       * Check if API data is ready and reliable for migration
       */
      isReadyForMigration: (): boolean => {
        return !!apiData.isReady && apiData.crops.length >= 50; // Expect at least 50 crops
      },
      
      /**
       * Get migration readiness report
       */
      getMigrationReport: () => {
        return {
          apiReady: apiData.isReady,
          cropCount: apiData.crops.length,
          hasErrors: apiData.isError,
          recommendation: apiData.isReady && apiData.crops.length >= 50 
            ? 'READY_FOR_MIGRATION' 
            : 'USE_LEGACY_SYSTEM'
        };
      }
    }
  };
}

/**
 * VALIDATION HELPER: Test compatibility between systems
 * Useful for development and debugging migration
 */
export function validateSystemCompatibility(cropKeys: string[]) {
  const results = cropKeys.map(cropKey => {
    try {
      // Note: This should be called from component context
      const legacyRate = getCO2BaseRate(cropKey);
      const legacyIsPerPlant = isPerPlantCrop(cropKey);
      
      return {
        cropKey,
        legacy: {
          rate: legacyRate,
          isPerPlant: legacyIsPerPlant,
          available: legacyRate > 0
        },
        status: 'READY_FOR_TESTING'
      };
    } catch (error) {
      return {
        cropKey,
        error: error instanceof Error ? error.message : String(error),
        status: 'ERROR'
      };
    }
  });
  
  return {
    results,
    summary: {
      total: results.length,
      successful: results.filter(r => r.status === 'READY_FOR_TESTING').length,
      errors: results.filter(r => r.status === 'ERROR').length
    }
  };
}