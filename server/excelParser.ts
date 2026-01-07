import XLSX from 'xlsx';
import { 
  getCO2BaseRate, 
  getCropByKey, 
  isPerPlantCrop, 
  getCropCatalog,
  mapItalianNameToEufdCrop,
  type CropMappingResult,
  EUFD_2025_001_CATALOG 
} from '@shared/EUFD-FINAL-NOV-2025';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import { carbonFarmingImportBatches, carbonFarmingImportRows } from '@shared/schema';
import { resolveCrop, analyzeMultipleColumns, type CropResolutionResult } from './cropResolver';
import { disambiguateWithSecondaryColumns } from './cropDisambiguation';
import { scanRowForExclusion } from '@shared/mappings/exclusionPatterns';

// Intelligent column mapping with multiple possible variations
const COLUMN_VARIATIONS = {
  comune: ['comune', 'municipio', 'citta', 'municipality', 'city'],
  foglio: ['foglio', 'sheet', 'mappa', 'map', 'fg', 'fg.'],
  particella: ['part', 'particella', 'parcel', 'mappale', 'particelle', 'part.'],
  subalterno: ['sub', 'sub.', 'subalterno', 'subalt', 'subalt.', 'subaltern'],
  localita: ['localita', 'località', 'locality', 'loc', 'loc.', 'luogo', 'indirizzo'],
  superficieCatastale: ['sup.cat', 'superficie catastale', 'sup catastale', 'area catastale', 'superficie_catastale', 'sup. cat'],
  superficieUtile: ['sup.util', 'superficie utile', 'sup utile', 'area utile', 'superficie_utile', 'sup.eleg', 'sup. utile'],
  macrouso: ['macrouso', 'macro uso', 'land use', 'uso terreno', 'tipo coltura'],
  occupation: [
    // Italian variations - ALL possible spellings
    'occupazione', 'OCCUPAZIONE', 'Occupazione', 'OCCUPAZ', 'occupaz',
    'occupazione del suolo - codice', 'occupazione del suolo -codice', 'occupazione del suolo codice', 
    'occupazione suolo codice', 'occupaz suolo codice',
    'cod occupazione', 'codice occupazione', 'cod_occupazione', 'cod. occupazione', 
    'COD_OCCUPAZIONE', 'COD OCCUPAZIONE', 'codice_occupazione',
    'occupazione del suolo', 'occupazione suolo', 'occupaz del suolo', 'occupaz suolo',
    'cod occ', 'cod.occ', 'cod_occ', 'COD OCC', 'COD.OCC', 'COD_OCC',
    'occ', 'occ.', 'OCC', 'OCC.',
    // CRITICAL FIX: Many Excel files use "QUALITÀ" column for OCCUPATION codes!
    'qualita', 'qualità', 'QUALITA', 'QUALITÀ', 'Qualità',
    // English variations
    'occupation', 'occupation code', 'occ code', 'land occupation', 'land use code'
  ],
  occupationDescription: ['occupazione del suolo - descrizione', 'occupazione del suolo -descrizione', 'occupazione del suolo descrizione', 'occupazione descrizione'],
  qualita: ['qualita', 'qualità', 'quality', 'crop', 'coltura', 'QUALITA', 'QUALITÀ', 'tipo seme prod', 'tipo seme prod.'],
  destinazione: ['destinazione d\'uso', 'destinazione d uso', 'destinazione uso', 'destinazione', 'destination', 'DESTINAZIONE', 'dest. prod. prod', 'dest. prod. prod.', 'dest prod prod'],
  varieta: ['varieta', 'varietà', 'variety', 'tipo', 'type', 'VARIETA', 'VARIETÀ', 'varieta descrizione', 'varietà descrizione'],
  conduzione: ['conduz', 'conduzione', 'ownership', 'proprieta', 'proprietà', 'conduz.', 'CONDUZIONE'],
  note: ['note', 'notes', 'annotazioni', 'osservazioni', 'commenti', 'remarks']
};

// COMPREHENSIVE SYNONYM MAPPING SYSTEM - EUFD2025-001 compliant
// Groups all possible synonyms, codes, and language variants by semantic category

// ✅ STRICT EUFD2025-001 COMPLIANCE: No fallbacks for unknown crops
function getCatalogRate(cropKey: string): number {
  // ⚠️ ENFORCE STRICT COMPLIANCE: Unknown crops must fail, not fallback to 0.0
  return getCO2BaseRate(cropKey); // This throws for unknown/non-certified crops
}

// ========================================================================
// MULTI-LAYER CROP RECOGNITION with diagnostics
// ========================================================================
interface CropRecognitionResult {
  cropKey: string | null;           // EUFD key (e.g., "frumento") or null if unmatched
  cropCategory: string | null;      // EUFD category
  isMatched: boolean;                // true if recognized (not 'unrecognized' or 'excluded')
  confidence: number;                // 0.0 to 1.0 confidence score
  strategy: string;                  // Recognition strategy used
  detail?: string;                   // Additional info (e.g., disambiguation hints)
  exclusionReason?: string;          // If excluded, why?
  reasonCode?: import('../shared/mappings/occupationCodes.js').ExclusionReasonCode; // Structured exclusion code
  normalizedValue: string;           // Normalized input for tracing
  requiresDisambiguation?: boolean;  // True if needs secondary column check
}

/**
 * NEW: Multi-layer resolver with confidence scoring and exclusion handling
 */
function recognizeCrop(rawCropName: string): CropRecognitionResult {
  const resolution = resolveCrop(rawCropName);
  
  // Handle excluded items
  if (resolution.eufdCode === 'excluded') {
    return {
      cropKey: null,
      cropCategory: null,
      isMatched: false, // Excluded = not matched for CO2
      confidence: resolution.confidence,
      strategy: resolution.strategy,
      detail: resolution.detail,
      exclusionReason: resolution.exclusionReason,
      reasonCode: resolution.reasonCode,
      normalizedValue: resolution.normalizedValue,
    };
  }
  
  // Handle unrecognized items
  if (resolution.eufdCode === 'unrecognized') {
    return {
      cropKey: null,
      cropCategory: null,
      isMatched: false,
      confidence: 0,
      strategy: resolution.strategy,
      detail: resolution.detail,
      normalizedValue: resolution.normalizedValue,
    };
  }
  
  // Successfully recognized - get category
  const crop = EUFD_2025_001_CATALOG.find(c => c.key === resolution.eufdCode);
  
  return {
    cropKey: resolution.eufdCode,
    cropCategory: crop?.category || null,
    isMatched: true,
    confidence: resolution.confidence,
    strategy: resolution.strategy,
    detail: resolution.detail,
    normalizedValue: resolution.normalizedValue,
    requiresDisambiguation: resolution.requiresDisambiguation,
  };
}


export interface ParsedParcel {
  id: string;  // ✅ UUID generated at parse time for stable row tracking
  comune: string;
  provincia: string;
  foglio: string;
  particella: string;
  subalterno: string;
  localita: string;
  superficieCatastale: number;
  superficieUtile: number;
  surfaceHa: number;  // Surface area in hectares (usable surface / 10000)
  occupation: string;  // ✅ CRITICAL: OCCUPATION column (official AGEA codes)
  occupationDescription: string;  // ✅ OCCUPATION description column
  macrouso: string;
  qualita: string;
  destinazione: string;
  varieta: string;
  conduzione: string;
  note: string;
  co2Absorption: number;  // Calculated CO2 absorption
  cropKey: string | null;  // EUFD crop key (e.g., "frumento", "prato_pascolo")
  isMatched: boolean;  // true = recognized, false = unrecognized/excluded
  originalRowNumber: number;  // Excel row number for reference
  
  // ✅ NEW: Plant density tracking (October 2025)
  plantCount?: number | null;
  co2RatePerPlant?: number | null;
  plantCountStatus?: 'auto_calculated' | null;
  plantCountSource?: 'standard_density' | null;
  standardDensityUsed?: number | null;
  treeSpacingX?: number | null;
  treeSpacingY?: number | null;
  
  // ✅ NEW: Recognition diagnostics
  recognitionConfidence: number;  // 0.0-1.0 confidence score
  recognitionStrategy: string;    // Strategy used (exact_text, fuzzy_match, etc.)
  recognitionDetail?: string;     // Additional info (disambiguation hints, similarity, etc.)
  exclusionReason?: string;       // If excluded, the reason
  reasonCode?: import('../shared/mappings/occupationCodes.js').ExclusionReasonCode; // Structured exclusion code
  normalizedCropValue: string;    // Normalized input for tracing
  requiresDisambiguation?: boolean; // True if needs manual review
}

export interface UnrecognizedCropInfo {
  originalName: string;  // Crop name as written in Excel
  rowIndices: number[];  // Which Excel rows have this crop
}

export interface ExcelParseResult {
  success: boolean;
  metadata: {
    cuaa: string;
    denominazione: string;
    totalRows: number;
    headerRow: number;
  };
  parcels: ParsedParcel[];        // Aggregated parcels
  detailRows: ParsedParcel[];      // All original rows (before aggregation)
  errors: string[];
  unrecognizedCrops?: UnrecognizedCropInfo[];  // Crops that need manual review
}

// Intelligently find column index based on header variations (legacy - returns first match)
function findColumnIndex(headers: any[], columnType: keyof typeof COLUMN_VARIATIONS): number {
  const variations = COLUMN_VARIATIONS[columnType];
  
  // ✅ CRITICAL FIX: For OCCUPATION columns, PREFER "codice"/"code" headers over "descrizione"
  if (columnType === 'occupation') {
    // FIRST PASS: Look for CODE-specific headers
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i]?.toString().toLowerCase().trim() || '';
      if (header.includes('codice') || header.includes('code') || header.includes('cod')) {
        if (variations.some(v => header.includes(v.toLowerCase()))) {
          console.log(`🎯 OCCUPATION COLUMN PRIORITY: Selected CODE column "${headers[i]}" at index ${i}`);
          return i;
        }
      }
    }
  }
  
  // SECOND PASS: Standard matching (for non-occupation fields or if no code column found)
  for (let i = 0; i < headers.length; i++) {
    const header = headers[i]?.toString().toLowerCase().trim() || '';
    if (variations.some(v => header.includes(v.toLowerCase()))) {
      return i;
    }
  }
  return -1;
}

// ✅ NEW: Find ALL column indices for multi-column crop analysis
// For crop-related fields (macrouso, qualita, destinazione, varieta), returns array of ALL matching columns
// For other fields, returns array with single index (or empty if not found)
function findColumnIndices(headers: any[], columnType: keyof typeof COLUMN_VARIATIONS): number[] {
  const variations = COLUMN_VARIATIONS[columnType];
  const indices: number[] = [];
  
  for (let i = 0; i < headers.length; i++) {
    const header = headers[i]?.toString().toLowerCase().trim() || '';
    // CRITICAL: Case-insensitive partial match for maximum flexibility
    if (variations.some(v => header.includes(v.toLowerCase()))) {
      indices.push(i);
    }
  }
  
  return indices;
}

import { 
  getStandardPlantDensity, 
  calculatePlantCountFromStandard 
} from '@shared/standardPlantDensities';

// ✅ EXCEL CO2 CALCULATION RESULT with plant density tracking
interface ExcelCO2Result {
  co2Absorption: number;
  plantCount: number | null;
  co2RatePerPlant: number | null;
  plantCountStatus: 'auto_calculated' | null;
  plantCountSource: 'standard_density' | null;
  standardDensityUsed: number | null;
  treeSpacingX: number | null;
  treeSpacingY: number | null;
}

// ✅ ENHANCED: CO2 CALCULATION with plant density metadata
function calculateCO2Absorption(cropKey: string | null, areaMq: number): ExcelCO2Result {
  const areaHa = areaMq / 10000; // Convert m² to hectares
  
  const emptyResult: ExcelCO2Result = {
    co2Absorption: 0,
    plantCount: null,
    co2RatePerPlant: null,
    plantCountStatus: null,
    plantCountSource: null,
    standardDensityUsed: null,
    treeSpacingX: null,
    treeSpacingY: null
  };
  
  if (areaHa <= 0) return emptyResult;
  
  // If no cropKey (unrecognized), return 0 with WARNING
  if (!cropKey) {
    console.warn(`⚠️ UNRECOGNIZED CROP: cropKey=null, surface=${areaHa.toFixed(4)} ha → CO₂=0 (NEEDS MANUAL ASSIGNMENT)`);
    return emptyResult;
  }
  
  // ✅ USE THE RECOGNIZED CROP KEY DIRECTLY
  try {
    // Get crop from catalog using the EUFD key
    const crop = getCropByKey(cropKey);
    if (crop) {
      if (crop.unit === 'per_ha' || crop.unit === 'ha') {
        // ✅ PER-HECTARE CALCULATION
        const totalCO2 = crop.baseRateTons * areaHa;
        console.log(`✅ CO2 CALC: cropKey="${cropKey}" → ${crop.labels.it} (${crop.baseRateTons} t/ha × ${areaHa.toFixed(4)} ha) = ${totalCO2.toFixed(3)} t CO2`);
        return {
          ...emptyResult,
          co2Absorption: totalCO2
        };
      } else if (crop.unit === 'per_plant') {
        // ✅ PER-PLANT CALCULATION with standard density tracking
        const densityStandard = getStandardPlantDensity(cropKey);
        
        if (densityStandard) {
          // ✅ MINIMUM 1 PLANT: If area > 0 and it's a per-plant crop, must have at least 1 plant
          const plantCount = Math.max(1, Math.round(areaHa * densityStandard.plantsPerHa));
          const totalCO2 = plantCount * crop.baseRateTons;
          
          console.log(`🌳 PER-PLANT CALC (STANDARD): ${cropKey} × ${areaHa.toFixed(4)}ha @ ${densityStandard.plantsPerHa}/ha = ${plantCount} plants × ${crop.baseRateTons}t = ${totalCO2.toFixed(3)}t CO2 (min=1)`);
          
          return {
            co2Absorption: totalCO2,
            plantCount: plantCount,
            co2RatePerPlant: crop.baseRateTons,
            plantCountStatus: 'auto_calculated',
            plantCountSource: 'standard_density',
            standardDensityUsed: densityStandard.plantsPerHa,
            treeSpacingX: densityStandard.spacingX,
            treeSpacingY: densityStandard.spacingY
          };
        } else {
          // Fallback if no standard density defined
          console.warn(`⚠️ NO STANDARD DENSITY for ${cropKey}, using 0 plants`);
          return emptyResult;
        }
      }
    }
    
    // Fallback: Try getCO2BaseRate
    const baseRate = getCO2BaseRate(cropKey);
    const totalCO2 = baseRate * areaHa;
    console.log(`✅ CO2 RATE: cropKey="${cropKey}" → (${baseRate} t/ha × ${areaHa.toFixed(4)} ha) = ${totalCO2.toFixed(3)} t CO2`);
    return {
      ...emptyResult,
      co2Absorption: totalCO2
    };
    
  } catch (error) {
    // ❌ CRITICAL FIX: No more silent fallbacks!
    console.error(`❌ CO2 CALC FAILED: cropKey="${cropKey}" not found in catalog`);
    return emptyResult;
  }
}

import { parseEuropeanNumber } from '@shared/europeanNumbers';

// ============================================================================
// STRING VALIDATION - Prevent memory overflow and database corruption
// ============================================================================

/**
 * String field length limits for security and data integrity
 */
const STRING_LENGTH_LIMITS = {
  // Cadastral codes - official Italian format limits
  comune: 100,          // Municipality name (e.g., "Roma", "Milano")
  provincia: 50,        // Province code (e.g., "RM", "MI")
  foglio: 50,          // Sheet number (e.g., "123", "A45")
  particella: 50,      // Parcel number (e.g., "456", "B123")
  subalterno: 50,      // Subunit code (e.g., "1", "A")
  
  // Location fields
  localita: 200,       // Locality/address (can be longer)
  
  // Crop/usage fields
  macrouso: 200,       // Land use category
  qualita: 200,        // Crop quality/type
  destinazione: 200,   // Destination of use
  varieta: 200,        // Variety description
  conduzione: 100,     // Ownership type
  
  // Metadata
  note: 1000,          // Notes field (longest)
  cuaa: 50,            // Fiscal code
  denominazione: 200   // Owner name
} as const;

/**
 * Validates and truncates string to maximum length
 * Returns validated string and warning if truncated
 */
function validateStringLength(
  value: any, 
  fieldName: keyof typeof STRING_LENGTH_LIMITS,
  rowNumber?: number
): { value: string; warning?: string } {
  // Convert to string and trim whitespace
  const str = (value?.toString() || '').trim();
  
  // Get limit for this field
  const maxLength = STRING_LENGTH_LIMITS[fieldName];
  
  // Check if exceeds limit
  if (str.length > maxLength) {
    const truncated = str.substring(0, maxLength);
    const warning = `Row ${rowNumber || '?'}, field '${fieldName}': Value too long (${str.length} chars), truncated to ${maxLength} chars`;
    console.warn(`⚠️ STRING LENGTH: ${warning}`);
    return { value: truncated, warning };
  }
  
  return { value: str };
}

/**
 * Sanitizes string by trimming, normalizing whitespace, and removing ALL HTML content
 * Prevents injection attacks (XSS, control characters, etc.)
 * 
 * SECURITY NOTE: For cadastral data (Comune, Foglio, Particella, etc.), there should be
 * NO HTML tags. Any HTML in Excel import is suspicious and will be stripped completely.
 */
function sanitizeString(value: string): string {
  return value
    .trim()                                              // Remove leading/trailing spaces
    .replace(/\s+/g, ' ')                               // Collapse multiple spaces to single space
    .replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '') // Remove control characters
    .replace(/<[^>]*>/g, '')                            // 🔒 Remove ALL HTML tags (simple & effective)
    .replace(/javascript:/gi, '')                       // Remove javascript: protocol
    .replace(/data:text\/html/gi, '')                   // Remove data:text/html protocol
    .replace(/vbscript:/gi, '')                         // Remove vbscript: protocol
    .replace(/on\w+\s*=/gi, '')                        // Remove any event handler attributes
    .trim();                                            // Final trim after all replacements
}

// ============================================================================
// NUMERIC VALIDATION - Prevent invalid surface area values
// ============================================================================

/**
 * Numeric range limits for surface area fields (in square meters)
 */
const NUMERIC_RANGE_LIMITS = {
  superficieCatastale: {
    min: 1,           // 1 m² minimum
    max: 9999999,     // 9,999,999 m² maximum (999.99 ha)
    description: 'Superficie Catastale (Cadastral Surface)'
  },
  superficieUtile: {
    min: 1,           // 1 m² minimum  
    max: 9999999,     // 9,999,999 m² maximum (999.99 ha)
    description: 'Superficie Utile (Usable Surface)'
  }
} as const;

/**
 * Validates numeric value is within acceptable range
 * Returns validation result with reject flag for out-of-range values
 */
function validateNumericRange(
  value: number,
  fieldName: 'superficieCatastale' | 'superficieUtile',
  rowNumber?: number
): { value: number; reject: boolean; error?: string } {
  const limits = NUMERIC_RANGE_LIMITS[fieldName];
  
  // Check for negative values - REJECT ROW
  if (value < 0) {
    const error = `Row ${rowNumber || '?'}: ${fieldName} has negative value ${value} m² - ROW REJECTED`;
    console.error(`🚫 NUMERIC VALIDATION REJECT: ${error}`);
    return { value: 0, reject: true, error };
  }
  
  // Check for zero (unrealistic for land parcels) - REJECT ROW
  if (value === 0) {
    const error = `Row ${rowNumber || '?'}: ${fieldName} is zero (missing data) - ROW REJECTED`;
    console.error(`🚫 NUMERIC VALIDATION REJECT: ${error}`);
    return { value: 0, reject: true, error };
  }
  
  // Check minimum value - REJECT ROW
  if (value > 0 && value < limits.min) {
    const error = `Row ${rowNumber || '?'}: ${fieldName} value ${value} m² below minimum ${limits.min} m² - ROW REJECTED`;
    console.error(`🚫 NUMERIC VALIDATION REJECT: ${error}`);
    return { value, reject: true, error };
  }
  
  // Check maximum value - REJECT ROW
  if (value > limits.max) {
    const error = `Row ${rowNumber || '?'}: ${fieldName} value ${value} m² exceeds maximum ${limits.max} m² (${limits.max / 10000} ha) - ROW REJECTED`;
    console.error(`🚫 NUMERIC VALIDATION REJECT: ${error}`);
    return { value, reject: true, error };
  }
  
  // Value is within valid range
  return { value, reject: false };
}

// Clean and parse numeric values - now using shared European number utilities
export function normalizeDecimal(input: any): number | undefined {
  return parseEuropeanNumber(input);
}

function parseNumber(value: any): number {
  const result = normalizeDecimal(value);
  return result ?? 0;
}

// Enhanced interface for audit system
interface AuditableExcelParseResult extends ExcelParseResult {
  batchId?: string;
  auditInfo?: {
    fileName: string;
    fileHash: string;
    fileSize: number;
    storageKey: string;
    digitalFingerprint: string;
  };
}

// Main Excel parsing function with optional audit functionality
export async function parseExcelFile(
  buffer: Buffer, 
  auditParams?: {
    projectId: string;
    uploadedBy: string;
    fileName: string;
    digitalFingerprint: string;
  },
  options?: {
    cropMapping?: Record<string, string>; // Maps original crop names to EUFD keys
    defaultProvincia?: string; // ✅ Fallback if Excel PROVINCIA column is empty
    defaultComune?: string; // ✅ Fallback if Excel COMUNE column is empty
    defaultSubalterno?: string; // ✅ Fallback if Excel SUBALTERNO column is empty
  }
): Promise<AuditableExcelParseResult> {
  const errors: string[] = [];
  const result: ExcelParseResult = {
    success: false,
    metadata: {
      cuaa: '',
      denominazione: '',
      totalRows: 0,
      headerRow: -1
    },
    parcels: [],
    detailRows: [],
    errors
  };

  try {
    // Read Excel file
    const workbook = XLSX.read(buffer, { 
      type: 'buffer',
      cellDates: true,
      cellNF: false,
      cellText: true
    });
    
    // Get first sheet
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      errors.push('No sheets found in Excel file');
      return result;
    }
    
    const worksheet = workbook.Sheets[firstSheetName];
    
    // 🔧 FIX: Use !fullref if available (handles files with truncated !ref metadata)
    // Some Excel files have !ref that stops early (e.g., A1:W58) even though more rows exist
    const actualRange = worksheet['!fullref'] || worksheet['!ref'];
    console.log(`📊 Excel Range Detection: !ref=${worksheet['!ref']}, !fullref=${worksheet['!fullref']}, using=${actualRange}`);
    
    const data = XLSX.utils.sheet_to_json(worksheet, { 
      header: 1,
      defval: null,
      raw: false,
      range: actualRange // ✅ Use correct range to read ALL rows
    });
    
    result.metadata.totalRows = data.length;
    
    // Step 1: Extract metadata from header rows
    for (let i = 0; i < Math.min(10, data.length); i++) {
      const row = data[i] as any[];
      if (!row || row.length === 0) continue;
      
      const firstCell = row[0]?.toString() || '';
      
      // Look for CUAA (tax code)
      if (firstCell.toLowerCase().includes('cuaa') || 
          firstCell.toLowerCase().includes('codice fiscale') ||
          firstCell.toLowerCase().includes('partita iva')) {
        const rawCuaa = firstCell.split(/[-–]/)[1]?.trim() || firstCell;
        const validatedCuaa = validateStringLength(rawCuaa, 'cuaa');
        if (validatedCuaa.warning) errors.push(validatedCuaa.warning);
        result.metadata.cuaa = sanitizeString(validatedCuaa.value);
      }
      
      // Look for owner name
      if (firstCell.toLowerCase().includes('denominazione') || 
          firstCell.toLowerCase().includes('nome') ||
          firstCell.toLowerCase().includes('azienda')) {
        const rawDenominazione = firstCell.split(/[-–]/)[1]?.trim() || firstCell;
        const validatedDenominazione = validateStringLength(rawDenominazione, 'denominazione');
        if (validatedDenominazione.warning) errors.push(validatedDenominazione.warning);
        result.metadata.denominazione = sanitizeString(validatedDenominazione.value);
      }
    }
    
    // Step 2: Find header row
    let headerRowIndex = -1;
    let columnMapping: Record<string, number> = {};
    let cropColumnMapping: Record<string, number[]> = {}; // ✅ NEW: Store ALL columns for crop fields
    
    for (let i = 0; i < Math.min(20, data.length); i++) {
      const row = data[i] as any[];
      if (!row || row.length < 5) continue;
      
      // Check if this row contains column headers
      const rowText = row.join(' ').toLowerCase();
      if (rowText.includes('comune') || rowText.includes('foglio') || 
          rowText.includes('part') || rowText.includes('sup')) {
        
        // Try to map columns for this candidate row
        const tempMapping: Record<string, number> = {};
        const tempCropMapping: Record<string, number[]> = {};
        
        // ✅ CROP-RELATED FIELDS: ONLY OCCUPATION MATTERS! (All other columns are unreliable)
        const cropFields: Array<keyof typeof COLUMN_VARIATIONS> = ['occupation', 'occupationDescription'];
        for (const cropField of cropFields) {
          const indices = findColumnIndices(row, cropField);
          if (indices.length > 0) {
            tempCropMapping[cropField] = indices;
            tempMapping[cropField] = indices[0]; // Also store first one for backwards compatibility
          }
        }
        
        // ✅ OTHER FIELDS: Find first matching column only
        const otherFields = (Object.keys(COLUMN_VARIATIONS) as Array<keyof typeof COLUMN_VARIATIONS>)
          .filter(f => !cropFields.includes(f));
        
        for (const columnType of otherFields) {
          const index = findColumnIndex(row, columnType);
          if (index >= 0) {
            tempMapping[columnType] = index;
          }
        }
        
        // ✅ CRITICAL FIX: Only accept header row if we successfully mapped at least 3 required columns
        const mappedCount = Object.keys(tempMapping).length;
        const hasRequiredColumns = tempMapping.comune !== undefined && 
                                    tempMapping.foglio !== undefined && 
                                    tempMapping.particella !== undefined;
        
        if (mappedCount >= 3 && hasRequiredColumns) {
          // This is a valid header row!
          headerRowIndex = i;
          columnMapping = tempMapping;
          cropColumnMapping = tempCropMapping;
          result.metadata.headerRow = i + 1; // 1-indexed for user display
          
          console.log('📋 EXCEL HEADERS FOUND:', row.map((h: any, idx: number) => `[${idx}]="${h}"`).join(', '));
          
          // Log single-column mappings
          for (const columnType of Object.keys(columnMapping) as Array<keyof typeof COLUMN_VARIATIONS>) {
            const index = columnMapping[columnType];
            console.log(`✅ Mapped "${columnType}" → column [${index}] "${row[index]}"`);
          }
          
          // Log multi-column crop mappings
          for (const [cropField, indices] of Object.entries(cropColumnMapping)) {
            console.log(`🌾 Crop field "${cropField}" → ${indices.length} columns: ${indices.map(idx => `[${idx}]="${row[idx]}"`).join(', ')}`);
          }
          
          console.log('📊 FINAL COLUMN MAPPING:', columnMapping);
          console.log('📊 FINAL CROP COLUMN MAPPING:', cropColumnMapping);
          break;
        } else {
          // Not enough columns mapped, keep scanning
          console.log(`⏭️ Row ${i + 1} looks like headers but only mapped ${mappedCount} columns (need 3+), continuing search...`);
        }
      }
    }
    
    if (headerRowIndex === -1) {
      errors.push('Could not find header row with column names');
      return result;
    }
    
    // Step 3: Parse data rows
    const parcels: ParsedParcel[] = [];
    const unmatchedCropsMap = new Map<string, number[]>(); // Track unmatched crops with row indices
    
    for (let i = headerRowIndex + 1; i < data.length; i++) {
      const row = data[i] as any[];
      if (!row || row.length === 0) continue;
      
      // Skip empty rows or rows with all null values
      if (row.every(cell => !cell)) continue;
      
      try {
        // Parse raw numeric values
        const rawSuperficieUtile = parseNumber(row[columnMapping.superficieUtile] || 0);
        const rawSuperficieCatastale = parseNumber(row[columnMapping.superficieCatastale] || 0);
        
        // 🔒 SECURITY: Validate numeric ranges for surface areas
        const validatedSuperficieUtile = validateNumericRange(
          rawSuperficieUtile,
          'superficieUtile',
          i + 1
        );
        const validatedSuperficieCatastale = validateNumericRange(
          rawSuperficieCatastale,
          'superficieCatastale',
          i + 1
        );
        
        // ❌ REJECT ROW if any numeric validation fails
        if (validatedSuperficieUtile.reject || validatedSuperficieCatastale.reject) {
          if (validatedSuperficieUtile.error) {
            errors.push(validatedSuperficieUtile.error);
          }
          if (validatedSuperficieCatastale.error) {
            errors.push(validatedSuperficieCatastale.error);
          }
          console.log(`🚫 Row ${i + 1} REJECTED due to numeric validation failure`);
          continue; // Skip this row completely
        }
        
        // Use validated values
        const superficieUtile = validatedSuperficieUtile.value;
        const superficieCatastale = validatedSuperficieCatastale.value;
        
        // Skip rows with NO surface data at all (neither catastale nor utile)
        if (superficieUtile <= 0 && superficieCatastale <= 0) continue;
        
        // ✅ CALCULATE surfaceHa correctly (same logic as CO2 calculation)
        const effectiveSurface = superficieUtile > 0 ? superficieUtile : superficieCatastale;
        const surfaceHa = effectiveSurface / 10000;  // Convert m² to hectares
        
        // ✅ HOLISTIC APPROACH: Read ALL cells from ENTIRE row and test each value
        // This works for ANY Excel structure without needing to predict column names
        const allRowValues: string[] = [];
        const knownGeoColumns = new Set([
          columnMapping.comune,
          columnMapping.provincia, 
          columnMapping.foglio,
          columnMapping.particella,
          columnMapping.subalterno,
          columnMapping.localita,
          columnMapping.superficieCatastale,
          columnMapping.superficieUtile,
          columnMapping.conduzione,
          columnMapping.note
        ]);
        
        // Read ALL cells that aren't geo/surface data
        for (let colIdx = 0; colIdx < row.length; colIdx++) {
          if (knownGeoColumns.has(colIdx)) continue; // Skip geo columns
          
          const value = row[colIdx]?.toString() || '';
          if (!value || value === '-' || value.trim() === '') continue;
          
          // Skip pure numbers (likely surface values)
          if (/^\d+$/.test(value.trim())) continue;
          
          allRowValues.push(value.trim());
        }
        
        console.log(`📊 Row ${i + 1} - Found ${allRowValues.length} crop-relevant values: ${JSON.stringify(allRowValues)}`);
        
        // ✅ BACKWARDS COMPATIBILITY: Extract known columns for storage
        // OCCUPATION PRIORITY: Use CODE column (occupation) first, fallback to DESCRIPTION column if CODE is empty
        const occupationCode = row[columnMapping.occupation]?.toString() || '';
        const occupationDescFromColumn = row[columnMapping.occupationDescription]?.toString() || '';
        
        // ✅ EXTRACT DESCRIPTION from CODE if no separate description column exists
        // Format: "214-SUPERFICI AGRICOLE RITIRATE DALLA PRODUZIONE" → extract "SUPERFICI AGRICOLE..."
        let occupationDesc = occupationDescFromColumn;
        if (!occupationDesc && occupationCode && /^\d+-/.test(occupationCode)) {
          occupationDesc = occupationCode.replace(/^\d+-/, '').trim();
        }
        
        const occupation = occupationCode || occupationDescFromColumn;  // Use CODE if available, else DESCRIPTION
        
        const macrouso = row[columnMapping.macrouso]?.toString() || '';
        const qualita = row[columnMapping.qualita]?.toString() || '';
        const destinazione = row[columnMapping.destinazione]?.toString() || '';
        const varieta = row[columnMapping.varieta]?.toString() || '';
        
        console.log(`🔍 OCCUPATION DETECTION for row ${i + 1}:`);
        console.log(`   CODE column: "${occupationCode}"`);
        console.log(`   DESC column: "${occupationDesc}"`);
        console.log(`   Using: "${occupation}" (${occupationCode ? 'CODE' : 'DESCRIPTION'})`);

        
        // 🚨 PRIORITY CHECK: Scan for EXCLUSION patterns first (TARE, non-cultivable, buildings, water)
        // This runs BEFORE crop recognition to catch rows that should be excluded
        const exclusionCheck = scanRowForExclusion(row);
        
        if (exclusionCheck.isExcluded) {
          console.log(`🚫 EXCLUSION DETECTED in row ${i}: ${exclusionCheck.reason}`);
          console.log(`   Matched: "${exclusionCheck.matchedValue}" in ${exclusionCheck.matchedColumn}`);
          console.log(`   Pattern: ${exclusionCheck.patternId} (EUFD ${exclusionCheck.eufdCode})`);
          
          // Mark this row as excluded and skip crop recognition
          // ✅ DETERMINISTIC MAPPING: Map patternId to reasonCode
          // All exclusion patterns from scanRowForExclusion() are NON_AGRICULTURAL
          // (TARE, water bodies, buildings, roads, non-cultivable land)
          // Pattern IDs: EUFD_770, EUFD_780, EUFD_690, EUFD_840, EUFD_880, COMPOSITE_*, KEYWORD_*
          const reasonCode: import('../shared/mappings/occupationCodes.js').ExclusionReasonCode = 'NON_AGRICULTURAL';
          
          const excludedParcel: ParsedParcel = {
            id: uuidv4(),
            comune: sanitizeString(validateStringLength(row[columnMapping.comune], 'comune', i + 1).value),
            provincia: sanitizeString(validateStringLength(row[columnMapping.provincia], 'provincia', i + 1).value),
            foglio: sanitizeString(validateStringLength(row[columnMapping.foglio], 'foglio', i + 1).value),
            particella: sanitizeString(validateStringLength(row[columnMapping.particella], 'particella', i + 1).value),
            subalterno: sanitizeString(validateStringLength(row[columnMapping.sub], 'subalterno', i + 1).value),
            localita: sanitizeString(validateStringLength(row[columnMapping.localita], 'localita', i + 1).value),
            superficieCatastale: superficieCatastale,
            superficieUtile: superficieUtile,
            surfaceHa: surfaceHa,
            occupation: sanitizeString(occupationCode),
            occupationDescription: sanitizeString(occupationDesc),
            macrouso: sanitizeString(validateStringLength(macrouso, 'macrouso', i + 1).value),
            qualita: sanitizeString(validateStringLength(qualita, 'qualita', i + 1).value),
            destinazione: sanitizeString(validateStringLength(destinazione, 'destinazione', i + 1).value),
            varieta: sanitizeString(validateStringLength(varieta, 'varieta', i + 1).value),
            conduzione: sanitizeString(validateStringLength(row[columnMapping.conduzione], 'conduzione', i + 1).value),
            note: sanitizeString(validateStringLength(row[columnMapping.note], 'note', i + 1).value),
            co2Absorption: 0,     // No CO2 for excluded items
            cropKey: null,  // No crop for excluded items
            isMatched: false,
            originalRowNumber: i + 1,  // Excel row number for reference
            recognitionConfidence: 1.0,  // 100% confident it's excluded
            recognitionStrategy: 'exclusion_pattern',
            recognitionDetail: `Excluded: ${exclusionCheck.reason}`,
            exclusionReason: exclusionCheck.reason,
            reasonCode: reasonCode,
            normalizedCropValue: exclusionCheck.matchedValue || '',
            requiresDisambiguation: false,
          };
          
          parcels.push(excludedParcel);
          continue; // Skip crop recognition for this row
        }
        
        // ✅ SIMPLIFIED APPROACH: ONLY OCCUPATION MATTERS!
        // All other columns (QUALITA, DESTINAZIONE, VARIETA, MACROUSO) are UNRELIABLE and IGNORED!
        
        // STEP 1: Analyze ONLY the OCCUPATION column (official AGEA codes)
        const analysis = analyzeMultipleColumns(
          occupation,      // ONLY OCCUPATION! (Official AGEA occupation codes)
          undefined,       // IGNORE qualita (unreliable)
          undefined,       // IGNORE destinazione (useless)
          undefined,       // IGNORE varieta (unreliable)
          undefined        // IGNORE macrouso (generic)
        );
        
        console.log(`   🎯 MULTI-COLUMN ANALYSIS for row ${i + 1}:`);
        console.log(`      📊 Tested ${analysis.allCandidates.length} known columns:`);
        for (const candidate of analysis.allCandidates) {
          const conf = Math.round(candidate.result.confidence * 100);
          const isSelected = candidate.source === analysis.selectedSource;
          console.log(`      ${isSelected ? '✅ SELECTED' : '   '} [${candidate.source.toUpperCase()}] "${candidate.value}" → ${candidate.result.eufdCode} (${conf}%) via ${candidate.result.strategy}`);
        }
        
        // STEP 2: Holistic analysis of ALL row values (as fallback or to find better matches)
        const holisticTests: Array<{ value: string; result: CropResolutionResult; source: string }> = [];
        
        for (const value of allRowValues) {
          // Test the original value
          const result = resolveCrop(value);
          holisticTests.push({ value, result, source: 'holistic' });
          
          // ALSO test WITHOUT numeric prefix (e.g., "420-OLIVO" → "OLIVO")
          if (/^\d+-/.test(value)) {
            const valueWithoutCode = value.replace(/^\d+-/, '').trim();
            if (valueWithoutCode) {
              const resultWithoutCode = resolveCrop(valueWithoutCode);
              holisticTests.push({ value: valueWithoutCode, result: resultWithoutCode, source: 'holistic_stripped' });
            }
          }
        }
        
        // STEP 3: Select BEST result - USER REQUIREMENT: ALWAYS use OCCUPATION, never fall back to MACROUSO!
        // 🚨 CRITICAL FIX: Even if OCCUPATION is "excluded" or "unrecognized", we MUST use it as originalCropName
        // The user explicitly requires: ONLY read OCCUPATION column, ignore all other columns
        let resolverResult = analysis.result;
        let originalCropName = analysis.selectedValue;
        let selectedSource = analysis.selectedSource;
        
        // ✅ If OCCUPATION exists, ALWAYS use it (even if excluded/unrecognized)
        // ❌ NEVER fall back to holistic analysis (MACROUSO, QUALITÀ, etc.) per user requirement
        const hasOccupationColumn = analysis.selectedSource === 'occupation';
        
        if (!hasOccupationColumn) {
          // NO OCCUPATION found → use holistic as last resort
          let bestHolistic = holisticTests[0];
          for (const test of holisticTests) {
            const isValidMatch = test.result.eufdCode !== 'unrecognized' && test.result.eufdCode !== 'excluded';
            const isBetter = test.result.confidence > (bestHolistic?.result.confidence || 0);
            if (isValidMatch && isBetter) {
              bestHolistic = test;
            }
          }
          
          // Use holistic if better than current result
          if (bestHolistic && bestHolistic.result.confidence > analysis.result.confidence) {
            resolverResult = bestHolistic.result;
            originalCropName = bestHolistic.value;
            selectedSource = bestHolistic.source;
            console.log(`      🔄 OVERRIDE: No OCCUPATION found, using holistic match`);
          }
        }
        
        console.log(`      🏆 FINAL WINNER: [${selectedSource.toUpperCase()}] "${originalCropName}" → ${resolverResult.eufdCode} (${Math.round(resolverResult.confidence * 100)}%) via ${resolverResult.strategy}`);
        
        // Extract recognition data from analysis result
        let cropKey: string | null = null;
        let isMatched = false;
        let recognitionConfidence = resolverResult.confidence;
        let recognitionStrategy = resolverResult.strategy;
        let recognitionDetail: string | undefined = resolverResult.detail;
        let exclusionReason: string | undefined = resolverResult.exclusionReason;
        let reasonCode = resolverResult.reasonCode;
        let normalizedCropValue = resolverResult.normalizedValue;
        let requiresDisambiguation = resolverResult.requiresDisambiguation || false;
        
        // ✅ APPLY MANUAL MAPPING if provided (user already assigned EUFD keys)
        if (options?.cropMapping && options.cropMapping[originalCropName]) {
          const mappedKey = options.cropMapping[originalCropName];
          
          if (mappedKey === 'IGNORE') {
            console.log(`⏭️ Skipping user-ignored crop: "${originalCropName}"`);
            continue; // Skip this row
          }
          
          // Apply user's manual assignment
          console.log(`🔄 Applying manual mapping: "${originalCropName}" → "${mappedKey}"`);
          cropKey = mappedKey;
          isMatched = true;
          recognitionConfidence = 1.0;
          recognitionStrategy = 'manual_override';
          normalizedCropValue = originalCropName;
          recognitionDetail = 'User manually assigned EUFD code';
        } else {
          // Use the multi-column analysis result
          cropKey = resolverResult.eufdCode !== 'unrecognized' && resolverResult.eufdCode !== 'excluded'
            ? resolverResult.eufdCode
            : null;
          isMatched = cropKey !== null;
          
          if (!isMatched) {
            // Track unrecognized crops (not excluded ones)
            if (!exclusionReason) {
              if (!unmatchedCropsMap.has(originalCropName)) {
                unmatchedCropsMap.set(originalCropName, []);
              }
              unmatchedCropsMap.get(originalCropName)!.push(i + 1);
              console.log(`❌ Unrecognized crop: "${originalCropName}"`);
            } else {
              console.log(`⏭️ Excluded: "${originalCropName}" - ${exclusionReason}`);
            }
          } else {
            console.log(`✅ Matched: "${originalCropName}" → ${cropKey} (${Math.round(recognitionConfidence * 100)}%)`);
          }
        }
        
        // ✅ CRITICAL FIX: Calculate CO₂ using cropKey instead of raw string (with plant density tracking)
        const co2Result = calculateCO2Absorption(cropKey, superficieUtile);
        
        // ✅ FALLBACK LOGIC: Use Excel value OR user-provided default OR empty
        const excelComune = row[columnMapping.comune]?.toString() || '';
        const excelProvincia = row[columnMapping.provincia]?.toString() || '';
        const excelSubalterno = row[columnMapping.subalterno]?.toString() || '';
        
        // 🔒 SECURITY: Validate and sanitize all string fields with length limits
        const validatedComune = validateStringLength(
          excelComune || options?.defaultComune || '', 
          'comune', 
          i + 1
        );
        const validatedProvincia = validateStringLength(
          excelProvincia || options?.defaultProvincia || '', 
          'provincia', 
          i + 1
        );
        const validatedFoglio = validateStringLength(
          row[columnMapping.foglio], 
          'foglio', 
          i + 1
        );
        const validatedParticella = validateStringLength(
          row[columnMapping.particella], 
          'particella', 
          i + 1
        );
        const validatedSubalterno = validateStringLength(
          excelSubalterno || options?.defaultSubalterno || '-', 
          'subalterno', 
          i + 1
        );
        const validatedLocalita = validateStringLength(
          row[columnMapping.localita], 
          'localita', 
          i + 1
        );
        const validatedMacrouso = validateStringLength(
          macrouso || '-', 
          'macrouso', 
          i + 1
        );
        const validatedQualita = validateStringLength(
          qualita || '-', 
          'qualita', 
          i + 1
        );
        const validatedDestinazione = validateStringLength(
          destinazione || '-', 
          'destinazione', 
          i + 1
        );
        const validatedVarieta = validateStringLength(
          varieta || '-', 
          'varieta', 
          i + 1
        );
        const validatedConduzione = validateStringLength(
          row[columnMapping.conduzione] || '-', 
          'conduzione', 
          i + 1
        );
        const validatedNote = validateStringLength(
          row[columnMapping.note] || '', 
          'note', 
          i + 1
        );
        
        // Collect warnings from validation
        [validatedComune, validatedProvincia, validatedFoglio, validatedParticella, 
         validatedSubalterno, validatedLocalita, validatedMacrouso, validatedQualita,
         validatedDestinazione, validatedVarieta, validatedConduzione, validatedNote]
          .forEach(result => {
            if (result.warning) {
              errors.push(result.warning);
            }
          });
        
        const parcel: ParsedParcel = {
          id: uuidv4(),  // ✅ GENERATE UUID AT PARSE TIME for stable row tracking
          comune: sanitizeString(validatedComune.value),
          provincia: sanitizeString(validatedProvincia.value),
          foglio: sanitizeString(validatedFoglio.value),
          particella: sanitizeString(validatedParticella.value),
          subalterno: sanitizeString(validatedSubalterno.value),
          localita: sanitizeString(validatedLocalita.value),
          superficieCatastale: superficieCatastale,
          superficieUtile: superficieUtile,
          surfaceHa: surfaceHa,
          occupation: sanitizeString(occupationCode),
          occupationDescription: sanitizeString(occupationDesc),
          // 🚨 USER REQUIREMENT FIX: Store OCCUPATION in macrouso field (since no original_occupation field exists)
          // This ensures UI displays "214-SUPERFICI..." instead of "666-SEMINATIVO"
          macrouso: sanitizeString(occupation || validatedMacrouso.value),  // PRIORITY: occupation > macrouso
          qualita: sanitizeString(validatedQualita.value),
          destinazione: sanitizeString(validatedDestinazione.value),
          varieta: sanitizeString(validatedVarieta.value),
          conduzione: sanitizeString(validatedConduzione.value),
          note: sanitizeString(validatedNote.value),
          co2Absorption: co2Result.co2Absorption,
          cropKey: cropKey,
          isMatched: isMatched,
          originalRowNumber: i + 1,  // ✅ Track Excel row number for reference
          
          // ✅ NEW: Plant density tracking
          plantCount: co2Result.plantCount,
          co2RatePerPlant: co2Result.co2RatePerPlant,
          plantCountStatus: co2Result.plantCountStatus,
          plantCountSource: co2Result.plantCountSource,
          standardDensityUsed: co2Result.standardDensityUsed,
          treeSpacingX: co2Result.treeSpacingX,
          treeSpacingY: co2Result.treeSpacingY,
          
          // ✅ NEW: Recognition diagnostics
          recognitionConfidence: recognitionConfidence,
          recognitionStrategy: recognitionStrategy,
          recognitionDetail: recognitionDetail,
          exclusionReason: exclusionReason,
          reasonCode: reasonCode,
          normalizedCropValue: normalizedCropValue,
          requiresDisambiguation: requiresDisambiguation,
        };
        
        // Only add if we have minimum required fields
        if (parcel.comune && parcel.foglio && parcel.particella) {
          parcels.push(parcel);
        }
      } catch (err) {
        errors.push(`Error parsing row ${i + 1}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    
    // ✅ NO AGGREGATION - Store every single Excel row as-is for 1:1 transparency
    result.detailRows = [...parcels];
    result.parcels = [...parcels]; // Each row stays individual
    result.success = result.parcels.length > 0;
    
    // ✅ SIMPLE: Collect unmatched crops for manual assignment
    const unrecognizedCrops: UnrecognizedCropInfo[] = Array.from(unmatchedCropsMap.entries()).map(
      ([originalName, rowIndices]) => ({
        originalName,
        rowIndices
      })
    );
    
    if (unrecognizedCrops.length > 0) {
      result.unrecognizedCrops = unrecognizedCrops;
      console.log(`⚠️ Found ${unrecognizedCrops.length} unmatched crops needing manual assignment`);
      unrecognizedCrops.forEach(crop => {
        console.log(`  - "${crop.originalName}" in rows: ${crop.rowIndices.join(', ')}`);
      });
    }
    
    if (result.parcels.length === 0) {
      errors.push('No valid parcels found in the Excel file');
    } else {
      console.log(`Successfully parsed ${result.parcels.length} unique parcels from ${parcels.length} rows`);
    }
    
  } catch (error) {
    errors.push(`Error parsing Excel file: ${error instanceof Error ? error.message : String(error)}`);
    console.error('Excel parsing error:', error);
  }
  
  result.errors = errors;
  
  // AUDIT SYSTEM: Store original file and create audit trail if successful parsing
  let auditResult: AuditableExcelParseResult = result as AuditableExcelParseResult;
  
  if (result.success && auditParams) {
    try {
      console.log('🔍 Creating audit trail for Excel import...');
      
      // Generate file hash for tamper detection
      const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');
      const batchId = uuidv4();
      
      // Store original file in object storage FIRST
      const { ObjectStorageService } = await import('./objectStorage');
      const objectStorageService = new ObjectStorageService();
      
      let storageKey: string;
      
      try {
        // Upload and get the REAL path
        storageKey = await objectStorageService.uploadExcelFile(buffer, auditParams.fileName);
        console.log(`📁 ✅ Successfully stored original Excel file at: ${storageKey}`);
      } catch (storageError) {
        console.error('❌ Object storage upload FAILED completely:', storageError);
        // If upload fails, we cannot proceed - this is critical for compliance
        throw new Error(`Excel file upload failed: ${storageError instanceof Error ? storageError.message : String(storageError)}`);
      }
      
      // Create batch record in audit table
      const matchedRows = result.detailRows.filter(r => r.isMatched).length;
      const failedRowsCount = result.detailRows.length - matchedRows;
      
      const batchData = {
        id: batchId,
        projectId: auditParams.projectId,
        fileName: auditParams.fileName,
        fileHash: fileHash,
        fileSize: buffer.length,
        storageKey: storageKey,
        rowCount: result.detailRows.length,
        parcelCount: result.parcels.length,
        successfulRows: matchedRows,
        failedRows: failedRowsCount,
        uploadedBy: auditParams.uploadedBy,
        uploadedAt: new Date(),
        processedAt: new Date(),
        digitalFingerprint: auditParams.digitalFingerprint,
        status: 'completed',
        errorMessage: result.errors.length > 0 ? result.errors.join('; ') : null,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      // ✅ SAVE BATCH RECORD - Complete with all required fields!
      await db.insert(carbonFarmingImportBatches).values(batchData);
      console.log(`✅ Batch record saved: ${batchId} (${auditParams.fileName})`);
      
      // 🚫 SKIP ROW AUDIT - user wants SIMPLE: just import rows, no complex batching
      // Create detailed row records for full audit trail with 1:1 transparency
      const rowData_DISABLED = result.detailRows.map((parcel) => {
        // ✅ Use CO2 values already calculated during parsing
        const co2Absorption = parcel.co2Absorption;
        
        // ✅ Determine CO2 rate type from cropKey
        let co2RatePerHa = 0;
        let co2RatePerPlant = 0;
        let plantCount = 0;
        
        if (parcel.cropKey) {
          try {
            const catalog = getCropByKey(parcel.cropKey);
            if (catalog) {
              if (catalog.unit === 'per_plant') {
                co2RatePerPlant = catalog.baseRateTons;
                
                // ✅ CROP-SPECIFIC PLANT DENSITY (plants per hectare)
                const plantDensity: Record<string, number> = {
                  'oliveto': 400,      // Olive trees: ~400 trees/ha
                  'vigneto': 4000,     // Vineyards: ~4000 vines/ha
                  'frutteto': 500,     // Fruit orchards: ~500 trees/ha
                  'noce': 200,         // Walnut: ~200 trees/ha
                  'castagno': 150,     // Chestnut: ~150 trees/ha
                  'ciliegio': 400,     // Cherry: ~400 trees/ha
                  'melo': 800,         // Apple: ~800 trees/ha
                  'pero': 600,         // Pear: ~600 trees/ha
                  'pesco': 600,        // Peach: ~600 trees/ha
                  'albicocco': 500,    // Apricot: ~500 trees/ha
                  'prugnolo': 600,     // Plum: ~600 trees/ha
                };
                
                const density = plantDensity[parcel.cropKey] || 300; // Default fallback
                // ✅ MINIMUM 1 PLANT: If area > 0 and it's a per-plant crop, must have at least 1 plant
                plantCount = Math.max(1, Math.round((parcel.surfaceHa || 0) * density));
                console.log(`🌳 PLANT ESTIMATE: ${parcel.cropKey} × ${parcel.surfaceHa}ha @ ${density}/ha = ${plantCount} plants (min=1)`);
              } else {
                co2RatePerHa = catalog.baseRateTons;
              }
            }
          } catch (err) {
            console.warn(`CO2 calculation failed for ${parcel.cropKey}:`, err);
          }
        }
        
        return {
          id: parcel.id,  // ✅ REUSE UUID from parser (stable row ID!)
          batchId: batchId,
          parcelId: null,
          
          // Original Excel data
          originalRowNumber: parcel.originalRowNumber,  // ✅ Use tracked row number
          rawRowData: JSON.stringify(parcel),
          cuaa: result.metadata.cuaa || null,
          originalComune: parcel.comune || null,
          originalProvincia: parcel.provincia || null,  // ✅ Include provincia
          originalFoglio: parcel.foglio || null,
          originalParticella: parcel.particella || null,
          originalSubalterno: parcel.subalterno || null,  // ✅ Include subalterno
          originalSuperficieCatastale: parcel.superficieCatastale ? parcel.superficieCatastale.toString() : null,
          originalSuperficieUtile: parcel.superficieUtile ? parcel.superficieUtile.toString() : null,
          originalMacrouso: parcel.macrouso || null,
          originalQualita: parcel.qualita || null,
          originalDestinazione: parcel.destinazione || null,
          originalVarieta: parcel.varieta || null,
          originalConduzione: parcel.conduzione || null,
          
          // Normalized data
          normalizedComune: parcel.comune?.trim().toUpperCase() || null,
          normalizedProvincia: parcel.provincia?.trim().toUpperCase() || null,  // ✅ Normalize provincia
          normalizedFoglio: parcel.foglio?.trim() || null,
          normalizedParticella: parcel.particella?.trim() || null,
          normalizedCropType: parcel.cropKey,  // ✅ Use cropKey from parcel
          cropCategory: parcel.cropKey ? (EUFD_2025_001_CATALOG.find(c => c.key === parcel.cropKey)?.category || null) : null,
          surfaceHa: parcel.surfaceHa ? parcel.surfaceHa.toString() : null,
          plantCount: plantCount > 0 ? plantCount : null,
          rowSpacingM: null,
          plantSpacingM: null,
          co2RatePerHa: co2RatePerHa > 0 ? co2RatePerHa.toString() : null,
          co2RatePerPlant: co2RatePerPlant > 0 ? co2RatePerPlant.toString() : null,
          annualCO2Absorption: co2Absorption > 0 ? co2Absorption.toString() : null,  // ✅ FIX: Match schema field name
          
          // Simplified mapping metadata
          recognitionStatus: parcel.exclusionReason ? 'excluded' : (parcel.isMatched ? 'auto_matched' : 'unrecognized'),
          matchedSynonym: null,
          confidenceScore: (parcel.exclusionReason || parcel.isMatched) ? '1.0' : '0.0',
          userEdited: false,
          editedAt: null,
          editedBy: null,
          userNotes: null,
          
          // Legacy fields
          qualita: parcel.qualita || null,
          destinazione: parcel.destinazione || null,
          varieta: parcel.varieta || null,
          conduzione: parcel.conduzione || null,
          
          // Validation
          validationStatus: (parcel.exclusionReason || parcel.isMatched) ? 'valid' : 'pending',
          validationErrors: !(parcel.exclusionReason || parcel.isMatched)
            ? [`Crop "${parcel.qualita}" needs manual assignment`]
            : null,
          isValid: !!(parcel.exclusionReason || parcel.isMatched),
          processed: true,
          createdAt: new Date()
        };
      });
      
      // 🚫 SKIP ROW INSERT - disabled for simplified import (no audit complexity)
      // if (rowData_DISABLED.length > 0) {
      //   await db.insert(carbonFarmingImportRows).values(rowData_DISABLED);
      //   console.log(`✅ Created ${rowData_DISABLED.length} audit row records`);
      // }
      
      // Add minimal audit info to result (file storage only, no DB records)
      auditResult.batchId = batchId;
      auditResult.auditInfo = {
        fileName: auditParams.fileName,
        fileHash: fileHash,
        fileSize: buffer.length,
        storageKey: storageKey,
        digitalFingerprint: auditParams.digitalFingerprint
      };
      
      console.log('🎯 Simplified import completed (audit DB writes skipped)');
      
    } catch (auditError) {
      console.error('❌ Audit system error:', auditError);
      // Don't fail the parsing if audit fails - add to errors instead
      result.errors.push(`Audit system error: ${auditError instanceof Error ? auditError.message : String(auditError)}`);
    }
  }
  
  return auditResult;
}

// Export function to generate template Excel
export function generateExcelTemplate(): Buffer {
  const ws_data = [
    ['Cuaa - [CODICE FISCALE/PARTITA IVA]'],
    [],
    ['Denominazione - [NOME AZIENDA/PROPRIETARIO]'],
    [],
    [],
    ['Comune', 'Cod.Naz.', 'Foglio', 'Part.', 'Sup.Cat.(mq)', 'Sup.Util.(mq)', 'Macrouso', 'Qualita', 'Destinazione d\'uso', 'Varieta', 'Conduz.'],
    ['ESEMPIO', 'A123', '10', '123', '5000', '4800', '666-SEMINATIVO', 'GRANO', 'AGRICOLO', 'DURO', 'PROPRIETA'],
    ['ESEMPIO', 'A123', '10', '124', '3000', '2900', '650-BOSCO', 'BOSCO MISTO', 'FORESTALE', '', 'PROPRIETA'],
    ['', '', '', '', '', '', '', '', '', '', ''],
    ['Note: Compilare con i dati reali delle particelle catastali']
  ];
  
  const ws = XLSX.utils.aoa_to_sheet(ws_data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Parcelle');
  
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

// ========================================================================
// INTEGRATED CARBON FARMING CALCULATOR (from duplicate system)
// ========================================================================

// Interface for CO2 calculation results (EUFD2025-001 compliant)
interface CO2CalculationResult {
  co2Base: number;
  co2AfterBuffer: number;
  co2Certifiable: number;
  calculationType: 'per_hectare' | 'per_tree';
  formula: string;
  details: {
    rate: number;
    unit: string;
    quantity: number;
    bufferDeduction: number;
    guaranteeFundDeduction: number;
  };
}

// Get calculation type based on crop category AND specific crop type
function getCalculationType(cropCategory: string, cropType?: string): 'per_hectare' | 'per_tree' {
  // VIGNETO ist eine Ausnahme - immer pro Hektar, auch wenn arboree!
  if (cropType && cropType.toLowerCase() === 'vigneto') {
    return 'per_hectare';
  }
  // Auch CAFFÈ und NOCCIOLO sind pro Hektar
  if (cropType && ['caffè', 'caffe', 'nocciolo'].includes(cropType.toLowerCase())) {
    return 'per_hectare';
  }
  return cropCategory === 'arboree' ? 'per_tree' : 'per_hectare';
}

// INTEGRATED CARBON FARMING CALCULATOR CLASS
export class CarbonFarmingCalculator {
  /**
   * Calculate CO2 absorption for a parcel according to EUFD2025-001
   * Uses the EUFD2025 rates, not the original semantic rates
   */
  calculateParcelCO2(parcel: {
    cropType: string;
    cropCategory: string;
    surfaceHa?: number | string | null;
    treeCount?: number | null;
    plantCount?: number | null;
    rowSpacingM?: number | null;
    plantSpacingM?: number | null;
  }): CO2CalculationResult | null {
    // Use EUFD exact matching
    const cropRecognition = recognizeCrop(parcel.cropType);
    
    if (!cropRecognition.cropKey) {
      console.warn(`No EUFD mapping found for crop type: ${parcel.cropType}`);
      return null;
    }
    
    const rate = getCO2BaseRate(cropRecognition.cropKey);
    const categoryKey = cropRecognition.cropCategory || parcel.cropCategory;

    const calculationType = getCalculationType(parcel.cropCategory, parcel.cropType);
    let co2Base = 0;
    let quantity = 0;
    let unit = '';
    let formula = '';

    if (calculationType === 'per_tree') {
      // NEU: Berechnung aus Baumabständen wenn vorhanden
      let trees = parcel.treeCount || parcel.plantCount || 0;
      
      // Wenn Abstände gegeben sind und keine direkte Baumzahl, berechne sie
      if (!trees && parcel.rowSpacingM && parcel.plantSpacingM && parcel.surfaceHa) {
        const hectares = typeof parcel.surfaceHa === 'string' 
          ? parseFloat(parcel.surfaceHa) 
          : (parcel.surfaceHa || 0);
        const areaM2 = hectares * 10000; // Hektar zu m²
        const spacingM2 = parcel.rowSpacingM * parcel.plantSpacingM;
        trees = Math.floor(areaM2 / spacingM2);
        console.log(`Berechnet: ${areaM2} m² / (${parcel.rowSpacingM}m × ${parcel.plantSpacingM}m) = ${trees} Bäume`);
      }
      
      quantity = trees;
      unit = 'trees';
      
      // Rate ist bereits in Tonnen pro Baum!
      co2Base = trees * rate;
      formula = `${trees} trees × ${rate} t/tree/year`;
    } else {
      // Per hectare calculation
      const hectares = typeof parcel.surfaceHa === 'string' 
        ? parseFloat(parcel.surfaceHa) 
        : (parcel.surfaceHa || 0);
      
      quantity = hectares;
      unit = 'ha';
      
      // Rate is already in tonnes/ha/year
      co2Base = hectares * rate;
      formula = `${hectares.toFixed(4)} ha × ${rate} tonnes/ha/year`;
    }

    // Apply EUFD2025-001 deductions
    const bufferDeduction = co2Base * 0.02; // 2% safety buffer
    const co2AfterBuffer = co2Base - bufferDeduction;
    
    const guaranteeFundDeduction = co2AfterBuffer * 0.05; // 5% guarantee fund
    const co2Certifiable = co2AfterBuffer - guaranteeFundDeduction;

    return {
      co2Base: Math.round(co2Base * 10000) / 10000, // 4 decimal places
      co2AfterBuffer: Math.round(co2AfterBuffer * 10000) / 10000,
      co2Certifiable: Math.round(co2Certifiable * 10000) / 10000,
      calculationType,
      formula,
      details: {
        rate,
        unit,
        quantity,
        bufferDeduction: Math.round(bufferDeduction * 10000) / 10000,
        guaranteeFundDeduction: Math.round(guaranteeFundDeduction * 10000) / 10000
      }
    };
  }

  /**
   * Calculate total CO2 for a project (sum of all parcels)
   */
  calculateProjectTotalCO2(parcels: Array<{
    co2Base?: number | string | null;
    co2AfterBuffer?: number | string | null;
    co2Certifiable?: number | string | null;
  }>): {
    totalCo2Base: number;
    totalCo2AfterBuffer: number;
    totalCo2Certifiable: number;
    parcelCount: number;
  } {
    let totalCo2Base = 0;
    let totalCo2AfterBuffer = 0;
    let totalCo2Certifiable = 0;
    let parcelCount = 0;

    for (const parcel of parcels) {
      if (parcel.co2Base) {
        const base = typeof parcel.co2Base === 'string' 
          ? parseFloat(parcel.co2Base) 
          : parcel.co2Base;
        totalCo2Base += base;
        parcelCount++;
      }
      
      if (parcel.co2AfterBuffer) {
        const afterBuffer = typeof parcel.co2AfterBuffer === 'string'
          ? parseFloat(parcel.co2AfterBuffer)
          : parcel.co2AfterBuffer;
        totalCo2AfterBuffer += afterBuffer;
      }
      
      if (parcel.co2Certifiable) {
        const certifiable = typeof parcel.co2Certifiable === 'string'
          ? parseFloat(parcel.co2Certifiable)
          : parcel.co2Certifiable;
        totalCo2Certifiable += certifiable;
      }
    }

    return {
      totalCo2Base: Math.round(totalCo2Base * 100) / 100, // 2 decimal places for totals
      totalCo2AfterBuffer: Math.round(totalCo2AfterBuffer * 100) / 100,
      totalCo2Certifiable: Math.round(totalCo2Certifiable * 100) / 100,
      parcelCount
    };
  }

  /**
   * Update parcel with calculated CO2 values
   */
  enrichParcelWithCO2(parcel: any): any {
    const calculation = this.calculateParcelCO2(parcel);
    
    if (!calculation) {
      return parcel;
    }

    return {
      ...parcel,
      calculationType: calculation.calculationType,
      co2Base: calculation.co2Base.toString(),
      co2AfterBuffer: calculation.co2AfterBuffer.toString(),
      co2Certifiable: calculation.co2Certifiable.toString(),
      co2AbsorptionRate: calculation.details.rate.toString(),
      annualCO2Absorption: calculation.co2Certifiable // Use certifiable as the final annual value
    };
  }

  /**
   * Get CO2 rate information for a crop type
   */
  getCO2RateInfo(cropType: string, cropCategory: string): {
    rate: number;
    unit: string;
    calculationType: 'per_hectare' | 'per_tree';
  } | null {
    // Use EUFD exact matching
    const cropRecognition = recognizeCrop(cropType);
    
    if (!cropRecognition.cropKey) {
      return null;
    }
    
    const rate = getCO2BaseRate(cropRecognition.cropKey);

    const calculationType = getCalculationType(cropCategory, cropType);
    const unit = calculationType === 'per_tree' ? 'kg/tree/year' : 'tonnes/ha/year';

    return {
      rate,
      unit,
      calculationType
    };
  }

  /**
   * Validate if manual tree count is needed
   */
  needsTreeCount(cropCategory: string): boolean {
    return cropCategory === 'arboree';
  }
}

// Export singleton instance for compatibility with routes.ts
export const carbonFarmingCalculator = new CarbonFarmingCalculator();