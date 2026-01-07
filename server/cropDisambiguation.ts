/**
 * Secondary column analysis for crop disambiguation
 * When primary recognition yields REQUIRES_DISAMBIGUATION, 
 * this module attempts to resolve the ambiguity using Qualità/Varietà columns
 */

import { resolveCrop, type CropResolutionResult } from './cropResolver';

export interface DisambiguationContext {
  primaryResult: CropResolutionResult;
  qualita: string;
  destinazione: string;
  varieta: string;
}

export interface DisambiguationResult {
  resolved: boolean;
  finalCropKey: string | null;
  finalConfidence: number;
  finalStrategy: 'exact_text' | 'macrouso_code' | 'occupation_code' | 'composite' | 'fuzzy_match' | 
                 'secondary_column_qualita' | 'secondary_column_varieta' | 'secondary_column_destinazione' | 
                 'manual_override' | 'unrecognized';
  finalDetail: string;
  disambiguationSource?: 'qualita' | 'varieta' | 'destinazione' | 'none';
}

/**
 * Attempt to disambiguate crop using secondary columns
 * Priority: Qualità > Varietà > Destinazione
 */
export function disambiguateWithSecondaryColumns(
  context: DisambiguationContext
): DisambiguationResult {
  const { primaryResult, qualita, destinazione, varieta } = context;

  // Only disambiguate if primary result requires it
  if (!primaryResult.requiresDisambiguation) {
    return {
      resolved: false,
      finalCropKey: primaryResult.eufdCode !== 'unrecognized' && primaryResult.eufdCode !== 'excluded' 
        ? primaryResult.eufdCode 
        : null,
      finalConfidence: primaryResult.confidence,
      finalStrategy: primaryResult.strategy,
      finalDetail: primaryResult.detail || '',
    };
  }

  // Try Qualità first (most specific)
  if (qualita && qualita.trim() && qualita !== '-') {
    const qualitaResult = resolveCrop(qualita);
    
    if (qualitaResult.eufdCode !== 'unrecognized' && qualitaResult.eufdCode !== 'excluded') {
      // Successfully resolved via Qualità
      return {
        resolved: true,
        finalCropKey: qualitaResult.eufdCode,
        finalConfidence: Math.min(qualitaResult.confidence, 0.95), // Cap at 0.95 for secondary resolution
        finalStrategy: 'secondary_column_qualita',
        finalDetail: `Resolved via Qualità column: "${qualita}" → ${qualitaResult.detail || qualitaResult.eufdCode}`,
        disambiguationSource: 'qualita',
      };
    }
  }

  // Try Varietà second
  if (varieta && varieta.trim() && varieta !== '-') {
    const varietaResult = resolveCrop(varieta);
    
    if (varietaResult.eufdCode !== 'unrecognized' && varietaResult.eufdCode !== 'excluded') {
      // Successfully resolved via Varietà
      return {
        resolved: true,
        finalCropKey: varietaResult.eufdCode,
        finalConfidence: Math.min(varietaResult.confidence, 0.90), // Slightly lower confidence
        finalStrategy: 'secondary_column_varieta',
        finalDetail: `Resolved via Varietà column: "${varieta}" → ${varietaResult.detail || varietaResult.eufdCode}`,
        disambiguationSource: 'varieta',
      };
    }
  }

  // Try Destinazione last
  if (destinazione && destinazione.trim() && destinazione !== '-') {
    const destinazioneResult = resolveCrop(destinazione);
    
    if (destinazioneResult.eufdCode !== 'unrecognized' && destinazioneResult.eufdCode !== 'excluded') {
      // Successfully resolved via Destinazione
      return {
        resolved: true,
        finalCropKey: destinazioneResult.eufdCode,
        finalConfidence: Math.min(destinazioneResult.confidence, 0.85), // Lower confidence
        finalStrategy: 'secondary_column_destinazione',
        finalDetail: `Resolved via Destinazione column: "${destinazione}" → ${destinazioneResult.detail || destinazioneResult.eufdCode}`,
        disambiguationSource: 'destinazione',
      };
    }
  }

  // Could not disambiguate - return original with note
  return {
    resolved: false,
    finalCropKey: primaryResult.eufdCode !== 'unrecognized' && primaryResult.eufdCode !== 'excluded' 
      ? primaryResult.eufdCode 
      : null,
    finalConfidence: primaryResult.confidence,
    finalStrategy: primaryResult.strategy,
    finalDetail: `${primaryResult.detail || ''} (Secondary columns checked but no match found)`.trim(),
    disambiguationSource: 'none',
  };
}
