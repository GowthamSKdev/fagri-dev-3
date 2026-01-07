import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ListChecks, Leaf, Zap, Calendar, ClipboardCheck, Award, User, ExternalLink, Building, PlayCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { format } from "date-fns";

interface TeamProject {
  assignmentId: string;
  projectId: string;
  projectType: string;
  status: string;
  assignedAt: string;
  deadline?: string;
  inspectorId: string;
  inspectorFirstName: string;
  inspectorLastName: string;
  isOwnProject: boolean;
  displayName: string;
  projectCode: string;
  region?: string;
  companyName?: string;
}

interface TeamProjectsData {
  projects: TeamProject[];
  hasTeam: boolean;
}

export default function MyAssignments() {
  const { t, currentLanguage } = useLanguage();
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const { data, isLoading } = useQuery<TeamProjectsData>({
    queryKey: ['/api/certification/my-team-projects'],
  });

  const projects = data?.projects || [];
  const hasTeam = data?.hasTeam ?? false;

  const ownProjects = projects.filter(p => p.isOwnProject);
  const colleagueProjects = projects.filter(p => !p.isOwnProject);

  const cfCount = projects.filter(p => p.projectType === 'carbon_farming').length;
  const reCount = projects.filter(p => p.projectType === 'renewable_energy').length;

  const handleViewProject = (e: React.MouseEvent, project: TeamProject) => {
    e.stopPropagation();
    if (project.projectType === 'renewable_energy') {
      navigate(`/renewable-energy-projects/${project.projectId}?from=inspector-dashboard`);
    } else {
      navigate(`/carbon-farming-projects/${project.projectId}?from=inspector-dashboard`);
    }
  };

  const handleStartCertification = (e: React.MouseEvent, project: TeamProject) => {
    e.stopPropagation();
    navigate(`/certification/audit/${project.projectId}?type=${project.projectType}`);
  };

  const getUserDisplayName = () => {
    const firstName = (user as any)?.firstName?.trim() || '';
    const lastName = (user as any)?.lastName?.trim() || '';
    if (firstName || lastName) {
      return `${firstName} ${lastName}`.trim();
    }
    return 'Inspector';
  };

  return (
    <Layout>
      <div className="space-y-6">
        {/* Hero Image Header with Frosted Glass */}
        <div className="relative -mx-6 -mt-6 mb-2 overflow-hidden">
          <div 
            className="absolute inset-0 bg-cover bg-bottom"
            style={{ backgroundImage: `url(/mountain-lake-hero.jpg)` }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-blue-900/50 to-blue-800/40" />
          </div>
          
          <div className="relative z-10 px-8 py-8">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-4">
                <div className="p-3 bg-white/20 backdrop-blur-sm rounded-xl">
                  <ClipboardCheck className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white">
                    {currentLanguage === 'it' ? 'I Miei Incarichi' : 'My Assignments'}
                  </h1>
                  <p className="text-white/80 text-sm">
                    {currentLanguage === 'it' ? 'Benvenuto' : 'Welcome'}, {getUserDisplayName()}
                  </p>
                </div>
              </div>
            </div>

            {/* Frosted Glass Stats Cards */}
            <div className="grid grid-cols-3 gap-4 max-w-lg">
              <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-xl p-4 text-center shadow-lg">
                <Leaf className="w-5 h-5 text-white mx-auto mb-2" />
                <div className="text-2xl font-bold text-white">
                  {isLoading ? '...' : cfCount}
                </div>
                <div className="text-xs text-white/80">Carbon Farming</div>
              </div>
              <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-xl p-4 text-center shadow-lg">
                <Zap className="w-5 h-5 text-white mx-auto mb-2" />
                <div className="text-2xl font-bold text-white">
                  {isLoading ? '...' : reCount}
                </div>
                <div className="text-xs text-white/80">{t('renewableEnergy')}</div>
              </div>
              <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-xl p-4 text-center shadow-lg">
                <Award className="w-5 h-5 text-white mx-auto mb-2" />
                <div className="text-2xl font-bold text-white">
                  {isLoading ? '...' : projects.length}
                </div>
                <div className="text-xs text-white/80">
                  {currentLanguage === 'it' ? 'Totale' : 'Total'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {isLoading ? (
          <Card className="bg-white shadow-sm border border-gray-100">
            <CardContent className="py-12 text-center">
              <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-3" />
              <p className="text-gray-500">
                {currentLanguage === 'it' ? 'Caricamento progetti...' : 'Loading projects...'}
              </p>
            </CardContent>
          </Card>
        ) : projects.length === 0 ? (
          <Card className="bg-white shadow-sm border border-gray-100">
            <CardContent className="py-12 text-center">
              <ListChecks className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">
                {currentLanguage === 'it' ? 'Nessun progetto assegnato al momento' : 'No assigned projects at the moment'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {ownProjects.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                  {currentLanguage === 'it' ? 'I Miei Progetti' : 'My Projects'} ({ownProjects.length})
                </h2>
                <div className="grid gap-4">
                  {ownProjects.map((project) => (
                    <Card 
                      key={project.assignmentId} 
                      className="bg-white shadow-sm border border-gray-200 hover:shadow-md transition-shadow"
                      data-testid={`card-project-${project.assignmentId}`}
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${
                              project.projectType === 'carbon_farming' 
                                ? 'bg-emerald-50' 
                                : 'bg-blue-50'
                            }`}>
                              {project.projectType === 'carbon_farming' ? (
                                <Leaf className="w-5 h-5 text-emerald-500" />
                              ) : (
                                <Building className="w-5 h-5 text-blue-500" />
                              )}
                            </div>
                            <div>
                              <CardTitle className="text-base font-semibold text-gray-900">
                                {project.projectCode}
                              </CardTitle>
                              <p className="text-sm text-gray-500">{project.displayName}</p>
                            </div>
                          </div>
                          <Badge className="bg-blue-50 text-blue-700 border border-blue-200">
                            {currentLanguage === 'it' ? 'Mio' : 'Mine'}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-2 pb-3">
                        <div className="flex items-center gap-6 text-sm text-gray-600">
                          {project.companyName && (
                            <div className="flex items-center gap-2">
                              <Building className="w-4 h-4" />
                              <span>{project.companyName}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4" />
                            <span>
                              {currentLanguage === 'it' ? 'Assegnato' : 'Assigned'}: {format(new Date(project.assignedAt), 'dd/MM/yyyy')}
                            </span>
                          </div>
                          {project.deadline && (
                            <div className="flex items-center gap-2">
                              <Calendar className="w-4 h-4 text-amber-500" />
                              <span>
                                {currentLanguage === 'it' ? 'Scadenza' : 'Deadline'}: {format(new Date(project.deadline), 'dd/MM/yyyy')}
                              </span>
                            </div>
                          )}
                        </div>
                      </CardContent>
                      <CardFooter className="pt-0 pb-4 flex justify-end gap-3">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={(e) => handleViewProject(e, project)}
                          className="text-gray-600 border-gray-300 hover:bg-gray-50"
                          data-testid={`btn-view-project-${project.assignmentId}`}
                        >
                          <ExternalLink className="w-4 h-4 mr-1.5" />
                          {currentLanguage === 'it' ? 'Vedi Progetto' : 'View Project'}
                        </Button>
                        <Button 
                          size="sm"
                          onClick={(e) => handleStartCertification(e, project)}
                          className="bg-blue-600 hover:bg-blue-700 text-white"
                          data-testid={`btn-start-certification-${project.assignmentId}`}
                        >
                          <PlayCircle className="w-4 h-4 mr-1.5" />
                          {currentLanguage === 'it' ? 'Inizia Certificazione' : 'Start Certification'}
                        </Button>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {colleagueProjects.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                  {currentLanguage === 'it' ? 'Progetti dei Colleghi' : 'Colleague Projects'} ({colleagueProjects.length})
                </h2>
                <div className="grid gap-3">
                  {colleagueProjects.map((project) => (
                    <Card 
                      key={project.assignmentId} 
                      className="bg-white shadow-sm border border-gray-100"
                      data-testid={`card-colleague-project-${project.assignmentId}`}
                    >
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${
                              project.projectType === 'carbon_farming' 
                                ? 'bg-emerald-50' 
                                : 'bg-blue-50'
                            }`}>
                              {project.projectType === 'carbon_farming' ? (
                                <Leaf className="w-4 h-4 text-emerald-500" />
                              ) : (
                                <Building className="w-4 h-4 text-blue-500" />
                              )}
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{project.projectCode}</p>
                              <p className="text-xs text-gray-500">{project.companyName || project.displayName}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <div className="flex items-center gap-1.5 text-sm text-gray-600">
                                <User className="w-3.5 h-3.5" />
                                <span>{project.inspectorFirstName} {project.inspectorLastName}</span>
                              </div>
                              <p className="text-xs text-gray-400">
                                {format(new Date(project.assignedAt), 'dd/MM/yyyy')}
                              </p>
                            </div>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={(e) => handleViewProject(e, project)}
                              className="text-gray-500 hover:text-gray-700"
                              data-testid={`btn-view-colleague-project-${project.assignmentId}`}
                            >
                              <ExternalLink className="w-4 h-4 mr-1" />
                              {currentLanguage === 'it' ? 'Vedi' : 'View'}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
