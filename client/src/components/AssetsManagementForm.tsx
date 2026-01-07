import { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Building, MapPin, Truck, Plus, Trash2, Search, ChevronDown, Check, Shield, Lock } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MunicipalityAutocomplete } from '@/components/MunicipalityAutocomplete';
import { EnhancedLocationInput } from '@/components/EnhancedLocationInput';

// Italian Provinces for intelligent autocomplete
const ITALIAN_PROVINCES = [
  'Agrigento', 'Alessandria', 'Ancona', 'Aosta', 'Arezzo', 'Ascoli Piceno', 'Asti',
  'Avellino', 'Bari', 'Barletta-Andria-Trani', 'Belluno', 'Benevento', 'Bergamo',
  'Biella', 'Bologna', 'Bolzano', 'Brescia', 'Brindisi', 'Cagliari', 'Caltanissetta',
  'Campobasso', 'Carbonia-Iglesias', 'Caserta', 'Catania', 'Catanzaro', 'Chieti',
  'Como', 'Cosenza', 'Cremona', 'Crotone', 'Cuneo', 'Enna', 'Fermo', 'Ferrara',
  'Firenze', 'Foggia', 'Forlì-Cesena', 'Frosinone', 'Genova', 'Gorizia', 'Grosseto',
  'Imperia', 'Isernia', 'La Spezia', 'L\'Aquila', 'Latina', 'Lecce', 'Lecco',
  'Livorno', 'Lodi', 'Lucca', 'Macerata', 'Mantova', 'Massa-Carrara', 'Matera',
  'Messina', 'Milano', 'Modena', 'Monza e Brianza', 'Napoli', 'Novara', 'Nuoro',
  'Olbia-Tempio', 'Oristano', 'Padova', 'Palermo', 'Parma', 'Pavia', 'Perugia',
  'Pesaro e Urbino', 'Pescara', 'Piacenza', 'Pisa', 'Pistoia', 'Pordenone', 'Potenza',
  'Prato', 'Ragusa', 'Ravenna', 'Reggio Calabria', 'Reggio Emilia', 'Rieti', 'Rimini',
  'Roma', 'Rovigo', 'Salerno', 'Medio Campidano', 'Sassari', 'Savona', 'Siena',
  'Siracusa', 'Sondrio', 'Taranto', 'Teramo', 'Terni', 'Torino', 'Ogliastra',
  'Trapani', 'Trento', 'Treviso', 'Trieste', 'Udine', 'Varese', 'Venezia',
  'Verbano-Cusio-Ossola', 'Vercelli', 'Verona', 'Vibo Valentia', 'Vicenza', 'Viterbo'
];

// EUFD2025-001 conforming asset schemas - FAGRI DIGITAL Standard

// TERRENI Schema - EUFD2025-001 Standard fields
const terreniSchema = z.object({
  // Cadastral data - required for all land assets
  comune: z.string().min(1, 'Comune richiesto'),
  provincia: z.string().min(1, 'Provincia richiesta'),
  foglio: z.string().min(1, 'Foglio catastale richiesto'),
  particella: z.string().min(1, 'Particella catastale richiesta'),
  subalterno: z.string().optional(),
  
  // NEW: Geographic location for Google Maps integration
  localita: z.string().optional(), // "Via San Giovanni 28" - for precise Google Maps geocoding
  
  // GPS coordinates for precise field location
  latitude: z.number().optional(), // GPS latitude for field location
  longitude: z.number().optional(), // GPS longitude for field location
  gpsCoordinates: z.any().optional(), // GPS polygon coordinates
  gpsMapImageUrl: z.string().optional(), // Map screenshot URL
  
  // Surface areas in m² - critical for CO2 calculations
  superficieCatastale: z.number().min(1, 'Superficie catastale deve essere > 0'),
  superficieCondotta: z.number().min(1, 'Superficie condotta deve essere > 0'),
  
  // Management period - required for carbon farming
  inizioConduzione: z.string().min(1, 'Data inizio conduzione richiesta'),
  fineConduzione: z.string().optional(),
  
  // Ownership/Management form - EUFD2025-001 Required
  formaConduzione: z.enum(['proprietario', 'affitto', 'comodato']),
  
  dettagliGestione: z.string().optional(),
});

// FABBRICATI Schema - Building assets per EUFD2025-001 standard
const fabbricatiSchema = z.object({
  // Exact fields as specified in user requirements
  comune: z.string().min(1, 'Comune richiesto'),
  provincia: z.string().min(1, 'Provincia richiesta'),
  foglio: z.string().min(1, 'Foglio catastale richiesto'),
  particella: z.string().min(1, 'Particella catastale richiesta'),
  superficie: z.number().min(1, 'Superficie edificio deve essere > 0'),
  
  // NEW: Geographic location for Google Maps integration
  localita: z.string().optional(), // "Via San Giovanni 28" - for precise Google Maps geocoding
  gpsCoordinates: z.any().optional(), // GPS point coordinates  
  gpsMapImageUrl: z.string().optional(), // Map screenshot URL
  
  // Building type - NEW FIELD FOR KYC DISPLAY
  tipoEdificio: z.string().min(1, 'Tipo edificio richiesto'),
  tipoEdificioCustom: z.string().optional(), // For "Other" option
  
  // Management period and ownership form - like terreni
  inizioPossesso: z.string().min(1, 'Data inizio possesso richiesta'),
  finePossesso: z.string().optional(),
  formaPossesso: z.enum(['proprieta', 'affitto', 'pacht']),
});

// VEICOLI Schema - Mezzi di Produzione per EUFD2025-001 standard
// UPDATED: Only essential fields required for CO2 calculations (tipologiaMezzo, carburante, formaDiPossesso)
// Identifiers (modello, telaio, targa, etc.) are now optional to unblock registrations
const veicoliSchema = z.object({
  // REQUIRED: Vehicle type - essential for emission factor selection
  tipologiaMezzo: z.enum(['trattore', 'mietitrebbia', 'erpice', 'aratro', 'seminatrice', 'spanditore', 'irroratrice', 'falciatrice', 'imballatrice', 'coltivatore', 'fresa', 'rimorchio', 'furgone', 'camion', 'telescopico', 'escavatore', 'pala_meccanica', 'trincia', 'ranghinatore', 'voltafieno', 'altro']),
  tipologiaMezzoCustom: z.string().optional(),
  
  // OPTIONAL: Identifiers - helpful for audits but not required for certification
  modello: z.string().optional(),
  telaio: z.string().optional(),
  motore: z.string().optional(),
  targa: z.string().optional(),
  rimorchio: z.string().optional(),
  immatricolazione: z.string().optional(),
  
  // REQUIRED: Fuel type - essential for CO2 calculations
  // UPDATED: Added 'nessuno' for agricultural equipment without engine (rimorchio, aratro, fresa, etc.)
  carburante: z.enum(['diesel', 'benzina', 'elettrico', 'biodiesel', 'idrogeno', 'nessuno']),
  
  // OPTIONAL: Traction type
  trazione: z.enum(['4x4', 'frontwheel', 'rearwheel', 'manual', 'other']).optional(),
  
  // REQUIRED: Ownership form - essential for asset verification
  formaDiPossesso: z.enum(['proprieta', 'leasing', 'noleggio']),
});

const assetsFormSchema = z.object({
  terreni: z.array(terreniSchema).optional(),
  fabbricati: z.array(fabbricatiSchema).optional(),
  veicoli: z.array(veicoliSchema).optional(),
});

type AssetsFormData = z.infer<typeof assetsFormSchema>;

interface AssetsManagementFormProps {
  companyId: string;
  assetsLocked: boolean;
  existingAssets?: {
    terreni: any[];
    fabbricati: any[];
    veicoli: any[];
  };
  onComplete: () => void;
}

export default function AssetsManagementForm({ companyId, assetsLocked, existingAssets, onComplete }: AssetsManagementFormProps) {
  const { t, currentLanguage } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('terreni');
  
  // Lock state for blockchain certified companies
  const isLocked = !!assetsLocked;

  // Create localStorage key for this specific company
  const storageKey = `assets-form-${companyId}`;

  // Load saved data from localStorage or use defaults
  const getDefaultValues = () => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsedData = JSON.parse(saved);
        return {
          terreni: parsedData.terreni?.length > 0 ? parsedData.terreni : [],
          fabbricati: parsedData.fabbricati?.length > 0 ? parsedData.fabbricati : [],
          veicoli: parsedData.veicoli?.length > 0 ? parsedData.veicoli : [],
        };
      }
    } catch (error) {
      console.warn('Failed to load saved form data:', error);
    }
    return {
      terreni: [],
      fabbricati: [],
      veicoli: [],
    };
  };

  const form = useForm<AssetsFormData>({
    resolver: zodResolver(assetsFormSchema),
    defaultValues: getDefaultValues(),
  });

  // Load existing assets from server when provided
  useEffect(() => {
    if (existingAssets && (existingAssets.terreni.length > 0 || existingAssets.fabbricati.length > 0 || existingAssets.veicoli.length > 0)) {
      form.reset({
        terreni: existingAssets.terreni || [],
        fabbricati: existingAssets.fabbricati || [],
        veicoli: existingAssets.veicoli || [],
      });
    }
  }, [existingAssets, form]);

  // Auto-save form data to localStorage when form changes (PAUSE when locked)
  const watchedValues = form.watch();
  useEffect(() => {
    // Skip localStorage autosave when assets are locked
    if (isLocked) return;
    
    const timeoutId = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(watchedValues));
      } catch (error) {
        console.warn('Failed to save form data to localStorage:', error);
      }
    }, 1000); // Debounce saves by 1 second

    return () => clearTimeout(timeoutId);
  }, [watchedValues, storageKey, isLocked]);


  const {
    fields: terreniFields,
    append: appendTerreno,
    remove: removeTerreno,
  } = useFieldArray({
    control: form.control,
    name: 'terreni',
  });

  const {
    fields: fabbricatiFields,
    append: appendFabbricato,
    remove: removeFabbricato,
  } = useFieldArray({
    control: form.control,
    name: 'fabbricati',
  });

  const {
    fields: veicoliFields,
    append: appendVeicolo,
    remove: removeVeicolo,
  } = useFieldArray({
    control: form.control,
    name: 'veicoli',
  });

  // Watch for ownership form changes to show/hide end date
  const watchedTerreni = form.watch('terreni');
  const watchedFabbricati = form.watch('fabbricati');

  // Italian provinces list for intelligent search
  const provinces = [
    'Agrigento', 'Alessandria', 'Ancona', 'Aosta', 'Arezzo', 'Ascoli Piceno', 'Asti', 'Avellino',
    'Bari', 'Barletta-Andria-Trani', 'Belluno', 'Benevento', 'Bergamo', 'Biella', 'Bologna', 'Bolzano', 'Brescia', 'Brindisi',
    'Cagliari', 'Caltanissetta', 'Campobasso', 'Carbonia-Iglesias', 'Caserta', 'Catania', 'Catanzaro', 'Chieti', 'Como', 'Cosenza', 'Cremona', 'Crotone', 'Cuneo',
    'Enna', 'Fermo', 'Ferrara', 'Firenze', 'Foggia', 'Forlì-Cesena', 'Frosinone',
    'Genova', 'Gorizia', 'Grosseto',
    'Imperia', 'Isernia',
    'La Spezia', 'L\'Aquila', 'Latina', 'Lecce', 'Lecco', 'Livorno', 'Lodi', 'Lucca',
    'Macerata', 'Mantova', 'Massa-Carrara', 'Matera', 'Messina', 'Milano', 'Modena', 'Monza e della Brianza',
    'Napoli', 'Novara', 'Nuoro',
    'Olbia-Tempio', 'Oristano',
    'Padova', 'Palermo', 'Parma', 'Pavia', 'Perugia', 'Pesaro e Urbino', 'Pescara', 'Piacenza', 'Pisa', 'Pistoia', 'Pordenone', 'Potenza', 'Prato',
    'Ragusa', 'Ravenna', 'Reggio Calabria', 'Reggio Emilia', 'Rieti', 'Rimini', 'Roma', 'Rovigo',
    'Salerno', 'Medio Campidano', 'Sassari', 'Savona', 'Siena', 'Siracusa', 'Sondrio',
    'Taranto', 'Teramo', 'Terni', 'Torino', 'Ogliastra', 'Trapani', 'Trento', 'Treviso', 'Trieste',
    'Udine',
    'Varese', 'Venezia', 'Verbano-Cusio-Ossola', 'Vercelli', 'Verona', 'Vibo Valentia', 'Vicenza', 'Viterbo'
  ];

  // Form validation for button visibility - ONLY show when fields are properly filled
  const isFormValid = useMemo(() => {
    // Count ONLY properly filled items
    const validTerreni = terreniFields.filter(t => 
      t.comune && t.comune.trim() !== '' && 
      t.provincia && t.provincia.trim() !== '' && 
      t.foglio && t.foglio.trim() !== '' && 
      t.particella && t.particella.trim() !== ''
    );
    
    const validFabbricati = fabbricatiFields.filter(f => 
      f.comune && f.comune.trim() !== '' && 
      f.provincia && f.provincia.trim() !== '' && 
      f.superficie && f.superficie > 0
    );
    
    // UPDATED: Only require essential fields (tipologiaMezzo, carburante, formaDiPossesso)
    const validVeicoli = veicoliFields.filter(v => 
      v.tipologiaMezzo && v.carburante && v.formaDiPossesso
    );
    
    return {
      hasValidTerreni: validTerreni.length > 0,
      hasValidFabbricati: validFabbricati.length > 0,
      hasValidVeicoli: validVeicoli.length > 0,
      validTerreniCount: validTerreni.length,
      validFabbricatiCount: validFabbricati.length,
      validVeicoliCount: validVeicoli.length,
      hasAnyValid: validTerreni.length > 0 || validFabbricati.length > 0 || validVeicoli.length > 0
    };
  }, [terreniFields, fabbricatiFields, veicoliFields]);

  // Save assets mutation - Convert to database format
  const saveAssetsMutation = useMutation({
    mutationFn: async (data: AssetsFormData) => {
      // Use existing backend format - filter only filled entries
      const response = await apiRequest('POST', `/api/companies/${companyId}/assets/save-all`, {
        landEntries: data.terreni?.filter(t => t.comune && t.provincia && t.foglio && t.particella) || [],
        buildingEntries: data.fabbricati?.filter(f => f.comune && f.provincia && f.superficie) || [],
        // UPDATED: Only require essential fields for vehicle validation
        vehicleEntries: data.veicoli?.filter(v => v.tipologiaMezzo && v.carburante && v.formaDiPossesso) || []
      });
      return response;
    },
    onSuccess: () => {
      // Clear saved form data after successful submission
      try {
        localStorage.removeItem(storageKey);
      } catch (error) {
        console.warn('Failed to clear saved form data:', error);
      }
      
      toast({
        title: t('assetsSavedSuccessfully'),
        description: t('assetsDataSavedProceedNext'),
        variant: "default",
        duration: 5000
      });
      queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}/assets`] });
      onComplete();
    },
    onError: (error: any) => {
      // Translate specific error messages to Italian/current language
      let errorDescription = error.message || t('assetsSaveError');
      
      // Check if error is about locked assets - show Italian message
      if (error.message && (
        error.message.includes('Assets locked') || 
        error.message.includes('Assets sind gesperrt') ||
        error.message.includes('blockchain'))) {
        errorDescription = currentLanguage === 'it' 
          ? 'Gli asset sono bloccati - Certificazione blockchain completata. Nessuna modifica permessa.'
          : 'Assets locked - Blockchain certification completed. No modifications allowed.';
      }
      
      toast({
        title: t('error'),
        description: errorDescription,
        variant: "destructive"
      });
    }
  });


  // Auto-fill handlers for Google Geo API integration
  const handleTerreniMunicipalitySelect = (municipality: any, index: number) => {
    console.log('🏛️ Terreni Municipality selected:', municipality);
    
    // Auto-fill comune and provincia from Google API
    form.setValue(`terreni.${index}.comune`, municipality.municipality || '');
    form.setValue(`terreni.${index}.provincia`, municipality.province || '');
    
    // Auto-fill GPS coordinates if available
    if (municipality.coordinates?.latitude && municipality.coordinates?.longitude) {
      form.setValue(`terreni.${index}.latitude`, municipality.coordinates.latitude);
      form.setValue(`terreni.${index}.longitude`, municipality.coordinates.longitude);
    }
    
    // TODO: Auto-fill cadastral data (foglio, particella) from Italian Cadastral API
    if (municipality.cadastralCode) {
      // This would connect to Italian government cadastral services
      console.log('📋 Cadastral code available:', municipality.cadastralCode);
    }
  };

  const handleFabbricatiMunicipalitySelect = (municipality: any, index: number) => {
    console.log('🏢 Fabbricati Municipality selected:', municipality);
    
    // Auto-fill comune and provincia from Google API
    form.setValue(`fabbricati.${index}.comune`, municipality.municipality || '');
    form.setValue(`fabbricati.${index}.provincia`, municipality.province || '');
    
    // Auto-fill GPS coordinates if available (for building point location)
    if (municipality.coordinates?.latitude && municipality.coordinates?.longitude) {
      const gpsCoordinates = {
        lat: municipality.coordinates.latitude,
        lng: municipality.coordinates.longitude
      };
      form.setValue(`fabbricati.${index}.gpsCoordinates`, gpsCoordinates);
    }
    
    // TODO: Auto-fill cadastral data for buildings
    if (municipality.cadastralCode) {
      console.log('🏢 Building cadastral code available:', municipality.cadastralCode);
    }
  };

  const onSubmit = (data: AssetsFormData) => {
    // Filter out empty objects - UPDATED: Only require essential fields
    const cleanData = {
      terreni: data.terreni?.filter(t => t.comune && t.provincia) || [],
      fabbricati: data.fabbricati?.filter(f => f.comune && f.provincia) || [],
      // UPDATED: Only require tipologiaMezzo, carburante, formaDiPossesso for vehicles
      veicoli: data.veicoli?.filter(v => v.tipologiaMezzo && v.carburante && v.formaDiPossesso) || [],
    };
    
    saveAssetsMutation.mutate(cleanData);
  };

  return (
    <>
    <Card className="w-full">
      <CardHeader className="sr-only">
        <CardTitle>
          {t('assetsManagement')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="terreni" className="flex items-center space-x-2 data-[state=active]:bg-blue-100 data-[state=active]:text-blue-900 data-[state=active]:border-blue-300">
                  <MapPin className="w-4 h-4" />
                  <span>{t('terreni')}</span>
                </TabsTrigger>
                <TabsTrigger value="fabbricati" className="flex items-center space-x-2 data-[state=active]:bg-blue-100 data-[state=active]:text-blue-900 data-[state=active]:border-blue-300">
                  <Building className="w-4 h-4" />
                  <span>{t('fabbricati')}</span>
                </TabsTrigger>
                <TabsTrigger value="veicoli" className="flex items-center space-x-2 data-[state=active]:bg-blue-100 data-[state=active]:text-blue-900 data-[state=active]:border-blue-300">
                  <Truck className="w-4 h-4" />
                  <span>{t('veicoli')}</span>
                </TabsTrigger>
              </TabsList>

              {/* 🔒 BLOCKCHAIN LOCK WARNING - Assets cannot be modified after certification */}
              {isLocked && (
                <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-4 mb-6 mt-6" data-testid="status-assets-locked">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center border-2 border-blue-400">
                      <Shield className="w-6 h-6 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-blue-900 flex items-center gap-2">
                        <Lock className="w-5 h-5" />
                        {currentLanguage === 'it' 
                          ? 'Asset Bloccati - Certificazione Blockchain Completata' 
                          : 'Assets Locked - Blockchain Certification Completed'}
                      </h3>
                      <p className="text-sm text-blue-700 mt-1">
                        {currentLanguage === 'it'
                          ? 'Questi asset sono stati certificati su blockchain e non possono più essere modificati. La certificazione blockchain garantisce l\'immutabilità dei dati registrati.'
                          : 'These assets have been blockchain certified and can no longer be modified. Blockchain certification ensures the immutability of recorded data.'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Professional Banking-Style Header */}
              <div className="bg-white border border-slate-200 rounded-lg p-4 mb-6">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center border border-blue-200">
                    <Building className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-slate-800">
                      {t('companyAssets')}
                    </h3>
                    <p className="text-sm text-slate-500">
                      {t('completeManagementCompanyAssets')}
                    </p>
                  </div>
                </div>
              </div>

              {/* TERRENI TAB */}
              <TabsContent value="terreni">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold">{t('terreni')}</h3>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => appendTerreno({
                        comune: '',
                        provincia: '',
                        foglio: '',
                        particella: '',
                        superficieCatastale: '' as any,
                        superficieCondotta: '' as any,
                        inizioConduzione: '',
                        formaConduzione: 'proprietario'
                      })}
                      disabled={isLocked}
                      data-testid="button-add-terreno"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      {t('addTerreno')}
                    </Button>
                  </div>

                  {terreniFields.map((field, index) => (
                    <Card key={field.id} className="p-4">
                      <div className="flex justify-between items-center mb-4">
                        <h4 className="font-medium">{t('terreno')} {index + 1}</h4>
                        {terreniFields.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeTerreno(index)}
                            disabled={isLocked}
                            data-testid={`button-remove-terreno-${index}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>

                      {/* FIELDSET: Disable all inputs when locked */}
                      <fieldset disabled={isLocked}>
                        
                      {/* 🚀 GOOGLE GEO API INTEGRATION - Municipality Autocomplete for Terreni */}
                      <div className="col-span-2 mb-4">
                        <div className="mb-2">
                          <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
                            <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0"></span>
                            {t('intelligentLocationSearch')} *
                          </label>
                          <p className="text-xs text-slate-500 mt-1">
                            {t('locationSearchInstruction')}
                          </p>
                        </div>
                        <MunicipalityAutocomplete
                          placeholder={t('searchLocationPlaceholder')}
                          onMunicipalitySelect={(municipality) => handleTerreniMunicipalitySelect(municipality, index)}
                          className="bg-white border border-slate-200 rounded shadow-sm hover:shadow-md transition-all duration-200 focus:shadow-lg focus:border-emerald-400"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {/* Auto-filled Comune Display */}
                        <FormField
                          control={form.control}
                          name={`terreni.${index}.comune`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Comune *</FormLabel>
                              <FormControl>
                                <Input 
                                  {...field} 
                                  placeholder={t('autoFilledFromSearch')}
                                  className="bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium"
                                  readOnly
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Auto-filled Provincia Display */}
                        <FormField
                          control={form.control}
                          name={`terreni.${index}.provincia`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Provincia *</FormLabel>
                              <FormControl>
                                <Input 
                                  {...field} 
                                  placeholder={t('autoFilledFromSearch')}
                                  className="bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium"
                                  readOnly
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`terreni.${index}.localita`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('locality')} ({t('optional')})</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder={t('addressExample')} className="bg-white border border-slate-200 rounded shadow-sm hover:shadow-md transition-all duration-200 focus:shadow-lg focus:border-emerald-400" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`terreni.${index}.foglio`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('sheet')} *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder={t('cadastralSheet')} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`terreni.${index}.particella`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('parcel')} *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder={t('cadastralParcel')} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`terreni.${index}.superficieCatastale`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('cadastralSurface')} (m²) *</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  {...field}
                                  onChange={(e) => field.onChange(e.target.value === '' ? '' : Number(e.target.value))}
                                  placeholder="0"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`terreni.${index}.superficieCondotta`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('managedSurface')} (m²) *</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  {...field}
                                  onChange={(e) => field.onChange(e.target.value === '' ? '' : Number(e.target.value))}
                                  placeholder="0"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* FIRST: Form of Ownership - this determines if date fields are needed */}
                        <FormField
                          control={form.control}
                          name={`terreni.${index}.formaConduzione`}
                          render={({ field }) => (
                            <FormItem className="col-span-2">
                              <FormLabel>{t('formaConduzione')} *</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value} disabled={assetsLocked}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder={t('selezionaFormaConduzione')} />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="proprietario">{t('proprietario')}</SelectItem>
                                  <SelectItem value="affitto">{t('affitto')}</SelectItem>
                                  <SelectItem value="comodato">{t('comodato')}</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Date fields side by side - only show when not owner */}
                        <FormField
                          control={form.control}
                          name={`terreni.${index}.inizioConduzione`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('inizioConduzione')} *</FormLabel>
                              <FormControl>
                                <Input type="date" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* End Date - only show for rent/comodato, NOT for owner */}
                        {watchedTerreni?.[index]?.formaConduzione === 'affitto' || watchedTerreni?.[index]?.formaConduzione === 'comodato' ? (
                          <FormField
                            control={form.control}
                            name={`terreni.${index}.fineConduzione`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{t('fineConduzione')}</FormLabel>
                                <FormControl>
                                  <Input type="date" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        ) : (
                          <div></div> // Empty div to maintain grid layout
                        )}
                      </div>

                      </fieldset>
                      {/* End fieldset - all inputs above are disabled when locked */}

                    </Card>
                  ))}
                  
                  {/* Salva Terreni Button - Hidden when locked */}
                  {!isLocked && (
                    <div className="flex justify-between items-center pt-6 border-t border-green-200 mt-6">
                      {isFormValid.hasValidTerreni ? (
                        <div className="text-green-700 font-medium">
                          ✅ {isFormValid.validTerreniCount} {t('terreniReadyToSave')}
                        </div>
                      ) : (
                        <div className="text-orange-600 font-medium text-sm">
                          ⚠️ {t('requiredFields')}: {t('municipality')}, {t('province')}, {t('sheet')}, {t('parcel')}
                        </div>
                      )}
                      <Button
                        type="button"
                        onClick={() => {
                          const terreniData = form.getValues('terreni');
                          console.log('💾 SAVING TERRENI:', terreniData);
                          saveAssetsMutation.mutate(form.getValues());
                        }}
                        className={`px-8 py-2 font-semibold shadow-lg ${
                          isFormValid.hasValidTerreni 
                            ? 'bg-green-600 hover:bg-green-700 text-white' 
                            : 'bg-orange-500 hover:bg-orange-600 text-white'
                        }`}
                        disabled={saveAssetsMutation.isPending}
                        data-testid="button-save-terreni"
                      >
                        {saveAssetsMutation.isPending ? t('saving') : 
                         isFormValid.hasValidTerreni ? `${t('saveLand')} (${isFormValid.validTerreniCount})` : 
                         `${t('saveLand')} (${t('incomplete')})`}
                      </Button>
                    </div>
                  )}

                </div>
              </TabsContent>

              {/* FABBRICATI TAB */}
              <TabsContent value="fabbricati">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold">{t('fabbricati')}</h3>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => appendFabbricato({
                        comune: '',
                        provincia: '',
                        foglio: '',
                        particella: '',
                        superficie: '' as any,
                        tipoEdificio: '',
                        tipoEdificioCustom: '',
                        inizioPossesso: '',
                        formaPossesso: 'proprieta'
                      })}
                      disabled={isLocked}
                      data-testid="button-add-fabbricato"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      {t('addFabbricato')}
                    </Button>
                  </div>

                  {fabbricatiFields.map((field, index) => (
                    <Card key={field.id} className="p-4">
                      <div className="flex justify-between items-center mb-4">
                        <h4 className="font-medium">{t('fabbricato')} {index + 1}</h4>
                        {fabbricatiFields.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFabbricato(index)}
                            disabled={isLocked}
                            data-testid={`button-remove-fabbricato-${index}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>

                      {/* FIELDSET: Disable all inputs when locked */}
                      <fieldset disabled={isLocked}>

                      {/* 🚀 GOOGLE GEO API INTEGRATION - Municipality Autocomplete for Fabbricati */}
                      <div className="col-span-2 mb-4">
                        <div className="mb-2">
                          <label className="text-sm font-medium text-slate-700">
                            <span className="inline-flex items-center gap-2">
                              <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0"></span>
                              {t('intelligentBuildingLocationSearch')} *
                            </span>
                          </label>
                          <p className="text-xs text-slate-500 mt-1">
                            {t('searchLocationHint')}
                          </p>
                        </div>
                        <MunicipalityAutocomplete
                          placeholder={t('searchLocationPlaceholder')}
                          onMunicipalitySelect={(municipality) => handleFabbricatiMunicipalitySelect(municipality, index)}
                          className="bg-white border border-slate-200 rounded shadow-sm hover:shadow-md transition-all duration-200 focus:shadow-lg focus:border-blue-400"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {/* Auto-filled Comune Display */}
                        <FormField
                          control={form.control}
                          name={`fabbricati.${index}.comune`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('municipality')} *</FormLabel>
                              <FormControl>
                                <Input 
                                  {...field} 
                                  placeholder={t('autoFilledFromSearch')}
                                  className="bg-blue-50 border border-blue-200 text-blue-800 font-medium"
                                  readOnly
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Auto-filled Provincia Display */}
                        <FormField
                          control={form.control}
                          name={`fabbricati.${index}.provincia`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('province')} *</FormLabel>
                              <FormControl>
                                <Input 
                                  {...field} 
                                  placeholder={t('autoFilledFromSearch')}
                                  className="bg-blue-50 border border-blue-200 text-blue-800 font-medium"
                                  readOnly
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`fabbricati.${index}.localita`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('locality')} ({t('optional')})</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder={t('addressExample')} className="bg-white border border-slate-200 rounded shadow-sm hover:shadow-md transition-all duration-200 focus:shadow-lg focus:border-emerald-400" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`fabbricati.${index}.foglio`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('sheet')} *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder={t('cadastralSheet')} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`fabbricati.${index}.particella`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('parcel')} *</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder={t('cadastralParcel')} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`fabbricati.${index}.superficie`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('surface')} (m²) *</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  {...field}
                                  onChange={(e) => field.onChange(Number(e.target.value))}
                                  placeholder="0"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* BUILDING TYPE DROPDOWN */}
                        <FormField
                          control={form.control}
                          name={`fabbricati.${index}.tipoEdificio`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('buildingType')} *</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value} disabled={assetsLocked}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder={t('selectBuildingType')} />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="ufficio">{t('office')}</SelectItem>
                                  <SelectItem value="abitazione">{t('residential')}</SelectItem>
                                  <SelectItem value="magazzino">{t('warehouse')}</SelectItem>
                                  <SelectItem value="produzione">{t('productionFacility')}</SelectItem>
                                  <SelectItem value="laboratorio">{t('laboratory')}</SelectItem>
                                  <SelectItem value="showroom">{t('showroom')}</SelectItem>
                                  <SelectItem value="vendita">{t('retailPoint')}</SelectItem>
                                  <SelectItem value="garage">{t('garage')}</SelectItem>
                                  <SelectItem value="deposito">{t('storage')}</SelectItem>
                                  <SelectItem value="stalla">{t('stable')}</SelectItem>
                                  <SelectItem value="fienile">{t('barn')}</SelectItem>
                                  <SelectItem value="altro">{t('other')}</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* CUSTOM BUILDING TYPE INPUT (shown only when "altro" is selected) */}
                        {form.watch(`fabbricati.${index}.tipoEdificio`) === 'altro' && (
                          <FormField
                            control={form.control}
                            name={`fabbricati.${index}.tipoEdificioCustom`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{t('customBuildingType')} *</FormLabel>
                                <FormControl>
                                  <Input {...field} placeholder={t('enterBuildingType')} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        )}

                        {/* OWNERSHIP/MANAGEMENT SECTION - Move to top for better flow */}
                      </div>

                      {/* 📋 OWNERSHIP & MANAGEMENT SECTION */}
                      <div className="col-span-2 border-t border-blue-200 pt-4 mt-4">
                        <div className="text-lg font-semibold text-blue-800 mb-3 flex items-center gap-2">
                          <span className="w-3 h-3 bg-blue-500 rounded-full flex-shrink-0 mt-1"></span>
                          {t('ownershipManagement')}
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name={`fabbricati.${index}.formaPossesso`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{t('ownershipForm')} *</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value} disabled={assetsLocked}>
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder={t('selectOwnershipForm')} />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value="proprieta">{t('ownership')}</SelectItem>
                                    <SelectItem value="affitto">{t('rent')}</SelectItem>
                                    <SelectItem value="leasing">{t('leasing')}</SelectItem>
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          {/* Start Management Date - only show for rent/leasing, NOT for property */}
                          {watchedFabbricati?.[index]?.formaPossesso !== 'proprieta' && (
                            <FormField
                              control={form.control}
                              name={`fabbricati.${index}.inizioPossesso`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>{t('managementStart')} *</FormLabel>
                                  <FormControl>
                                    <Input type="date" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          )}

                          {/* End Management Date - only show for rent/leasing, NOT for property */}
                          {watchedFabbricati?.[index]?.formaPossesso !== 'proprieta' && (
                            <FormField
                              control={form.control}
                              name={`fabbricati.${index}.finePossesso`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>{t('managementEnd')}</FormLabel>
                                  <FormControl>
                                    <Input type="date" {...field} disabled={assetsLocked} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          )}
                        </div>

                        {/* Info box for Proprietà */}
                        {watchedFabbricati?.[index]?.formaPossesso === 'proprieta' && (
                          <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-3">
                            <div className="text-sm text-green-800 flex items-center gap-2">
                              <span className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0 mt-1"></span>
                              <div>{t('ownershipNoDateNeeded')}</div>
                            </div>
                          </div>
                        )}
                      </div>

                      </fieldset>
                      {/* End fieldset - all inputs above are disabled when locked */}

                    </Card>
                  ))}
                  
                  {/* Salva Fabbricati Button - Hidden when locked */}
                  {!isLocked && (
                    <div className="flex justify-between items-center pt-6 border-t border-blue-200 mt-6">
                      {isFormValid.hasValidFabbricati ? (
                        <div className="text-blue-700 font-medium">
                          ✅ {isFormValid.validFabbricatiCount} {t('buildingsReadyToSave')}
                        </div>
                      ) : (
                        <div className="text-orange-600 font-medium text-sm">
                          ⚠️ {t('requiredFields')}: {t('municipality')}, {t('province')}, {t('surface')} (&gt; 0)
                        </div>
                      )}
                      <Button
                        type="button"
                        onClick={() => {
                          const fabbricatiData = form.getValues('fabbricati');
                          console.log('💾 SAVING FABBRICATI:', fabbricatiData);
                          saveAssetsMutation.mutate(form.getValues());
                        }}
                        className={`px-8 py-2 font-semibold shadow-lg ${
                          isFormValid.hasValidFabbricati 
                            ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                            : 'bg-orange-500 hover:bg-orange-600 text-white'
                        }`}
                        disabled={saveAssetsMutation.isPending}
                        data-testid="button-save-fabbricati"
                      >
                        {saveAssetsMutation.isPending ? t('saving') : 
                         isFormValid.hasValidFabbricati ? `${t('saveBuildings')} (${isFormValid.validFabbricatiCount})` : 
                         `${t('saveBuildings')} (${t('incomplete')})`}
                      </Button>
                    </div>
                  )}

                </div>
              </TabsContent>

              {/* VEICOLI TAB */}
              <TabsContent value="veicoli">
                <div className="space-y-4">
                  {/* Helpful UX Info Box */}
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mb-4">
                    <div className="flex items-start gap-3">
                      <Shield className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <p className="font-semibold text-emerald-900 mb-1">
                          {currentLanguage === 'it' ? '✅ Solo 3 campi obbligatori' : '✅ Only 3 required fields'}
                        </p>
                        <p className="text-emerald-800">
                          {currentLanguage === 'it' 
                            ? 'Per facilitare la registrazione, sono richiesti solo Tipologia Mezzo, Carburante e Forma di Possesso. Altri dettagli (targa, telaio, modello) sono facoltativi e possono essere aggiunti successivamente.'
                            : 'To simplify registration, only Vehicle Type, Fuel Type and Ownership Form are required. Other details (license plate, chassis, model) are optional and can be added later.'}
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold">{t('veicoli')}</h3>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => appendVeicolo({
                        // REQUIRED FIELDS - Essential for CO2 calculations
                        tipologiaMezzo: 'trattore',
                        carburante: 'diesel',
                        formaDiPossesso: 'proprieta',
                        // OPTIONAL FIELDS - Can be left empty
                        modello: undefined,
                        telaio: undefined,
                        motore: undefined,
                        targa: undefined,
                        immatricolazione: undefined,
                        trazione: undefined,
                        rimorchio: undefined
                      })}
                      disabled={isLocked}
                      data-testid="button-add-veicolo"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      {t('addVeicolo')}
                    </Button>
                  </div>

                  {veicoliFields.map((field, index) => (
                    <Card key={field.id} className="p-4">
                      <div className="flex justify-between items-center mb-4">
                        <h4 className="font-medium">{t('veicolo')} {index + 1}</h4>
                        {veicoliFields.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeVeicolo(index)}
                            disabled={isLocked}
                            data-testid={`button-remove-veicolo-${index}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>

                      {/* FIELDSET: Disable all inputs when locked */}
                      <fieldset disabled={isLocked}>

                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name={`veicoli.${index}.tipologiaMezzo`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('vehicleType')} *</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder={t('selectVehicleType')} />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="trattore">{t('trattore')}</SelectItem>
                                  <SelectItem value="mietitrebbia">{t('mietitrebbia')}</SelectItem>
                                  <SelectItem value="erpice">{t('erpice')}</SelectItem>
                                  <SelectItem value="aratro">{t('aratro')}</SelectItem>
                                  <SelectItem value="seminatrice">{t('seminatrice')}</SelectItem>
                                  <SelectItem value="spanditore">{t('spanditore')}</SelectItem>
                                  <SelectItem value="irroratrice">{t('irroratrice')}</SelectItem>
                                  <SelectItem value="falciatrice">{t('falciatrice')}</SelectItem>
                                  <SelectItem value="imbballatrice">{t('imbballatrice')}</SelectItem>
                                  <SelectItem value="coltivatrice">{t('coltivatrice')}</SelectItem>
                                  <SelectItem value="fresa">{t('fresa')}</SelectItem>
                                  <SelectItem value="rimorchio">{t('rimorchio')}</SelectItem>
                                  <SelectItem value="furgone">{t('furgone')}</SelectItem>
                                  <SelectItem value="camion">{t('camion')}</SelectItem>
                                  <SelectItem value="telescopico">{t('telescopico')}</SelectItem>
                                  <SelectItem value="escavatore">{t('escavatore')}</SelectItem>
                                  <SelectItem value="pala_meccanica">{t('pala_meccanica')}</SelectItem>
                                  <SelectItem value="trincia">{t('trincia')}</SelectItem>
                                  <SelectItem value="ranghinatore">{t('ranghinatore')}</SelectItem>
                                  <SelectItem value="voltafieno">{t('voltafieno')}</SelectItem>
                                  <SelectItem value="altro">{t('altro')}</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Custom Vehicle Type Input - only show when "altro" is selected */}
                        {form.watch(`veicoli.${index}.tipologiaMezzo`) === 'altro' && (
                          <FormField
                            control={form.control}
                            name={`veicoli.${index}.tipologiaMezzoCustom`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{t('customVehicleType')} *</FormLabel>
                                <FormControl>
                                  <Input {...field} placeholder={t('enterCustomVehicleType')} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        )}

                        <FormField
                          control={form.control}
                          name={`veicoli.${index}.modello`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('vehicleModel')} <span className="text-gray-500 font-normal">({currentLanguage === 'it' ? 'FACOLTATIVO' : 'OPTIONAL'})</span></FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="Modello Veicolo" autoComplete="off" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`veicoli.${index}.telaio`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('chassisNumber')} <span className="text-gray-500 font-normal">({currentLanguage === 'it' ? 'FACOLTATIVO' : 'OPTIONAL'})</span></FormLabel>
                              <FormControl>
                                <Input {...field} placeholder={t('chassisNumberPlaceholder')} autoComplete="off" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`veicoli.${index}.motore`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('engineDetails')} <span className="text-gray-500 font-normal">({currentLanguage === 'it' ? 'FACOLTATIVO' : 'OPTIONAL'})</span></FormLabel>
                              <FormControl>
                                <Input {...field} placeholder={t('engineDetailsPlaceholder')} autoComplete="off" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`veicoli.${index}.targa`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('licensePlate')} <span className="text-gray-500 font-normal">({currentLanguage === 'it' ? 'FACOLTATIVO' : 'OPTIONAL'})</span></FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="AA123BB" autoComplete="off" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Trailer field only appears when vehicle type is "rimorchio" (trailer) */}
                        {form.watch(`veicoli.${index}.tipologiaMezzo`) === 'rimorchio' && (
                          <FormField
                            control={form.control}
                            name={`veicoli.${index}.rimorchio`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{t('rimorchio')}</FormLabel>
                                <FormControl>
                                  <Input {...field} placeholder={t('trailerInfo')} autoComplete="off" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        )}

                        <FormField
                          control={form.control}
                          name={`veicoli.${index}.carburante`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('fuelType')} *</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder={t('selectFuelType')} />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="diesel">{t('diesel')}</SelectItem>
                                  <SelectItem value="benzina">{t('benzina')}</SelectItem>
                                  <SelectItem value="elettrico">{t('elettrico')}</SelectItem>
                                  <SelectItem value="biodiesel">{t('biodiesel')}</SelectItem>
                                  <SelectItem value="idrogeno">{t('idrogeno')}</SelectItem>
                                  <SelectItem value="nessuno">{t('nessunCarburante')}</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`veicoli.${index}.immatricolazione`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('registrationDate')} <span className="text-gray-500 font-normal">({currentLanguage === 'it' ? 'FACOLTATIVO' : 'OPTIONAL'})</span></FormLabel>
                              <FormControl>
                                <Input {...field} type="date" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`veicoli.${index}.trazione`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('driveType')} <span className="text-gray-500 font-normal">({currentLanguage === 'it' ? 'FACOLTATIVO' : 'OPTIONAL'})</span></FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder={t('selectDriveType')} />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="4x4">{t('fourWheelDrive')}</SelectItem>
                                  <SelectItem value="6x6">{t('sixWheelDrive')}</SelectItem>
                                  <SelectItem value="frontwheel">{t('frontWheelDrive')}</SelectItem>
                                  <SelectItem value="rearwheel">{t('rearWheelDrive')}</SelectItem>
                                  <SelectItem value="manual">{t('manualDrive')}</SelectItem>
                                  <SelectItem value="tracked">{t('trackedDrive')}</SelectItem>
                                  <SelectItem value="hydrostatic">{t('hydrostaticDrive')}</SelectItem>
                                  <SelectItem value="hybrid">{t('hybridDrive')}</SelectItem>
                                  <SelectItem value="other">{t('other')}</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`veicoli.${index}.formaDiPossesso`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('ownershipForm')} *</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder={t('selezionaFormaPossesso')} />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="proprieta">{t('proprieta')}</SelectItem>
                                  <SelectItem value="leasing">{t('leasing')}</SelectItem>
                                  <SelectItem value="noleggio">{t('noleggio')}</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      </fieldset>
                      {/* End fieldset - all inputs above are disabled when locked */}

                    </Card>
                  ))}
                  
                  {/* Salva Veicoli Button - Hidden when locked */}
                  {!isLocked && (
                    <div className="flex justify-between items-center pt-6 border-t border-purple-200 mt-6">
                      {isFormValid.hasValidVeicoli ? (
                        <div className="text-purple-700 font-medium">
                          ✅ {isFormValid.validVeicoliCount} {t('vehiclesReadyToSave')}
                        </div>
                      ) : (
                        <div className="text-orange-600 font-medium text-sm">
                          ⚠️ {t('requiredFields')}: {t('vehicleType')}, {t('fuelType')}, {t('ownershipForm')}
                        </div>
                      )}
                      <Button
                        type="button"
                        onClick={() => {
                          const veicoliData = form.getValues('veicoli');
                          console.log('💾 SAVING VEICOLI:', veicoliData);
                          saveAssetsMutation.mutate(form.getValues());
                        }}
                        className={`px-8 py-2 font-semibold shadow-lg ${
                          isFormValid.hasValidVeicoli 
                            ? 'bg-purple-600 hover:bg-purple-700 text-white' 
                            : 'bg-orange-500 hover:bg-orange-600 text-white'
                        }`}
                        disabled={saveAssetsMutation.isPending}
                        data-testid="button-save-veicoli"
                      >
                        {saveAssetsMutation.isPending ? t('saving') : 
                         isFormValid.hasValidVeicoli ? `${t('saveVehicles')} (${isFormValid.validVeicoliCount})` : 
                         `${t('saveVehicles')} (${t('incomplete')})`}
                      </Button>
                    </div>
                  )}

                </div>
              </TabsContent>
            </Tabs>

          </form>
        </Form>
      </CardContent>
    </Card>

    </>
  );
}