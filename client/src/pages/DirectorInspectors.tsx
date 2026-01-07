import { useState, useMemo } from "react";
import { Search, X, Users, Key, ShieldAlert, Loader2, UserCog, Link2, Link2Off } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatLocalDate } from "@/lib/utils";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import heroImage from "@/assets/Bildschirmfoto_2025-12-20_um_15.51.51_1766242315032.png";

interface Inspector {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  digitalFingerprintId: string | null;
  role: string;
  phoneNumber?: string;
  codiceFiscale?: string;
  lastLoginAt?: string;
  managerId?: string;
  managerName?: string;
  profileImageUrl?: string | null;
}

interface Manager {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  digitalFingerprintId: string | null;
}

interface InspectorManagerAssignment {
  inspectorId: string;
  managerId: string;
  manager?: Manager;
}

export default function DirectorInspectors() {
  const [searchTerm, setSearchTerm] = useState("");
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedInspector, setSelectedInspector] = useState<Inspector | null>(null);
  const [selectedManagerId, setSelectedManagerId] = useState<string>("");
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();

  // Fetch real inspectors from API (from users table - legacy storage)
  const { data: inspectors = [], isLoading } = useQuery<Inspector[]>({
    queryKey: ['/api/certification/inspectors'],
    enabled: isAuthenticated,
  });

  // Fetch managers for assignment
  const { data: managers = [] } = useQuery<Manager[]>({
    queryKey: ['/api/certification/managers'],
    enabled: isAuthenticated,
  });

  // Fetch current inspector-manager assignments
  const { data: assignments = [] } = useQuery<InspectorManagerAssignment[]>({
    queryKey: ['/api/certification/inspector-manager-assignments'],
    enabled: isAuthenticated,
  });

  // Assign inspector to manager mutation
  const assignMutation = useMutation({
    mutationFn: async ({ inspectorId, managerId }: { inspectorId: string; managerId: string }) => {
      return apiRequest('POST', `/api/certification/inspectors/${inspectorId}/assign-manager`, { managerId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/certification/inspector-manager-assignments'] });
      queryClient.invalidateQueries({ queryKey: ['/api/certification/inspectors'] });
      toast({
        title: currentLanguage === 'it' ? 'Ispettore assegnato' : 'Inspector assigned',
        description: currentLanguage === 'it' ? 'Ispettore assegnato al manager con successo' : 'Inspector assigned to manager successfully',
      });
      setAssignDialogOpen(false);
      setSelectedInspector(null);
      setSelectedManagerId("");
    },
    onError: () => {
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' ? 'Impossibile assegnare ispettore' : 'Failed to assign inspector',
        variant: 'destructive',
      });
    }
  });

  // Unassign inspector from manager mutation
  const unassignMutation = useMutation({
    mutationFn: async (inspectorId: string) => {
      return apiRequest('DELETE', `/api/certification/inspectors/${inspectorId}/unassign-manager`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/certification/inspector-manager-assignments'] });
      queryClient.invalidateQueries({ queryKey: ['/api/certification/inspectors'] });
      toast({
        title: currentLanguage === 'it' ? 'Ispettore scollegato' : 'Inspector unassigned',
        description: currentLanguage === 'it' ? 'Ispettore rimosso dal gruppo' : 'Inspector removed from group',
      });
    },
    onError: () => {
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' ? 'Impossibile rimuovere ispettore' : 'Failed to unassign inspector',
        variant: 'destructive',
      });
    }
  });

  // Get manager for an inspector (handles null/undefined safely)
  const getInspectorManager = (inspectorId: string): Manager | null => {
    if (!assignments || assignments.length === 0) return null;
    const assignment = assignments.find(a => a.inspectorId === inspectorId);
    if (assignment && assignment.manager && assignment.manager.id) {
      return assignment.manager;
    }
    return null;
  };

  const filteredInspectors = useMemo(() => {
    if (!searchTerm.trim()) return inspectors;
    
    const searchLower = searchTerm.toLowerCase().trim();
    
    return inspectors.filter((inspector) => {
      const fullName = `${inspector.firstName || ''} ${inspector.lastName || ''}`.toLowerCase();
      const digitalFingerprint = (inspector.digitalFingerprintId || '').toLowerCase();
      const codiceFiscale = (inspector.codiceFiscale || '').toLowerCase();
      const email = (inspector.email || '').toLowerCase();
      
      return (
        fullName.includes(searchLower) ||
        digitalFingerprint.includes(searchLower) ||
        codiceFiscale.includes(searchLower) ||
        email.includes(searchLower)
      );
    });
  }, [searchTerm, inspectors]);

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
      {/* Hero Header with Background Image */}
      <div className="relative -mx-6 -mt-6 mb-8 overflow-hidden">
        <div 
          className="absolute inset-0 bg-cover bg-bottom"
          style={{ backgroundImage: `url(${heroImage})` }}
        >
          <div className="absolute inset-0 bg-slate-900/30" />
        </div>
        
        <div className="relative z-10 px-8 py-10">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">
                {currentLanguage === 'it' ? 'Ispettori Certificazione' : 'Certification Inspectors'}
              </h1>
              <p className="text-white/70">
                {currentLanguage === 'it' 
                  ? 'Gestisci gli Ispettori di Certificazione della piattaforma' 
                  : 'Manage Certification Inspectors on the platform'}
              </p>
            </div>
            <Button 
              variant="outline"
              onClick={() => navigate('/inspector')}
              className="bg-white/10 hover:bg-white/20 text-white border-white/30 backdrop-blur-sm"
              data-testid="button-back-dashboard"
            >
              {currentLanguage === 'it' ? 'Torna al Dashboard' : 'Back to Dashboard'}
            </Button>
          </div>
        </div>
      </div>

      <div className="mb-8">
        {/* Search and Filter Controls */}
        <Card className="p-4 bg-white border-l-4 border-l-emerald-500 shadow-sm">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-banking-secondary h-4 w-4" />
                <Input
                  placeholder={currentLanguage === 'it' 
                    ? "Cerca ispettori per nome, Digital Fingerprint, codice fiscale o regione..." 
                    : "Search inspectors by name, Digital Fingerprint, fiscal code or region..."}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-10"
                  data-testid="input-search-inspectors"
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
              <strong>{currentLanguage === 'it' ? 'Risultati:' : 'Results:'}</strong> {filteredInspectors.length} {currentLanguage === 'it' ? 'ispettori trovati' : 'inspectors found'}
            </div>
          )}
        </Card>
      </div>

      {/* Inspectors List */}
      <Card className="bg-gradient-to-r from-emerald-50 to-teal-50 border-l-4 border-l-emerald-500">
        <CardHeader>
          <CardTitle className="flex items-center">
            <Users className="mr-2 h-5 w-5 text-emerald-500" />
            {currentLanguage === 'it' ? 'Ispettori Attivi' : 'Active Inspectors'} ({filteredInspectors.length})
            {searchTerm && inspectors.length !== filteredInspectors.length && (
              <span className="ml-2 text-sm text-banking-secondary font-normal">
                ({currentLanguage === 'it' ? 'di' : 'of'} {inspectors.length} {currentLanguage === 'it' ? 'totali' : 'total'})
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-500" />
              <span className="ml-2 text-banking-secondary">
                {currentLanguage === 'it' ? 'Caricamento ispettori...' : 'Loading inspectors...'}
              </span>
            </div>
          ) : filteredInspectors.length === 0 ? (
            <p className="text-banking-secondary text-center py-8">
              {searchTerm 
                ? (currentLanguage === 'it' ? 'Nessun ispettore trovato con i criteri di ricerca' : 'No inspectors found with search criteria')
                : (currentLanguage === 'it' ? 'Nessun ispettore attivo' : 'No active inspectors')}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredInspectors.map((inspector) => (
                <div
                  key={inspector.id}
                  className="w-full bg-white rounded-lg border border-slate-200 hover:shadow-md hover:border-emerald-400 transition-all p-4"
                  data-testid={`row-inspector-${inspector.id}`}
                >
                  {/* Row 1: Name, Email */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center flex-1 gap-8">
                      <div className="flex items-center min-w-[250px]">
                        <div className="w-10 h-10 rounded-full bg-gray-100 mr-3 flex items-center justify-center overflow-hidden">
                          {inspector.profileImageUrl ? (
                            <img 
                              src={inspector.profileImageUrl} 
                              alt={`${inspector.firstName} ${inspector.lastName}`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Users className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <p className="text-base font-semibold text-banking-text">
                            {inspector.firstName} {inspector.lastName}
                          </p>
                          <p className="text-xs text-banking-secondary">{inspector.email}</p>
                        </div>
                      </div>
                      {inspector.phoneNumber && (
                        <div className="text-sm text-banking-secondary">
                          Tel: {inspector.phoneNumber}
                        </div>
                      )}
                      {inspector.codiceFiscale && (
                        <div className="text-sm text-banking-secondary">
                          {inspector.codiceFiscale}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button 
                        size="sm"
                        className="h-8 px-4 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => navigate(`/director/inspectors/${inspector.id}/projects`)}
                        data-testid={`button-dashboard-${inspector.id}`}
                      >
                        <Users className="w-4 h-4 mr-1.5" />
                        Dashboard
                      </Button>
                    </div>
                  </div>
                  
                  {/* Row 2: Digital Fingerprint and Manager Assignment */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-6">
                      {inspector.digitalFingerprintId && (
                        <div className="flex items-center">
                          <Key className="h-4 w-4 text-emerald-600 mr-2" />
                          <span className="text-xs font-semibold text-emerald-800 mr-2">Digital Fingerprint:</span>
                          <span className="text-sm font-mono bg-emerald-600 text-white px-3 py-1 rounded">
                            {inspector.digitalFingerprintId}
                          </span>
                        </div>
                      )}
                      
                      {/* Manager Assignment */}
                      {(() => {
                        const manager = getInspectorManager(inspector.id);
                        if (manager) {
                          return (
                            <div className="flex items-center gap-2">
                              <Badge 
                                className="bg-blue-50 text-blue-700 border-blue-200 px-3 py-1 cursor-pointer hover:bg-blue-100 hover:border-blue-300 transition-colors"
                                onClick={() => navigate(`/director/managers/${manager.id}`)}
                                data-testid={`badge-manager-${manager.id}`}
                              >
                                <UserCog className="h-3 w-3 mr-1.5 inline" />
                                {manager.firstName} {manager.lastName}
                              </Badge>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-xs font-normal border-gray-300 text-gray-600 hover:bg-red-50 hover:border-red-300 hover:text-red-600"
                                onClick={() => unassignMutation.mutate(inspector.id)}
                                disabled={unassignMutation.isPending}
                                data-testid={`button-unassign-${inspector.id}`}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          );
                        } else {
                          return (
                            <div className="flex items-center gap-2">
                              <Badge className="bg-slate-100 text-slate-500 border-slate-200 px-3 py-1">
                                {currentLanguage === 'it' ? 'Indipendente' : 'Independent'}
                              </Badge>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-3 text-xs font-normal border-gray-300 text-gray-600 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-600"
                                onClick={() => {
                                  setSelectedInspector(inspector);
                                  setAssignDialogOpen(true);
                                }}
                                data-testid={`button-assign-${inspector.id}`}
                              >
                                {currentLanguage === 'it' ? 'Assegna' : 'Assign'}
                              </Button>
                            </div>
                          );
                        }
                      })()}
                    </div>
                    {inspector.lastLoginAt && (
                      <div className="text-sm text-banking-secondary">
                        {currentLanguage === 'it' ? 'Ultimo accesso:' : 'Last access:'} {formatLocalDate(inspector.lastLoginAt)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Assign Inspector to Manager Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="p-0 overflow-hidden max-w-md">
          {/* Colored Header Banner */}
          <div className="bg-gradient-to-r from-emerald-50 to-green-50 border-b border-emerald-100 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
                <Users className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <DialogTitle className="text-lg font-semibold text-gray-900">
                  {currentLanguage === 'it' ? 'Assegna Ispettore' : 'Assign Inspector'}
                </DialogTitle>
                <p className="text-sm text-emerald-700">
                  {currentLanguage === 'it' ? 'Collega ispettore a un gruppo manager' : 'Link inspector to a manager group'}
                </p>
              </div>
            </div>
          </div>
          
          {selectedInspector && (
            <div className="px-6 py-5">
              {/* Inspector Info Card */}
              <div className="bg-slate-50 rounded-lg p-4 mb-5 border border-slate-100">
                <div className="flex items-center gap-3">
                  {selectedInspector.profileImageUrl ? (
                    <img 
                      src={selectedInspector.profileImageUrl} 
                      alt={`${selectedInspector.firstName} ${selectedInspector.lastName}`}
                      className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-sm"
                    />
                  ) : (
                    <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-semibold text-lg">
                      {selectedInspector.firstName?.charAt(0)}{selectedInspector.lastName?.charAt(0)}
                    </div>
                  )}
                  <div>
                    <div className="font-medium text-gray-900">
                      {selectedInspector.firstName} {selectedInspector.lastName}
                    </div>
                    <div className="text-sm text-gray-500">{selectedInspector.email}</div>
                  </div>
                </div>
              </div>
              
              {/* Manager Selection */}
              <div className="space-y-3">
                <label className="text-sm font-medium text-gray-700 block">
                  {currentLanguage === 'it' ? 'Seleziona Manager' : 'Select Manager'}
                </label>
                <Select value={selectedManagerId} onValueChange={setSelectedManagerId}>
                  <SelectTrigger 
                    className="h-12 border-2 border-slate-200 focus:border-emerald-500 focus:ring-emerald-500"
                    data-testid="select-manager"
                  >
                    <SelectValue placeholder={currentLanguage === 'it' ? 'Scegli un manager...' : 'Choose a manager...'} />
                  </SelectTrigger>
                  <SelectContent>
                    {managers.map((manager) => (
                      <SelectItem key={manager.id} value={manager.id} className="py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 text-sm font-medium">
                            {manager.firstName?.charAt(0)}{manager.lastName?.charAt(0)}
                          </div>
                          <div>
                            <div className="font-medium">{manager.firstName} {manager.lastName}</div>
                            <div className="text-xs text-gray-500">{manager.email}</div>
                          </div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          
          {/* Footer Actions */}
          <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
            <Button 
              variant="outline" 
              onClick={() => setAssignDialogOpen(false)}
              className="px-6 py-2.5 font-medium border-2 border-gray-300 hover:bg-gray-100"
            >
              {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
            </Button>
            <Button
              onClick={() => {
                if (selectedInspector && selectedManagerId) {
                  assignMutation.mutate({ inspectorId: selectedInspector.id, managerId: selectedManagerId });
                }
              }}
              disabled={!selectedManagerId || assignMutation.isPending}
              className="px-6 py-2.5 font-medium bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {assignMutation.isPending 
                ? (currentLanguage === 'it' ? 'Assegnando...' : 'Assigning...') 
                : (currentLanguage === 'it' ? 'Assegna' : 'Assign')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
