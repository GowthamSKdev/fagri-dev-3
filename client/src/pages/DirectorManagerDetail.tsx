import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { 
  ArrowLeft, 
  MapPin, 
  FolderOpen, 
  UserCheck, 
  Building2, 
  Calendar, 
  Mail, 
  User,
  Users,
  Shield, 
  CheckCircle,
  Clock,
  Leaf,
  Zap,
  Globe,
  Phone,
  Search,
  X,
  ExternalLink,
  AlertTriangle,
  UserX,
  Loader2,
  ArrowRightLeft,
  Fingerprint,
  ClipboardCheck
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState, useMemo } from "react";
import { format } from "date-fns";
import { formatProvinceRegion } from "@shared/mappings/provinceToRegion";
import suoloESaluteLogo from "@/assets/suolo_e_salute_logo.png";

interface ManagerRegion {
  regionId: string;
  regionCode: string;
  regionName: string;
  createdAt: string;
}

interface Manager {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string | null;
  digitalFingerprintId: string | null;
  profileImageUrl: string | null;
  role: string;
  regions: ManagerRegion[];
}

interface Inspector {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl?: string | null;
}

interface Project {
  id: string;
  projectId: string | null;
  name: string;
  description: string | null;
  type: string;
  projectType: string | null;
  region: string | null;
  status: string;
  certificationStatus: string | null;
  companyId: string;
  companyName: string | null;
  createdAt: string;
  assignedInspector: {
    inspectorId: string;
    inspectorEmail: string;
    inspectorFirstName: string | null;
    inspectorLastName: string | null;
    status: string;
    assignedAt: string;
  } | null;
}

export default function DirectorManagerDetail() {
  const [, params] = useRoute("/director/managers/:managerId");
  const [, setLocation] = useLocation();
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedInspector, setSelectedInspector] = useState<string>("");
  const [inspectorSearchTerm, setInspectorSearchTerm] = useState<string>("");
  const [projectFilter, setProjectFilter] = useState<'all' | 'assigned' | 'pending'>('all');
  const [searchTerm, setSearchTerm] = useState("");
  const [deactivateDialogOpen, setDeactivateDialogOpen] = useState(false);
  const [transferToManager, setTransferToManager] = useState<string>("");

  const managerId = params?.managerId;

  const { data: manager, isLoading: managerLoading } = useQuery<Manager>({
    queryKey: ['/api/certification/managers', managerId],
    queryFn: async () => {
      const res = await fetch(`/api/certification/managers/${managerId}`, {
        credentials: 'include'
      });
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error('Manager not found');
        }
        throw new Error('Failed to fetch manager');
      }
      return res.json();
    },
    enabled: !!managerId,
  });

  const regionCodes = manager?.regions?.map(r => r.regionCode).join(',') || '';

  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/certification/projects', { regions: regionCodes }],
    queryFn: async () => {
      if (!regionCodes) return [];
      const res = await fetch(`/api/certification/projects?regions=${regionCodes}`, {
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Failed to fetch projects');
      return res.json();
    },
    enabled: !!regionCodes,
  });

  const { data: inspectors = [] } = useQuery<Inspector[]>({
    queryKey: ['/api/certification/inspectors'],
  });

  // Fetch manager's assigned inspector team from inspector_manager_assignments
  interface ManagerInspector {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    digitalFingerprintId: string | null;
    role: string;
    profileImageUrl: string | null;
    assignmentId: string;
    assignedAt: string;
  }
  
  const { data: managerInspectors = [], isLoading: managerInspectorsLoading } = useQuery<ManagerInspector[]>({
    queryKey: ['/api/certification/managers', managerId, 'inspectors'],
    queryFn: async () => {
      const res = await fetch(`/api/certification/managers/${managerId}/inspectors`, {
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Failed to fetch manager inspectors');
      return res.json();
    },
    enabled: !!managerId,
  });

  // Fetch all managers for transfer dropdown (excluding current manager)
  const { data: allManagers = [] } = useQuery<Array<{ id: string; email: string; firstName: string | null; lastName: string | null; isActive: boolean }>>({
    queryKey: ['/api/certification/managers'],
  });

  const otherActiveManagers = allManagers.filter(m => m.id !== managerId && m.isActive);

  const assignMutation = useMutation({
    mutationFn: async ({ projectId, inspectorId, projectType }: { projectId: string; inspectorId: string; projectType: string }) => {
      return await apiRequest('POST', `/api/certification/projects/${projectId}/assign`, {
        inspectorId,
        projectType
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/certification/projects', { regions: regionCodes }] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects/paid-for-certification'] });
      queryClient.invalidateQueries({ queryKey: ['/api/certification/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/certification/inspectors'] });
      toast({
        title: currentLanguage === 'it' ? "Ispettore assegnato" : "Inspector assigned",
        description: currentLanguage === 'it' ? "L'ispettore è stato assegnato al progetto" : "Inspector has been assigned to the project"
      });
      setAssignDialogOpen(false);
      setSelectedProject(null);
      setSelectedInspector("");
    },
    onError: () => {
      toast({
        title: currentLanguage === 'it' ? "Errore" : "Error",
        description: currentLanguage === 'it' ? "Impossibile assegnare l'ispettore" : "Failed to assign inspector",
        variant: "destructive"
      });
    }
  });

  const handleAssign = () => {
    if (!selectedProject || !selectedInspector) return;
    assignMutation.mutate({
      projectId: selectedProject.id,
      inspectorId: selectedInspector,
      projectType: selectedProject.projectType || selectedProject.type
    });
  };

  const openAssignDialog = (project: Project) => {
    setSelectedProject(project);
    setAssignDialogOpen(true);
  };

  const deactivateMutation = useMutation({
    mutationFn: async (transferToManagerId?: string) => {
      return await apiRequest('PATCH', `/api/certification/managers/${managerId}/deactivate`, {
        transferToManagerId: transferToManagerId || null
      });
    },
    onSuccess: () => {
      // Invalidate all relevant caches
      queryClient.invalidateQueries({ queryKey: ['/api/certification/managers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/certification/managers', managerId] });
      if (transferToManager) {
        queryClient.invalidateQueries({ queryKey: ['/api/certification/managers', transferToManager] });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/certification/projects'] });
      queryClient.invalidateQueries({ queryKey: ['/api/certification/stats'] });
      
      const hasTransfer = !!transferToManager;
      toast({
        title: currentLanguage === 'it' ? "Manager disattivato" : "Manager deactivated",
        description: hasTransfer 
          ? (currentLanguage === 'it' ? "Il manager è stato disattivato e le regioni trasferite" : "Manager has been deactivated and regions transferred")
          : (currentLanguage === 'it' ? "Il manager è stato disattivato con successo" : "Manager has been deactivated successfully")
      });
      setDeactivateDialogOpen(false);
      setTransferToManager("");
      setLocation('/director/managers');
    },
    onError: () => {
      toast({
        title: currentLanguage === 'it' ? "Errore" : "Error",
        description: currentLanguage === 'it' ? "Impossibile disattivare il manager" : "Failed to deactivate manager",
        variant: "destructive"
      });
    }
  });

  // useMemo must be called before any early returns to satisfy React hooks rules
  const filteredAndSortedProjects = useMemo(() => {
    let filtered = [...projects];
    
    if (projectFilter === 'assigned') {
      filtered = filtered.filter(p => p.assignedInspector);
    } else if (projectFilter === 'pending') {
      filtered = filtered.filter(p => !p.assignedInspector);
    }
    
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(search) ||
        p.companyName?.toLowerCase().includes(search) ||
        p.region?.toLowerCase().includes(search) ||
        p.assignedInspector?.inspectorEmail?.toLowerCase().includes(search) ||
        p.assignedInspector?.inspectorFirstName?.toLowerCase().includes(search) ||
        p.assignedInspector?.inspectorLastName?.toLowerCase().includes(search)
      );
    }
    
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    
    return filtered;
  }, [projects, projectFilter, searchTerm]);

  if (managerLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-48 w-full rounded-lg" />
        <Skeleton className="h-96 w-full rounded-lg" />
      </div>
    );
  }

  if (!manager) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-6">
            <p className="text-red-700 font-medium">
              {currentLanguage === 'it' ? "Manager non trovato" : "Manager not found"}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const managerName = manager.firstName && manager.lastName 
    ? `${manager.firstName} ${manager.lastName}` 
    : manager.email;

  const assignedProjects = projects.filter(p => p.assignedInspector);
  const pendingProjects = projects.filter(p => !p.assignedInspector);
  const completionPercentage = projects.length > 0 
    ? Math.round((assignedProjects.length / projects.length) * 100) 
    : 0;

  const getStatusBadge = (status: string | null) => {
    const configs: Record<string, string> = {
      'pending': 'bg-amber-100 text-amber-800',
      'in_review': 'bg-blue-100 text-blue-800',
      'approved': 'bg-green-100 text-green-800',
      'rejected': 'bg-red-100 text-red-800',
      'draft': 'bg-gray-100 text-gray-800',
    };
    return configs[status || 'pending'] || configs.pending;
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Back Button */}
      <Button 
        variant="ghost" 
        size="sm" 
        onClick={() => setLocation('/director/managers')}
        className="text-gray-600 hover:text-gray-900"
        data-testid="button-back"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        {currentLanguage === 'it' ? "Indietro" : "Back"}
      </Button>

      {/* Manager Profile Card - Same style as My Profile */}
      <Card className="border-l-4 border-l-green-500 bg-gradient-to-r from-green-50 to-white shadow-lg">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <img 
                src={suoloESaluteLogo} 
                alt="Suolo e Salute" 
                className="h-16 w-16 object-contain"
                data-testid="logo-suolo-salute"
              />
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {currentLanguage === 'it' ? "Team Manager" : "Team Manager"}
                </h3>
                <p className="text-sm text-gray-600">
                  {currentLanguage === 'it' ? "Gestione Certificazione Regionale" : "Regional Certification Management"}
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-green-600">{projects.length}</div>
              <div className="text-xs text-gray-500">
                {currentLanguage === 'it' ? "Progetti" : "Projects"}
              </div>
            </div>
          </div>

          {/* Manager Info Section */}
          <div className="flex items-center gap-6 mb-6">
            <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-white shadow-lg bg-gray-100 flex items-center justify-center">
              {manager.profileImageUrl ? (
                <img 
                  src={manager.profileImageUrl} 
                  alt={managerName}
                  className="w-full h-full object-cover"
                  data-testid="img-manager-profile"
                />
              ) : (
                <User className="w-10 h-10 text-gray-400" />
              )}
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-semibold text-gray-900" data-testid="text-manager-name">
                {managerName}
              </h3>
              <div className="flex flex-wrap items-center gap-4 mt-1 text-gray-600">
                <span className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  {manager.email}
                </span>
                <span className="flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  {manager.phoneNumber || (currentLanguage === 'it' ? "Non disponibile" : "Not available")}
                </span>
              </div>
              {manager.digitalFingerprintId && (
                <div className="flex items-center gap-2 mt-2 text-gray-600">
                  <Fingerprint className="w-4 h-4 text-emerald-600" />
                  <span className="text-sm font-mono" data-testid="text-digital-fingerprint">
                    {manager.digitalFingerprintId}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between mt-2">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-blue-600" />
                  <Badge className="bg-blue-100 text-blue-800">
                    {currentLanguage === 'it' ? "Manager Certificazione" : "Certification Manager"}
                  </Badge>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDeactivateDialogOpen(true)}
                  className="text-red-600 border-red-300 hover:bg-red-50 hover:text-red-700"
                  data-testid="button-deactivate-manager"
                >
                  <UserX className="w-4 h-4 mr-1" />
                  {currentLanguage === 'it' ? "Disattiva" : "Deactivate"}
                </Button>
              </div>
            </div>
          </div>

          <Separator className="my-6" />

          {/* Regions and Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Assigned Regions */}
            <div>
              <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-600" />
                {currentLanguage === 'it' ? "Regioni in Gestione" : "Regions under Management"}
              </h4>
              {manager.regions.length === 0 ? (
                <p className="text-gray-500 text-sm">
                  {currentLanguage === 'it' ? "Nessuna regione assegnata" : "No regions assigned"}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {manager.regions.map((region) => (
                    <Badge 
                      key={region.regionId} 
                      className="bg-green-100 text-green-800 px-3 py-1"
                      data-testid={`badge-region-${region.regionCode}`}
                    >
                      <MapPin className="w-3 h-3 mr-1" />
                      {region.regionName}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* Assignment Progress */}
            <div>
              <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-green-600" />
                {currentLanguage === 'it' ? "Stato Assegnazioni" : "Assignment Status"}
              </h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">
                    {currentLanguage === 'it' ? "Completamento" : "Completion"}
                  </span>
                  <span className="font-medium text-green-600">{completionPercentage}%</span>
                </div>
                <Progress value={completionPercentage} className="h-2" />
                <div className="flex justify-between text-xs text-gray-500 mt-2">
                  <span className="flex items-center gap-1">
                    <CheckCircle className="w-3 h-3 text-green-500" />
                    {assignedProjects.length} {currentLanguage === 'it' ? "assegnati" : "assigned"}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-amber-500" />
                    {pendingProjects.length} {currentLanguage === 'it' ? "in attesa" : "pending"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Team Section - Inspectors assigned to this manager */}
      <Card className="border-l-4 border-l-blue-500 shadow-lg">
        <CardHeader className="pb-3">
          <CardTitle className="text-gray-900 text-lg flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            {currentLanguage === 'it' ? "Team Ispettori" : "Inspector Team"}
            <Badge variant="outline" className="ml-2 bg-blue-50 text-blue-700">
              {managerInspectors.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {managerInspectorsLoading ? (
            <div className="space-y-3">
              {[1, 2].map(i => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : managerInspectors.length === 0 ? (
            <p className="text-gray-500 text-sm py-4">
              {currentLanguage === 'it' 
                ? "Nessun ispettore assegnato a questo manager" 
                : "No inspectors assigned to this manager"}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {managerInspectors.map((inspector) => {
                const inspectorProjectCount = projects.filter(
                  p => p.assignedInspector?.inspectorId === inspector.id
                ).length;
                const inspectorName = inspector.firstName && inspector.lastName
                  ? `${inspector.firstName} ${inspector.lastName}`
                  : inspector.email;
                
                return (
                  <button 
                    key={inspector.id}
                    type="button"
                    className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg border border-blue-100 hover:bg-blue-100 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-colors cursor-pointer text-left w-full"
                    onClick={() => setLocation(`/director/inspectors/${inspector.id}/projects`)}
                    data-testid={`team-inspector-${inspector.id}`}
                  >
                    {inspector.profileImageUrl ? (
                      <img 
                        src={inspector.profileImageUrl} 
                        alt={inspectorName}
                        className="w-10 h-10 rounded-full object-cover border-2 border-blue-200"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-blue-200 flex items-center justify-center">
                        <User className="w-5 h-5 text-blue-700" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <span className="font-medium text-gray-900 truncate block">
                        {inspectorName}
                      </span>
                      <span className="text-xs text-gray-500 truncate block">{inspector.email}</span>
                    </div>
                    <Badge className="bg-blue-100 text-blue-800 shrink-0">
                      {inspectorProjectCount} {currentLanguage === 'it' ? 'prog.' : 'proj.'}
                    </Badge>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Projects Section */}
      <Card className="border-0 shadow-lg">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <CardTitle className="text-gray-900 text-xl flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-blue-600" />
              {currentLanguage === 'it' ? "Progetti nelle Regioni" : "Projects in Regions"}
              <Badge variant="outline" className="ml-2 bg-gray-50">
                {filteredAndSortedProjects.length}/{projects.length}
              </Badge>
            </CardTitle>
            
            {/* Filter Buttons */}
            <div className="flex items-center gap-2">
              <Button
                variant={projectFilter === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setProjectFilter('all')}
                className={projectFilter === 'all' ? 'bg-blue-600 hover:bg-blue-700' : 'border-gray-300 text-gray-700 hover:bg-blue-50 hover:border-blue-400 hover:text-blue-700'}
                data-testid="button-filter-all"
              >
                {currentLanguage === 'it' ? 'Tutti' : 'All'} ({projects.length})
              </Button>
              <Button
                variant={projectFilter === 'pending' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setProjectFilter('pending')}
                className={projectFilter === 'pending' ? 'bg-amber-500 hover:bg-amber-600' : 'border-gray-300 text-gray-700 hover:bg-amber-50 hover:border-amber-400 hover:text-amber-700'}
                data-testid="button-filter-pending"
              >
                {currentLanguage === 'it' ? 'Aperti' : 'Open'} ({pendingProjects.length})
              </Button>
              <Button
                variant={projectFilter === 'assigned' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setProjectFilter('assigned')}
                className={projectFilter === 'assigned' ? 'bg-green-600 hover:bg-green-700' : 'border-gray-300 text-gray-700 hover:bg-green-50 hover:border-green-400 hover:text-green-700'}
                data-testid="button-filter-assigned"
              >
                {currentLanguage === 'it' ? 'Assegnati' : 'Assigned'} ({assignedProjects.length})
              </Button>
            </div>
          </div>
          
          {/* Search Box */}
          <div className="relative mt-4">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder={currentLanguage === 'it' 
                ? "Cerca progetti, aziende, ispettori..." 
                : "Search projects, companies, inspectors..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-10"
              data-testid="input-search-projects"
            />
            {searchTerm && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSearchTerm("")}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0"
                data-testid="button-clear-search"
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {projectsLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <Skeleton key={i} className="h-24 w-full rounded-lg" />
              ))}
            </div>
          ) : filteredAndSortedProjects.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <FolderOpen className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p className="font-medium">
                {searchTerm 
                  ? (currentLanguage === 'it' ? "Nessun risultato trovato" : "No results found")
                  : (currentLanguage === 'it' ? "Nessun progetto trovato" : "No projects found")}
              </p>
              <p className="text-sm">
                {searchTerm 
                  ? (currentLanguage === 'it' ? "Prova a modificare i criteri di ricerca" : "Try modifying your search criteria")
                  : (currentLanguage === 'it' ? "Non ci sono progetti nelle regioni assegnate" : "No projects in assigned regions")}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredAndSortedProjects.map((project) => {
                const isCarbon = project.projectType === 'carbon_farming';
                
                return (
                  <div 
                    key={project.id} 
                    className="border border-gray-100 rounded-lg p-5 hover:shadow-md transition-shadow bg-white"
                    data-testid={`card-project-${project.id}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-3">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isCarbon ? 'bg-green-100' : 'bg-blue-100'}`}>
                            {isCarbon 
                              ? <Leaf className="w-5 h-5 text-green-600" />
                              : <Zap className="w-5 h-5 text-blue-600" />
                            }
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-gray-900" data-testid={`text-project-name-${project.id}`}>
                                {project.name}
                              </h3>
                              <span className="text-xs font-mono text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                                {project.projectId || project.id?.substring(0, 8)}
                              </span>
                            </div>
                            <span className="text-xs text-gray-500">
                              {isCarbon ? 'Carbon Farming' : 'Renewable Energy'}
                            </span>
                          </div>
                          <Badge className={getStatusBadge(project.certificationStatus)}>
                            {project.certificationStatus || 'pending'}
                          </Badge>
                        </div>
                        
                        <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                          <span className="flex items-center gap-1">
                            <Building2 className="w-4 h-4 text-gray-400" />
                            {project.companyName || 'Unknown Company'}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-4 h-4 text-gray-400" />
                            {(() => {
                              // Normalize province codes to region names
                              if (project.region && project.region.length === 2) {
                                return formatProvinceRegion(project.region);
                              }
                              return project.region || 'No Region';
                            })()}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-4 h-4 text-gray-400" />
                            {format(new Date(project.createdAt), 'dd/MM/yyyy')}
                          </span>
                        </div>

                        {project.assignedInspector && (
                          <div className="mt-3 flex items-center gap-2 text-sm">
                            <UserCheck className="w-4 h-4 text-green-600" />
                            <span className="text-green-700 font-medium" data-testid={`text-inspector-${project.id}`}>
                              {project.assignedInspector.inspectorFirstName && project.assignedInspector.inspectorLastName
                                ? `${project.assignedInspector.inspectorFirstName} ${project.assignedInspector.inspectorLastName}`
                                : project.assignedInspector.inspectorEmail}
                            </span>
                            <span className="text-gray-400">
                              ({currentLanguage === 'it' ? "Ispettore Assegnato" : "Assigned Inspector"})
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-2">
                        <Button 
                          onClick={() => openAssignDialog(project)}
                          className={project.assignedInspector 
                            ? "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50" 
                            : "bg-green-600 hover:bg-green-700 text-white"
                          }
                          data-testid={`button-assign-${project.id}`}
                        >
                          <UserCheck className="w-4 h-4 mr-2" />
                          {project.assignedInspector 
                            ? (currentLanguage === 'it' ? "Riassegna" : "Reassign")
                            : (currentLanguage === 'it' ? "Assegna Ispettore" : "Assign Inspector")}
                        </Button>
                        <Button 
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setLocation(`/certification/${project.id}?type=${project.projectType}&from=director-manager&managerId=${managerId}`);
                          }}
                          className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                          data-testid={`button-certification-${project.id}`}
                        >
                          <ClipboardCheck className="w-4 h-4 mr-1" />
                          {currentLanguage === 'it' ? 'Certificazione' : 'Certification'}
                        </Button>
                        <Button 
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const path = project.projectType === 'carbon_farming' 
                              ? `/carbon-farming-projects/${project.id}?from=director-manager&managerId=${managerId}`
                              : `/renewable-energy-projects/${project.id}?from=director-manager&managerId=${managerId}`;
                            setLocation(path);
                          }}
                          className="text-blue-600 border-blue-200 hover:bg-blue-50"
                          data-testid={`button-view-${project.id}`}
                        >
                          View
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Clean Professional Dialog - Same style as My Profile modals */}
      <Dialog open={assignDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setAssignDialogOpen(false);
          setSelectedProject(null);
          setSelectedInspector("");
          setInspectorSearchTerm("");
        }
      }}>
        <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden">
          {/* Green Header Section */}
          <div className="bg-gradient-to-r from-emerald-50 to-green-100 px-6 py-5 border-b border-emerald-200">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 border-2 border-emerald-200 flex items-center justify-center">
                <UserCheck className="w-6 h-6 text-emerald-600" />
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
            {/* Project Info */}
            {selectedProject && (
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  {currentLanguage === 'it' ? "Progetto" : "Project"}
                </label>
                <p className="font-semibold text-gray-900 mt-1">{selectedProject.name}</p>
                <p className="text-sm text-gray-600 mt-0.5">
                  {selectedProject.companyName} • {selectedProject.region}
                </p>
              </div>
            )}

            {/* Inspector Selection with Search */}
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                {currentLanguage === 'it' ? "Seleziona Ispettore" : "Select Inspector"}
              </label>
              
              {/* Search Input */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder={currentLanguage === 'it' ? "Cerca ispettore per nome o email..." : "Search inspector by name or email..."}
                  value={inspectorSearchTerm}
                  onChange={(e) => setInspectorSearchTerm(e.target.value)}
                  className="pl-10 border-gray-200 focus:border-emerald-500 focus:ring-emerald-500"
                  data-testid="input-search-inspector"
                />
              </div>
              
              {/* Inspector List - Only show this manager's team */}
              <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto">
                {managerInspectors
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
                          {inspector.firstName && inspector.lastName && (
                            <p className="text-xs text-gray-500 truncate">{inspector.email}</p>
                          )}
                        </div>
                        {isSelected && (
                          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        )}
                      </div>
                    );
                  })}
                {managerInspectors.filter((inspector) => {
                  if (!inspectorSearchTerm.trim()) return true;
                  const searchLower = inspectorSearchTerm.toLowerCase();
                  const fullName = `${inspector.firstName || ''} ${inspector.lastName || ''}`.toLowerCase();
                  const email = (inspector.email || '').toLowerCase();
                  return fullName.includes(searchLower) || email.includes(searchLower);
                }).length === 0 && (
                  <div className="px-3 py-4 text-center text-gray-500 text-sm">
                    {managerInspectorsLoading 
                      ? (currentLanguage === 'it' ? "Caricamento..." : "Loading...")
                      : (currentLanguage === 'it' ? "Nessun ispettore nel team" : "No inspectors in team")
                    }
                  </div>
                )}
              </div>
            </div>

            <Separator />

            {/* Action Buttons */}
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

      {/* Deactivation Confirmation Dialog */}
      <Dialog open={deactivateDialogOpen} onOpenChange={(open) => {
        setDeactivateDialogOpen(open);
        if (!open) setTransferToManager("");
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="w-5 h-5" />
              {currentLanguage === 'it' ? "Disattiva Manager" : "Deactivate Manager"}
            </DialogTitle>
            <DialogDescription className="text-gray-600">
              {currentLanguage === 'it' 
                ? "Questa azione disattiverà il manager. Puoi trasferire le regioni a un altro manager."
                : "This action will deactivate the manager. You can transfer regions to another manager."}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5" />
                <div>
                  <p className="font-medium text-red-800">
                    {currentLanguage === 'it' ? "Attenzione" : "Warning"}
                  </p>
                  <ul className="text-sm text-red-700 mt-2 space-y-1 list-disc list-inside">
                    <li>{currentLanguage === 'it' ? "L'account del manager sarà disattivato" : "The manager's account will be deactivated"}</li>
                    <li>{currentLanguage === 'it' ? "Il manager non potrà più accedere" : "The manager will no longer be able to login"}</li>
                  </ul>
                </div>
              </div>
            </div>
            
            <div className="text-sm text-gray-600">
              <span className="font-medium">{currentLanguage === 'it' ? "Manager:" : "Manager:"}</span>{' '}
              {managerName} ({manager.email})
            </div>

            {/* Transfer Regions Section */}
            {manager.regions && manager.regions.length > 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-blue-600" />
                  <span className="font-medium text-blue-800">
                    {currentLanguage === 'it' ? "Trasferisci Regioni" : "Transfer Regions"}
                  </span>
                </div>
                
                <p className="text-sm text-blue-700">
                  {currentLanguage === 'it' 
                    ? `Questo manager gestisce ${manager.regions.length} regione/i. Puoi trasferirle a un altro manager attivo.`
                    : `This manager manages ${manager.regions.length} region(s). You can transfer them to another active manager.`}
                </p>

                <div className="flex flex-wrap gap-2">
                  {manager.regions.map(r => (
                    <Badge key={r.regionId} variant="outline" className="bg-white text-blue-700 border-blue-300">
                      <MapPin className="w-3 h-3 mr-1" />
                      {r.regionName}
                    </Badge>
                  ))}
                </div>

                {otherActiveManagers.length > 0 ? (
                  <Select value={transferToManager} onValueChange={setTransferToManager}>
                    <SelectTrigger className="bg-white" data-testid="select-transfer-manager">
                      <SelectValue placeholder={currentLanguage === 'it' ? "Seleziona manager destinatario..." : "Select target manager..."} />
                    </SelectTrigger>
                    <SelectContent>
                      {otherActiveManagers.map((m) => (
                        <SelectItem key={m.id} value={m.id} data-testid={`option-manager-${m.id}`}>
                          <div className="flex items-center gap-2">
                            <User className="w-4 h-4 text-gray-400" />
                            <span>
                              {m.firstName && m.lastName ? `${m.firstName} ${m.lastName}` : m.email}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm text-amber-700 bg-amber-50 p-2 rounded">
                    {currentLanguage === 'it' 
                      ? "Nessun altro manager attivo disponibile per il trasferimento."
                      : "No other active managers available for transfer."}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3">
            <Button 
              variant="outline" 
              onClick={() => {
                setDeactivateDialogOpen(false);
                setTransferToManager("");
              }}
              data-testid="button-cancel-deactivate"
            >
              {currentLanguage === 'it' ? "Annulla" : "Cancel"}
            </Button>
            <Button 
              variant="destructive"
              onClick={() => deactivateMutation.mutate(transferToManager || undefined)}
              disabled={deactivateMutation.isPending}
              data-testid="button-confirm-deactivate"
            >
              {deactivateMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {currentLanguage === 'it' ? "Disattivando..." : "Deactivating..."}
                </>
              ) : (
                <>
                  <UserX className="w-4 h-4 mr-2" />
                  {transferToManager 
                    ? (currentLanguage === 'it' ? "Disattiva e Trasferisci" : "Deactivate & Transfer")
                    : (currentLanguage === 'it' ? "Conferma Disattivazione" : "Confirm Deactivation")}
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
