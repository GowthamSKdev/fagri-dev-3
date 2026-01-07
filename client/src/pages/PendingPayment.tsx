import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Zap, Search, Filter, Calendar, MapPin, Euro, CheckCircle, Building, User, Factory } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useDebounce } from '@/hooks/useDebounce';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/hooks/useAuth';
import { Layout } from '@/components/Layout';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

export default function PendingPayment() {
  const { t, currentLanguage } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [currentPage, setCurrentPage] = React.useState(1);
  const itemsPerPage = 10;
  
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // Fetch pending payment PROJECTS (not companies!)
  const { data, isLoading, error } = useQuery({
    queryKey: ['/api/projects-pending-payment', currentPage, debouncedSearchQuery],
    queryFn: async () => {
      const params = new URLSearchParams({
        limit: itemsPerPage.toString(),
        offset: ((currentPage - 1) * itemsPerPage).toString(),
        ...(debouncedSearchQuery && { search: debouncedSearchQuery })
      });
      
      const response = await fetch(`/api/projects-pending-payment?${params}`);
      if (!response.ok) throw new Error('Failed to fetch pending payment projects');
      return response.json();
    },
  });

  // Mutation for confirming payment
  const confirmPaymentMutation = useMutation({
    mutationFn: async ({ projectId, projectType }: { projectId: string; projectType: string }) => {
      const endpoint = `/api/${projectType === 'renewable_energy' ? 'renewable-energy' : 'carbon-farming'}-projects/${projectId}/confirm-payment`;
      return apiRequest('POST', endpoint, {
        paymentDate: new Date().toISOString(),
        paymentReference: `PAY-${Date.now()}`,
      });
    },
    onSuccess: () => {
      toast({
        title: currentLanguage === 'it' ? "Pagamento Confermato" : "Payment Confirmed",
        description: currentLanguage === 'it' 
          ? "Il pagamento del progetto è stato confermato con successo" 
          : "Project payment has been confirmed successfully",
        variant: "default",
      });
      // Refresh the projects list
      queryClient.invalidateQueries({ queryKey: ['/api/projects-pending-payment'] });
    },
    onError: (error) => {
      toast({
        title: currentLanguage === 'it' ? "Errore" : "Error",
        description: currentLanguage === 'it' 
          ? "Errore durante la conferma del pagamento" 
          : "Error confirming payment",
        variant: "destructive",
      });
    },
  });

  const projects = data?.projects || [];
  const totalProjects = data?.total || 0;
  const totalPages = Math.ceil(totalProjects / itemsPerPage);

  // Reset to first page when search changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchQuery]);

  const handleConfirmPayment = (projectId: string, projectType: string) => {
    confirmPaymentMutation.mutate({ projectId, projectType });
  };

  const getProjectTypeIcon = (projectType: string) => {
    switch (projectType) {
      case 'renewable_energy':
        return <Zap className="w-5 h-5 text-green-600" />;
      case 'carbon_farming':
        return <Factory className="w-5 h-5 text-blue-600" />;
      default:
        return <Building className="w-5 h-5 text-gray-600" />;
    }
  };

  const getProjectTypeLabel = (projectType: string) => {
    if (currentLanguage === 'it') {
      return projectType === 'renewable_energy' ? 'Energia Rinnovabile' : 'Carbon Farming';
    }
    return projectType === 'renewable_energy' ? 'Renewable Energy' : 'Carbon Farming';
  };

  const getPlantTypeLabel = (plantType: string) => {
    const translations = {
      'solare_fotovoltaico': currentLanguage === 'it' ? 'Solare Fotovoltaico' : 'Solar Photovoltaic',
      'eolico': currentLanguage === 'it' ? 'Eolico' : 'Wind',
      'idroelettrico': currentLanguage === 'it' ? 'Idroelettrico' : 'Hydroelectric',
      'biomasse': currentLanguage === 'it' ? 'Biomasse' : 'Biomass',
      'geotermico': currentLanguage === 'it' ? 'Geotermico' : 'Geothermal',
      'marino': currentLanguage === 'it' ? 'Marino' : 'Marine',
      'idrogeno': currentLanguage === 'it' ? 'Idrogeno' : 'Hydrogen'
    };
    return translations[plantType] || plantType;
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="space-y-6">
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-yellow-500 mx-auto"></div>
            <p className="mt-4 text-slate-600">
              {currentLanguage === 'it' ? 'Caricamento progetti in attesa...' : 'Loading pending projects...'}
            </p>
          </div>
        </div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout>
        <div className="text-center py-12">
          <div className="text-red-500 mb-4">⚠️ {currentLanguage === 'it' ? 'Errore nel caricamento dei progetti' : 'Error loading projects'}</div>
          <Button onClick={() => window.location.reload()}>
            {currentLanguage === 'it' ? 'Riprova' : 'Retry'}
          </Button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-yellow-100 p-3 rounded-full">
                <Euro className="w-8 h-8 text-yellow-600" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-yellow-900">
                  {currentLanguage === 'it' ? 'Pagamenti Pendenti' : 'Pending Payment'}
                </h1>
                <p className="text-yellow-700">
                  {currentLanguage === 'it' 
                    ? 'Progetti in attesa di conferma pagamento'
                    : 'Projects waiting for payment confirmation'
                  }
                </p>
              </div>
            </div>
            <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300">
              {totalProjects} {currentLanguage === 'it' ? 'Pendenti' : 'Pending'}
            </Badge>
          </div>
        </div>

        {/* Search */}
        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder={currentLanguage === 'it' 
                ? "Cerca per nome progetto, azienda, o rappresentante..." 
                : "Search by project name, company, or representative..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
            />
          </div>
          <Button variant="outline" className="flex items-center gap-2">
            <Filter className="w-4 h-4" />
            {currentLanguage === 'it' ? 'Filtro' : 'Filter'}
          </Button>
        </div>

        {/* Projects List */}
        <div className="space-y-4">
          {projects.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Euro className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {currentLanguage === 'it' ? 'Nessun progetto in attesa' : 'No pending projects'}
                </h3>
                <p className="text-gray-500">
                  {currentLanguage === 'it' 
                    ? 'Tutti i pagamenti sono stati confermati' 
                    : 'All payments have been confirmed'
                  }
                </p>
              </CardContent>
            </Card>
          ) : (
            projects.map((project: any) => (
              <Card key={project.id} className="border border-yellow-200 hover:shadow-md transition-shadow">
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      {getProjectTypeIcon(project.projectType)}
                      <div>
                        <CardTitle className="text-xl text-gray-900">{project.projectName}</CardTitle>
                        <div className="flex items-center gap-4 mt-1 text-sm text-gray-600">
                          <span className="flex items-center gap-1">
                            <Building className="w-4 h-4" />
                            {project.company.companyName}
                          </span>
                          <span>P.IVA: {project.company.partitaIva}</span>
                        </div>
                      </div>
                    </div>
                    <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">
                      {currentLanguage === 'it' ? 'PAGAMENTO PENDENTE' : 'PENDING PAYMENT'}
                    </Badge>
                  </div>
                </CardHeader>
                
                <CardContent className="pt-0">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                    {/* Project Details */}
                    <div className="space-y-2">
                      <h4 className="font-medium text-gray-900">
                        {currentLanguage === 'it' ? 'Dettagli Progetto' : 'Project Details'}
                      </h4>
                      <div className="text-sm text-gray-600 space-y-1">
                        <p><strong>{currentLanguage === 'it' ? 'Tipo:' : 'Type:'}</strong> {getProjectTypeLabel(project.projectType)}</p>
                        {project.plantType && (
                          <p><strong>{currentLanguage === 'it' ? 'Impianto:' : 'Plant:'}</strong> {getPlantTypeLabel(project.plantType)}</p>
                        )}
                        {project.plantPowerKw && (
                          <p><strong>{currentLanguage === 'it' ? 'Potenza:' : 'Power:'}</strong> {project.plantPowerKw} KW</p>
                        )}
                        {project.projectDurationYears && (
                          <p><strong>{currentLanguage === 'it' ? 'Durata:' : 'Duration:'}</strong> {project.projectDurationYears} {currentLanguage === 'it' ? 'anni' : 'years'}</p>
                        )}
                      </div>
                    </div>

                    {/* CO2 & Costs */}
                    <div className="space-y-2">
                      <h4 className="font-medium text-gray-900">
                        {currentLanguage === 'it' ? 'CO₂ & Costi' : 'CO₂ & Costs'}
                      </h4>
                      <div className="text-sm text-gray-600 space-y-1">
                        {project.estimatedTotalCo2Tons && (
                          <p><strong>CO₂ {currentLanguage === 'it' ? 'Totale:' : 'Total:'}</strong> {project.estimatedTotalCo2Tons.toFixed(2)} t</p>
                        )}
                        {project.estimatedAnnualCo2Tons && (
                          <p><strong>CO₂ {currentLanguage === 'it' ? 'Annuale:' : 'Annual:'}</strong> {project.estimatedAnnualCo2Tons.toFixed(2)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</p>
                        )}
                        {project.estimatedCostEur && (
                          <p><strong>{currentLanguage === 'it' ? 'Costo:' : 'Cost:'}</strong> €{project.estimatedCostEur.toLocaleString()}</p>
                        )}
                      </div>
                    </div>

                    {/* Company Contact */}
                    <div className="space-y-2">
                      <h4 className="font-medium text-gray-900">
                        {currentLanguage === 'it' ? 'Contatto' : 'Contact'}
                      </h4>
                      <div className="text-sm text-gray-600 space-y-1">
                        <p className="flex items-center gap-1">
                          <User className="w-4 h-4" />
                          {project.company.representativeFirstName} {project.company.representativeLastName}
                        </p>
                        <p className="flex items-center gap-1 text-xs text-gray-500">
                          <Calendar className="w-3 h-3" />
                          {currentLanguage === 'it' ? 'Creato:' : 'Created:'} {new Date(project.createdAt).toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-GB')}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="flex justify-end pt-4 border-t border-gray-100">
                    <Button 
                      onClick={() => handleConfirmPayment(project.id, project.projectType)}
                      disabled={confirmPaymentMutation.isPending}
                      className="bg-green-600 hover:bg-green-700 text-white flex items-center gap-2"
                      data-testid={`button-confirm-payment-${project.id}`}
                    >
                      <CheckCircle className="w-4 h-4" />
                      {confirmPaymentMutation.isPending 
                        ? (currentLanguage === 'it' ? 'Confermando...' : 'Confirming...')
                        : (currentLanguage === 'it' ? 'Conferma Pagamento' : 'Confirm Payment')
                      }
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-2">
            <Button
              variant="outline"
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
            >
              {currentLanguage === 'it' ? 'Precedente' : 'Previous'}
            </Button>
            
            <span className="flex items-center px-4 py-2 text-sm text-gray-600">
              {currentLanguage === 'it' ? 'Pagina' : 'Page'} {currentPage} {currentLanguage === 'it' ? 'di' : 'of'} {totalPages}
            </span>
            
            <Button
              variant="outline"
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
            >
              {currentLanguage === 'it' ? 'Successiva' : 'Next'}
            </Button>
          </div>
        )}
      </div>
    </Layout>
  );
}