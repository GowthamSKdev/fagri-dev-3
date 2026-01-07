/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║                                                                           ║
 * ║                 STANDARD PLANT DENSITIES - ITALIAN AGRICULTURE            ║
 * ║                                                                           ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 * 
 * Standard-Pflanzendichten für per-plant Crops basierend auf:
 * - Italienische Agronomie-Standards
 * - Google Gemini Agrar-Recherche (Oktober 2025)
 * - Moderne intensive Anbausysteme
 * 
 * Verwendung: Automatische Berechnung bei Excel-Import
 * User kann nachträglich korrigieren mit:
 * - Direkter Pflanzenanzahl
 * - Pflanzen/ha Eingabe
 * - Baumabstand (m × m)
 */

export interface PlantDensityStandard {
  cropKey: string;
  plantsPerHa: number;
  spacingX: number; // meters
  spacingY: number; // meters
  source: 'gemini' | 'agronomic_research' | 'industry_standard';
  notes?: string;
}

/**
 * MASTER LIST: Standard-Pflanzendichten für alle per-plant Crops
 */
export const STANDARD_PLANT_DENSITIES: Record<string, PlantDensityStandard> = {
  // ============================================================================
  // COLTURE_AGRARIE_ERBACEE
  // ============================================================================
  
  'piante_aromatiche': {
    cropKey: 'piante_aromatiche',
    plantsPerHa: 20000,
    spacingX: 0.5,
    spacingY: 1.0,
    source: 'gemini',
    notes: 'Durchschnitt für Lavendel, Rosmarin, Salbei (12k-40k Range)'
  },

  // ============================================================================
  // COLTURE_AGRARIE_ARBOREE
  // ============================================================================
  
  'oliveto': {
    cropKey: 'oliveto',
    plantsPerHa: 400,
    spacingX: 5,
    spacingY: 5,
    source: 'industry_standard',
    notes: 'Intensiv-Standard (beide Quellen übereinstimmend)'
  },

  'cacao': {
    cropKey: 'cacao',
    plantsPerHa: 1050,
    spacingX: 3.5,
    spacingY: 3.5,
    source: 'gemini',
    notes: 'Standard 1000-1100/ha'
  },

  'eucalipto': {
    cropKey: 'eucalipto',
    plantsPerHa: 1300,
    spacingX: 3,
    spacingY: 3,
    source: 'gemini',
    notes: 'Mittelwert 1000-1600/ha für Holzproduktion'
  },

  // ============================================================================
  // FRUTTETO (Obstanlagen)
  // ============================================================================
  
  'actinidia': {
    cropKey: 'actinidia',
    plantsPerHa: 800,
    spacingX: 4,
    spacingY: 3,
    source: 'gemini',
    notes: 'Kiwi: 600-1000/ha Mittelwert'
  },

  'melo': {
    cropKey: 'melo',
    plantsPerHa: 3000,
    spacingX: 3.5,
    spacingY: 1,
    source: 'gemini',
    notes: 'Moderne intensive Anlagen: 2500-4000/ha'
  },

  'prugnolo': {
    cropKey: 'prugnolo',
    plantsPerHa: 2500,
    spacingX: 2,
    spacingY: 2,
    source: 'gemini',
    notes: 'Schlehdorn: 2000-3000/ha Schätzwert'
  },

  'pero': {
    cropKey: 'pero',
    plantsPerHa: 2500,
    spacingX: 4,
    spacingY: 1,
    source: 'gemini',
    notes: 'Moderne Birnenanlagen: 2000-3500/ha'
  },

  'arancio': {
    cropKey: 'arancio',
    plantsPerHa: 500,
    spacingX: 5,
    spacingY: 4,
    source: 'gemini',
    notes: 'Orangen: 400-600/ha Standard'
  },

  'pesco': {
    cropKey: 'pesco',
    plantsPerHa: 600,
    spacingX: 5,
    spacingY: 3.5,
    source: 'gemini',
    notes: 'Pfirsich: 400-800/ha Standard'
  },

  'albicocco': {
    cropKey: 'albicocco',
    plantsPerHa: 450,
    spacingX: 5,
    spacingY: 4.5,
    source: 'gemini',
    notes: 'Aprikose: 300-600/ha Mittelwert'
  },

  'ciliegio': {
    cropKey: 'ciliegio',
    plantsPerHa: 1000,
    spacingX: 4,
    spacingY: 2.5,
    source: 'gemini',
    notes: 'Moderne Zwerg-Unterlagen: 800-1500/ha'
  },

  'melograno': {
    cropKey: 'melograno',
    plantsPerHa: 500,
    spacingX: 5,
    spacingY: 4,
    source: 'gemini',
    notes: 'Granatapfel: 400-600/ha Standard'
  },

  'susino': {
    cropKey: 'susino',
    plantsPerHa: 800,
    spacingX: 4,
    spacingY: 3,
    source: 'gemini',
    notes: 'Pflaume: 600-1000/ha Mittelwert'
  },

  'mandorlo': {
    cropKey: 'mandorlo',
    plantsPerHa: 500,
    spacingX: 5,
    spacingY: 4,
    source: 'gemini',
    notes: 'Intensive Mandelanlagen: 400-700/ha'
  },

  'fico_indio': {
    cropKey: 'fico_indio',
    plantsPerHa: 1750,
    spacingX: 3,
    spacingY: 2,
    source: 'gemini',
    notes: 'Kaktusfeige: 1000-2500/ha Mittelwert'
  },

  'pistacchio': {
    cropKey: 'pistacchio',
    plantsPerHa: 300,
    spacingX: 6,
    spacingY: 5.5,
    source: 'gemini',
    notes: 'Pistazie: 250-400/ha Standard'
  },

  'lamponi': {
    cropKey: 'lamponi',
    plantsPerHa: 12500,
    spacingX: 3,
    spacingY: 0.25,
    source: 'gemini',
    notes: 'Himbeeren: 10000-15000/ha (Reihenkultur)'
  },

  'more': {
    cropKey: 'more',
    plantsPerHa: 2750,
    spacingX: 3,
    spacingY: 1.2,
    source: 'gemini',
    notes: 'Brombeeren: 2000-3500/ha Mittelwert'
  },

  'mirtilli': {
    cropKey: 'mirtilli',
    plantsPerHa: 3250,
    spacingX: 3,
    spacingY: 1,
    source: 'gemini',
    notes: 'Heidelbeeren: 2500-4000/ha Mittelwert'
  },

  // ============================================================================
  // COLTURE_AGROFORESTALI
  // ============================================================================
  
  'cipresso': {
    cropKey: 'cipresso',
    plantsPerHa: 1000,
    spacingX: 3.5,
    spacingY: 3,
    source: 'gemini',
    notes: 'Zypresse: 800-1200/ha bei Aufforstung'
  },

  'cerro': {
    cropKey: 'cerro',
    plantsPerHa: 1000,
    spacingX: 3.5,
    spacingY: 3,
    source: 'gemini',
    notes: 'Zerreiche: 800-1100/ha Holzproduktion'
  },

  'quercia': {
    cropKey: 'quercia',
    plantsPerHa: 1000,
    spacingX: 3.5,
    spacingY: 3,
    source: 'gemini',
    notes: 'Eiche: 800-1100/ha Aufforstung'
  },
};

/**
 * VIGNETO ist NICHT in dieser Liste, weil es per-hectare berechnet wird (15 t/ha)
 * Siehe EUFD-FINAL-NOV-2025.ts: vigneto.unit = 'ha', NICHT 'plant'
 */

/**
 * Get standard density for a crop
 */
export function getStandardPlantDensity(cropKey: string): PlantDensityStandard | null {
  return STANDARD_PLANT_DENSITIES[cropKey] || null;
}

/**
 * Calculate plant count from surface area using standard density
 */
export function calculatePlantCountFromStandard(cropKey: string, surfaceHa: number): number | null {
  const density = getStandardPlantDensity(cropKey);
  if (!density) return null;
  
  return Math.round(surfaceHa * density.plantsPerHa);
}

/**
 * Calculate plant count from tree spacing
 */
export function calculatePlantCountFromSpacing(
  surfaceHa: number, 
  spacingX: number, 
  spacingY: number
): number {
  const plantsPerHa = 10000 / (spacingX * spacingY);
  return Math.round(surfaceHa * plantsPerHa);
}

/**
 * Calculate plants per hectare from tree spacing
 */
export function calculatePlantsPerHaFromSpacing(spacingX: number, spacingY: number): number {
  return Math.round(10000 / (spacingX * spacingY));
}

/**
 * Check if crop uses per-plant calculation
 */
export function hasStandardDensity(cropKey: string): boolean {
  return cropKey in STANDARD_PLANT_DENSITIES;
}

/**
 * Get all crops that use per-plant calculation
 */
export function getAllPerPlantCrops(): string[] {
  return Object.keys(STANDARD_PLANT_DENSITIES);
}
