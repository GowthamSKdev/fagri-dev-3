import { useState, useMemo, lazy, Suspense } from "react";
import { Plus, CheckCircle, Key, Link, Search, Filter, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";

// Lazy load the heavy modal component to improve initial page load
const EmployeeAccountModal = lazy(() => import("@/components/EmployeeAccountModal").then(module => ({ default: module.EmployeeAccountModal })));
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface EmployeeInvitation {
  id: string;
  email: string;
  fullName: string;
  role: string;
  isAccepted: boolean;
  createdAt: string;
}

export default function EmployeeAccounts() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchFilter, setSearchFilter] = useState("all"); // all, name, alphag8, codice, region
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();

  // Fetch real employees from API
  const { data: employeesData, isLoading } = useQuery({
    queryKey: ['/api/admin/employees'],
    enabled: isAuthenticated,
  });

  // Transform real employee data to match UI structure (MUST be before early returns!)
  const realEmployeeAccounts = useMemo(() => {
    const data = employeesData as any;
    if (!data?.employees) return [];
    
    return data.employees.map((emp: any) => ({
      id: emp.id,
      alphag8IdKey: emp.alphag8IdKey || emp.digitalFingerprintId || 'N/A',
      email: emp.email,
      fullName: emp.fullName || emp.email.split('@')[0],
      position: emp.role === 'team' ? 'Team Member' : 
                emp.role === 'certification' ? 'Certification Manager' :
                emp.role === 'team_manager' ? 'Team Manager' :
                emp.role === 'admin' ? 'Amministratore' : 'Dipendente',
      phoneNumber: emp.phoneNumber || 'N/A',
      codiceFiscale: emp.codiceFiscale || 'N/A',
      region: emp.assignedRegion || emp.region || 'N/A',
      role: emp.role,
      registrationId: emp.g8RegistrationId || 'N/A',
      blockchainAddress: emp.blockchainAddress || 'N/A',
      isActive: true,
      createdAt: emp.createdAt || new Date().toISOString(),
      lastLoginAt: emp.lastLoginAt || emp.createdAt || new Date().toISOString()
    }));
  }, [employeesData]);

  // Search and filtering logic
  const filteredActiveAccounts = useMemo(() => {
    const accounts = realEmployeeAccounts.filter((acc: any) => acc.isActive);
    
    if (!searchTerm.trim()) return accounts;
    
    const searchLower = searchTerm.toLowerCase().trim();
    
    return accounts.filter((account: any) => {
      switch (searchFilter) {
        case 'name':
          return account.fullName.toLowerCase().includes(searchLower);
        case 'alphag8':
          return account.alphag8IdKey.toLowerCase().includes(searchLower);
        case 'codice':
          return account.codiceFiscale.toLowerCase().includes(searchLower);
        case 'region':
          return account.region.toLowerCase().includes(searchLower);
        default: // 'all'
          return (
            account.fullName.toLowerCase().includes(searchLower) ||
            account.alphag8IdKey.toLowerCase().includes(searchLower) ||
            account.codiceFiscale.toLowerCase().includes(searchLower) ||
            account.region.toLowerCase().includes(searchLower) ||
            account.email.toLowerCase().includes(searchLower) ||
            account.position.toLowerCase().includes(searchLower)
          );
      }
    });
  }, [realEmployeeAccounts, searchTerm, searchFilter]);

  const getRoleLabel = useMemo(() => (role: string) => {
    switch (role) {
      case 'certification_manager': return 'Certification Manager';
      case 'team_manager': return 'Team Manager';
      case 'technician': return 'Tecnico';
      case 'admin': return 'Amministratore';
      default: return role;
    }
  }, []);

  const getRoleColor = useMemo(() => (role: string) => {
    switch (role) {
      case 'certification_manager': return 'bg-purple-100 text-purple-800';
      case 'team_manager': return 'bg-blue-100 text-blue-800';
      case 'admin': return 'bg-red-100 text-red-800';
      case 'technician': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  }, []);

  // NOW we can do early returns AFTER all hooks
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
          <div className="text-banking-secondary">Caricamento dipendenti...</div>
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
              Account Dipendenti
            </h1>
            <p className="text-banking-secondary">
              Gestisci gli account e gli inviti per i dipendenti della piattaforma
            </p>
          </div>
          <Button 
            className="bg-fagri-500 hover:bg-fagri-600"
            onClick={() => setIsModalOpen(true)}
          >
            <Plus className="mr-2 h-4 w-4" />
            Nuovo Account
          </Button>
        </div>
        
        {/* Search and Filter Controls */}
        <Card className="p-4 bg-white border-l-4 border-l-blue-500 shadow-sm">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-banking-secondary h-4 w-4" />
                <Input
                  placeholder="Cerca dipendenti per nome, Digital Fingerprint, codice fiscale o regione..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-10"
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
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-banking-secondary" />
              <select 
                value={searchFilter} 
                onChange={(e) => setSearchFilter(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
              >
                <option value="all">Tutti i campi</option>
                <option value="name">Nome</option>
                <option value="alphag8">Digital Fingerprint</option>
                <option value="codice">Codice Fiscale</option>
                <option value="region">Regione</option>
              </select>
            </div>
          </div>
          {searchTerm && (
            <div className="mt-3 text-sm text-banking-secondary">
              <strong>Risultati:</strong> {filteredActiveAccounts.length} account attivi trovati
              {searchFilter !== 'all' && (
                <span className="ml-2">
                  (filtro: {searchFilter === 'name' ? 'Nome' : searchFilter === 'alphag8' ? 'Digital Fingerprint' : 
                   searchFilter === 'codice' ? 'Codice Fiscale' : 'Regione'})
                </span>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Table View like Blockchain Certificates */}
      <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-l-4 border-l-green-500">
        <CardHeader>
          <CardTitle className="flex items-center">
            <CheckCircle className="mr-2 h-5 w-5 text-green-500" />
            Account Attivi ({filteredActiveAccounts.length})
            {searchTerm && realEmployeeAccounts.filter((acc: any) => acc.isActive).length !== filteredActiveAccounts.length && (
              <span className="ml-2 text-sm text-banking-secondary font-normal">
                (di {realEmployeeAccounts.filter((acc: any) => acc.isActive).length} totali)
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredActiveAccounts.length === 0 ? (
            <p className="text-banking-secondary text-center py-8">
              {searchTerm ? 'Nessun account trovato con i criteri di ricerca' : 'Nessun account attivo'}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredActiveAccounts.map((account: any) => (
                <div
                  key={account.id}
                  role="button"
                  tabIndex={0}
                  className="w-full bg-white rounded-lg border border-slate-200 hover:shadow-md hover:border-fagri-400 cursor-pointer transition-all p-4"
                  onClick={() => navigate(`/my-companies?employeeId=${account.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/my-companies?employeeId=${account.id}`);
                    }
                  }}
                  data-testid={`row-employee-${account.id}`}
                >
                  {/* Row 1: Name, Email, Phone */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center flex-1 gap-8">
                      <div className="flex items-center min-w-[250px]">
                        <div className="w-2 h-2 rounded-full bg-green-500 mr-3"></div>
                        <div>
                          <p className="text-base font-semibold text-banking-text">{account.fullName}</p>
                          <p className="text-xs text-banking-secondary">{account.email}</p>
                        </div>
                      </div>
                      <div className="text-sm text-banking-secondary">
                        Tel: {account.phoneNumber}
                      </div>
                      <div className="text-sm text-banking-secondary">
                        {account.codiceFiscale}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className={`${getRoleColor(account.role)} text-xs`}>
                        {account.role === 'team' ? 'Team' : 
                         account.role === 'certification' ? 'Certification' :
                         account.role === 'team_manager' ? 'Team Manager' : account.role}
                      </Badge>
                    </div>
                  </div>
                  
                  {/* Row 2: Digital Fingerprint, Region, Last Access */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-6">
                      <div className="flex items-center">
                        <Key className="h-4 w-4 text-fagri-600 mr-2" />
                        <span className="text-xs font-semibold text-fagri-800 mr-2">Digital Fingerprint:</span>
                        <span className="text-sm font-mono bg-fagri-600 text-white px-3 py-1 rounded">
                          {account.alphag8IdKey}
                        </span>
                      </div>
                      <div className="text-sm text-banking-secondary">
                        <span className="font-medium">Regione:</span> {account.region}
                      </div>
                    </div>
                    <div className="text-sm text-banking-secondary">
                      Ultimo accesso: {new Date(account.lastLoginAt).toLocaleDateString('it-IT')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lazy load modal only when needed */}
      {isModalOpen && (
        <Suspense fallback={<div>Loading...</div>}>
          <EmployeeAccountModal 
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
          />
        </Suspense>
      )}
    </Layout>
  );
}
