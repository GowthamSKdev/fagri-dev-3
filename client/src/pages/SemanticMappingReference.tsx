import React, { useState, useEffect } from 'react';
import { Search, Download, TreePine, Leaf, Info, ChevronDown, ChevronUp, Globe, BookOpen } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery } from '@tanstack/react-query';

interface PlantMapping {
  category: string;
  name: string;
  co2Rate: number;
  synonyms: string[];
  unit: 'ha' | 'tree';
  italianName?: string;
  germanName?: string;
  englishName?: string;
}

export default function SemanticMappingReference() {
  const { currentLanguage } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const { data: mappingData, isLoading } = useQuery<PlantMapping[]>({
    queryKey: ['/api/semantic-mapping'],
  });

  const t = {
    title: currentLanguage === 'it' ? 'Riferimento Mappatura Semantica CO₂' : 'CO₂ Semantic Mapping Reference',
    subtitle: currentLanguage === 'it' ? 
      'Guida completa per riconoscimento piante e calcolo CO₂ EUFD2025-001' : 
      'Complete guide for plant recognition and EUFD2025-001 CO₂ calculation',
    search: currentLanguage === 'it' ? 'Cerca pianta, sinonimo o codice...' : 'Search plant, synonym or code...',
    category: currentLanguage === 'it' ? 'Categoria' : 'Category',
    co2Rate: currentLanguage === 'it' ? 'Tasso CO₂' : 'CO₂ Rate',
    synonyms: currentLanguage === 'it' ? 'Sinonimi riconosciuti' : 'Recognized synonyms',
    allCategories: currentLanguage === 'it' ? 'Tutte le categorie' : 'All categories',
    erbacee: currentLanguage === 'it' ? 'Colture Erbacee' : 'Herbaceous Crops',
    arboree: currentLanguage === 'it' ? 'Colture Arboree' : 'Tree Crops',
    agroforestali: currentLanguage === 'it' ? 'Colture Agroforestali' : 'Agroforestry',
    landUse: currentLanguage === 'it' ? 'Uso del Suolo' : 'Land Use',
    nonProductive: currentLanguage === 'it' ? 'Non Produttivo' : 'Non-Productive',
    perHectare: currentLanguage === 'it' ? 't CO₂/ha/anno' : 't CO₂/ha/year',
    perTree: currentLanguage === 'it' ? 't CO₂/pianta/anno' : 't CO₂/tree/year',
    totalMappings: currentLanguage === 'it' ? 'Mappature totali' : 'Total mappings',
    highestAbsorption: currentLanguage === 'it' ? 'Assorbimento più alto' : 'Highest absorption',
    excelImportGuide: currentLanguage === 'it' ? 'Guida Import Excel' : 'Excel Import Guide',
    co2Formula: currentLanguage === 'it' ? 'Formula Calcolo CO₂' : 'CO₂ Calculation Formula',
    downloadTemplate: currentLanguage === 'it' ? 'Scarica Template Excel' : 'Download Excel Template',
    systemInfo: currentLanguage === 'it' ? 'Informazioni Sistema' : 'System Information',
    mappingStats: currentLanguage === 'it' ? 'Statistiche Mappatura' : 'Mapping Statistics',
    importTips: currentLanguage === 'it' ? 'Suggerimenti Import' : 'Import Tips',
    recognizedLanguages: currentLanguage === 'it' ? 'Lingue Riconosciute' : 'Recognized Languages',
    cadastralCodes: currentLanguage === 'it' ? 'Codici Catastali' : 'Cadastral Codes',
    version: currentLanguage === 'it' ? 'Versione' : 'Version',
    lastUpdate: currentLanguage === 'it' ? 'Ultimo Aggiornamento' : 'Last Update',
    noResults: currentLanguage === 'it' ? 'Nessun risultato trovato' : 'No results found',
    exportData: currentLanguage === 'it' ? 'Esporta Dati' : 'Export Data',
    bambooNote: currentLanguage === 'it' ? 
      'NOTA: Bambù ha il più alto tasso di assorbimento CO₂!' : 
      'NOTE: Bamboo has the highest CO₂ absorption rate!',
    importantNotes: currentLanguage === 'it' ? 'Note Importanti' : 'Important Notes',
    herbsNote: currentLanguage === 'it' ? 
      'Le piante aromatiche sono calcolate per singola pianta' : 
      'Aromatic herbs are calculated per plant',
    mixedCropsNote: currentLanguage === 'it' ? 
      'I progetti reali spesso hanno colture miste - ogni parcella ha il proprio tipo' : 
      'Real projects often have mixed crops - each parcel has its own type',
    excelCompatible: currentLanguage === 'it' ? 
      'Tutti questi termini sono riconosciuti automaticamente nell\'import Excel' : 
      'All these terms are automatically recognized in Excel import'
  };

  const categories = {
    all: t.allCategories,
    ERBACEE: t.erbacee,
    ARBOREE: t.arboree,
    AGROFORESTALI: t.agroforestali,
    LAND_USE: t.landUse,
    NON_PRODUCTIVE: t.nonProductive
  };

  const filteredData = mappingData?.filter(item => {
    const matchesSearch = searchTerm === '' || 
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.synonyms.some(s => s.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesCategory = selectedCategory === 'all' || 
      item.category === selectedCategory;
    
    return matchesSearch && matchesCategory;
  }) || [];

  const stats = {
    total: mappingData?.length || 0,
    highest: mappingData?.reduce((max, item) => 
      item.co2Rate > max.co2Rate ? item : max, 
      { co2Rate: 0, name: '' } as any
    ),
    languages: ['Italiano', 'English'],
    version: 'EUFD2025-001 v2.0',
    lastUpdate: new Date().toLocaleDateString()
  };

  const toggleExpanded = (name: string) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(name)) {
      newExpanded.delete(name);
    } else {
      newExpanded.add(name);
    }
    setExpandedItems(newExpanded);
  };

  const getCategoryIcon = (category: string) => {
    switch(category) {
      case 'ERBACEE': return <Leaf className="w-4 h-4" />;
      case 'ARBOREE': return <TreePine className="w-4 h-4" />;
      case 'AGROFORESTALI': return <TreePine className="w-4 h-4" />;
      default: return <Info className="w-4 h-4" />;
    }
  };

  const getCategoryColor = (category: string) => {
    switch(category) {
      case 'ERBACEE': return 'bg-green-100 text-green-800 border-green-300';
      case 'ARBOREE': return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'AGROFORESTALI': return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'LAND_USE': return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'NON_PRODUCTIVE': return 'bg-gray-100 text-gray-800 border-gray-300';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const exportData = () => {
    const csvContent = [
      ['Name', 'Category', 'CO2 Rate', 'Unit', 'Synonyms'].join(','),
      ...(mappingData || []).map(item => 
        [
          item.name,
          item.category,
          item.co2Rate,
          item.unit === 'tree' ? 'per tree' : 'per hectare',
          `"${item.synonyms.join('; ')}"`
        ].join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `semantic-mapping-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">{currentLanguage === 'it' ? 'Caricamento...' : 'Loading...'}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
              <BookOpen className="w-8 h-8 text-green-600" />
              {t.title}
            </h1>
            <p className="text-gray-600 mt-2">{t.subtitle}</p>
          </div>
          <Button onClick={exportData} variant="outline" className="gap-2">
            <Download className="w-4 h-4" />
            {t.exportData}
          </Button>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-gray-600">{t.totalMappings}</div>
              <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-gray-600">{t.highestAbsorption}</div>
              <div className="text-xl font-bold text-green-600">
                {stats.highest?.name} - {stats.highest?.co2Rate} t CO₂
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-gray-600">{t.recognizedLanguages}</div>
              <div className="flex gap-1 mt-1">
                {stats.languages.map(lang => (
                  <Badge key={lang} variant="outline" className="text-xs">
                    {lang}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-gray-600">{t.version}</div>
              <div className="text-sm font-mono">{stats.version}</div>
              <div className="text-xs text-gray-500 mt-1">{t.lastUpdate}: {stats.lastUpdate}</div>
            </CardContent>
          </Card>
        </div>

        {/* Important Notes */}
        <Card className="mb-6 border-yellow-200 bg-yellow-50">
          <CardContent className="p-4">
            <h3 className="font-semibold text-yellow-900 mb-2 flex items-center gap-2">
              <Info className="w-4 h-4" />
              {t.importantNotes}
            </h3>
            <ul className="space-y-1 text-sm text-yellow-800">
              <li>• {t.bambooNote}</li>
              <li>• {t.herbsNote}</li>
              <li>• {t.mixedCropsNote}</li>
              <li>• {t.excelCompatible}</li>
            </ul>
          </CardContent>
        </Card>

        {/* Search and Filters */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder={t.search}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {Object.entries(categories).map(([key, label]) => (
              <Button
                key={key}
                variant={selectedCategory === key ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedCategory(key)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="mappings" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="mappings">{t.synonyms}</TabsTrigger>
          <TabsTrigger value="formula">{t.co2Formula}</TabsTrigger>
          <TabsTrigger value="guide">{t.excelImportGuide}</TabsTrigger>
        </TabsList>

        <TabsContent value="mappings" className="space-y-4">
          {filteredData.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-gray-500">
                {t.noResults}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {filteredData.map((item) => (
                <Card key={item.name} className="overflow-hidden">
                  <CardHeader 
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={() => toggleExpanded(item.name)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {getCategoryIcon(item.category)}
                        <div>
                          <CardTitle className="text-lg">{item.name}</CardTitle>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge className={getCategoryColor(item.category)}>
                              {categories[item.category as keyof typeof categories]}
                            </Badge>
                            <Badge variant="secondary" className="font-mono">
                              {item.co2Rate} {item.unit === 'tree' ? t.perTree : t.perHectare}
                            </Badge>
                            {item.co2Rate >= 100 && (
                              <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300">
                                HIGH
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      {expandedItems.has(item.name) ? 
                        <ChevronUp className="w-5 h-5 text-gray-400" /> : 
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                      }
                    </div>
                  </CardHeader>
                  {expandedItems.has(item.name) && (
                    <CardContent className="border-t bg-gray-50">
                      <div className="py-4">
                        <h4 className="font-semibold text-sm text-gray-700 mb-2">
                          {t.synonyms} ({item.synonyms.length})
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {item.synonyms.map((synonym, idx) => (
                            <Badge 
                              key={idx} 
                              variant="outline"
                              className="text-xs"
                            >
                              {synonym}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="formula" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t.co2Formula}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-gray-100 p-4 rounded-lg font-mono text-sm">
                <p className="font-bold mb-2">Formula EUFD2025-001:</p>
                <p>CO₂ Lordo = Superficie (ha) × Tasso Base (t CO₂/ha/anno)</p>
                <p>CO₂ Netto = CO₂ Lordo × 0.98 (Buffer 2%)</p>
                <p>CO₂ Certificabile = CO₂ Netto × 0.95 (Fondo Garanzia 5%)</p>
                <p className="mt-2 text-green-600">CO₂ Finale = CO₂ Lordo × 0.931</p>
              </div>
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="font-semibold mb-2">{currentLanguage === 'it' ? 'Esempio:' : 'Example:'}</p>
                <p>10 ha × 7.5 t CO₂ (frumento) = 75 t CO₂ lordo</p>
                <p>75 × 0.931 = 69.825 t CO₂ certificabile</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="guide" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t.excelImportGuide}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <h4 className="font-semibold">{t.importTips}:</h4>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <span className="text-green-600">✓</span>
                    <span>{currentLanguage === 'it' ? 
                      'Il sistema riconosce automaticamente sinonimi in italiano e inglese' :
                      'System automatically recognizes synonyms in Italian and English'
                    }</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-green-600">✓</span>
                    <span>{currentLanguage === 'it' ? 
                      'Codici catastali (es. 650-bosco) sono supportati' :
                      'Cadastral codes (e.g. 650-bosco) are supported'
                    }</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-green-600">✓</span>
                    <span>{currentLanguage === 'it' ? 
                      'Nomi scientifici (es. Quercus robur) sono riconosciuti' :
                      'Scientific names (e.g. Quercus robur) are recognized'
                    }</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-green-600">✓</span>
                    <span>{currentLanguage === 'it' ? 
                      'Case insensitive - maiuscole/minuscole non importano' :
                      'Case insensitive - uppercase/lowercase doesn\'t matter'
                    }</span>
                  </li>
                </ul>
              </div>
              
              <div className="bg-yellow-50 p-4 rounded-lg">
                <h4 className="font-semibold mb-2">{t.cadastralCodes}:</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>• 650 = Bosco (12 t CO₂/ha)</div>
                  <div>• 666 = Seminativo (3.5 t CO₂/ha)</div>
                  <div>• 638 = Pascolo (4 t CO₂/ha)</div>
                  <div>• 660 = Manufatti (0 t CO₂/ha)</div>
                  <div>• 690 = Acque (0 t CO₂/ha)</div>
                  <div>• 780 = Tare (0 t CO₂/ha)</div>
                </div>
              </div>
              
              <Button variant="outline" className="w-full" onClick={() => window.location.href = '/api/excel-template'}>
                <Download className="w-4 h-4 mr-2" />
                {t.downloadTemplate}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}