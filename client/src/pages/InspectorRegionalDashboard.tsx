import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/LanguageContext";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { 
  MapPin, 
  FolderOpen, 
  Building2, 
  Calendar, 
  Mail, 
  Users,
  CheckCircle,
  Clock,
  Leaf,
  Zap,
  Globe,
  Phone,
  Search,
  UserCog,
  Fingerprint
} from "lucide-react";
import { useState, useMemo } from "react";
import { format } from "date-fns";
import { formatProvinceRegion } from "@shared/mappings/provinceToRegion";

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

export default function InspectorRegionalDashboard() {
  const { currentLanguage } = useLanguage();
  const [projectSearchTerm, setProjectSearchTerm] = useState("");
  const [inspectorSearchTerm, setInspectorSearchTerm] = useState("");

  const { data: myManagerData, isLoading: managerLoading } = useQuery<{ manager: { id: string } | null }>({
    queryKey: ['/api/certification/my-manager'],
  });

  const managerId = myManagerData?.manager?.id;

  const { data: managerDetails, isLoading: detailsLoading } = useQuery<Manager>({
    queryKey: ['/api/certification/managers', managerId],
    queryFn: async () => {
      const res = await fetch(`/api/certification/managers/${managerId}`, {
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Failed to fetch manager');
      return res.json();
    },
    enabled: !!managerId,
  });

  const { data: managerInspectors = [], isLoading: inspectorsLoading } = useQuery<Inspector[]>({
    queryKey: ['/api/certification/managers', managerId, 'inspectors'],
    queryFn: async () => {
      const res = await fetch(`/api/certification/managers/${managerId}/inspectors`, {
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Failed to fetch inspectors');
      return res.json();
    },
    enabled: !!managerId,
  });

  const { data: allProjects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects/paid-for-certification'],
  });

  const manager = managerDetails;
  const isLoading = managerLoading || detailsLoading;

  const regionProjects = useMemo(() => {
    if (!manager?.regions?.length || !allProjects.length) return [];
    const regionCodes = manager.regions.map(r => r.regionCode.toLowerCase());
    return allProjects.filter(p => {
      if (!p.region) return false;
      const formatted = formatProvinceRegion(p.region);
      if (!formatted) return false;
      const regionPart = formatted.split(',')[1]?.trim().toLowerCase();
      return regionCodes.some(code => 
        regionPart?.includes(code.toLowerCase()) || 
        code.toLowerCase().includes(regionPart || '')
      );
    });
  }, [manager?.regions, allProjects]);

  const filteredProjects = useMemo(() => {
    if (!projectSearchTerm) return regionProjects;
    const term = projectSearchTerm.toLowerCase();
    return regionProjects.filter(p => 
      p.name?.toLowerCase().includes(term) ||
      p.companyName?.toLowerCase().includes(term) ||
      p.projectId?.toLowerCase().includes(term)
    );
  }, [regionProjects, projectSearchTerm]);

  const filteredInspectors = useMemo(() => {
    if (!inspectorSearchTerm) return managerInspectors;
    const term = inspectorSearchTerm.toLowerCase();
    return managerInspectors.filter(i => 
      i.firstName?.toLowerCase().includes(term) ||
      i.lastName?.toLowerCase().includes(term) ||
      i.email?.toLowerCase().includes(term)
    );
  }, [managerInspectors, inspectorSearchTerm]);

  const stats = useMemo(() => {
    const total = regionProjects.length;
    const assigned = regionProjects.filter(p => p.assignedInspector).length;
    const unassigned = total - assigned;
    const carbonFarming = regionProjects.filter(p => p.projectType === 'carbon_farming').length;
    const renewableEnergy = regionProjects.filter(p => p.projectType === 'renewable_energy').length;
    return { total, assigned, unassigned, carbonFarming, renewableEnergy };
  }, [regionProjects]);

  const getInitials = (firstName?: string | null, lastName?: string | null) => {
    const first = firstName?.charAt(0) || '';
    const last = lastName?.charAt(0) || '';
    return (first + last).toUpperCase() || 'TM';
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        </div>
      </Layout>
    );
  }

  if (!manager) {
    return (
      <Layout>
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-12 text-center">
            <UserCog className="w-16 h-16 text-amber-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-amber-800 mb-2">
              {currentLanguage === 'it' ? 'Nessun Manager Assegnato' : 'No Manager Assigned'}
            </h3>
            <p className="text-amber-600">
              {currentLanguage === 'it' 
                ? 'Non sei ancora stato assegnato a un team. Contatta il direttore della certificazione.'
                : 'You have not been assigned to a team yet. Please contact the certification director.'}
            </p>
          </CardContent>
        </Card>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {currentLanguage === 'it' ? 'Dashboard Regionale' : 'Regional Dashboard'}
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              {currentLanguage === 'it' ? 'Panoramica del Tuo Team di Certificazione' : 'Your Certification Team Overview'}
            </p>
          </div>
        </div>

        {/* Manager Info Card - Pastel design matching Director's style */}
        <Card className="border-l-4 border-l-blue-400 bg-gradient-to-r from-blue-50 to-white shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center gap-6">
              <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-white shadow-lg bg-gray-100 flex items-center justify-center">
                {manager.profileImageUrl ? (
                  <img 
                    src={manager.profileImageUrl} 
                    alt={`${manager.firstName} ${manager.lastName}`}
                    className="w-full h-full object-cover"
                    data-testid="img-manager-profile"
                  />
                ) : (
                  <UserCog className="w-10 h-10 text-gray-400" />
                )}
              </div>
              <div className="flex-1">
                <h3 className="text-xl font-semibold text-gray-900" data-testid="text-manager-name">
                  {manager.firstName} {manager.lastName}
                </h3>
                <div className="flex flex-wrap items-center gap-4 mt-1 text-gray-600">
                  <span className="flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    {manager.email}
                  </span>
                  {manager.phoneNumber && (
                    <span className="flex items-center gap-2">
                      <Phone className="w-4 h-4" />
                      {manager.phoneNumber}
                    </span>
                  )}
                </div>
                {manager.digitalFingerprintId && (
                  <div className="flex items-center gap-2 mt-2 text-gray-600">
                    <Fingerprint className="w-4 h-4 text-blue-500" />
                    <span className="text-sm font-mono" data-testid="text-digital-fingerprint">
                      {manager.digitalFingerprintId}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2 mt-2">
                  <Badge className="bg-blue-100 text-blue-800 border-blue-200">
                    <UserCog className="w-3 h-3 mr-1" />
                    {currentLanguage === 'it' ? 'Team Manager' : 'Team Manager'}
                  </Badge>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-blue-600">{stats.total}</div>
                <div className="text-xs text-gray-500">
                  {currentLanguage === 'it' ? 'Progetti' : 'Projects'}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Overview - Pastel unified design */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-white shadow-sm border border-gray-100">
            <CardContent className="p-4 text-center">
              <CheckCircle className="w-6 h-6 text-green-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-gray-900">{stats.assigned}</p>
              <p className="text-xs text-gray-500">
                {currentLanguage === 'it' ? 'Assegnati' : 'Assigned'}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-white shadow-sm border border-gray-100">
            <CardContent className="p-4 text-center">
              <Clock className="w-6 h-6 text-amber-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-gray-900">{stats.unassigned}</p>
              <p className="text-xs text-gray-500">
                {currentLanguage === 'it' ? 'Non Assegnati' : 'Unassigned'}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-white shadow-sm border border-gray-100">
            <CardContent className="p-4 text-center">
              <Leaf className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-gray-900">{stats.carbonFarming}</p>
              <p className="text-xs text-gray-500">Carbon Farming</p>
            </CardContent>
          </Card>
          <Card className="bg-white shadow-sm border border-gray-100">
            <CardContent className="p-4 text-center">
              <Zap className="w-6 h-6 text-blue-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-gray-900">{stats.renewableEnergy}</p>
              <p className="text-xs text-gray-500">Renewable Energy</p>
            </CardContent>
          </Card>
        </div>

        {/* Regions - Pastel style */}
        <Card className="bg-white shadow-sm border border-gray-100">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg text-gray-900">
              <Globe className="w-5 h-5 text-blue-500" />
              {currentLanguage === 'it' ? 'Regioni Assegnate' : 'Assigned Regions'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {manager.regions?.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {manager.regions.map((region) => (
                  <Badge key={region.regionId} variant="secondary" className="px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200">
                    <MapPin className="w-3 h-3 mr-1" />
                    {region.regionName}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm">
                {currentLanguage === 'it' ? 'Nessuna regione assegnata' : 'No regions assigned'}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Team Inspectors - Pastel style */}
        <Card className="bg-white shadow-sm border border-gray-100">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg text-gray-900">
                <Users className="w-5 h-5 text-blue-500" />
                {currentLanguage === 'it' ? 'Team Ispettori' : 'Team Inspectors'}
                <Badge variant="secondary" className="ml-2 bg-gray-100 text-gray-700">{managerInspectors.length}</Badge>
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {managerInspectors.length > 0 && (
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder={currentLanguage === 'it' ? 'Cerca ispettore...' : 'Search inspector...'}
                  value={inspectorSearchTerm}
                  onChange={(e) => setInspectorSearchTerm(e.target.value)}
                  className="pl-9"
                  data-testid="input-inspector-search"
                />
              </div>
            )}
            
            {inspectorsLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : filteredInspectors.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredInspectors.map((inspector) => (
                  <div key={inspector.id} className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                    <Avatar className="w-10 h-10 border-2 border-blue-100">
                      <AvatarImage src={inspector.profileImageUrl || undefined} />
                      <AvatarFallback className="bg-blue-100 text-blue-700 text-sm">
                        {getInitials(inspector.firstName, inspector.lastName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-gray-900 truncate">
                        {inspector.firstName} {inspector.lastName}
                      </p>
                      <p className="text-xs text-gray-500 truncate">{inspector.email}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm text-center py-4">
                {currentLanguage === 'it' ? 'Nessun ispettore nel team' : 'No inspectors in team'}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Projects in Region - Pastel style */}
        <Card className="bg-white shadow-sm border border-gray-100">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg text-gray-900">
                <FolderOpen className="w-5 h-5 text-blue-500" />
                {currentLanguage === 'it' ? 'Progetti nelle Regioni' : 'Projects in Regions'}
                <Badge variant="secondary" className="ml-2 bg-gray-100 text-gray-700">{regionProjects.length}</Badge>
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {regionProjects.length > 0 && (
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder={currentLanguage === 'it' ? 'Cerca progetto...' : 'Search project...'}
                  value={projectSearchTerm}
                  onChange={(e) => setProjectSearchTerm(e.target.value)}
                  className="pl-9"
                  data-testid="input-project-search"
                />
              </div>
            )}

            {projectsLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : filteredProjects.length > 0 ? (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {filteredProjects.map((project) => (
                  <div key={project.id} className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {project.projectType === 'carbon_farming' ? (
                            <Leaf className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <Zap className="w-4 h-4 text-blue-500" />
                          )}
                          <span className="font-medium text-gray-900 truncate">
                            {project.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <Building2 className="w-3 h-3" />
                          <span className="truncate">{project.companyName}</span>
                        </div>
                        {project.region && (
                          <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                            <MapPin className="w-3 h-3" />
                            <span>{formatProvinceRegion(project.region)}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {project.assignedInspector ? (
                          <Badge className="bg-green-50 text-green-700 border border-green-200">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            {project.assignedInspector.inspectorFirstName} {project.assignedInspector.inspectorLastName}
                          </Badge>
                        ) : (
                          <Badge className="bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Non assegnato' : 'Unassigned'}
                          </Badge>
                        )}
                        <span className="text-xs text-gray-400">
                          {format(new Date(project.createdAt), 'dd/MM/yyyy')}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm text-center py-8">
                {currentLanguage === 'it' ? 'Nessun progetto nelle regioni assegnate' : 'No projects in assigned regions'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
