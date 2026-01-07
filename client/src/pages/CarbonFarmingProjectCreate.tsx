import { useState, useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useMutation, useQuery } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Trees, Leaf, MapPin, Calendar, Satellite, Plus, Camera } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { EnhancedLocationInput } from '@/components/EnhancedLocationInput';
import { InteractiveGpsSelector } from '@/components/InteractiveGpsSelector';
import farmingImage from '/wheat-closeup.jpg';

// Generate unique Project ID - EUFD2025-001 compliant
const generateProjectId = () => {
  const year = new Date().getFullYear();
  const randomId = Math.random().toString(36).substring(2, 10).toUpperCase();
  return `CF-${year}-${randomId}`;
};

// Form validation schema - Enhanced with GPS and asset integration
const carbonFarmingProjectSchema = z.object({
  projectName: z.string().min(3, "Nome progetto richiesto (min. 3 caratteri)"),
  projectDescription: z.string().optional(),
  projectLocation: z.string().min(2, "Località richiesta"),
  projectRegion: z.string().optional(),
  projectLatitude: z.number().optional(),
  projectLongitude: z.number().optional(),
  projectDurationYears: z.coerce.number()
    .int("La durata deve essere un numero intero")
    .min(5, "Durata minima: 5 anni")
    .max(30, "Durata massima: 30 anni"),
  projectStartDate: z.string().refine((date) => {
    const parsed = new Date(date);
    return !isNaN(parsed.getTime());
  }, "Data di inizio non valida"),
  // Asset-based project source
  projectSource: z.enum(['new', 'asset']).default('new'),
  selectedAssetId: z.string().optional(),
  // Farming method selection
  farmingMethod: z.enum(['conventional', 'organic']).default('conventional')
}).refine((data) => {
  // Custom validation: require GPS coordinates for new projects
  if (data.projectSource === 'new') {
    return data.projectLatitude !== undefined && 
           data.projectLongitude !== undefined &&
           data.projectRegion !== undefined &&
           data.projectRegion !== '';
  }
  // For asset-based projects, require selectedAssetId
  if (data.projectSource === 'asset') {
    return data.selectedAssetId !== undefined && data.selectedAssetId !== '';
  }
  return true;
}, {
  message: "Per nuovi progetti sono richieste le coordinate GPS e la regione. Per progetti basati su Terreni esistenti è richiesto il terreno selezionato.",
  path: ["projectLatitude"]
});

type CarbonFarmingProjectForm = z.infer<typeof carbonFarmingProjectSchema>;

const translations = {
  it: {
    title: "Crea Nuovo Progetto Carbon Farming",
    subtitle: "Gestione progetti agricoli e forestali per la cattura del carbonio secondo lo standard EUFD2025-001",
    projectDetails: "Dettagli Progetto",
    projectName: "Nome Progetto",
    projectNamePlaceholder: "es. Carbon Farming Lombardia 2025",
    projectDescription: "Descrizione Progetto",
    projectDescriptionPlaceholder: "Descrivi il progetto e i suoi obiettivi...",
    location: "Località/Comune",
    locationPlaceholder: "es. Comune di Milano",
    region: "Regione",
    regionPlaceholder: "es. Lombardia",
    projectDuration: "Durata Progetto (anni)",
    startDate: "Data Inizio",
    backToCompany: "Torna ai Progetti",
    createProject: "Crea Progetto",
    cancel: "Annulla",
    creating: "Creazione...",
    successTitle: "✅ Progetto Creato",
    successMessage: "Il progetto Carbon Farming è stato creato con successo",
    errorTitle: "Errore",
    errorMessage: "Impossibile creare il progetto",
    requirements: "Requisiti EUFD2025-001",
    minDuration: "Durata progetto 5-30 anni",
    minArea: "Superficie minima 3 ettari",
    noteTitle: "Nota:",
    noteText: "Dopo la creazione del progetto, potrai aggiungere le parcelle con i dettagli delle colture specifiche. Puoi importare i dati da Excel o inserirli manualmente.",
    minimumRequirement: "⚠️ Requisito Minimo:",
    minimumText: "Il progetto Carbon Farming richiede un minimo di 3 ettari di superficie totale per essere eleggibile. Assicurati di aggiungere parcelle sufficienti dopo la creazione del progetto.",
    // GPS and Asset Selection
    projectSource: "Fonte del Progetto",
    newProject: "Nuovo Progetto",
    fromExistingAsset: "Da Terreno Esistente",
    selectAsset: "Seleziona Terreno",
    gpsLocation: "Posizione GPS",
    gpsLocationHelp: "Seleziona la posizione centrale del progetto sulla mappa",
    selectLocationOnMap: "Clicca sulla mappa per selezionare la posizione",
    coordinatesSelected: "Longitudine",
    noAssetsAvailable: "Nessun terreno disponibile per questa azienda",
    takeScreenshots: "Scatta Immagini per Certificazione",
    takingScreenshots: "Scattando immagini...",
    screenshotsReady: "Immagini pronte per revisione",
    nearView: "Vista Ravvicinata",
    farView: "Vista Panoramica",
    farmingMethod: "Metodo di Coltivazione",
    farmingMethodHelp: "Seleziona il metodo di coltivazione per determinare quale contratto DAF è richiesto",
    conventional: "Convenzionale (DAF Tradizionale)",
    organic: "Biologico (DAF Biologico)",
    conventionalDescription: "Richiede contratto DICHIARAZIONE 2 - Rispetto Osservanza DAF Tradizionale",
    organicDescription: "Richiede contratto DICHIARAZIONE 3 - Rispetto Osservanza DAF Biologico",
    screenshotSuccess: "✅ Immagini create",
    screenshotSuccessDesc: "Immagini per certificazione generate con successo",
    screenshotError: "❌ Errore",
    screenshotErrorDesc: "Impossibile creare le immagini"
  },
  en: {
    title: "Create New Carbon Farming Project",
    subtitle: "Management of agricultural and forestry projects for carbon capture according to EUFD2025-001 standard",
    projectDetails: "Project Details",
    projectName: "Project Name",
    projectNamePlaceholder: "e.g. Carbon Farming Lombardy 2025",
    projectDescription: "Project Description",
    projectDescriptionPlaceholder: "Describe the project and its objectives...",
    location: "Location/Municipality",
    locationPlaceholder: "e.g. Municipality of Milan",
    region: "Region",
    regionPlaceholder: "e.g. Lombardy",
    projectDuration: "Project Duration (years)",
    startDate: "Start Date",
    backToCompany: "Back to Projects",
    createProject: "Create Project",
    cancel: "Cancel",
    creating: "Creating...",
    successTitle: "✅ Project Created",
    successMessage: "The Carbon Farming project was created successfully",
    errorTitle: "Error",
    errorMessage: "Unable to create project",
    requirements: "EUFD2025-001 Requirements",
    minDuration: "Project duration 5-30 years",
    minArea: "Minimum surface 3 hectares",
    noteTitle: "Note:",
    noteText: "After creating the project, you can add parcels with specific crop details. You can import data from Excel or enter it manually.",
    minimumRequirement: "⚠️ Minimum Requirement:",
    minimumText: "The Carbon Farming project requires a minimum of 3 hectares of total surface area to be eligible. Make sure to add sufficient parcels after creating the project.",
    // GPS and Asset Selection
    projectSource: "Project Source",
    newProject: "New Project",
    fromExistingAsset: "From Existing Land",
    selectAsset: "Select Land",
    gpsLocation: "GPS Location",
    gpsLocationHelp: "Select the central position of the project on the map",
    selectLocationOnMap: "Click on the map to select location",
    coordinatesSelected: "Longitude",
    noAssetsAvailable: "No land available for this company",
    takeScreenshots: "Take Pictures for Certification",
    takingScreenshots: "Taking pictures...",
    screenshotsReady: "Pictures ready for review",
    nearView: "Near view",
    farView: "Far view",
    farmingMethod: "Farming Method",
    farmingMethodHelp: "Select the farming method to determine which DAF contract is required",
    conventional: "Conventional (Traditional DAF)",
    organic: "Organic (Biological DAF)",
    conventionalDescription: "Requires contract DECLARATION 2 - Compliance with Traditional DAF",
    organicDescription: "Requires contract DECLARATION 3 - Compliance with Biological DAF",
    screenshotSuccess: "✅ Pictures created",
    screenshotSuccessDesc: "Certification pictures generated successfully",
    screenshotError: "❌ Error",
    screenshotErrorDesc: "Unable to create pictures"
  }
};

export default function CarbonFarmingProjectCreate() {
  const { companyId } = useParams();
  const [, navigate] = useLocation();
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  const t = translations[currentLanguage];

  // Generate project ID
  const [projectId] = useState(() => generateProjectId());

  // State for GPS and Asset selection
  const [selectedCoordinates, setSelectedCoordinates] = useState<{lat: number, lng: number} | null>(null);
  const [projectSource, setProjectSource] = useState<'new' | 'asset'>('new');
  const [selectedAsset, setSelectedAsset] = useState<any>(null);
  const [isCapturingScreenshots, setIsCapturingScreenshots] = useState(false);
  const [screenshots, setScreenshots] = useState<{near: string | null, far: string | null}>({near: null, far: null});

  // Fetch available terreni from company assets
  const { data: companyAssets } = useQuery({
    queryKey: [`/api/companies/${companyId}/assets`],
    enabled: !!companyId
  });

  // Extract terreni from company assets
  const availableTerreni = (companyAssets as any)?.terreni || [];

  const form = useForm<CarbonFarmingProjectForm>({
    resolver: zodResolver(carbonFarmingProjectSchema),
    defaultValues: {
      projectName: '',
      projectDescription: '',
      projectLocation: '',
      projectRegion: '',
      projectLatitude: undefined,
      projectLongitude: undefined,
      projectDurationYears: 5,
      projectStartDate: new Date().toISOString().split('T')[0],
      projectSource: 'new',
      selectedAssetId: undefined,
      farmingMethod: 'conventional'
    }
  });

  // Handle Enhanced Location Selection
  const handleLocationSelect = (locationData: any) => {
    if (locationData.coordinates) {
      // Store complete format: "Municipality, Province, Region" for display compatibility
      const fullLocation = `${locationData.address.municipality || locationData.formattedAddress}${locationData.address.province ? ', ' + locationData.address.province : ''}${locationData.address.region ? ', ' + locationData.address.region : ''}`;
      form.setValue('projectLocation', fullLocation);
      form.setValue('projectRegion', locationData.address.region || '');
      form.setValue('projectLatitude', locationData.coordinates.latitude);
      form.setValue('projectLongitude', locationData.coordinates.longitude);
      setSelectedCoordinates({
        lat: locationData.coordinates.latitude,
        lng: locationData.coordinates.longitude
      });
    }
  };

  // Handle GPS coordinates from map selector
  const handleCoordinatesChange = (coordinates: {lat: number, lng: number}) => {
    setSelectedCoordinates(coordinates);
    form.setValue('projectLatitude', coordinates.lat);
    form.setValue('projectLongitude', coordinates.lng);
  };

  // Handle screenshot generation
  const handleTakeScreenshots = async () => {
    if (!selectedCoordinates) {
      toast({
        title: "Fehler",
        description: "Keine GPS-Koordinaten ausgewählt",
        variant: "destructive"
      });
      return;
    }

    setIsCapturingScreenshots(true);
    setScreenshots({near: null, far: null});

    try {
      // Generate both near and far screenshots with GPS markers  
      // Near: Local area view showing surrounding context (~5-10km radius), Far: Wide regional view (100km+ coverage)
      const [nearResponse, farResponse] = await Promise.all([
        fetch(`/api/screenshot?lat=${selectedCoordinates.lat}&lng=${selectedCoordinates.lng}&zoom=15&size=800x600&marker=true`),
        fetch(`/api/screenshot?lat=${selectedCoordinates.lat}&lng=${selectedCoordinates.lng}&zoom=6&size=800x600&marker=true`)
      ]);

      // Convert responses to blob URLs for preview
      const nearBlob = await nearResponse.blob();
      const farBlob = await farResponse.blob();
      const nearUrl = URL.createObjectURL(nearBlob);
      const farUrl = URL.createObjectURL(farBlob);

      setScreenshots({
        near: nearUrl,
        far: farUrl
      });

      toast({
        title: t.screenshotSuccess,
        description: t.screenshotSuccessDesc
      });
    } catch (error) {
      console.error('Screenshot error:', error);
      toast({
        title: t.screenshotError,
        description: t.screenshotErrorDesc,
        variant: "destructive"
      });
    } finally {
      setIsCapturingScreenshots(false);
    }
  };

  // Handle Asset Selection
  const handleAssetSelection = (asset: any) => {
    setSelectedAsset(asset);
    setProjectSource('asset');
    form.setValue('projectSource', 'asset');
    form.setValue('selectedAssetId', asset.id);
    
    // Pre-fill form with asset data (terreni assets have: comune, provincia, foglio, particella, localita)
    const assetLocation = asset.comune || asset.localita || asset.locazione || 'Terreno';
    form.setValue('projectName', `Carbon Farming - ${asset.tipo} ${assetLocation}`);
    
    // Build full location string from terreni asset fields
    const locationParts = [
      asset.comune || asset.localita || asset.locazione,
      asset.provincia
    ].filter(Boolean);
    const fullLocation = locationParts.join(', ');
    
    form.setValue('projectLocation', fullLocation);
    form.setValue('projectRegion', asset.provincia || '');
    
    // Set GPS coordinates if available (from gpsCoordinates JSON object)
    if (asset.gpsCoordinates?.latitude && asset.gpsCoordinates?.longitude) {
      form.setValue('projectLatitude', asset.gpsCoordinates.latitude);
      form.setValue('projectLongitude', asset.gpsCoordinates.longitude);
      setSelectedCoordinates({
        lat: asset.gpsCoordinates.latitude,
        lng: asset.gpsCoordinates.longitude
      });
    }
  };

  const createProjectMutation = useMutation({
    mutationFn: async (data: CarbonFarmingProjectForm) => {
      const projectData = {
        ...data,
        projectId,
        status: 'draft' as const,
        dataImportMethod: 'manual' as const
      };
      
      const response = await fetch(`/api/companies/${companyId}/carbon-farming-projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(projectData)
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || 'Failed to create project');
      }

      return response.json();
    },
    onSuccess: async (responseData) => {
      // ✅ IMMEDIATE & COMPREHENSIVE CACHE INVALIDATION
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}/carbon-farming-projects`] }),
        queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}`] }),
        queryClient.invalidateQueries({ queryKey: ['/api/my-companies-all'] })
      ]);
      
      // ✅ FORCE IMMEDIATE REFETCH - Don't wait for background invalidation
      await queryClient.refetchQueries({ queryKey: [`/api/companies/${companyId}/carbon-farming-projects`] });
      
      toast({
        title: t.successTitle,
        description: t.successMessage,
      });
      
      // ✅ NAVIGATE TO NEW PROJECT DETAILS PAGE - Guaranteed to show the project
      navigate(`/companies/${companyId}/carbon-farming-projects/${responseData.id}`);
    },
    onError: () => {
      toast({
        title: t.errorTitle,
        description: t.errorMessage,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: CarbonFarmingProjectForm) => {
    createProjectMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-slate-50 to-emerald-50">
      {/* Hero Section with Background Image */}
      <div 
        className="relative overflow-hidden"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.4)), url(${farmingImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          minHeight: '200px'
        }}
      >
        <div className="container mx-auto px-6 py-8">
          <div className="mb-6">
            <Button
              variant="secondary"
              onClick={() => navigate(`/companies/${companyId}`)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/40 hover:border-white/60 shadow-lg hover:shadow-xl transition-all duration-300 text-white hover:text-gray-800"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-sm font-medium">{t.backToCompany}</span>
            </Button>
          </div>
          
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">
              {t.title}
            </h1>
            <p className="text-white/90 text-lg">
              {t.subtitle}
            </p>
            
            {/* Project ID Display */}
            <div className="mt-4 inline-block">
              <div className="bg-white/20 backdrop-blur-sm border border-white/40 rounded-lg px-4 py-2">
                <p className="text-white text-sm font-semibold">
                  Project ID: {projectId} - EUFD2025-001
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Requirements Card */}
          <div className="lg:col-span-1">
            <Card className="bg-white/80 backdrop-blur-sm border-emerald-200 shadow-lg">
              <CardHeader className="bg-emerald-50">
                <CardTitle className="flex items-center gap-2 text-emerald-800">
                  <Trees className="w-5 h-5" />
                  {t.requirements}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-emerald-600" />
                  </div>
                  <span className="text-sm text-gray-700">{t.minDuration}</span>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center">
                    <MapPin className="w-4 h-4 text-emerald-600" />
                  </div>
                  <span className="text-sm text-gray-700">{t.minArea}</span>
                </div>
                
                {/* Important Note */}
                <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <h4 className="text-sm font-semibold text-yellow-800 mb-2">{t.minimumRequirement}</h4>
                  <p className="text-xs text-yellow-700">{t.minimumText}</p>
                </div>
                
                <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <h4 className="text-sm font-semibold text-blue-800 mb-2">{t.noteTitle}</h4>
                  <p className="text-xs text-blue-700">{t.noteText}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Project Form */}
          <div className="lg:col-span-2">
            <Card className="bg-white/90 backdrop-blur-sm shadow-xl border-emerald-200">
              <CardHeader className="bg-emerald-50">
                <CardTitle className="flex items-center gap-2 text-emerald-800">
                  <Leaf className="w-5 h-5" />
                  {t.projectDetails}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  
                  {/* Project Source Selection */}
                  <div className="space-y-4">
                    <Label className="text-sm font-medium text-gray-700">
                      {t.projectSource} *
                    </Label>
                    
                    <div className="space-y-3">
                      {/* New Project Option */}
                      <div 
                        className={`flex items-center space-x-3 p-4 rounded-lg border cursor-pointer transition-all ${
                          projectSource === 'new' 
                            ? 'border-emerald-500 bg-emerald-50' 
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => {
                          setProjectSource('new');
                          setSelectedAsset(null);
                          form.setValue('projectSource', 'new');
                          form.setValue('selectedAssetId', undefined);
                          // Reset pre-filled data
                          form.setValue('projectName', '');
                          form.setValue('projectLocation', '');
                          form.setValue('projectRegion', '');
                        }}
                      >
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                          projectSource === 'new' ? 'border-emerald-500' : 'border-gray-300'
                        }`}>
                          {projectSource === 'new' && (
                            <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Plus className="w-4 h-4 text-emerald-600" />
                          <span className="text-sm font-semibold text-gray-800">{t.newProject}</span>
                        </div>
                      </div>
                      
                      {/* Existing Terreni Options */}
                      {availableTerreni.length > 0 && availableTerreni.map((terreno: any, index: number) => (
                        <div 
                          key={terreno.id || index}
                          className={`flex items-center space-x-3 p-4 rounded-lg border cursor-pointer transition-all ${
                            projectSource === 'asset' && selectedAsset?.id === terreno.id
                              ? 'border-emerald-500 bg-emerald-50' 
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                          onClick={() => handleAssetSelection(terreno)}
                        >
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                            projectSource === 'asset' && selectedAsset?.id === terreno.id 
                              ? 'border-emerald-500' : 'border-gray-300'
                          }`}>
                            {projectSource === 'asset' && selectedAsset?.id === terreno.id && 
                              <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></div>}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <Trees className="w-4 h-4 text-emerald-600" />
                              <span className="text-sm font-semibold text-gray-800">
                                {terreno.tipo} - {terreno.locazione}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600 mt-1">
                              📍 {terreno.comune}, {terreno.provincia} • {terreno.superficie} m²
                            </p>
                          </div>
                        </div>
                      ))}
                      
                      {availableTerreni.length === 0 && (
                        <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
                          <p className="text-sm text-gray-600 text-center">{t.noAssetsAvailable}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Farming Method Selection */}
                  <div className="space-y-4">
                    <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                      <Leaf className="w-4 h-4 text-emerald-600" />
                      {t.farmingMethod} *
                    </Label>
                    <p className="text-xs text-gray-600">{t.farmingMethodHelp}</p>
                    
                    <div className="space-y-3">
                      {/* Conventional Option */}
                      <div 
                        className={`flex items-start space-x-3 p-4 rounded-lg border cursor-pointer transition-all ${
                          form.watch('farmingMethod') === 'conventional' 
                            ? 'border-emerald-500 bg-emerald-50' 
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => form.setValue('farmingMethod', 'conventional')}
                        data-testid="option-conventional"
                      >
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 ${
                          form.watch('farmingMethod') === 'conventional' ? 'border-emerald-500' : 'border-gray-300'
                        }`}>
                          {form.watch('farmingMethod') === 'conventional' && (
                            <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></div>
                          )}
                        </div>
                        <div className="flex-1">
                          <span className="text-sm font-semibold text-gray-800 block">{t.conventional}</span>
                          <p className="text-xs text-gray-600 mt-1">{t.conventionalDescription}</p>
                        </div>
                      </div>
                      
                      {/* Organic Option */}
                      <div 
                        className={`flex items-start space-x-3 p-4 rounded-lg border cursor-pointer transition-all ${
                          form.watch('farmingMethod') === 'organic' 
                            ? 'border-emerald-500 bg-emerald-50' 
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => form.setValue('farmingMethod', 'organic')}
                        data-testid="option-organic"
                      >
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 ${
                          form.watch('farmingMethod') === 'organic' ? 'border-emerald-500' : 'border-gray-300'
                        }`}>
                          {form.watch('farmingMethod') === 'organic' && (
                            <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></div>
                          )}
                        </div>
                        <div className="flex-1">
                          <span className="text-sm font-semibold text-gray-800 block">{t.organic}</span>
                          <p className="text-xs text-gray-600 mt-1">{t.organicDescription}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Project Name */}
                  <div>
                    <Label htmlFor="projectName" className="text-sm font-medium text-gray-700">
                      {t.projectName} *
                    </Label>
                    <Input
                      id="projectName"
                      placeholder={t.projectNamePlaceholder}
                      {...form.register('projectName')}
                      className="mt-1"
                    />
                    {form.formState.errors.projectName && (
                      <p className="text-red-500 text-xs mt-1">
                        {form.formState.errors.projectName.message}
                      </p>
                    )}
                  </div>

                  {/* Project Description */}
                  <div>
                    <Label htmlFor="projectDescription" className="text-sm font-medium text-gray-700">
                      {t.projectDescription}
                    </Label>
                    <Textarea
                      id="projectDescription"
                      placeholder={t.projectDescriptionPlaceholder}
                      rows={3}
                      {...form.register('projectDescription')}
                      className="mt-1"
                    />
                  </div>

                  {/* Enhanced Location Selection */}
                  <div>
                    <Label className="text-sm font-medium text-gray-700">
                      {t.location} *
                    </Label>
                    <div className="mt-1">
                      <EnhancedLocationInput
                        projectType="carbon"
                        onLocationSelect={handleLocationSelect}
                        placeholder={t.locationPlaceholder}
                        disabled={projectSource === 'asset'}
                      />
                    </div>
                    {form.formState.errors.projectLocation && (
                      <p className="text-red-500 text-xs mt-1">
                        {form.formState.errors.projectLocation.message}
                      </p>
                    )}
                    {/* Show GPS requirement warning for new projects */}
                    {projectSource === 'new' && !selectedCoordinates && (
                      <p className="text-orange-600 text-xs mt-1">
                        ⚠️ Seleziona le coordinate GPS sulla mappa sottostante
                      </p>
                    )}
                  </div>

                  {/* GPS Location Selector */}
                  <div>
                    <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                      <Satellite className="w-4 h-4 text-emerald-600" />
                      {t.gpsLocation}
                      {projectSource === 'new' && <span className="text-red-500">*</span>}
                    </Label>
                    <p className="text-xs text-gray-600 mb-3">{t.gpsLocationHelp}</p>
                    
                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <InteractiveGpsSelector
                        key={`gps-${projectSource}-${selectedAsset?.id || 'new'}`}
                        mode="point"
                        municipalityName={form.watch('projectLocation')}
                        initialCoordinates={selectedCoordinates as any}
                        onCoordinatesChange={handleCoordinatesChange as any}
                        onPolygonChange={() => {}} // Not used in point mode
                      />
                    </div>
                    
                    {selectedCoordinates && (
                      <div className="mt-2 space-y-3">
                        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded">
                          <p className="text-sm font-medium text-emerald-800">
                            {t.coordinatesSelected}: {selectedCoordinates.lng.toFixed(6)}, {currentLanguage === 'it' ? 'Latitudine' : 'Latitude'}: {selectedCoordinates.lat.toFixed(6)}
                          </p>
                        </div>
                        
                        {/* Screenshot Button */}
                        <Button
                          type="button"
                          onClick={handleTakeScreenshots}
                          disabled={isCapturingScreenshots}
                          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                          data-testid="button-take-screenshots"
                        >
                          <Camera className="w-4 h-4 mr-2" />
                          {isCapturingScreenshots ? t.takingScreenshots : t.takeScreenshots}
                        </Button>
                        
                        {/* Screenshots Preview */}
                        {(screenshots.near || screenshots.far) && (
                          <div className="p-4 bg-blue-50 border border-blue-200 rounded">
                            <p className="text-sm font-medium text-blue-800 mb-3">
                              {t.screenshotsReady}
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {screenshots.near && (
                                <div className="text-center">
                                  <img src={screenshots.near} alt="Near view" className="w-full h-48 object-cover rounded border shadow-sm" />
                                  <p className="text-sm text-gray-700 mt-2 font-medium">{t.nearView}</p>
                                </div>
                              )}
                              {screenshots.far && (
                                <div className="text-center">
                                  <img src={screenshots.far} alt="Far view" className="w-full h-48 object-cover rounded border shadow-sm" />
                                  <p className="text-sm text-gray-700 mt-2 font-medium">{t.farView}</p>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Duration and Start Date */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="projectDurationYears" className="text-sm font-medium text-gray-700">
                        {t.projectDuration} *
                      </Label>
                      <Input
                        id="projectDurationYears"
                        type="number"
                        min="5"
                        max="30"
                        {...form.register('projectDurationYears', { valueAsNumber: true })}
                        className="mt-1"
                      />
                      {form.formState.errors.projectDurationYears && (
                        <p className="text-red-500 text-xs mt-1">
                          {form.formState.errors.projectDurationYears.message}
                        </p>
                      )}
                    </div>
                    
                    <div>
                      <Label htmlFor="projectStartDate" className="text-sm font-medium text-gray-700">
                        {t.startDate} *
                      </Label>
                      <Input
                        id="projectStartDate"
                        type="date"
                        {...form.register('projectStartDate')}
                        className="mt-1"
                      />
                      {form.formState.errors.projectStartDate && (
                        <p className="text-red-500 text-xs mt-1">
                          {form.formState.errors.projectStartDate.message}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex justify-end gap-4 pt-6 border-t border-gray-200">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => navigate(`/companies/${companyId}`)}
                      className="px-6"
                    >
                      {t.cancel}
                    </Button>
                    <Button
                      type="submit"
                      disabled={
                        createProjectMutation.isPending || 
                        (!form.formState.isValid) ||
                        (form.watch('projectSource') === 'new' && (!selectedCoordinates || !form.watch('projectRegion')))
                      }
                      className="bg-emerald-600 hover:bg-emerald-700 px-6 disabled:opacity-50 disabled:cursor-not-allowed"
                      title={
                        form.watch('projectSource') === 'new' && !selectedCoordinates 
                          ? "Seleziona le coordinate GPS sulla mappa"
                          : form.watch('projectSource') === 'new' && !form.watch('projectRegion')
                          ? "Inserisci la regione del progetto"
                          : ""
                      }
                    >
                      {createProjectMutation.isPending ? t.creating : t.createProject}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}