/**
 * EUFD Catalog API - Shared Types & Schemas
 * 
 * Request/Response types for /api/catalog/eufd endpoint
 */

import { z } from 'zod';

/**
 * Query Parameters Schema for /api/catalog/eufd
 */
export const eufdCatalogQuerySchema = z.object({
  version: z.string().optional().default('EUFD-FINAL-NOV-2025'),
  category: z.enum(['COLTURE_AGRARIE_ERBACEE', 'COLTURE_AGRARIE_ARBOREE', 'COLTURE_AGROFORESTALI']).optional(),
  includeHistory: z.coerce.boolean().optional().default(false),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(50),
});

export type EufdCatalogQuery = z.infer<typeof eufdCatalogQuerySchema>;

/**
 * Single Crop Entry in Response
 */
export interface EufdCatalogCropEntry {
  // Core crop data
  crop: {
    id: string;
    version: string;
    cropKey: string;
    italianName: string;
    category: string;
    subcategory: string | null;
    baseRateTons: string;
    unit: string;
    sourceReference: string | null;
    effectiveDate: string;
  };
  
  // Associated synonyms
  synonyms: Array<{
    id: string;
    variantText: string;
    normalizedText: string;
    confidenceLevel: string;
    provenance: string;
  }>;
  
  // CO2 factors (history or latest based on includeHistory flag)
  co2Factors: Array<{
    id: string;
    version: string;
    baseRateTons: string;
    unit: string;
    validFrom: string;
    validTo: string | null;
  }>;
  
  // Classification rules (if any)
  classificationRules: Array<{
    id: string;
    ruleName: string;
    ruleDescription: string | null;
    priority: number;
    macrousoPattern: string | null;
    qualitaPattern: string | null;
    conduzionePattern: string | null;
    eligibilityFormula: string | null;
  }>;
}

/**
 * Full API Response for /api/catalog/eufd
 */
export interface EufdCatalogResponse {
  metadata: {
    version: string;
    fetchedAt: string;
    total: number;
    page: number;
    pageSize: number;
  };
  crops: EufdCatalogCropEntry[];
}
