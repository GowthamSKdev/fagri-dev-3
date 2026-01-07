/**
 * EUFD Standard Data - Emergency Recovery
 * Minimal exports to restore platform functionality
 */

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface CropData {
  id: string;
  name: string;
  category: 'herbaceous' | 'tree' | 'agroforest';
  co2Annual: number;
  unit: 'ha' | 'plant';
  surface?: number;
  carbonCredits?: number;
  timeFrame?: string;
}

export interface RenewableEnergyData {
  id: string;
  type: string;
  co2AvoidedAnnual: number;
  powerKW?: number;
  energyProducedKW?: number;
  carbonCredits?: number;
  timeFrame?: string;
}

export interface CalculationAlgorithm {
  id: string;
  name: string;
  formula: string;
}

// ============================================================================
// MINIMAL DATA EXPORTS
// ============================================================================

export const CROP_DATABASE: CropData[] = [];

export const RENEWABLE_ENERGY_DATABASE: RenewableEnergyData[] = [];

export const CALCULATION_ALGORITHMS: CalculationAlgorithm[] = [
  {
    id: 'carbon_farming_basic',
    name: 'Carbon Farming Basic',
    formula: 'CO₂ = Surface × Factor × (1 - SafetyFactor) × (1 - BufferFund)'
  },
  {
    id: 'renewable_energy_algorithm', 
    name: 'Renewable Energy Algorithm',
    formula: 'CO₂ = Energy × 0.53 × (1 - SafetyFactor) × (1 - BufferFund)'
  }
];

export const TECHNICAL_REQUIREMENTS = {
  suppliers: [],
  qualityControls: [],
  compliance: []
};

export const DOCUMENTATION_SECTIONS = {
  overview: { id: 'overview', title: 'Overview', downloadFormats: ['JSON', 'CSV'] },
  technical: { id: 'technical', title: 'Technical', downloadFormats: ['JSON', 'CSV'] }
};

export const LEGAL_FRAMEWORK = {
  regulatoryReferences: {},
  mandatoryRequirements: {} as Record<string, { legalBasis: string[] }>,
  terminologyDefinitions: {}
};

export const COST_STRUCTURE = {
  certification: { base: 0, percentage: 0 },
  monitoring: { annual: 0 }
};