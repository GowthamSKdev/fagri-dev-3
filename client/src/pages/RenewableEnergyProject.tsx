import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Zap, Sun, Wind, Droplet, Plus, AlertTriangle } from "lucide-react";
import { useLocation, useParams, Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
// Landscape image removed - using CSS gradient instead
const landscapeImage = "data:image/svg+xml,%3Csvg width='1200' height='400' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='grad' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' style='stop-color:rgb(16,185,129);stop-opacity:1' /%3E%3Cstop offset='100%25' style='stop-color:rgb(59,130,246);stop-opacity:1' /%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1200' height='400' fill='url(%23grad)' /%3E%3C/svg%3E";
import { EnhancedLocationInput } from '@/components/EnhancedLocationInput';

// EUFD2025-001 Standard Validation Schema
const renewableEnergyProjectSchema = z.object({
  // Tipologia Impianto - Plant Type (EUFD2025-001 Section 2.2.3)
  plantType: z.enum(['eolico', 'solare_fotovoltaico', 'idroelettrico', 'biomasse', 'geotermico', 'marino', 'idrogeno'], {
    required_error: "Seleziona la tipologia di impianto",
  }),
  
  // Sito dell'impianto - Plant Location
  siteLocation: z.string().min(3, "Inserisci la località del progetto"),
  siteProvince: z.string().optional(),
  siteRegion: z.string().optional(),
  siteLatitude: z.number().optional(),
  siteLongitude: z.number().optional(),
  
  // Data di immissione in rete - Grid Connection Date
  gridConnectionDate: z.string().refine((date) => {
    const parsed = new Date(date);
    return !isNaN(parsed.getTime());
  }, "Inserisci una data valida"),
  
  // Potenza impianto espressa in KW - CRITICAL: Min 5 KWp validation
  plantPowerKw: z.coerce.number()
    .int("La potenza deve essere un numero intero")
    .min(5, "ERRORE: Potenza minima richiesta secondo EUFD2025-001: 5 KWp")
    .max(100000, "Potenza massima: 100,000 KW"),
  
  // Durata del Progetto - CRITICAL: Min 5 years, Max 30 years validation (EUFD2025-001 Section 3.4)
  projectDurationYears: z.coerce.number()
    .int("La durata deve essere un numero intero")
    .min(5, "ERRORE: Durata minima secondo EUFD2025-001: 5 anni")
    .max(30, "ERRORE: Durata massima secondo EUFD2025-001: 30 anni (T ≤ 30)"),
  
  // Descrizione del Progetto
  projectDescription: z.string()
    .min(10, "La descrizione del progetto deve contenere almeno 10 caratteri")
    .optional(),
});

type RenewableEnergyProjectForm = z.infer<typeof renewableEnergyProjectSchema>;

// EUFD2025-001 PROSPETTO D.1 - OFFICIAL PRODUCTION VALUES (Università Tuscia Viterbo)
const EUFD2025001_PROSPETTO_D1 = {
  'eolico': 4000,              // kWh per kW per year
  'solare_fotovoltaico': 1500, // kWh per kW per year  
  'idroelettrico': 8000,       // kWh per kW per year
  'biomasse': 8000,            // kWh per kW per year
  'geotermico': 2250,          // kWh per kW per year
  'marino': 8000,              // kWh per kW per year
  'idrogeno': 8000,            // kWh per kW per year
} as const;

// EUFD2025-001 CO2 CALCULATION ENGINE
const CO2_FACTOR = 0.53; // kg CO₂/kWh (EUFD2025-001 fixed multiplier)

interface CO2CalculationResult {
  annualEnergyProduction: number;     // kWh/year
  totalEnergyProduction: number;      // kWh over project duration
  grossCO2Calculated: number;         // tonnes CO₂ (before deductions)
  co2AfterSafety: number;            // tonnes CO₂ (after 2% safety deduction)
  guaranteeFundDeduction: number;     // tonnes CO₂ (5% guarantee fund)
  netCO2Certifiable: number;        // tonnes CO₂ (final certifiable amount)
  carbonCredits: number;             // Number of carbon credits (1 credit = 1 tonne CO₂)
}

function calculateCO2Savings(
  plantType: keyof typeof EUFD2025001_PROSPETTO_D1,
  plantPowerKw: number,
  projectDurationYears: number
): CO2CalculationResult {
  // Step 1: Annual Energy Production (kWh/year)
  const productionPerKw = EUFD2025001_PROSPETTO_D1[plantType];
  const annualEnergyProduction = plantPowerKw * productionPerKw;
  
  // Step 2: Total Energy Production over project duration (kWh)
  const totalEnergyProduction = annualEnergyProduction * projectDurationYears;
  
  // Step 3: Gross CO₂ Calculation (convert kWh to tonnes CO₂)
  const grossCO2Calculated = (totalEnergyProduction * CO2_FACTOR) / 1000; // Convert kg to tonnes
  
  // Step 4: Apply 2% Safety Factor Deduction (EUFD2025-001 Section 6.1)
  const co2AfterSafety = grossCO2Calculated * 0.98; // 2% safety deduction
  
  // Step 5: Apply 5% Fondo di Garanzia (Guarantee Fund) Deduction (EUFD2025-001 Section 8)
  const guaranteeFundDeduction = co2AfterSafety * 0.05;
  const netCO2Certifiable = co2AfterSafety - guaranteeFundDeduction;
  
  // Step 6: Carbon Credits (1 credit = 1 tonne CO₂)
  const carbonCredits = Math.floor(netCO2Certifiable);
  
  return {
    annualEnergyProduction,
    totalEnergyProduction,
    grossCO2Calculated,
    co2AfterSafety,
    guaranteeFundDeduction,
    netCO2Certifiable,
    carbonCredits
  };
}

const translations = {
  it: {
    pageTitle: "Progetti Energie Rinnovabili",
    pageDescription: "Gestione progetti di energia rinnovabile secondo lo standard EUFD2025-001",
    backToCompany: "Torna all'azienda",
    activeProjects: "PROGETTI ATTIVI",
    totalProduction: "PRODUZIONE TOTALE",
    installedCapacity: "CAPACITÀ INSTALLATA",
    newProject: "Nuovo Progetto",
    createNewProject: "Crea Nuovo Progetto Energia Rinnovabile",
    noProjects: "Nessun Progetto di Energia Rinnovabile Attivo",
    noProjectsDescription: "Crea il tuo primo progetto di energia rinnovabile per iniziare a produrre energia pulita e ottenere certificazioni secondo lo standard EUFD2025-001.",
    startJourney: "Inizia il tuo percorso verso l'energia pulita",
    contribute: "Contribuisci alla transizione energetica con progetti certificati",
    minPower: "Min. 5 KWp",
    requiredPower: "Potenza minima",
    projectDuration: "5-30 Anni",
    projectDurationDesc: "Durata progetto",
    sevenTypes: "7 Tipologie",
    certifiedTypes: "Impianti certificati",
    createFirstProject: "Crea il Tuo Primo Progetto",
    perYear: "MWh/anno",
    projectId: "ID Progetto",
    plantType: "Tipologia Impianto",
    siteLocation: "Sito dell'Impianto",
    siteProvince: "Provincia",
    siteRegion: "Regione", 
    siteLatitude: "Latitudine",
    siteLongitude: "Longitudine",
    gridConnectionDate: "Data Immissione in Rete",
    plantPowerKw: "Potenza Impianto (KW)",
    projectDurationYears: "Durata Progetto (anni)",
    cancel: "Annulla",
    create: "Crea Progetto",
    creating: "Creazione...",
    successTitle: "✅ Progetto Creato",
    successMessage: "Il progetto di energia rinnovabile è stato creato con successo",
    errorTitle: "Errore",
    errorMessage: "Impossibile creare il progetto"
  },
  en: {
    pageTitle: "Renewable Energy Projects",
    pageDescription: "Management of renewable energy projects according to EUFD2025-001 standard",
    backToCompany: "Back to company",
    activeProjects: "ACTIVE PROJECTS",
    totalProduction: "TOTAL PRODUCTION",
    installedCapacity: "INSTALLED CAPACITY",
    newProject: "New Project",
    createNewProject: "Create New Renewable Energy Project",
    noProjects: "No Active Renewable Energy Projects",
    noProjectsDescription: "Create your first renewable energy project to start producing clean energy and obtain certifications according to the EUFD2025-001 standard.",
    startJourney: "Start your clean energy journey",
    contribute: "Contribute to the energy transition with certified projects",
    minPower: "Min. 5 KWp",
    requiredPower: "Minimum power",
    projectDuration: "5-30 Years",
    projectDurationDesc: "Project duration",
    sevenTypes: "7 Types",
    certifiedTypes: "Certified plants",
    createFirstProject: "Create Your First Project",
    perYear: "MWh/year",
    projectId: "Project ID",
    plantType: "Plant Type",
    siteLocation: "Plant Location",
    siteProvince: "Province",
    siteRegion: "Region",
    siteLatitude: "Latitude", 
    siteLongitude: "Longitude",
    gridConnectionDate: "Grid Connection Date",
    plantPowerKw: "Plant Power (KW)",
    projectDurationYears: "Project Duration (years)",
    cancel: "Cancel",
    create: "Create Project",
    creating: "Creating...",
    successTitle: "✅ Project Created",
    successMessage: "Renewable energy project created successfully",
    errorTitle: "Error",
    errorMessage: "Failed to create project"
  }
};

export default function RenewableEnergyProject() {
  const [, navigate] = useLocation();
  const { id: companyId } = useParams();
  const { currentLanguage } = useLanguage();
  const t = translations[currentLanguage as 'it' | 'en'] || translations.it;
  const { toast } = useToast();
  
  // Enhanced location state for coordinate tracking
  const [selectedLocationData, setSelectedLocationData] = useState<any>(null);
  const [projectId, setProjectId] = useState<string>(() => {
    // Generate initial ID
    const year = new Date().getFullYear();
    const randomId = Math.random().toString(36).substring(2, 10).toUpperCase();
    return `RE-${year}-${randomId}`;
  });

  const form = useForm<RenewableEnergyProjectForm>({
    resolver: zodResolver(renewableEnergyProjectSchema),
    defaultValues: {
      plantType: undefined,
      siteLocation: "",
      siteProvince: "",
      siteRegion: "",
      siteLatitude: undefined,
      siteLongitude: undefined,
      gridConnectionDate: "",
      plantPowerKw: 5,
      projectDurationYears: 5,
    },
  });

  // Watch form values for real-time CO2 calculation
  const watchedValues = form.watch(['plantType', 'plantPowerKw', 'projectDurationYears']);
  const [plantType, plantPowerKw, projectDurationYears] = watchedValues;

  // Real-time CO2 calculation
  const co2Calculation = (() => {
    if (!plantType || !plantPowerKw || plantPowerKw < 5 || !projectDurationYears || projectDurationYears < 5) {
      return null;
    }
    
    try {
      return calculateCO2Savings(plantType, plantPowerKw, projectDurationYears);
    } catch (error) {
      return null;
    }
  })();

  // Fetch existing renewable energy projects
  const { data: projectsResponse = [], isLoading } = useQuery({
    queryKey: [`/api/companies/${companyId}/renewable-energy-projects`],
    enabled: !!companyId,
  });
  
  const projects = projectsResponse as any[];


  // Create project mutation
  const createProjectMutation = useMutation({
    mutationFn: async (data: RenewableEnergyProjectForm) => {
      const projectData = {
        ...data,
        projectId,
        companyId,
        eufdComplianceVersion: 'EUFD2025-001',
        createdByDigitalFingerprint: 'FAGRI-DF-2025-08-A7B9C2F1',
      };

      const response = await apiRequest('POST', `/api/companies/${companyId}/renewable-energy-projects`, projectData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}/renewable-energy-projects`] });
      toast({
        title: t.successTitle,
        description: t.successMessage,
      });
      // Navigate back to projects list
      navigate(`/companies/${companyId}/renewable-energy`);
    },
    onError: () => {
      toast({
        title: t.errorTitle,
        description: t.errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleBackToDashboard = () => {
    window.history.pushState({}, '', `/companies/${companyId}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    navigate(`/companies/${companyId}`);
  };

  // Calculate total statistics
  const totalProduction = projects.reduce((sum: number, p: any) => {
    const production = (p.plantPowerKw * 1380 * p.projectDurationYears) / 1000; // Convert to MWh
    return sum + production;
  }, 0);

  const totalCapacity = projects.reduce((sum: number, p: any) => sum + (p.plantPowerKw || 0), 0);

  // Plant type options according to EUFD2025-001
  const plantTypes = [
    { value: 'eolico', label: 'Eolico (Wind Energy)', icon: Wind },
    { value: 'solare_fotovoltaico', label: 'Solare/Fotovoltaico (Solar/Photovoltaic)', icon: Sun },
    { value: 'idroelettrico', label: 'Idroelettrico (Hydroelectric)', icon: Droplet },
    { value: 'biomasse', label: 'A Biomasse (Biomass)', icon: Zap },
    { value: 'geotermico', label: 'Geotermico (Geothermal)', icon: Zap },
    { value: 'marino', label: 'Marino (Marine Energy)', icon: Droplet },
    { value: 'idrogeno', label: 'A Idrogeno (Hydrogen)', icon: Zap },
  ];

  const onSubmit = async (data: RenewableEnergyProjectForm) => {
    createProjectMutation.mutate(data);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">{currentLanguage === 'it' ? 'Caricamento...' : 'Loading...'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Professional Header Section with Image */}
        <div className="relative h-64 rounded-lg shadow-xl mb-8 overflow-hidden">
          <div 
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url(${landscapeImage})`,
              filter: 'brightness(0.95) contrast(1.05)'
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/40 to-black/60" />
          
          <div className="relative z-10 p-8 h-full flex flex-col justify-between">
          <div className="mb-6">
            <Link 
              to={companyId ? `/companies/${companyId}` : '/my-companies'} 
              className="inline-flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/40 hover:border-white/60 shadow-lg hover:shadow-xl transition-all duration-300 text-white hover:text-gray-800 rounded-lg"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-sm font-medium">{t.backToCompany}</span>
            </Link>
          </div>
          
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <h1 className="text-4xl font-bold text-white mb-3">
                {t.pageTitle}
              </h1>
              <p className="text-white/90 text-lg max-w-5xl">
                {t.pageDescription}
              </p>
              
              {/* Statistics Row */}
              <div className="flex items-center gap-8 mt-8">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-md flex items-center justify-center">
                    <Zap className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-white/70 text-xs uppercase tracking-wide">{t.activeProjects}</p>
                    <p className="text-white text-2xl font-bold">{projects.length}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-md flex items-center justify-center">
                    <Sun className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-white/70 text-xs uppercase tracking-wide">{t.totalProduction}</p>
                    <p className="text-white text-2xl font-bold">
                      {totalProduction.toFixed(1)} {t.perYear}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-md flex items-center justify-center">
                    <Wind className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-white/70 text-xs uppercase tracking-wide">{t.installedCapacity}</p>
                    <p className="text-white text-2xl font-bold">
                      {(totalCapacity / 1000).toFixed(1)} MW
                    </p>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Action button - only show if projects exist */}
            {projects.length > 0 && (
              <Button 
                size="lg"
                className="bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/40 hover:border-white/60 shadow-lg hover:shadow-xl transition-all duration-300 text-white hover:text-gray-800 font-semibold px-6 py-3"
                onClick={() => navigate(`/companies/${companyId}/renewable-energy/new`)}
              >
                <Plus className="w-5 h-5 mr-2" />
                {t.newProject}
              </Button>
            )}
          </div>
          </div>
        </div>

        {/* Projects List or Empty State */}
        <div className="grid gap-6">
          {projects.length === 0 ? (
            <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
              {/* Empty State Header */}
              <div className="bg-gradient-to-r from-blue-50/70 to-green-50/70 px-8 py-6 border-b border-blue-100">
                <h2 className="text-xl font-semibold text-gray-900">{t.startJourney}</h2>
                <p className="text-gray-600 mt-1">{t.contribute}</p>
              </div>
              
              {/* Empty State Content */}
              <div className="p-12">
                <div className="text-center max-w-2xl mx-auto">
                  <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-blue-50 to-green-50 rounded-lg flex items-center justify-center border border-blue-200">
                    <Zap className="w-10 h-10 text-blue-600" />
                  </div>
                  
                  <h3 className="text-2xl font-bold text-gray-900 mb-3">
                    {t.noProjects}
                  </h3>
                  
                  <p className="text-gray-600 mb-8 text-lg">
                    {t.noProjectsDescription}
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                    <div className="bg-gray-50 rounded-md border border-gray-200 p-4">
                      <Wind className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                      <h4 className="font-semibold text-gray-800">{t.sevenTypes}</h4>
                      <p className="text-sm text-gray-600">{t.certifiedTypes}</p>
                    </div>
                    <div className="bg-gray-50 rounded-md border border-gray-200 p-4">
                      <Zap className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                      <h4 className="font-semibold text-gray-800">{t.minPower}</h4>
                      <p className="text-sm text-gray-600">{t.requiredPower}</p>
                    </div>
                    <div className="bg-gray-50 rounded-md border border-gray-200 p-4">
                      <Sun className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                      <h4 className="font-semibold text-gray-800">{t.projectDuration}</h4>
                      <p className="text-sm text-gray-600">{t.projectDurationDesc}</p>
                    </div>
                  </div>
                  
                  <Button 
                    onClick={() => navigate(`/companies/${companyId}/renewable-energy/new`)}
                    size="lg"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm rounded-md px-6 h-12"
                  >
                    <Plus className="w-5 h-5 mr-2" />
                    {t.createFirstProject}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            projects.map((project: any) => (
              <Link key={project.id} to={`/companies/${companyId}/renewable-energy/${project.id}`}>
                <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-xl font-semibold text-gray-900">{project.projectId}</h3>
                        <p className="text-gray-600 mt-2">{project.siteLocation}</p>
                        <div className="flex items-center gap-4 mt-3">
                          <span className="text-sm text-gray-500">
                            {project.plantType?.replace(/_/g, ' ')}
                          </span>
                          <span className="text-sm font-semibold text-blue-600">
                            {project.plantPowerKw} KW
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-green-600">
                          {((project.plantPowerKw * 1380) / 1000).toFixed(1)} MWh/year
                        </p>
                        <p className="text-sm text-gray-500 mt-1">
                          {project.projectDurationYears} {currentLanguage === 'it' ? 'anni' : 'years'}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
