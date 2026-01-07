import { useState, useRef, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { FileSpreadsheet, TreePine, Wheat, Upload, CheckCircle, AlertTriangle, File, X, Calculator, Plus, MapPin, Save, TrendingUp, Navigation, Target } from 'lucide-react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { getCO2BaseRate, getCropLabel, DEFAULT_CROP_CATALOG, isPerPlantCrop } from '@shared/EUFD-FINAL-NOV-2025';
import { MunicipalityAutocomplete } from '@/components/MunicipalityAutocomplete';
import { EnhancedLocationInput } from '@/components/EnhancedLocationInput';
import { UnrecognizedCropWarning } from '@/components/UnrecognizedCropWarning';
import { parseEuropeanNumber, toNum, isValidEuropeanNumber } from '@shared/europeanNumbers';
import * as XLSX from 'xlsx';

interface AddParcelsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  onSuccess?: () => void;
}

interface ParsedParcel {
  foglio: string;
  particella: string;
  subalterno?: string;
  comune: string;
  provincia: string;
  superficie: number;
  superficieUtile?: number;
  superficieCatastale?: number;
  cultivationType: string;
  annualCO2: number;
  // ✅ TREE SPACING DATA FOR BACKEND
  rowSpacingM?: number;
  plantSpacingM?: number;
  // carbonCredits removed - no financial calculations per user requirements
  // Enhanced location data
  latitude?: number;
  longitude?: number;
  formattedAddress?: string;
  googleMapsUrl?: string;
  cadastralCode?: string;
}

interface PerTreeEntry {
  id: string;
  species: string;
  plantCount: number;
  areaHa: number;
  comune: string;
  provincia?: string;
  foglio: string;
  particella: string;
  subalterno?: string;
  estimatedCO2: number;
  // ✅ TREE SPACING DATA FOR BACKEND LOGS
  rowSpacingM?: number;
  plantSpacingM?: number;
  // carbonCredits removed - no financial calculations per user requirements
  // Enhanced location data
  latitude?: number;
  longitude?: number;
  formattedAddress?: string;
  googleMapsUrl?: string;
  cadastralCode?: string;
}

interface MonocultureEntry {
  id: string;
  cropType: string;
  areaHa: number;
  comune: string;
  provincia?: string;
  foglio: string;
  particella: string;
  subalterno?: string;
  yield?: number;
  estimatedCO2: number;
  // carbonCredits removed - no financial calculations per user requirements
  // Enhanced location data
  latitude?: number;
  longitude?: number;
  formattedAddress?: string;
  googleMapsUrl?: string;
  cadastralCode?: string;
}

// Tree Species CO2 Absorption Rates from shared catalog (kg CO2 per tree per year)
// Uses getAllCrops() filtered by isPerPlantCrop() for single source of truth
function getTreeSpeciesFromCatalog() {
  // ✅ USE NEW CATALOG API: Get all crops and filter for per-plant types that are EUFD2025-001 compliant
  const catalog = DEFAULT_CROP_CATALOG;
  const allCrops = catalog.crops;
  const perPlantCrops = allCrops.filter((crop: any) => isPerPlantCrop(crop.key) && crop.eufdCompliant === true);
  
  // Build tree species data with CO2 rates from catalog + estimated density ranges
  const speciesData: Record<string, { co2PerTree: number, minDensity: number, maxDensity: number, typicalDensity: number }> = {};
  
  // Map catalog crops to tree species with density estimates
  perPlantCrops.forEach((crop: any) => {
    const co2PerTree = getCO2BaseRate(crop.key) * 1000; // Convert tons to kg
    
    // Define density ranges based on crop type (trees per hectare)
    let densityRange: { min: number, max: number, typical: number };
    
    switch (crop.key) {
      case 'oliveto':
        densityRange = { min: 100, max: 400, typical: 250 };
        speciesData['olivo'] = { co2PerTree, minDensity: densityRange.min, maxDensity: densityRange.max, typicalDensity: densityRange.typical };
        break;
      case 'albicocco':
        densityRange = { min: 200, max: 800, typical: 400 };
        speciesData['albicocco'] = { co2PerTree, minDensity: densityRange.min, maxDensity: densityRange.max, typicalDensity: densityRange.typical };
        break;
      case 'castagno':
        densityRange = { min: 50, max: 200, typical: 100 };
        speciesData['castagno'] = { co2PerTree, minDensity: densityRange.min, maxDensity: densityRange.max, typicalDensity: densityRange.typical };
        break;
      case 'noce':
        densityRange = { min: 50, max: 200, typical: 100 };
        speciesData['noce'] = { co2PerTree, minDensity: densityRange.min, maxDensity: densityRange.max, typicalDensity: densityRange.typical };
        break;
      case 'frutteto':
        // Map multiple fruit tree species to frutteto
        densityRange = { min: 200, max: 1000, typical: 600 };
        speciesData['melo'] = { co2PerTree, minDensity: densityRange.min, maxDensity: densityRange.max, typicalDensity: densityRange.typical };
        speciesData['pero'] = { co2PerTree, minDensity: densityRange.min, maxDensity: densityRange.max, typicalDensity: densityRange.typical };
        speciesData['pesco'] = { co2PerTree, minDensity: densityRange.min, maxDensity: densityRange.max, typicalDensity: densityRange.typical };
        speciesData['mandorlo'] = { co2PerTree, minDensity: 150, maxDensity: 400, typicalDensity: 280 };
        speciesData['ciliegio'] = { co2PerTree, minDensity: 150, maxDensity: 500, typicalDensity: 300 };
        speciesData['agrume'] = { co2PerTree, minDensity: densityRange.min, maxDensity: densityRange.max, typicalDensity: densityRange.typical };
        break;
      default:
        // For any other per-plant crops, use conservative density estimates
        densityRange = { min: 100, max: 500, typical: 300 };
        speciesData[crop.key] = { 
          co2PerTree, 
          minDensity: densityRange.min, 
          maxDensity: densityRange.max, 
          typicalDensity: densityRange.typical 
        };
    }
  });
  
  // Handle special case: vigneto (vineyard) - uses per_ha but still tree-like for spacing calculations
  const vignetoRate = getCO2BaseRate('vigneto'); // tons per ha
  if (vignetoRate > 0) {
    // Estimate per-vine rate: 15 tons/ha ÷ 4000 vines/ha = ~3.75 kg/vine
    speciesData['vite'] = { 
      co2PerTree: Math.round((vignetoRate * 1000) / 4000), // ~3.75 kg per vine
      minDensity: 2500, 
      maxDensity: 6000, 
      typicalDensity: 4000 
    };
  }
  
  // Handle nocciolo (hazelnut) - catalog has per_ha rate, convert to per-plant estimate
  const noccioloRate = getCO2BaseRate('nocciolo'); // tons per ha
  if (noccioloRate > 0) {
    // Estimate per-plant rate: 58.8 tons/ha ÷ 400 plants/ha = ~147 kg/plant
    speciesData['nocciolo'] = {
      co2PerTree: Math.round((noccioloRate * 1000) / 400), // ~147 kg per plant
      minDensity: 200,
      maxDensity: 600,
      typicalDensity: 400
    };
  }
  
  return speciesData;
}

// Get tree species data from shared catalog (single source of truth)
const TREE_SPECIES_CO2_RATES = getTreeSpeciesFromCatalog();

// Monoculture Crop Options with Labels - NOW USING SINGLE SOURCE OF TRUTH
const MONOCULTURE_CROPS = [
  { key: 'frumento', label: { it: 'Frumento', en: 'Wheat' }, co2Rate: getCO2BaseRate('frumento') },
  { key: 'mais', label: { it: 'Mais', en: 'Corn' }, co2Rate: getCO2BaseRate('mais') },
  { key: 'orzo', label: { it: 'Orzo', en: 'Barley' }, co2Rate: getCO2BaseRate('orzo') },
  { key: 'riso', label: { it: 'Riso', en: 'Rice' }, co2Rate: getCO2BaseRate('riso') },
  { key: 'segale', label: { it: 'Segale', en: 'Rye' }, co2Rate: getCO2BaseRate('segale') },
  { key: 'avena', label: { it: 'Avena', en: 'Oat' }, co2Rate: getCO2BaseRate('avena') },
  { key: 'farro', label: { it: 'Farro', en: 'Spelt' }, co2Rate: getCO2BaseRate('farro') },
  { key: 'sorgo', label: { it: 'Sorgo', en: 'Sorghum' }, co2Rate: getCO2BaseRate('sorgo') },
  { key: 'miglio', label: { it: 'Miglio', en: 'Millet' }, co2Rate: getCO2BaseRate('miglio') },
  { key: 'colza', label: { it: 'Colza', en: 'Rapeseed' }, co2Rate: getCO2BaseRate('colza') },
  { key: 'quinoa', label: { it: 'Quinoa', en: 'Quinoa' }, co2Rate: getCO2BaseRate('quinoa') },
  { key: 'barbabietola', label: { it: 'Barbabietola', en: 'Sugar beet' }, co2Rate: getCO2BaseRate('barbabietola') }
];

export function AddParcelsModal({ isOpen, onClose, projectId, onSuccess }: AddParcelsModalProps) {
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState('excel-import');
  
  // Excel Tab State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedParcel[]>([]);
  const [processingStatus, setProcessingStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  
  // ✅ PRE-UPLOAD DIALOG STATE - Default values for missing Excel data
  const [showPreUploadDialog, setShowPreUploadDialog] = useState(false);
  const [defaultProvincia, setDefaultProvincia] = useState<string>('');
  const [defaultComune, setDefaultComune] = useState<string>('');
  const [defaultSubalterno, setDefaultSubalterno] = useState<string>('');
  const [preUploadErrors, setPreUploadErrors] = useState<Record<string, boolean>>({});
  
  // ✅ Unrecognized Crops State
  const [showUnrecognizedWarning, setShowUnrecognizedWarning] = useState(false);
  const [unrecognizedCrops, setUnrecognizedCrops] = useState<Array<{
    originalName: string;
    recognitionStatus: 'needs_review' | 'unrecognized';
    suggestions: Array<{ key: string; name: string; similarity: number }>;
  }>>([]);

  // Per-Tree Tab State
  const [perTreeEntries, setPerTreeEntries] = useState<PerTreeEntry[]>([]);
  const [currentTreeForm, setCurrentTreeForm] = useState({
    species: '',
    plantCount: '',
    areaHa: '',
    comune: '',
    provincia: '',
    foglio: '',
    particella: '',
    subalterno: '',
    // Enhanced location data
    latitude: null as number | null,
    longitude: null as number | null,
    formattedAddress: '',
    googleMapsUrl: '',
    cadastralCode: ''
  });
  const [treeFormErrors, setTreeFormErrors] = useState<Record<string, boolean>>({});
  const [isCalculating, setIsCalculating] = useState(false);
  
  // Spacing Calculation State
  const [inputMode, setInputMode] = useState<'count' | 'spacing'>('count');
  const [rowSpacing, setRowSpacing] = useState<string>('3.5');
  const [treeSpacing, setTreeSpacing] = useState<string>('2.0');
  const [spacingErrors, setSpacingErrors] = useState<Record<string, string>>({});

  // Monoculture Tab State
  const [monocultureEntries, setMonocultureEntries] = useState<MonocultureEntry[]>([]);
  const [currentMonoForm, setCurrentMonoForm] = useState({
    cropType: '',
    areaHa: '',
    comune: '',
    provincia: '',
    foglio: '',
    particella: '',
    subalterno: '',
    yield: '',
    // Enhanced location data
    latitude: null as number | null,
    longitude: null as number | null,
    formattedAddress: '',
    googleMapsUrl: '',
    cadastralCode: ''
  });
  const [monoFormErrors, setMonoFormErrors] = useState<Record<string, boolean>>({});

  // ✅ Excel File Upload Mutation
  const saveParcelsmutation = useMutation({
    mutationFn: async (file: File) => {
      const endpoint = `/api/carbon-farming-projects/${projectId}/parcels/bulk`;
      
      // Create FormData for file upload
      const formData = new FormData();
      formData.append('file', file);
      
      // ✅ Add default values for missing Excel data (fallback)
      if (defaultProvincia) formData.append('defaultProvincia', defaultProvincia);
      if (defaultComune) formData.append('defaultComune', defaultComune);
      if (defaultSubalterno) formData.append('defaultSubalterno', defaultSubalterno);
      
      // Send as multipart/form-data
      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
        credentials: 'include', // Include cookies for session auth
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || error.message || 'Upload failed');
      }
      
      return response.json();
    },
    onSuccess: async (data) => {
      await queryClient.refetchQueries({ queryKey: [`/api/carbon-farming-projects/${projectId}/parcels`] });
      await queryClient.refetchQueries({ queryKey: [`/api/carbon-farming-projects/${projectId}`] });
      toast({
        title: currentLanguage === 'it' ? '✅ Import completato!' : '✅ Import completed!',
        description: currentLanguage === 'it' 
          ? `${data.rowCount} righe elaborate e salvate (1:1 mapping)`
          : `${data.rowCount} rows processed and saved (1:1 mapping)`,
      });
      onSuccess?.();
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: translations.saveError,
        description: error.message || (currentLanguage === 'it' ? 'Si è verificato un errore' : 'An error occurred'),
        variant: 'destructive',
      });
    },
  });

  // ✅ Direct Parcel Array Save Mutation
  const saveDirectParcelsMutation = useMutation({
    mutationFn: async (parcels: ParsedParcel[]) => {
      return apiRequest(`/api/carbon-farming-projects/${projectId}/parcels`, 'POST', { parcels });
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: [`/api/carbon-farming-projects/${projectId}/parcels`] });
      await queryClient.refetchQueries({ queryKey: [`/api/carbon-farming-projects/${projectId}`] });
      toast({
        title: currentLanguage === 'it' ? '✅ Parcelle salvate!' : '✅ Parcels saved!',
        description: currentLanguage === 'it' ? 'Le parcelle sono state salvate con successo' : 'Parcels saved successfully',
      });
      onSuccess?.();
    },
    onError: (error: any) => {
      toast({
        title: translations.saveError,
        description: error.message || (currentLanguage === 'it' ? 'Si è verificato un errore' : 'An error occurred'),
        variant: 'destructive',
      });
    },
  });

  // ✅ NEW FLOW: Parse first, then save with mapping if needed
  const handleParseExcel = async () => {
    if (!selectedFile) {
      toast({
        title: currentLanguage === 'it' ? 'Nessun file' : 'No file',
        description: currentLanguage === 'it' ? 'Seleziona un file Excel prima' : 'Select an Excel file first',
        variant: 'destructive'
      });
      return;
    }

    setIsProcessing(true);
    setProcessingStatus('processing');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      
      // ✅ Add default values for missing Excel data (fallback)
      if (defaultProvincia) formData.append('defaultProvincia', defaultProvincia);
      if (defaultComune) formData.append('defaultComune', defaultComune);
      if (defaultSubalterno) formData.append('defaultSubalterno', defaultSubalterno);

      const response = await fetch(`/api/carbon-farming-projects/${projectId}/parcels/bulk/parse`, {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Parse failed');
      }

      console.log('✅ Parse successful:', result);

      // Check for unrecognized crops
      if (result.hasUnrecognizedCrops && result.unrecognizedCrops.length > 0) {
        console.log(`⚠️ Found ${result.unrecognizedCrops.length} unrecognized crops`);
        setUnrecognizedCrops(result.unrecognizedCrops);
        setShowUnrecognizedWarning(true);
        setProcessingStatus('idle');
      } else {
        // No unrecognized crops, proceed directly to save
        console.log('✅ No unrecognized crops, saving directly...');
        await saveParcelsmutation.mutateAsync(selectedFile);
      }
    } catch (error: any) {
      console.error('❌ Parse error:', error);
      setProcessingStatus('error');
      toast({
        title: currentLanguage === 'it' ? 'Errore parsing' : 'Parse error',
        description: error.message,
        variant: 'destructive'
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // ✅ Handle crop mapping resolution
  const handleCropMappingResolve = async (mapping: Record<string, string>) => {
    console.log('✅ Crop mapping resolved:', mapping);
    
    if (!selectedFile) return;
    
    setShowUnrecognizedWarning(false);
    setIsSaving(true);
    
    try {
      // ✅ Upload with crop mapping
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('cropMapping', JSON.stringify(mapping));
      
      // ✅ Add default values for missing Excel data (fallback)
      if (defaultProvincia) formData.append('defaultProvincia', defaultProvincia);
      if (defaultComune) formData.append('defaultComune', defaultComune);
      if (defaultSubalterno) formData.append('defaultSubalterno', defaultSubalterno);
      
      const response = await fetch(`/api/carbon-farming-projects/${projectId}/parcels/bulk`, {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      
      const result = await response.json();
      
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Upload with mapping failed');
      }
      
      toast({
        title: currentLanguage === 'it' ? '✅ Import completato!' : '✅ Import completed!',
        description: currentLanguage === 'it' 
          ? `${result.rowCount} righe importate con mapping applicato`
          : `${result.rowCount} rows imported with mapping applied`,
      });
      
      // Close modal and force immediate refetch of project data
      onClose();
      await queryClient.refetchQueries({ queryKey: [`/api/carbon-farming-projects/${projectId}/parcels`] });
      await queryClient.refetchQueries({ queryKey: [`/api/carbon-farming-projects/${projectId}`] });
      onSuccess?.();
    } catch (error: any) {
      console.error('Save with mapping error:', error);
      toast({
        title: currentLanguage === 'it' ? 'Errore import' : 'Import error',
        description: error.message,
        variant: 'destructive'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCropMappingSkip = () => {
    setShowUnrecognizedWarning(false);
    setUnrecognizedCrops([]);
  };

  const handleSaveParcels = async () => {
    // Changed to use handleParseExcel for validation first
    handleParseExcel();
  };

  const translations = {
    title: currentLanguage === 'it' ? 'Aggiungi Parcelle' : 'Add Parcels',
    excelImportTab: currentLanguage === 'it' ? 'Excel Import' : 'Excel Import',
    perTreeInputTab: currentLanguage === 'it' ? 'Input per Pianta' : 'Per-Tree Input',
    monocultureInputTab: currentLanguage === 'it' ? 'Input Monoculturale' : 'Monoculture Input',
    comingSoon: currentLanguage === 'it' ? 'Prossimamente...' : 'Coming soon...',
    excelImportDesc: currentLanguage === 'it' 
      ? 'Carica un file Excel con le informazioni delle parcelle'
      : 'Upload an Excel file with parcel information',
    perTreeInputDesc: currentLanguage === 'it'
      ? 'Inserimento manuale per colture arboree (oliveti, vigneti)'
      : 'Manual input for tree crops (olive groves, vineyards)',
    monocultureInputDesc: currentLanguage === 'it'
      ? 'Inserimento veloce per monoculture (frumento, mais, orzo)'
      : 'Quick input for monocultures (wheat, corn, barley)',
    // Excel Tab Translations
    uploadExcel: currentLanguage === 'it' ? 'Carica Excel' : 'Upload Excel',
    selectFile: currentLanguage === 'it' ? 'Seleziona File Excel' : 'Select Excel File',
    dragDropHint: currentLanguage === 'it' ? 'Trascina qui il file Excel o' : 'Drag Excel file here or',
    clickToSelect: currentLanguage === 'it' ? 'clicca per selezionare' : 'click to select',
    supportedFormats: currentLanguage === 'it' ? 'Formati supportati: .xlsx, .xls (Max 10MB)' : 'Supported formats: .xlsx, .xls (Max 10MB)',
    processing: currentLanguage === 'it' ? 'Elaborazione...' : 'Processing...',
    fileName: currentLanguage === 'it' ? 'Nome file' : 'File name',
    fileSize: currentLanguage === 'it' ? 'Dimensione' : 'File size',
    rowsParsed: currentLanguage === 'it' ? 'Righe elaborate' : 'Rows parsed',
    parsingSuccess: currentLanguage === 'it' ? 'File elaborato con successo!' : 'File processed successfully!',
    parsingError: currentLanguage === 'it' ? 'Errore durante l\'elaborazione' : 'Error during processing',
    invalidFile: currentLanguage === 'it' ? 'File non valido' : 'Invalid file',
    fileTooLarge: currentLanguage === 'it' ? 'File troppo grande (Max 10MB)' : 'File too large (Max 10MB)',
    noDataFound: currentLanguage === 'it' ? 'Nessun dato trovato nel file' : 'No data found in file',
    // Per-Tree Tab Translations
    treeSpecies: currentLanguage === 'it' ? 'Specie Arborea' : 'Tree Species',
    selectSpecies: currentLanguage === 'it' ? 'Seleziona specie...' : 'Select species...',
    plantCount: currentLanguage === 'it' ? 'Numero Piante' : 'Plant Count',
    plantCountPlaceholder: currentLanguage === 'it' ? 'es. 250' : 'e.g. 250',
    parcelArea: currentLanguage === 'it' ? 'Superficie Parcella (ha)' : 'Parcel Area (ha)',
    areaPlaceholder: currentLanguage === 'it' ? 'es. 1.5' : 'e.g. 1.5',
    locationInfo: currentLanguage === 'it' ? 'Informazioni Catastali' : 'Cadastral Information',
    comune: currentLanguage === 'it' ? 'Comune' : 'Municipality',
    comunePlaceholder: currentLanguage === 'it' ? 'Nome comune' : 'Municipality name',
    foglio: currentLanguage === 'it' ? 'Foglio' : 'Sheet',
    foglioPlaceholder: currentLanguage === 'it' ? 'es. 123' : 'e.g. 123',
    particella: currentLanguage === 'it' ? 'Particella' : 'Parcel',
    particellaPlaceholder: currentLanguage === 'it' ? 'es. 456' : 'e.g. 456',
    subalterno: currentLanguage === 'it' ? 'Subalterno (opzionale)' : 'Sub-parcel (optional)',
    subalternoPlaceholder: currentLanguage === 'it' ? 'es. 1' : 'e.g. 1',
    calculateCO2: currentLanguage === 'it' ? 'Calcola CO₂' : 'Calculate CO₂',
    addToList: currentLanguage === 'it' ? 'Aggiungi alla Lista' : 'Add to List',
    estimatedCO2: currentLanguage === 'it' ? 'CO₂ Stimato' : 'Estimated CO₂',
    carbonCredits: currentLanguage === 'it' ? 'Crediti Carbonio' : 'Carbon Credits',
    densityInfo: currentLanguage === 'it' ? 'Densità suggerita' : 'Suggested density',
    perHa: currentLanguage === 'it' ? 'per ha' : 'per ha',
    co2PerTree: currentLanguage === 'it' ? 'CO₂ per pianta' : 'CO₂ per tree',
    kgYear: currentLanguage === 'it' ? 'kg/anno' : 'kg/year',
    required: currentLanguage === 'it' ? 'Campo obbligatorio' : 'Required field',
    invalidNumber: currentLanguage === 'it' ? 'Numero non valido' : 'Invalid number',
    addedToList: currentLanguage === 'it' ? 'Aggiunto alla lista!' : 'Added to list!',
    treeListTitle: currentLanguage === 'it' ? 'Parcelle Arboree Aggiunte' : 'Added Tree Parcels',
    noEntriesYet: currentLanguage === 'it' ? 'Nessuna parcella aggiunta ancora' : 'No parcels added yet',
    removeEntry: currentLanguage === 'it' ? 'Rimuovi' : 'Remove',
    totalCO2: currentLanguage === 'it' ? 'CO₂ Totale' : 'Total CO₂',
    totalCredits: currentLanguage === 'it' ? 'Crediti Totali' : 'Total Credits',
    tPerYear: currentLanguage === 'it' ? 't/anno' : 't/year',
    clearForm: currentLanguage === 'it' ? 'Pulisci Form' : 'Clear Form',
    // Spacing Calculation Translations
    calculationMode: currentLanguage === 'it' ? 'Modalità di Calcolo' : 'Calculation Mode',
    directInput: currentLanguage === 'it' ? 'Inserimento Diretto' : 'Direct Input',
    spacingCalculation: currentLanguage === 'it' ? 'Calcolo Spaziature' : 'Spacing Calculation',
    rowSpacing: currentLanguage === 'it' ? 'Distanza tra Filari (m)' : 'Row Spacing (m)',
    treeSpacing: currentLanguage === 'it' ? 'Distanza tra Alberi (m)' : 'Tree Spacing (m)',
    density: currentLanguage === 'it' ? 'Densità' : 'Density',
    treesPerHa: currentLanguage === 'it' ? 'piante/ha' : 'trees/ha',
    totalTrees: currentLanguage === 'it' ? 'Totale Piante' : 'Total Trees',
    calculatedAutomatically: currentLanguage === 'it' ? 'Calcolato automaticamente' : 'Calculated automatically',
    spacingRange: currentLanguage === 'it' ? 'Distanze consentite: 0.5-20m' : 'Allowed spacing: 0.5-20m',
    invalidSpacing: currentLanguage === 'it' ? 'La distanza deve essere tra 0.5m e 20m' : 'Spacing must be between 0.5m and 20m',
    densityRange: currentLanguage === 'it' ? 'Densità consigliata:' : 'Recommended density:',
    currentDensity: currentLanguage === 'it' ? 'Densità attuale:' : 'Current density:',
    // Monoculture Tab Translations
    cropType: currentLanguage === 'it' ? 'Tipo Coltura' : 'Crop Type',
    selectCrop: currentLanguage === 'it' ? 'Seleziona coltura...' : 'Select crop...',
    largeArea: currentLanguage === 'it' ? 'Superficie (ha)' : 'Area (ha)',
    largeAreaPlaceholder: currentLanguage === 'it' ? 'es. 25.0' : 'e.g. 25.0',
    yield: currentLanguage === 'it' ? 'Produttività (opzionale)' : 'Yield (optional)',
    yieldPlaceholder: currentLanguage === 'it' ? 'es. t/ha' : 'e.g. t/ha',
    monoFormTitle: currentLanguage === 'it' ? 'Nuova Parcella Monoculturale' : 'New Monoculture Parcel',
    co2PerHa: currentLanguage === 'it' ? 'CO₂ per ettaro' : 'CO₂ per hectare',
    monoListTitle: currentLanguage === 'it' ? 'Parcelle Monoculturali Aggiunte' : 'Added Monoculture Parcels',
    areaRange: currentLanguage === 'it' ? 'Area consentita: 1-1000 ha' : 'Allowed area: 1-1000 ha',
    invalidArea: currentLanguage === 'it' ? 'Area deve essere tra 1-1000 ha' : 'Area must be between 1-1000 ha',
    // Preview and Save translations
    previewTitle: currentLanguage === 'it' ? 'Anteprima Parcelle' : 'Parcel Preview',
    previewDesc: currentLanguage === 'it' ? 'Verifica i dati prima di salvare' : 'Review data before saving',
    saveParcels: currentLanguage === 'it' ? 'Salva Parcelle' : 'Save Parcels',
    saving: currentLanguage === 'it' ? 'Salvataggio...' : 'Saving...',
    saveSuccess: currentLanguage === 'it' ? 'Parcelle salvate con successo!' : 'Parcels saved successfully!',
    saveError: currentLanguage === 'it' ? 'Errore nel salvataggio' : 'Error saving parcels',
    backToUpload: currentLanguage === 'it' ? 'Torna al Caricamento' : 'Back to Upload',
    provincia: currentLanguage === 'it' ? 'Provincia' : 'Province',
    superficie: currentLanguage === 'it' ? 'Superficie (ha)' : 'Area (ha)',
    cultivationType: currentLanguage === 'it' ? 'Tipo Coltura' : 'Cultivation Type',
    co2Annual: currentLanguage === 'it' ? 'CO₂ Annuale (t)' : 'Annual CO₂ (t)',
    credits: currentLanguage === 'it' ? 'Crediti (€)' : 'Credits (€)',
    // Common translations
    area: currentLanguage === 'it' ? 'Superficie' : 'Area',
    // Geo mapping translations
    locationSearch: currentLanguage === 'it' ? 'Ricerca Ubicazione' : 'Location Search',
    advancedLocation: currentLanguage === 'it' ? 'Ricerca Avanzata' : 'Advanced Search',
    coordinatesFound: currentLanguage === 'it' ? 'Coordinate trovate' : 'Coordinates found',
    latitude: currentLanguage === 'it' ? 'Latitudine' : 'Latitude',
    longitude: currentLanguage === 'it' ? 'Longitudine' : 'Longitude',
    manualEntry: currentLanguage === 'it' ? 'Inserimento Manuale' : 'Manual Entry',
    autoDetected: currentLanguage === 'it' ? 'Rilevato automaticamente' : 'Auto-detected',
    municipalitySelected: currentLanguage === 'it' ? 'Comune selezionato' : 'Municipality selected',
    searchMunicipality: currentLanguage === 'it' ? 'Cerca comune, codice postale o catastale...' : 'Search municipality, postal or cadastral code...'
  };

  // Geo mapping helper functions
  const handleTreeMunicipalitySelect = (municipality: any) => {
    console.log('🏛️ Municipality selected for tree form:', municipality);
    setCurrentTreeForm(prev => ({
      ...prev,
      comune: municipality.municipality || municipality.name || '',
      provincia: municipality.province || '',
      latitude: municipality.coordinates?.latitude || null,
      longitude: municipality.coordinates?.longitude || null,
      formattedAddress: municipality.formattedAddress || '',
      cadastralCode: municipality.cadastralCode || ''
    }));
    
    // Clear validation errors when municipality is selected
    if (treeFormErrors.comune) {
      setTreeFormErrors(prev => ({ ...prev, comune: false }));
    }
    
    toast({
      title: translations.municipalitySelected,
      description: `${municipality.municipality || municipality.name}, ${municipality.province}`,
    });
  };

  const handleMonoMunicipalitySelect = (municipality: any) => {
    console.log('🏛️ Municipality selected for mono form:', municipality);
    setCurrentMonoForm(prev => ({
      ...prev,
      comune: municipality.municipality || municipality.name || '',
      provincia: municipality.province || '',
      latitude: municipality.coordinates?.latitude || null,
      longitude: municipality.coordinates?.longitude || null,
      formattedAddress: municipality.formattedAddress || '',
      cadastralCode: municipality.cadastralCode || ''
    }));
    
    // Clear validation errors when municipality is selected
    if (monoFormErrors.comune) {
      setMonoFormErrors(prev => ({ ...prev, comune: false }));
    }
    
    toast({
      title: translations.municipalitySelected,
      description: `${municipality.municipality || municipality.name}, ${municipality.province}`,
    });
  };

  // Enhanced location input handler for advanced search
  const handleTreeLocationSelect = (locationData: any) => {
    console.log('📍 Advanced location selected for tree form:', locationData);
    setCurrentTreeForm(prev => ({
      ...prev,
      comune: locationData.address.municipality || '',
      provincia: locationData.address.province || '',
      latitude: locationData.coordinates.latitude || null,
      longitude: locationData.coordinates.longitude || null,
      formattedAddress: locationData.address.formattedAddress || '',
      cadastralCode: locationData.metadata?.cadastralCode || ''
    }));
    
    toast({
      title: translations.coordinatesFound,
      description: `${locationData.address.municipality}, ${locationData.address.province}`,
    });
  };

  const handleMonoLocationSelect = (locationData: any) => {
    console.log('📍 Advanced location selected for mono form:', locationData);
    setCurrentMonoForm(prev => ({
      ...prev,
      comune: locationData.address.municipality || '',
      provincia: locationData.address.province || '',
      latitude: locationData.coordinates.latitude || null,
      longitude: locationData.coordinates.longitude || null,
      formattedAddress: locationData.address.formattedAddress || '',
      cadastralCode: locationData.metadata?.cadastralCode || ''
    }));
    
    toast({
      title: translations.coordinatesFound,
      description: `${locationData.address.municipality}, ${locationData.address.province}`,
    });
  };

  // ✅ PRE-UPLOAD DIALOG FUNCTIONS
  const handlePreUploadConfirm = () => {
    // Validate Provincia (required)
    if (!defaultProvincia || defaultProvincia.trim() === '') {
      setPreUploadErrors({ provincia: true });
      toast({
        title: currentLanguage === 'it' ? '⚠️ Campo obbligatorio' : '⚠️ Required field',
        description: currentLanguage === 'it' ? 'La Provincia è obbligatoria' : 'Province is required',
        variant: 'destructive'
      });
      return;
    }
    
    // Clear errors and close dialog
    setPreUploadErrors({});
    setShowPreUploadDialog(false);
    
    // Trigger file input
    fileInputRef.current?.click();
  };
  
  const handlePreUploadCancel = () => {
    setShowPreUploadDialog(false);
    setDefaultProvincia('');
    setDefaultComune('');
    setDefaultSubalterno('');
    setPreUploadErrors({});
  };

  // File Upload Functions
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return Math.round(bytes / 1024) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // File validation
    const validTypes = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'];
    if (!validTypes.includes(file.type) && !file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast({
        title: translations.invalidFile,
        description: currentLanguage === 'it' ? 'Seleziona un file Excel valido (.xlsx o .xls)' : 'Please select a valid Excel file (.xlsx or .xls)',
        variant: 'destructive'
      });
      return;
    }

    // Size validation (10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: translations.fileTooLarge,
        description: currentLanguage === 'it' ? 'Il file deve essere inferiore a 10MB' : 'File must be smaller than 10MB',
        variant: 'destructive'
      });
      return;
    }

    setSelectedFile(file);
    setProcessingStatus('idle');
    setParsedData([]);
    setErrorMessage('');
  };

  const processExcelFile = async () => {
    if (!selectedFile) return;

    setIsProcessing(true);
    setProcessingStatus('processing');
    setErrorMessage('');

    try {
      const buffer = await selectedFile.arrayBuffer();
      const workbook = XLSX.read(buffer, {
        type: 'buffer',
        cellDates: true,
        cellNF: false,
        cellText: true
      });

      // Get first sheet
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        throw new Error(currentLanguage === 'it' ? 'Nessun foglio trovato nel file Excel' : 'No sheets found in Excel file');
      }

      const worksheet = workbook.Sheets[firstSheetName];
      const data = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: null,
        raw: false
      }) as any[][];

      if (!data || data.length === 0) {
        throw new Error(translations.noDataFound);
      }

      // Find header row and parse data (simplified logic for modal-local processing)
      let headerRowIndex = -1;
      const columnMapping: Record<string, number> = {};

      // Look for headers in first 20 rows
      for (let i = 0; i < Math.min(20, data.length); i++) {
        const row = data[i];
        if (!row || row.length < 5) continue;

        const rowText = row.join(' ').toLowerCase();
        if (rowText.includes('comune') || rowText.includes('foglio') || rowText.includes('part') || rowText.includes('sup')) {
          headerRowIndex = i;
          
          // Map columns
          row.forEach((header, index) => {
            if (!header) return;
            const headerLower = header.toString().toLowerCase().trim();
            
            if (headerLower.includes('comune')) columnMapping.comune = index;
            if (headerLower.includes('foglio')) columnMapping.foglio = index;
            if (headerLower.includes('part')) columnMapping.particella = index;
            if (headerLower.includes('sup') && headerLower.includes('util')) columnMapping.superficie = index;
            if (headerLower.includes('qualita') || headerLower.includes('macrouso')) columnMapping.cultivationType = index;
          });
          break;
        }
      }

      if (headerRowIndex === -1) {
        throw new Error(currentLanguage === 'it' ? 'Intestazioni colonne non trovate. Verifica il formato del file.' : 'Column headers not found. Please check file format.');
      }

      // Parse parcel data
      const parcels: ParsedParcel[] = [];
      for (let i = headerRowIndex + 1; i < data.length; i++) {
        const row = data[i];
        if (!row || !row[columnMapping.comune] || !row[columnMapping.foglio]) continue;

        // Handle European decimal format (comma as decimal separator and thousand separators)
        const superficieStr = row[columnMapping.superficie]?.toString() || '0';
        // Parse using European decimal format (handles 1.234,56 and 0,45 formats)
        const superficieValue = parseEuropeanNumber(superficieStr) || 0;
        const superficie = superficieValue / 10000; // Convert m² to ha
        if (superficie <= 0) continue;

        const cultivationType = row[columnMapping.cultivationType]?.toString() || 'frumento';
        
        // CO2 calculation using shared catalog
        let co2Rate;
        try {
          co2Rate = getCO2BaseRate(cultivationType.toLowerCase());
        } catch {
          // Fallback to default rate for unknown crop types
          co2Rate = 2.8;
        }
                       
        const annualCO2 = superficie * co2Rate;
        // Removed unauthorized Euro calculations per user requirements

        parcels.push({
          foglio: row[columnMapping.foglio]?.toString() || '',
          particella: row[columnMapping.particella]?.toString() || '',
          subalterno: row[columnMapping.subalterno]?.toString() || undefined,
          comune: row[columnMapping.comune]?.toString() || '',
          provincia: '', // Will be filled later
          superficie,
          superficieUtile: superficie,  // Same as superficie for now
          superficieCatastale: superficie,  // Same as superficie for now
          cultivationType,
          annualCO2
          // carbonCredits removed - no financial calculations per user requirements
        });
      }

      if (parcels.length === 0) {
        throw new Error(translations.noDataFound);
      }

      setParsedData(parcels);
      setProcessingStatus('success');
      
      toast({
        title: translations.parsingSuccess,
        description: currentLanguage === 'it' 
          ? `${parcels.length} parcelle elaborate con successo`
          : `${parcels.length} parcels processed successfully`,
      });

    } catch (error) {
      console.error('Excel processing error:', error);
      const errorMsg = error instanceof Error ? error.message : translations.parsingError;
      setErrorMessage(errorMsg);
      setProcessingStatus('error');
      
      toast({
        title: translations.parsingError,
        description: errorMsg,
        variant: 'destructive'
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const clearFile = () => {
    setSelectedFile(null);
    setParsedData([]);
    setProcessingStatus('idle');
    setErrorMessage('');
    setIsSaving(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const resetToUpload = () => {
    setProcessingStatus('idle');
    setParsedData([]);
    setErrorMessage('');
  };

  // Per-Tree Tab Functions
  const validateTreeForm = (): boolean => {
    const errors: Record<string, boolean> = {};
    
    if (!currentTreeForm.species) errors.species = true;
    if (!currentTreeForm.plantCount || isNaN(Number(currentTreeForm.plantCount)) || Number(currentTreeForm.plantCount) <= 0) errors.plantCount = true;
    if (!currentTreeForm.areaHa || isNaN(Number(currentTreeForm.areaHa)) || Number(currentTreeForm.areaHa) <= 0) errors.areaHa = true;
    if (!currentTreeForm.comune.trim()) errors.comune = true;
    if (!currentTreeForm.foglio.trim()) errors.foglio = true;
    if (!currentTreeForm.particella.trim()) errors.particella = true;
    
    setTreeFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const calculateTreeCO2 = () => {
    if (!currentTreeForm.species || !currentTreeForm.plantCount || !currentTreeForm.areaHa) return;
    
    const species = currentTreeForm.species as keyof typeof TREE_SPECIES_CO2_RATES;
    const speciesData = TREE_SPECIES_CO2_RATES[species];
    if (!speciesData) return;
    
    const plantCount = Number(currentTreeForm.plantCount);
    const areaHa = Number(currentTreeForm.areaHa);
    
    // Calculate CO₂ in tons per year
    const annualCO2Kg = plantCount * speciesData.co2PerTree;
    const annualCO2Tons = annualCO2Kg / 1000;
    // Euro calculations removed per user requirements - only CO₂ data allowed
    
    return {
      annualCO2Tons,
      // carbonCredits removed - no financial calculations allowed
      density: Math.round(plantCount / areaHa)
    };
  };

  const handleAddTreeEntry = () => {
    if (!validateTreeForm()) return;
    
    const calculation = calculateTreeCO2();
    if (!calculation) return;
    
    const newEntry: PerTreeEntry = {
      id: Date.now().toString(),
      species: currentTreeForm.species,
      plantCount: Number(currentTreeForm.plantCount),
      areaHa: Number(currentTreeForm.areaHa),
      comune: currentTreeForm.comune.trim(),
      provincia: currentTreeForm.provincia.trim(),
      foglio: currentTreeForm.foglio.trim(),
      particella: currentTreeForm.particella.trim(),
      subalterno: currentTreeForm.subalterno.trim() || undefined,
      estimatedCO2: calculation.annualCO2Tons,
      // ✅ CAPTURE SPACING VALUES FOR BACKEND
      rowSpacingM: inputMode === 'spacing' ? parseEuropeanNumber(rowSpacing) : undefined,
      plantSpacingM: inputMode === 'spacing' ? parseEuropeanNumber(treeSpacing) : undefined,
      // carbonCredits removed - no financial calculations per user requirements
      // Enhanced location data
      latitude: currentTreeForm.latitude ?? undefined,
      longitude: currentTreeForm.longitude ?? undefined,
      formattedAddress: currentTreeForm.formattedAddress,
      googleMapsUrl: currentTreeForm.googleMapsUrl,
      cadastralCode: currentTreeForm.cadastralCode
    };
    
    setPerTreeEntries(prev => [...prev, newEntry]);
    
    // Clear form
    setCurrentTreeForm({
      species: '',
      plantCount: '',
      areaHa: '',
      comune: '',
      provincia: '',
      foglio: '',
      particella: '',
      subalterno: '',
      // Enhanced location data
      latitude: null,
      longitude: null,
      formattedAddress: '',
      googleMapsUrl: '',
      cadastralCode: ''
    });
    setTreeFormErrors({});
    
    toast({
      title: translations.addedToList,
      description: currentLanguage === 'it' 
        ? `${newEntry.species} aggiunto con ${calculation.annualCO2Tons.toFixed(2)}t CO₂/anno`
        : `${newEntry.species} added with ${calculation.annualCO2Tons.toFixed(2)}t CO₂/year`,
    });
  };

  const removeTreeEntry = (id: string) => {
    setPerTreeEntries(prev => prev.filter(entry => entry.id !== id));
  };

  const clearTreeForm = () => {
    setCurrentTreeForm({
      species: '',
      plantCount: '',
      areaHa: '',
      comune: '',
      provincia: '',
      foglio: '',
      particella: '',
      subalterno: '',
      // Enhanced location data
      latitude: null,
      longitude: null,
      formattedAddress: '',
      googleMapsUrl: '',
      cadastralCode: ''
    });
    setTreeFormErrors({});
  };

  const convertTreeEntriesToParcels = (): ParsedParcel[] => {
    return perTreeEntries.map(entry => ({
      foglio: entry.foglio,
      particella: entry.particella,
      subalterno: entry.subalterno,
      comune: entry.comune,
      provincia: entry.provincia || '', // Use detected province or empty
      superficie: entry.areaHa,
      superficieUtile: entry.areaHa,  // Same as superficie for now
      superficieCatastale: entry.areaHa,  // Same as superficie for now
      cultivationType: entry.species,
      annualCO2: entry.estimatedCO2,
      // ✅ PASS SPACING DATA TO BACKEND
      rowSpacingM: entry.rowSpacingM,
      plantSpacingM: entry.plantSpacingM,
      // Enhanced location data
      latitude: entry.latitude,
      longitude: entry.longitude,
      formattedAddress: entry.formattedAddress,
      googleMapsUrl: entry.googleMapsUrl,
      cadastralCode: entry.cadastralCode
    }));
  };

  const handleSaveTreeParcels = async () => {
    if (perTreeEntries.length === 0) return;
    
    const parcelsToSave = convertTreeEntriesToParcels();
    setIsSaving(true);
    
    try {
      await saveDirectParcelsMutation.mutateAsync(parcelsToSave);
      // Clear per-tree entries after successful save
      setPerTreeEntries([]);
    } finally {
      setIsSaving(false);
    }
  };

  // Spacing Calculation Helper Functions
  const calculateDensity = (rowSpace: number, treeSpace: number): number => {
    if (rowSpace <= 0 || treeSpace <= 0) return 0;
    return 10000 / (rowSpace * treeSpace); // 10000 m²/ha
  };

  const validateSpacing = (spacing: number): boolean => {
    return spacing >= 0.5 && spacing <= 20;
  };

  const calculateTotalTrees = (density: number, surface: number): number => {
    return Math.round(density * surface);
  };

  const handleModeChange = (mode: 'count' | 'spacing') => {
    setInputMode(mode);
    setSpacingErrors({});
    
    if (mode === 'spacing' && currentTreeForm.areaHa) {
      // Auto-calculate when switching to spacing mode
      const rowValue = parseEuropeanNumber(rowSpacing);
      const treeValue = parseEuropeanNumber(treeSpacing);
      const area = parseEuropeanNumber(currentTreeForm.areaHa);
      
      if (rowValue && treeValue && area && rowValue > 0 && treeValue > 0 && area > 0) {
        const density = calculateDensity(rowValue, treeValue);
        const totalTrees = calculateTotalTrees(density, area);
        setCurrentTreeForm(prev => ({ ...prev, plantCount: totalTrees.toString() }));
      }
    }
  };

  const handleSpacingChange = (type: 'row' | 'tree', value: string) => {
    // Always update the state with the current input value (for display)
    if (type === 'row') {
      setRowSpacing(value);
    } else {
      setTreeSpacing(value);
    }
    
    const newErrors = { ...spacingErrors };
    
    // Only validate if the field is not empty
    if (value.trim() === '') {
      // Clear errors for empty fields (allow user to clear temporarily)
      delete newErrors[type];
      delete newErrors.density; // Clear density error when inputs are empty
    } else if (!isValidEuropeanNumber(value)) {
      // Invalid number format
      newErrors[type] = translations.invalidNumber;
      delete newErrors.density; // Clear density error when format is invalid
    } else {
      // Valid number format - now check range
      const numValue = parseEuropeanNumber(value);
      if (!numValue || !validateSpacing(numValue)) {
        newErrors[type] = translations.invalidSpacing;
        delete newErrors.density; // Clear density error when range is invalid
      } else {
        // Valid number and range - clear field error
        delete newErrors[type];
        
        // Now check density only if both fields are valid
        const rowValue = type === 'row' ? numValue : parseEuropeanNumber(rowSpacing);
        const treeValue = type === 'tree' ? numValue : parseEuropeanNumber(treeSpacing);
        
        if (rowValue && treeValue && rowValue > 0 && treeValue > 0) {
          const density = calculateDensity(rowValue, treeValue);
          
          // Check species-specific density ranges
          const species = currentTreeForm.species as keyof typeof TREE_SPECIES_CO2_RATES;
          const speciesData = TREE_SPECIES_CO2_RATES[species];
          if (speciesData && (density < speciesData.minDensity * 0.5 || density > speciesData.maxDensity * 2)) {
            newErrors.density = currentLanguage === 'it' 
              ? `Densità ${density.toFixed(0)} fuori range consigliato (${speciesData.minDensity}-${speciesData.maxDensity} piante/ha)`
              : `Density ${density.toFixed(0)} outside recommended range (${speciesData.minDensity}-${speciesData.maxDensity} trees/ha)`;
          } else {
            delete newErrors.density;
            
            // Update plant count if no errors and area is available
            if (Object.keys(newErrors).length === 0 && currentTreeForm.areaHa) {
              const area = parseEuropeanNumber(currentTreeForm.areaHa);
              if (area && area > 0) {
                const totalTrees = calculateTotalTrees(density, area);
                setCurrentTreeForm(prev => ({ ...prev, plantCount: totalTrees.toString() }));
              }
            }
          }
        }
      }
    }
    
    setSpacingErrors(newErrors);
  };

  const getCurrentDensity = (): number => {
    if (inputMode === 'spacing') {
      const rowValue = parseEuropeanNumber(rowSpacing);
      const treeValue = parseEuropeanNumber(treeSpacing);
      if (rowValue && treeValue && rowValue > 0 && treeValue > 0) {
        return calculateDensity(rowValue, treeValue);
      }
    } else if (currentTreeForm.plantCount && currentTreeForm.areaHa) {
      return Number(currentTreeForm.plantCount) / Number(currentTreeForm.areaHa);
    }
    return 0;
  };

  // Critical useEffect: Watch area changes in spacing mode for real-time plant count updates
  useEffect(() => {
    if (inputMode === 'spacing' && Object.keys(spacingErrors).length === 0) {
      const rowValue = parseEuropeanNumber(rowSpacing);
      const treeValue = parseEuropeanNumber(treeSpacing);
      const area = parseEuropeanNumber(currentTreeForm.areaHa);
      
      if (rowValue && treeValue && area && rowValue > 0 && treeValue > 0 && area > 0) {
        const density = calculateDensity(rowValue, treeValue);
        const totalTrees = calculateTotalTrees(density, area);
        setCurrentTreeForm(prev => ({ ...prev, plantCount: totalTrees.toString() }));
      }
    }
  }, [inputMode, rowSpacing, treeSpacing, currentTreeForm.areaHa, spacingErrors]);

  // Monoculture Tab Functions
  const validateMonoForm = (): boolean => {
    const errors: Record<string, boolean> = {};
    
    if (!currentMonoForm.cropType) errors.cropType = true;
    if (!currentMonoForm.areaHa || isNaN(Number(currentMonoForm.areaHa)) || Number(currentMonoForm.areaHa) <= 0 || Number(currentMonoForm.areaHa) > 1000) errors.areaHa = true;
    if (!currentMonoForm.comune.trim()) errors.comune = true;
    if (!currentMonoForm.foglio.trim()) errors.foglio = true;
    if (!currentMonoForm.particella.trim()) errors.particella = true;
    
    setMonoFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const calculateMonocultureCO2 = () => {
    if (!currentMonoForm.cropType || !currentMonoForm.areaHa) return;
    
    const crop = MONOCULTURE_CROPS.find(c => c.key === currentMonoForm.cropType);
    if (!crop) return;
    
    const areaHa = Number(currentMonoForm.areaHa);
    
    // Calculate CO₂ in tons per year
    const annualCO2Tons = areaHa * crop.co2Rate;
    
    return {
      annualCO2Tons,
      co2PerHa: crop.co2Rate
    };
  };

  const handleAddMonoEntry = () => {
    if (!validateMonoForm()) return;
    
    const calculation = calculateMonocultureCO2();
    if (!calculation) return;
    
    const newEntry: MonocultureEntry = {
      id: Date.now().toString(),
      cropType: currentMonoForm.cropType,
      areaHa: Number(currentMonoForm.areaHa),
      comune: currentMonoForm.comune.trim(),
      provincia: currentMonoForm.provincia.trim(),
      foglio: currentMonoForm.foglio.trim(),
      particella: currentMonoForm.particella.trim(),
      subalterno: currentMonoForm.subalterno.trim() || undefined,
      yield: currentMonoForm.yield ? Number(currentMonoForm.yield) : undefined,
      estimatedCO2: calculation.annualCO2Tons,
      // Enhanced location data
      latitude: currentMonoForm.latitude ?? undefined,
      longitude: currentMonoForm.longitude ?? undefined,
      formattedAddress: currentMonoForm.formattedAddress,
      googleMapsUrl: currentMonoForm.googleMapsUrl,
      cadastralCode: currentMonoForm.cadastralCode
    };
    
    setMonocultureEntries(prev => [...prev, newEntry]);
    
    // Clear form
    setCurrentMonoForm({
      cropType: '',
      areaHa: '',
      comune: '',
      provincia: '',
      foglio: '',
      particella: '',
      subalterno: '',
      yield: '',
      // Enhanced location data
      latitude: null,
      longitude: null,
      formattedAddress: '',
      googleMapsUrl: '',
      cadastralCode: ''
    });
    setMonoFormErrors({});
    
    const crop = MONOCULTURE_CROPS.find(c => c.key === newEntry.cropType);
    const cropLabel = crop?.label[currentLanguage as 'it' | 'en'] || newEntry.cropType;
    
    toast({
      title: translations.addedToList,
      description: currentLanguage === 'it' 
        ? `${cropLabel} aggiunto con ${calculation.annualCO2Tons.toFixed(2)}t CO₂/anno`
        : `${cropLabel} added with ${calculation.annualCO2Tons.toFixed(2)}t CO₂/year`,
    });
  };

  const removeMonoEntry = (id: string) => {
    setMonocultureEntries(prev => prev.filter(entry => entry.id !== id));
  };

  const clearMonoForm = () => {
    setCurrentMonoForm({
      cropType: '',
      areaHa: '',
      comune: '',
      provincia: '',
      foglio: '',
      particella: '',
      subalterno: '',
      yield: '',
      // Enhanced location data
      latitude: null,
      longitude: null,
      formattedAddress: '',
      googleMapsUrl: '',
      cadastralCode: ''
    });
    setMonoFormErrors({});
  };

  const convertMonoEntriesToParcels = (): ParsedParcel[] => {
    return monocultureEntries.map(entry => ({
      foglio: entry.foglio,
      particella: entry.particella,
      subalterno: entry.subalterno,
      comune: entry.comune,
      provincia: entry.provincia || '', // Use detected province or empty
      superficie: entry.areaHa,
      cultivationType: entry.cropType,
      annualCO2: entry.estimatedCO2,
      // Enhanced location data
      latitude: entry.latitude,
      longitude: entry.longitude,
      formattedAddress: entry.formattedAddress,
      googleMapsUrl: entry.googleMapsUrl,
      cadastralCode: entry.cadastralCode
    }));
  };

  const handleSaveMonoParcels = async () => {
    if (monocultureEntries.length === 0) return;
    
    const parcelsToSave = convertMonoEntriesToParcels();
    setIsSaving(true);
    
    try {
      await saveDirectParcelsMutation.mutateAsync(parcelsToSave);
      // Clear monoculture entries after successful save
      setMonocultureEntries([]);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl max-h-[95vh] overflow-y-auto bg-white border border-gray-200 shadow-lg">
        <DialogHeader className="pb-6 border-b border-slate-200">
          <DialogTitle className="flex items-center text-2xl font-semibold text-slate-800">
            <div className="bg-green-100 p-2 rounded-lg mr-3">
              <TreePine className="w-7 h-7 text-green-600" />
            </div>
            {translations.title}
          </DialogTitle>
          <DialogDescription className="text-slate-600 mt-3 text-base">
            {currentLanguage === 'it' 
              ? 'Scegli il metodo di input più adatto per aggiungere le tue parcelle al progetto di carbon farming'
              : 'Choose the most suitable input method to add your parcels to the carbon farming project'}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-8">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-8 bg-slate-100 border border-slate-200 p-1 rounded-xl h-14">
              <TabsTrigger 
                value="excel-import" 
                className="flex items-center gap-2 h-11 px-6 rounded-lg data-[state=active]:bg-white data-[state=active]:text-blue-700 data-[state=active]:shadow-sm font-medium transition-all"
                data-testid="tab-excel-import"
              >
                <FileSpreadsheet className="w-5 h-5" />
                {translations.excelImportTab}
              </TabsTrigger>
              <TabsTrigger 
                value="per-tree-input" 
                className="flex items-center gap-2 h-11 px-6 rounded-lg data-[state=active]:bg-white data-[state=active]:text-green-700 data-[state=active]:shadow-sm font-medium transition-all"
                data-testid="tab-per-tree-input"
              >
                <TreePine className="w-5 h-5" />
                {translations.perTreeInputTab}
              </TabsTrigger>
              <TabsTrigger 
                value="monoculture-input" 
                className="flex items-center gap-2 h-11 px-6 rounded-lg data-[state=active]:bg-white data-[state=active]:text-amber-700 data-[state=active]:shadow-sm font-medium transition-all"
                data-testid="tab-monoculture-input"
              >
                <Wheat className="w-5 h-5" />
                {translations.monocultureInputTab}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="excel-import" className="space-y-6">
              <Card className="banking-surface">
                <CardHeader className="bg-white border-b border-gray-100 rounded-t-lg">
                  <CardTitle className="flex items-center text-xl text-blue-800 font-semibold">
                    <FileSpreadsheet className="w-6 h-6 mr-3 text-blue-600" />
                    {translations.excelImportTab}
                  </CardTitle>
                  <p className="text-blue-700 text-sm mt-2">{translations.excelImportDesc}</p>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* File Upload Area */}
                  <div className={`border-2 border-dashed rounded-lg p-6 text-center transition-all ${
                    selectedFile ? 'border-blue-300 bg-blue-50' : 'border-gray-300 bg-gray-50 hover:border-blue-300'
                  }`}>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileSelect}
                      accept=".xlsx,.xls"
                      className="hidden"
                      data-testid="input-excel-file"
                    />
                    
                    {!selectedFile ? (
                      <div className="space-y-3">
                        <FileSpreadsheet className="w-12 h-12 mx-auto text-blue-400" />
                        <div>
                          <p className="text-lg font-medium text-gray-700 mb-1">
                            {translations.dragDropHint}
                          </p>
                          <Button
                            variant="outline"
                            onClick={() => setShowPreUploadDialog(true)}
                            className="mx-2"
                            data-testid="button-select-excel"
                          >
                            <Upload className="w-4 h-4 mr-2" />
                            {translations.clickToSelect}
                          </Button>
                        </div>
                        <p className="text-sm text-gray-500">
                          {translations.supportedFormats}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center justify-center space-x-2">
                          <File className="w-8 h-8 text-blue-500" />
                          <div className="text-left">
                            <p className="font-medium text-gray-800">{selectedFile.name}</p>
                            <p className="text-sm text-gray-600">
                              {translations.fileSize}: {formatFileSize(selectedFile.size)}
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={clearFile}
                            className="text-gray-500 hover:text-red-500"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* ✅ UNRECOGNIZED CROPS WARNING */}
                  {showUnrecognizedWarning && unrecognizedCrops.length > 0 && !isSaving && (
                    <UnrecognizedCropWarning
                      unrecognizedCrops={unrecognizedCrops}
                      onResolve={handleCropMappingResolve}
                      onSkip={handleCropMappingSkip}
                    />
                  )}

                  {/* ✅ GLOBAL SAVING INDICATOR (for crop mapping resolution) */}
                  {isSaving && (
                    <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-8">
                      <div className="flex flex-col items-center justify-center space-y-4">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-blue-600"></div>
                        <div className="text-center space-y-2">
                          <p className="text-lg font-semibold text-blue-900">
                            {currentLanguage === 'it' 
                              ? '⏳ Salvataggio in corso...' 
                              : '⏳ Saving in progress...'}
                          </p>
                          <p className="text-sm text-blue-700">
                            {currentLanguage === 'it'
                              ? 'Attendere prego, il sistema sta elaborando le parcelle'
                              : 'Please wait, the system is processing the parcels'}
                          </p>
                          <p className="text-xs text-blue-600 font-mono mt-2">
                            {currentLanguage === 'it'
                              ? 'Non chiudere questa finestra'
                              : 'Do not close this window'}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Process Button */}
                  {selectedFile && processingStatus === 'idle' && !showUnrecognizedWarning && !isSaving && (
                    <div className="text-center">
                      <Button
                        onClick={handleParseExcel}
                        disabled={isProcessing}
                        className="px-8 py-2"
                        data-testid="button-upload-excel"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        {translations.uploadExcel}
                      </Button>
                    </div>
                  )}

                  {/* Processing Status */}
                  {isProcessing && (
                    <div className="text-center space-y-2">
                      <div className="flex items-center justify-center space-x-2">
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                        <span className="text-blue-600 font-medium">{translations.processing}</span>
                      </div>
                    </div>
                  )}

                  {/* Success Status with Preview */}
                  {processingStatus === 'success' && parsedData.length > 0 && (
                    <div className="space-y-4">
                      <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-3">
                        <div className="flex items-center space-x-2 text-green-700">
                          <CheckCircle className="w-5 h-5" />
                          <span className="font-medium">{translations.parsingSuccess}</span>
                        </div>
                        <div className="text-sm text-green-600">
                          <p><strong>{translations.fileName}:</strong> {selectedFile?.name}</p>
                          <p><strong>{translations.rowsParsed}:</strong> {parsedData.length}</p>
                          <p><strong>Total CO₂:</strong> {parsedData.reduce((sum, p) => sum + p.annualCO2, 0).toFixed(2)} t/anno</p>
                        </div>
                      </div>

                      {/* ✅ NEW: Clear explanation instead of misleading preview */}
                      <Card className="border-blue-200 bg-blue-50">
                        <CardContent className="pt-6">
                          <div className="space-y-4">
                            <div className="flex items-start space-x-3">
                              <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                                <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                              </div>
                              <div className="flex-1">
                                <h4 className="font-semibold text-blue-900 mb-2">
                                  {currentLanguage === 'it' 
                                    ? '📊 File Excel rilevato e validato' 
                                    : '📊 Excel file detected and validated'}
                                </h4>
                                <div className="space-y-2 text-sm text-blue-800">
                                  <p>
                                    <strong className="font-medium">
                                      {currentLanguage === 'it' ? '✓ Righe rilevate:' : '✓ Rows detected:'}
                                    </strong> {parsedData.length}
                                  </p>
                                  <div className="bg-white/60 border border-blue-200 rounded-lg p-3 mt-3">
                                    <p className="text-blue-700 font-medium mb-1">
                                      {currentLanguage === 'it' 
                                        ? '🔄 Elaborazione Backend (1:1 Row Mapping)' 
                                        : '🔄 Backend Processing (1:1 Row Mapping)'}
                                    </p>
                                    <ul className="text-xs text-blue-600 space-y-1 ml-4 list-disc">
                                      <li>{currentLanguage === 'it' 
                                        ? 'Ogni riga Excel = 1 riga nel database (nessuna aggregazione)' 
                                        : 'Each Excel row = 1 database row (no aggregation)'}</li>
                                      <li>{currentLanguage === 'it' 
                                        ? 'Riconoscimento automatico delle colture (es. "grano" → "FRUMENTO")' 
                                        : 'Automatic crop recognition (e.g., "wheat" → "FRUMENTO")'}</li>
                                      <li>{currentLanguage === 'it' 
                                        ? 'Calcolo CO₂ con standard EUFD2025-001' 
                                        : 'CO₂ calculation with EUFD2025-001 standard'}</li>
                                      <li>{currentLanguage === 'it' 
                                        ? 'Trasparenza totale: dati originali + normalizzati salvati' 
                                        : 'Full transparency: original + normalized data saved'}</li>
                                    </ul>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Action Buttons */}
                      <div className="flex justify-between gap-3">
                        <Button
                          variant="outline"
                          onClick={resetToUpload}
                          disabled={isSaving}
                          data-testid="button-back-to-upload"
                        >
                          <X className="w-4 h-4 mr-2" />
                          {translations.backToUpload}
                        </Button>
                        <Button
                          onClick={handleSaveParcels}
                          disabled={isSaving || parsedData.length === 0}
                          className="px-8"
                          data-testid="button-save-parcels"
                        >
                          {isSaving ? (
                            <>
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                              {translations.saving}
                            </>
                          ) : (
                            <>
                              <Save className="w-4 h-4 mr-2" />
                              {translations.saveParcels} ({parsedData.length})
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Error Status */}
                  {processingStatus === 'error' && errorMessage && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                      <div className="flex items-center space-x-2 text-red-700">
                        <AlertTriangle className="w-5 h-5" />
                        <span className="font-medium">{translations.parsingError}</span>
                      </div>
                      <p className="text-sm text-red-600 mt-1">{errorMessage}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="per-tree-input" className="space-y-6">
              <Card className="banking-surface">
                <CardHeader className="bg-white border-b border-gray-100 rounded-t-lg">
                  <CardTitle className="flex items-center text-xl text-green-800 font-semibold">
                    <TreePine className="w-6 h-6 mr-3 text-green-600" />
                    {translations.perTreeInputTab}
                  </CardTitle>
                  <p className="text-green-700 text-sm mt-2">{translations.perTreeInputDesc}</p>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Tree Species Selection and Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="tree-species" className="text-sm font-medium">
                          {translations.treeSpecies} *
                        </Label>
                        <Select
                          value={currentTreeForm.species}
                          onValueChange={(value) => setCurrentTreeForm(prev => ({ ...prev, species: value }))}
                        >
                          <SelectTrigger 
                            className={`w-full ${treeFormErrors.species ? 'border-red-300' : ''}`}
                            data-testid="select-tree-species"
                          >
                            <SelectValue placeholder={translations.selectSpecies} />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(TREE_SPECIES_CO2_RATES).map(([key, data]) => (
                              <SelectItem key={key} value={key}>
                                {getCropLabel(key, currentLanguage === 'it' ? 'it' : 'en')}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {treeFormErrors.species && (
                          <p className="text-xs text-red-600">{translations.required}</p>
                        )}
                      </div>

                      {/* Calculation Mode Toggle */}
                      <div className="space-y-3 p-4 bg-gray-50 rounded-lg border">
                        <Label className="text-sm font-medium text-gray-700">
                          {translations.calculationMode} *
                        </Label>
                        <RadioGroup
                          value={inputMode}
                          onValueChange={(value) => handleModeChange(value as 'count' | 'spacing')}
                          className="flex flex-col space-y-2"
                          data-testid="radio-calculation-mode"
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="count" id="count-mode" data-testid="radio-direct-count" />
                            <Label htmlFor="count-mode" className="cursor-pointer text-sm">
                              {translations.directInput}
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="spacing" id="spacing-mode" data-testid="radio-spacing-calculation" />
                            <Label htmlFor="spacing-mode" className="cursor-pointer text-sm">
                              {translations.spacingCalculation}
                            </Label>
                          </div>
                        </RadioGroup>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="plant-count" className="text-sm font-medium">
                          {translations.plantCount} *
                          {inputMode === 'spacing' && (
                            <span className="text-xs text-gray-500 ml-2">({translations.calculatedAutomatically})</span>
                          )}
                        </Label>
                        <Input
                          id="plant-count"
                          type="text"
                          inputMode="decimal"
                          placeholder={inputMode === 'spacing' ? translations.calculatedAutomatically : translations.plantCountPlaceholder}
                          value={currentTreeForm.plantCount}
                          onChange={(e) => {
                            const value = e.target.value;
                            // Parse European number format for plant count input
                            if (inputMode === 'count' && (value === '' || isValidEuropeanNumber(value))) {
                              setCurrentTreeForm(prev => ({ ...prev, plantCount: Math.floor(parseEuropeanNumber(value) || 0).toString() }));
                            }
                          }}
                          className={`${treeFormErrors.plantCount ? 'border-red-300' : ''} ${inputMode === 'spacing' ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                          readOnly={inputMode === 'spacing'}
                          disabled={inputMode === 'spacing'}
                          data-testid="input-plant-count"
                        />
                        {treeFormErrors.plantCount && (
                          <p className="text-xs text-red-600">{translations.required}</p>
                        )}
                      </div>

                      {/* Spacing Inputs - Only show in spacing mode */}
                      {inputMode === 'spacing' && (
                        <div className="space-y-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                          <div className="text-sm font-medium text-blue-800 mb-3">
                            {translations.spacingCalculation}
                          </div>
                          
                          {/* Row and Tree Spacing */}
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label className="text-sm font-medium text-gray-700">
                                {translations.rowSpacing} *
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={rowSpacing}
                                onChange={(e) => handleSpacingChange('row', e.target.value)}
                                className={spacingErrors.row ? 'border-red-300' : ''}
                                data-testid="input-row-spacing"
                              />
                              {spacingErrors.row && (
                                <p className="text-xs text-red-600">{spacingErrors.row}</p>
                              )}
                            </div>
                            
                            <div className="space-y-2">
                              <Label className="text-sm font-medium text-gray-700">
                                {translations.treeSpacing} *
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={treeSpacing}
                                onChange={(e) => handleSpacingChange('tree', e.target.value)}
                                className={spacingErrors.tree ? 'border-red-300' : ''}
                                data-testid="input-tree-spacing"
                              />
                              {spacingErrors.tree && (
                                <p className="text-xs text-red-600">{spacingErrors.tree}</p>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-gray-600">{translations.spacingRange}</p>

                          {/* Density Display */}
                          {!spacingErrors.row && !spacingErrors.tree && !spacingErrors.density && (
                            <div className="bg-white rounded-lg p-3 border border-blue-200">
                              <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                  <div className="text-gray-600">{translations.density}</div>
                                  <div className="font-semibold text-blue-700">
                                    {getCurrentDensity().toFixed(0)} {translations.treesPerHa}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-gray-600">{translations.totalTrees}</div>
                                  <div className="font-semibold text-blue-700">
                                    {currentTreeForm.plantCount || 0}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Density Error */}
                          {spacingErrors.density && (
                            <Alert variant="destructive" data-testid="alert-density-error">
                              <AlertTriangle className="h-4 w-4" />
                              <AlertDescription>{spacingErrors.density}</AlertDescription>
                            </Alert>
                          )}
                        </div>
                      )}

                      <div className="space-y-2">
                        <Label htmlFor="area-ha" className="text-sm font-medium">
                          {translations.parcelArea} *
                        </Label>
                        <Input
                          id="area-ha"
                          type="text"
                          inputMode="decimal"
                          placeholder={translations.areaPlaceholder}
                          value={currentTreeForm.areaHa}
                          onChange={(e) => {
                            const value = e.target.value;
                            // Parse European number format for area input
                            if (value === '' || isValidEuropeanNumber(value)) {
                              setCurrentTreeForm(prev => ({ ...prev, areaHa: value }));
                            }
                          }}
                          className={treeFormErrors.areaHa ? 'border-red-300' : ''}
                          data-testid="input-area-ha"
                        />
                        {treeFormErrors.areaHa && (
                          <p className="text-xs text-red-600">{translations.required}</p>
                        )}
                      </div>
                    </div>

                    {/* Species Information Panel */}
                    <div className="bg-white/60 border border-green-200 rounded-lg p-4">
                      <h4 className="font-medium text-green-800 mb-3 flex items-center">
                        <TreePine className="w-4 h-4 mr-2" />
                        {currentTreeForm.species ? 
                          `${currentTreeForm.species.charAt(0).toUpperCase() + currentTreeForm.species.slice(1)} - ${translations.densityInfo}` : 
                          translations.selectSpecies
                        }
                      </h4>
                      {currentTreeForm.species && TREE_SPECIES_CO2_RATES[currentTreeForm.species as keyof typeof TREE_SPECIES_CO2_RATES] && (
                        <div className="space-y-3 text-sm">
                          <div className="grid grid-cols-2 gap-2">
                            <div className="text-gray-600">
                              {translations.densityRange}
                            </div>
                            <div className="font-medium">
                              {TREE_SPECIES_CO2_RATES[currentTreeForm.species as keyof typeof TREE_SPECIES_CO2_RATES].minDensity}-{TREE_SPECIES_CO2_RATES[currentTreeForm.species as keyof typeof TREE_SPECIES_CO2_RATES].maxDensity} {translations.treesPerHa}
                            </div>
                            <div className="text-gray-600">
                              {translations.co2PerTree}:
                            </div>
                            <div className="font-medium">
                              {TREE_SPECIES_CO2_RATES[currentTreeForm.species as keyof typeof TREE_SPECIES_CO2_RATES].co2PerTree} {translations.kgYear}
                            </div>
                          </div>

                          {/* Spacing Mode Recommendations */}
                          {inputMode === 'spacing' && (() => {
                            const speciesData = TREE_SPECIES_CO2_RATES[currentTreeForm.species as keyof typeof TREE_SPECIES_CO2_RATES];
                            // Calculate recommended spacing ranges from density
                            // For typical density: spacing = sqrt(10000 / density)
                            const typicalSpacing = Math.sqrt(10000 / speciesData.typicalDensity);
                            const minSpacing = Math.sqrt(10000 / speciesData.maxDensity);
                            const maxSpacing = Math.sqrt(10000 / speciesData.minDensity);
                            
                            return (
                              <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                                <div className="text-xs font-medium text-blue-800 mb-2">
                                  {currentLanguage === 'it' ? 'Raccomandazioni Spaziature' : 'Spacing Recommendations'}
                                </div>
                                <div className="space-y-1 text-xs">
                                  <div className="text-gray-600">
                                    {currentLanguage === 'it' ? 'Spaziatura tipica:' : 'Typical spacing:'} {typicalSpacing.toFixed(1)}m × {typicalSpacing.toFixed(1)}m
                                  </div>
                                  <div className="text-gray-600">
                                    {currentLanguage === 'it' ? 'Range consigliato:' : 'Recommended range:'} {minSpacing.toFixed(1)}m - {maxSpacing.toFixed(1)}m
                                  </div>
                                </div>
                              </div>
                            );
                          })()}

                          {currentTreeForm.plantCount && currentTreeForm.areaHa && (
                            <div className="mt-3 pt-3 border-t border-green-200">
                              <div className="text-xs text-gray-500 mb-1">{translations.currentDensity}</div>
                              <div className="font-medium">
                                {getCurrentDensity().toFixed(0)} {translations.treesPerHa}
                              </div>
                              {/* Density Status Indicator */}
                              {(() => {
                                const currentDensity = getCurrentDensity();
                                const speciesData = TREE_SPECIES_CO2_RATES[currentTreeForm.species as keyof typeof TREE_SPECIES_CO2_RATES];
                                const isWithinRange = currentDensity >= speciesData.minDensity && currentDensity <= speciesData.maxDensity;
                                return (
                                  <div className={`text-xs mt-1 ${isWithinRange ? 'text-green-600' : 'text-amber-600'}`}>
                                    {isWithinRange 
                                      ? (currentLanguage === 'it' ? '✓ Densità ottimale' : '✓ Optimal density')
                                      : (currentLanguage === 'it' ? '⚠ Fuori range tipico' : '⚠ Outside typical range')
                                    }
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Location Information */}
                  <div className="border-t pt-6">
                    <h4 className="font-medium text-gray-800 mb-4 flex items-center">
                      <MapPin className="w-4 h-4 mr-2" />
                      {translations.locationInfo}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium flex items-center">
                          <Navigation className="w-4 h-4 mr-2 text-green-600" />
                          {translations.comune} *
                          {currentTreeForm.latitude && currentTreeForm.longitude && (
                            <Badge variant="secondary" className="ml-2 text-xs bg-green-100 text-green-700">
                              <Target className="w-3 h-3 mr-1" />
                              {translations.coordinatesFound}
                            </Badge>
                          )}
                        </Label>
                        <div className="space-y-2">
                          <MunicipalityAutocomplete
                            onMunicipalitySelect={handleTreeMunicipalitySelect}
                            placeholder={translations.searchMunicipality}
                            className={treeFormErrors.comune ? 'border-red-300' : ''}
                            cityValue={currentTreeForm.comune}
                            provinceValue={currentTreeForm.provincia}
                            onCityChange={(value) => setCurrentTreeForm(prev => ({ ...prev, comune: value }))}
                            onProvinceChange={(value) => setCurrentTreeForm(prev => ({ ...prev, provincia: value }))}
                          />
                          {/* Advanced Location Search Option */}
                          <details className="bg-blue-50 border border-blue-200 rounded-lg">
                            <summary className="cursor-pointer px-3 py-2 text-xs text-blue-700 hover:text-blue-800">
                              {translations.advancedLocation}
                            </summary>
                            <div className="p-3 pt-1">
                              <EnhancedLocationInput
                                onLocationSelect={handleTreeLocationSelect}
                                projectType="carbon"
                                placeholder={currentLanguage === 'it' ? 'Ricerca precisa ubicazione...' : 'Precise location search...'}
                                className="text-sm"
                              />
                            </div>
                          </details>
                        </div>
                        {treeFormErrors.comune && (
                          <p className="text-xs text-red-600">{translations.required}</p>
                        )}
                        {/* Coordinate Display */}
                        {currentTreeForm.latitude && currentTreeForm.longitude && (
                          <div className="bg-green-50 border border-green-200 rounded-md p-2 text-xs">
                            <div className="grid grid-cols-2 gap-1 text-green-700">
                              <div><span className="font-medium">{translations.latitude}:</span> {currentTreeForm.latitude.toFixed(6)}</div>
                              <div><span className="font-medium">{translations.longitude}:</span> {currentTreeForm.longitude.toFixed(6)}</div>
                            </div>
                            {currentTreeForm.formattedAddress && (
                              <div className="mt-1 text-green-600">
                                <span className="font-medium">{translations.autoDetected}:</span> {currentTreeForm.formattedAddress}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="foglio" className="text-sm font-medium">
                          {translations.foglio} *
                        </Label>
                        <Input
                          id="foglio"
                          placeholder={translations.foglioPlaceholder}
                          value={currentTreeForm.foglio}
                          onChange={(e) => setCurrentTreeForm(prev => ({ ...prev, foglio: e.target.value }))}
                          className={treeFormErrors.foglio ? 'border-red-300' : ''}
                          data-testid="input-foglio"
                        />
                        {treeFormErrors.foglio && (
                          <p className="text-xs text-red-600">{translations.required}</p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="particella" className="text-sm font-medium">
                          {translations.particella} *
                        </Label>
                        <Input
                          id="particella"
                          placeholder={translations.particellaPlaceholder}
                          value={currentTreeForm.particella}
                          onChange={(e) => setCurrentTreeForm(prev => ({ ...prev, particella: e.target.value }))}
                          className={treeFormErrors.particella ? 'border-red-300' : ''}
                          data-testid="input-particella"
                        />
                        {treeFormErrors.particella && (
                          <p className="text-xs text-red-600">{translations.required}</p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="space-y-2">
                        <Label htmlFor="subalterno" className="text-sm font-medium">
                          {translations.subalterno}
                        </Label>
                        <Input
                          id="subalterno"
                          placeholder={translations.subalternoPlaceholder}
                          value={currentTreeForm.subalterno}
                          onChange={(e) => setCurrentTreeForm(prev => ({ ...prev, subalterno: e.target.value }))}
                          className="max-w-xs"
                          data-testid="input-subalterno"
                        />
                      </div>
                    </div>
                  </div>

                  {/* CO₂ Calculation and Actions */}
                  {currentTreeForm.species && currentTreeForm.plantCount && currentTreeForm.areaHa && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-medium text-blue-800 mb-3 flex items-center">
                        <Calculator className="w-4 h-4 mr-2" />
                        {translations.estimatedCO2}
                      </h4>
                      {(() => {
                        const calc = calculateTreeCO2();
                        return calc ? (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                            <div>
                              <div className="text-gray-600">{translations.estimatedCO2}:</div>
                              <div className="font-medium text-lg">{calc.annualCO2Tons.toFixed(2)} {translations.tPerYear}</div>
                            </div>
                            <div>
                              <div className="text-gray-600">Densità:</div>
                              <div className="font-medium text-lg">{calc.density} piante/ha</div>
                            </div>
                          </div>
                        ) : null;
                      })()}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex gap-3">
                    <Button
                      onClick={handleAddTreeEntry}
                      disabled={!currentTreeForm.species || !currentTreeForm.plantCount || !currentTreeForm.areaHa || !currentTreeForm.comune || !currentTreeForm.foglio || !currentTreeForm.particella}
                      className="flex-1"
                      data-testid="button-add-tree-entry"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      {translations.addToList}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={clearTreeForm}
                      data-testid="button-clear-tree-form"
                    >
                      <X className="w-4 h-4 mr-2" />
                      {translations.clearForm}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Tree Entries Preview */}
              {perTreeEntries.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">{translations.treeListTitle}</CardTitle>
                    <div className="flex gap-6 text-sm text-gray-600">
                      <div>
                        <span className="font-medium">{translations.totalCO2}:</span>{' '}
                        {perTreeEntries.reduce((sum, entry) => sum + entry.estimatedCO2, 0).toFixed(2)} {translations.tPerYear}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-64 w-full border rounded-md">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{translations.treeSpecies}</TableHead>
                            <TableHead>{translations.plantCount}</TableHead>
                            <TableHead>{translations.parcelArea}</TableHead>
                            <TableHead>{translations.comune}</TableHead>
                            <TableHead>{translations.foglio}</TableHead>
                            <TableHead>{translations.particella}</TableHead>
                            <TableHead>{translations.estimatedCO2}</TableHead>
                            <TableHead></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {perTreeEntries.map((entry) => (
                            <TableRow key={entry.id} data-testid={`tree-entry-${entry.id}`}>
                              <TableCell className="font-medium">{entry.species}</TableCell>
                              <TableCell>{entry.plantCount}</TableCell>
                              <TableCell>{entry.areaHa} ha</TableCell>
                              <TableCell>{entry.comune}</TableCell>
                              <TableCell>{entry.foglio}</TableCell>
                              <TableCell>{entry.particella}</TableCell>
                              <TableCell>{entry.estimatedCO2.toFixed(2)} t/anno</TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeTreeEntry(entry.id)}
                                  className="text-red-600 hover:text-red-700"
                                  data-testid={`button-remove-entry-${entry.id}`}
                                >
                                  <X className="w-4 h-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </ScrollArea>

                    {/* Save Button */}
                    <div className="flex justify-end mt-4">
                      <Button
                        onClick={handleSaveTreeParcels}
                        disabled={isSaving || perTreeEntries.length === 0}
                        className="px-8"
                        data-testid="button-save-tree-parcels"
                      >
                        {isSaving ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            {translations.saving}
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4 mr-2" />
                            {translations.saveParcels} ({perTreeEntries.length})
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* No Entries Message */}
              {perTreeEntries.length === 0 && (
                <Card className="border-gray-200">
                  <CardContent className="text-center py-8">
                    <TreePine className="w-8 h-8 mx-auto mb-3 text-gray-400" />
                    <p className="text-gray-600">{translations.noEntriesYet}</p>
                    <p className="text-sm text-gray-500 mt-1">
                      {currentLanguage === 'it' 
                        ? 'Compila il form sopra per aggiungere parcelle arboree'
                        : 'Fill out the form above to add tree parcels'}
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="monoculture-input" className="space-y-6">
              {/* Monoculture Input Form */}
              <Card className="banking-surface">
                <CardHeader className="bg-white border-b border-gray-100 rounded-t-lg">
                  <CardTitle className="flex items-center text-xl text-amber-800 font-semibold">
                    <Wheat className="w-6 h-6 mr-3 text-amber-600" />
                    {translations.monoFormTitle}
                  </CardTitle>
                  <p className="text-amber-700 text-sm mt-2">{translations.monocultureInputDesc}</p>
                </CardHeader>
                <CardContent className="space-y-6 p-6">
                  {/* Crop Selection */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center">
                        <Wheat className="w-4 h-4 mr-2 text-amber-600" />
                        {translations.cropType} *
                      </Label>
                      <Select 
                        value={currentMonoForm.cropType} 
                        onValueChange={(value) => setCurrentMonoForm(prev => ({ ...prev, cropType: value }))}
                        data-testid="select-crop-type"
                      >
                        <SelectTrigger className={`h-11 ${monoFormErrors.cropType ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}>
                          <SelectValue placeholder={translations.selectCrop} />
                        </SelectTrigger>
                        <SelectContent>
                          {MONOCULTURE_CROPS.map(crop => (
                            <SelectItem key={crop.key} value={crop.key}>
                              <div className="flex justify-between items-center w-full">
                                <span className="font-medium">{crop.label[currentLanguage as 'it' | 'en']}</span>
                                <Badge variant="secondary" className="ml-2 text-xs">
                                  {crop.co2Rate} t/ha
                                </Badge>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {currentMonoForm.cropType && (
                        <div className="text-xs text-amber-700 bg-amber-100 p-2 rounded-md">
                          <div className="flex items-center">
                            <TrendingUp className="w-3 h-3 mr-1" />
                            {translations.co2PerHa}: {MONOCULTURE_CROPS.find(c => c.key === currentMonoForm.cropType)?.co2Rate || 0} t/ha/anno
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center">
                        <MapPin className="w-4 h-4 mr-2 text-amber-600" />
                        {translations.largeArea} *
                      </Label>
                      <Input
                        type="text"
                        inputMode="decimal"
                        placeholder={translations.largeAreaPlaceholder}
                        value={currentMonoForm.areaHa}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Parse European number format for area input
                          if (value === '' || isValidEuropeanNumber(value)) {
                            setCurrentMonoForm(prev => ({ ...prev, areaHa: value }));
                          }
                        }}
                        className={`h-11 ${monoFormErrors.areaHa ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}
                        data-testid="input-area"
                      />
                      <p className="text-xs text-gray-500">{translations.areaRange}</p>
                    </div>
                  </div>

                  {/* CO₂ Calculation Preview */}
                  {currentMonoForm.cropType && currentMonoForm.areaHa && Number(currentMonoForm.areaHa) > 0 && (
                    <Card className="bg-green-50 border-green-200">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center text-green-800">
                            <Calculator className="w-5 h-5 mr-2" />
                            <span className="font-medium">{translations.estimatedCO2}:</span>
                          </div>
                          <div className="text-right">
                            <div className="text-lg font-bold text-green-700">
                              {calculateMonocultureCO2()?.annualCO2Tons.toFixed(2) || 0} t/anno
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Location Information */}
                  <div className="space-y-4">
                    <div className="border-t pt-4">
                      <Label className="text-lg font-medium text-gray-800 mb-4 block">{translations.locationInfo}</Label>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="space-y-2 md:col-span-2">
                          <Label className="text-sm font-medium text-gray-700 flex items-center">
                            <Navigation className="w-4 h-4 mr-2 text-amber-600" />
                            {translations.comune} *
                            {currentMonoForm.latitude && currentMonoForm.longitude && (
                              <Badge variant="secondary" className="ml-2 text-xs bg-green-100 text-green-700">
                                <Target className="w-3 h-3 mr-1" />
                                {translations.coordinatesFound}
                              </Badge>
                            )}
                          </Label>
                          <div className="space-y-2">
                            <MunicipalityAutocomplete
                              onMunicipalitySelect={handleMonoMunicipalitySelect}
                              placeholder={translations.searchMunicipality}
                              className={monoFormErrors.comune ? 'border-red-300 bg-red-50' : 'border-gray-300'}
                              cityValue={currentMonoForm.comune}
                              provinceValue={currentMonoForm.provincia}
                              onCityChange={(value) => setCurrentMonoForm(prev => ({ ...prev, comune: value }))}
                              onProvinceChange={(value) => setCurrentMonoForm(prev => ({ ...prev, provincia: value }))}
                            />
                            {/* Advanced Location Search Option */}
                            <details className="bg-blue-50 border border-blue-200 rounded-lg">
                              <summary className="cursor-pointer px-3 py-2 text-xs text-blue-700 hover:text-blue-800">
                                {translations.advancedLocation}
                              </summary>
                              <div className="p-3 pt-1">
                                <EnhancedLocationInput
                                  onLocationSelect={handleMonoLocationSelect}
                                  projectType="carbon"
                                  placeholder={currentLanguage === 'it' ? 'Ricerca precisa ubicazione...' : 'Precise location search...'}
                                  className="text-sm"
                                />
                              </div>
                            </details>
                          </div>
                          {monoFormErrors.comune && (
                            <p className="text-xs text-red-600">{translations.required}</p>
                          )}
                          {/* Coordinate Display */}
                          {currentMonoForm.latitude && currentMonoForm.longitude && (
                            <div className="bg-green-50 border border-green-200 rounded-md p-2 text-xs">
                              <div className="grid grid-cols-2 gap-1 text-green-700">
                                <div><span className="font-medium">{translations.latitude}:</span> {currentMonoForm.latitude.toFixed(6)}</div>
                                <div><span className="font-medium">{translations.longitude}:</span> {currentMonoForm.longitude.toFixed(6)}</div>
                              </div>
                              {currentMonoForm.formattedAddress && (
                                <div className="mt-1 text-green-600">
                                  <span className="font-medium">{translations.autoDetected}:</span> {currentMonoForm.formattedAddress}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm font-medium text-gray-700">{translations.foglio} *</Label>
                          <Input
                            placeholder={translations.foglioPlaceholder}
                            value={currentMonoForm.foglio}
                            onChange={(e) => setCurrentMonoForm(prev => ({ ...prev, foglio: e.target.value }))}
                            className={`${monoFormErrors.foglio ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}
                            data-testid="input-foglio"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm font-medium text-gray-700">{translations.particella} *</Label>
                          <Input
                            placeholder={translations.particellaPlaceholder}
                            value={currentMonoForm.particella}
                            onChange={(e) => setCurrentMonoForm(prev => ({ ...prev, particella: e.target.value }))}
                            className={`${monoFormErrors.particella ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}
                            data-testid="input-particella"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm font-medium text-gray-700">{translations.subalterno}</Label>
                          <Input
                            placeholder={translations.subalternoPlaceholder}
                            value={currentMonoForm.subalterno}
                            onChange={(e) => setCurrentMonoForm(prev => ({ ...prev, subalterno: e.target.value }))}
                            className="border-gray-300"
                            data-testid="input-subalterno"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Optional Yield */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">{translations.yield}</Label>
                      <Input
                        type="text"
                        inputMode="decimal"
                        placeholder={translations.yieldPlaceholder}
                        value={currentMonoForm.yield}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Parse European number format for yield input
                          if (value === '' || isValidEuropeanNumber(value)) {
                            setCurrentMonoForm(prev => ({ ...prev, yield: value }));
                          }
                        }}
                        className="border-gray-300 max-w-xs"
                        data-testid="input-yield"
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-4 border-t">
                    <Button
                      onClick={handleAddMonoEntry}
                      disabled={!currentMonoForm.cropType || !currentMonoForm.areaHa || !currentMonoForm.comune || !currentMonoForm.foglio || !currentMonoForm.particella}
                      className="flex-1 bg-amber-600 hover:bg-amber-700 text-white h-11"
                      data-testid="button-add-mono-entry"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      {translations.addToList}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={clearMonoForm}
                      className="border-amber-300 text-amber-700 hover:bg-amber-50 h-11"
                      data-testid="button-clear-mono-form"
                    >
                      <X className="w-4 h-4 mr-2" />
                      {translations.clearForm}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Monoculture Entries List */}
              {monocultureEntries.length > 0 && (
                <Card className="border-green-300 bg-green-50 shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center text-lg text-green-800">
                      <Wheat className="w-5 h-5 mr-2" />
                      {translations.monoListTitle} ({monocultureEntries.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="max-h-80">
                      <div className="space-y-3">
                        {monocultureEntries.map((entry) => {
                          const crop = MONOCULTURE_CROPS.find(c => c.key === entry.cropType);
                          const cropLabel = crop?.label[currentLanguage as 'it' | 'en'] || entry.cropType;
                          return (
                            <div key={entry.id} className="bg-white rounded-lg p-4 border border-green-200">
                              <div className="flex justify-between items-start">
                                <div className="flex-1">
                                  <div className="flex items-center gap-3 mb-2">
                                    <Badge className="bg-amber-100 text-amber-800">{cropLabel}</Badge>
                                    <span className="text-sm text-gray-600">{entry.areaHa} ha</span>
                                  </div>
                                  <div className="text-sm text-gray-600 grid grid-cols-2 gap-2">
                                    <div><span className="font-medium">{translations.comune}:</span> {entry.comune}</div>
                                    <div><span className="font-medium">Foglio/Part:</span> {entry.foglio}/{entry.particella}</div>
                                  </div>
                                </div>
                                <div className="text-right ml-4">
                                  <div className="text-lg font-bold text-green-700">{entry.estimatedCO2.toFixed(2)} t/anno</div>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeMonoEntry(entry.id)}
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50 ml-2"
                                  data-testid={`button-remove-mono-${entry.id}`}
                                >
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </ScrollArea>

                    {/* Summary and Save */}
                    <div className="mt-6 pt-4 border-t border-green-300">
                      <div className="flex justify-between items-center mb-4">
                        <div className="text-green-800">
                          <div className="text-lg font-semibold">
                            {translations.totalCO2}: {monocultureEntries.reduce((sum, entry) => sum + entry.estimatedCO2, 0).toFixed(2)} {translations.tPerYear}
                          </div>
                        </div>
                      </div>
                      <Button
                        onClick={handleSaveMonoParcels}
                        disabled={isSaving}
                        className="w-full bg-green-600 hover:bg-green-700 text-white h-12 text-base font-medium"
                        data-testid="button-save-mono-parcels"
                      >
                        {isSaving ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            {translations.saving}...
                          </>
                        ) : (
                          <>
                            <Save className="w-5 h-5 mr-2" />
                            {translations.saveParcels} ({monocultureEntries.length})
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* No Entries Message */}
              {monocultureEntries.length === 0 && (
                <Card className="border-gray-200">
                  <CardContent className="text-center py-8">
                    <Wheat className="w-8 h-8 mx-auto mb-3 text-gray-400" />
                    <p className="text-gray-600">{translations.noEntriesYet}</p>
                    <p className="text-sm text-gray-500 mt-1">
                      {currentLanguage === 'it' 
                        ? 'Compila il form sopra per aggiungere parcelle monoculturali'
                        : 'Fill out the form above to add monoculture parcels'}
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>

      {/* ✅ PRE-UPLOAD DIALOG - Ask for default values before Excel upload */}
      <Dialog open={showPreUploadDialog} onOpenChange={setShowPreUploadDialog}>
        <DialogContent className="max-w-md bg-white border border-blue-200 shadow-xl">
          <DialogHeader className="pb-4 border-b border-gray-200">
            <DialogTitle className="flex items-center text-xl font-semibold text-blue-800">
              <AlertTriangle className="w-6 h-6 mr-2 text-orange-600" />
              {currentLanguage === 'it' ? 'Dati Catastali Mancanti' : 'Missing Cadastral Data'}
            </DialogTitle>
            <DialogDescription className="text-gray-600 mt-2">
              {currentLanguage === 'it' 
                ? 'Fornisci i valori di default che verranno utilizzati SOLO se mancano nell\'Excel:'
                : 'Provide default values that will be used ONLY if missing in the Excel:'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Provincia - REQUIRED */}
            <div>
              <Label className="text-gray-700 font-medium flex items-center">
                {currentLanguage === 'it' ? 'Provincia' : 'Province'}
                <Badge variant="destructive" className="ml-2 text-xs">
                  {currentLanguage === 'it' ? 'Obbligatorio' : 'Required'}
                </Badge>
              </Label>
              <Input
                value={defaultProvincia}
                onChange={(e) => {
                  setDefaultProvincia(e.target.value);
                  setPreUploadErrors({});
                }}
                placeholder={currentLanguage === 'it' ? 'es. Avellino' : 'e.g. Avellino'}
                className={`mt-1 ${preUploadErrors.provincia ? 'border-red-500' : ''}`}
                data-testid="input-default-provincia"
              />
              {preUploadErrors.provincia && (
                <p className="text-xs text-red-600 mt-1">
                  {currentLanguage === 'it' ? 'Campo obbligatorio' : 'Required field'}
                </p>
              )}
            </div>

            {/* Comune - OPTIONAL */}
            <div>
              <Label className="text-gray-700 font-medium flex items-center">
                {currentLanguage === 'it' ? 'Comune' : 'Municipality'}
                <Badge variant="outline" className="ml-2 text-xs">
                  {currentLanguage === 'it' ? 'Opzionale' : 'Optional'}
                </Badge>
              </Label>
              <Input
                value={defaultComune}
                onChange={(e) => setDefaultComune(e.target.value)}
                placeholder={currentLanguage === 'it' ? 'es. Caposele' : 'e.g. Caposele'}
                className="mt-1"
                data-testid="input-default-comune"
              />
            </div>

            {/* Subalterno - OPTIONAL */}
            <div>
              <Label className="text-gray-700 font-medium flex items-center">
                {currentLanguage === 'it' ? 'Subalterno' : 'Sub-parcel'}
                <Badge variant="outline" className="ml-2 text-xs">
                  {currentLanguage === 'it' ? 'Opzionale' : 'Optional'}
                </Badge>
              </Label>
              <Input
                value={defaultSubalterno}
                onChange={(e) => setDefaultSubalterno(e.target.value)}
                placeholder={currentLanguage === 'it' ? 'es. A' : 'e.g. A'}
                className="mt-1"
                data-testid="input-default-subalterno"
              />
            </div>

            {/* Info Alert */}
            <Alert className="bg-blue-50 border-blue-200">
              <AlertTriangle className="w-4 h-4 text-blue-600" />
              <AlertDescription className="text-sm text-blue-800">
                {currentLanguage === 'it' 
                  ? 'ℹ️ I valori presenti nell\'Excel avranno sempre priorità su questi default.'
                  : 'ℹ️ Values present in the Excel will always take priority over these defaults.'}
              </AlertDescription>
            </Alert>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <Button
              variant="outline"
              onClick={handlePreUploadCancel}
              data-testid="button-cancel-preupload"
            >
              {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
            </Button>
            <Button
              onClick={handlePreUploadConfirm}
              disabled={!defaultProvincia || defaultProvincia.trim() === ''}
              className="bg-blue-600 hover:bg-blue-700"
              data-testid="button-confirm-preupload"
            >
              <Upload className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Carica Excel' : 'Upload Excel'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}