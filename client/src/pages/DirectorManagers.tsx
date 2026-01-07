import { useState, useMemo } from "react";
import { Search, X, UserCog, Key, MapPin, Users, ShieldAlert, Save, Loader2, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatLocalDate } from "@/lib/utils";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import heroImage from "@/assets/Bildschirmfoto_2025-12-20_um_15.37.02_1766241425978.png";

interface ManagerRegion {
  regionId: string;
  regionCode: string;
  regionName: string;
  createdAt: string;
}

interface Manager {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  digitalFingerprintId: string | null;
  role: string;
  profileImageUrl: string | null;
  regions: ManagerRegion[];
}

interface Region {
  id: string;
  regionCode: string;
  regionName: string;
  isActive: boolean;
}

export default function DirectorManagers() {
  const [searchTerm, setSearchTerm] = useState("");
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  
  const [selectedManager, setSelectedManager] = useState<Manager | null>(null);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: managers = [], isLoading: managersLoading } = useQuery<Manager[]>({
    queryKey: ['/api/certification/managers'],
  });

  const { data: regions = [], isLoading: regionsLoading } = useQuery<Region[]>({
    queryKey: ['/api/certification/regions'],
  });

  const assignRegionsMutation = useMutation({
    mutationFn: async ({ managerId, regionIds }: { managerId: string; regionIds: string[] }) => {
      return await apiRequest('POST', `/api/certification/managers/${managerId}/regions`, { regionIds });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/certification/managers'] });
      toast({
        title: currentLanguage === 'it' ? "Regioni assegnate" : "Regions assigned",
        description: currentLanguage === 'it' ? "Le regioni sono state assegnate con successo" : "Regions have been assigned successfully",
      });
      setIsDialogOpen(false);
      setSelectedManager(null);
      setSelectedRegions([]);
    },
    onError: (error: any) => {
      // Handle 409 conflict - region already assigned to another manager
      if (error.conflicts && Array.isArray(error.conflicts)) {
        const conflictDetails = error.conflicts.map((c: any) => 
          `${c.regionName} → ${c.currentManager}`
        ).join(', ');
        toast({
          title: currentLanguage === 'it' ? "Regione già assegnata" : "Region already assigned",
          description: currentLanguage === 'it' 
            ? `Le seguenti regioni sono già assegnate: ${conflictDetails}`
            : `The following regions are already assigned: ${conflictDetails}`,
          variant: "destructive",
        });
      } else {
        toast({
          title: currentLanguage === 'it' ? "Errore" : "Error",
          description: error.message || "Failed to assign regions",
          variant: "destructive",
        });
      }
    }
  });

  const filteredManagers = useMemo(() => {
    if (!searchTerm.trim()) return managers;
    
    const searchLower = searchTerm.toLowerCase().trim();
    
    return managers.filter((manager) => {
      const fullName = `${manager.firstName} ${manager.lastName}`.toLowerCase();
      const regionNames = manager.regions.map(r => r.regionName.toLowerCase());
      
      return (
        fullName.includes(searchLower) ||
        manager.digitalFingerprintId?.toLowerCase().includes(searchLower) ||
        regionNames.some(r => r.includes(searchLower)) ||
        manager.email.toLowerCase().includes(searchLower)
      );
    });
  }, [searchTerm, managers]);

  const openRegionDialog = (manager: Manager) => {
    setSelectedManager(manager);
    setSelectedRegions(manager.regions.map(r => r.regionId));
    setIsDialogOpen(true);
  };

  const toggleRegion = (regionId: string) => {
    setSelectedRegions(prev => 
      prev.includes(regionId) 
        ? prev.filter(id => id !== regionId)
        : [...prev, regionId]
    );
  };

  const handleSaveRegions = () => {
    if (!selectedManager) return;
    assignRegionsMutation.mutate({
      managerId: selectedManager.id,
      regionIds: selectedRegions
    });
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

  return (
    <Layout>
      {/* Hero Header with Background Image */}
      <div className="relative -mx-6 -mt-6 mb-8 overflow-hidden">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${heroImage})` }}
        >
          <div className="absolute inset-0 bg-slate-900/40" />
        </div>
        
        <div className="relative z-10 px-8 py-10">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">
                {currentLanguage === 'it' ? 'Certification Manager' : 'Certification Managers'}
              </h1>
              <p className="text-white/70">
                {currentLanguage === 'it' 
                  ? 'Gestisci i Manager di Certificazione e assegna le regioni' 
                  : 'Manage Certification Managers and assign regions'}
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
        </div>
      </div>

      <div className="mb-8">
        {/* Search and Filter Controls */}
        <Card className="p-4 bg-white border-l-4 border-l-blue-500 shadow-sm">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-banking-secondary h-4 w-4" />
                <Input
                  placeholder={currentLanguage === 'it' 
                    ? "Cerca manager per nome, Digital Fingerprint o regione..." 
                    : "Search managers by name, Digital Fingerprint or region..."}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-10"
                  data-testid="input-search-managers"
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
              <strong>{currentLanguage === 'it' ? 'Risultati:' : 'Results:'}</strong> {filteredManagers.length} manager {currentLanguage === 'it' ? 'trovati' : 'found'}
            </div>
          )}
        </Card>
      </div>

      {/* Managers List */}
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-l-4 border-l-blue-500">
        <CardHeader>
          <CardTitle className="flex items-center">
            <UserCog className="mr-2 h-5 w-5 text-blue-500" />
            {currentLanguage === 'it' ? 'Manager Attivi' : 'Active Managers'} ({filteredManagers.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {managersLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
              <span className="ml-2 text-banking-secondary">
                {currentLanguage === 'it' ? 'Caricamento...' : 'Loading...'}
              </span>
            </div>
          ) : filteredManagers.length === 0 ? (
            <p className="text-banking-secondary text-center py-8">
              {searchTerm 
                ? (currentLanguage === 'it' ? 'Nessun manager trovato con i criteri di ricerca' : 'No managers found with search criteria')
                : (currentLanguage === 'it' ? 'Nessun manager attivo' : 'No active managers')}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredManagers.map((manager) => (
                <div
                  key={manager.id}
                  className="w-full bg-white rounded-lg border border-slate-200 hover:shadow-md hover:border-blue-400 transition-all p-4"
                  data-testid={`row-manager-${manager.id}`}
                >
                  {/* Row 1: Name, Email */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center flex-1 gap-8">
                      <div className="flex items-center min-w-[250px]">
                        <div className="w-10 h-10 rounded-full bg-gray-100 mr-3 flex items-center justify-center overflow-hidden">
                          {manager.profileImageUrl ? (
                            <img 
                              src={manager.profileImageUrl} 
                              alt={`${manager.firstName} ${manager.lastName}`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <UserCog className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <p className="text-base font-semibold text-banking-text">
                            {manager.firstName} {manager.lastName}
                          </p>
                          <p className="text-xs text-banking-secondary">{manager.email}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className="bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 text-xs">
                        Manager
                      </Badge>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => openRegionDialog(manager)}
                        className="text-blue-600 hover:text-blue-800 border-blue-300 hover:bg-blue-50"
                        data-testid={`button-assign-regions-${manager.id}`}
                      >
                        <MapPin className="w-4 h-4 mr-1" />
                        {currentLanguage === 'it' ? 'Assegna Regioni' : 'Assign Regions'}
                      </Button>
                      <Button 
                        variant="default" 
                        size="sm"
                        onClick={() => navigate(`/director/managers/${manager.id}`)}
                        className="bg-blue-600 hover:bg-blue-700"
                        data-testid={`button-view-manager-${manager.id}`}
                      >
                        <LayoutDashboard className="w-4 h-4 mr-1" />
                        Dashboard
                      </Button>
                    </div>
                  </div>
                  
                  {/* Row 2: Digital Fingerprint, Regions */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-6">
                      {manager.digitalFingerprintId && (
                        <div className="flex items-center">
                          <Key className="h-4 w-4 text-blue-600 mr-2" />
                          <span className="text-xs font-semibold text-blue-800 mr-2">DF:</span>
                          <span className="text-sm font-mono bg-blue-600 text-white px-3 py-1 rounded">
                            {manager.digitalFingerprintId}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-slate-500" />
                        <span className="text-sm text-banking-secondary mr-2">
                          {currentLanguage === 'it' ? 'Regioni:' : 'Regions:'}
                        </span>
                        {manager.regions.length === 0 ? (
                          <span className="text-sm text-amber-600 italic">
                            {currentLanguage === 'it' ? 'Nessuna regione assegnata' : 'No regions assigned'}
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {manager.regions.map((region) => (
                              <Badge 
                                key={region.regionId} 
                                variant="outline" 
                                className="bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 text-xs"
                              >
                                {region.regionName}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Region Assignment Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden">
          {/* Blue Header Section */}
          <div className="bg-gradient-to-r from-blue-50 to-blue-100 px-6 py-5 border-b border-blue-200">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-blue-100 border-2 border-blue-200 flex items-center justify-center">
                <MapPin className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-blue-900">
                  {currentLanguage === 'it' ? 'Assegna Regioni a' : 'Assign Regions to'} {selectedManager?.firstName} {selectedManager?.lastName}
                </h2>
                <p className="text-sm text-blue-700">
                  {currentLanguage === 'it' 
                    ? 'Seleziona le regioni che questo manager può gestire' 
                    : 'Select the regions this manager can manage'}
                </p>
              </div>
            </div>
          </div>
          
          <div className="p-6">
            {regionsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {regions.map((region) => (
                  <div
                    key={region.id}
                    className={`flex items-center space-x-2 p-3 rounded-lg border cursor-pointer transition-all ${
                      selectedRegions.includes(region.id)
                        ? 'bg-blue-50 border-blue-300'
                        : 'bg-white border-slate-200 hover:border-blue-200'
                    }`}
                    onClick={() => toggleRegion(region.id)}
                  >
                    <Checkbox
                      checked={selectedRegions.includes(region.id)}
                      onCheckedChange={() => toggleRegion(region.id)}
                      data-testid={`checkbox-region-${region.regionCode}`}
                    />
                    <label className="text-sm font-medium cursor-pointer">
                      {region.regionName}
                    </label>
                  </div>
                ))}
              </div>
            )}
            
            <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-700">
                <strong>{currentLanguage === 'it' ? 'Selezionate:' : 'Selected:'}</strong> {selectedRegions.length} {currentLanguage === 'it' ? 'regioni' : 'regions'}
              </p>
            </div>
          </div>

          <div className="px-6 pb-6 flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
              disabled={assignRegionsMutation.isPending}
            >
              {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
            </Button>
            <Button
              onClick={handleSaveRegions}
              disabled={assignRegionsMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {assignRegionsMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {currentLanguage === 'it' ? 'Salvataggio...' : 'Saving...'}
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  {currentLanguage === 'it' ? 'Salva Regioni' : 'Save Regions'}
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
