import { useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { AlertTriangle, Check, X, Ban } from 'lucide-react';
import { EUFD_2025_001_CATALOG } from '@shared/EUFD-FINAL-NOV-2025';
import { useLanguage } from '@/contexts/LanguageContext';

interface UnrecognizedCropInfo {
  originalName: string;
  recognitionStatus?: 'needs_review' | 'unrecognized';
  suggestions?: Array<{ key: string; name: string; similarity: number }>;
  rowIndices?: number[]; // ✅ Excel row numbers where this crop appears
}

interface UnrecognizedCropWarningProps {
  unrecognizedCrops: UnrecognizedCropInfo[];
  onResolve: (mapping: Record<string, string>) => void;
  onSkip: () => void;
}

export function UnrecognizedCropWarning({ 
  unrecognizedCrops, 
  onResolve, 
  onSkip 
}: UnrecognizedCropWarningProps) {
  const { currentLanguage } = useLanguage();
  const [cropMapping, setCropMapping] = useState<Record<string, string | 'IGNORE'>>({});

  // Translations
  const translations = {
    alertTitle: currentLanguage === 'it' 
      ? 'colture non riconosciute' 
      : 'unrecognized crops',
    alertDescription: currentLanguage === 'it'
      ? 'dal file Excel non sono state riconosciute automaticamente. Si prega di assegnarle manualmente a una coltura certificata EUFD o ignorarle se non sono colture.'
      : 'from the Excel file were not automatically recognized. Please manually assign them to an EUFD-certified crop or ignore them if they are not crops.',
    suggestions: currentLanguage === 'it' ? 'Suggerimenti' : 'Suggestions',
    manualAssign: currentLanguage === 'it' ? 'Che tipo di coltura è?' : 'What type of crop is this?',
    excelRows: currentLanguage === 'it' ? 'Righe Excel:' : 'Excel rows:',
    emptyCell: currentLanguage === 'it' ? '(Cella vuota)' : '(Empty cell)',
    noSuggestions: currentLanguage === 'it' ? 'Nessun suggerimento - ' : 'No suggestions - ',
    selectCrop: currentLanguage === 'it' ? 'Seleziona coltura EUFD...' : 'Select EUFD crop...',
    saveMapping: currentLanguage === 'it' ? 'Salva assegnazioni' : 'Save assignments',
    skip: currentLanguage === 'it' ? 'Salta' : 'Skip',
    ignore: currentLanguage === 'it' ? 'Ignora' : 'Ignore',
    ignored: currentLanguage === 'it' ? 'Ignorato' : 'Ignored',
    assignAllFirst: currentLanguage === 'it'
      ? 'Si prega di assegnare o ignorare tutte le colture prima di salvare.'
      : 'Please assign or ignore all crops before saving.'
  };

  // Group EUFD crops by category AND subcategory
  interface GroupedCrops {
    [category: string]: {
      [subcategory: string]: typeof EUFD_2025_001_CATALOG;
    };
  }

  const cropsByCategoryAndSubcategory = EUFD_2025_001_CATALOG.reduce((acc, crop) => {
    if (!acc[crop.category]) {
      acc[crop.category] = {};
    }
    const subcategory = crop.subcategory || 'GENERALE';
    if (!acc[crop.category][subcategory]) {
      acc[crop.category][subcategory] = [];
    }
    acc[crop.category][subcategory].push(crop);
    return acc;
  }, {} as GroupedCrops);

  const categoryLabels: Record<string, string> = currentLanguage === 'it' ? {
    'COLTURE_AGRARIE_ERBACEE': 'Colture agrarie erbacee',
    'COLTURE_AGRARIE_ARBOREE': 'Colture agrarie arboree',
    'COLTURE_AGROFORESTALI': 'Colture agroforestali',
    'COLTURE_ORTICOLE': 'Colture orticole'
  } : {
    'COLTURE_AGRARIE_ERBACEE': 'Herbaceous crops',
    'COLTURE_AGRARIE_ARBOREE': 'Tree crops',
    'COLTURE_AGROFORESTALI': 'Agroforestry crops',
    'COLTURE_ORTICOLE': 'Horticultural crops'
  };

  const subcategoryLabels: Record<string, string> = currentLanguage === 'it' ? {
    'CEREALI': '📦 Cereali',
    'LEGUMINOSE': '🫘 Leguminose',
    'OLEAGINOSE': '🌻 Oleaginose',
    'ORTICOLE_INDUSTRIALI': '🥬 Orticole industriali',
    'FORAGGERE': '🌾 Foraggere',
    'FRUTTETO': '🍎 Frutteto',
    'VITE_OLIVO': '🍇 Vite e olivo',
    'AGRUMI': '🍊 Agrumi',
    'GENERALE': '📋 Generale'
  } : {
    'CEREALI': '📦 Cereals',
    'LEGUMINOSE': '🫘 Legumes',
    'OLEAGINOSE': '🌻 Oil crops',
    'ORTICOLE_INDUSTRIALI': '🥬 Industrial vegetables',
    'FORAGGERE': '🌾 Fodder crops',
    'FRUTTETO': '🍎 Orchard',
    'VITE_OLIVO': '🍇 Vine and olive',
    'AGRUMI': '🍊 Citrus',
    'GENERALE': '📋 General'
  };

  const handleUseSuggestion = (originalName: string, eufdKey: string) => {
    setCropMapping(prev => ({ ...prev, [originalName]: eufdKey }));
  };

  const handleManualMapping = (originalName: string, eufdKey: string) => {
    setCropMapping(prev => ({ ...prev, [originalName]: eufdKey }));
  };

  const handleIgnore = (originalName: string) => {
    setCropMapping(prev => ({ ...prev, [originalName]: 'IGNORE' }));
  };

  const handleSaveMapping = () => {
    // Check if all crops have been mapped or ignored
    const unmappedCrops = unrecognizedCrops.filter(
      crop => !cropMapping[crop.originalName]
    );

    if (unmappedCrops.length > 0) {
      alert(`${translations.assignAllFirst} (${unmappedCrops.length})`);
      return;
    }

    // Filter out ignored crops
    const finalMapping = Object.entries(cropMapping)
      .filter(([_, value]) => value !== 'IGNORE')
      .reduce((acc, [key, value]) => ({ ...acc, [key]: value as string }), {});

    onResolve(finalMapping);
  };

  const allResolved = unrecognizedCrops.every(crop => cropMapping[crop.originalName]);

  return (
    <div className="space-y-4" data-testid="unrecognized-crop-warning">
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          <strong>{unrecognizedCrops.length} {translations.alertTitle}</strong> {translations.alertDescription}
        </AlertDescription>
      </Alert>

      <div className="space-y-3">
        {unrecognizedCrops.map((crop, index) => {
          const isIgnored = cropMapping[crop.originalName] === 'IGNORE';
          const isMapped = cropMapping[crop.originalName] && !isIgnored;
          const mappedCrop = isMapped ? EUFD_2025_001_CATALOG.find(c => c.key === cropMapping[crop.originalName]) : null;

          return (
            <Card key={index} className={`banking-surface ${isIgnored ? 'opacity-60' : ''}`}>
              <CardContent className="pt-4">
                <div className="space-y-3">
                  {/* ✅ SHOW EXCEL ROW NUMBERS */}
                  {crop.rowIndices && crop.rowIndices.length > 0 && (
                    <div className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded inline-block">
                      {translations.excelRows} {crop.rowIndices.join(', ')}
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 flex-1">
                      <div className="text-sm font-mono bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
                        {/* ✅ BETTER DISPLAY: Remove quotes, show "(Vuoto)" for empty */}
                        {crop.originalName === '' || crop.originalName === '""' || crop.originalName === '"""' 
                          ? <span className="text-gray-400 italic">{translations.emptyCell}</span>
                          : crop.originalName}
                      </div>
                      {isMapped && (
                        <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
                          <Check className="h-4 w-4" />
                          <span className="text-sm">→ {mappedCrop?.italianName}</span>
                        </div>
                      )}
                      {isIgnored && (
                        <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400">
                          <Ban className="h-4 w-4" />
                          <span className="text-sm italic">{translations.ignored}</span>
                        </div>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleIgnore(crop.originalName)}
                      className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                      data-testid={`ignore-${crop.originalName}`}
                    >
                      <Ban className="h-4 w-4 mr-1" />
                      {translations.ignore}
                    </Button>
                  </div>

                  {!isIgnored && (
                    <>
                      {/* Simple Manual Dropdown */}
                      <div className="space-y-2">
                        <div className="text-sm text-muted-foreground">
                          {translations.manualAssign}
                        </div>
                        <Select
                          value={cropMapping[crop.originalName] === 'IGNORE' ? '' : cropMapping[crop.originalName] || ''}
                          onValueChange={(value) => handleManualMapping(crop.originalName, value)}
                        >
                          <SelectTrigger data-testid={`dropdown-${crop.originalName}`}>
                            <SelectValue placeholder={translations.selectCrop} />
                          </SelectTrigger>
                          <SelectContent className="max-h-[400px]">
                            {Object.entries(cropsByCategoryAndSubcategory).map(([category, subcategories]) => (
                              <div key={category}>
                                {Object.entries(subcategories).map(([subcategory, crops]) => (
                                  <SelectGroup key={`${category}-${subcategory}`}>
                                    <SelectLabel className="text-xs font-semibold">
                                      {categoryLabels[category] || category} - {subcategoryLabels[subcategory] || subcategory}
                                    </SelectLabel>
                                    {crops.map((c) => (
                                      <SelectItem key={c.key} value={c.key}>
                                        {c.italianName}
                                      </SelectItem>
                                    ))}
                                  </SelectGroup>
                                ))}
                              </div>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex gap-3 pt-4">
        <Button
          onClick={handleSaveMapping}
          disabled={!allResolved}
          className="flex-1"
          data-testid="button-save-mapping"
        >
          <Check className="h-4 w-4 mr-2" />
          {translations.saveMapping}
        </Button>
        <Button
          onClick={onSkip}
          variant="outline"
          data-testid="button-skip"
        >
          <X className="h-4 w-4 mr-2" />
          {translations.skip}
        </Button>
      </div>
    </div>
  );
}
