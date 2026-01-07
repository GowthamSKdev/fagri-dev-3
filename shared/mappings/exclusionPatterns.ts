/**
 * Exclusion Pattern Registry
 * Defines patterns for detecting non-cultivable land that should be excluded from CO2 calculations
 * 
 * Priority Order:
 * 1. Exact EUFD codes (770, 780, 690)
 * 2. Composite patterns (code + description)
 * 3. Keywords in text
 */

export interface ExclusionPattern {
  patternId: string;
  pattern: RegExp | string;
  matchType: 'exact' | 'regex' | 'contains';
  reason: {
    it: string;  // Italian reason
    de: string;  // German reason
    en: string;  // English reason
  };
  eufdCode: string;
  priority: number; // Lower = higher priority
}

/**
 * EUFD Exclusion Codes with comprehensive pattern matching
 * Based on SIAN classification system
 */
export const EXCLUSION_PATTERNS: ExclusionPattern[] = [
  // ========================================
  // PRIORITY 1: EXACT EUFD CODES
  // ========================================
  
  {
    patternId: 'EUFD_770',
    pattern: /^770$/i,
    matchType: 'regex',
    reason: {
      it: 'Uso non agricolo - Aree non coltivabili',
      de: 'Nicht landwirtschaftliche Nutzung - Nicht kultivierbare Flächen',
      en: 'Non-agricultural use - Non-cultivable areas'
    },
    eufdCode: '770',
    priority: 1
  },
  
  {
    patternId: 'EUFD_780',
    pattern: /^780$/i,
    matchType: 'regex',
    reason: {
      it: 'Tare - Elementi caratteristici del paesaggio',
      de: 'Tare - Landschaftselemente',
      en: 'Tare - Landscape elements'
    },
    eufdCode: '780',
    priority: 1
  },
  
  {
    patternId: 'EUFD_690',
    pattern: /^690$/i,
    matchType: 'regex',
    reason: {
      it: 'Acque - Superfici acquatiche',
      de: 'Gewässer - Wasserflächen',
      en: 'Water bodies'
    },
    eufdCode: '690',
    priority: 1
  },
  
  {
    patternId: 'EUFD_840',
    pattern: /^840$/i,
    matchType: 'regex',
    reason: {
      it: 'Uso non agricolo - Tare ed incolti',
      de: 'Nicht landwirtschaftliche Nutzung - Tare und Brachland',
      en: 'Non-agricultural use - Tare and fallow land'
    },
    eufdCode: '840',
    priority: 1
  },
  
  {
    patternId: 'EUFD_880',
    pattern: /^880$/i,
    matchType: 'regex',
    reason: {
      it: 'Uso non agricolo - Fabbricati',
      de: 'Nicht landwirtschaftliche Nutzung - Gebäude',
      en: 'Non-agricultural use - Buildings'
    },
    eufdCode: '880',
    priority: 1
  },

  // ========================================
  // PRIORITY 2: COMPOSITE PATTERNS (CODE + TEXT)
  // ========================================
  
  {
    patternId: 'COMPOSITE_770_AREA_NON_PASCOLABILE',
    pattern: /770.*(?:AREA NON PASCOLABILE|AREE NON COLTIVABILI|USO NON AGRICOLO)/i,
    matchType: 'regex',
    reason: {
      it: 'Area non pascolabile - Terreno non coltivabile',
      de: 'Nicht beweidbares Land - Nicht kultivierbares Gelände',
      en: 'Non-pasture area - Non-cultivable land'
    },
    eufdCode: '770',
    priority: 2
  },
  
  {
    patternId: 'COMPOSITE_780_TARE',
    pattern: /780.*(?:TARE|USO NON AGRICOLO)/i,
    matchType: 'regex',
    reason: {
      it: 'Tare - Superficie esclusa dalla coltivazione',
      de: 'Tare - Von der Bewirtschaftung ausgeschlossene Fläche',
      en: 'Tare - Area excluded from cultivation'
    },
    eufdCode: '780',
    priority: 2
  },
  
  {
    patternId: 'COMPOSITE_690_ACQUA',
    pattern: /690.*(?:ACQUA|ACQUE|FIUME|LAGO)/i,
    matchType: 'regex',
    reason: {
      it: 'Acque - Superficie acquatica',
      de: 'Gewässer - Wasserfläche',
      en: 'Water body'
    },
    eufdCode: '690',
    priority: 2
  },
  
  {
    patternId: 'COMPOSITE_840_TARE_INCOLTI',
    pattern: /840.*(?:TARE|INCOLTI|USO NON AGRICOLO)/i,
    matchType: 'regex',
    reason: {
      it: 'Tare ed incolti - Terreno non coltivato',
      de: 'Tare und Brachland - Unbebautes Land',
      en: 'Tare and fallow land'
    },
    eufdCode: '840',
    priority: 2
  },
  
  {
    patternId: 'COMPOSITE_880_FABBRICATI',
    pattern: /880.*(?:FABBRICATI|FABBRICATO|EDIFICIO|USO NON AGRICOLO)/i,
    matchType: 'regex',
    reason: {
      it: 'Fabbricati - Edificio sul terreno',
      de: 'Gebäude - Bauwerk auf dem Grundstück',
      en: 'Buildings - Structure on land'
    },
    eufdCode: '880',
    priority: 2
  },

  // ========================================
  // PRIORITY 3: TEXT-BASED KEYWORDS
  // ========================================
  
  {
    patternId: 'KEYWORD_TARE',
    pattern: /^TARE$/i,
    matchType: 'regex',
    reason: {
      it: 'Tare - Non utilizzabile per coltivazione',
      de: 'Tare - Nicht nutzbar für Anbau',
      en: 'Tare - Not usable for cultivation'
    },
    eufdCode: '780',
    priority: 3
  },
  
  {
    patternId: 'KEYWORD_AREA_NON_COLTIVABILE',
    pattern: /(?:AREA|AREE)\s+NON\s+(?:COLTIVABILE|COLTIVABILI|PASCOLABILE)/i,
    matchType: 'regex',
    reason: {
      it: 'Area non coltivabile',
      de: 'Nicht kultivierbare Fläche',
      en: 'Non-cultivable area'
    },
    eufdCode: '770',
    priority: 3
  },
  
  {
    patternId: 'KEYWORD_FABBRICATO',
    pattern: /^FABBRICATO$/i,
    matchType: 'regex',
    reason: {
      it: 'Fabbricato - Edificio',
      de: 'Gebäude',
      en: 'Building'
    },
    eufdCode: '780',
    priority: 3
  },
  
  {
    patternId: 'KEYWORD_STRADE',
    pattern: /^(?:STRADA|STRADE)$/i,
    matchType: 'regex',
    reason: {
      it: 'Strade - Infrastruttura viaria',
      de: 'Straßen - Verkehrsinfrastruktur',
      en: 'Roads - Infrastructure'
    },
    eufdCode: '780',
    priority: 3
  }
];

/**
 * Helper function to check if a cell value matches any exclusion pattern
 */
export function detectExclusion(cellValue: string): {
  isExcluded: boolean;
  pattern?: ExclusionPattern;
  matchedValue?: string;
} {
  if (!cellValue || cellValue.trim() === '') {
    return { isExcluded: false };
  }

  const normalized = cellValue.trim();

  // Sort by priority (lower = higher priority)
  const sortedPatterns = [...EXCLUSION_PATTERNS].sort((a, b) => a.priority - b.priority);

  for (const pattern of sortedPatterns) {
    let isMatch = false;

    if (pattern.matchType === 'exact') {
      isMatch = normalized.toLowerCase() === (pattern.pattern as string).toLowerCase();
    } else if (pattern.matchType === 'regex') {
      isMatch = (pattern.pattern as RegExp).test(normalized);
    } else if (pattern.matchType === 'contains') {
      isMatch = normalized.toLowerCase().includes((pattern.pattern as string).toLowerCase());
    }

    if (isMatch) {
      return {
        isExcluded: true,
        pattern,
        matchedValue: normalized
      };
    }
  }

  return { isExcluded: false };
}

/**
 * Scan all columns in a row for exclusion patterns
 * Returns first match found (by priority)
 * 
 * ✅ CRITICAL FIX: Converts ALL cell values to strings (Excel stores EUFD codes as numbers!)
 */
export function scanRowForExclusion(rowData: Record<string, any>): {
  isExcluded: boolean;
  reason?: string;
  matchedColumn?: string;
  matchedValue?: string;
  patternId?: string;
  eufdCode?: string;
} {
  const columns = Object.keys(rowData).sort(); // Deterministic order

  for (const columnKey of columns) {
    const cellValue = rowData[columnKey];
    
    // ✅ CRITICAL: Convert to string (Excel stores EUFD codes like 690, 770, 780 as numbers!)
    if (cellValue === null || cellValue === undefined || cellValue === '') continue;
    
    const cellValueString = cellValue.toString().trim();
    if (!cellValueString) continue;

    const detection = detectExclusion(cellValueString);
    
    if (detection.isExcluded && detection.pattern) {
      return {
        isExcluded: true,
        reason: detection.pattern.reason.it, // Default to Italian
        matchedColumn: columnKey,
        matchedValue: detection.matchedValue,
        patternId: detection.pattern.patternId,
        eufdCode: detection.pattern.eufdCode
      };
    }
  }

  return { isExcluded: false };
}
