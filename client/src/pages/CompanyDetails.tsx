import { useState, useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { Layout } from '@/components/Layout';
import { Building2, ArrowLeft, CheckCircle, Leaf, FileText, Shield, Lock, CreditCard, Sprout, Building, Truck, Eye, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import CleanCertificateView from '@/components/CleanCertificateView';
import { useAuth } from '@/hooks/useAuth';
import type { Company } from '@shared/schema';
import { SimpleMitigation } from '@/components/SimpleMitigation';
import AssetsManagementForm from '@/components/AssetsManagementForm';
import landscapeImagePath from '/image_1756491904715.png';

export default function CompanyDetails() {
  const { id } = useParams();
  const [location, navigate] = useLocation();
  const { t, currentLanguage } = useLanguage();
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdminUser = user?.role === 'admin';
  const isCompanyOwner = user?.role === 'company_owner';
  
  // Tab state
  const [activeTab, setActiveTab] = useState<'info' | 'banking' | 'assets' | 'rappresentante' | 'mitigation' | 'blockchain'>('info');
  
  // Asset tab state
  const [activeAssetTab, setActiveAssetTab] = useState<'terreni' | 'fabbricati' | 'veicoli'>('terreni');
  
  // Certificate preview modal state
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewCertificate, setPreviewCertificate] = useState<any>(null);
  
  // Legal Representative Change Dialog state
  const [showRepresentativeChangeDialog, setShowRepresentativeChangeDialog] = useState(false);
  
  // Fetch company data FIRST
  const { data: company, isLoading, error } = useQuery<Company>({
    queryKey: [`/api/companies/${id}`],
    enabled: !!id
  });

  // Fetch real asset data from database (already grouped by API)
  const { data: assetsData } = useQuery<{terreni: any[], fabbricati: any[], veicoli: any[]}>({
    queryKey: [`/api/companies/${id}/assets`],
    enabled: !!id
  });
  
  // API returns grouped assets directly
  const terreni = assetsData?.terreni || [];
  const fabbricati = assetsData?.fabbricati || [];
  const veicoli = assetsData?.veicoli || [];

  // Fetch mitigation assessment data to check completion
  const { data: mitigationData } = useQuery<{
    id: string;
    status: 'draft' | 'submitted' | 'completed';
    responses: Record<string, boolean>;
    notes?: string;
    yesCount?: number;
  }>({
    queryKey: [`/api/companies/${id}/mitigation-assessment`],
    enabled: !!id
  });

  // FIXED COMPLETION VALIDATION - More realistic checks for green checkmarks
  const completionStatus = {
    companyInfo: !!(
      company?.companyName && 
      company?.partitaIva && 
      company?.legalForm && 
      company?.street && 
      company?.city && 
      company?.province && 
      company?.postalCode && 
      company?.companyPhone &&
      company?.companyEmail
    ),
    banking: !!(
      company?.iban && 
      company?.bank && 
      company?.bicSwift
    ),
    assets: !!(
      terreni?.length || 
      fabbricati?.length || 
      veicoli?.length
    ),
    rappresentante: !!(
      company?.legalRepresentativeName &&
      company?.representativeCodiceFiscale
    ),
    // FIXED: Check actual mitigation assessment completion instead of hardcoded false
    mitigation: !!(
      mitigationData && 
      (mitigationData.status === 'submitted' || mitigationData.status === 'completed') &&
      mitigationData.responses && 
      Object.keys(mitigationData.responses).length > 0
    ),
    blockchain: false // Will be set based on actual blockchain certification
  };
  
  // Calculate completion - Blockchain should only show when first 4 steps are done
  const coreSteps = ['companyInfo', 'banking', 'assets', 'mitigation'];

  // ✅ HELPER: Generate meaningful names for renewable energy projects (FIX DUPLICATE ID DISPLAY)
  const generateRenewableProjectName = (project: any, language: 'it' | 'en') => {
    if (project.name) return project.name; // If name exists, use it
    
    // Generate based on plant type and location
    const typeMap = {
      'geotermico': language === 'it' ? 'Geotermico' : 'Geothermal',
      'solare_fotovoltaico': language === 'it' ? 'Fotovoltaico' : 'Solar PV',
      'idroelettrico': language === 'it' ? 'Idroelettrico' : 'Hydroelectric',
      'biomasse': language === 'it' ? 'Biomasse' : 'Biomass',
      'marino': language === 'it' ? 'Marino' : 'Marine',
      'agrivoltaic': language === 'it' ? 'Agrivoltaico' : 'Agrivoltaic',
      'photovoltaic': language === 'it' ? 'Fotovoltaico' : 'Photovoltaic'
    };
    
    const plantTypeDisplay = typeMap[project.plantType as keyof typeof typeMap] || project.plantType;
    const cityName = project.siteLocation?.split(',')[0] || 'Unknown';
    
    return `${plantTypeDisplay} - ${cityName}`;
  };

  // ✅ HELPER: Capitalize plant types properly (FIX KLEIN DISPLAY)
  const getCapitalizedPlantType = (plantType: string, language: 'it' | 'en') => {
    if (!plantType) return '';
    
    // Plant type mapping for renewable energy projects
    const typeMap = {
      'geotermico': language === 'it' ? 'Geotermico' : 'Geothermal',
      'solare_fotovoltaico': language === 'it' ? 'Fotovoltaico' : 'Solar PV',
      'idroelettrico': language === 'it' ? 'Idroelettrico' : 'Hydroelectric',
      'biomasse': language === 'it' ? 'Biomasse' : 'Biomass',
      'marino': language === 'it' ? 'Energia Marina' : 'Marine Energy',
      'agrivoltaic': language === 'it' ? 'Agrivoltaico' : 'Agrivoltaic',
      'photovoltaic': language === 'it' ? 'Fotovoltaico' : 'Photovoltaic',
      'eolico': language === 'it' ? 'Eolico' : 'Wind Power',
      'idrogeno': language === 'it' ? 'Idrogeno' : 'Hydrogen'
    };
    
    return typeMap[plantType as keyof typeof typeMap] || plantType.replace(/_/g, ' ');
  };
  const coreCompleted = coreSteps.filter(step => completionStatus[step as keyof typeof completionStatus]).length;
  const isReadyForBlockchain = coreCompleted === 4;
  
  // Show blockchain as completed when company is blockchain certified
  if (company?.status === 'blockchain_certified') {
    completionStatus.blockchain = true;
  }
  
  const totalCompleted = Object.values(completionStatus).filter(Boolean).length;
  const isFullyComplete = totalCompleted === 5;
  
  // Check if ready for projects - requires KYC completion
  const isReadyForProjects = () => {
    // Projects are only available after blockchain certification
    return company?.status === 'blockchain_certified';
  };
  
  // Company Owner CANNOT create projects (READ-ONLY access)
  const canCreateProjects = !isCompanyOwner && isReadyForProjects();

  // Fetch company's renewable energy projects
  const { data: renewableProjects = [] } = useQuery<any[]>({
    queryKey: [`/api/companies/${id}/renewable-energy-projects`],
    enabled: !!id && !!company && company?.status === 'blockchain_certified' && !!company?.unifiedCertificate
  });

  // Fetch company's carbon farming projects with parcel counts
  const { data: carbonProjectsRaw = [] } = useQuery<any[]>({
    queryKey: [`/api/companies/${id}/carbon-farming-projects`],
    enabled: !!id && !!company && company?.status === 'blockchain_certified' && !!company?.unifiedCertificate
  });

  // Get parcel counts for each carbon farming project
  const { data: carbonProjectsWithParcels = [] } = useQuery<any[]>({
    queryKey: [`/api/companies/${id}/carbon-farming-projects-with-parcels`],
    queryFn: async () => {
      if (carbonProjectsRaw.length === 0) return [];
      
      // For each project, fetch its parcels and add parcelCount
      const projectsWithCounts = await Promise.all(
        carbonProjectsRaw.map(async (project) => {
          try {
            const response = await fetch(`/api/carbon-farming-projects/${project.id}/parcels`, {
              credentials: 'include'
            });
            
            if (response.ok) {
              const parcels = await response.json();
              return {
                ...project,
                parcelCount: Array.isArray(parcels) ? parcels.length : 0
              };
            }
            return {
              ...project,
              parcelCount: 0
            };
          } catch (error) {
            console.warn(`Failed to fetch parcels for project ${project.id}:`, error);
            return {
              ...project,
              parcelCount: 0
            };
          }
        })
      );
      
      return projectsWithCounts;
    },
    enabled: !!id && carbonProjectsRaw.length > 0
  });

  // Use projects with parcel counts
  const carbonProjects = carbonProjectsWithParcels;

  // Loading state
  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
            <p className="mt-4 text-gray-600">{t('loadingCompanyDetails')}</p>
          </div>
        </div>
      </Layout>
    );
  }

  // Error state
  if (error || !company) {
    return (
      <Layout>
        <div className="text-center py-16">
          <Building2 className="w-16 h-16 text-gray-300 mx-auto mb-6" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            {t('companyNotFound')}
          </h3>
          <p className="text-gray-600 mb-6">
            {t('companyNotFoundDesc')}
          </p>
          <Button onClick={() => navigate('/my-companies')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t('backToCompanies')}
          </Button>
        </div>
      </Layout>
    );
  }

  // Main render
  return (
    <Layout>
      <div className="min-h-screen bg-gray-50">
        {/* Enhanced Hero Section with Landscape Header */}
        <div className="relative min-h-[500px] overflow-hidden">
          {/* Background Image */}
          <div 
            className="absolute inset-0 bg-cover bg-center bg-no-repeat"
            style={{
              backgroundImage: `url(${landscapeImagePath})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center center'
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/20 to-black/40"></div>
          </div>
          
          {/* Header content */}
          <div className="relative z-10 flex items-center justify-between h-40 px-6">
            <div className="flex items-center space-x-4">
              {!isCompanyOwner && (
                <Button 
                  variant="ghost" 
                  className="text-white/90 hover:text-white hover:bg-white/20 backdrop-blur-sm border border-white/20" 
                  onClick={() => {
                    if (isAdminUser) {
                      window.history.pushState({}, '', '/admin-dashboard#companies');
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    } else if (user?.role === 'team' || user?.role === 'team_manager') {
                      // Team accounts -> go back to Team Dashboard
                      navigate('/my-companies-all');
                    } else {
                      // Company owners -> navigate based on company status
                      const companyStatus = company?.status;
                      switch(companyStatus) {
                        case 'active':
                          navigate('/my-companies');
                          break;
                        case 'pending_payment':
                          navigate('/pending-payment');
                          break;
                        case 'inactive':
                          navigate('/inactive-companies');
                          break;
                        case 'blocked':
                          navigate('/blocked-companies');
                          break;
                        default:
                          navigate('/my-companies');
                      }
                    }
                  }}
                >
                  <ArrowLeft className="w-4 h-4" />
                </Button>
              )}
              <div>
                <h1 className="text-2xl font-light text-white drop-shadow-lg">{company.companyName}</h1>
                <p className="text-white/80 font-light">{t('companyInformation')}</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              {/* COMPLETION STATUS WIDGET */}
              <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-lg px-4 py-2">
                <div className="flex items-center space-x-4 text-sm">
                  <span className="text-white/90 font-medium">
                    {currentLanguage === 'it' ? 'Completamento' : 'Completion'}:
                  </span>
                  <div className="flex items-center space-x-2">
                    <span className="text-white/80">{totalCompleted}/5</span>
                    {isFullyComplete && (
                      <div className="flex items-center text-green-400">
                        <CheckCircle className="w-4 h-4 mr-1" />
                        <span className="text-xs font-medium">
                          {currentLanguage === 'it' ? 'Pronto per Progetti!' : 'Ready for Projects!'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className={`px-4 py-2 rounded-lg border backdrop-blur-md font-medium text-sm ${
                company.status === 'approved' 
                  ? 'bg-white/20 border-white/30 text-white shadow-lg' 
                  : company.status === 'pending'
                  ? 'bg-white/20 border-white/30 text-white shadow-lg'
                  : 'bg-white/20 border-white/30 text-white shadow-lg'
              }`}>
                {company.status === 'approved' ? (currentLanguage === 'it' ? 'Approvata' : 'Approved') :
                 company.status === 'pending' ? (currentLanguage === 'it' ? 'In Attesa' : 'Pending') : 
                 company.status}
              </div>
            </div>
          </div>
          
          {/* Quick Actions Overlay - Only for Admins/Team, hidden for Company Owners */}
          {!isCompanyOwner && (
            <div className="absolute bottom-6 left-6 right-6 z-20">
              <div className="bg-white/20 backdrop-blur-lg rounded-2xl border border-white/30 p-6 shadow-2xl">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30">
                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-white">{t('quickActions')}</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button 
                  onClick={() => {
                    if (!canCreateProjects) {
                      toast({
                        title: currentLanguage === 'it' ? "Accesso Negato" : "Access Denied",
                        description: currentLanguage === 'it' ? 
                          "Solo gli amministratori Fagri possono creare nuovi progetti." :
                          "Only Fagri administrators can create new projects.",
                        variant: "destructive"
                      });
                      return;
                    }
                    navigate(`/companies/${id}/renewable-energy/new`);
                  }}
                  disabled={!canCreateProjects}
                  className={`p-4 rounded-xl border text-left transition-all duration-300 ${
                    canCreateProjects 
                      ? 'bg-white/10 backdrop-blur-sm border-white/20 hover:bg-white/15 cursor-pointer' 
                      : 'bg-gray-900/80 border-gray-700/60 cursor-not-allowed text-gray-400'
                  }`}
                >
                  <div className="flex items-center text-white mb-2">
                    <svg className="w-4 h-4 mr-2 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    <span className="font-medium">{currentLanguage === 'it' ? 'Energia Rinnovabile' : 'Renewable Energy'}</span>
                  </div>
                  <p className="text-sm text-white/80">
                    {isCompanyOwner && (
                      <span className="text-amber-300 font-semibold">
                        {currentLanguage === 'it' ? '📖 Solo lettura' : '📖 Read-only'}
                      </span>
                    )}
                    {!isReadyForProjects() && !isCompanyOwner && (
                      <span className="text-red-300 font-semibold">
                        {currentLanguage === 'it' ? '⚠️ Completa tutti i dati prima' : '⚠️ Complete all data first'}
                      </span>
                    )}
                    {canCreateProjects && (
                      currentLanguage === 'it' ? 'Crea progetto energia solare/eolica' : 'Create solar/wind energy project'
                    )}
                  </p>
                </button>
                <button 
                  onClick={() => {
                    if (!canCreateProjects) {
                      toast({
                        title: currentLanguage === 'it' ? "Accesso Negato" : "Access Denied",
                        description: currentLanguage === 'it' ? 
                          "Solo gli amministratori Fagri possono creare nuovi progetti." :
                          "Only Fagri administrators can create new projects.",
                        variant: "destructive"
                      });
                      return;
                    }
                    // ✅ DIRECT NAVIGATION: Company Dashboard → Project Creation (No List!)
                    navigate(`/companies/${id}/carbon-farming-projects/new`);
                  }}
                  disabled={!canCreateProjects}
                  className={`p-4 rounded-xl border text-left transition-all duration-300 ${
                    canCreateProjects 
                      ? 'bg-white/10 backdrop-blur-sm border-white/20 hover:bg-white/15 cursor-pointer' 
                      : 'bg-gray-900/80 border-gray-700/60 cursor-not-allowed text-gray-400'
                  }`}
                >
                  <div className="flex items-center text-white mb-2">
                    <Leaf className="w-4 h-4 mr-2 text-green-400" />
                    <span className="font-medium">{currentLanguage === 'it' ? 'Carbon Farming' : 'Carbon Farming'}</span>
                  </div>
                  <p className="text-sm text-white/80">
                    {isCompanyOwner && (
                      <span className="text-amber-300 font-semibold">
                        {currentLanguage === 'it' ? '📖 Solo lettura' : '📖 Read-only'}
                      </span>
                    )}
                    {!isReadyForProjects() && !isCompanyOwner && (
                      <span className="text-red-300 font-semibold">
                        {currentLanguage === 'it' ? '⚠️ Completa tutti i dati prima' : '⚠️ Complete all data first'}
                      </span>
                    )}
                    {canCreateProjects && (
                      currentLanguage === 'it' ? 'Crea progetto agricoltura/forestazione' : 'Create agriculture/forestation project'
                    )}
                  </p>
                </button>
              </div>
            </div>
          </div>
          )}
        </div>

        {/* Existing Projects Section - Shows after blockchain certification */}
        {isReadyForProjects() && (
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-8">
              <div className="flex items-center space-x-3 mb-6">
                <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                  <FileText className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900">
                  {currentLanguage === 'it' ? 'I Miei Progetti' : 'My Projects'}
                </h3>
                <Badge variant="secondary" className="bg-blue-100 text-blue-700">
                  {currentLanguage === 'it' ? 'Progetti Attivi' : 'Active Projects'}
                </Badge>
              </div>
              
              {/* Project Containers Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Renewable Energy Projects */}
                <div className="space-y-4">
                  <div className="flex items-center space-x-2 mb-4">
                    <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                    <h4 className="font-semibold text-emerald-700">
                      {currentLanguage === 'it' ? 'Energia Rinnovabile' : 'Renewable Energy'}
                    </h4>
                    <Badge variant="outline" className="text-emerald-600 border-emerald-200">
                      {renewableProjects.length}
                    </Badge>
                  </div>
                  
                  {renewableProjects.length > 0 ? (
                    <div className="space-y-3">
                      {renewableProjects.map((project: any) => (
                        <div
                          key={project.id}
                          onClick={() => navigate(`/companies/${id}/renewable-energy/${project.id}`)}
                          className="p-4 border border-emerald-200 rounded-lg hover:bg-emerald-50 cursor-pointer transition-all duration-200 hover:shadow-md group"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h5 className="font-medium text-gray-900 group-hover:text-emerald-700">
                                {generateRenewableProjectName(project, currentLanguage)}
                              </h5>
                              <p className="text-xs text-gray-400 font-mono mt-0.5">
                                {project.projectId}
                              </p>
                              <p className="text-sm text-gray-600 mt-1">
                                {project.siteLocation} • {project.plantPowerKw} kW
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                {getCapitalizedPlantType(project.plantType, currentLanguage)}
                              </p>
                            </div>
                            <div className="flex items-center space-x-2">
                              {project.paymentStatus === 'paid' ? (
                                <Badge variant="secondary" className="bg-emerald-100 text-emerald-700">
                                  {currentLanguage === 'it' ? 'Attivo' : 'Active'}
                                </Badge>
                              ) : (
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  className="border-slate-300 text-slate-800 hover:bg-slate-50"
                                  onClick={(e) => {
                                    e.stopPropagation(); // Prevent card click
                                    // Navigate directly to invoice with proper UUID
                                    navigate(`/project-invoice/${project.id}`);
                                  }}
                                  data-testid={`button-payment-${project.id}`}
                                >
                                  {currentLanguage === 'it' ? 'Fattura' : 'Invoice'}
                                </Button>
                              )}
                              {project.paymentStatus === 'paid' ? (
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  className="border-indigo-300 text-indigo-700 hover:bg-indigo-50"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/certification/${project.id}?type=renewable_energy`);
                                  }}
                                  data-testid={`button-certification-${project.id}`}
                                >
                                  {currentLanguage === 'it' ? 'Certificazione' : 'Certification'}
                                </Button>
                              ) : (
                                <span onClick={(e) => e.stopPropagation()}>
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="border-red-400 text-red-600 cursor-not-allowed hover:bg-red-50"
                                    data-testid={`button-certification-locked-${project.id}`}
                                    title={currentLanguage === 'it' 
                                      ? 'Disponibile dopo il pagamento' 
                                      : 'Available after payment'}
                                    onClick={(e) => e.preventDefault()}
                                  >
                                    <Lock className="w-3 h-3 mr-1" />
                                    {currentLanguage === 'it' ? 'Certificazione' : 'Certification'}
                                  </Button>
                                </span>
                              )}
                              <Button variant="outline" size="sm" className="border-slate-300 text-slate-800 hover:bg-slate-50">
                                {currentLanguage === 'it' ? 'Dettagli' : 'Details'}
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6 text-gray-500">
                      <p className="text-sm">
                        {currentLanguage === 'it' ? 'Nessun progetto di energia rinnovabile' : 'No renewable energy projects'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Carbon Farming Projects */}
                <div className="space-y-4">
                  <div className="flex items-center space-x-2 mb-4">
                    <div className="w-2 h-2 rounded-full bg-green-500"></div>
                    <h4 className="font-semibold text-green-700">
                      {currentLanguage === 'it' ? 'Carbon Farming' : 'Carbon Farming'}
                    </h4>
                    <Badge variant="outline" className="text-green-600 border-green-200">
                      {carbonProjects.length}
                    </Badge>
                  </div>
                  
                  {carbonProjects.length > 0 ? (
                    <div className="space-y-3">
                      {carbonProjects.map((project: any) => (
                        <div
                          key={project.id}
                          onClick={() => navigate(`/companies/${id}/carbon-farming-projects/${project.id}`)}
                          className="p-4 border border-green-200 rounded-lg hover:bg-green-50 cursor-pointer transition-all duration-200 hover:shadow-md group"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h5 className="font-medium text-gray-900 group-hover:text-green-700">
                                {project.projectName || project.projectId}
                              </h5>
                              <p className="text-xs text-gray-400 font-mono mt-0.5">
                                {project.projectId}
                              </p>
                              <p className="text-sm text-gray-600 mt-1">
                                {project.location} • {project.totalSurfaceHa} ha
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                {currentLanguage === 'it' ? 'Particelle:' : 'Parcels:'} {project.parcelCount || 0}
                              </p>
                            </div>
                            <div className="flex items-center space-x-2">
                              {project.paymentStatus === 'paid' ? (
                                <Badge variant="secondary" className="bg-green-100 text-green-700">
                                  {currentLanguage === 'it' ? 'Attivo' : 'Active'}
                                </Badge>
                              ) : (
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  className="border-slate-300 text-slate-800 hover:bg-slate-50"
                                  onClick={(e) => {
                                    e.stopPropagation(); // Prevent card click
                                    // Navigate directly to invoice with proper UUID
                                    navigate(`/project-invoice/${project.id}`);
                                  }}
                                  data-testid={`button-payment-${project.id}`}
                                >
                                  {currentLanguage === 'it' ? 'Fattura' : 'Invoice'}
                                </Button>
                              )}
                              {project.paymentStatus === 'paid' ? (
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  className="border-indigo-300 text-indigo-700 hover:bg-indigo-50"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/certification/${project.id}?type=carbon_farming`);
                                  }}
                                  data-testid={`button-certification-${project.id}`}
                                >
                                  {currentLanguage === 'it' ? 'Certificazione' : 'Certification'}
                                </Button>
                              ) : (
                                <span onClick={(e) => e.stopPropagation()}>
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="border-red-400 text-red-600 cursor-not-allowed hover:bg-red-50"
                                    data-testid={`button-certification-locked-${project.id}`}
                                    title={currentLanguage === 'it' 
                                      ? 'Disponibile dopo il pagamento' 
                                      : 'Available after payment'}
                                    onClick={(e) => e.preventDefault()}
                                  >
                                    <Lock className="w-3 h-3 mr-1" />
                                    {currentLanguage === 'it' ? 'Certificazione' : 'Certification'}
                                  </Button>
                                </span>
                              )}
                              <Button variant="outline" size="sm" className="border-slate-300 text-slate-800 hover:bg-slate-50">
                                {currentLanguage === 'it' ? 'Dettagli' : 'Details'}
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6 text-gray-500">
                      <p className="text-sm">
                        {currentLanguage === 'it' ? 'Nessun progetto di carbon farming' : 'No carbon farming projects'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* Content Area */}
        <div className="max-w-7xl mx-auto p-8">


          {/* Elegant Navigation Tabs with Pastel Design */}
          <div className="bg-white rounded-xl shadow-lg border border-slate-200/50 p-2 mb-6">
            <div className="flex space-x-2 overflow-x-auto scrollbar-hide min-w-0" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              <Button 
                variant="ghost"
                className={`flex-shrink-0 min-w-[180px] rounded-lg transition-all duration-200 ${
                  activeTab === 'info' 
                    ? 'bg-gradient-to-r from-emerald-100 to-emerald-50 text-emerald-800 shadow-sm border border-emerald-200/50' 
                    : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
                }`}
                onClick={() => setActiveTab('info')}
              >
                <div className="flex items-center">
                  {company?.assetsLocked ? (
                    <Shield className={`w-4 h-4 mr-2 ${activeTab === 'info' ? 'text-emerald-600' : 'text-gray-400'}`} />
                  ) : (
                    <Building2 className={`w-4 h-4 mr-2 ${activeTab === 'info' ? 'text-emerald-600' : ''}`} />
                  )}
                  {t('companyInformation')}
                  {company?.assetsLocked && (
                    <Lock className="w-4 h-4 ml-2 text-blue-500" />
                  )}
                  {completionStatus.companyInfo && (
                    <CheckCircle className="w-4 h-4 ml-2 text-green-500" />
                  )}
                </div>
              </Button>
              <Button 
                variant="ghost"
                className={`flex-shrink-0 min-w-[160px] rounded-lg transition-all duration-200 ${
                  activeTab === 'banking' 
                    ? 'bg-gradient-to-r from-blue-100 to-blue-50 text-blue-800 shadow-sm border border-blue-200/50' 
                    : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
                }`}
                onClick={() => setActiveTab('banking')}
              >
                <div className="flex items-center">
                  {company?.assetsLocked ? (
                    <Shield className={`w-4 h-4 mr-2 ${activeTab === 'banking' ? 'text-blue-600' : 'text-gray-400'}`} />
                  ) : (
                    <CreditCard className={`w-4 h-4 mr-2 ${activeTab === 'banking' ? 'text-blue-600' : ''}`} />
                  )}
                  {t('banking')}
                  {company?.assetsLocked && (
                    <Lock className="w-4 h-4 ml-2 text-blue-500" />
                  )}
                  {completionStatus.banking && (
                    <CheckCircle className="w-4 h-4 ml-2 text-green-500" />
                  )}
                </div>
              </Button>

              <Button 
                variant="ghost"
                className={`flex-shrink-0 min-w-[160px] rounded-lg transition-all duration-200 ${
                  activeTab === 'assets' 
                    ? 'bg-gradient-to-r from-purple-100 to-purple-50 text-purple-800 shadow-sm border border-purple-200/50' 
                    : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
                }`}
                onClick={() => setActiveTab('assets')}
              >
                <div className="flex items-center">
                  {company?.assetsLocked ? (
                    <Shield className={`w-4 h-4 mr-2 ${activeTab === 'assets' ? 'text-purple-600' : 'text-gray-400'}`} />
                  ) : (
                    <svg className={`w-4 h-4 mr-2 ${activeTab === 'assets' ? 'text-purple-600' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  )}
                  {t('companyAssets')}
                  {company?.assetsLocked && (
                    <Lock className="w-4 h-4 ml-2 text-blue-500" />
                  )}
                  {completionStatus.assets && (
                    <CheckCircle className="w-4 h-4 ml-2 text-green-500" />
                  )}
                </div>
              </Button>


              <Button 
                variant="ghost"
                className={`flex-shrink-0 min-w-[160px] rounded-lg transition-all duration-200 ${
                  activeTab === 'mitigation' 
                    ? 'bg-gradient-to-r from-green-100 to-green-50 text-green-800 shadow-sm border border-green-200/50' 
                    : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
                }`}
                onClick={() => setActiveTab('mitigation')}
              >
                <div className="flex items-center">
                  <Shield className={`w-4 h-4 mr-2 ${activeTab === 'mitigation' ? 'text-green-600' : ''}`} />
                  {currentLanguage === 'it' ? 'Mitigazione' : 'Mitigation'}
                  {completionStatus.mitigation && (
                    <CheckCircle className="w-4 h-4 ml-2 text-green-500" />
                  )}
                  {company?.assetsLocked && (
                    <Lock className="w-4 h-4 ml-2 text-blue-500" />
                  )}
                </div>
              </Button>

              <Button 
                variant="ghost"
                className={`flex-shrink-0 min-w-[160px] rounded-lg transition-all duration-200 ${
                  activeTab === 'blockchain' 
                    ? 'bg-gradient-to-r from-purple-100 to-purple-50 text-purple-800 shadow-sm border border-purple-200/50' 
                    : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
                }`}
                onClick={() => setActiveTab('blockchain')}
              >
                <div className="flex items-center">
                  <svg className={`w-4 h-4 mr-2 ${activeTab === 'blockchain' ? 'text-purple-600' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  {currentLanguage === 'it' ? 'Report Blockchain' : 'Blockchain Report'}
                  {completionStatus.blockchain && (
                    <CheckCircle className="w-4 h-4 ml-2 text-green-500" />
                  )}
                  {company?.assetsLocked && (
                    <Lock className="w-4 h-4 ml-2 text-blue-500" />
                  )}
                </div>
              </Button>
            </div>
          </div>

          {/* Content Area with UBS Banking Style */}
          <div className="bg-white rounded-xl shadow-lg border border-slate-200/50 p-8 relative">
            {/* UBS-Style Orange Accent Bar */}
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-emerald-400 to-emerald-600 rounded-l-xl"></div>
            
            {activeTab === 'info' && (
              <div className="space-y-8">
                <div className="flex items-center justify-between pb-4 border-b border-emerald-200/60">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-emerald-600" />
                    </div>
                    <h3 className="text-xl font-light text-emerald-800">{t('companyInformation')}</h3>
                  </div>
                </div>
                
                {/* Banking-Style Two-Row Layout */}
                <div className="space-y-4">
                  {/* Row 1: Company Identity */}
                  <div className="grid grid-cols-4 gap-6">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        {t('companyName')}
                      </label>
                      <div className="text-sm font-medium text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                        {company.companyName}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        {t('legalForm')}
                      </label>
                      <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                        {company.legalForm}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        {t('vatNumber')}
                      </label>
                      <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                        {company.partitaIva}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        {t('registrationDate')}
                      </label>
                      <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                        {company.createdAt ? new Date(company.createdAt).toLocaleDateString('it-IT') : 'N/A'}
                      </div>
                    </div>
                  </div>
                  
                  {/* Row 2: Contact & Location */}
                  <div className="grid grid-cols-3 gap-6">
                    
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        {currentLanguage === 'it' ? 'Email Aziendale' : 'Company Email'}
                      </label>
                      <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                        {company.companyEmail}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        {currentLanguage === 'it' ? 'Telefono Aziendale' : 'Company Phone'}
                      </label>
                      <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                        {company.companyPhone}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        PEC
                      </label>
                      <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                        {company.pec}
                      </div>
                    </div>
                  </div>
                  
                  {/* Row 3: Address Information */}
                  <div className="grid grid-cols-3 gap-6">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        {t('address')}
                      </label>
                      <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                        {company.street} {company.streetNumber}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        {t('cityProvince')}
                      </label>
                      <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                        {company.city}, {company.province}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        {t('postalCode')}
                      </label>
                      <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                        {company.postalCode}
                      </div>
                    </div>
                    
                  </div>
                  
                  {/* Legal Representative Contact Information - COMPLETE COMPLIANCE DATA */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h5 className="text-lg font-semibold text-blue-800 flex items-center">
                        <Shield className="w-5 h-5 mr-2" />
                        {currentLanguage === 'it' ? 'Dettagli Rappresentante Legale' : 'Legal Representative Details'}
                        <span className="text-xs bg-blue-200 text-blue-800 px-2 py-1 rounded-full ml-3">
                          {currentLanguage === 'it' ? 'Dati Legali' : 'Legal Data'}
                        </span>
                      </h5>
                      
                      {/* Legal Representative Change Button */}
                      <Button 
                        variant="outline" 
                        size="default"
                        className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white border-none shadow-lg hover:shadow-xl transition-all duration-200 font-medium px-4 py-2"
                        data-testid="button-change-representative"
                        onClick={() => {
                          console.log('🔄 Legal Representative Change Dialog opening for company:', id);
                          setShowRepresentativeChangeDialog(true);
                        }}
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        {currentLanguage === 'it' ? 'Cambia Rappresentante' : 'Change Representative'}
                      </Button>
                    </div>
                    
                    {/* Personal Information */}
                    <div className="mb-6">
                      <h6 className="text-sm font-semibold text-blue-700 mb-3 border-b border-blue-200 pb-1">
                        {currentLanguage === 'it' ? 'Informazioni Personali' : 'Personal Information'}
                      </h6>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            {currentLanguage === 'it' ? 'Nome Completo *' : 'Full Name *'}
                          </label>
                          <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                            {company.representativeFirstName && company.representativeLastName ? 
                              (() => {
                                const title = company.representativeGender === 'female' 
                                  ? (currentLanguage === 'it' ? 'Sig.ra' : 'Mrs./Ms.')
                                  : (currentLanguage === 'it' ? 'Sig.' : 'Mr.');
                                return `${title} ${company.representativeFirstName} ${company.representativeLastName}`;
                              })() : (
                              <span className="text-red-500 font-medium">⚠ Campo obbligatorio mancante</span>
                            )}
                          </div>
                        </div>
                        
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            {currentLanguage === 'it' ? 'Codice Fiscale *' : 'Tax Code *'}
                          </label>
                          <div className="text-sm font-mono text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                            {company.representativeCodiceFiscale ? company.representativeCodiceFiscale : (
                              <span className="text-red-500 font-medium">⚠ Campo obbligatorio mancante</span>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      {/* Birth Information */}
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            {currentLanguage === 'it' ? 'Data di Nascita *' : 'Date of Birth *'}
                          </label>
                          <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                            {company.representativeBirthDate ? 
                              new Date(company.representativeBirthDate).toLocaleDateString('it-IT') : (
                              <span className="text-red-500 font-medium">⚠ Campo mancante</span>
                            )}
                          </div>
                        </div>
                        
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            {currentLanguage === 'it' ? 'Luogo di Nascita *' : 'Place of Birth *'}
                          </label>
                          <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                            {company.representativeBirthPlace ? company.representativeBirthPlace : (
                              <span className="text-red-500 font-medium">⚠ Campo mancante</span>
                            )}
                          </div>
                        </div>
                        
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            {currentLanguage === 'it' ? 'Provincia Nascita *' : 'Birth Province *'}
                          </label>
                          <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                            {company.representativeBirthProvince ? company.representativeBirthProvince : (
                              <span className="text-red-500 font-medium">⚠ Campo mancante</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Contact Information */}
                    <div className="mb-6">
                      <h6 className="text-sm font-semibold text-blue-700 mb-3 border-b border-blue-200 pb-1">
                        {currentLanguage === 'it' ? 'Informazioni di Contatto' : 'Contact Information'}
                      </h6>
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            {currentLanguage === 'it' ? 'Email Personale *' : 'Personal Email *'}
                          </label>
                          <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                            {company.representativeEmail ? company.representativeEmail : (
                              <span className="text-red-500 font-medium">⚠ Campo mancante</span>
                            )}
                          </div>
                        </div>
                        
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            {currentLanguage === 'it' ? 'Telefono *' : 'Phone Number *'}
                          </label>
                          <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                            {company.representativePhoneNumber ? company.representativePhoneNumber : (
                              <span className="text-red-500 font-medium">⚠ Campo obbligatorio mancante</span>
                            )}
                          </div>
                        </div>
                        
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            {currentLanguage === 'it' ? 'Nazionalità *' : 'Nationality *'}
                          </label>
                          <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                            {company.representativeNationality ? company.representativeNationality : (
                              <span className="text-red-500 font-medium">⚠ Campo mancante</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Legal & Security */}
                    <div className="mb-4">
                      <h6 className="text-sm font-semibold text-blue-700 mb-3 border-b border-blue-200 pb-1">
                        {currentLanguage === 'it' ? 'Sicurezza e Identificazione' : 'Security & Identification'}
                      </h6>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Fingerprint'}
                          </label>
                          <div className="text-sm font-mono text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                            {company.representativeDigitalFingerprint ? company.representativeDigitalFingerprint : (
                              <span className="text-orange-600 font-medium">
                                {currentLanguage === 'it' ? 'Generata automaticamente' : 'Auto-generated'}
                              </span>
                            )}
                          </div>
                        </div>
                        
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            {currentLanguage === 'it' ? 'Email Aziendale' : 'Company Email'}
                          </label>
                          <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                            {company.companyEmail ? company.companyEmail : (
                              <span className="text-red-500 font-medium">⚠ Campo obbligatorio mancante</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Compliance Notice */}
                    <div className="bg-blue-100 border border-blue-300 rounded-lg p-3 mt-4">
                      <div className="flex items-start space-x-2">
                        <svg className="w-4 h-4 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <div>
                          <p className="text-xs text-blue-800 font-medium">
                            {currentLanguage === 'it' ? 'Informazioni Legali' : 'Legal Information'}
                          </p>
                          <p className="text-xs text-blue-700 mt-1">
                            {currentLanguage === 'it' 
                              ? 'Questi dati sono necessari per conformità legale e possono essere richiesti dalle autorità competenti in caso di indagini.'
                              : 'This data is required for legal compliance and may be requested by competent authorities in case of investigations.'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* EUFD2025-001 COMPLIANCE STATUS SUMMARY */}
                  <div className="pt-6 border-t border-emerald-200/60">
                    <div className="banking-surface rounded-xl p-6">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg">
                            <Shield className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <h4 className="text-lg font-semibold text-blue-600">{currentLanguage === 'it' ? 'Stato di Conformità' : 'Compliance Status'}</h4>
                            <p className="text-sm text-slate-600">{t('fagriDigitalEurope')}</p>
                          </div>
                        </div>
                        {/* Compliance Badge */}
                        <Badge className={
                          isFullyComplete 
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200' 
                            : 'bg-amber-100 text-amber-800 border-amber-200'
                        }>
                          {isFullyComplete ? (currentLanguage === 'it' ? 'Completo' : 'Complete') : (currentLanguage === 'it' ? 'In Corso' : 'In Progress')}
                        </Badge>
                      </div>
                      <div className="text-sm text-slate-600 space-y-1">
                        <div>
                          {currentLanguage === 'it' ? 'Processo di Completamento' : 'Completion Process'}: {completionStatus.companyInfo ? '✅' : '❌'} {currentLanguage === 'it' ? 'Azienda' : 'Company'}, {completionStatus.banking ? '✅' : '❌'} {currentLanguage === 'it' ? 'Bancario' : 'Banking'}, {completionStatus.assets ? '✅' : '❌'} {currentLanguage === 'it' ? 'Patrimoni e Terreni' : 'Assets & Lands'}, {completionStatus.mitigation ? '✅' : '❌'} {currentLanguage === 'it' ? 'Mitigazione' : 'Mitigation'}
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* BLOCKCHAIN IMMUTABILITY NOTICE */}
                  {company.status === 'blockchain_certified' && (
                    <div className="pt-4 border-t border-emerald-100">
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                        <div className="flex items-center space-x-3">
                          <Shield className="w-5 h-5 text-slate-600" />
                          <div>
                            <div className="text-sm font-medium text-slate-900">
                              {currentLanguage === 'it' 
                                ? 'Dati Protetti Blockchain' 
                                : 'Blockchain Protected Data'
                              }
                            </div>
                            <div className="text-xs text-slate-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Informazioni aziendali certificate e immutabili. Modifiche richiedono nuova certificazione Fagri Digital.'
                                : 'Certified and immutable company information. Changes require new Fagri Digital certification.'
                              }
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'banking' && (
              <div className="space-y-8">
                <div className="flex items-center space-x-3 pb-4 border-b border-blue-200/60">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-blue-600" />
                  </div>
                  <h3 className="text-xl font-light text-blue-800">{t('banking')}</h3>
                </div>
                
                {/* REAL Banking Information from Registration Form */}
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      {currentLanguage === 'it' ? 'Nome Banca' : 'Bank Name'}
                    </label>
                    <div className="text-sm font-medium text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                      {company.bank || (
                        <span className="text-red-600 font-medium">⚠ Campo obbligatorio mancante</span>
                      )}
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      IBAN
                    </label>
                    <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                      {company.iban || (
                        <span className="text-red-600 font-medium">⚠ Campo obbligatorio mancante</span>
                      )}
                    </div>
                  </div>
                </div>
                
                {/* Second Row with BIC/SWIFT and Bank City */}
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      {currentLanguage === 'it' ? 'Codice BIC/SWIFT' : 'BIC/SWIFT Code'}
                    </label>
                    <div className="text-sm font-medium text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                      {company.bicSwift || (
                        <span className="text-red-600 font-medium">⚠ Campo obbligatorio mancante</span>
                      )}
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      {currentLanguage === 'it' ? 'Città Banca' : 'Bank City'}
                    </label>
                    <div className="text-sm text-slate-700 px-3 py-2 bg-white border border-slate-200 rounded shadow-sm">
                      {company.bankCity || (
                        <span className="text-red-600 font-medium">⚠ Campo obbligatorio mancante</span>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            )}


            {activeTab === 'assets' && (
              <div className="space-y-8">
                <div className="flex items-center justify-between pb-6 border-b border-slate-200">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-200">
                      <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-2xl font-light text-slate-800">
                        {currentLanguage === 'it' ? 'Gestione Patrimonio Aziendale' : 'Company Assets Management'}
                      </h3>
                      <p className="text-sm text-slate-500">
                        {currentLanguage === 'it' 
                          ? 'Inserisci e gestisci terreni, fabbricati e veicoli con GPS e mappe'
                          : 'Add and manage land, buildings and vehicles with GPS and maps'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* AssetsManagementForm Component */}
                <AssetsManagementForm 
                  companyId={id!}
                  assetsLocked={!!company.assetsLocked}
                  existingAssets={{
                    terreni,
                    fabbricati,
                    veicoli
                  }}
                  onComplete={() => {
                    // Refresh company data when assets are saved
                    queryClient.invalidateQueries({ queryKey: [`/api/companies/${id}`] });
                    queryClient.invalidateQueries({ queryKey: [`/api/companies/${id}/assets`] });
                  }} 
                />
              </div>
            )}

            {activeTab === 'mitigation' && (
              <div className="space-y-8">
                <div className="flex items-center justify-between pb-6 border-b border-slate-200">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center border border-green-200">
                      <Shield className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-light text-slate-800">
                        {currentLanguage === 'it' ? 'Valutazione di Mitigazione' : 'Mitigation Assessment'}
                      </h3>
                      <p className="text-sm text-slate-500">
                        {currentLanguage === 'it' 
                          ? 'Completare le 15 domande di valutazione ambientale' 
                          : 'Complete the 15 environmental assessment questions'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* SimpleMitigation Component */}
                <SimpleMitigation companyId={id!} />
              </div>
            )}

            {activeTab === 'blockchain' && (
              <div className="space-y-8">
                <div className="flex items-center justify-between pb-6 border-b border-slate-200">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center border border-purple-200">
                      <Shield className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-light text-slate-800">
                        {currentLanguage === 'it' ? 'Certificazione Blockchain KYC' : 'KYC Blockchain Certification'}
                      </h3>
                      <p className="text-sm text-slate-500">
                        {currentLanguage === 'it' 
                          ? 'Genera certificato EUFD2025-001 immutabile con verifica Asset' 
                          : 'Generate immutable EUFD2025-001 certificate with Asset verification'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* KYC Certificate Generation */}
                <div className="space-y-6">
                  {/* Prerequisites Check */}
                  <div className="bg-gradient-to-br from-slate-50 to-white border border-slate-200 rounded-xl p-6 shadow-sm">
                    <h4 className="text-lg font-semibold text-slate-800 mb-4">
                      {currentLanguage === 'it' ? 'Verifica Prerequisiti' : 'Prerequisites Check'}
                    </h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex items-center space-x-3">
                        {completionStatus.companyInfo ? <CheckCircle className="w-5 h-5 text-green-500" /> : <div className="w-5 h-5 border-2 border-gray-300 rounded-full"></div>}
                        <span className={completionStatus.companyInfo ? 'text-green-700' : 'text-gray-500'}>
                          {currentLanguage === 'it' ? 'Dati Azienda' : 'Company Data'}
                        </span>
                      </div>
                      <div className="flex items-center space-x-3">
                        {completionStatus.banking ? <CheckCircle className="w-5 h-5 text-green-500" /> : <div className="w-5 h-5 border-2 border-gray-300 rounded-full"></div>}
                        <span className={completionStatus.banking ? 'text-green-700' : 'text-gray-500'}>
                          {currentLanguage === 'it' ? 'Dati Bancari' : 'Banking Data'}
                        </span>
                      </div>
                      <div className="flex items-center space-x-3">
                        {completionStatus.assets ? <CheckCircle className="w-5 h-5 text-green-500" /> : <div className="w-5 h-5 border-2 border-gray-300 rounded-full"></div>}
                        <span className={completionStatus.assets ? 'text-green-700' : 'text-gray-500'}>
                          {currentLanguage === 'it' ? 'Assets Registrati' : 'Registered Assets'} ({terreni.length + fabbricati.length + veicoli.length})
                        </span>
                      </div>
                      <div className="flex items-center space-x-3">
                        {completionStatus.mitigation ? <CheckCircle className="w-5 h-5 text-green-500" /> : <div className="w-5 h-5 border-2 border-gray-300 rounded-full"></div>}
                        <span className={completionStatus.mitigation ? 'text-green-700' : 'text-gray-500'}>
                          {currentLanguage === 'it' ? 'Valutazione Mitigazione' : 'Mitigation Assessment'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Certificate Status */}
                  {company?.status === 'blockchain_certified' ? (
                    <div className="bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200 rounded-xl p-6">
                      <div className="flex items-center space-x-3 mb-4">
                        <CheckCircle className="w-6 h-6 text-emerald-600" />
                        <h4 className="text-lg font-semibold text-emerald-800">
                          {currentLanguage === 'it' ? 'Certificato Blockchain Attivo' : 'Active Blockchain Certificate'}
                        </h4>
                      </div>
                      <p className="text-emerald-700 mb-4">
                        {currentLanguage === 'it' 
                          ? 'Il certificato EUFD2025-001 è stato generato con successo e registrato su blockchain. Gli assets sono ora immutabili.'
                          : 'EUFD2025-001 certificate has been successfully generated and registered on blockchain. Assets are now immutable.'}
                      </p>
                      <div className="flex space-x-3">
                        <Button 
                          onClick={async () => {
                            try {
                              // Fetch certificate from API instead of relying on unifiedCertificate field
                              console.log('🔍 [DEBUG] View Certificate button clicked for company:', id);
                              const response = await fetch(`/api/companies/${id}/certificate/preview`, {
                                method: 'GET',
                                credentials: 'include',
                                headers: {
                                  'Content-Type': 'application/json',
                                }
                              });
                              
                              console.log('🔍 [DEBUG] Certificate API response status:', response.status);
                              
                              if (response.ok) {
                                const certificateData = await response.json();
                                console.log('🔍 [DEBUG] Certificate API response data:', certificateData);
                                
                                setPreviewCertificate(certificateData);
                                setShowPreviewModal(true);
                                toast({
                                  title: currentLanguage === 'it' ? '✅ Certificato Caricato' : '✅ Certificate Loaded',
                                  description: currentLanguage === 'it' 
                                    ? 'Certificato visualizzato con successo'
                                    : 'Certificate displayed successfully'
                                });
                              } else {
                                const errorText = await response.text();
                                console.error('🔍 [DEBUG] Certificate API error:', response.status, errorText);
                                toast({
                                  title: currentLanguage === 'it' ? '❌ Certificato Non Trovato' : '❌ Certificate Not Found',
                                  description: currentLanguage === 'it' 
                                    ? 'Impossibile trovare il certificato. Riprova.' 
                                    : 'Could not find certificate. Please try again.',
                                  variant: 'destructive'
                                });
                              }
                            } catch (error) {
                              console.error('🔍 [DEBUG] Certificate view error:', error);
                              toast({
                                title: currentLanguage === 'it' ? '❌ Errore Visualizzazione' : '❌ View Error',
                                description: currentLanguage === 'it' 
                                  ? 'Impossibile visualizzare certificato. Riprova.'
                                  : 'Failed to display certificate. Please try again.',
                                variant: 'destructive'
                              });
                            }
                          }}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          {currentLanguage === 'it' ? 'Visualizza Certificato' : 'View Certificate'}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Generate Certificate Button */}
                      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6">
                        <h4 className="text-lg font-semibold text-blue-800 mb-2">
                          {currentLanguage === 'it' ? 'Genera Certificato KYC' : 'Generate KYC Certificate'}
                        </h4>
                        <p className="text-blue-700 mb-4">
                          {currentLanguage === 'it' 
                            ? 'Finalizza tutti gli assets e genera il certificato blockchain EUFD2025-001 immutabile.'
                            : 'Finalize all assets and generate the immutable EUFD2025-001 blockchain certificate.'}
                        </p>
                        <div className="flex space-x-3">
                          <Button 
                            disabled={!isReadyForBlockchain}
                            onClick={async () => {
                              try {
                                console.log('🔍 [DEBUG] Preview Certificate button clicked for company:', id);
                                const response = await fetch(`/api/companies/${id}/certificate/preview`, {
                                  method: 'GET',
                                  credentials: 'include',
                                  headers: {
                                    'Content-Type': 'application/json',
                                  }
                                });
                                
                                console.log('🔍 [DEBUG] Preview API response status:', response.status);
                                
                                if (response.ok) {
                                  const previewData = await response.json();
                                  console.log('🔍 [DEBUG] Preview API response data:', previewData);
                                  
                                  // Show preview in modal instead of new tab
                                  setPreviewCertificate(previewData);
                                  setShowPreviewModal(true);
                                  toast({
                                    title: currentLanguage === 'it' ? 'Anteprima Generata' : 'Preview Generated',
                                    description: currentLanguage === 'it' 
                                      ? 'Anteprima certificato visualizzata'
                                      : 'Certificate preview displayed'
                                  });
                                } else {
                                  const errorText = await response.text();
                                  console.error('🔍 [DEBUG] Preview API error:', response.status, errorText);
                                  throw new Error(`API Error: ${response.status} - ${errorText}`);
                                }
                              } catch (error) {
                                console.error('🔍 [DEBUG] Preview error details:', error);
                                toast({
                                  title: currentLanguage === 'it' ? '❌ Errore Anteprima' : '❌ Preview Error',
                                  description: currentLanguage === 'it' 
                                    ? 'Impossibile aprire anteprima. Riprova.'
                                    : 'Failed to open preview. Please try again.',
                                  variant: 'destructive'
                                });
                              }
                            }}
                            variant="outline"
                            className={isReadyForBlockchain 
                              ? "border-blue-500 text-blue-600 hover:bg-blue-50"
                              : "border-gray-300 text-gray-500 cursor-not-allowed"
                            }
                            data-testid="button-preview-certificate"
                          >
                            <Eye className="w-4 h-4 mr-2" />
                            {currentLanguage === 'it' ? 'Anteprima Certificato' : 'Preview Certificate'}
                          </Button>
                          
                          <Button 
                            disabled={!isReadyForBlockchain}
                            onClick={async () => {
                              try {
                                console.log('🔍 [DEBUG] Finalize Certificate button clicked for company:', id);
                                const response = await fetch(`/api/companies/${id}/certificate/finalize`, {
                                  method: 'POST',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' }
                                });
                                
                                console.log('🔍 [DEBUG] Finalize API response status:', response.status);
                                
                                if (response.ok) {
                                  const finalizeData = await response.json();
                                  console.log('🔍 [DEBUG] Finalize API response data:', finalizeData);
                                  
                                  toast({
                                    title: currentLanguage === 'it' ? '🎉 Certificato Finalizzato!' : '🎉 Certificate Finalized!',
                                    description: currentLanguage === 'it' 
                                      ? 'Certificato KYC completato! Progetti ora disponibili per la creazione.'
                                      : 'KYC certificate completed! Projects now available for creation.',
                                    duration: 5000
                                  });
                                  
                                  // COMPREHENSIVE Cache invalidation to trigger all UI updates
                                  await queryClient.invalidateQueries({ queryKey: [`/api/companies/${id}`] });
                                  await queryClient.invalidateQueries({ queryKey: [`/api/companies/${id}/assets`] });
                                  await queryClient.invalidateQueries({ queryKey: [`/api/companies/${id}/setup-progress`] });
                                  await queryClient.invalidateQueries({ queryKey: [`/api/my-companies-all`] });
                                  
                                  // ✅ React Query cache invalidation handles UI updates - no page reload needed!
                                } else {
                                  const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
                                  console.error('🔍 [DEBUG] Finalize API error:', response.status, errorData);
                                  
                                  // If company is already blockchain certified (409), refresh UI to show correct state
                                  if (response.status === 409 && errorData.error === 'Certificate already finalized') {
                                    toast({
                                      title: currentLanguage === 'it' ? '✅ Già Certificato!' : '✅ Already Certified!',
                                      description: currentLanguage === 'it' 
                                        ? 'Certificato KYC già completato. Progetti disponibili per la creazione.'
                                        : 'KYC certificate already completed. Projects available for creation.',
                                      duration: 3000
                                    });
                                    
                                    // FORCE UI update for already-certified company
                                    await queryClient.invalidateQueries({ queryKey: [`/api/companies/${id}`] });
                                    await queryClient.invalidateQueries({ queryKey: [`/api/companies/${id}/assets`] });
                                    await queryClient.invalidateQueries({ queryKey: [`/api/companies/${id}/setup-progress`] });
                                    await queryClient.invalidateQueries({ queryKey: [`/api/my-companies-all`] });
                                    
                                    // Force page refresh to ensure UI reflects blockchain_certified state
                                    setTimeout(() => {
                                      window.location.reload();
                                    }, 1500);
                                  } else {
                                    toast({
                                      title: currentLanguage === 'it' ? '❌ Errore Finalizzazione' : '❌ Finalization Error',
                                      description: errorData.message || errorData.error || 'Failed to finalize certificate',
                                      variant: 'destructive'
                                    });
                                  }
                                }
                              } catch (error) {
                                console.error('🔍 [DEBUG] Finalize error details:', error);
                                toast({
                                  title: currentLanguage === 'it' ? '❌ Errore di Rete' : '❌ Network Error',
                                  description: currentLanguage === 'it' 
                                    ? 'Impossibile finalizzare il certificato. Riprova.'
                                    : 'Failed to finalize certificate. Please try again.',
                                  variant: 'destructive'
                                });
                              }
                            }}
                            className={isReadyForBlockchain 
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                              : "bg-gray-300 text-gray-500 cursor-not-allowed"
                            }
                            data-testid="button-finalize-certificate"
                          >
                            <Shield className="w-4 h-4 mr-2" />
                            {currentLanguage === 'it' ? 'Finalizza per KYC' : 'Finalize for KYC'}
                          </Button>
                        </div>
                        {!isReadyForBlockchain && (
                          <p className="text-sm text-gray-600 mt-2">
                            {currentLanguage === 'it' 
                              ? 'Completa tutti i prerequisiti per abilitare la generazione del certificato.'
                              : 'Complete all prerequisites to enable certificate generation.'}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            
          </div>
        </div>
      </div>

      {/* Certificate Preview Modal */}
      <Dialog open={showPreviewModal} onOpenChange={setShowPreviewModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              {currentLanguage === 'it' ? 'Certificato KYC & Asset' : 'KYC & Asset Certificate'}
            </DialogTitle>
          </DialogHeader>
          {previewCertificate && (
            <div className="mt-4">
              <CleanCertificateView certificate={previewCertificate} currentLanguage={currentLanguage} />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Legal Representative Change Risk Warning Dialog */}
      <Dialog open={showRepresentativeChangeDialog} onOpenChange={setShowRepresentativeChangeDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-red-600 flex items-center">
              <Shield className="w-6 h-6 mr-2" />
              {currentLanguage === 'it' ? 'ATTENZIONE: Cambio Rappresentante Legale' : 'WARNING: Legal Representative Change'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            {/* Risk Warning Section */}
            <div className="bg-red-50 border-l-4 border-red-400 p-4">
              <div className="flex items-start">
                <svg className="w-5 h-5 text-red-400 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <div className="ml-3">
                  <h3 className="text-sm font-semibold text-red-800">
                    {currentLanguage === 'it' ? 'Rischi Importanti' : 'Important Risks'}
                  </h3>
                  <div className="mt-2 text-sm text-red-700 space-y-2">
                    <p>
                      {currentLanguage === 'it' 
                        ? '• Il vecchio rappresentante PERDERÀ tutti gli accessi e autorizzazioni sulla piattaforma'
                        : '• The old representative will LOSE all access and authorizations on the platform'}
                    </p>
                    <p>
                      {currentLanguage === 'it'
                        ? '• Il vecchio rappresentante NON potrà più firmare nuovi contratti o documenti'
                        : '• The old representative will NO LONGER be able to sign new contracts or documents'}
                    </p>
                    <p>
                      {currentLanguage === 'it'
                        ? '• I contratti esistenti firmati precedentemente RIMANGONO VALIDI (firmati quando autorizzato)'
                        : '• Existing previously signed contracts REMAIN VALID (signed when authorized)'}
                    </p>
                    <p>
                      {currentLanguage === 'it'
                        ? '• Il nuovo rappresentante dovrà configurare 2FA e ottenere nuova firma digitale'
                        : '• The new representative must set up 2FA and obtain a new digital signature'}
                    </p>
                    <p>
                      {currentLanguage === 'it'
                        ? '• La continuità EUFD2025-001 deve essere verificata con la transizione'
                        : '• EUFD2025-001 continuity must be verified with the transition'}
                    </p>
                    <p>
                      {currentLanguage === 'it'
                        ? '• Processo irreversibile una volta completato'
                        : '• Irreversible process once completed'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Document Upload & Authorization Section */}
            <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
              <h4 className="text-sm font-semibold text-blue-800 mb-3 flex items-center">
                <FileText className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'Documentazione Richiesta' : 'Required Documentation'}
              </h4>
              
              <div className="space-y-3 text-sm text-blue-700">
                <p>
                  {currentLanguage === 'it'
                    ? '• Documento di autorizzazione firmato dal dirigente aziendale competente'
                    : '• Authorization document signed by the competent company executive'}
                </p>
                <p>
                  {currentLanguage === 'it'
                    ? '• Procura notarile o delibera del consiglio di amministrazione'
                    : '• Notarized power of attorney or board of directors resolution'}
                </p>
                <p>
                  {currentLanguage === 'it'
                    ? '• Documento di identità del nuovo rappresentante legale'
                    : '• Identity document of the new legal representative'}
                </p>
              </div>

              <div className="mt-3 p-3 bg-white border border-blue-200 rounded">
                <p className="text-xs text-blue-600 font-medium mb-2">
                  {currentLanguage === 'it' ? 'Carica Documentazione:' : 'Upload Documentation:'}
                </p>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  multiple
                  className="text-xs text-gray-600 file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:text-xs file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  data-testid="input-authorization-documents"
                />
              </div>
            </div>

            {/* Admin Approval Requirement */}
            <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg">
              <div className="flex items-start space-x-2">
                <Shield className="w-4 h-4 text-amber-600 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-amber-800">
                    {currentLanguage === 'it' ? 'Approvazione Amministratore' : 'Administrator Approval'}
                  </h4>
                  <p className="text-xs text-amber-700 mt-1">
                    {currentLanguage === 'it'
                      ? 'La modifica deve essere approvata da un amministratore Fagri Digital prima di essere finalizzata.'
                      : 'The change must be approved by a Fagri Digital administrator before being finalized.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Confirmation Section */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h4 className="text-sm font-semibold text-gray-800 mb-2">
                {currentLanguage === 'it' ? 'Conferma Consapevolezza' : 'Confirm Understanding'}
              </h4>
              <p className="text-sm text-gray-600 mb-4">
                {currentLanguage === 'it'
                  ? 'Comprendi tutti i rischi, hai caricato la documentazione e accetti che un amministratore debba approvare?'
                  : 'Do you understand all risks, have uploaded documentation and accept that an administrator must approve?'}
              </p>
              
              <div className="flex space-x-3">
                <Button
                  variant="outline"
                  onClick={() => setShowRepresentativeChangeDialog(false)}
                  className="flex-1"
                  data-testid="button-cancel-change"
                >
                  {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                </Button>
                
                <Button
                  onClick={() => {
                    setShowRepresentativeChangeDialog(false);
                    console.log('🔄 User confirmed representative change with documentation for company:', id);
                    toast({
                      title: currentLanguage === 'it' ? '📄 Richiesta Inviata' : '📄 Request Submitted',
                      description: currentLanguage === 'it' 
                        ? 'Cambio rappresentante inviato per approvazione admin'
                        : 'Representative change submitted for admin approval',
                      variant: 'default'
                    });
                    // TODO: Send request to admin for approval with uploaded documents
                  }}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                  data-testid="button-submit-request"
                >
                  {currentLanguage === 'it' ? 'Invia Richiesta' : 'Submit Request'}
                </Button>
              </div>
            </div>

            {/* Legal Note */}
            <div className="text-xs text-gray-500 bg-gray-100 p-3 rounded">
              <p className="mb-2">
                {currentLanguage === 'it'
                  ? 'Nota legale: Questo cambiamento deve essere autorizzato da un dirigente con adeguata autorità aziendale e può richiedere documentazione aggiuntiva.'
                  : 'Legal note: This change must be authorized by an executive with adequate corporate authority and may require additional documentation.'}
              </p>
              <p className="font-medium text-green-700">
                {currentLanguage === 'it'
                  ? '✓ Conformità: I contratti esistenti mantengono la loro validità legale secondo il diritto contrattuale.'
                  : '✓ Compliance: Existing contracts maintain their legal validity under contract law.'}
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}