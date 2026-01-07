import { useState, useMemo } from "react";
import { Search, X, Users, Key, Loader2, User } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";

interface TeamMember {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  digitalFingerprintId: string | null;
  role: string;
  phoneNumber?: string;
  profileImageUrl?: string | null;
  assignedAt?: string;
}

interface Manager {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  digitalFingerprintId?: string;
  profileImageUrl?: string;
}

interface TeamData {
  colleagues: TeamMember[];
  manager: Manager | null;
  message?: string;
  isManager?: boolean;
}

export default function InspectorMyTeam() {
  const [searchTerm, setSearchTerm] = useState("");
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const { currentLanguage } = useLanguage();

  const { data, isLoading } = useQuery<TeamData>({
    queryKey: ['/api/certification/my-team'],
    enabled: isAuthenticated,
  });

  const colleagues = data?.colleagues || [];
  const manager = data?.manager;
  const isManager = data?.isManager || false;

  const filteredMembers = useMemo(() => {
    if (!searchTerm.trim()) return colleagues;
    
    const searchLower = searchTerm.toLowerCase().trim();
    
    return colleagues.filter((member) => {
      const fullName = `${member.firstName || ''} ${member.lastName || ''}`.toLowerCase();
      const digitalFingerprint = (member.digitalFingerprintId || '').toLowerCase();
      const email = (member.email || '').toLowerCase();
      
      return (
        fullName.includes(searchLower) ||
        digitalFingerprint.includes(searchLower) ||
        email.includes(searchLower)
      );
    });
  }, [searchTerm, colleagues]);

  if (!isAuthenticated) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-96">
          <div className="text-banking-secondary">Redirecting...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      {/* Hero Image Header with Frosted Glass */}
      <div className="relative -mx-6 -mt-6 mb-8 overflow-hidden">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(/mountain-lake-hero.jpg)` }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-blue-900/40 to-blue-800/30" />
        </div>
        
        <div className="relative z-10 px-8 py-10">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">
                {isManager 
                  ? (currentLanguage === 'it' ? 'I Miei Ispettori' : 'My Inspectors')
                  : (currentLanguage === 'it' ? 'Il Mio Team' : 'My Team')}
              </h1>
              <p className="text-white/80">
                {isManager
                  ? (currentLanguage === 'it' ? 'Ispettori assegnati alla tua regione' : 'Inspectors assigned to your region')
                  : (currentLanguage === 'it' ? 'I tuoi colleghi nel team di certificazione' : 'Your certification team colleagues')}
              </p>
            </div>
            <Button 
              variant="outline"
              onClick={() => navigate('/')}
              className="bg-white/10 hover:bg-white/20 text-white border-white/30 backdrop-blur-sm"
              data-testid="button-back-dashboard"
            >
              {currentLanguage === 'it' ? 'Torna al Dashboard' : 'Back to Dashboard'}
            </Button>
          </div>
          
          {/* Frosted Glass Stats Card */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-xl p-4 shadow-lg">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-white/30 backdrop-blur-sm flex items-center justify-center">
                  <Users className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-3xl font-bold text-white">{colleagues.length}</p>
                  <p className="text-sm text-white/80">
                    {isManager 
                      ? (currentLanguage === 'it' ? 'Ispettori' : 'Inspectors')
                      : (currentLanguage === 'it' ? 'Membri Team' : 'Team Members')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {!isManager && manager && (
        <Card className="mb-6 bg-gradient-to-r from-blue-50 to-indigo-50 border-l-4 border-l-blue-500">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center text-blue-800">
              <Users className="mr-2 h-5 w-5 text-blue-500" />
              {currentLanguage === 'it' ? 'Il Tuo Manager' : 'Your Manager'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                {manager.profileImageUrl ? (
                  <img 
                    src={manager.profileImageUrl} 
                    alt={`${manager.firstName} ${manager.lastName}`}
                    className="w-10 h-10 rounded-full object-cover border-2 border-blue-200 mr-3"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-blue-200 flex items-center justify-center mr-3">
                    <User className="w-5 h-5 text-blue-700" />
                  </div>
                )}
                <div>
                  <p className="text-base font-semibold text-banking-text">
                    {manager.firstName} {manager.lastName}
                  </p>
                  <p className="text-xs text-banking-secondary">{manager.email}</p>
                </div>
              </div>
              {manager.digitalFingerprintId && (
                <div className="flex items-center">
                  <Key className="h-4 w-4 text-blue-600 mr-2" />
                  <span className="text-sm font-mono bg-blue-600 text-white px-3 py-1 rounded">
                    {manager.digitalFingerprintId}
                  </span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="mb-6">
        <Card className="p-4 bg-white border border-gray-200 shadow-sm rounded-xl">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-banking-secondary h-4 w-4" />
                <Input
                  placeholder={currentLanguage === 'it' 
                    ? "Cerca per nome, Digital Fingerprint o email..." 
                    : "Search by name, Digital Fingerprint or email..."}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-10"
                  data-testid="input-search-team"
                />
                {searchTerm && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSearchTerm("")}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>
          </div>
          {searchTerm && (
            <div className="mt-3 text-sm text-banking-secondary">
              <strong>{currentLanguage === 'it' ? 'Risultati:' : 'Results:'}</strong> {filteredMembers.length} {currentLanguage === 'it' ? 'membri trovati' : 'members found'}
            </div>
          )}
        </Card>
      </div>

      <Card className="bg-white border border-gray-200 shadow-sm rounded-xl">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center text-gray-900">
            <Users className="mr-2 h-5 w-5 text-blue-600" />
            {isManager 
              ? (currentLanguage === 'it' ? 'Ispettori Assegnati' : 'Assigned Inspectors')
              : (currentLanguage === 'it' ? 'Colleghi' : 'Colleagues')} ({filteredMembers.length})
            {searchTerm && colleagues.length !== filteredMembers.length && (
              <span className="ml-2 text-sm text-gray-500 font-normal">
                ({currentLanguage === 'it' ? 'di' : 'of'} {colleagues.length} {currentLanguage === 'it' ? 'totali' : 'total'})
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
              <span className="ml-2 text-banking-secondary">
                {currentLanguage === 'it' ? 'Caricamento...' : 'Loading...'}
              </span>
            </div>
          ) : !isManager && !manager ? (
            <p className="text-banking-secondary text-center py-8">
              {currentLanguage === 'it' 
                ? 'Non sei ancora stato assegnato a un team. Contatta il direttore della certificazione.'
                : 'You have not been assigned to a team yet. Please contact the certification director.'}
            </p>
          ) : filteredMembers.length === 0 ? (
            <p className="text-banking-secondary text-center py-8">
              {searchTerm 
                ? (currentLanguage === 'it' ? 'Nessun membro trovato con i criteri di ricerca' : 'No members found with search criteria')
                : isManager
                  ? (currentLanguage === 'it' ? 'Nessun ispettore assegnato' : 'No inspectors assigned')
                  : (currentLanguage === 'it' ? 'Sei l\'unico ispettore in questo team' : 'You are the only inspector in this team')}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredMembers.map((member) => (
                <div
                  key={member.id}
                  className="w-full bg-blue-50/50 rounded-lg border border-blue-100 hover:shadow-md hover:border-blue-300 transition-all p-4"
                  data-testid={`row-team-member-${member.id}`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center flex-1 gap-8">
                      <div className="flex items-center min-w-[250px]">
                        {member.profileImageUrl ? (
                          <img 
                            src={member.profileImageUrl} 
                            alt={`${member.firstName} ${member.lastName}`}
                            className="w-10 h-10 rounded-full object-cover border-2 border-blue-200 mr-3"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-blue-200 flex items-center justify-center mr-3">
                            <User className="w-5 h-5 text-blue-700" />
                          </div>
                        )}
                        <div>
                          <p className="text-base font-semibold text-banking-text">
                            {member.firstName} {member.lastName}
                          </p>
                          <p className="text-xs text-banking-secondary">{member.email}</p>
                        </div>
                      </div>
                      {member.phoneNumber && (
                        <div className="text-sm text-banking-secondary">
                          Tel: {member.phoneNumber}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button 
                        size="sm"
                        className="h-8 px-4 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white"
                        onClick={() => navigate(`/director/inspectors/${member.id}/projects`)}
                        data-testid={`button-dashboard-${member.id}`}
                      >
                        <Users className="w-4 h-4 mr-1.5" />
                        Dashboard
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-blue-100">
                    {member.digitalFingerprintId && (
                      <div className="flex items-center">
                        <Key className="h-4 w-4 text-blue-600 mr-2" />
                        <span className="text-xs font-semibold text-blue-800 mr-2">Digital Fingerprint:</span>
                        <span className="text-sm font-mono bg-blue-600 text-white px-3 py-1 rounded">
                          {member.digitalFingerprintId}
                        </span>
                      </div>
                    )}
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
