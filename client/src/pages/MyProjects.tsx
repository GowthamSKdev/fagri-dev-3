import { useQuery } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sprout, MapPin, Calendar, DollarSign } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";

export default function MyProjects() {
  const { t, currentLanguage } = useLanguage();
  const { user } = useAuth();

  // Fetch only projects created by this team member
  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['/api/my-projects', user?.email],
    enabled: !!user?.email
  });

  if (isLoading) {
    return (
      <Layout>
        <div className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-slate-200 rounded w-64"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1,2,3].map(i => (
                <div key={i} className="h-48 bg-slate-200 rounded-lg"></div>
              ))}
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {currentLanguage === 'it' ? 'I Miei Progetti' : 'My Projects'}
            </h1>
            <p className="text-slate-600">
              {currentLanguage === 'it' ? 'Progetti CO2 che hai creato' : 'CO2 projects you have created'}
            </p>
          </div>
          <Badge variant="secondary">
            {(projects as any[])?.length || 0} {currentLanguage === 'it' ? 'Progetti' : 'Projects'}
          </Badge>
        </div>

        {(projects as any[])?.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Sprout className="w-16 h-16 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">
                {currentLanguage === 'it' ? 'Nessun Progetto Ancora' : 'No Projects Yet'}
              </h3>
              <p className="text-slate-600 mb-4">
                {currentLanguage === 'it' ? 'Non hai ancora creato nessun progetto CO2.' : 'You have not created any CO2 projects yet.'}
              </p>
              <p className="text-sm text-slate-500">
                {currentLanguage === 'it' ? 'Prima registra una azienda per creare progetti.' : 'First register a company to create projects.'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(projects as any[])?.map((project: any) => (
              <Card key={project.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-2">
                      <Sprout className="w-5 h-5 text-green-600" />
                      <CardTitle className="text-lg">{project.name}</CardTitle>
                    </div>
                    <Badge variant={project.status === 'active' ? 'default' : 'secondary'}>
                      {project.status}
                    </Badge>
                  </div>
                  <CardDescription>
                    {project.type}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm text-slate-600">
                    <div className="flex items-center space-x-2">
                      <MapPin className="w-4 h-4" />
                      <span>{project.location}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <DollarSign className="w-4 h-4" />
                      <span>€{project.estimatedCost?.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Calendar className="w-4 h-4" />
                      <span>{currentLanguage === 'it' ? 'Creato:' : 'Created:'} {new Date(project.createdAt).toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-GB')}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}