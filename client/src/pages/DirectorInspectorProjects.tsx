import { useState, useMemo } from "react";
import { ArrowLeft, Search, Leaf, Zap, Calendar, MapPin, Loader2, FolderOpen, ExternalLink, ClipboardCheck, Clock, AlertTriangle, Mail, Phone, User, Fingerprint, Award, CheckCircle, PlayCircle, PauseCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { useLocation, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatLocalDate } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import suoloESaluteLogo from "@/assets/suolo_e_salute_logo.png";

interface Inspector {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  digitalFingerprintId: string | null;
  phoneNumber: string | null;
  profileImageUrl: string | null;
}

interface Project {
  id: string;
  projectId: string;
  projectName: string;
  projectLocation: string;
  status: string;
  companyId: string;
  projectType: 'carbon_farming' | 'renewable_energy';
  assignmentId: number;
  assignedAt: string;
  deadline: string | null;
  notes: string | null;
}

interface InspectorProjectsData {
  inspector: Inspector;
  projects: Project[];
}

function getDaysSinceAssignment(assignedAt: string): number {
  const assigned = new Date(assignedAt);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - assigned.getTime());
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
}

function getDeadlineInfo(deadline: string | null): { days: number; isOverdue: boolean } | null {
  if (!deadline) return null;
  const deadlineDate = new Date(deadline);
  const now = new Date();
  const diffTime = deadlineDate.getTime() - now.getTime();
  const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return { days, isOverdue: days < 0 };
}

function getCertificationStatus(project: Project): 'not_started' | 'in_progress' | 'completed' {
  if (project.status === 'approved') return 'completed';
  if (project.status === 'under_review' || project.status === 'submitted') return 'in_progress';
  return 'not_started';
}

export default function DirectorInspectorProjects() {
  const [searchTerm, setSearchTerm] = useState("");
  const [projectFilter, setProjectFilter] = useState<'all' | 'not_started' | 'in_progress' | 'completed'>('all');
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const { currentLanguage } = useLanguage();
  const params = useParams<{ inspectorId: string }>();
  const inspectorId = params.inspectorId;

  const { data, isLoading, error } = useQuery<InspectorProjectsData>({
    queryKey: ['/api/certification/inspectors', inspectorId, 'projects'],
    queryFn: async () => {
      const response = await fetch(`/api/certification/inspectors/${inspectorId}/projects`, {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to fetch inspector projects');
      }
      return response.json();
    },
    enabled: isAuthenticated && !!inspectorId,
  });

  const inspector = data?.inspector;
  const projects = data?.projects || [];

  const projectStats = useMemo(() => {
    const notStarted = projects.filter(p => getCertificationStatus(p) === 'not_started').length;
    const inProgress = projects.filter(p => getCertificationStatus(p) === 'in_progress').length;
    const completed = projects.filter(p => getCertificationStatus(p) === 'completed').length;
    const total = projects.length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { notStarted, inProgress, completed, total, completionRate };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    let filtered = projects;
    
    // Apply status filter
    if (projectFilter !== 'all') {
      filtered = filtered.filter(p => getCertificationStatus(p) === projectFilter);
    }
    
    // Apply search filter
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase().trim();
      filtered = filtered.filter((project) => {
        const projectName = (project.projectName || '').toLowerCase();
        const projectId = (project.projectId || '').toLowerCase();
        const location = (project.projectLocation || '').toLowerCase();
        
        return (
          projectName.includes(searchLower) ||
          projectId.includes(searchLower) ||
          location.includes(searchLower)
        );
      });
    }
    
    return filtered;
  }, [searchTerm, projects, projectFilter]);

  const handleProjectClick = (project: Project) => {
    if (project.projectType === 'renewable_energy') {
      navigate(`/renewable-energy-projects/${project.id}?from=director-inspector&inspectorId=${inspectorId}`);
    } else {
      navigate(`/carbon-farming-projects/${project.id}?from=director-inspector&inspectorId=${inspectorId}`);
    }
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
        <div className="p-6 max-w-7xl mx-auto space-y-6">
          <div className="h-10 w-48 bg-gray-200 rounded animate-pulse" />
          <div className="h-48 w-full bg-gray-200 rounded-lg animate-pulse" />
          <div className="h-96 w-full bg-gray-200 rounded-lg animate-pulse" />
        </div>
      </Layout>
    );
  }

  const inspectorName = inspector ? `${inspector.firstName || ''} ${inspector.lastName || ''}`.trim() : '';

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        {/* Back Button */}
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate('/director/inspectors')}
          className="text-gray-600 hover:text-gray-900"
          data-testid="button-back"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {currentLanguage === 'it' ? "Indietro" : "Back"}
        </Button>

        {/* Inspector Profile Card - Same style as Team Manager */}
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
                    {currentLanguage === 'it' ? "Specialista Certificazione" : "Certification Specialist"}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {currentLanguage === 'it' ? "Ispezione e Certificazione Progetti" : "Project Inspection and Certification"}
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

            {/* Inspector Info Section */}
            {inspector && (
              <div className="flex items-center gap-6 mb-6">
                <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-white shadow-lg bg-gray-100 flex items-center justify-center">
                  {inspector.profileImageUrl ? (
                    <img 
                      src={inspector.profileImageUrl} 
                      alt={inspectorName}
                      className="w-full h-full object-cover"
                      data-testid="img-inspector-profile"
                    />
                  ) : (
                    <User className="w-10 h-10 text-gray-400" />
                  )}
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-semibold text-gray-900" data-testid="text-inspector-name">
                    {inspectorName}
                  </h3>
                  <div className="flex flex-wrap items-center gap-4 mt-1 text-gray-600">
                    <span className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-emerald-600" />
                      {inspector.email}
                    </span>
                    {inspector.phoneNumber && (
                      <span className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-emerald-600" />
                        {inspector.phoneNumber}
                      </span>
                    )}
                  </div>
                  {inspector.digitalFingerprintId && (
                    <div className="flex items-center gap-2 mt-2 text-gray-500">
                      <Fingerprint className="w-4 h-4 text-emerald-600" />
                      <span className="font-mono text-sm">{inspector.digitalFingerprintId}</span>
                    </div>
                  )}
                  <div className="mt-3">
                    <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100">
                      <Award className="w-3 h-3 mr-1" />
                      {currentLanguage === 'it' ? "Ispettore Certificazione" : "Certification Inspector"}
                    </Badge>
                  </div>
                </div>
              </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-200">
              {/* Project Statistics */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-blue-600" />
                  {currentLanguage === 'it' ? "Progetti Assegnati" : "Assigned Projects"}
                </h4>
                <div className="flex flex-wrap gap-2">
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-full text-sm">
                    <PauseCircle className="w-4 h-4 text-gray-500" />
                    <span className="text-gray-700">
                      {projectStats.notStarted} {currentLanguage === 'it' ? "non iniziati" : "not started"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-100 rounded-full text-sm">
                    <PlayCircle className="w-4 h-4 text-blue-600" />
                    <span className="text-blue-700">
                      {projectStats.inProgress} {currentLanguage === 'it' ? "in corso" : "in progress"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-green-100 rounded-full text-sm">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <span className="text-green-700">
                      {projectStats.completed} {currentLanguage === 'it' ? "completati" : "completed"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Completion Progress */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                  <Award className="w-4 h-4 text-green-600" />
                  {currentLanguage === 'it' ? "Stato Certificazioni" : "Certification Status"}
                </h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">
                      {currentLanguage === 'it' ? "Completamento" : "Completion"}
                    </span>
                    <span className="font-semibold text-green-600">{projectStats.completionRate}%</span>
                  </div>
                  <Progress value={projectStats.completionRate} className="h-2" />
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>
                      <CheckCircle className="w-3 h-3 inline mr-1 text-green-500" />
                      {projectStats.completed} {currentLanguage === 'it' ? "certificati" : "certified"}
                    </span>
                    <span>
                      <PauseCircle className="w-3 h-3 inline mr-1 text-gray-400" />
                      {projectStats.total - projectStats.completed} {currentLanguage === 'it' ? "in attesa" : "pending"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Search Controls */}
        <Card className="p-4 bg-white border-l-4 border-l-emerald-500 shadow-sm">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-banking-secondary h-4 w-4" />
                <Input
                  placeholder={currentLanguage === 'it' 
                    ? "Cerca progetti per nome, ID o posizione..." 
                    : "Search projects by name, ID or location..."}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-projects"
                />
              </div>
            </div>
          </div>
          {searchTerm && (
            <div className="mt-3 text-sm text-banking-secondary">
              <strong>{currentLanguage === 'it' ? 'Risultati:' : 'Results:'}</strong> {filteredProjects.length} {currentLanguage === 'it' ? 'progetti trovati' : 'projects found'}
            </div>
          )}
        </Card>

        {/* Projects List */}
        <Card className="bg-gradient-to-r from-emerald-50 to-teal-50 border-l-4 border-l-emerald-500">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center">
                <FolderOpen className="mr-2 h-5 w-5 text-emerald-500" />
                {currentLanguage === 'it' ? 'Progetti Assegnati' : 'Assigned Projects'} ({filteredProjects.length})
              </CardTitle>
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
                  variant={projectFilter === 'not_started' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setProjectFilter('not_started')}
                  className={projectFilter === 'not_started' ? 'bg-amber-500 hover:bg-amber-600' : 'border-gray-300 text-gray-700 hover:bg-amber-50 hover:border-amber-400 hover:text-amber-700'}
                  data-testid="button-filter-not-started"
                >
                  {currentLanguage === 'it' ? 'Aperti' : 'Open'} ({projectStats.notStarted})
                </Button>
                <Button
                  variant={projectFilter === 'completed' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setProjectFilter('completed')}
                  className={projectFilter === 'completed' ? 'bg-green-600 hover:bg-green-700' : 'border-gray-300 text-gray-700 hover:bg-green-50 hover:border-green-400 hover:text-green-700'}
                  data-testid="button-filter-completed"
                >
                  {currentLanguage === 'it' ? 'Completati' : 'Completed'} ({projectStats.completed})
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {error ? (
              <p className="text-red-500 text-center py-8">
                {currentLanguage === 'it' ? 'Errore nel caricamento dei progetti' : 'Error loading projects'}
              </p>
            ) : filteredProjects.length === 0 ? (
              <p className="text-banking-secondary text-center py-8">
                {searchTerm 
                  ? (currentLanguage === 'it' ? 'Nessun progetto trovato con i criteri di ricerca' : 'No projects found with search criteria')
                  : (currentLanguage === 'it' ? 'Nessun progetto assegnato a questo ispettore' : 'No projects assigned to this inspector')}
              </p>
            ) : (
              <div className="space-y-3">
                {filteredProjects.map((project) => (
                  <div
                    key={project.id}
                    className="w-full bg-white rounded-lg border border-slate-200 hover:shadow-md hover:border-emerald-400 transition-all p-4 cursor-pointer"
                    onClick={() => handleProjectClick(project)}
                    data-testid={`row-project-${project.id}`}
                  >
                    {/* Row 1: Project Name, Type, Status, Time Indicators, Buttons */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center flex-1 gap-4">
                        <div className="flex items-center">
                          {project.projectType === 'carbon_farming' ? (
                            <Leaf className="h-5 w-5 text-emerald-500 mr-2" />
                          ) : (
                            <Zap className="h-5 w-5 text-amber-500 mr-2" />
                          )}
                          <div>
                            <p className="text-base font-semibold text-banking-text">
                              {project.projectName}
                            </p>
                            <p className="text-xs text-banking-secondary font-mono">{project.projectId}</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Project Type Badge */}
                        <Badge className={
                          project.projectType === 'carbon_farming'
                            ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                            : 'bg-amber-100 text-amber-700 border-amber-200'
                        }>
                          {project.projectType === 'carbon_farming' 
                            ? 'Carbon Farming'
                            : (currentLanguage === 'it' ? 'Energia Rinnovabile' : 'Renewable Energy')}
                        </Badge>
                        
                        {/* Certification Status Badge */}
                        {(() => {
                          const certStatus = getCertificationStatus(project);
                          return (
                            <Badge className={
                              certStatus === 'completed' ? 'bg-green-100 text-green-700 border-green-200' :
                              certStatus === 'in_progress' ? 'bg-blue-100 text-blue-700 border-blue-200' :
                              'bg-gray-100 text-gray-600 border-gray-200'
                            }>
                              {certStatus === 'completed' 
                                ? (currentLanguage === 'it' ? 'Certificato' : 'Certified')
                                : certStatus === 'in_progress'
                                  ? (currentLanguage === 'it' ? 'In Corso' : 'In Progress')
                                  : (currentLanguage === 'it' ? 'Non Iniziato' : 'Not Started')}
                            </Badge>
                          );
                        })()}
                        
                        {/* Age Indicator */}
                        {(() => {
                          const days = getDaysSinceAssignment(project.assignedAt);
                          const isOld = days > 30;
                          const isVeryOld = days > 60;
                          return (
                            <div className={`flex items-center text-xs px-2 py-1 rounded ${
                              isVeryOld ? 'bg-red-100 text-red-700' :
                              isOld ? 'bg-amber-100 text-amber-700' :
                              'bg-slate-100 text-slate-600'
                            }`}>
                              <Clock className="h-3 w-3 mr-1" />
                              {days} {currentLanguage === 'it' ? 'giorni' : 'days'}
                            </div>
                          );
                        })()}
                        
                        {/* Deadline Warning */}
                        {(() => {
                          const deadlineInfo = getDeadlineInfo(project.deadline);
                          if (!deadlineInfo) return null;
                          return (
                            <div className={`flex items-center text-xs px-2 py-1 rounded ${
                              deadlineInfo.isOverdue ? 'bg-red-100 text-red-700' :
                              deadlineInfo.days <= 7 ? 'bg-amber-100 text-amber-700' :
                              'bg-slate-100 text-slate-600'
                            }`}>
                              {deadlineInfo.isOverdue ? (
                                <>
                                  <AlertTriangle className="h-3 w-3 mr-1" />
                                  {currentLanguage === 'it' ? 'Scaduto' : 'Overdue'} {Math.abs(deadlineInfo.days)}d
                                </>
                              ) : (
                                <>
                                  <Calendar className="h-3 w-3 mr-1" />
                                  {deadlineInfo.days}d {currentLanguage === 'it' ? 'rimanenti' : 'left'}
                                </>
                              )}
                            </div>
                          );
                        })()}
                        
                        {/* Action Buttons */}
                        <Button 
                          variant="ghost" 
                          size="sm"
                          className="text-slate-600 hover:text-slate-800"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleProjectClick(project);
                          }}
                          data-testid={`button-view-${project.id}`}
                        >
                          <ExternalLink className="w-4 h-4 mr-1" />
                          {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="text-emerald-600 hover:text-emerald-800 border-emerald-200 hover:bg-emerald-50"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/certification/${project.id}?type=${project.projectType}&from=director-inspector&inspectorId=${inspectorId}`);
                          }}
                          data-testid={`button-certification-${project.id}`}
                        >
                          <ClipboardCheck className="w-4 h-4 mr-1" />
                          {currentLanguage === 'it' ? 'Certificazione' : 'Certification'}
                        </Button>
                      </div>
                    </div>
                    
                    {/* Row 2: Location and Assignment Info */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-6">
                        <div className="flex items-center text-sm text-banking-secondary">
                          <MapPin className="h-4 w-4 mr-1" />
                          {project.projectLocation}
                        </div>
                        <div className="flex items-center text-sm text-banking-secondary">
                          <Calendar className="h-4 w-4 mr-1" />
                          {currentLanguage === 'it' ? 'Assegnato:' : 'Assigned:'} {formatLocalDate(project.assignedAt)}
                        </div>
                        {project.deadline && (
                          <div className="flex items-center text-sm text-banking-secondary">
                            {currentLanguage === 'it' ? 'Scadenza:' : 'Deadline:'} {formatLocalDate(project.deadline)}
                          </div>
                        )}
                      </div>
                      {project.notes && (
                        <div className="text-sm text-slate-500 italic max-w-xs truncate">
                          {project.notes}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
