import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
import { Wheat, Trees, Leaf, TrendingUp, Info, CheckCircle2, Sprout, TreePine, Apple } from 'lucide-react';
import type { Co2AbsorptionRate } from '@/../../shared/schema';
import { getCO2BaseRate, isPerPlantCrop, getAllCrops } from '@shared/EUFD-FINAL-NOV-2025';

interface CultivationSelectorProps {
  onSelectionChange: (cultivation: Co2AbsorptionRate | null, co2Amount: number, plantCount?: number) => void;
  projectCategory?: string;
  area?: number;
  plantCount?: number;
}

const translations = {
  it: {
    selectCategory: "Seleziona Categoria di Coltura",
    selectCultivation: "Seleziona Tipo di Coltura",
    herbaceous: "Erbacee",
    arboreal: "Arboree",
    agroforestry: "Agroforestali",
    co2Calculation: "Calcolo CO₂",
    estimatedAbsorption: "Assorbimento Stimato",
    perYear: "all'anno",
    forArea: "per",
    hectares: "ettari",
    plants: "piante",
    selectedCultivation: "Coltura Selezionata",
    absorptionRate: "Tasso di Assorbimento",
    carbonCredits: "Carbon Credits",
    standard: "Standard: UNI EN ISO 14064-2",
    categoryHerbaceous: "Colture Agricole Erbacee",
    categoryArboreal: "Colture Agricole Arboree",
    categoryAgroforestry: "Colture Agroforestali",
    certifiedBy: "Certificato da Università degli studi della Tuscia di Viterbo",
    numberOfPlants: "Numero di piante",
    plantsPerHectare: "Piante per ettaro",
    totalPlants: "Totale piante"
  },
  en: {
    selectCategory: "Select Cultivation Category",
    selectCultivation: "Select Cultivation Type",
    herbaceous: "Herbaceous",
    arboreal: "Arboreal",
    agroforestry: "Agroforestry",
    co2Calculation: "CO₂ Calculation",
    estimatedAbsorption: "Estimated Absorption",
    perYear: "per year",
    forArea: "for",
    hectares: "hectares",
    plants: "plants",
    selectedCultivation: "Selected Cultivation",
    absorptionRate: "Absorption Rate",
    carbonCredits: "Carbon Credits",
    standard: "Standard: UNI EN ISO 14064-2",
    categoryHerbaceous: "Herbaceous Agricultural Crops",
    categoryArboreal: "Arboreal Agricultural Crops",
    categoryAgroforestry: "Agroforestry Crops",
    certifiedBy: "Certified by University of Tuscia, Viterbo",
    numberOfPlants: "Number of plants",
    plantsPerHectare: "Plants per hectare",
    totalPlants: "Total plants"
  }
};

// Helper function to get crops from shared catalog by category
function getCropsByCategory(category: string) {
  const allCrops = getAllCrops();
  return allCrops.filter(crop => crop.category === category).map(crop => ({
    name: crop.labels.it,
    nameEn: crop.labels.en,
    rate: getCO2BaseRate(crop.key), // Use baseRateTons from shared catalog
    unit: isPerPlantCrop(crop.key) ? 'plant' : 'ha',
    kgPerPlant: isPerPlantCrop(crop.key) ? getCO2BaseRate(crop.key) * 1000 : undefined, // Convert tons to kg
    key: crop.key
  }));
}

// Get CO2 rates from shared catalog organized by category
function getOfficialCO2Rates() {
  return {
    erbacee: getCropsByCategory('erbacee'),
    arboree: getCropsByCategory('arboree'), 
    agroforestali: getCropsByCategory('agroforestali')
  };
}

// Get icon for category
const getCategoryIcon = (category: string) => {
  switch(category) {
    case 'erbacee': return <Wheat className="w-5 h-5" />;
    case 'arboree': return <Apple className="w-5 h-5" />;
    case 'agroforestali': return <TreePine className="w-5 h-5" />;
    default: return <Sprout className="w-5 h-5" />;
  }
};

// Get category color scheme
const getCategoryColors = (category: string) => {
  switch(category) {
    case 'erbacee': 
      return {
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        text: 'text-amber-700',
        badge: 'bg-amber-100 text-amber-800 border-amber-200',
        icon: 'text-amber-600'
      };
    case 'arboree': 
      return {
        bg: 'bg-green-50',
        border: 'border-green-200',
        text: 'text-green-700',
        badge: 'bg-green-100 text-green-800 border-green-200',
        icon: 'text-green-600'
      };
    case 'agroforestali': 
      return {
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
        text: 'text-emerald-700',
        badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        icon: 'text-emerald-600'
      };
    default: 
      return {
        bg: 'bg-gray-50',
        border: 'border-gray-200',
        text: 'text-gray-700',
        badge: 'bg-gray-100 text-gray-800 border-gray-200',
        icon: 'text-gray-600'
      };
  }
};

export function CultivationSelector({ 
  onSelectionChange, 
  projectCategory,
  area = 1,
  plantCount: initialPlantCount = 100
}: CultivationSelectorProps) {
  const { currentLanguage } = useLanguage();
  const t = translations[currentLanguage as 'it' | 'en'];
  
  const [selectedCategory, setSelectedCategory] = useState<string>(projectCategory || '');
  const [selectedCultivation, setSelectedCultivation] = useState<string>('');
  const [selectedRate, setSelectedRate] = useState<any>(null);
  const [plantCount, setPlantCount] = useState<number>(initialPlantCount);
  
  // Get CO2 rates from shared catalog
  const officialRates = getOfficialCO2Rates();

  // Calculate CO2 absorption
  const calculateCO2 = (rate: any) => {
    if (!rate) return 0;
    if (rate.unit === 'ha') {
      return rate.rate * area;
    } else if (rate.unit === 'plant') {
      return rate.rate * plantCount;
    }
    return 0;
  };

  // Handle cultivation selection
  const handleCultivationChange = (cultivationName: string) => {
    const allRates = [
      ...officialRates.erbacee,
      ...officialRates.arboree,
      ...officialRates.agroforestali
    ];
    
    const rate = allRates.find(r => r.name === cultivationName || r.nameEn === cultivationName);
    
    if (rate) {
      setSelectedCultivation(cultivationName);
      setSelectedRate(rate);
      
      // Create mock Co2AbsorptionRate object
      const cultivation: Co2AbsorptionRate = {
        id: cultivationName,
        category: selectedCategory,
        cultivationType: cultivationName,
        cultivationNameIt: rate.name,
        cultivationNameEn: rate.nameEn || rate.name,
        co2AbsorptionRate: rate.rate,
        unit: rate.unit as 'tons/ha/year' | 'kg/plant/year',
        carbonCredits: calculateCO2(rate),
        standard: 'UNI EN ISO 14064-2',
        validatedBy: 'Università degli studi della Tuscia di Viterbo',
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      onSelectionChange(cultivation, calculateCO2(rate), rate.unit === 'plant' ? plantCount : undefined);
    }
  };

  // Get cultivations for selected category
  const getCultivations = () => {
    if (!selectedCategory) return [];
    return officialRates[selectedCategory as keyof typeof officialRates] || [];
  };

  const colors = getCategoryColors(selectedCategory);

  return (
    <div className="space-y-4">
      {/* Category Selection */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
          <Leaf className="w-4 h-4 text-emerald-600" />
          {t.selectCategory}
        </label>
        <Select value={selectedCategory} onValueChange={setSelectedCategory}>
          <SelectTrigger className="h-12 border-2 hover:border-emerald-400 transition-colors">
            <SelectValue placeholder={t.selectCategory} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="erbacee">
              <div className="flex items-center gap-2">
                <Wheat className="w-4 h-4 text-amber-600" />
                <span>{t.herbaceous}</span>
              </div>
            </SelectItem>
            <SelectItem value="arboree">
              <div className="flex items-center gap-2">
                <Apple className="w-4 h-4 text-green-600" />
                <span>{t.arboreal}</span>
              </div>
            </SelectItem>
            <SelectItem value="agroforestali">
              <div className="flex items-center gap-2">
                <TreePine className="w-4 h-4 text-emerald-600" />
                <span>{t.agroforestry}</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Cultivation Selection */}
      {selectedCategory && (
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
            {getCategoryIcon(selectedCategory)}
            {t.selectCultivation}
          </label>
          <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg p-2">
            <div className="grid grid-cols-3 gap-1.5">
              {getCultivations().map((cultivation) => (
                <button
                  key={cultivation.name}
                  onClick={() => handleCultivationChange(cultivation.name)}
                  className={`
                    p-2 rounded-md border transition-all text-left text-sm
                    ${selectedCultivation === cultivation.name 
                      ? `${colors.bg} ${colors.border} ${colors.text} shadow-sm` 
                      : 'bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }
                  `}
                >
                  <div className="flex flex-col">
                    <div className="font-medium text-xs truncate">
                      {currentLanguage === 'it' ? cultivation.name : (cultivation.nameEn || cultivation.name)}
                    </div>
                    <div className="flex items-center gap-0.5 mt-0.5">
                      <TrendingUp className="w-3 h-3 text-gray-500" />
                      <span className="text-xs text-gray-600">
                        {cultivation.rate} t/{cultivation.unit === 'ha' ? 'ha' : 'p'}
                      </span>
                      {selectedCultivation === cultivation.name && (
                        <CheckCircle2 className={`w-3 h-3 ml-auto ${colors.icon}`} />
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Plant count input for per-plant cultivations */}
      {selectedRate && selectedRate.unit === 'plant' && (
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
            <Sprout className="w-4 h-4 text-green-600" />
            {t.numberOfPlants}
          </label>
          <input
            type="number"
            min="1"
            value={plantCount}
            onChange={(e) => {
              const newCount = parseInt(e.target.value) || 1;
              setPlantCount(newCount);
              // Recalculate and update
              if (selectedRate) {
                handleCultivationChange(selectedCultivation);
              }
            }}
            className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-emerald-400 focus:outline-none transition-colors"
            placeholder={currentLanguage === 'it' ? 'Inserisci numero di piante' : 'Enter number of plants'}
          />
          <p className="text-xs text-gray-500">
            {selectedRate.kgPerPlant} kg CO₂/{currentLanguage === 'it' ? 'pianta/anno' : 'plant/year'}
          </p>
        </div>
      )}

      {/* CO2 Calculation Result */}
      {selectedRate && (
        <Card className={`p-3 ${colors.bg} border ${colors.border}`}>
          <div className="flex items-center justify-between mb-2">
            <h4 className={`text-sm font-semibold ${colors.text} flex items-center gap-1.5`}>
              <TrendingUp className="w-4 h-4" />
              {t.co2Calculation}
            </h4>
            <span className={`text-xl font-bold ${colors.text}`}>
              {calculateCO2(selectedRate).toFixed(1)} t CO₂
            </span>
          </div>
          
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <span className="text-gray-500 block">{t.selectedCultivation}</span>
              <span className="font-medium">
                {currentLanguage === 'it' ? selectedRate.name : (selectedRate.nameEn || selectedRate.name)}
              </span>
            </div>
            <div>
              <span className="text-gray-500 block">{t.absorptionRate}</span>
              <span className="font-medium">
                {selectedRate.rate} t/{selectedRate.unit === 'ha' ? 'ha' : 'p'}
              </span>
            </div>
            <div>
              <span className="text-gray-500 block">{t.forArea}</span>
              <span className="font-medium">
                {selectedRate.unit === 'ha' ? `${area} ha` : `${plantCount} ${currentLanguage === 'it' ? 'piante' : 'plants'}`}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-3 mt-2 pt-2 border-t border-gray-200 text-xs text-gray-500">
            <div className="flex items-center gap-1">
              <Info className="w-3 h-3" />
              <span>Università di Tuscia</span>
            </div>
            <div className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              <span>ISO 14064-2</span>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}