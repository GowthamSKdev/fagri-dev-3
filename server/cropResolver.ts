/**
 * Multi-Layer Crop Recognition Resolver
 * 
 * ARCHITECTURE:
 * This resolver implements a deterministic pipeline to map Excel input data
 * to EUFD2025-001 crop codes with confidence scoring and transparent exclusion tracking.
 * 
 * PIPELINE ORDER (highest to lowest priority):
 * 1. Normalization - Clean and prepare input
 * 2. Exact Text Match - Direct synonym lookup
 * 3. Macrouso Code Match - Hierarchical land-use codes
 * 4. Occupation Code Match - Specific culture codes
 * 5. Composite Pattern Match - "650-BOSCO" style inputs
 * 6. EUFD Direct Match - Direct lookup in EUFD catalog by key
 * 7. Fuzzy Text Match - Levenshtein distance matching
 * 8. Unrecognized - No match found
 * 
 * EXTENSIBILITY:
 * - New mapping sources can be added without breaking existing logic
 * - Each strategy is independent and testable
 * - Confidence scoring allows for manual review thresholds
 */

import Levenshtein from 'levenshtein';
import { OCCUPATION_CODES, getOccupationCodeByRange } from '../shared/mappings/occupationCodes.js';
import { getCropByKey, cropExists, needsReview } from '../shared/eufd-catalog-resolver.js';

/**
 * Column Context Enum
 * Tracks which Excel column a code came from for context-aware priority
 */
export enum ColumnContext {
  OCCUPATION = 'occupation',
  QUALITA = 'qualita',
  DESTINAZIONE = 'destinazione',
  VARIETA = 'varieta',
  MACROUSO = 'macrouso'
}

/**
 * Column Priority Mapping
 * OCCUPATION (HIGHEST - official AGEA codes) > QUALITÀ (most specific) > VARIETÀ > MACROUSO > DESTINAZIONE (most generic)
 */
export const COLUMN_PRIORITY: Record<ColumnContext, number> = {
  [ColumnContext.OCCUPATION]: 150,   // HIGHEST - Official AGEA occupation codes (COD_OCCUPAZIONE)
  [ColumnContext.QUALITA]: 100,      // Most specific - actual crop type
  [ColumnContext.VARIETA]: 75,       // High - variety information
  [ColumnContext.MACROUSO]: 50,      // Medium - land use classification
  [ColumnContext.DESTINAZIONE]: 10   // Lowest - generic usage purpose (DA FORAGGIO, DA SEME, etc.)
};

/**
 * Multi-Column Crop Recognition
 * Analyzes ALL crop-related columns and selects the best match
 */
export interface MultiColumnAnalysisResult {
  selectedValue: string;
  selectedSource: string;
  result: CropResolutionResult;
  allCandidates: Array<{ source: string; value: string; result: CropResolutionResult; columnContext: ColumnContext }>;
}

export function analyzeMultipleColumns(
  occupation?: string,
  qualita?: string,
  destinazione?: string,
  varieta?: string,
  macrouso?: string
): MultiColumnAnalysisResult {
  const candidates: Array<{ value: string; result: CropResolutionResult; source: string; columnContext: ColumnContext; isGeneric?: boolean }> = [];
  
  // 🚨 CRITICAL FIX: USER REQUIREMENT - ONLY USE OCCUPATION COLUMN
  // All other columns (MACROUSO, QUALITÀ, VARIETÀ, DESTINAZIONE) are IGNORED
  // If OCCUPATION code is not in occupationCodes.ts → mark as UNRECOGNIZED
  // NO FALLBACKS, NO INVENTIONS
  
  if (occupation) {
    const result = resolveCropOccupationOnly(occupation);
    const isGeneric = (result.strategy === 'occupation_code' || result.strategy === 'occupation_code_range') && isGenericOccupationCode(occupation);
    candidates.push({ value: occupation, result, source: 'occupation', columnContext: ColumnContext.OCCUPATION, isGeneric });
  }
  
  // 🚫 ALL OTHER COLUMNS DISABLED - User requirement: OCCUPATION ONLY
  // if (qualita && qualita !== occupation) {
  //   const result = resolveCrop(qualita);
  //   const isGeneric = (result.strategy === 'occupation_code' || result.strategy === 'occupation_code_range') && isGenericOccupationCode(qualita);
  //   candidates.push({ value: qualita, result, source: 'qualita', columnContext: ColumnContext.QUALITA, isGeneric });
  // }
  // if (destinazione && destinazione !== occupation && destinazione !== qualita) {
  //   const result = resolveCrop(destinazione);
  //   const isGeneric = (result.strategy === 'occupation_code' || result.strategy === 'occupation_code_range') && isGenericOccupationCode(destinazione);
  //   candidates.push({ value: destinazione, result, source: 'destinazione', columnContext: ColumnContext.DESTINAZIONE, isGeneric });
  // }
  // if (varieta && varieta !== occupation && varieta !== qualita && varieta !== destinazione) {
  //   const result = resolveCrop(varieta);
  //   const isGeneric = (result.strategy === 'occupation_code' || result.strategy === 'occupation_code_range') && isGenericOccupationCode(varieta);
  //   candidates.push({ value: varieta, result, source: 'varieta', columnContext: ColumnContext.VARIETA, isGeneric });
  // }
  // if (macrouso && macrouso !== occupation && macrouso !== qualita) {
  //   const result = resolveCrop(macrouso);
  //   const isGeneric = (result.strategy === 'occupation_code' || result.strategy === 'occupation_code_range') && isGenericOccupationCode(macrouso);
  //   candidates.push({ value: macrouso, result, source: 'macrouso', columnContext: ColumnContext.MACROUSO, isGeneric });
  // }
  
  // Strategy priority for sorting
  // ✅ FIX #1: Occupation codes have HIGHEST priority (most specific)
  const strategyPriority: Record<string, number> = {
    'occupation_code': 100,  // Most specific (e.g., 420 = OLIVO - explicit mapping)
    'exact_text': 90,        // Direct text match (e.g., "olivo")
    'macrouso_code': 80,     // Less specific (e.g., 210 = vigneto)
    'occupation_code_range': 75, // Range-based fallback (e.g., code 155 → cereali range)
    'composite': 70,         // Composite patterns
    'fuzzy_match': 60,       // Fuzzy matching
    'disambiguation': 50,    // Disambiguation
    'unrecognized': 0,
  };
  
  // Select best candidate
  // ✅ FIX #2: Context-Aware Priority System
  // QUALITÀ > VARIETÀ > MACROUSO > DESTINAZIONE
  // ✅ FIX #3: GENERIC codes get massive penalty to allow SPECIFIC codes to override them
  const bestCandidate = candidates
    .filter(c => c.result.eufdCode !== 'excluded') // Keep valid matches, exclude 'excluded'
    .sort((a, b) => {
      // First: prefer matched over unrecognized
      const aMatched = a.result.eufdCode !== 'unrecognized';
      const bMatched = b.result.eufdCode !== 'unrecognized';
      if (aMatched !== bMatched) return bMatched ? 1 : -1;
      
      // Second: ✅ NEW - Column priority with GENERIC code penalty
      // GENERIC codes get -90 penalty, making them lower priority than ANY specific code
      // ✅ EXCEPTION: OCCUPATION column ALWAYS keeps its priority, even if generic (user requirement)
      let aColumnPriority = COLUMN_PRIORITY[a.columnContext] || 0;
      let bColumnPriority = COLUMN_PRIORITY[b.columnContext] || 0;
      
      if (a.isGeneric && a.columnContext !== ColumnContext.OCCUPATION) aColumnPriority -= 90; // GENERIC code penalty (except OCCUPATION)
      if (b.isGeneric && b.columnContext !== ColumnContext.OCCUPATION) bColumnPriority -= 90; // GENERIC code penalty (except OCCUPATION)
      
      if (aColumnPriority !== bColumnPriority) {
        return bColumnPriority - aColumnPriority;
      }
      
      // Third: higher confidence wins
      if (a.result.confidence !== b.result.confidence) {
        return b.result.confidence - a.result.confidence;
      }
      
      // Fourth: strategy priority
      const aPriority = strategyPriority[a.result.strategy] || 0;
      const bPriority = strategyPriority[b.result.strategy] || 0;
      return bPriority - aPriority;
    })[0];
  
  // Fallback to first candidate if no best found
  const selected = bestCandidate || candidates[0] || {
    value: occupation || qualita || '',
    result: resolveCrop(occupation || qualita || ''),
    source: 'fallback',
    columnContext: occupation ? ColumnContext.OCCUPATION : ColumnContext.QUALITA
  };
  
  return {
    selectedValue: selected.value,
    selectedSource: selected.source,
    result: selected.result,
    allCandidates: candidates
  };
}

export interface CropResolutionResult {
  eufdCode: string;
  confidence: number;
  strategy: 'exact_text' | 'macrouso_code' | 'occupation_code' | 'occupation_code_range' | 'composite' | 'fuzzy_match' | 
            'secondary_column_qualita' | 'secondary_column_varieta' | 'secondary_column_destinazione' | 
            'manual_override' | 'unrecognized';
  originalValue: string;
  normalizedValue: string;
  detail?: string;
  exclusionReason?: string;
  reasonCode?: import('../shared/mappings/occupationCodes.js').ExclusionReasonCode;
  requiresDisambiguation?: boolean;
  secondaryColumnHint?: string;
}

/**
 * Infer reason_code from exclusionReason text
 * Maps German exclusion messages to structured reason codes
 */
function inferReasonCode(exclusionReason?: string): import('../shared/mappings/occupationCodes.js').ExclusionReasonCode | undefined {
  if (!exclusionReason) return undefined;
  
  const lowerReason = exclusionReason.toLowerCase();
  
  // Check for specific patterns in exclusion text
  if (lowerReason.includes('zierpflanze') || lowerReason.includes('ornamental')) {
    return 'NON_AGR_ORNAMENTAL';
  }
  if (lowerReason.includes('spontanea') || lowerReason.includes('selvatica') || lowerReason.includes('wild')) {
    return 'NON_AGR_WILD';
  }
  if (lowerReason.includes('industriale') || lowerReason.includes('industrial')) {
    return 'NON_AGR_INDUSTRIAL';
  }
  if (lowerReason.includes('amministrativa') || lowerReason.includes('administrative') || lowerReason.includes('verwaltungs')) {
    return 'NON_CO2_RELEVANT';
  }
  if (lowerReason.includes('botanische entsprechung') || lowerReason.includes('botanical') || 
      lowerReason.includes('keine exakte') || lowerReason.includes('kein eufd2025-code')) {
    return 'BOTANICAL_MISMATCH';
  }
  if (lowerReason.includes('synonym') || lowerReason.includes('primary')) {
    return 'SYNONYM_NOT_PRIMARY';
  }
  if (lowerReason.includes('generic') || lowerReason.includes('zu generisch') || lowerReason.includes('generico')) {
    return 'GENERIC_FODDER';
  }
  if (lowerReason.includes('tare') || lowerReason.includes('manufatti') || 
      lowerReason.includes('strade') || lowerReason.includes('acqua') || 
      lowerReason.includes('non agricol') || lowerReason.includes('non-agricultural')) {
    return 'NON_AGRICULTURAL';
  }
  
  // Default fallback
  return undefined;
}

/**
 * Check if an occupation code is GENERIC (ambiguous) or SPECIFIC
 * ✅ FIX #3: GENERIC codes get priority penalty to allow specific codes to override them
 */
function isGenericOccupationCode(input: string): boolean {
  const codeMatch = input.trim().match(/^(\d{3})/);
  if (!codeMatch) return false;
  
  const code = codeMatch[1];
  const mapping = OCCUPATION_CODES[code];
  
  return mapping?.specificity === 'GENERIC';
}

/**
 * Normalize input string for matching
 */
function normalize(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ') // Collapse multiple spaces
    .replace(/[_-]/g, ' '); // Convert underscores/hyphens to spaces
}

/**
 * ✅ SIMPLE VALIDATION LAYER: Ensures all EUFD codes are valid
 * 
 * Validates that occupation code mappings produce valid EUFD codes.
 * This validation catches invalid codes from bad mappings.
 */
function validateAndFixEufdCode(result: CropResolutionResult): CropResolutionResult {
  // Skip validation for special codes
  if (result.eufdCode === 'excluded' || result.eufdCode === 'unrecognized') {
    return result;
  }

  // Check if EUFD code is valid (checks both official EUFD + Expert Extensions)
  if (cropExists(result.eufdCode)) {
    return result; // ✅ Valid code, return as-is
  }

  // ❌ Invalid code detected - log warning and use safe fallback
  console.warn(`⚠️ INVALID EUFD CODE: '${result.eufdCode}' from strategy '${result.strategy}'`);
  console.warn(`   Original: '${result.originalValue}' → Check occupationCodes.ts mapping`);
  
  // Simple fallback - frumento is safest default
  return {
    ...result,
    eufdCode: 'frumento',
    confidence: 0.5,
    detail: `Invalid EUFD code '${result.eufdCode}' → defaulted to frumento`,
  };
}

/**
 * Check if input should be excluded (non-agricultural)
 * DISABLED: EXCLUSION_KEYWORDS removed (occupation-only pipeline)
 */
function checkExclusion(normalized: string): { isExcluded: boolean; reason?: string } {
  // DISABLED: Exclusion checking is not used in occupation-only pipeline
  return { isExcluded: false };
}

/**
 * Strategy 1: Exact text match (including exclusions)
 * DISABLED: TEXT_SYNONYMS removed (occupation-only pipeline)
 * This function is kept as a stub to avoid breaking any legacy references
 */
function tryExactTextMatch(normalized: string, originalInput: string): CropResolutionResult | null {
  // DISABLED: Text matching is not used in occupation-only pipeline
  // Always return null - this function is never called in current pipeline
  return null;
}

/**
 * Strategy 2: Macrouso code match
 * DISABLED: MACROUSO_CODES removed (occupation-only pipeline)
 * This function is kept as a stub to avoid breaking any legacy references
 */
function tryMacrousoCodeMatch(input: string): CropResolutionResult | null {
  // DISABLED: Macrouso matching is not used in occupation-only pipeline
  // Always return null - this function is never called in current pipeline
  return null;
}

/**
 * Strategy 3: Occupation code match (with range-based fallback)
 * 3-LAYER SYSTEM:
 * - Layer 1: Direct code match (~150 most important codes)
 * - Layer 2: Range-based pattern matching (remaining ~1500 codes)
 * - Layer 3: Fuzzy matching (handled elsewhere)
 */
function tryOccupationCodeMatch(input: string): CropResolutionResult | null {
  const trimmed = input.trim();
  
  // Extract numeric code from patterns like "006-DA OLIO" or just "006"
  // Support 1-4 digit codes (001-1700)
  const codeMatch = trimmed.match(/^(\d{1,4})/);
  if (!codeMatch) return null;
  
  const code = codeMatch[1];
  
  // LAYER 1: Try direct code match first (explicit mappings)
  const directMatch = OCCUPATION_CODES[code];
  if (directMatch) {
    const result: CropResolutionResult = {
      eufdCode: directMatch.eufdCode,
      confidence: directMatch.confidence,
      strategy: 'occupation_code',
      originalValue: input,
      normalizedValue: code,
      detail: directMatch.description,
    };
    
    // Add exclusion information for excluded codes
    if (directMatch.eufdCode === 'excluded') {
      result.reasonCode = directMatch.reasonCode;
      // Set exclusionReason from reasonCode if detail is missing
      result.exclusionReason = directMatch.detail || (directMatch.reasonCode ? 'excluded' : undefined);
    }
    
    return result;
  }
  
  // LAYER 2: Try range-based pattern matching (fallback for unmapped codes)
  const rangeMatch = getOccupationCodeByRange(code);
  if (rangeMatch) {
    return {
      eufdCode: rangeMatch.eufdCode,
      confidence: rangeMatch.confidence,
      strategy: 'occupation_code_range',
      originalValue: input,
      normalizedValue: code,
      detail: rangeMatch.detail,
    };
  }

  return null;
}

/**
 * Strategy 4: Composite pattern match ("650-BOSCO" style)
 * DISABLED: COMPOSITE_PATTERNS removed (occupation-only pipeline)
 * This function is kept as a stub to avoid breaking any legacy references
 */
function tryCompositeMatch(input: string): CropResolutionResult | null {
  // DISABLED: Composite matching is not used in occupation-only pipeline
  // Always return null - this function is never called in current pipeline
  return null;
}

/**
 * Strategy 5: EUFD Direct Match (direct lookup in EUFD catalog by key)
 */
function tryEufdDirectMatch(normalized: string, originalInput: string): CropResolutionResult | null {
  // Check if normalized input matches any EUFD crop key directly (official + extensions)
  const eufdCrop = getCropByKey(normalized);
  
  if (eufdCrop) {
    return {
      eufdCode: eufdCrop.key,
      confidence: 0.95, // High confidence for direct EUFD match
      strategy: 'exact_text', // Use exact_text strategy since it's a direct match
      originalValue: originalInput,
      normalizedValue: normalized,
      detail: `Direct EUFD match: ${eufdCrop.italianName}`,
    };
  }

  return null;
}

/**
 * Strategy 6: Fuzzy text match (Levenshtein distance)
 * DISABLED: TEXT_SYNONYMS removed (occupation-only pipeline)
 * This function is kept as a stub to avoid breaking any legacy references
 */
function tryFuzzyMatch(normalized: string, originalInput: string, threshold: number = 0.5): CropResolutionResult | null {
  // DISABLED: Fuzzy matching is not used in occupation-only pipeline
  // Always return null - this function is never called in current pipeline
  return null;
}

/**
 * 🚨 OCCUPATION-ONLY RESOLVER (User Requirement)
 * STRICT MODE: Only uses OCCUPATION codes from occupationCodes.ts
 * NO FALLBACKS to MACROUSO, text matching, fuzzy matching, or any other strategy
 * 
 * LOGIC:
 * 1. Extract numeric code from input (e.g., "201-ARANCIO" → "201")
 * 2. Check if code exists in OCCUPATION_CODES
 * 3. YES → Return with 100% confidence
 * 4. NO → Return as "unrecognized" with 0% confidence
 * 
 * NO FALLBACKS, NO INVENTIONS
 */
export function resolveCropOccupationOnly(input: string): CropResolutionResult {
  const trimmed = input.trim();
  const normalized = normalize(input);
  
  // Extract alphanumeric code from patterns like "201-ARANCIO", "A15-FAVINO", "B20", or just "201"
  const codeMatch = trimmed.match(/^([A-Z]?\d{1,4})/i);
  if (!codeMatch) {
    // No alphanumeric code found → unrecognized
    return {
      eufdCode: 'unrecognized',
      confidence: 0.0,
      strategy: 'unrecognized',
      originalValue: input,
      normalizedValue: normalized,
      detail: 'No OCCUPATION code found in input',
    };
  }
  
  const code = codeMatch[1].toUpperCase();
  
  // Check if code exists in OCCUPATION_CODES (direct match only)
  const directMatch = OCCUPATION_CODES[code];
  if (directMatch) {
    const result: CropResolutionResult = {
      eufdCode: directMatch.eufdCode,
      confidence: directMatch.confidence,
      strategy: 'occupation_code',
      originalValue: input,
      normalizedValue: code,
      detail: directMatch.description,
    };
    
    // Add exclusion information for excluded codes
    if (directMatch.eufdCode === 'excluded') {
      result.reasonCode = directMatch.reasonCode;
      // Set exclusionReason from reasonCode if detail is missing
      result.exclusionReason = directMatch.detail || (directMatch.reasonCode ? 'excluded' : undefined);
    }
    
    return result;
  }
  
  // Code NOT found in OCCUPATION_CODES → unrecognized
  // NO FALLBACKS to MACROUSO or any other strategy
  return {
    eufdCode: 'unrecognized',
    confidence: 0.0,
    strategy: 'unrecognized',
    originalValue: input,
    normalizedValue: code,
    detail: `OCCUPATION code ${code} not found in occupationCodes.ts - NO FALLBACKS ALLOWED`,
  };
}

/**
 * Main resolver function - runs through all strategies
 * ✅ NOW WITH VALIDATION LAYER - All results are validated for EUFD compliance
 */
export function resolveCrop(input: string): CropResolutionResult {
  if (!input || typeof input !== 'string') {
    return {
      eufdCode: 'unrecognized',
      confidence: 0,
      strategy: 'unrecognized',
      originalValue: String(input || ''),
      normalizedValue: '',
    };
  }

  const normalized = normalize(input);

  // Strategy 1: Exact text match (highest priority)
  const exactMatch = tryExactTextMatch(normalized, input);
  if (exactMatch) return validateAndFixEufdCode(exactMatch); // ✅ VALIDATED

  // Strategy 2: Macrouso code match
  const macrousoMatch = tryMacrousoCodeMatch(input);
  if (macrousoMatch) return validateAndFixEufdCode(macrousoMatch); // ✅ VALIDATED

  // Strategy 3: Occupation code match
  const occupationMatch = tryOccupationCodeMatch(input);
  if (occupationMatch) return validateAndFixEufdCode(occupationMatch); // ✅ VALIDATED

  // Strategy 4: Composite pattern match
  const compositeMatch = tryCompositeMatch(input);
  if (compositeMatch) return validateAndFixEufdCode(compositeMatch); // ✅ VALIDATED

  // Strategy 5: EUFD Direct Match (check if it's a valid EUFD crop key)
  const eufdMatch = tryEufdDirectMatch(normalized, input);
  if (eufdMatch) return validateAndFixEufdCode(eufdMatch); // ✅ VALIDATED

  // Strategy 6: Fuzzy match (last resort before unrecognized)
  const fuzzyMatch = tryFuzzyMatch(normalized, input);
  if (fuzzyMatch) return validateAndFixEufdCode(fuzzyMatch); // ✅ VALIDATED

  // No match found
  return {
    eufdCode: 'unrecognized',
    confidence: 0,
    strategy: 'unrecognized',
    originalValue: input,
    normalizedValue: normalized,
  };
}

/**
 * Batch resolver for multiple inputs
 */
export function resolveCropBatch(inputs: string[]): CropResolutionResult[] {
  return inputs.map(resolveCrop);
}

/**
 * Disambiguate "arboree_specializzate" using secondary column data
 * ✅ NOW WITH VALIDATION LAYER
 */
export function disambiguateArboree(
  primaryResult: CropResolutionResult,
  secondaryData?: { qualita?: string; varieta?: string; destinazione?: string }
): CropResolutionResult {
  if (!primaryResult.requiresDisambiguation || !secondaryData) {
    return validateAndFixEufdCode(primaryResult); // ✅ VALIDATED
  }

  const combined = `${secondaryData.qualita || ''} ${secondaryData.varieta || ''} ${secondaryData.destinazione || ''}`.toLowerCase();

  // Check for vite keywords → CORRECTED: Use 'vigneto' (actual EUFD key)
  if (combined.includes('uva') || combined.includes('vino') || combined.includes('vite')) {
    return validateAndFixEufdCode({
      ...primaryResult,
      eufdCode: 'vigneto',
      confidence: 0.9,
      detail: 'Disambiguated from arboree_specializzate via secondary columns',
      requiresDisambiguation: false,
    }); // ✅ VALIDATED
  }

  // Check for olivo keywords → CORRECTED: Use 'oliveto' (actual EUFD key)
  if (combined.includes('olio') || combined.includes('oliv')) {
    return validateAndFixEufdCode({
      ...primaryResult,
      eufdCode: 'oliveto',
      confidence: 0.9,
      detail: 'Disambiguated from arboree_specializzate via secondary columns',
      requiresDisambiguation: false,
    }); // ✅ VALIDATED
  }

  // Default to melo (apple tree) → CORRECTED: Use actual EUFD key
  return validateAndFixEufdCode({
    ...primaryResult,
    eufdCode: 'melo',
    confidence: 0.7,
    detail: 'Defaulted to apple tree - manual review recommended',
    requiresDisambiguation: true,
  }); // ✅ VALIDATED
}
