import { createContext, useContext, useReducer, type ReactNode } from 'react';
import { getCO2BaseRate } from '@shared/EUFD-FINAL-NOV-2025';

// Types for Carbon Farming Import Setup
export interface CarbonFarmingParcel {
  id: string;
  parcelName: string;
  size: number;
  cropType?: string;
  gpsCoordinates?: {
    latitude: number;
    longitude: number;
  };
  address?: string;
  notes?: string;
  isValidated: boolean;
}

export interface CarbonFarmingFormData {
  companyId?: string;
  companyName?: string;
  projectName?: string;
  description?: string;
  totalArea: number;
  estimatedCO2Capture?: number;
}

// Excel Import 14-Step Types
export interface ExcelImportFile {
  file: File;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedAt: Date;
}

export interface ExcelImportJob {
  jobId: string;
  status: 'pending' | 'parsing' | 'grouping' | 'geocoding' | 'calculating' | 'completed' | 'error';
  progress: number;
  startedAt: Date;
  completedAt?: Date;
  totalParcels?: number;
  processedParcels?: number;
  errorMessage?: string;
}

export interface ExcelParcelGroup {
  id: string;
  cropType: string;
  municipality: string;
  parcels: ExcelParsedParcel[];
  totalArea: number;
  estimatedCO2: number;
  conflictCount: number;
  status: 'grouped' | 'reviewed' | 'merged' | 'ignored';
}

export interface ExcelParsedParcel {
  id: string;
  comune: string;
  foglio: string;
  particella: string;
  superficieCatastale: number;
  superficieUtile: number;
  macrouso: string;
  qualita: string;
  destinazione?: string;
  varieta?: string;
  conduzione?: string;
  co2Rate?: number;
  annualCO2?: number;
  isDuplicate?: boolean;
  conflictReason?: string;
}

export interface ExcelImportConflict {
  id: string;
  type: 'duplicate' | 'validation' | 'mapping';
  severity: 'error' | 'warning' | 'info';
  message: string;
  affectedParcels: string[];
  suggestedAction: 'merge' | 'ignore' | 'manual';
  resolved: boolean;
}

export interface ExcelImportSummary {
  totalRows: number;
  validParcels: number;
  invalidParcels: number;
  duplicates: number;
  conflicts: number;
  totalArea: number;
  totalCO2Potential: number;
  averageCO2Rate: number;
  topCropTypes: Array<{ cropType: string; count: number; area: number }>;
}

export interface ExcelImportState {
  // Step tracking (14-step micro-approach)
  currentMicroStep: number;
  completedMicroSteps: number[];
  isImporting: boolean;
  
  // File information
  selectedFile: ExcelImportFile | null;
  fileValidated: boolean;
  
  // Job management
  importJob: ExcelImportJob | null;
  jobPollingActive: boolean;
  
  // Parsing results
  rawParcels: ExcelParsedParcel[];
  parcelGroups: ExcelParcelGroup[];
  conflicts: ExcelImportConflict[];
  
  // Summary data
  summary: ExcelImportSummary | null;
  
  // CO2 calculations
  co2Calculated: boolean;
  co2Results: {
    totalPotential: number;
    rateByType: Record<string, number>;
    yearlyBreakdown: Array<{ year: number; totalCO2: number }>;
  } | null;
  
  // User decisions
  conflictResolutions: Record<string, 'merge' | 'ignore' | 'manual'>;
  selectedGroups: string[];
  
  // Geocoding
  geocodingProgress: number;
  geocodingCompleted: boolean;
  
  // Final commit
  readyToCommit: boolean;
  commitInProgress: boolean;
}

export interface CarbonFarmingState {
  // Data State
  parcels: CarbonFarmingParcel[];
  formData: CarbonFarmingFormData;
  
  // Loading States
  isLoading: boolean;
  isValidating: boolean;
  isValidated: boolean;
  
  // Error States
  error: string | null;
  validationErrors: { [parcelId: string]: string[] };
  
  // UI State
  currentStep: number;
  totalSteps: number;
  
  // Excel Import State
  excelImport: ExcelImportState;
}

// Action Types
export type CarbonFarmingAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_VALIDATING'; payload: boolean }
  | { type: 'SET_VALIDATED'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_PARCELS'; payload: CarbonFarmingParcel[] }
  | { type: 'ADD_PARCEL'; payload: CarbonFarmingParcel }
  | { type: 'UPDATE_PARCEL'; payload: { id: string; updates: Partial<CarbonFarmingParcel> } }
  | { type: 'REMOVE_PARCEL'; payload: string }
  | { type: 'SET_FORM_DATA'; payload: Partial<CarbonFarmingFormData> }
  | { type: 'SET_VALIDATION_ERRORS'; payload: { [parcelId: string]: string[] } }
  | { type: 'SET_CURRENT_STEP'; payload: number }
  | { type: 'RESET_STATE' }
  // Excel Import Actions
  | { type: 'EXCEL_SET_MICRO_STEP'; payload: number }
  | { type: 'EXCEL_COMPLETE_STEP'; payload: number }
  | { type: 'EXCEL_SET_FILE'; payload: ExcelImportFile }
  | { type: 'EXCEL_SET_JOB'; payload: ExcelImportJob }
  | { type: 'EXCEL_UPDATE_JOB'; payload: Partial<ExcelImportJob> }
  | { type: 'EXCEL_SET_PARCELS'; payload: ExcelParsedParcel[] }
  | { type: 'EXCEL_SET_GROUPS'; payload: ExcelParcelGroup[] }
  | { type: 'EXCEL_SET_CONFLICTS'; payload: ExcelImportConflict[] }
  | { type: 'EXCEL_SET_SUMMARY'; payload: ExcelImportSummary }
  | { type: 'EXCEL_SET_CO2_RESULTS'; payload: any }
  | { type: 'EXCEL_RESOLVE_CONFLICT'; payload: { conflictId: string; resolution: 'merge' | 'ignore' | 'manual' } }
  | { type: 'EXCEL_SET_GEOCODING_PROGRESS'; payload: number }
  | { type: 'EXCEL_SET_READY_TO_COMMIT'; payload: boolean }
  | { type: 'EXCEL_RESET_IMPORT' };

// Initial State
const initialExcelImportState: ExcelImportState = {
  currentMicroStep: 1,
  completedMicroSteps: [],
  isImporting: false,
  selectedFile: null,
  fileValidated: false,
  importJob: null,
  jobPollingActive: false,
  rawParcels: [],
  parcelGroups: [],
  conflicts: [],
  summary: null,
  co2Calculated: false,
  co2Results: null,
  conflictResolutions: {},
  selectedGroups: [],
  geocodingProgress: 0,
  geocodingCompleted: false,
  readyToCommit: false,
  commitInProgress: false,
};

const initialState: CarbonFarmingState = {
  parcels: [],
  formData: {
    totalArea: 0,
  },
  isLoading: false,
  isValidating: false,
  isValidated: false,
  error: null,
  validationErrors: {},
  currentStep: 1,
  totalSteps: 4,
  excelImport: initialExcelImportState,
};

// Reducer
function carbonFarmingReducer(state: CarbonFarmingState, action: CarbonFarmingAction): CarbonFarmingState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    
    case 'SET_VALIDATING':
      return { ...state, isValidating: action.payload };
    
    case 'SET_VALIDATED':
      return { ...state, isValidated: action.payload };
    
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    
    case 'SET_PARCELS':
      return { 
        ...state, 
        parcels: action.payload,
        formData: {
          ...state.formData,
          totalArea: action.payload.reduce((sum, parcel) => sum + parcel.size, 0)
        }
      };
    
    case 'ADD_PARCEL':
      const newParcels = [...state.parcels, action.payload];
      return { 
        ...state, 
        parcels: newParcels,
        formData: {
          ...state.formData,
          totalArea: newParcels.reduce((sum, parcel) => sum + parcel.size, 0)
        }
      };
    
    case 'UPDATE_PARCEL':
      const updatedParcels = state.parcels.map(parcel =>
        parcel.id === action.payload.id
          ? { ...parcel, ...action.payload.updates }
          : parcel
      );
      return { 
        ...state, 
        parcels: updatedParcels,
        formData: {
          ...state.formData,
          totalArea: updatedParcels.reduce((sum, parcel) => sum + parcel.size, 0)
        }
      };
    
    case 'REMOVE_PARCEL':
      const filteredParcels = state.parcels.filter(parcel => parcel.id !== action.payload);
      return { 
        ...state, 
        parcels: filteredParcels,
        formData: {
          ...state.formData,
          totalArea: filteredParcels.reduce((sum, parcel) => sum + parcel.size, 0)
        }
      };
    
    case 'SET_FORM_DATA':
      return { 
        ...state, 
        formData: { ...state.formData, ...action.payload }
      };
    
    case 'SET_VALIDATION_ERRORS':
      return { ...state, validationErrors: action.payload };
    
    case 'SET_CURRENT_STEP':
      return { ...state, currentStep: action.payload };
    
    case 'RESET_STATE':
      return initialState;
    
    // Excel Import Action Handlers
    case 'EXCEL_SET_MICRO_STEP':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          currentMicroStep: action.payload
        }
      };
    
    case 'EXCEL_COMPLETE_STEP':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          completedMicroSteps: [...state.excelImport.completedMicroSteps, action.payload]
        }
      };
    
    case 'EXCEL_SET_FILE':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          selectedFile: action.payload,
          fileValidated: true
        }
      };
    
    case 'EXCEL_SET_JOB':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          importJob: action.payload,
          isImporting: true
        }
      };
    
    case 'EXCEL_UPDATE_JOB':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          importJob: state.excelImport.importJob ? {
            ...state.excelImport.importJob,
            ...action.payload
          } : null
        }
      };
    
    case 'EXCEL_SET_PARCELS':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          rawParcels: action.payload
        }
      };
    
    case 'EXCEL_SET_GROUPS':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          parcelGroups: action.payload
        }
      };
    
    case 'EXCEL_SET_CONFLICTS':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          conflicts: action.payload
        }
      };
    
    case 'EXCEL_SET_SUMMARY':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          summary: action.payload
        }
      };
    
    case 'EXCEL_SET_CO2_RESULTS':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          co2Results: action.payload,
          co2Calculated: true
        }
      };
    
    case 'EXCEL_RESOLVE_CONFLICT':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          conflictResolutions: {
            ...state.excelImport.conflictResolutions,
            [action.payload.conflictId]: action.payload.resolution
          }
        }
      };
    
    case 'EXCEL_SET_GEOCODING_PROGRESS':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          geocodingProgress: action.payload,
          geocodingCompleted: action.payload >= 100
        }
      };
    
    case 'EXCEL_SET_READY_TO_COMMIT':
      return {
        ...state,
        excelImport: {
          ...state.excelImport,
          readyToCommit: action.payload
        }
      };
    
    case 'EXCEL_RESET_IMPORT':
      return {
        ...state,
        excelImport: initialExcelImportState
      };
    
    default:
      return state;
  }
}

// Context
interface CarbonFarmingContextType {
  state: CarbonFarmingState;
  dispatch: React.Dispatch<CarbonFarmingAction>;
}

const CarbonFarmingContext = createContext<CarbonFarmingContextType | undefined>(undefined);

// Provider Component
interface CarbonFarmingProviderProps {
  children: ReactNode;
}

export function CarbonFarmingProvider({ children }: CarbonFarmingProviderProps) {
  const [state, dispatch] = useReducer(carbonFarmingReducer, initialState);

  return (
    <CarbonFarmingContext.Provider value={{ state, dispatch }}>
      {children}
    </CarbonFarmingContext.Provider>
  );
}

// Custom Hook
export function useCarbonFarmingContext() {
  const context = useContext(CarbonFarmingContext);
  if (context === undefined) {
    throw new Error('useCarbonFarmingContext must be used within a CarbonFarmingProvider');
  }
  return context;
}

// Helper Functions - Individual exports for HMR compatibility

// Calculate total CO2 capture estimate based on parcels using shared catalog
export const calculateCO2Estimate = (parcels: CarbonFarmingParcel[]): number => {
  return parcels.reduce((total, parcel) => {
    if (!parcel.cropType) {
      return total; // Skip parcels without crop type
    }
    
    try {
      // Get rate from shared catalog
      const co2Rate = getCO2BaseRate(parcel.cropType.toLowerCase());
      return total + (parcel.size * co2Rate);
    } catch (error) {
      // Fallback for unknown crop types
      console.warn(`Unknown crop type: ${parcel.cropType}, using default rate`);
      const defaultRate = 0.0; // Default CO2 capture rate per hectare
      return total + (parcel.size * defaultRate);
    }
  }, 0);
};

// Validate parcel data
export const validateParcel = (parcel: CarbonFarmingParcel): string[] => {
  const errors: string[] = [];
  
  if (!parcel.parcelName || parcel.parcelName.trim().length < 2) {
    errors.push('Parcel name must be at least 2 characters');
  }
  
  if (!parcel.size || parcel.size <= 0) {
    errors.push('Parcel size must be greater than 0');
  }
  
  if (parcel.size && parcel.size > 10000) {
    errors.push('Parcel size seems unusually large (>10,000 ha)');
  }
  
  if (parcel.gpsCoordinates) {
    const { latitude, longitude } = parcel.gpsCoordinates;
    if (latitude < -90 || latitude > 90) {
      errors.push('Invalid latitude');
    }
    if (longitude < -180 || longitude > 180) {
      errors.push('Invalid longitude');
    }
  }
  
  return errors;
};

// Generate parcel ID
export const generateParcelId = (): string => {
  return `CF-PARCEL-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
};

// Check if all parcels are ready for project creation
export const areAllParcelsReady = (parcels: CarbonFarmingParcel[]): boolean => {
  if (parcels.length === 0) return false;
  return parcels.every(parcel => 
    parcel.isValidated && 
    parcel.parcelName.trim().length > 0 &&
    parcel.size > 0 &&
    parcel.gpsCoordinates
  );
};