import { useState, useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useMutation } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Zap, Sun, Wind, Droplet, Calendar, MapPin, Satellite, Camera } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { EnhancedLocationInput } from '@/components/EnhancedLocationInput';
import { InteractiveGpsSelector } from '@/components/InteractiveGpsSelector';
import renewableEnergyBg from '@/assets/Bildschirmfoto 2025-10-14 um 18.10.16_1760458220240.png';

// EUFD2025-001 Standard Validation Schema
const renewableEnergyProjectSchema = z.object({
  projectName: z.string()
    .min(3, "Il nome del progetto deve contenere almeno 3 caratteri")
    .max(255, "Il nome del progetto non può superare 255 caratteri")
    .optional(), // ✅ USER-FRIENDLY PROJECT TITLE (like Carbon Farming)
  plantType: z.enum(['eolico', 'solare_fotovoltaico', 'idroelettrico', 'biomasse', 'geotermico', 'marino', 'idrogeno'], {
    required_error: "Seleziona la tipologia di impianto",
  }),
  siteLocation: z.string().min(3, "Inserisci la località del progetto"),
  siteProvince: z.string().optional(),
  siteRegion: z.string().optional(),
  siteLatitude: z.number().optional(),
  siteLongitude: z.number().optional(),
  gpsLatitude: z.number().optional(),
  gpsLongitude: z.number().optional(),
  gridConnectionDate: z.string().refine((date) => {
    const parsed = new Date(date);
    return !isNaN(parsed.getTime());
  }, "Inserisci una data valida"),
  plantPowerKw: z.coerce.number()
    .int("La potenza deve essere un numero intero")
    .max(100000, "Potenza massima: 100,000 KW")
    .refine((val) => val !== 0, { message: "⚠️ ERRORE: Potenza Impianto è obbligatoria. Inserire un valore valido." })
    .refine((val) => val >= 5, { message: "❌ ERRORE: Potenza minima 5 KWp secondo EUFD2025-001. Valori 1-4 KW non sono consentiti." }),
  projectDurationYears: z.coerce.number()
    .int("La durata deve essere un numero intero")
    .max(30, "Durata massima secondo EUFD2025-001: 30 anni")
    .refine((val) => val !== 0, { message: "⚠️ ERRORE: Durata Progetto è obbligatoria. Inserire un valore valido." })
    .refine((val) => val >= 5, { message: "❌ ERRORE: Durata minima 5 anni secondo EUFD2025-001." }),
  projectDescription: z.string()
    .min(10, "La descrizione del progetto deve contenere almeno 10 caratteri")
    .optional(),
});

type RenewableEnergyProjectForm = z.infer<typeof renewableEnergyProjectSchema>;

const translations = {
  it: {
    title: "Crea Nuovo Progetto Energie Rinnovabili",
    subtitle: "Gestione progetti di energia rinnovabile secondo lo standard EUFD2025-001",
    projectDetails: "Dettagli Progetto",
    projectName: "Nome Progetto",
    projectNamePlaceholder: "es. Fotovoltaico - Amalfi",
    plantType: "Tipologia Impianto",
    location: "Località Sito",
    locationPlaceholder: "es. Milan North Solar Park, Lombardia",
    gridConnectionDate: "Data Immissione in Rete",
    plantPowerKw: "Potenza Impianto (KW)",
    projectDuration: "Durata Progetto (anni)",
    description: "Descrizione Progetto",
    descriptionPlaceholder: "Inserisci una descrizione dettagliata del progetto (min. 10 caratteri)",
    backToCompany: "Torna all'Azienda",
    createProject: "Crea Progetto",
    cancel: "Annulla",
    creating: "Creazione...",
    successTitle: "✅ Progetto Creato",
    successMessage: "Il progetto di energia rinnovabile è stato creato con successo",
    errorTitle: "Errore",
    errorMessage: "Impossibile creare il progetto",
    requirements: "Requisiti EUFD2025-001",
    minCapacity: "Capacità minima installata 5 KWp",
    projectDurationRange: "durata progetto 5-30 anni",
    gpsLocation: "Coordinate GPS Precise",
    gpsLocationHelp: "Seleziona la posizione esatta del progetto sulla mappa per ottenere coordinate GPS precise",
    coordinatesSelected: "Coordinate selezionate",
    takeScreenshots: "Scatta Immagini per Certificazione",
    takingScreenshots: "Scattando immagini...",
    screenshotsReady: "Immagini pronte per revisione",
    nearView: "Vista ravvicinata",
    farView: "Vista panoramica",
    plantTypes: {
      eolico: "Eolico",
      solare_fotovoltaico: "Solare/Fotovoltaico",
      idroelettrico: "Idroelettrico",
      biomasse: "A Biomasse",
      geotermico: "Geotermico",
      marino: "Marino",
      idrogeno: "A Idrogeno"
    }
  },
  en: {
    title: "Create New Renewable Energy Project",
    subtitle: "Management of renewable energy projects according to EUFD2025-001 standard",
    projectDetails: "Project Details",
    projectName: "Project Name",
    projectNamePlaceholder: "e.g. Solar PV - Amalfi",
    plantType: "Plant Type",
    location: "Plant Location",
    locationPlaceholder: "e.g. Milan North Solar Park, Lombardy",
    gridConnectionDate: "Grid Connection Date",
    plantPowerKw: "Plant Power (KW)",
    projectDuration: "Project Duration (years)",
    description: "Project Description",
    descriptionPlaceholder: "Enter a detailed project description (min. 10 characters)",
    backToCompany: "Back to Company",
    createProject: "Create Project",
    cancel: "Cancel",
    creating: "Creating...",
    successTitle: "✅ Project Created",
    successMessage: "The renewable energy project was created successfully",
    errorTitle: "Error",
    errorMessage: "Unable to create project",
    requirements: "EUFD2025-001 Requirements",
    minCapacity: "Minimum 5 KWp installed capacity",
    gpsLocation: "Precise GPS Coordinates",
    gpsLocationHelp: "Select the exact location of the project on the map to get precise GPS coordinates",
    coordinatesSelected: "Coordinates selected",
    takeScreenshots: "Take Pictures for Certification",
    takingScreenshots: "Taking pictures...",
    screenshotsReady: "Pictures ready for review",
    nearView: "Near view",
    farView: "Far view",
    projectDurationRange: "project duration 5-30 years",
    plantTypes: {
      eolico: "Wind Energy",
      solare_fotovoltaico: "Solar/Photovoltaic",
      idroelettrico: "Hydroelectric",
      biomasse: "Biomass",
      geotermico: "Geothermal",
      marino: "Marine Energy",
      idrogeno: "Hydrogen"
    }
  }
};

export default function RenewableEnergyProjectCreate() {
  const { companyId } = useParams();
  const [, navigate] = useLocation();
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  const t = translations[currentLanguage];

  // Generate project ID
  const [projectId] = useState(() => {
    const randomId = Math.random().toString(36).substring(2, 10).toUpperCase();
    return `RE-${new Date().getFullYear()}-${randomId}`;
  });

  // GPS coordinates state
  const [selectedCoordinates, setSelectedCoordinates] = useState<{lat: number; lng: number} | null>(null);
  const [isCapturingScreenshots, setIsCapturingScreenshots] = useState(false);
  const [screenshots, setScreenshots] = useState<{near: string | null, far: string | null}>({near: null, far: null});
  
  // Confirmation dialog state - PREVENTS ACCIDENTAL SUBMISSIONS
  const [showConfirmationDialog, setShowConfirmationDialog] = useState(false);
  const [pendingSubmissionData, setPendingSubmissionData] = useState<RenewableEnergyProjectForm | null>(null);

  // Handle form submission - SHOW CONFIRMATION DIALOG FIRST
  const handleFormSubmission = (data: RenewableEnergyProjectForm) => {
    console.log('Form submitted, showing confirmation dialog:', data);
    setPendingSubmissionData(data);
    setShowConfirmationDialog(true);
  };

  // Actually submit after user confirmation - FINAL PROJECT CREATION
  const handleConfirmedSubmission = () => {
    if (pendingSubmissionData) {
      console.log('User confirmed submission, creating project:', pendingSubmissionData);
      createProjectMutation.mutate(pendingSubmissionData);
      setShowConfirmationDialog(false);
      setPendingSubmissionData(null);
    }
  };

  // Cancel submission - USER CHANGED MIND
  const handleCancelSubmission = () => {
    console.log('User cancelled submission');
    setShowConfirmationDialog(false);
    setPendingSubmissionData(null);
  };

  // Format plant type for display with proper capitalization
  const formatPlantType = (plantType: string) => {
    const typeMap: { [key: string]: string } = {
      'eolico': 'Eolico',
      'solare_fotovoltaico': 'Solare Fotovoltaico',
      'idroelettrico': 'Idroelettrico', // ✅ FIXED: Capitalized
      'biomasse': 'Biomasse',
      'geotermico': 'Geotermico',
      'marino': 'Marino',
      'idrogeno': 'Idrogeno'
    };
    return typeMap[plantType] || plantType;
  };

  const form = useForm<RenewableEnergyProjectForm>({
    resolver: zodResolver(renewableEnergyProjectSchema),
    mode: 'onSubmit', // Nur beim Submit validieren, nicht während Tippen
    defaultValues: {
      projectName: '', // ✅ NEW PROJECT NAME FIELD
      plantType: undefined,
      siteLocation: '',
      gridConnectionDate: '',
      plantPowerKw: 0, // ✅ USER MUST CONSCIOUSLY ENTER VALUE (minimum 5 KW required)
      projectDurationYears: 0, // ✅ USER MUST CONSCIOUSLY ENTER VALUE (minimum 5 years required)
      projectDescription: '',
    }
  });

  const createProjectMutation = useMutation({
    mutationFn: async (data: RenewableEnergyProjectForm) => {
      const response = await fetch(`/api/companies/${companyId}/renewable-energy-projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          projectId,
          companyId,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || 'Failed to create project');
      }

      return response.json();
    },
    onSuccess: async (response) => {
      // ✅ IMMEDIATE CACHE INVALIDATION
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}/renewable-energy-projects`] }),
        queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}`] }),
        queryClient.invalidateQueries({ queryKey: ['/api/my-companies-all'] })
      ]);
      
      // ✅ FORCE IMMEDIATE REFETCH
      await queryClient.refetchQueries({ queryKey: [`/api/companies/${companyId}/renewable-energy-projects`] });
      
      toast({
        title: t.successTitle,
        description: t.successMessage,
      });
      
      // ✅ NAVIGATE TO NEW PROJECT DETAILS PAGE - Guaranteed to show the project
      navigate(`/companies/${companyId}/renewable-energy-projects/${response.id}`);
    },
    onError: () => {
      toast({
        title: t.errorTitle,
        description: t.errorMessage,
        variant: "destructive",
      });
    },
  });

  // Handle GPS coordinates change
  const handleCoordinatesChange = (coordinates: {lat: number; lng: number} | null) => {
    setSelectedCoordinates(coordinates);
    if (coordinates) {
      form.setValue('siteLatitude', coordinates.lat);
      form.setValue('siteLongitude', coordinates.lng);
    } else {
      form.setValue('siteLatitude', undefined);
      form.setValue('siteLongitude', undefined);
    }
  };

  // Handle screenshot generation
  const handleTakeScreenshots = async () => {
    if (!selectedCoordinates) {
      toast({
        title: currentLanguage === 'it' ? "Errore" : "Error",
        description: currentLanguage === 'it' ? "Nessuna coordinata GPS selezionata" : "No GPS coordinates selected",
        variant: "destructive"
      });
      return;
    }

    setIsCapturingScreenshots(true);
    setScreenshots({near: null, far: null});

    try {
      // Generate both near and far screenshots with GPS markers  
      // Near: Detailed satellite view, Far: Wide regional view with city labels (100km+ coverage)
      const [nearResponse, farResponse] = await Promise.all([
        fetch(`/api/screenshot?lat=${selectedCoordinates.lat}&lng=${selectedCoordinates.lng}&zoom=16&size=800x600&marker=true`),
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
        title: currentLanguage === 'it' ? "✅ Screenshots creati" : "✅ Screenshots created",
        description: currentLanguage === 'it' ? "Immagini per certificazione generate con successo" : "Certification images generated successfully"
      });
    } catch (error) {
      console.error('Screenshot error:', error);
      toast({
        title: currentLanguage === 'it' ? "❌ Errore" : "❌ Error",
        description: currentLanguage === 'it' ? "Screenshots non creati" : "Screenshots could not be created",
        variant: "destructive"
      });
    } finally {
      setIsCapturingScreenshots(false);
    }
  };

  // Plant type options
  const plantTypes = [
    { value: 'eolico', icon: Wind },
    { value: 'solare_fotovoltaico', icon: Sun },
    { value: 'idroelettrico', icon: Droplet },
    { value: 'biomasse', icon: Zap },
    { value: 'geotermico', icon: Zap },
    { value: 'marino', icon: Droplet },
    { value: 'idrogeno', icon: Zap },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Section with optimized image */}
      <div className="relative h-64 overflow-hidden">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(${renewableEnergyBg})`,
            filter: 'brightness(0.95) contrast(1.05)'
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/40 to-black/60" />
        
        {/* Header Content */}
        <div className="relative z-10 container mx-auto px-6 py-8">
          <Button
            variant="outline"
            onClick={() => navigate(`/companies/${companyId}`)}
            className="mb-4 bg-white/10 hover:bg-white/20 backdrop-blur-md border-white/40 text-white hover:text-white transition-all duration-200"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t.backToCompany}
          </Button>
          
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 rounded-xl bg-white/10 backdrop-blur-md border border-white/30 flex items-center justify-center shadow-xl">
              <Zap className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">{t.title}</h1>
              <p className="text-lg text-white/90 mt-1">{t.subtitle}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-6 max-w-4xl">

        {/* Project ID Card */}
        <Card className="mb-6 banking-surface border-blue-200 shadow-lg">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg text-blue-800">ID Progetto</CardTitle>
              <span className="text-sm font-mono bg-blue-100 text-blue-700 px-3 py-1 rounded-full">
                {projectId} - EUFD2025-001
              </span>
            </div>
          </CardHeader>
        </Card>

        {/* Main Form Card */}
        <Card className="shadow-2xl banking-surface border-blue-200/50">
          <CardHeader className="border-b border-blue-100 pb-4">
            <CardTitle className="text-2xl text-blue-800">
              {t.projectDetails}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(handleFormSubmission)} className="space-y-4">

              {/* ✅ PROJECT NAME - User-friendly project identification */}
              <div className="space-y-2">
                <Label className="text-gray-700 font-semibold">
                  {t.projectName}
                </Label>
                <Input
                  type="text"
                  placeholder={t.projectNamePlaceholder}
                  value={form.watch('projectName') || ''}
                  onChange={(e) => form.setValue('projectName', e.target.value)}
                  className="h-12 bg-white border-blue-200 hover:border-blue-300 focus:border-blue-400 transition-all duration-200"
                />
                {form.formState.errors.projectName && (
                  <p className="text-red-500 text-sm">{form.formState.errors.projectName.message}</p>
                )}
              </div>

              {/* Plant Type */}
              <div className="space-y-2">
                <Label className="text-gray-700 font-semibold">
                  <Zap className="inline w-4 h-4 mr-1" />
                  {t.plantType} *
                </Label>
                <Select
                  value={form.watch('plantType')}
                  onValueChange={(value) => form.setValue('plantType', value as any)}
                >
                  <SelectTrigger className="h-12 bg-white border-blue-200 hover:border-blue-300 focus:border-blue-400 transition-all duration-200">
                    <SelectValue placeholder={currentLanguage === 'it' ? "Seleziona tipologia..." : "Select type..."} />
                  </SelectTrigger>
                  <SelectContent>
                    {plantTypes.map((type) => {
                      const Icon = type.icon;
                      return (
                        <SelectItem key={type.value} value={type.value}>
                          <div className="flex items-center gap-2">
                            <Icon className="w-4 h-4" />
                            {t.plantTypes[type.value as keyof typeof t.plantTypes]}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {form.formState.errors.plantType && (
                  <p className="text-red-500 text-sm">{form.formState.errors.plantType.message}</p>
                )}
              </div>

              {/* Location with Google Maps */}
              <div className="space-y-2">
                <Label className="text-gray-700 font-semibold">
                  <MapPin className="inline w-4 h-4 mr-1" />
                  {t.location} *
                </Label>
                <EnhancedLocationInput
                  projectType="renewable"
                  value={form.watch('siteLocation') || ''}
                  onLocationSelect={(locationData) => {
                    // ✅ SET FORM VALUES
                    form.setValue('siteLocation', locationData.address.formattedAddress);
                    form.setValue('siteLatitude', locationData.coordinates.latitude);
                    form.setValue('siteLongitude', locationData.coordinates.longitude);
                    form.setValue('siteProvince', locationData.address.province);
                    form.setValue('siteRegion', locationData.address.region);
                    
                    // ✅ UX FIX: AUTOMATICALLY SET MAP PIN - NO MORE SEARCHING!
                    const coords = {
                      lat: locationData.coordinates.latitude,
                      lng: locationData.coordinates.longitude
                    };
                    setSelectedCoordinates(coords);
                    console.log('🎯 Auto-setting map pin for:', locationData.address.municipality, coords);
                  }}
                  placeholder={t.locationPlaceholder}
                  className="h-12 bg-white border-blue-200 hover:border-blue-300 focus:border-blue-400 transition-all duration-200"
                />
                {form.formState.errors.siteLocation && (
                  <p className="text-red-500 text-sm">{form.formState.errors.siteLocation.message}</p>
                )}
              </div>

              {/* Auto-filled Location Details */}
              {(form.watch('siteProvince') || form.watch('siteRegion')) && (
                <div className="grid grid-cols-2 gap-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-gray-600">Provincia</Label>
                    <Input
                      value={form.watch('siteProvince') || ''}
                      readOnly
                      className="h-9 text-sm bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-gray-600">Regione</Label>
                    <Input
                      value={form.watch('siteRegion') || ''}
                      readOnly
                      className="h-9 text-sm bg-white"
                    />
                  </div>
                  {form.watch('siteLatitude') && (
                    <>
                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-gray-600">Latitudine</Label>
                        <Input
                          value={form.watch('siteLatitude') ? form.watch('siteLatitude')!.toFixed(6) : ''}
                          readOnly
                          className="h-9 text-sm bg-white font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-gray-600">Longitudine</Label>
                        <Input
                          value={form.watch('siteLongitude') ? form.watch('siteLongitude')!.toFixed(6) : ''}
                          readOnly
                          className="h-9 text-sm bg-white font-mono"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* GPS Location Selector */}
              <div className="space-y-2">
                <Label className="text-gray-700 font-semibold flex items-center gap-2">
                  <Satellite className="w-4 h-4 text-blue-600" />
                  {t.gpsLocation}
                </Label>
                <p className="text-xs text-gray-600 mb-3">{t.gpsLocationHelp}</p>
                
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <InteractiveGpsSelector
                    mode="point"
                    municipalityName={form.watch('siteLocation')}
                    initialCoordinates={selectedCoordinates as any}
                    onCoordinatesChange={handleCoordinatesChange as any}
                    onPolygonChange={() => {}} // Not used in point mode
                  />
                </div>
                
                {selectedCoordinates && (
                  <div className="mt-2 space-y-3">
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded">
                      <p className="text-sm font-medium text-blue-800">
                        {t.coordinatesSelected}: {selectedCoordinates.lat.toFixed(6)}, {selectedCoordinates.lng.toFixed(6)}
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

              {/* Grid Connection Date and Power */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-gray-700 font-semibold">
                    <Calendar className="inline w-4 h-4 mr-1" />
                    {t.gridConnectionDate} *
                  </Label>
                  <Input
                    type="date"
                    {...form.register('gridConnectionDate')}
                    className="h-12 bg-white border-blue-200 hover:border-blue-300 focus:border-blue-400 transition-all duration-200"
                  />
                  {form.formState.errors.gridConnectionDate && (
                    <p className="text-red-500 text-sm">{form.formState.errors.gridConnectionDate.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="text-gray-700 font-semibold">{t.plantPowerKw} *</Label>
                  <Input
                    type="number"
                    min="5"
                    {...form.register('plantPowerKw', { valueAsNumber: true })}
                    className="h-12 bg-white border-blue-200 hover:border-blue-300 focus:border-blue-400 transition-all duration-200"
                  />
                  {form.formState.errors.plantPowerKw && (
                    <p className="text-red-500 text-sm">{form.formState.errors.plantPowerKw.message}</p>
                  )}
                </div>
              </div>

              {/* Project Duration */}
              <div className="space-y-2">
                <Label className="text-gray-700 font-semibold">{t.projectDuration} *</Label>
                <Input
                  type="number"
                  min="5"
                  max="30"
                  {...form.register('projectDurationYears', { valueAsNumber: true })}
                  className="h-12 bg-white border-blue-200 hover:border-blue-300 focus:border-blue-400 transition-all duration-200"
                />
                {form.formState.errors.projectDurationYears && (
                  <p className="text-red-500 text-sm">{form.formState.errors.projectDurationYears.message}</p>
                )}
                {/* Requirements info */}
                <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 p-2 rounded">
                  <span>⚠️</span>
                  <span>{t.requirements}: {t.minCapacity}, {t.projectDurationRange}.</span>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label className="text-gray-700 font-semibold">{t.description}</Label>
                <Textarea
                  placeholder={t.descriptionPlaceholder}
                  {...form.register('projectDescription')}
                  rows={4}
                  className="resize-none bg-white border-blue-200 hover:border-blue-300 focus:border-blue-400 transition-all duration-200"
                />
              </div>

              {/* Actions */}
              <div className="flex space-x-4 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate(`/companies/${companyId}`)}
                  className="flex-1 h-12 bg-gray-50 hover:bg-gray-100 border-gray-300 hover:border-gray-400 transition-all duration-200"
                >
                  {t.cancel}
                </Button>
                <Button
                  type="submit"
                  disabled={createProjectMutation.isPending}
                  className="flex-1 h-12 bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                >
                  {createProjectMutation.isPending ? (
                    <>{t.creating}</>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 mr-2" />
                      {t.createProject}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* ⚠️ CRITICAL CONFIRMATION DIALOG - PREVENTS ACCIDENTAL PROJECT CREATION */}
      <AlertDialog open={showConfirmationDialog} onOpenChange={setShowConfirmationDialog}>
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold text-orange-600 flex items-center">
              <span className="text-2xl mr-2">⚠️</span>
              CONFERMA FINALE - Creazione Progetto Energie Rinnovabili
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base text-gray-700 space-y-3">
              <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded">
                <p className="font-semibold text-yellow-800 mb-2">
                  ATTENZIONE: Una volta creato, questo progetto NON può essere modificato!
                </p>
                <p className="text-yellow-700">
                  Si prega di <strong>controllare attentamente</strong> tutti i dati inseriti prima di procedere.
                </p>
              </div>
              
              {pendingSubmissionData && (
                <div className="bg-white border border-gray-200 rounded-lg p-4 space-y-2">
                  <h4 className="font-semibold text-gray-800">Dati del Progetto:</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><strong>Tipologia:</strong> {formatPlantType(pendingSubmissionData.plantType)}</div>
                    <div><strong>Potenza:</strong> {pendingSubmissionData.plantPowerKw} KW</div>
                    <div><strong>Durata:</strong> {pendingSubmissionData.projectDurationYears} Anni</div>
                    <div><strong>Località:</strong> {pendingSubmissionData.siteLocation}</div>
                  </div>
                </div>
              )}
              
              <p className="text-sm text-gray-600">
                Procedere con la creazione del progetto secondo standard EUFD2025-001?
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="space-x-3">
            <AlertDialogCancel 
              onClick={handleCancelSubmission}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700"
            >
              ← Indietro (Modifica Dati)
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleConfirmedSubmission}
              className="bg-green-600 hover:bg-green-700 text-white font-semibold"
              disabled={createProjectMutation.isPending}
            >
              {createProjectMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                  Creazione...
                </>
              ) : (
                <>✓ CONFERMA CREAZIONE PROGETTO</>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}