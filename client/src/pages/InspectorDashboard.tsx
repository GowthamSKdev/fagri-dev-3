import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Zap, Plus, FolderOpen, ArrowRightLeft, Leaf, Building, Folder, CheckCircle, AlertCircle, Users, UserCog, ExternalLink, Search, ArrowUpDown, Award, User } from "lucide-react";
import { useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { useState, useMemo } from "react";
import { formatProvinceRegion } from "@shared/mappings/provinceToRegion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";

const landscapeImage = "/mountain-lake-hero.jpg";

interface Manager {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

interface Inspector {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  profileImageUrl?: string | null;
}

type StatFilter = 'all' | 'carbon_farming' | 'renewable_energy' | 'assigned' | 'unassigned';

export default function InspectorDashboard() {
  const { t, currentLanguage } = useLanguage();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<'oldest' | 'newest'>('oldest'); // Default: oldest first (FIFO)
  const [activeStatFilter, setActiveStatFilter] = useState<StatFilter>('all');
  
  // Assignment dialog state
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [selectedInspector, setSelectedInspector] = useState<string>("");
  const [inspectorSearchTerm, setInspectorSearchTerm] = useState<string>("");

  // Determine user's certification role
  const userRole = (user as any)?.role || '';
  const isDirector = userRole === 'certification_director';
  const isManager = userRole === 'certification_manager';
  const isInspector = userRole === 'certification_inspector';
  const useRegionalView = isManager || isInspector;

  // Toggle filter - click same filter clears it
  const toggleFilter = (filter: StatFilter) => {
    setActiveStatFilter(prev => prev === filter ? 'all' : filter);
  };

  // Fetch regional context for managers/inspectors
  const { data: regionalContext, isLoading: regionalLoading } = useQuery<{
    userRole: string;
    regions: string[];
    teamManager: { id: string; firstName: string; lastName: string; email: string } | null;
    teamInspectors: { id: string; firstName: string; lastName: string; email: string }[];
    projects: any[];
    stats: { totalProjects: number; renewableEnergy: number; carbonFarming: number; assignedProjects: number; unassignedProjects: number };
    canAssign: boolean;
    noRegionsAssigned?: boolean;
  }>({
    queryKey: ['/api/certification/my-regional-context'],
    enabled: !!user && useRegionalView,
  });

  // Fetch real managers count from API (Director only)
  const { data: managers = [] } = useQuery<Manager[]>({
    queryKey: ['/api/certification/managers'],
    enabled: !!user && isDirector,
  });

  // Fetch real inspectors count from API (Director only)
  const { data: allInspectors = [] } = useQuery<Inspector[]>({
    queryKey: ['/api/certification/inspectors'],
    enabled: !!user && isDirector,
  });

  // For assignment dialog: Directors see all inspectors, Managers see only their team
  const inspectorsForAssignment: Inspector[] = useMemo(() => {
    if (isDirector) {
      return allInspectors;
    }
    if (isManager && regionalContext?.teamInspectors) {
      return regionalContext.teamInspectors.map(i => ({
        id: i.id,
        email: i.email,
        firstName: i.firstName,
        lastName: i.lastName,
        profileImageUrl: null // Team inspectors don't include profile URL in regional context
      }));
    }
    return [];
  }, [isDirector, isManager, allInspectors, regionalContext?.teamInspectors]);

  // Fetch certification stats (Director only)
  const { data: certStats } = useQuery<{
    managers: number;
    inspectors: number;
    assignedProjects: number;
    unassignedProjects: number;
    totalPaidProjects: number;
    certifiedCarbonFarming: number;
    certifiedRenewableEnergy: number;
    totalCO2Credits: number;
  }>({
    queryKey: ['/api/certification/stats'],
    enabled: !!user && isDirector,
  });

  // Fetch paid projects ready for certification (Director only)
  const { data: projectsData, isLoading: projectsLoading } = useQuery({
    queryKey: ['/api/projects/paid-for-certification'],
    enabled: !!user && isDirector,
  });

  // Assignment mutation
  const assignMutation = useMutation({
    mutationFn: async ({ projectId, inspectorId, projectType }: { projectId: string; inspectorId: string; projectType: string }) => {
      return await apiRequest('POST', `/api/certification/projects/${projectId}/assign`, {
        inspectorId,
        projectType
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/paid-for-certification'] });
      queryClient.invalidateQueries({ queryKey: ['/api/certification/my-regional-context'] });
      queryClient.invalidateQueries({ queryKey: ['/api/certification/stats'] });
      toast({
        title: currentLanguage === 'it' ? "Ispettore assegnato" : "Inspector assigned",
        description: currentLanguage === 'it' ? "L'ispettore è stato assegnato al progetto" : "Inspector has been assigned to the project"
      });
      setAssignDialogOpen(false);
      setSelectedProject(null);
      setSelectedInspector("");
      setInspectorSearchTerm("");
    },
    onError: () => {
      toast({
        title: currentLanguage === 'it' ? "Errore" : "Error",
        description: currentLanguage === 'it' ? "Impossibile assegnare l'ispettore" : "Failed to assign inspector",
        variant: "destructive"
      });
    }
  });

  const openAssignDialog = (project: any) => {
    setSelectedProject(project);
    setSelectedInspector("");
    setInspectorSearchTerm("");
    setAssignDialogOpen(true);
  };

  const handleAssign = () => {
    if (!selectedProject || !selectedInspector) return;
    assignMutation.mutate({
      projectId: selectedProject.id,
      inspectorId: selectedInspector,
      projectType: selectedProject.projectType
    });
  };

  // Use regional data for managers/inspectors, global data for directors
  const allProjects = useRegionalView 
    ? (regionalContext?.projects || [])
    : ((projectsData as any)?.projects || []);
  const stats = useRegionalView 
    ? (regionalContext?.stats || { totalProjects: 0, renewableEnergy: 0, carbonFarming: 0, assignedProjects: 0, unassignedProjects: 0 })
    : ((projectsData as any)?.stats || { total: 0, renewableEnergy: 0, carbonFarming: 0 });
  
  // Can this user assign projects?
  const canAssign = useRegionalView ? (regionalContext?.canAssign || false) : isDirector;
  
  // Get user's regions for display
  const userRegions = regionalContext?.regions || [];
  const regionDisplay = userRegions.length > 0 ? userRegions.join(', ') : 'N/A';

  // Intelligent search filtering and sorting
  const projects = useMemo(() => {
    // First apply stat filter (from clicking on cards)
    let filtered = allProjects.filter((project: any) => {
      switch (activeStatFilter) {
        case 'carbon_farming':
          return project.projectType === 'carbon_farming';
        case 'renewable_energy':
          return project.projectType === 'renewable_energy';
        case 'assigned':
          return project.assignedInspector != null;
        case 'unassigned':
          return project.assignedInspector == null;
        default:
          return true;
      }
    });

    // Then filter by search query
    filtered = filtered.filter((project: any) => {
      if (!searchQuery.trim()) return true;
      
      const query = searchQuery.toLowerCase().trim();
      
      // Add project type badges to search (RE/CF)
      const projectTypeBadge = project.projectType === 'renewable_energy' ? 'RE' : 'CF';
      
      const searchFields = [
        project.projectId,
        project.displayName,
        project.projectName,
        project.companyName,
        project.siteRegion,
        project.projectRegion,
        project.plantType,
        project.cultivationType,
        projectTypeBadge, // Add badge value for exact RE/CF search
      ].filter(Boolean); // Remove null/undefined values
      
      return searchFields.some(field => 
        String(field).toLowerCase().includes(query)
      );
    });

    // Then sort by payment date
    return filtered.sort((a: any, b: any) => {
      const dateA = a.paymentConfirmedAt ? new Date(a.paymentConfirmedAt).getTime() : 0;
      const dateB = b.paymentConfirmedAt ? new Date(b.paymentConfirmedAt).getTime() : 0;
      return sortOrder === 'oldest' ? dateA - dateB : dateB - dateA;
    });
  }, [allProjects, searchQuery, sortOrder, activeStatFilter]);

  // Get display name from user
  const getDisplayName = (): string => {
    if ((user as any)?.firstName && (user as any)?.lastName) {
      return `${(user as any).firstName} ${(user as any).lastName}`;
    }
    if ((user as any)?.email) {
      const emailPart = (user as any).email.split('@')[0];
      if (emailPart.includes('.')) {
        const [first, last] = emailPart.split('.');
        return `${first.charAt(0).toUpperCase() + first.slice(1)} ${last.charAt(0).toUpperCase() + last.slice(1)}`;
      }
      return emailPart.charAt(0).toUpperCase() + emailPart.slice(1);
    }
    return 'Director';
  };

  const handleProjectClick = (project: any) => {
    // Determine return path based on user role
    const fromParam = (user as any)?.role === 'certification_inspector' 
      ? 'inspector-dashboard' 
      : 'director-dashboard';
    
    if (project.projectType === 'renewable_energy') {
      setLocation(`/renewable-energy-projects/${project.id}?from=${fromParam}`);
    } else {
      setLocation(`/carbon-farming-projects/${project.id}?from=${fromParam}`);
    }
  };

  if (!user) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-screen">
          <p className="text-slate-500">{t('accessDenied')}</p>
        </div>
      </Layout>
    );
  }

  // Check if user has no regions assigned (managers/inspectors)
  const noRegionsAssigned = useRegionalView && regionalContext?.noRegionsAssigned === true;

  return (
    <Layout>
      <div className="space-y-6 pb-8">
        {/* No Regions Warning Banner */}
        {noRegionsAssigned && (
          <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg p-4" data-testid="banner-no-regions">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-medium text-amber-800 dark:text-amber-200">
                  {currentLanguage === 'it' 
                    ? 'Nessuna regione assegnata' 
                    : 'No regions assigned'}
                </p>
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  {currentLanguage === 'it' 
                    ? 'Contatta il tuo Direttore per essere assegnato a una o più regioni.' 
                    : 'Contact your Director to be assigned to one or more regions.'}
                </p>
              </div>
            </div>
          </div>
        )}
        {/* Hero Header with Background Image */}
        <div className="relative h-64 overflow-hidden rounded-lg">
          <img 
            src={landscapeImage} 
            alt="Professional landscape" 
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-black/20 to-black/40"></div>
          
          {/* Hero Content */}
          <div className="absolute inset-0 flex flex-col justify-between px-8 py-6">
            {/* Top Header */}
            <div className="flex items-center justify-between text-white">
              <div className="flex items-center">
                <button 
                  onClick={() => setLocation('/')}
                  className="mr-4 p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
                  data-testid="button-back"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <div>
                  <h1 className="text-2xl font-bold" data-testid="text-welcome">
                    {currentLanguage === 'it' ? 'Bentornato' : 'Welcome back'}, {getDisplayName()}
                  </h1>
                  <p className="text-white/80 text-sm">
                    {isDirector 
                      ? (currentLanguage === 'it' ? 'Direttore Certificazione' : 'Certification Director')
                      : isManager 
                        ? (currentLanguage === 'it' ? 'Manager Regionale' : 'Regional Manager')
                        : (currentLanguage === 'it' ? 'Ispettore' : 'Inspector')
                    }
                    {useRegionalView && userRegions.length > 0 && ` - ${regionDisplay}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Badge className="bg-white/20 text-white border-white/30">
                  {isDirector 
                    ? (currentLanguage === 'it' ? 'Master Control' : 'Master Control')
                    : (currentLanguage === 'it' ? 'Controllo Regionale' : 'Regional Control')
                  }
                </Badge>
              </div>
            </div>

            {/* Bottom KPI Cards - Regional Stats for Manager/Inspector, Global for Director */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Carbon Farming Projects */}
              <div 
                className="bg-white/15 backdrop-blur-md rounded-xl border border-white/20 p-4 hover:bg-white/20 transition-all duration-300"
                data-testid="kpi-carbon-farming"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-emerald-500/30 rounded-lg flex items-center justify-center">
                      <Leaf className="w-5 h-5 text-emerald-300" />
                    </div>
                    <div>
                      <p className="text-white font-semibold">Carbon Farming</p>
                      <p className="text-white/70 text-xs">
                        {useRegionalView 
                          ? (currentLanguage === 'it' ? 'Progetti Regionali' : 'Regional Projects')
                          : (currentLanguage === 'it' ? 'Progetti Certificati' : 'Certified Projects')
                        }
                      </p>
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-white">
                    {useRegionalView 
                      ? (regionalLoading ? '...' : (stats.carbonFarming ?? 0))
                      : (certStats?.certifiedCarbonFarming ?? 0)
                    }
                  </div>
                </div>
              </div>

              {/* Renewable Energy Projects */}
              <div 
                className="bg-white/15 backdrop-blur-md rounded-xl border border-white/20 p-4 hover:bg-white/20 transition-all duration-300"
                data-testid="kpi-renewable-energy"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-blue-500/30 rounded-lg flex items-center justify-center">
                      <Zap className="w-5 h-5 text-blue-300" />
                    </div>
                    <div>
                      <p className="text-white font-semibold">{currentLanguage === 'it' ? 'Energia Rinnovabile' : 'Renewable Energy'}</p>
                      <p className="text-white/70 text-xs">
                        {useRegionalView 
                          ? (currentLanguage === 'it' ? 'Progetti Regionali' : 'Regional Projects')
                          : (currentLanguage === 'it' ? 'Progetti Certificati' : 'Certified Projects')
                        }
                      </p>
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-white">
                    {useRegionalView 
                      ? (regionalLoading ? '...' : (stats.renewableEnergy ?? 0))
                      : (certStats?.certifiedRenewableEnergy ?? 0)
                    }
                  </div>
                </div>
              </div>

              {/* Team Size / CO2 Credits */}
              <div 
                className="bg-white/15 backdrop-blur-md rounded-xl border border-white/20 p-4 hover:bg-white/20 transition-all duration-300"
                data-testid="kpi-team-credits"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-amber-500/30 rounded-lg flex items-center justify-center">
                      {useRegionalView ? <Users className="w-5 h-5 text-amber-300" /> : <Award className="w-5 h-5 text-amber-300" />}
                    </div>
                    <div>
                      <p className="text-white font-semibold">
                        {useRegionalView 
                          ? (currentLanguage === 'it' ? 'Team Ispettori' : 'Inspector Team')
                          : (currentLanguage === 'it' ? 'Crediti CO₂' : 'CO₂ Credits')
                        }
                      </p>
                      <p className="text-white/70 text-xs">
                        {useRegionalView 
                          ? (currentLanguage === 'it' ? 'Membri Attivi' : 'Active Members')
                          : (currentLanguage === 'it' ? 'Totale Confermati' : 'Total Confirmed')
                        }
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-white">
                      {useRegionalView 
                        ? (regionalLoading ? '...' : (regionalContext?.teamInspectors?.length ?? 0))
                        : Number(certStats?.totalCO2Credits ?? 0).toLocaleString()
                      }
                    </div>
                    {!useRegionalView && <div className="text-xs text-white/60">tCO₂</div>}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Platform Statistics - Banking Style */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
            {useRegionalView 
              ? (currentLanguage === 'it' ? `Panoramica Regionale${userRegions.length > 0 ? ` - ${regionDisplay}` : ''}` : `Regional Overview${userRegions.length > 0 ? ` - ${regionDisplay}` : ''}`)
              : (currentLanguage === 'it' ? 'Panoramica Piattaforma' : 'Platform Overview')
            }
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {/* Total Projects */}
            <Card 
              className={`border-slate-200 dark:border-slate-700 bg-gradient-to-br from-blue-50 to-slate-50 dark:from-blue-950 dark:to-slate-900 hover:shadow-lg transition-all duration-300 group cursor-pointer ${activeStatFilter === 'all' ? 'ring-2 ring-blue-500 shadow-lg' : ''}`}
              onClick={() => setActiveStatFilter('all')}
              data-testid="filter-all"
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Folder className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-1">
                  {(useRegionalView ? regionalLoading : projectsLoading) 
                    ? '...' 
                    : (useRegionalView ? stats.totalProjects : stats.total) ?? 0
                  }
                </div>
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {currentLanguage === 'it' ? 'Totale Progetti' : 'Total Projects'}
                </div>
              </CardContent>
            </Card>

            {/* Carbon Farming */}
            <Card 
              className={`border-emerald-200 dark:border-emerald-700 bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950 dark:to-green-900 hover:shadow-lg transition-all duration-300 group cursor-pointer ${activeStatFilter === 'carbon_farming' ? 'ring-2 ring-emerald-500 shadow-lg' : ''}`}
              onClick={() => toggleFilter('carbon_farming')}
              data-testid="filter-carbon-farming"
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Leaf className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  {activeStatFilter === 'carbon_farming' && (
                    <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 text-xs">
                      {currentLanguage === 'it' ? 'Attivo' : 'Active'}
                    </Badge>
                  )}
                </div>
                <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                  {(useRegionalView ? regionalLoading : projectsLoading) ? '...' : (stats.carbonFarming ?? 0)}
                </div>
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Carbon Farming
                </div>
              </CardContent>
            </Card>

            {/* Renewable Energy */}
            <Card 
              className={`border-orange-200 dark:border-orange-700 bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-950 dark:to-amber-900 hover:shadow-lg transition-all duration-300 group cursor-pointer ${activeStatFilter === 'renewable_energy' ? 'ring-2 ring-orange-500 shadow-lg' : ''}`}
              onClick={() => toggleFilter('renewable_energy')}
              data-testid="filter-renewable-energy"
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Building className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                  </div>
                  {activeStatFilter === 'renewable_energy' && (
                    <Badge variant="secondary" className="bg-orange-100 text-orange-700 text-xs">
                      {currentLanguage === 'it' ? 'Attivo' : 'Active'}
                    </Badge>
                  )}
                </div>
                <div className="text-3xl font-bold text-orange-600 dark:text-orange-400 mb-1">
                  {(useRegionalView ? regionalLoading : projectsLoading) ? '...' : (stats.renewableEnergy ?? 0)}
                </div>
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Renewable Energy
                </div>
              </CardContent>
            </Card>

            {/* Assigned */}
            <Card 
              className={`border-blue-200 dark:border-blue-700 bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-950 dark:to-cyan-900 hover:shadow-lg transition-all duration-300 group cursor-pointer ${activeStatFilter === 'assigned' ? 'ring-2 ring-blue-500 shadow-lg' : ''}`}
              onClick={() => toggleFilter('assigned')}
              data-testid="filter-assigned"
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                    <CheckCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  {activeStatFilter === 'assigned' && (
                    <Badge variant="secondary" className="bg-blue-100 text-blue-700 text-xs">
                      {currentLanguage === 'it' ? 'Attivo' : 'Active'}
                    </Badge>
                  )}
                </div>
                <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-1">
                  {useRegionalView 
                    ? (regionalLoading ? '...' : (stats.assignedProjects ?? 0))
                    : (certStats?.assignedProjects ?? '...')
                  }
                </div>
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {currentLanguage === 'it' ? 'Assegnati' : 'Assigned'}
                </div>
              </CardContent>
            </Card>

            {/* Unassigned */}
            <Card 
              className={`border-amber-200 dark:border-amber-700 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-950 dark:to-yellow-900 hover:shadow-lg transition-all duration-300 group cursor-pointer ${activeStatFilter === 'unassigned' ? 'ring-2 ring-amber-500 shadow-lg' : ''}`}
              onClick={() => toggleFilter('unassigned')}
              data-testid="filter-unassigned"
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  {activeStatFilter === 'unassigned' && (
                    <Badge variant="secondary" className="bg-amber-100 text-amber-700 text-xs">
                      {currentLanguage === 'it' ? 'Attivo' : 'Active'}
                    </Badge>
                  )}
                </div>
                <div className="text-3xl font-bold text-amber-600 dark:text-amber-400 mb-1">
                  {useRegionalView 
                    ? (regionalLoading ? '...' : (stats.unassignedProjects ?? 0))
                    : (certStats?.unassignedProjects ?? '...')
                  }
                </div>
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {currentLanguage === 'it' ? 'Non Assegnati' : 'Unassigned'}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Projects Table */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                {currentLanguage === 'it' ? 'Progetti Pronti per Certificazione' : 'Projects Ready for Certification'}
              </h3>
              {activeStatFilter !== 'all' && (
                <button
                  onClick={() => setActiveStatFilter('all')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  data-testid="button-clear-filter"
                >
                  <span>
                    {activeStatFilter === 'carbon_farming' && 'Carbon Farming'}
                    {activeStatFilter === 'renewable_energy' && 'Renewable Energy'}
                    {activeStatFilter === 'assigned' && (currentLanguage === 'it' ? 'Assegnati' : 'Assigned')}
                    {activeStatFilter === 'unassigned' && (currentLanguage === 'it' ? 'Non Assegnati' : 'Unassigned')}
                  </span>
                  <span className="text-slate-400">×</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-initial sm:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  type="text"
                  placeholder={currentLanguage === 'it' ? 'Cerca progetto, azienda, regione...' : 'Search project, company, region...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                  data-testid="input-search-projects"
                />
              </div>
              <button
                onClick={() => setSortOrder(sortOrder === 'oldest' ? 'newest' : 'oldest')}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                data-testid="button-toggle-sort"
              >
                <ArrowUpDown className="w-4 h-4" />
                {sortOrder === 'oldest' 
                  ? (currentLanguage === 'it' ? 'Più vecchi' : 'Oldest') 
                  : (currentLanguage === 'it' ? 'Più recenti' : 'Newest')
                }
              </button>
              <Badge variant="outline" className="text-sm whitespace-nowrap">
                {projectsLoading ? '...' : `${projects.length} ${currentLanguage === 'it' ? 'progetti' : 'projects'}`}
              </Badge>
            </div>
          </div>

          {projectsLoading ? (
            <Card>
              <CardContent className="p-8 text-center text-slate-500">
                {currentLanguage === 'it' ? 'Caricamento progetti...' : 'Loading projects...'}
              </CardContent>
            </Card>
          ) : projects.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-slate-500">
                <div className="flex flex-col items-center gap-2">
                  <Search className="w-12 h-12 text-slate-300 dark:text-slate-600" />
                  <p className="font-medium">
                    {currentLanguage === 'it' 
                      ? 'Nessun progetto trovato' 
                      : 'No projects found'}
                  </p>
                  {(searchQuery || activeStatFilter !== 'all') && (
                    <p className="text-sm text-slate-400">
                      {searchQuery && (currentLanguage === 'it' 
                        ? `Nessun risultato per "${searchQuery}"` 
                        : `No results for "${searchQuery}"`)}
                      {activeStatFilter !== 'all' && !searchQuery && (currentLanguage === 'it'
                        ? 'Nessun progetto corrisponde al filtro selezionato'
                        : 'No projects match the selected filter')}
                    </p>
                  )}
                  <div className="flex gap-2 mt-2">
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                      >
                        {currentLanguage === 'it' ? 'Cancella ricerca' : 'Clear search'}
                      </button>
                    )}
                    {activeStatFilter !== 'all' && (
                      <button
                        onClick={() => setActiveStatFilter('all')}
                        className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                      >
                        {currentLanguage === 'it' ? 'Rimuovi filtro' : 'Remove filter'}
                      </button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{currentLanguage === 'it' ? 'ID Progetto' : 'Project ID'}</TableHead>
                    <TableHead>{currentLanguage === 'it' ? 'Nome' : 'Name'}</TableHead>
                    <TableHead>{currentLanguage === 'it' ? 'Azienda' : 'Company'}</TableHead>
                    <TableHead>{currentLanguage === 'it' ? 'Tipo' : 'Type'}</TableHead>
                    <TableHead>{currentLanguage === 'it' ? 'Regione / Team' : 'Region / Team'}</TableHead>
                    <TableHead>{currentLanguage === 'it' ? 'Ricevuto' : 'Received'}</TableHead>
                    <TableHead>{currentLanguage === 'it' ? 'Ispettore' : 'Inspector'}</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {projects.map((project: any) => (
                    <TableRow 
                      key={project.id}
                      data-testid={`row-project-${project.id}`}
                    >
                      <TableCell className="font-mono text-sm">
                        {project.projectId}
                      </TableCell>
                      <TableCell className="font-medium">
                        {project.displayName}
                      </TableCell>
                      <TableCell className="text-sm text-slate-600 dark:text-slate-400">
                        {project.companyName || 'N/A'}
                      </TableCell>
                      <TableCell>
                        {project.projectType === 'renewable_energy' ? (
                          <Badge className="bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300 border-orange-300">
                            <Building className="w-3 h-3 mr-1" />
                            RE
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300 border-emerald-300">
                            <Leaf className="w-3 h-3 mr-1" />
                            CF
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        <div className="flex flex-col gap-1">
                          <span className="text-slate-700 dark:text-slate-300">
                            {(() => {
                              // RE projects: use siteProvince if available
                              if (project.siteProvince) {
                                return formatProvinceRegion(project.siteProvince);
                              }
                              // CF projects: check projectProvince or projectRegion
                              const province = project.projectProvince || project.projectRegion;
                              if (province && province.length === 2) {
                                return formatProvinceRegion(province);
                              }
                              // Try to extract province from projectLocation (format: "City, AV, Campania")
                              if (project.projectLocation) {
                                const parts = project.projectLocation.split(',').map((p: string) => p.trim());
                                if (parts.length >= 2) {
                                  const provinceCode = parts[1];
                                  if (provinceCode && provinceCode.length === 2) {
                                    return formatProvinceRegion(provinceCode);
                                  }
                                }
                              }
                              return province || 'N/A';
                            })()}
                          </span>
                          {project.regionalManager ? (
                            <button
                              onClick={() => {
                                window.history.pushState({}, '', `/director/managers/${project.regionalManager.managerId}`);
                                window.dispatchEvent(new PopStateEvent('popstate'));
                              }}
                              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer text-left"
                              data-testid={`link-manager-${project.regionalManager.managerId}`}
                            >
                              {project.regionalManager.managerName}
                            </button>
                          ) : (
                            <span className="text-xs text-amber-600 dark:text-amber-400">
                              {currentLanguage === 'it' ? 'Nessun Manager' : 'No Manager'}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            {project.paymentConfirmedAt 
                              ? format(new Date(project.paymentConfirmedAt), 'dd/MM/yyyy')
                              : 'N/A'
                            }
                          </span>
                          {project.paymentConfirmedAt && (
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {format(new Date(project.paymentConfirmedAt), 'HH:mm')}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {project.assignedInspector ? (
                          <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                            {project.assignedInspector.inspectorName || 
                              (regionalContext?.teamInspectors?.find((i: any) => i.id === project.assignedInspector.inspectorId)
                                ? `${regionalContext.teamInspectors.find((i: any) => i.id === project.assignedInspector.inspectorId)?.firstName} ${regionalContext.teamInspectors.find((i: any) => i.id === project.assignedInspector.inspectorId)?.lastName}`
                                : 'Assegnato'
                              )
                            }
                          </span>
                        ) : canAssign ? (
                          <button
                            onClick={() => openAssignDialog(project)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-blue-600 bg-white border border-blue-300 hover:bg-blue-50 dark:bg-slate-800 dark:border-blue-600 dark:text-blue-400 dark:hover:bg-slate-700 rounded-md transition-colors"
                            data-testid={`button-assign-project-${project.id}`}
                          >
                            <Users className="w-4 h-4" />
                            {currentLanguage === 'it' ? 'Assegna' : 'Assign'}
                          </button>
                        ) : (
                          <span className="text-xs text-amber-600 dark:text-amber-400">
                            {currentLanguage === 'it' ? 'Non assegnato' : 'Unassigned'}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <button
                          onClick={() => handleProjectClick(project)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                          data-testid={`button-view-project-${project.id}`}
                        >
                          {currentLanguage === 'it' ? 'View' : 'View'}
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>
      </div>

      {/* Assignment Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setAssignDialogOpen(false);
          setSelectedProject(null);
          setSelectedInspector("");
          setInspectorSearchTerm("");
        }
      }}>
        <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-50 to-green-100 px-6 py-5 border-b border-emerald-200">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 border-2 border-emerald-200 flex items-center justify-center">
                <Users className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-emerald-900">
                  {currentLanguage === 'it' ? "Assegna Ispettore" : "Assign Inspector"}
                </h2>
                <p className="text-sm text-emerald-700">
                  {currentLanguage === 'it' 
                    ? "Seleziona un ispettore per questo progetto" 
                    : "Select an inspector for this project"}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {selectedProject && (
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  {currentLanguage === 'it' ? "Progetto" : "Project"}
                </label>
                <p className="font-semibold text-gray-900 mt-1">
                  {selectedProject.displayName || selectedProject.projectName}
                </p>
                <p className="text-sm text-gray-600 mt-0.5">
                  {selectedProject.companyName} • {selectedProject.siteRegion || selectedProject.projectRegion || 'N/A'}
                </p>
              </div>
            )}

            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                {currentLanguage === 'it' ? "Seleziona Ispettore" : "Select Inspector"}
              </label>
              
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder={currentLanguage === 'it' ? "Cerca ispettore..." : "Search inspector..."}
                  value={inspectorSearchTerm}
                  onChange={(e) => setInspectorSearchTerm(e.target.value)}
                  className="pl-10 border-gray-200 focus:border-emerald-500 focus:ring-emerald-500"
                  data-testid="input-search-inspector"
                />
              </div>
              
              <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto">
                {inspectorsForAssignment
                  .filter((inspector) => {
                    if (!inspectorSearchTerm.trim()) return true;
                    const searchLower = inspectorSearchTerm.toLowerCase();
                    const fullName = `${inspector.firstName || ''} ${inspector.lastName || ''}`.toLowerCase();
                    const email = (inspector.email || '').toLowerCase();
                    return fullName.includes(searchLower) || email.includes(searchLower);
                  })
                  .map((inspector) => {
                    const displayName = inspector.firstName && inspector.lastName
                      ? `${inspector.firstName} ${inspector.lastName}`
                      : inspector.email;
                    const isSelected = selectedInspector === inspector.id;
                    
                    return (
                      <div
                        key={inspector.id}
                        onClick={() => setSelectedInspector(inspector.id)}
                        className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors ${
                          isSelected 
                            ? 'bg-emerald-50 border-l-2 border-l-emerald-500' 
                            : 'hover:bg-gray-50 border-l-2 border-l-transparent'
                        }`}
                        data-testid={`option-inspector-${inspector.id}`}
                      >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center overflow-hidden ${
                          isSelected ? 'bg-emerald-100' : 'bg-gray-100'
                        }`}>
                          {inspector.profileImageUrl ? (
                            <img 
                              src={inspector.profileImageUrl} 
                              alt={displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className={`w-4 h-4 ${isSelected ? 'text-emerald-600' : 'text-gray-400'}`} />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium truncate ${isSelected ? 'text-emerald-700' : 'text-gray-900'}`}>
                            {displayName}
                          </p>
                          <p className="text-xs text-gray-500 truncate">{inspector.email}</p>
                        </div>
                        {isSelected && (
                          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        )}
                      </div>
                    );
                  })}
                {inspectorsForAssignment.filter((inspector) => {
                  if (!inspectorSearchTerm.trim()) return true;
                  const searchLower = inspectorSearchTerm.toLowerCase();
                  const fullName = `${inspector.firstName || ''} ${inspector.lastName || ''}`.toLowerCase();
                  const email = (inspector.email || '').toLowerCase();
                  return fullName.includes(searchLower) || email.includes(searchLower);
                }).length === 0 && (
                  <div className="px-3 py-4 text-center text-gray-500 text-sm">
                    {currentLanguage === 'it' ? "Nessun ispettore trovato" : "No inspector found"}
                  </div>
                )}
              </div>
            </div>

            <Separator />

            <div className="flex justify-end gap-3">
              <Button 
                variant="outline" 
                onClick={() => setAssignDialogOpen(false)}
                className="border-gray-300 text-gray-700 hover:bg-gray-50"
                data-testid="button-cancel-assign"
              >
                {currentLanguage === 'it' ? "Annulla" : "Cancel"}
              </Button>
              <Button 
                onClick={handleAssign} 
                disabled={!selectedInspector || assignMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                data-testid="button-confirm-assign"
              >
                {assignMutation.isPending ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                    {currentLanguage === 'it' ? "Assegnando..." : "Assigning..."}
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    {currentLanguage === 'it' ? "Conferma" : "Confirm"}
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </Layout>
  );
}
