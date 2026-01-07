/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║                                                                           ║
 * ║               ITALIAN SIAN/AGEA MACROUSO CODE MAPPINGS                   ║
 * ║                                                                           ║
 * ║          Legal Framework: SIAN, Fascicolo Aziendale, CAA Standards       ║
 * ║                                                                           ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 * 
 * SOURCE: Italian Agricultural Information System (SIAN)
 * CONTEXT: Fascicolo Aziendale - Piano Colturale Grafico (PCG)
 * 
 * These codes are used in official AGEA/CAA land-use declarations and must be
 * mapped to EUFD crop keys for CO2 calculations. The codes follow the format:
 * [3-digit code]-[Italian description]
 * 
 * LEGAL REFERENCES:
 * - SIAN (Sistema Informativo Agricolo Nazionale): sian.it
 * - AGEA (Agenzia per le Erogazioni in Agricoltura)
 * - CAA (Centri di Assistenza Agricola)
 * - Domanda Unica (GAP subsidy applications)
 * 
 * IMPORTANT:
 * - These mappings are based on observed Excel data from Fascicolo Aziendale exports
 * - Codes may vary by region and campaign year (Campagna 2024/2025)
 * - Official AGEA code lists should be requested annually from CAA partners
 * - This is an emergency mapping for production - will be replaced with official lists
 */

export interface MacrousoCodeMapping {
  code: string;                    // 3-digit SIAN/AGEA code
  description: string;              // Italian description after code
  eufdCropKey: string | null;      // Target EUFD crop key (null for excluded land)
  confidence: 'exact' | 'approximate' | 'fallback';
  notes?: string;                  // Mapping rationale
  source: string;                  // Where this mapping comes from
}

/**
 * MACROUSO → EUFD CROP MAPPINGS
 * 
 * Based on observed codes in production Excel files (October 2025)
 * These codes appear in the MACROUSO and QUALITA columns of Fascicolo Aziendale data
 */
export const MACROUSO_CODE_MAPPINGS: MacrousoCodeMapping[] = [
  // ============================================================================
  // FOREST & WOODLAND CODES
  // ============================================================================
  {
    code: '650',
    description: 'BOSCO',
    eufdCropKey: 'boschi',
    confidence: 'exact',
    notes: 'Forest/woodland - direct match to EUFD boschi category',
    source: 'Excel: brogliaccio chiarelli (31 occurrences)'
  },
  
  // ============================================================================
  // AGRICULTURAL LAND CODES  
  // ============================================================================
  {
    code: '666',
    description: 'SEMINATIVO',
    eufdCropKey: 'frumento',
    confidence: 'fallback',
    notes: 'Generic arable land - using frumento as safe default (same as existing logic)',
    source: 'Excel: brogliaccio chiarelli (24 occurrences), ITALIAN_CROP_NAME_VARIANTS'
  },
  
  {
    code: '651',
    description: 'COLTIVAZIONI ARBOREE SPECIALIZZATE',
    eufdCropKey: 'frutteto',
    confidence: 'approximate',
    notes: 'Specialized tree crops - mapping to generic fruit orchard',
    source: 'Excel: multiple files (220 occurrences)'
  },
  
  // ============================================================================
  // VEGETATION & PASTURE CODES
  // ============================================================================
  {
    code: '037',
    description: 'COPERTURA VEGETALE SPONTANEA',
    eufdCropKey: 'prato',
    confidence: 'approximate',
    notes: 'Spontaneous vegetation cover - mapping to meadow/grassland',
    source: 'Excel: multiple files (114 occurrences)'
  },
  
  {
    code: '638',
    description: 'PASCOLO SENZA TARA',
    eufdCropKey: 'prato_pascolo',
    confidence: 'exact',
    notes: 'Pasture without waste land - direct match to EUFD prato_pascolo',
    source: 'Excel: brogliaccio chiarelli (6 occurrences)'
  },
  
  {
    code: '659',
    description: 'PASCOLO CON TARA FINO AL 20%',
    eufdCropKey: 'prato_pascolo',
    confidence: 'approximate',
    notes: 'Pasture with up to 20% waste land - still usable pasture',
    source: 'Excel: brogliaccio chiarelli (7 occurrences)'
  },
  
  {
    code: '770',
    description: 'AREA NON PASCOLABILE',
    eufdCropKey: null,
    confidence: 'exact',
    notes: 'Non-grazeable area - should be excluded from CO2 calculations (set to null)',
    source: 'Excel: brogliaccio chiarelli (49 occurrences)'
  },
  
  // ============================================================================
  // WASTE & UNPRODUCTIVE LAND
  // ============================================================================
  {
    code: '780',
    description: 'TARE',
    eufdCropKey: null,
    confidence: 'exact',
    notes: 'Waste land / unproductive areas - should be excluded (set to null)',
    source: 'Excel: brogliaccio chiarelli (154 occurrences)'
  },
  
  // ============================================================================
  // NON-AGRICULTURAL CODES
  // ============================================================================
  {
    code: '660',
    description: 'MANUFATTI',
    eufdCropKey: null,
    confidence: 'exact',
    notes: 'Buildings/structures - not agricultural land, exclude from calculations',
    source: 'Excel: multiple files (25 occurrences)'
  },
  
  {
    code: '690',
    description: 'ACQUE',
    eufdCropKey: null,
    confidence: 'exact',
    notes: 'Water bodies - not agricultural land, exclude from calculations',
    source: 'Excel: multiple files (20 occurrences)'
  },
  
  // ============================================================================
  // MIXED USE CODES
  // ============================================================================
  {
    code: '044',
    description: 'MISTO',
    eufdCropKey: 'frumento',
    confidence: 'fallback',
    notes: 'Mixed use - using frumento as default until more specific data available',
    source: 'Excel: multiple files (69 occurrences)'
  },
  
  {
    code: '038',
    description: 'INCLUSO/ADIACENTE AL SEMINATIVO',
    eufdCropKey: 'frumento',
    confidence: 'fallback',
    notes: 'Included/adjacent to arable land - treating as arable',
    source: 'Excel: brogliaccio chiarelli (2 occurrences)'
  }
];

/**
 * Quick lookup map: Code → EUFD Crop Key
 * Built from MACROUSO_CODE_MAPPINGS for fast resolution
 */
export const MACROUSO_LOOKUP = new Map<string, string | null>(
  MACROUSO_CODE_MAPPINGS.map(m => [m.code, m.eufdCropKey])
);

/**
 * Quick lookup map: Description → EUFD Crop Key
 * For matching descriptions after code removal (e.g., "780-TARE" → "TARE")
 */
export const MACROUSO_DESC_LOOKUP = new Map<string, string | null>(
  MACROUSO_CODE_MAPPINGS.map(m => [m.description.toLowerCase(), m.eufdCropKey])
);

/**
 * Calculate Levenshtein distance between two strings (for typo detection)
 */
function levenshteinDistance(str1: string, str2: string): number {
  const s1 = str1.toLowerCase();
  const s2 = str2.toLowerCase();
  
  const matrix = Array(s2.length + 1).fill(null).map(() => Array(s1.length + 1).fill(0));
  
  for (let i = 0; i <= s1.length; i++) matrix[0][i] = i;
  for (let j = 0; j <= s2.length; j++) matrix[j][0] = j;
  
  for (let j = 1; j <= s2.length; j++) {
    for (let i = 1; i <= s1.length; i++) {
      if (s1[i - 1] === s2[j - 1]) {
        matrix[j][i] = matrix[j - 1][i - 1];
      } else {
        matrix[j][i] = Math.min(
          matrix[j - 1][i] + 1,    // deletion
          matrix[j][i - 1] + 1,    // insertion
          matrix[j - 1][i - 1] + 1 // substitution
        );
      }
    }
  }
  
  return matrix[s2.length][s1.length];
}

/**
 * Calculate similarity score between two strings (0-1)
 * Higher score = more similar
 * 
 * Multi-strategy approach:
 * 1. Exact match → 1.0
 * 2. Substring match → length ratio
 * 3. Word overlap → Jaccard similarity
 * 4. Character similarity → Levenshtein-based
 */
function calculateSimilarity(str1: string, str2: string): number {
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();
  
  // Exact match
  if (s1 === s2) return 1.0;
  
  // Check if one contains the other (for partial matches)
  if (s1.includes(s2) || s2.includes(s1)) {
    const shorter = s1.length < s2.length ? s1 : s2;
    const longer = s1.length >= s2.length ? s1 : s2;
    return shorter.length / longer.length;
  }
  
  // Word overlap scoring (Jaccard similarity)
  const words1 = s1.split(/\s+/);
  const words2 = s2.split(/\s+/);
  
  // For each word in input, find best match in description
  let wordMatchScore = 0;
  for (const w1 of words1) {
    let bestWordMatch = 0;
    for (const w2 of words2) {
      // Character-level similarity for typo tolerance
      const distance = levenshteinDistance(w1, w2);
      const maxLen = Math.max(w1.length, w2.length);
      const similarity = 1 - (distance / maxLen);
      bestWordMatch = Math.max(bestWordMatch, similarity);
    }
    wordMatchScore += bestWordMatch;
  }
  
  // Average word match score
  const avgWordScore = wordMatchScore / words1.length;
  
  // Also compute simple Jaccard for word sets
  const set1 = new Set(words1);
  const set2 = new Set(words2);
  const intersection = new Set([...set1].filter(w => set2.has(w)));
  const union = new Set([...set1, ...set2]);
  const jaccardScore = intersection.size / union.size;
  
  // Return the maximum of both approaches (more lenient)
  return Math.max(avgWordScore, jaccardScore);
}

/**
 * Resolve a SIAN/AGEA macrouso code or description to EUFD crop key
 * 
 * FUZZY MATCHING: Case-insensitive, flexible delimiters, partial matches
 * 
 * @param input - Either full "XXX-DESCRIPTION" or just "DESCRIPTION" or code "XXX"
 * @returns EUFD crop key or null if not agricultural land
 * 
 * Examples:
 * - "650-BOSCO" → "boschi" (exact)
 * - "650 BOSCO" → "boschi" (flexible delimiter)
 * - "650" → "boschi" (code only)
 * - "780-TARE" → null (waste land)
 * - "COPERTURA VEGETALE" → "prato" (partial match)
 * - "copertura vegatale spontanea" → "prato" (fuzzy match with typo)
 */
export function resolveMacrousoCode(input: string): string | null | undefined {
  if (!input || input.trim() === '') {
    return undefined; // Not a macrouso code
  }

  const normalized = input.toLowerCase().trim();
  
  // STAGE 1: STRICT CODE MATCHING (XXX- or XXX)
  // Try to extract 3-digit code with flexible delimiters (-, space, etc.)
  const codeMatch = normalized.match(/^(\d{3})[\s\-]*/);
  
  if (codeMatch) {
    const code = codeMatch[1];
    if (MACROUSO_LOOKUP.has(code)) {
      console.log(`✅ MACROUSO CODE MATCH: "${input}" → ${code} → "${MACROUSO_LOOKUP.get(code)}"`);
      return MACROUSO_LOOKUP.get(code)!;
    }
  }
  
  // STAGE 2: FUZZY DESCRIPTION MATCHING
  // Only proceed if input has no code OR if we want to try description matching
  // Remove any leading 3-digit code for description matching
  const withoutCode = normalized.replace(/^\d{3}[\s\-]*/, '').trim();
  
  if (withoutCode.length > 2) { // At least 3 chars to avoid false positives
    let bestMatch: { key: string | null, score: number } | null = null;
    
    for (const mapping of MACROUSO_CODE_MAPPINGS) {
      const score = calculateSimilarity(withoutCode, mapping.description);
      
      // Accept matches with score >= 0.5 (50% similarity)
      // Lowered from 0.6 to catch more typos and variations
      if (score >= 0.5 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { key: mapping.eufdCropKey, score };
      }
    }
    
    if (bestMatch) {
      console.log(`✅ MACROUSO FUZZY MATCH: "${input}" → "${bestMatch.key}" (score: ${bestMatch.score.toFixed(2)})`);
      return bestMatch.key;
    }
  }
  
  // STAGE 3: JUST A 3-DIGIT CODE?
  if (/^\d{3}$/.test(normalized)) {
    if (MACROUSO_LOOKUP.has(normalized)) {
      return MACROUSO_LOOKUP.get(normalized)!;
    }
    // Is a 3-digit code but not in our mapping
    return undefined;
  }
  
  return undefined; // Not a macrouso code
}

/**
 * Get detailed mapping info for a macrouso code (for logging/audit)
 */
export function getMacrousoMappingInfo(input: string): MacrousoCodeMapping | null {
  const normalized = input.toLowerCase().trim();
  
  // Extract code if present
  const codeMatch = normalized.match(/^(\d{3})-/);
  const code = codeMatch ? codeMatch[1] : normalized;
  
  return MACROUSO_CODE_MAPPINGS.find(m => m.code === code) || null;
}
