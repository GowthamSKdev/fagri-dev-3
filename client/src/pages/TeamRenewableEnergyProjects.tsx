import { useState, useMemo } from "react";
import { Zap, Search, Filter, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TeamProject {
  id: string;
  projectId: string;
  projectName: string | null;
  siteLocation: string;
  siteRegion: string | null;
  plantType: string;
  plantPowerKw: number;
  status: string;
  companyName: string;
  createdByDigitalFingerprint: string;
  createdByEmail: string;
  createdByFullName: string;
  createdAt: string;
}

export default function TeamRenewableEnergyProjects() {
  const [searchTerm, setSearchTerm] = useState("");
  const [searchFilter, setSearchFilter] = useState("all");
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();

  const { data: projectsData, isLoading } = useQuery({
    queryKey: ['/api/team/renewable-energy-projects'],
    enabled: isAuthenticated,
  });

  const teamProjects = useMemo(() => {
    const data = projectsData as any;
    if (!data?.projects) return [];
    return data.projects as TeamProject[];
  }, [projectsData]);

  const filteredProjects = useMemo(() => {
    if (!searchTerm.trim()) return teamProjects;
    
    const searchLower = searchTerm.toLowerCase().trim();
    
    return teamProjects.filter((project: TeamProject) => {
      switch (searchFilter) {
        case 'projectId':
          return project.projectId.toLowerCase().includes(searchLower);
        case 'company':
          return (project.companyName?.toLowerCase() ?? '').includes(searchLower);
        case 'region':
          return (project.siteRegion?.toLowerCase() ?? '').includes(searchLower);
        case 'employee':
          return (project.createdByFullName?.toLowerCase() ?? '').includes(searchLower) ||
                 (project.createdByEmail?.toLowerCase() ?? '').includes(searchLower);
        case 'status':
          return project.status.toLowerCase().includes(searchLower);
        default: // 'all'
          return (
            project.projectId.toLowerCase().includes(searchLower) ||
            (project.projectName?.toLowerCase() ?? '').includes(searchLower) ||
            (project.companyName?.toLowerCase() ?? '').includes(searchLower) ||
            (project.siteRegion?.toLowerCase() ?? '').includes(searchLower) ||
            (project.createdByFullName?.toLowerCase() ?? '').includes(searchLower) ||
            (project.createdByEmail?.toLowerCase() ?? '').includes(searchLower) ||
            project.plantType.toLowerCase().includes(searchLower) ||
            project.status.toLowerCase().includes(searchLower)
          );
      }
    });
  }, [teamProjects, searchTerm, searchFilter]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'approved': return 'bg-blue-100 text-blue-800';
      case 'submitted': return 'bg-yellow-100 text-yellow-800';
      case 'draft': return 'bg-gray-100 text-gray-800';
      case 'completed': return 'bg-purple-100 text-purple-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return 'Attivo';
      case 'approved': return 'Approvato';
      case 'submitted': return 'Inviato';
      case 'draft': return 'Bozza';
      case 'completed': return 'Completato';
      case 'rejected': return 'Rifiutato';
      default: return status;
    }
  };

  const getPlantTypeLabel = (plantType: string) => {
    // Normalize input to lowercase for case-insensitive matching
    const normalized = plantType.toLowerCase().trim();
    
    // Check for variations of each energy type
    if (normalized.includes('solar') || normalized.includes('fotovoltaic')) {
      return 'Solare Fotovoltaico';
    }
    if (normalized.includes('eolic') || normalized.includes('wind')) {
      return 'Eolico';
    }
    if (normalized.includes('idroelettric') || normalized.includes('idrico') || normalized.includes('hydro')) {
      return 'Idroelettrico';
    }
    if (normalized.includes('biomass')) {
      return 'Biomasse';
    }
    if (normalized.includes('geotermic')) {
      return 'Geotermico';
    }
    if (normalized.includes('marin') || normalized.includes('ocean')) {
      return 'Marino';
    }
    if (normalized.includes('idrogen') || normalized.includes('hydrogen')) {
      return 'Idrogeno';
    }
    
    // If no match found, capitalize first letter of each word
    return plantType
      .split(/[\s_-]+/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  };

  if (!isAuthenticated) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-96">
          <div className="text-banking-secondary">Redirecting...</div>
        </div>
      </Layout>
    );
  }

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-96">
          <div className="text-banking-secondary">Caricamento progetti...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-banking-text mb-2">
              Energie Rinnovabili Team
            </h1>
            <p className="text-banking-secondary">
              Tutti i progetti Energie Rinnovabili gestiti dal team
            </p>
          </div>
        </div>
        
        <Card className="p-4 bg-white border-l-4 border-l-blue-500 shadow-sm">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-banking-secondary h-4 w-4" />
                <Input
                  placeholder="Cerca progetti per ID, azienda, regione, dipendente o stato..."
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
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-banking-secondary" />
              <select 
                value={searchFilter} 
                onChange={(e) => setSearchFilter(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
                data-testid="select-filter"
              >
                <option value="all">Tutti i campi</option>
                <option value="projectId">ID Progetto</option>
                <option value="company">Azienda</option>
                <option value="region">Regione</option>
                <option value="employee">Dipendente</option>
                <option value="status">Stato</option>
              </select>
            </div>
          </div>
          {searchTerm && (
            <div className="mt-3 text-sm text-banking-secondary">
              <strong>Risultati:</strong> {filteredProjects.length} progetti trovati
              {searchFilter !== 'all' && (
                <span className="ml-2">
                  (filtro: {searchFilter === 'projectId' ? 'ID Progetto' : 
                           searchFilter === 'company' ? 'Azienda' :
                           searchFilter === 'region' ? 'Regione' :
                           searchFilter === 'employee' ? 'Dipendente' : 'Stato'})
                </span>
              )}
            </div>
          )}
        </Card>
      </div>

      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-l-4 border-l-blue-500">
        <CardHeader>
          <CardTitle className="flex items-center">
            <Zap className="mr-2 h-5 w-5 text-blue-500" />
            Progetti Energie Rinnovabili ({filteredProjects.length})
            {searchTerm && teamProjects.length !== filteredProjects.length && (
              <span className="ml-2 text-sm text-banking-secondary font-normal">
                (di {teamProjects.length} totali)
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredProjects.length === 0 ? (
            <p className="text-banking-secondary text-center py-8">
              {searchTerm ? 'Nessun progetto trovato con i criteri di ricerca' : 'Nessun progetto Energie Rinnovabili'}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredProjects.map((project: TeamProject) => (
                <div
                  key={project.id}
                  role="button"
                  tabIndex={0}
                  className="w-full bg-white rounded-lg border border-slate-200 hover:shadow-md hover:border-blue-400 cursor-pointer transition-all p-4"
                  onClick={() => navigate(`/renewable-energy-projects/${project.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/renewable-energy-projects/${project.id}`);
                    }
                  }}
                  data-testid={`row-project-${project.id}`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center flex-1 gap-8">
                      <div className="flex items-center min-w-[300px]">
                        <div className="w-2 h-2 rounded-full bg-blue-500 mr-3"></div>
                        <div>
                          <p className="text-base font-semibold text-banking-text">
                            {project.projectName || `Progetto ${project.projectId}`}
                          </p>
                          <p className="text-xs text-banking-secondary font-mono">{project.projectId}</p>
                        </div>
                      </div>
                      <div className="text-sm text-banking-secondary">
                        <span className="font-medium">Azienda:</span> {project.companyName}
                      </div>
                      <div className="text-sm text-banking-secondary">
                        <span className="font-medium">Regione:</span> {project.siteRegion || 'N/A'}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className={`${getStatusColor(project.status)} text-xs`}>
                        {getStatusLabel(project.status)}
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-6">
                      <div className="text-sm text-banking-secondary">
                        <span className="font-medium">Gestito da:</span> {project.createdByFullName}
                      </div>
                      <div className="text-sm text-banking-secondary">
                        <span className="font-medium">Email:</span> {project.createdByEmail}
                      </div>
                      <div className="text-sm text-blue-600 font-semibold">
                        {getPlantTypeLabel(project.plantType)} - {project.plantPowerKw} kW
                      </div>
                    </div>
                    <div className="text-sm text-banking-secondary">
                      Creato: {new Date(project.createdAt).toLocaleDateString('it-IT')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </Layout>
  );
}
