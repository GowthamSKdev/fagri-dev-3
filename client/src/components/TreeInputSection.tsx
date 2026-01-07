import { useState, useEffect } from 'react';
import { Trees, Calculator, AlertTriangle, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useCropCatalogCompat } from '@/utils/cropCatalogCompat';

interface TreeFormData {
  cultivationType: string;
  superficie: number;
  plantCount: number;
}

interface TreeInputSectionProps {
  formData: TreeFormData;
  onFormDataChange: (updates: Partial<TreeFormData>) => void;
  currentLanguage: 'it' | 'en';
}

export function TreeInputSection({ formData, onFormDataChange, currentLanguage }: TreeInputSectionProps) {
  // ✅ MIKRO-SCHRITT 3: API Integration Hook
  const cropCatalog = useCropCatalogCompat();
  
  // Only show for per-plant crops - using API data
  if (!cropCatalog.api.isPerPlantCrop(formData.cultivationType)) {
    return null;
  }
  
  // Show loading state if API data not ready
  if (cropCatalog.api.isLoading) {
    return (
      <Card className="border-green-200 bg-green-50/50">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Trees className="w-5 h-5 text-green-600" />
            {currentLanguage === 'it' ? 'Caricamento...' : 'Loading...'}
          </CardTitle>
        </CardHeader>
      </Card>
    );
  }
  
  // Show error state if API failed
  if (cropCatalog.api.isError) {
    return (
      <Card className="border-red-200 bg-red-50/50">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            {currentLanguage === 'it' ? 'Errore nel caricamento dati' : 'Error loading data'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              {currentLanguage === 'it' 
                ? 'Impossibile caricare i dati delle colture. Riprova più tardi.' 
                : 'Unable to load crop data. Please try again later.'}
            </AlertDescription>
          </Alert>
          <div className="mt-4 flex justify-center">
            <Button 
              onClick={() => cropCatalog.api.refetch && cropCatalog.api.refetch()}
              disabled={cropCatalog.api.isLoading}
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${cropCatalog.api.isLoading ? 'animate-spin' : ''}`} />
              {currentLanguage === 'it' ? 'Riprova' : 'Retry'}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // State for mode selection
  const [inputMode, setInputMode] = useState<'count' | 'spacing'>('count');
  
  // State for spacing inputs - Start empty so user can input freely
  const [rowSpacing, setRowSpacing] = useState<string>('');
  const [treeSpacing, setTreeSpacing] = useState<string>('');
  
  // Error states
  const [errors, setErrors] = useState<{
    spacing?: string;
    density?: string;
    count?: string;
  }>({});

  // Translations
  const translations = {
    title: currentLanguage === 'it' ? 'Configurazione Alberi' : 'Tree Configuration',
    directInput: currentLanguage === 'it' ? 'Inserimento Diretto' : 'Direct Input',
    spacingCalculation: currentLanguage === 'it' ? 'Calcolo Spaziature' : 'Spacing Calculation',
    treeCount: currentLanguage === 'it' ? 'Numero di Alberi' : 'Number of Trees',
    rowSpacing: currentLanguage === 'it' ? 'Distanza tra Filari (m)' : 'Row Spacing (m)',
    treesSpacing: currentLanguage === 'it' ? 'Distanza tra Alberi (m)' : 'Tree Spacing (m)',
    density: currentLanguage === 'it' ? 'Densità' : 'Density',
    treesPerHa: currentLanguage === 'it' ? 'alberi/ha' : 'trees/ha',
    totalTrees: currentLanguage === 'it' ? 'Totale Alberi' : 'Total Trees',
    co2Absorption: currentLanguage === 'it' ? 'Assorbimento CO₂ Annuale' : 'Annual CO₂ Absorption',
    tons: currentLanguage === 'it' ? 'tonnellate' : 'tons',
    errorSpacing: currentLanguage === 'it' ? 'La spaziatura deve essere tra 0.5m e 20m' : 'Spacing must be between 0.5m and 20m',
    errorDensity: currentLanguage === 'it' ? 'Densità troppo alta o bassa (50-2000 alberi/ha consigliati)' : 'Density too high or low (50-2000 trees/ha recommended)',
    errorCount: currentLanguage === 'it' ? 'Il numero di alberi deve essere maggiore di 0' : 'Number of trees must be greater than 0'
  };

  // Calculate density from spacing
  const calculateDensity = (rowSpace: number, treeSpace: number): number => {
    if (rowSpace <= 0 || treeSpace <= 0) return 0;
    return 10000 / (rowSpace * treeSpace); // 10000 m²/ha
  };

  // Calculate total trees from density and surface
  const calculateTotalTrees = (density: number, surface: number): number => {
    return Math.round(density * surface);
  };

  // Calculate CO2 absorption - using API data with fail-safe
  const calculateCO2 = (treeCount: number, cropType: string): number => {
    // Fail-Fast: API must be ready and reliable
    if (!cropCatalog.api.isReady || cropCatalog.api.isError) {
      return 0; // Safe fallback to 0 for display purposes
    }
    
    const co2Rate = cropCatalog.api.getCO2Rate(cropType);
    
    // Validate that we got a meaningful rate
    if (co2Rate <= 0) {
      console.warn(`[TreeInputSection] No CO2 rate found for crop: ${cropType}`);
      return 0; // Safe fallback to 0 for display purposes
    }
    
    return treeCount * co2Rate;
  };

  // Validation functions
  const validateSpacing = (spacing: number): boolean => {
    return spacing >= 0.5 && spacing <= 20;
  };

  const validateDensity = (density: number): boolean => {
    return density >= 50 && density <= 2000;
  };

  // Handle mode change
  const handleModeChange = (mode: 'count' | 'spacing') => {
    setInputMode(mode);
    setErrors({});
    
    if (mode === 'spacing') {
      // Auto-calculate when switching to spacing mode
      const rowNum = parseFloat(rowSpacing) || 0;
      const treeNum = parseFloat(treeSpacing) || 0;
      const density = calculateDensity(rowNum, treeNum);
      const totalTrees = calculateTotalTrees(density, formData.superficie);
      onFormDataChange({ plantCount: totalTrees });
    }
  };

  // Handle spacing changes
  const handleSpacingChange = (type: 'row' | 'tree', value: string) => {
    // Allow empty string or valid number input
    if (type === 'row') {
      setRowSpacing(value);
    } else {
      setTreeSpacing(value);
    }
    
    const numValue = parseFloat(value) || 0;
    
    // Only validate if user has entered something
    const newErrors = { ...errors };
    if (value && !validateSpacing(numValue)) {
      newErrors.spacing = translations.errorSpacing;
    } else {
      delete newErrors.spacing;
    }
    
    // Calculate and validate density
    const newRowSpacing = type === 'row' ? numValue : (parseFloat(rowSpacing) || 0);
    const newTreeSpacing = type === 'tree' ? numValue : (parseFloat(treeSpacing) || 0);
    const density = calculateDensity(newRowSpacing, newTreeSpacing);
    
    if (density > 0 && !validateDensity(density)) {
      newErrors.density = translations.errorDensity;
    } else {
      delete newErrors.density;
    }
    
    setErrors(newErrors);
    
    // Update plant count if no errors and we have values
    if (Object.keys(newErrors).length === 0 && newRowSpacing > 0 && newTreeSpacing > 0) {
      const totalTrees = calculateTotalTrees(density, formData.superficie);
      onFormDataChange({ plantCount: totalTrees });
    }
  };

  // Handle direct count change
  const handleCountChange = (value: string) => {
    const count = parseInt(value) || 0;
    
    const newErrors = { ...errors };
    if (count <= 0) {
      newErrors.count = translations.errorCount;
    } else {
      delete newErrors.count;
    }
    
    setErrors(newErrors);
    onFormDataChange({ plantCount: count });
  };

  // Calculate current values
  const currentDensity = calculateDensity(parseFloat(rowSpacing) || 0, parseFloat(treeSpacing) || 0);
  const currentCO2 = calculateCO2(formData.plantCount || 0, formData.cultivationType);

  return (
    <Card className="border-green-200 bg-green-50/50">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg flex items-center gap-2">
          <Trees className="w-5 h-5 text-green-600" />
          {translations.title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Mode Selection */}
        <div className="space-y-3">
          <Label className="text-sm font-medium">
            {currentLanguage === 'it' ? 'Modalità di Calcolo' : 'Calculation Mode'}
          </Label>
          <RadioGroup
            value={inputMode}
            onValueChange={(value) => handleModeChange(value as 'count' | 'spacing')}
            className="flex flex-col space-y-2"
          >
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="count" id="count-mode" />
              <Label htmlFor="count-mode" className="cursor-pointer">
                {translations.directInput}
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="spacing" id="spacing-mode" />
              <Label htmlFor="spacing-mode" className="cursor-pointer">
                {translations.spacingCalculation}
              </Label>
            </div>
          </RadioGroup>
        </div>

        {/* Direct Count Mode */}
        {inputMode === 'count' && (
          <div className="space-y-4">
            <div>
              <Label className="text-sm font-medium">
                {translations.treeCount} *
              </Label>
              <Input
                type="number"
                min="1"
                value={formData.plantCount || ''}
                onChange={(e) => handleCountChange(e.target.value)}
                className="mt-1"
                placeholder="0"
              />
              {errors.count && (
                <Alert variant="destructive" className="mt-2">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>{errors.count}</AlertDescription>
                </Alert>
              )}
            </div>
          </div>
        )}

        {/* Spacing Calculation Mode */}
        {inputMode === 'spacing' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium">
                  {translations.rowSpacing}
                </Label>
                <Input
                  type="number"
                  min="0.5"
                  max="20"
                  step="0.1"
                  value={rowSpacing}
                  onChange={(e) => handleSpacingChange('row', e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-sm font-medium">
                  {translations.treesSpacing}
                </Label>
                <Input
                  type="number"
                  min="0.5"
                  max="20"
                  step="0.1"
                  value={treeSpacing}
                  onChange={(e) => handleSpacingChange('tree', e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            {/* Error Messages */}
            {errors.spacing && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{errors.spacing}</AlertDescription>
              </Alert>
            )}
            {errors.density && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{errors.density}</AlertDescription>
              </Alert>
            )}

            {/* Calculated Values Display */}
            {!errors.spacing && !errors.density && (
              <div className="bg-white rounded-lg p-4 border border-green-200">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-gray-600">{translations.density}</div>
                    <div className="font-semibold text-green-700">
                      {currentDensity.toFixed(0)} {translations.treesPerHa}
                    </div>
                  </div>
                  <div>
                    <div className="text-gray-600">{translations.totalTrees}</div>
                    <div className="font-semibold text-green-700">
                      {formData.plantCount || 0}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CO2 Calculation Display */}
        {formData.plantCount > 0 && (
          <>
            {currentCO2 > 0 ? (
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                <div className="flex items-center gap-2 mb-2">
                  <Calculator className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-800">
                    {translations.co2Absorption}
                  </span>
                </div>
                <div className="text-xl font-bold text-blue-700">
                  {currentCO2.toFixed(2)} {translations.tons}/anno
                </div>
                <div className="text-xs text-blue-600 mt-1">
                  {formData.plantCount} {currentLanguage === 'it' ? 'alberi' : 'trees'} × {(cropCatalog.api.getCO2Rate(formData.cultivationType) || 0).toFixed(4)} t/albero
                </div>
              </div>
            ) : (
              <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-4 h-4 text-orange-600" />
                  <span className="text-sm font-medium text-orange-800">
                    {currentLanguage === 'it' ? 'Calcolo CO₂ non disponibile' : 'CO₂ calculation unavailable'}
                  </span>
                </div>
                <div className="text-sm text-orange-700">
                  {currentLanguage === 'it' 
                    ? 'I dati delle colture non sono al momento disponibili. Il calcolo CO₂ verrà mostrato quando i dati saranno caricati.'
                    : 'Crop data is currently unavailable. CO₂ calculation will be shown when data is loaded.'}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}