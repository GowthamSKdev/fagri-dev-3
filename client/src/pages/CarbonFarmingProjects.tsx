import { useState, useEffect } from 'react';
import { useParams, Link, useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, Leaf, Trees, Wheat, ArrowLeft, MapPin } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import farmingImage from '/wheat-closeup.jpg';

export default function CarbonFarmingProjects() {
  const { companyId } = useParams();
  const { currentLanguage } = useLanguage();
  
  // Comprehensive translations
  const t = {
    pageTitle: currentLanguage === 'it' ? 'Progetti Carbon Farming & Forestation' : 'Carbon Farming & Forestation Projects',
    backToCompany: currentLanguage === 'it' ? 'Torna all\'azienda' : 'Back to Company',
    newProject: currentLanguage === 'it' ? 'Nuovo Progetto Carbon Farming' : 'New Carbon Farming Project',
    activeProjects: currentLanguage === 'it' ? 'Progetti Attivi' : 'Active Projects',
    totalAbsorption: currentLanguage === 'it' ? 'CO₂ Assorbimento Totale' : 'Total CO₂ Absorption',
    totalSurface: currentLanguage === 'it' ? 'Superficie Totale' : 'Total Surface',
    perYear: currentLanguage === 'it' ? 'ton/anno' : 'tons/year',
    loading: currentLanguage === 'it' ? 'Caricamento...' : 'Loading...',
    noProjects: currentLanguage === 'it' ? 'Nessun progetto trovato' : 'No projects found',
    noProjectsDescription: currentLanguage === 'it' 
      ? 'Inizia il tuo viaggio verso un futuro sostenibile creando il tuo primo progetto Carbon Farming.'
      : 'Start your journey towards a sustainable future by creating your first Carbon Farming project.',
    createFirstProject: currentLanguage === 'it' ? 'Crea il Primo Progetto' : 'Create First Project',
    startJourney: currentLanguage === 'it' ? 'Inizia il Tuo Viaggio Sostenibile' : 'Start Your Sustainable Journey',
    contribute: currentLanguage === 'it' ? 'Contribuisci alla riduzione delle emissioni di CO₂' : 'Contribute to reducing CO₂ emissions',
    cropTypes: currentLanguage === 'it' ? 'Tipologie di Colture' : 'Crop Types',
    certifiedCrops: currentLanguage === 'it' ? 'Colture certificate EUFD2025-001' : 'EUFD2025-001 certified crops',
    globalStandard: currentLanguage === 'it' ? 'Standard Globale' : 'Global Standard',
    compliance: currentLanguage === 'it' ? 'Conformità completa alle normative' : 'Full regulatory compliance',
    carbonSequestration: currentLanguage === 'it' ? 'Sequestro di Carbonio' : 'Carbon Sequestration',
    measurableImpact: currentLanguage === 'it' ? 'Impatto misurabile e verificabile' : 'Measurable and verifiable impact'
  };

  const { data: projects = [], isLoading } = useQuery({
    queryKey: [`/api/companies/${companyId}/carbon-farming-projects`],
    enabled: !!companyId
  });

  if (isLoading) {
    return <div className="p-6">{t.loading}</div>;
  }

  // Type the projects array properly
  const typedProjects = projects as Array<{
    id: string;
    projectId: string;
    projectName: string;
    projectLocation: string;
    projectDurationYears: number;
    annualCO2Absorption?: string | number;
    totalSurfaceHa?: string | number;
    status: string;
  }>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-slate-50 to-blue-50">
      {/* Full-width Hero Section */}
      <div 
        className="relative overflow-hidden"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.4)), url(${farmingImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          minHeight: '280px'
        }}
      >
        <div className="container mx-auto px-6 py-8">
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
              <h1 className="text-4xl font-bold text-white mb-2">
                {t.pageTitle}
              </h1>
              <div className="text-white/90 text-lg">
                {currentLanguage === 'it' 
                  ? <>Gestione di progetti agricoli e forestali per la cattura del carbonio secondo lo standard EUFD2025-001</>
                  : <>Management of agricultural and forestry projects for carbon capture according to EUFD2025-001 standard</>
                }
              </div>
              
              {/* Statistics Row */}
              <div className="flex items-center gap-8 mt-8">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-md flex items-center justify-center">
                    <Trees className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-white/70 text-xs uppercase tracking-wide">{t.activeProjects}</p>
                    <p className="text-white text-2xl font-bold">{typedProjects.length}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-md flex items-center justify-center">
                    <Leaf className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-white/70 text-xs uppercase tracking-wide">{t.totalAbsorption}</p>
                    <p className="text-white text-2xl font-bold">
                      {typedProjects.reduce((sum, p) => sum + (parseFloat(String(p.annualCO2Absorption || '0')) || 0), 0).toFixed(1)} {t.perYear}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-md flex items-center justify-center">
                    <MapPin className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-white/70 text-xs uppercase tracking-wide">{t.totalSurface}</p>
                    <p className="text-white text-2xl font-bold">
                      {typedProjects.reduce((sum, p) => sum + (parseFloat(String(p.totalSurfaceHa || '0')) || 0), 0).toFixed(1)} Ha
                    </p>
                  </div>
                </div>
              </div>
            </div>
            
            {/* New Project Button - Now navigates to dedicated create page */}
            <div>
              <Link to={`/companies/${companyId}/carbon-farming-projects/new`}>
                <Button 
                  size="lg"
                  className="bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/40 hover:border-white/60 shadow-lg hover:shadow-xl transition-all duration-300 text-white hover:text-gray-800 font-semibold px-5 py-2.5"
                >
                  <Plus className="w-5 h-5 mr-2" />
                  {t.newProject}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="container mx-auto px-6 py-8">
        
        {/* Projects List Section */}
        <div className="grid gap-6">
          {typedProjects.length === 0 ? (
            <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
              {/* Empty State Header */}
              <div className="bg-gradient-to-r from-emerald-50/70 to-green-50/70 px-8 py-6 border-b border-emerald-100">
                <h2 className="text-xl font-semibold text-gray-900">{t.startJourney}</h2>
                <p className="text-gray-600 mt-1">{t.contribute}</p>
              </div>
              
              {/* Empty State Content */}
              <div className="p-12">
                <div className="text-center max-w-2xl mx-auto">
                  <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-emerald-50 to-green-50 rounded-lg flex items-center justify-center border border-emerald-200">
                    <Leaf className="w-10 h-10 text-emerald-600" />
                  </div>
                  
                  <h3 className="text-2xl font-bold text-gray-900 mb-3">
                    {t.noProjects}
                  </h3>
                  
                  <p className="text-gray-600 mb-8 text-lg">
                    {t.noProjectsDescription}
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                    <div className="bg-gray-50 rounded-md border border-gray-200 p-4">
                      <Trees className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                      <h4 className="font-semibold text-gray-800">{t.cropTypes}</h4>
                      <p className="text-sm text-gray-600">{t.certifiedCrops}</p>
                    </div>
                    <div className="bg-gray-50 rounded-md border border-gray-200 p-4">
                      <MapPin className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                      <h4 className="font-semibold text-gray-800">{t.globalStandard}</h4>
                      <p className="text-sm text-gray-600">{t.compliance}</p>
                    </div>
                    <div className="bg-gray-50 rounded-md border border-gray-200 p-4">
                      <Leaf className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                      <h4 className="font-semibold text-gray-800">{t.carbonSequestration}</h4>
                      <p className="text-sm text-gray-600">{t.measurableImpact}</p>
                    </div>
                  </div>
                  
                  <Link to={`/companies/${companyId}/carbon-farming-projects/new`}>
                    <Button 
                      size="lg"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm rounded-md px-6 h-12"
                    >
                      <Plus className="w-5 h-5 mr-2" />
                      {t.createFirstProject}
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            // Project cards - NOW CLICKABLE LIKE RENEWABLE ENERGY! 🔥
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {typedProjects.map((project) => (
                <div key={project.id} 
                  className="cursor-pointer" 
                  onClick={() => window.open(`/companies/${companyId}/carbon-farming-projects/new`, '_self')}
                  data-testid={`carbon-project-card-${project.id}`}>
                  <Card className="bg-white shadow-md border border-emerald-200 hover:shadow-lg transition-shadow cursor-pointer">
                    <CardHeader className="bg-emerald-50">
                      <CardTitle className="flex items-center gap-2 text-emerald-800">
                        <Trees className="w-5 h-5" />
                        {project.projectName}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                      <p className="text-sm text-gray-600 mb-4">
                        <MapPin className="w-4 h-4 inline mr-1" />
                        {project.projectLocation}
                      </p>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">
                            {currentLanguage === 'it' ? 'Durata:' : 'Duration:'}
                          </span>
                          <span className="font-medium">
                            {project.projectDurationYears} {currentLanguage === 'it' ? 'anni' : 'years'}
                          </span>
                        </div>
                        {project.annualCO2Absorption && (
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">
                              {currentLanguage === 'it' ? 'Assorbimento CO₂:' : 'CO₂ Absorption:'}
                            </span>
                            <span className="font-medium">{project.annualCO2Absorption} {t.perYear}</span>
                          </div>
                        )}
                        {project.totalSurfaceHa && (
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">
                              {currentLanguage === 'it' ? 'Superficie:' : 'Surface:'}
                            </span>
                            <span className="font-medium">{project.totalSurfaceHa} Ha</span>
                          </div>
                        )}
                      </div>
                      <Badge variant="outline" className="mt-4">
                        {project.status}
                      </Badge>
                    </CardContent>
                  </Card>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}