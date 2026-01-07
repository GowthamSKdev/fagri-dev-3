/**
 * MIKRO-SCHRITT 1: API Integration Foundation
 * 
 * useCropCatalog Hook - Crop Catalog API Integration
 * SAFE: No existing components modified, pure extension
 */

import { useQuery } from '@tanstack/react-query';
import { CropSchema, type Crop } from '../../../shared/EUFD-FINAL-NOV-2025';

/**
 * API Response Type basierend auf backend schema
 */
interface CropCatalogApiResponse {
  crops: Crop[];
  total: number;
  version: string;
}

/**
 * Hook für Crop Catalog API Integration
 */
export function useCropCatalog() {
  const {
    data,
    isLoading,
    error,
    isError,
    refetch
  } = useQuery<CropCatalogApiResponse>({
    queryKey: ['api', 'catalog', 'crops'],
    queryFn: async () => {
      const response = await fetch('/api/catalog/crops');
      
      if (!response.ok) {
        throw new Error(`API Error: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      return data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes cache
    retry: 2,
    retryDelay: 1000
  });

  return {
    // Data
    crops: data?.crops || [],
    total: data?.total || 0,
    version: data?.version || 'unknown',
    
    // States
    isLoading,
    isError,
    error: error?.message || null,
    
    // Actions
    refetch,
    
    // Helper computed values
    isEmpty: !isLoading && (!data?.crops || data.crops.length === 0),
    isReady: !isLoading && !isError && data?.crops && data.crops.length > 0
  };
}

/**
 * Helper function: Get CO2 rate from API data
 * COMPATIBILITY: Parallel zu getCO2BaseRate aus co2Rates.ts
 */
export function getCO2RateFromCatalog(crops: Crop[], cropKey: string): number {
  const crop = crops.find(c => c.key === cropKey);
  return crop?.baseRateTons || 0;
}

/**
 * Helper function: Check if crop is per-plant from API data  
 * COMPATIBILITY: Parallel zu isPerPlantCrop aus co2Rates.ts
 */
export function isPerPlantCropFromCatalog(crops: Crop[], cropKey: string): boolean {
  const crop = crops.find(c => c.key === cropKey);
  return crop?.unit === 'per_plant';
}

/**
 * Helper function: Get crop label für UI display
 */
export function getCropLabel(crops: Crop[], cropKey: string, language: 'it' | 'en' = 'it'): string {
  const crop = crops.find(c => c.key === cropKey);
  return crop?.labels[language] || cropKey;
}