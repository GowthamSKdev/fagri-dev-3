import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  TreePine, 
  TrendingUp, 
  Calendar, 
  Search,
  Filter,
  Download,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  Clock,
  CheckCircle,
  AlertCircle,
  FileText
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useLanguage } from "@/contexts/LanguageContext";
import { CarbonFarmingProject } from "@shared/schema";

const translations = {
  it: {
    title: "Dashboard Progetti Carbon Farming",
    overview: "Panoramica",
    projects: "Progetti",
    analytics: "Analisi",
    totalProjects: "Progetti Totali",
    activeCO2: "CO₂ Attivo",
    exAnteProjects: "Progetti Ex-ante",
    exPostProjects: "Progetti Ex-post",
    pendingReview: "In Attesa di Revisione",
    nextReviews: "Prossime Revisioni",
    searchPlaceholder: "Cerca progetti...",
    filterByStatus: "Filtra per stato",
    filterByType: "Filtra per tipo",
    filterByYear: "Filtra per anno",
    allStatuses: "Tutti gli stati",
    allTypes: "Tutti i tipi",
    allYears: "Tutti gli anni",
    projectId: "ID Progetto",
    projectName: "Nome Progetto",
    company: "Azienda",
    type: "Tipo",
    status: "Stato",
    plannedCO2: "CO₂ Pianificato",
    actualCO2: "CO₂ Effettivo",
    progress: "Progresso",
    lastUpdate: "Ultimo Aggiornamento",
    actions: "Azioni",
    view: "Visualizza",
    export: "Esporta",
    page: "Pagina",
    of: "di",
    noProjects: "Nessun progetto trovato",
    loading: "Caricamento...",
    statusDraft: "Bozza",
    statusSubmitted: "Inviato",
    statusApproved: "Approvato",
    statusActive: "Attivo",
    statusCompleted: "Completato",
    tonnes: "tonnellate",
    hectares: "ettari",
    years: "anni"
  },
  en: {
    title: "Carbon Farming Projects Dashboard",
    overview: "Overview",
    projects: "Projects",
    analytics: "Analytics",
    totalProjects: "Total Projects",
    activeCO2: "Active CO₂",
    exAnteProjects: "Ex-ante Projects",
    exPostProjects: "Ex-post Projects",
    pendingReview: "Pending Review",
    nextReviews: "Next Reviews",
    searchPlaceholder: "Search projects...",
    filterByStatus: "Filter by status",
    filterByType: "Filter by type",
    filterByYear: "Filter by year",
    allStatuses: "All statuses",
    allTypes: "All types",
    allYears: "All years",
    projectId: "Project ID",
    projectName: "Project Name",
    company: "Company",
    type: "Type",
    status: "Status",
    plannedCO2: "Planned CO₂",
    actualCO2: "Actual CO₂",
    progress: "Progress",
    lastUpdate: "Last Update",
    actions: "Actions",
    view: "View",
    export: "Export",
    page: "Page",
    of: "of",
    noProjects: "No projects found",
    loading: "Loading...",
    statusDraft: "Draft",
    statusSubmitted: "Submitted",
    statusApproved: "Approved",
    statusActive: "Active",
    statusCompleted: "Completed",
    tonnes: "tonnes",
    hectares: "hectares",
    years: "years"
  }
};

export default function CarbonFarmingDashboard() {
  const { language } = useLanguage();
  const t = translations[language as 'it' | 'en'] || translations.it;
  
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;
  
  // Fetch dashboard data
  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ["/api/carbon-farming/dashboard", statusFilter, typeFilter, yearFilter, searchTerm, currentPage],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
        ...(searchTerm && { search: searchTerm }),
        ...(statusFilter !== "all" && { status: statusFilter }),
        ...(typeFilter !== "all" && { type: typeFilter }),
        ...(yearFilter !== "all" && { year: yearFilter })
      });
      
      const response = await fetch(`/api/carbon-farming/dashboard?${params}`);
      if (!response.ok) throw new Error("Failed to fetch dashboard data");
      return response.json();
    }
  });
  
  const getStatusBadge = (status: string) => {
    const statusColors = {
      draft: "bg-gray-100 text-gray-700",
      submitted: "bg-blue-100 text-blue-700",
      approved: "bg-green-100 text-green-700",
      active: "bg-emerald-100 text-emerald-700",
      completed: "bg-purple-100 text-purple-700"
    };
    
    const statusLabels = {
      draft: t.statusDraft,
      submitted: t.statusSubmitted,
      approved: t.statusApproved,
      active: t.statusActive,
      completed: t.statusCompleted
    };
    
    return (
      <Badge className={statusColors[status as keyof typeof statusColors] || "bg-gray-100"}>
        {statusLabels[status as keyof typeof statusLabels] || status}
      </Badge>
    );
  };
  
  const formatCO2Value = (value: number | null) => {
    if (!value) return "-";
    return `${value.toFixed(2)} ${t.tonnes}`;
  };
  
  const calculateProgress = (planned: number | null, actual: number | null) => {
    if (!planned || !actual) return 0;
    return Math.min(100, Math.round((actual / planned) * 100));
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <p className="text-gray-500">{t.loading}</p>
        </div>
      </div>
    );
  }

  const { projects = [], stats = {}, totalPages = 1 } = dashboardData || {};

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <TreePine className="w-8 h-8 text-green-600" />
          {t.title}
        </h1>
        <Button className="bg-green-600 hover:bg-green-700">
          <Download className="w-4 h-4 mr-2" />
          {t.export}
        </Button>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">{t.overview}</TabsTrigger>
          <TabsTrigger value="projects">{t.projects}</TabsTrigger>
          <TabsTrigger value="analytics">{t.analytics}</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">
                  {t.totalProjects}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalProjects || 0}</div>
                <p className="text-xs text-gray-500 mt-1">
                  {stats.activeProjects || 0} {t.statusActive.toLowerCase()}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">
                  {t.activeCO2}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {formatCO2Value(stats.totalCO2 || 0)}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {stats.totalHectares || 0} {t.hectares}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">
                  {t.exAnteProjects} / {t.exPostProjects}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div className="text-2xl font-bold">{stats.exAnteProjects || 0}</div>
                  <div className="text-2xl font-bold text-blue-600">{stats.exPostProjects || 0}</div>
                </div>
                <div className="flex gap-2 mt-1">
                  <Badge variant="outline" className="text-xs">Ex-ante</Badge>
                  <Badge variant="outline" className="text-xs">Ex-post</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">
                  {t.pendingReview}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-600">
                  {stats.pendingReviews || 0}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {t.nextReviews}: {stats.nextReviewDate || "-"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <CheckCircle className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <p className="font-semibold">{stats.verifiedProjects || 0}</p>
                    <p className="text-sm text-gray-500">Progetti Verificati</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-orange-100 rounded-lg">
                    <Clock className="w-6 h-6 text-orange-600" />
                  </div>
                  <div>
                    <p className="font-semibold">{stats.upcomingReviews || 0}</p>
                    <p className="text-sm text-gray-500">Revisioni Prossime</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <FileText className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-semibold">{stats.reportsGenerated || 0}</p>
                    <p className="text-sm text-gray-500">Report Generati</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Projects Tab */}
        <TabsContent value="projects" className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder={t.searchPlaceholder}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={t.filterByStatus} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.allStatuses}</SelectItem>
                <SelectItem value="draft">{t.statusDraft}</SelectItem>
                <SelectItem value="submitted">{t.statusSubmitted}</SelectItem>
                <SelectItem value="approved">{t.statusApproved}</SelectItem>
                <SelectItem value="active">{t.statusActive}</SelectItem>
                <SelectItem value="completed">{t.statusCompleted}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={t.filterByType} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.allTypes}</SelectItem>
                <SelectItem value="erbacee">Erbacee</SelectItem>
                <SelectItem value="arboree">Arboree</SelectItem>
                <SelectItem value="agroforestali">Agroforestali</SelectItem>
              </SelectContent>
            </Select>

            <Select value={yearFilter} onValueChange={setYearFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={t.filterByYear} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.allYears}</SelectItem>
                <SelectItem value="2024">2024</SelectItem>
                <SelectItem value="2025">2025</SelectItem>
                <SelectItem value="2026">2026</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Projects Table */}
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t.projectId}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t.projectName}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t.status}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t.plannedCO2}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t.actualCO2}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t.progress}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t.lastUpdate}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t.actions}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {projects.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                          {t.noProjects}
                        </td>
                      </tr>
                    ) : (
                      projects.map((project: any) => (
                        <tr key={project.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                            {project.projectId}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                            {project.projectName}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm">
                            {getStatusBadge(project.status)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                            {formatCO2Value(project.annualCO2Absorption)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                            {formatCO2Value(project.actualCO2)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-gray-200 rounded-full h-2">
                                <div 
                                  className="bg-green-600 h-2 rounded-full"
                                  style={{ width: `${calculateProgress(project.annualCO2Absorption, project.actualCO2)}%` }}
                                />
                              </div>
                              <span className="text-xs text-gray-600">
                                {calculateProgress(project.annualCO2Absorption, project.actualCO2)}%
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                            {project.lastUpdateDate 
                              ? format(new Date(project.lastUpdateDate), "dd/MM/yyyy", { locale: it })
                              : "-"
                            }
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                window.history.pushState({}, '', `/companies/${project.companyId}/carbon-farming-projects/${project.id}`);
                                window.dispatchEvent(new PopStateEvent('popstate'));
                              }}
                            >
                              {t.view}
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              
              {/* Pagination */}
              <div className="px-4 py-3 border-t flex items-center justify-between">
                <p className="text-sm text-gray-700">
                  {t.page} {currentPage} {t.of} {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Analisi Dettagliata
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-500">Grafici e analisi avanzate saranno disponibili qui.</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}